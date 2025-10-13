"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import Peer from "simple-peer";
import { PeerConnection } from "@/types/webrtc";
import { authService } from "@/services/authService";

const SIGNALING_SERVER_BASE_URL =
  process.env.NEXT_PUBLIC_SIGNALING_SERVER_URL || "ws://localhost:8000";

const API_BASE_URL = 
  process.env.NEXT_PUBLIC_API_BASE_URL || "https://localhost:8000";

// Fetch TURN credentials from server
const fetchTurnCredentials = async (token: string): Promise<RTCIceServer[]> => {
  try {
    console.log('[useWebRTC] Fetching TURN credentials from server...');
    const response = await fetch(`${API_BASE_URL}/auth/turn-credentials`, {
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      console.warn('[useWebRTC] Failed to fetch TURN credentials:', response.status);
      return [];
    }

    const creds = await response.json();
    console.log('[useWebRTC] TURN credentials received:', creds.urls);

    return [{
      urls: creds.urls,
      username: creds.username,
      credential: creds.credential
    }];
  } catch (error) {
    console.warn('[useWebRTC] Error fetching TURN credentials:', error);
    return [];
  }
};

// Build ICE servers configuration with STUN and dynamic TURN from server
const buildIceServers = async (token: string) => {
  const iceServers: RTCIceServer[] = [
    {
      urls: process.env.NEXT_PUBLIC_STUN_SERVER_URL || "stun:stun.l.google.com:19302",
    },
  ];

  // Fetch TURN credentials from server
  const turnServers = await fetchTurnCredentials(token);
  if (turnServers.length > 0) {
    iceServers.push(...turnServers);
    console.log('[useWebRTC] ICE servers configured with STUN and TURN');
  } else {
    console.log('[useWebRTC] ICE servers configured with STUN only');
  }

  return { iceServers };
};

export function useWebRTC(
  roomId: string, 
  userName: string,
  terminalLogRef?: React.MutableRefObject<((message: string, type?: "info" | "error" | "success") => void) | null>
) {
  const [peers, setPeers] = useState<PeerConnection[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string>("");
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);

  const socketRef = useRef<WebSocket | null>(null);
  const peersRef = useRef<PeerConnection[]>([]);
  const clientIdRef = useRef<string>(`client-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
  const iceServersConfigRef = useRef<{ iceServers: RTCIceServer[] } | null>(null);

  // Helper function to log to terminal
  const terminalLog = useCallback((message: string, type: "info" | "error" | "success" = "info") => {
    if (terminalLogRef?.current) {
      terminalLogRef.current(message, type);
    }
  }, [terminalLogRef]);

  useEffect(() => {
    console.log('[useWebRTC] Hook called with:', { roomId, userName });
    
    // Flag to prevent duplicate setup (for React Strict Mode)
    let isCleanedUp = false;
    let localStreamRef: MediaStream | null = null;
    
    const token = authService.getToken();
    console.log('[useWebRTC] JWT Token exists:', !!token);
    console.log('[useWebRTC] JWT Token value:', token);
    console.log('[useWebRTC] JWT Token length:', token?.length);
    
    if (!token) {
      console.error('[useWebRTC] No authentication token found');
      setError("No authentication token found. Please login again.");
      return;
    }

    // Fetch ICE servers configuration (including TURN credentials from server)
    const initializeWebRTC = async () => {
      try {
        // Fetch ICE servers configuration
        const iceConfig = await buildIceServers(token);
        iceServersConfigRef.current = iceConfig;
        console.log('[useWebRTC] ICE servers initialized');

        console.log('[useWebRTC] Requesting camera/microphone access...');
        
        // Get user media
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        // Check if component was unmounted before stream arrived
        if (isCleanedUp) {
          console.log('[useWebRTC] Component unmounted, stopping stream');
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        
        console.log('[useWebRTC] Media access granted, stream:', stream);
        localStreamRef = stream;
        setLocalStream(stream);
        
        // Check if component was unmounted before connecting
        if (isCleanedUp) {
          console.log('[useWebRTC] Component unmounted, skipping WebSocket connection');
          return;
        }
        
        // WebSocket signaling for peer discovery and connection setup
        // TURN server will be used during ICE candidate gathering
        console.log('[useWebRTC] Connecting to signaling server with ICE config:', iceServersConfigRef.current);
        
        // WebSocket direct connection to /ws/{roomId}
        const wsURL = `${SIGNALING_SERVER_BASE_URL}/ws/${roomId}`;
        console.log('[useWebRTC] Connecting to WebSocket:', wsURL);
        
        // Prevent duplicate connections
        if (socketRef.current && socketRef.current.readyState !== WebSocket.CLOSED) {
          console.warn('[useWebRTC] WebSocket already connected, skipping');
          return;
        }
        
        // Connect to WebSocket server
        const ws = new WebSocket(wsURL);
        socketRef.current = ws;

        // Helper function to send message safely
        const sendMessage = (message: any) => {
          if (ws.readyState === WebSocket.OPEN) {
            const jsonString = JSON.stringify(message);
            console.log('[useWebRTC] Sending message:', jsonString);
            ws.send(jsonString);
          } else {
            console.warn('[useWebRTC] WebSocket not open, ready state:', ws.readyState);
          }
        };

        // Handle WebSocket connection open
        ws.onopen = () => {
          console.log('[useWebRTC] WebSocket connected, client ID:', clientIdRef.current);
          console.log('[useWebRTC] Waiting for auth_required challenge from server...');
          terminalLog(`[WS] Connected to room: ${roomId}`, "success");
        };

        // Handle WebSocket messages
        ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data);
            console.log('[useWebRTC] Received message:', message.type);

            switch (message.type) {
              case "auth_required":
                console.log("[useWebRTC] Received auth challenge, sending token...");
                console.log("[useWebRTC] Token to send:", token);
                console.log("[useWebRTC] Token type:", typeof token);
                terminalLog("[WS] <- Received: auth_required");
                // Server is requesting authentication, send token
                const authMessage = {
                  type: "auth_token",
                  token: token,
                };
                console.log("[useWebRTC] Auth message being sent:", authMessage);
                console.log("[useWebRTC] Auth message JSON:", JSON.stringify(authMessage));
                terminalLog("[WS] -> Sending: auth_token");
                sendMessage(authMessage);
                break;

              case "auth_success":
                console.log("[useWebRTC] Authentication successful, user:", message.user);
                terminalLog(`[WS] <- Received: auth_success (user: ${message.user})`, "success");
                setIsAuthenticated(true);
                // After successful auth, the server has already connected us to the room
                // We don't need to send join-room message as server handles this
                break;

              case "auth_failed":
                console.error("[useWebRTC] Authentication failed:", message.message);
                terminalLog(`[WS] <- Received: auth_failed (${message.message})`, "error");
                setError(`Authentication failed: ${message.message}`);
                authService.logout();
                break;

              case "users-in-room":
                terminalLog(`[WS] <- Received: users-in-room (${message.users?.length || 0} users)`);
                handleUsersInRoom(message.users, stream);
                break;

              case "users_in_room":
                console.log("[useWebRTC] Users in room:", message.users);
                terminalLog(`[WS] <- Received: users_in_room (${message.users?.length || 0} users)`);
                // Create peers for all existing users (we are the initiator)
                if (message.users && message.users.length > 0) {
                  handleUsersInRoom(message.users, stream);
                }
                break;

              case "user_joined":
                console.log("[useWebRTC] User joined:", message);
                terminalLog(`[WS] <- Received: user_joined (${message.username || message.userName || 'user'})`);
                // Don't create peer here - wait for them to send us an offer
                // (They will be the initiator since they joined after us)
                break;

              case "offer":
                console.log("[useWebRTC] Received offer:", message);
                const fromId = message.from || message.client_id || `peer-${Date.now()}`;
                const fromUser = message.username || message.userName || "Remote User";
                terminalLog(`[WS] <- Received: offer from ${fromUser}`);
                handleOffer(message.offer, fromId, fromUser, stream);
                break;

              case "answer":
                console.log("[useWebRTC] Received answer:", message);
                const answerFromId = message.from || message.client_id;
                terminalLog(`[WS] <- Received: answer from peer`);
                handleAnswer(message.answer, answerFromId);
                break;

              case "ice_candidate":
                console.log("[useWebRTC] Received ICE candidate:", message);
                const candidateFromId = message.from || message.client_id;
                terminalLog(`[WS] <- Received: ice_candidate`);
                handleIceCandidate(message.candidate, candidateFromId);
                break;

              case "user_left":
                console.log("[useWebRTC] User left:", message);
                terminalLog(`[WS] <- Received: user_left`);
                const leftClientId = message.client_id || message.clientId || message.username;
                handleUserLeft(leftClientId);
                break;

              default:
                console.log('[useWebRTC] Unknown message type:', message.type);
            }
          } catch (err) {
            console.error('[useWebRTC] Error parsing message:', err);
          }
        };

        // Handle WebSocket errors
        ws.onerror = (err) => {
          console.error("[useWebRTC] WebSocket error:", err);
          setError(`WebSocket connection error. Make sure the server is running.`);
        };

        // Handle WebSocket close
        ws.onclose = (event) => {
          console.log("[useWebRTC] WebSocket disconnected:", event.code, event.reason);
          
          // Show user-friendly error messages based on close code
          if (event.code === 1008) {
            // Server closed connection with reason
            const reason = event.reason || "Connection closed by server";
            if (reason.includes("blocked") || reason.includes("Rate limit")) {
              setError(`Connection blocked: ${reason}`);
            } else if (reason.includes("Authentication") || reason.includes("Invalid token")) {
              setError(`Authentication failed: ${reason}`);
              authService.logout();
            } else {
              setError(`Disconnected: ${reason}`);
            }
          } else if (event.code !== 1000) {
            // Abnormal closure
            setError(`Connection closed unexpectedly (code: ${event.code})`);
          }
        };

        // Handler functions
        const handleUsersInRoom = (users: any[], stream: MediaStream) => {
          console.log("[useWebRTC] Creating peers for existing users:", users);
          const newPeers: PeerConnection[] = [];

          users.forEach((user) => {
            const peerId = user.client_id || user.socketId || user.clientId;
            const peerUsername = user.username || user.userName;
            
            console.log("[useWebRTC] Creating initiator peer for:", peerId, peerUsername);
            
            // Check if we already have a peer for this user
            if (peersRef.current.find(p => p.peerId === peerId)) {
              console.log("[useWebRTC] Peer already exists for:", peerId);
              return;
            }
            
            const peer = new Peer({
              initiator: true,
              trickle: false,
              stream: stream,
              config: iceServersConfigRef.current || undefined,
            });

            peer.on("signal", (signal) => {
              console.log("[useWebRTC] Sending signal to", peerId, ":", signal.type);
              // Simple-Peer sends different types of signals
              if (signal.type === "offer") {
                terminalLog(`[WS] -> Sending: offer to peer`);
                sendMessage({
                  type: "offer",
                  offer: signal,
                  to: peerId,  // Target specific peer
                });
              } else if (signal.type === "answer") {
                terminalLog(`[WS] -> Sending: answer to peer`);
                sendMessage({
                  type: "answer",
                  answer: signal,
                  to: peerId,
                });
              } else if ("candidate" in signal) {
                terminalLog(`[WS] -> Sending: ice_candidate`);
                sendMessage({
                  type: "ice_candidate",
                  candidate: signal,
                  to: peerId,
                });
              }
            });

            peer.on("stream", (remoteStream) => {
              console.log("[useWebRTC] Received stream from:", peerId);
              terminalLog(`[WebRTC] Connected: Receiving stream from peer`, "success");
              updatePeerStream(peerId, remoteStream);
            });

            peer.on("error", (err) => {
              console.error("Peer error for", peerId, ":", err);
              terminalLog(`[WebRTC] Error: ${err.message}`, "error");
              setError(`Connection error: ${err.message}`);
            });

            peer.on("close", () => {
              console.log("[useWebRTC] Peer connection closed for:", peerId);
              terminalLog(`[WebRTC] Peer disconnected`);
              handleUserLeft(peerId);
            });

            newPeers.push({
              peerId: peerId,
              peer,
              userName: peerUsername,
              stream: null,
            });
          });

          peersRef.current = [...peersRef.current, ...newPeers];
          setPeers([...peersRef.current]);
          console.log("[useWebRTC] Total peers after adding:", peersRef.current.length);
        };

        const handleUserJoined = (socketId: string, newUserName: string, stream: MediaStream) => {
          const peer = new Peer({
            initiator: false,
            trickle: false,
            stream: stream,
            config: iceServersConfigRef.current || undefined,
          });

          peer.on("signal", (signal) => {
            console.log("[useWebRTC] Sending signal:", signal);
            // Simple-Peer sends different types of signals
            if (signal.type === "offer") {
              terminalLog(`[WS] -> Sending: offer to new user`);
              sendMessage({
                type: "offer",
                offer: signal,
              });
            } else if (signal.type === "answer") {
              terminalLog(`[WS] -> Sending: answer to new user`);
              sendMessage({
                type: "answer",
                answer: signal,
              });
            } else if ("candidate" in signal) {
              terminalLog(`[WS] -> Sending: ice_candidate`);
              sendMessage({
                type: "ice_candidate",
                candidate: signal,
              });
            }
          });

          peer.on("stream", (remoteStream) => {
            updatePeerStream(socketId, remoteStream);
          });

          peer.on("error", (err) => {
            console.error("Peer error:", err);
            setError(`Connection error: ${err.message}`);
          });

          peer.on("close", () => {
            console.log("[useWebRTC] Peer connection closed for:", socketId);
            handleUserLeft(socketId);
          });

          const newPeer: PeerConnection = {
            peerId: socketId,
            peer,
            userName: newUserName,
            stream: null,
          };

          peersRef.current = [...peersRef.current, newPeer];
          setPeers([...peersRef.current]);
        };

        const handleOffer = (offer: any, fromClientId: string, fromUsername: string, stream: MediaStream) => {
          console.log("[useWebRTC] Handling offer from:", fromClientId, fromUsername);
          
          // Check if we already have a peer for this client
          const existingPeer = peersRef.current.find(p => p.peerId === fromClientId);
          if (existingPeer) {
            console.log("[useWebRTC] Peer already exists, signaling offer to existing peer");
            existingPeer.peer.signal(offer);
            return;
          }
          
          // Create a peer to answer this offer
          const peer = new Peer({
            initiator: false,
            trickle: false,
            stream: stream,
            config: iceServersConfigRef.current || undefined,
          });

          peer.on("signal", (signal) => {
            console.log("[useWebRTC] Sending answer signal to:", fromClientId);
            if (signal.type === "answer") {
              terminalLog(`[WS] -> Sending: answer to peer`);
              sendMessage({
                type: "answer",
                answer: signal,
                to: fromClientId,  // Send answer back to whoever sent the offer
              });
            } else if ("candidate" in signal) {
              terminalLog(`[WS] -> Sending: ice_candidate`);
              sendMessage({
                type: "ice_candidate",
                candidate: signal,
                to: fromClientId,
              });
            }
          });

          peer.on("stream", (remoteStream) => {
            console.log("[useWebRTC] Received remote stream from:", fromClientId);
            updatePeerStream(fromClientId, remoteStream);
          });

          peer.on("error", (err) => {
            console.error("Peer error for", fromClientId, ":", err);
            setError(`Connection error: ${err.message}`);
          });

          peer.on("close", () => {
            console.log("[useWebRTC] Peer connection closed for:", fromClientId);
            handleUserLeft(fromClientId);
          });

          // Signal with the offer
          peer.signal(offer);

          // Add to peers
          const newPeer: PeerConnection = {
            peerId: fromClientId,
            peer,
            userName: fromUsername || "Remote User",
            stream: null,
          };

          peersRef.current = [...peersRef.current, newPeer];
          setPeers([...peersRef.current]);
          console.log("[useWebRTC] Total peers after offer:", peersRef.current.length);
        };

        const handleAnswer = (answer: any, fromClientId?: string) => {
          console.log("[useWebRTC] Handling answer from:", fromClientId);
          
          // Find the specific peer if fromClientId provided
          if (fromClientId) {
            const peerObj = peersRef.current.find(p => p.peerId === fromClientId);
            if (peerObj) {
              console.log("[useWebRTC] Signaling answer to peer:", fromClientId);
              peerObj.peer.signal(answer);
              return;
            }
          }
          
          // Fallback: Use the most recent peer
          const peer = peersRef.current[peersRef.current.length - 1];
          if (peer) {
            console.log("[useWebRTC] Signaling answer to most recent peer");
            peer.peer.signal(answer);
          } else {
            console.warn("[useWebRTC] No peer found to handle answer");
          }
        };

        const handleIceCandidate = (candidate: any, fromClientId?: string) => {
          console.log("[useWebRTC] Handling ICE candidate from:", fromClientId);
          
          // Send to specific peer if fromClientId provided
          if (fromClientId) {
            const peerObj = peersRef.current.find(p => p.peerId === fromClientId);
            if (peerObj) {
              try {
                peerObj.peer.signal(candidate);
              } catch (err) {
                console.warn("[useWebRTC] Error signaling ICE candidate:", err);
              }
              return;
            }
          }
          
          // Fallback: Send to all peers
          peersRef.current.forEach((peerObj) => {
            try {
              peerObj.peer.signal(candidate);
            } catch (err) {
              console.warn("[useWebRTC] Error signaling ICE candidate:", err);
            }
          });
        };

        const handleUserLeft = (clientId: string) => {
          console.log("[useWebRTC] Handling user left:", clientId);
          const peerObj = peersRef.current.find((p) => p.peerId === clientId);
          
          if (peerObj) {
            console.log("[useWebRTC] Destroying peer connection for:", clientId);
            
            // Stop the remote stream tracks
            if (peerObj.stream) {
              peerObj.stream.getTracks().forEach(track => {
                track.stop();
                console.log("[useWebRTC] Stopped remote track:", track.kind);
              });
            }
            
            // Destroy the peer connection
            peerObj.peer.destroy();
          } else {
            console.warn("[useWebRTC] Peer not found for user left:", clientId);
          }
          
          // Remove from peers list
          const prevLength = peersRef.current.length;
          peersRef.current = peersRef.current.filter((p) => p.peerId !== clientId);
          setPeers([...peersRef.current]);
          
          console.log(`[useWebRTC] Peers count: ${prevLength} -> ${peersRef.current.length}`);
        };
        
      } catch (err) {
        console.error("[useWebRTC] Error initializing WebRTC:", err);
        if (err instanceof Error && err.name === 'NotAllowedError') {
          setError("Failed to access camera/microphone. Please check permissions.");
        } else {
          setError("Failed to initialize WebRTC connection.");
        }
      }
    };

    // Start initialization
    initializeWebRTC();

    console.log('[useWebRTC] Effect setup complete');

    // Cleanup
    return () => {
      console.log('[useWebRTC] Cleaning up...');
      isCleanedUp = true;
      
      // Stop local stream
      if (localStreamRef) {
        localStreamRef.getTracks().forEach((track) => {
          track.stop();
          console.log('[useWebRTC] Stopped track:', track.kind);
        });
      }
      
      // Destroy all peer connections
      peersRef.current.forEach((peerObj) => {
        peerObj.peer.destroy();
      });
      peersRef.current = [];
      setPeers([]);
      
      // Close WebSocket connection
      if (socketRef.current && socketRef.current.readyState !== WebSocket.CLOSED) {
        socketRef.current.close();
      }
      socketRef.current = null;
      
      // Clear local stream from state
      setLocalStream(null);
      
      console.log('[useWebRTC] Cleanup complete');
    };
  }, [roomId, userName, terminalLog]);

  const updatePeerStream = (peerId: string, stream: MediaStream) => {
    setPeers((prevPeers) =>
      prevPeers.map((p) => (p.peerId === peerId ? { ...p, stream } : p))
    );
    const peer = peersRef.current.find((p) => p.peerId === peerId);
    if (peer) {
      peer.stream = stream;
    }
  };

  return { peers, localStream, error, isAuthenticated };
}

