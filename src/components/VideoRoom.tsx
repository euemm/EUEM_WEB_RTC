"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useWebRTC } from "@/hooks/useWebRTC";
import VideoPlayer from "@/components/VideoPlayer";

interface VideoRoomProps {
  roomId: string;
  userName: string;
  onLeave: () => void;
  onLogout: () => void;
  controlsRef: React.MutableRefObject<{
    toggleAudio: () => void;
    toggleVideo: () => void;
    getAudioState: () => boolean;
    getVideoState: () => boolean;
  } | null>;
  terminalLogRef: React.MutableRefObject<((message: string, type?: "info" | "error" | "success") => void) | null>;
}

export default function VideoRoom({ roomId, userName, onLeave, onLogout, controlsRef, terminalLogRef }: VideoRoomProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);

  console.log('[VideoRoom] Component mounted with:', { roomId, userName });

  const { peers, localStream, error } = useWebRTC(roomId, userName, terminalLogRef);

  useEffect(() => {
    if (localStream && videoRef.current) {
      videoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  const toggleAudio = useCallback(() => {
    if (localStream) {
      const newState = !isAudioEnabled;
      localStream.getAudioTracks().forEach((track) => {
        track.enabled = newState;
      });
      setIsAudioEnabled(newState);
    }
  }, [localStream, isAudioEnabled]);

  const toggleVideo = useCallback(() => {
    if (localStream) {
      const newState = !isVideoEnabled;
      localStream.getVideoTracks().forEach((track) => {
        track.enabled = newState;
      });
      setIsVideoEnabled(newState);
    }
  }, [localStream, isVideoEnabled]);

  const getAudioState = useCallback(() => isAudioEnabled, [isAudioEnabled]);
  const getVideoState = useCallback(() => isVideoEnabled, [isVideoEnabled]);

  // Expose controls through ref
  useEffect(() => {
    controlsRef.current = {
      toggleAudio,
      toggleVideo,
      getAudioState,
      getVideoState,
    };
  }, [controlsRef, toggleAudio, toggleVideo, getAudioState, getVideoState]);

  const handleLeave = () => {
    if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
    }
    onLeave();
  };

  return (
    <div className="flex flex-col h-full bg-black">
      {/* Terminal-style Header */}
      <div className="bg-black border-b border-green-400 px-2 sm:px-4 py-1 sm:py-2 font-mono text-green-400 text-xs sm:text-sm">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-green-400">[ROOM: {roomId}]</span>
          </div>
          <div>
            <span className="text-green-400">[PEERS: {peers.length + 1}]</span>
          </div>
        </div>
        <div className="mt-1 flex items-center justify-between text-xs">
          <div>
            <span className={isAudioEnabled ? "text-green-400" : "text-red-400"}>
              [MIC: {isAudioEnabled ? "ON" : "OFF"}]
            </span>
            <span className={`ml-2 ${isVideoEnabled ? "text-green-400" : "text-red-400"}`}>
              [CAM: {isVideoEnabled ? "ON" : "OFF"}]
            </span>
          </div>
        </div>
      </div>

      {/* Video Grid */}
      <div className="flex-1 overflow-auto p-2">
        {error && (
          <div className="bg-black border border-red-400 text-red-400 px-4 py-2 mb-2 font-mono text-sm">
            [ERROR] {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 h-full">
          {/* Local Video */}
          <div className="relative bg-black border border-green-400 overflow-hidden">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
            <div className="absolute top-2 left-2 bg-black border border-green-400 px-2 py-1 text-green-400 text-xs font-mono">
              [LOCAL] {userName}
            </div>
          </div>

          {/* Remote Videos */}
          {peers.map((peer) => (
            <VideoPlayer key={peer.peerId} peer={peer} />
          ))}
        </div>
      </div>
    </div>
  );
}

