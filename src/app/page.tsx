"use client";

import { useState, useEffect, useRef } from "react";
import { authService } from "@/services/authService";
import Terminal from "@/components/Terminal";
import VideoRoom from "@/components/VideoRoom";

export default function Home() {
  const [state, setState] = useState({
    isAuthenticated: false,
    roomId: "",
    userName: "",
    isJoined: false,
  });

  const videoControlsRef = useRef<{
    toggleAudio: () => void;
    toggleVideo: () => void;
    getAudioState: () => boolean;
    getVideoState: () => boolean;
  } | null>(null);

  const terminalLogRef = useRef<((message: string, type?: "info" | "error" | "success") => void) | null>(null);

  useEffect(() => {
    // Check if user is already authenticated and restore username
    const isAuth = authService.isAuthenticated();
    const user = authService.getUser();
    
    setState((prev) => ({
      ...prev,
      isAuthenticated: isAuth,
      userName: user?.username || "",
    }));
  }, []);

  const handleLogReady = (logFn: (message: string, type?: "info" | "error" | "success") => void) => {
    terminalLogRef.current = logFn;
  };

  const handleStateChange = (newState: typeof state) => {
    setState(newState);
  };

  const handleLeaveRoom = () => {
    setState((prev) => ({
      ...prev,
      roomId: "",
      isJoined: false,
    }));
  };

  const handleLogout = () => {
    authService.logout();
    setState({
      isAuthenticated: false,
      roomId: "",
      userName: "",
      isJoined: false,
    });
  };

  return (
    <main className="h-screen bg-black overflow-hidden flex flex-col sm:flex-row">
      {/* Terminal */}
      <div className={state.isJoined 
        ? "h-2/5 sm:h-full sm:w-1/2 border-b sm:border-b-0 sm:border-r border-green-400 order-2 sm:order-1" 
        : "w-full h-full"}>
        <Terminal 
          onStateChange={handleStateChange} 
          currentState={state}
          videoControlsRef={videoControlsRef}
          onLogReady={handleLogReady}
        />
      </div>

      {/* Video Room */}
      {state.isJoined && (
        <div className="h-3/5 sm:h-full sm:w-1/2 order-1 sm:order-2">
          <VideoRoom
            roomId={state.roomId}
            userName={state.userName}
            onLeave={handleLeaveRoom}
            onLogout={handleLogout}
            controlsRef={videoControlsRef}
            terminalLogRef={terminalLogRef}
          />
        </div>
      )}
    </main>
  );
}

