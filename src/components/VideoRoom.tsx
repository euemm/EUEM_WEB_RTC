"use client";

import { useEffect, useRef, useState } from "react";
import { useWebRTC } from "@/hooks/useWebRTC";
import VideoPlayer from "@/components/VideoPlayer";

interface VideoRoomProps {
  roomId: string;
  userName: string;
  onLeave: () => void;
  onLogout: () => void;
}

export default function VideoRoom({ roomId, userName, onLeave, onLogout }: VideoRoomProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isCopied, setIsCopied] = useState(false);

  console.log('[VideoRoom] Component mounted with:', { roomId, userName });

  const { peers, localStream, error } = useWebRTC(roomId, userName);

  useEffect(() => {
    if (localStream && videoRef.current) {
      videoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  const toggleAudio = () => {
    if (localStream) {
      localStream.getAudioTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsAudioEnabled(!isAudioEnabled);
    }
  };

  const toggleVideo = () => {
    if (localStream) {
      localStream.getVideoTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsVideoEnabled(!isVideoEnabled);
    }
  };

  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleLeave = () => {
    if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
    }
    onLeave();
  };

  return (
    <div className="flex flex-col h-screen bg-black">
      {/* Terminal-style Header */}
      <div className="bg-black border-b border-green-400 px-4 py-2 font-mono text-green-400 text-sm">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-green-400">[ROOM: {roomId}]</span>
            <span className="ml-4 text-green-400">[USER: {userName}]</span>
            <span className="ml-4 text-green-400">[PEERS: {peers.length + 1}]</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={copyRoomId}
              className="text-green-400 hover:text-green-300 border border-green-400 px-2 py-1"
            >
              {isCopied ? "[COPIED]" : "[COPY ROOM ID]"}
            </button>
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

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 h-full">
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

      {/* Terminal-style Controls */}
      <div className="bg-black border-t border-green-400 px-4 py-3 font-mono text-sm">
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={toggleAudio}
            className={`px-4 py-2 border transition-all ${
              isAudioEnabled
                ? "border-green-400 text-green-400 hover:bg-green-400 hover:text-black"
                : "border-red-400 text-red-400 bg-red-900"
            }`}
          >
            {isAudioEnabled ? "[MIC: ON]" : "[MIC: OFF]"}
          </button>

          <button
            onClick={toggleVideo}
            className={`px-4 py-2 border transition-all ${
              isVideoEnabled
                ? "border-green-400 text-green-400 hover:bg-green-400 hover:text-black"
                : "border-red-400 text-red-400 bg-red-900"
            }`}
          >
            {isVideoEnabled ? "[CAM: ON]" : "[CAM: OFF]"}
          </button>

          <button
            onClick={handleLeave}
            className="px-4 py-2 border border-red-400 text-red-400 hover:bg-red-400 hover:text-black transition-all"
          >
            [LEAVE ROOM]
          </button>
        </div>
      </div>
    </div>
  );
}

