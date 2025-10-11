"use client";

import { useEffect, useRef } from "react";
import { PeerConnection } from "@/types/webrtc";

interface VideoPlayerProps {
  peer: PeerConnection;
}

export default function VideoPlayer({ peer }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const videoElement = videoRef.current;
    
    if (peer.stream && videoElement) {
      console.log('[VideoPlayer] Setting stream for peer:', peer.peerId);
      videoElement.srcObject = peer.stream;
    } else if (!peer.stream && videoElement) {
      console.log('[VideoPlayer] Clearing stream for peer:', peer.peerId);
      videoElement.srcObject = null;
    }

    // Cleanup when component unmounts or stream changes
    return () => {
      if (videoElement) {
        console.log('[VideoPlayer] Cleanup for peer:', peer.peerId);
        videoElement.srcObject = null;
      }
    };
  }, [peer.stream, peer.peerId]);

  // Don't render if no stream
  if (!peer.stream) {
    return null;
  }

  return (
    <div className="relative bg-black border border-green-400 overflow-hidden">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="w-full h-full object-cover"
      />
      <div className="absolute top-2 left-2 bg-black border border-green-400 px-2 py-1 text-green-400 text-xs font-mono">
        [REMOTE] {peer.userName || "Anonymous"}
      </div>
    </div>
  );
}


