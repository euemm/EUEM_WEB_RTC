"use client";

import { useState, useEffect } from "react";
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

  useEffect(() => {
    // Check if user is already authenticated
    setState((prev) => ({
      ...prev,
      isAuthenticated: authService.isAuthenticated(),
    }));
  }, []);

  const handleStateChange = (newState: typeof state) => {
    setState(newState);
  };

  const handleLeaveRoom = () => {
    setState((prev) => ({
      ...prev,
      roomId: "",
      userName: "",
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
    <main className="h-screen bg-black overflow-hidden">
      {!state.isJoined ? (
        <Terminal onStateChange={handleStateChange} currentState={state} />
      ) : (
        <div className="h-screen flex flex-col">
          <div className="flex-1">
            <VideoRoom
              roomId={state.roomId}
              userName={state.userName}
              onLeave={handleLeaveRoom}
              onLogout={handleLogout}
            />
          </div>
        </div>
      )}
    </main>
  );
}

