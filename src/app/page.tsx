"use client";

import { useState, useEffect } from "react";
import { authService } from "@/services/authService";
import Login from "@/components/Login";
import VideoRoom from "@/components/VideoRoom";
import JoinRoom from "@/components/JoinRoom";

export default function Home() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [roomId, setRoomId] = useState<string>("");
  const [userName, setUserName] = useState<string>("");
  const [isJoined, setIsJoined] = useState<boolean>(false);

  useEffect(() => {
    // Check if user is already authenticated
    setIsAuthenticated(authService.isAuthenticated());
  }, []);

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
  };

  const handleJoinRoom = (room: string, name: string) => {
    setRoomId(room);
    setUserName(name);
    setIsJoined(true);
  };

  const handleLeaveRoom = () => {
    setIsJoined(false);
    setRoomId("");
    setUserName("");
  };

  const handleLogout = () => {
    authService.logout();
    setIsAuthenticated(false);
    setIsJoined(false);
    setRoomId("");
    setUserName("");
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      {!isAuthenticated ? (
        <Login onLoginSuccess={handleLoginSuccess} />
      ) : !isJoined ? (
        <JoinRoom onJoin={handleJoinRoom} onLogout={handleLogout} />
      ) : (
        <VideoRoom
          roomId={roomId}
          userName={userName}
          onLeave={handleLeaveRoom}
          onLogout={handleLogout}
        />
      )}
    </main>
  );
}

