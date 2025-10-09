"use client";

import { useEffect, useRef } from "react";
import { PeerConnection } from "@/types/webrtc";

interface VideoPlayerProps {
  peer: PeerConnection;
}

export default function VideoPlayer({ peer }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (peer.stream && videoRef.current) {
      console.log('[VideoPlayer] Setting stream for peer:', peer.peerId);
      videoRef.current.srcObject = peer.stream;
    } else if (!peer.stream && videoRef.current) {
      console.log('[VideoPlayer] Clearing stream for peer:', peer.peerId);
      videoRef.current.srcObject = null;
    }

    // Cleanup when component unmounts or stream changes
    return () => {
      if (videoRef.current) {
        console.log('[VideoPlayer] Cleanup for peer:', peer.peerId);
        videoRef.current.srcObject = null;
      }
    };
  }, [peer.stream, peer.peerId]);

  // Don't render if no stream
  if (!peer.stream) {
    return null;
  }

  return (
    <div className="relative bg-gray-900 rounded-lg overflow-hidden shadow-lg">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="w-full h-full object-cover"
      />
      <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-full text-white text-sm">
        {peer.userName || "Anonymous"}
      </div>
    </div>
  );
}

