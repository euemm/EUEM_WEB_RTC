"use client";

import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import Peer from "simple-peer";
import { PeerConnection } from "@/types/webrtc";
import { authService } from "@/services/authService";

const SIGNALING_SERVER_URL =
  process.env.NEXT_PUBLIC_SIGNALING_SERVER_URL || "http://localhost:3001";

const ICE_SERVERS = {
  iceServers: [
    {
      urls: process.env.NEXT_PUBLIC_STUN_SERVER_URL || "stun:stun.l.google.com:19302",
    },
  ],
};

export function useWebRTC(roomId: string, userName: string) {
  const [peers, setPeers] = useState<PeerConnection[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string>("");
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);

  const socketRef = useRef<Socket | null>(null);
  const peersRef = useRef<PeerConnection[]>([]);

  useEffect(() => {
    console.log('[useWebRTC] Hook called with:', { roomId, userName });
    
    const token = authService.getToken();
    console.log('[useWebRTC] JWT Token exists:', !!token);
    
    if (!token) {
      console.error('[useWebRTC] No authentication token found');
      setError("No authentication token found. Please login again.");
      return;
    }

    console.log('[useWebRTC] Requesting camera/microphone access...');
    
    // Get user media
    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((stream) => {
        console.log('[useWebRTC] Media access granted, stream:', stream);
        setLocalStream(stream);
        
        console.log('[useWebRTC] Connecting to signaling server:', SIGNALING_SERVER_URL);
        
        // Connect to signaling server with auth
        socketRef.current = io(SIGNALING_SERVER_URL, {
          auth: {
            token: token,
          },
          transports: ["websocket"],
        });

        // Handle socket connection
        socketRef.current.on("connect", () => {
          console.log('[useWebRTC] WebSocket connected, socket ID:', socketRef.current?.id);
        });

        // Handle authentication challenge
        socketRef.current.on("auth:challenge", () => {
          console.log("[useWebRTC] Received auth challenge, sending token...");
          socketRef.current?.emit("auth:token", { token });
        });

        // Handle authentication success
        socketRef.current.on("auth:success", () => {
          console.log("[useWebRTC] Authentication successful");
          setIsAuthenticated(true);
          // Join room after successful authentication
          console.log('[useWebRTC] Joining room:', { roomId, userName });
          socketRef.current?.emit("join-room", { roomId, userName });
        });

        // Handle authentication failure
        socketRef.current.on("auth:failed", (data: { message: string }) => {
          console.error("[useWebRTC] Authentication failed:", data.message);
          setError(`Authentication failed: ${data.message}`);
          authService.logout();
        });

        // Handle connection errors
        socketRef.current.on("connect_error", (err) => {
          console.error("[useWebRTC] Connection error:", err.message);
          setError(`Connection error: ${err.message}`);
        });

        // Handle disconnect
        socketRef.current.on("disconnect", (reason) => {
          console.log("[useWebRTC] WebSocket disconnected:", reason);
        });

        // Handle existing users in room
        socketRef.current.on("users-in-room", (users: any[]) => {
          const newPeers: PeerConnection[] = [];

          users.forEach((user) => {
            const peer = new Peer({
              initiator: true,
              trickle: false,
              stream: stream,
              config: ICE_SERVERS,
            });

            peer.on("signal", (signal) => {
              socketRef.current?.emit("signal", {
                signal,
                to: user.socketId,
                from: socketRef.current?.id,
                userName,
              });
            });

            peer.on("stream", (remoteStream) => {
              updatePeerStream(user.socketId, remoteStream);
            });

            peer.on("error", (err) => {
              console.error("Peer error:", err);
              setError(`Connection error: ${err.message}`);
            });

            newPeers.push({
              peerId: user.socketId,
              peer,
              userName: user.userName,
              stream: null,
            });
          });

          peersRef.current = newPeers;
          setPeers(newPeers);
        });

        // Handle new user joining
        socketRef.current.on("user-joined", ({ socketId, userName: newUserName }) => {
          const peer = new Peer({
            initiator: false,
            trickle: false,
            stream: stream,
            config: ICE_SERVERS,
          });

          peer.on("signal", (signal) => {
            socketRef.current?.emit("signal", {
              signal,
              to: socketId,
              from: socketRef.current?.id,
              userName,
            });
          });

          peer.on("stream", (remoteStream) => {
            updatePeerStream(socketId, remoteStream);
          });

          peer.on("error", (err) => {
            console.error("Peer error:", err);
            setError(`Connection error: ${err.message}`);
          });

          const newPeer: PeerConnection = {
            peerId: socketId,
            peer,
            userName: newUserName,
            stream: null,
          };

          peersRef.current = [...peersRef.current, newPeer];
          setPeers([...peersRef.current]);
        });

        // Handle receiving signal
        socketRef.current.on(
          "signal",
          ({ signal, from, userName: senderName }: any) => {
            const peerObj = peersRef.current.find((p) => p.peerId === from);
            if (peerObj) {
              peerObj.peer.signal(signal);
            }
          }
        );

        // Handle user leaving
        socketRef.current.on("user-left", ({ socketId }) => {
          const peerObj = peersRef.current.find((p) => p.peerId === socketId);
          if (peerObj) {
            peerObj.peer.destroy();
          }
          peersRef.current = peersRef.current.filter((p) => p.peerId !== socketId);
          setPeers([...peersRef.current]);
        });
      })
      .catch((err) => {
        console.error("[useWebRTC] Error accessing media devices:", err);
        setError("Failed to access camera/microphone. Please check permissions.");
      });

    console.log('[useWebRTC] Effect setup complete');

    // Cleanup
    return () => {
      localStream?.getTracks().forEach((track) => track.stop());
      peersRef.current.forEach((peerObj) => peerObj.peer.destroy());
      socketRef.current?.disconnect();
    };
  }, [roomId, userName]);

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

