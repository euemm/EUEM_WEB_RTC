"use client";

import { useState, useEffect, useRef, KeyboardEvent } from "react";
import { authService } from "@/services/authService";

interface TerminalLine {
  type: "output" | "input" | "error" | "success";
  content: string;
}

interface TerminalProps {
  onStateChange: (state: {
    isAuthenticated: boolean;
    roomId: string;
    userName: string;
    isJoined: boolean;
  }) => void;
  currentState: {
    isAuthenticated: boolean;
    roomId: string;
    userName: string;
    isJoined: boolean;
  };
}

export default function Terminal({ onStateChange, currentState }: TerminalProps) {
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [currentInput, setCurrentInput] = useState("");
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [awaitingInput, setAwaitingInput] = useState<{
    type: "username" | "password" | "name" | "roomId" | null;
    data: { username?: string; roomId?: string };
  }>({ type: null, data: {} });

  const terminalEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Welcome message with ASCII art
    addLines([
      { type: "success", content: "================================================================" },
      { type: "success", content: "  _____ _   _ _____ __  __  __        __   _     ____ _____ ____ " },
      { type: "success", content: " | ____| | | | ____||  \\/  | \\ \\      / /__| |__ |  _ \\_   _/ ___|" },
      { type: "success", content: " |  _| | | | |  _|  | |\\/| |  \\ \\ /\\ / / _ \\ '_ \\| |_) || || |    " },
      { type: "success", content: " | |___| |_| | |___ | |  | |   \\ V  V /  __/ |_) |  _ < | || |___ " },
      { type: "success", content: " |_____|\\___/|_____||_|  |_|    \\_/\\_/ \\___|_.__/|_| \\_\\|_| \\____|" },
      { type: "success", content: "" },
      { type: "success", content: "                 Command Line Interface v1.0" },
      { type: "success", content: "================================================================" },
      { type: "output", content: "" },
      { type: "output", content: "Type 'help' for available commands" },
      { type: "output", content: "" },
    ]);
  }, []);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [awaitingInput]);

  const addLines = (newLines: TerminalLine[]) => {
    setLines((prev) => [...prev, ...newLines]);
  };

  const addLine = (line: TerminalLine) => {
    setLines((prev) => [...prev, line]);
  };

  const getPrompt = () => {
    if (awaitingInput.type === "password") {
      return "password: ";
    }
    if (awaitingInput.type === "username") {
      return "username: ";
    }
    if (awaitingInput.type === "name") {
      return "name: ";
    }
    if (awaitingInput.type === "roomId") {
      return "room-id: ";
    }
    if (currentState.isJoined) {
      return `[${currentState.roomId}]$ `;
    }
    if (currentState.isAuthenticated) {
      return "euem$ ";
    }
    return "guest$ ";
  };

  const generateRoomId = () => {
    return Math.random().toString(36).substring(2, 9);
  };

  const handleLogin = async (username: string, password: string) => {
    try {
      addLine({ type: "output", content: "Authenticating..." });
      await authService.login({ username, password });
      addLines([
        { type: "success", content: "Login successful!" },
        { type: "output", content: "" },
      ]);
      onStateChange({ ...currentState, isAuthenticated: true });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Authentication failed";
      addLines([
        { type: "error", content: `Error: ${errorMsg}` },
        { type: "output", content: "" },
      ]);
    }
  };

  const handleCommand = async (input: string) => {
    const trimmedInput = input.trim();
    if (!trimmedInput) return;

    // Add to history
    setCommandHistory((prev) => [...prev, trimmedInput]);
    setHistoryIndex(-1);

    // Show the command
    addLine({ type: "input", content: `${getPrompt()}${trimmedInput}` });

    const [command, ...args] = trimmedInput.split(" ");

    switch (command.toLowerCase()) {
      case "help":
        addLines([
          { type: "output", content: "" },
          { type: "output", content: "Available commands:" },
          { type: "output", content: "" },
          { type: "output", content: "  login              - Login to the system" },
          { type: "output", content: "  logout             - Logout from the system" },
          { type: "output", content: "  join [room-id]     - Join a video room (generates ID if not provided)" },
          { type: "output", content: "  leave              - Leave the current room" },
          { type: "output", content: "  status             - Show current status" },
          { type: "output", content: "  about              - About this application" },
          { type: "output", content: "  version            - Show version information" },
          { type: "output", content: "  clear              - Clear the terminal" },
          { type: "output", content: "  help               - Show this help message" },
          { type: "output", content: "" },
        ]);
        break;

      case "about":
        addLines([
          { type: "output", content: "" },
          { type: "output", content: "EUEM WebRTC Terminal" },
          { type: "output", content: "-".repeat(40) },
          { type: "output", content: "A terminal-style interface for WebRTC video conferencing." },
          { type: "output", content: "Built with Next.js, TypeScript, and WebRTC technology." },
          { type: "output", content: "" },
          { type: "output", content: "Features:" },
          { type: "output", content: "  - Secure JWT authentication" },
          { type: "output", content: "  - Real-time video/audio communication" },
          { type: "output", content: "  - Command-line interface" },
          { type: "output", content: "  - TURN server support for NAT traversal" },
          { type: "output", content: "" },
        ]);
        break;

      case "version":
        addLines([
          { type: "output", content: "" },
          { type: "output", content: "EUEM WebRTC Terminal v1.0.0" },
          { type: "output", content: "Copyright 2025 - All rights reserved" },
          { type: "output", content: "" },
        ]);
        break;

      case "login":
        if (currentState.isAuthenticated) {
          addLines([
            { type: "error", content: "Already logged in. Use 'logout' first." },
            { type: "output", content: "" },
          ]);
        } else {
          setAwaitingInput({ type: "username", data: {} });
        }
        break;

      case "logout":
        if (!currentState.isAuthenticated) {
          addLines([
            { type: "error", content: "Not logged in." },
            { type: "output", content: "" },
          ]);
        } else {
          authService.logout();
          addLines([
            { type: "success", content: "Logged out successfully." },
            { type: "output", content: "" },
          ]);
          onStateChange({
            isAuthenticated: false,
            roomId: "",
            userName: "",
            isJoined: false,
          });
        }
        break;

      case "join":
        if (!currentState.isAuthenticated) {
          addLines([
            { type: "error", content: "Please login first." },
            { type: "output", content: "" },
          ]);
        } else if (currentState.isJoined) {
          addLines([
            { type: "error", content: "Already in a room. Use 'leave' first." },
            { type: "output", content: "" },
          ]);
        } else {
          const roomId = args[0] || generateRoomId();
          if (!args[0]) {
            addLine({ type: "output", content: `Generated room ID: ${roomId}` });
          }
          setAwaitingInput({ type: "name", data: { roomId } });
        }
        break;

      case "leave":
        if (!currentState.isJoined) {
          addLines([
            { type: "error", content: "Not in a room." },
            { type: "output", content: "" },
          ]);
        } else {
          addLines([
            { type: "success", content: `Left room: ${currentState.roomId}` },
            { type: "output", content: "" },
          ]);
          onStateChange({
            ...currentState,
            roomId: "",
            userName: "",
            isJoined: false,
          });
        }
        break;

      case "status":
        addLines([
          { type: "output", content: "" },
          { type: "output", content: "System Status:" },
          { type: "output", content: "-".repeat(40) },
          {
            type: "output",
            content: `Authentication: ${currentState.isAuthenticated ? "Logged in" : "Not logged in"}`,
          },
          {
            type: "output",
            content: `Room: ${currentState.isJoined ? currentState.roomId : "Not in a room"}`,
          },
          {
            type: "output",
            content: `User: ${currentState.userName || "N/A"}`,
          },
          { type: "output", content: "" },
        ]);
        break;

      case "clear":
        setLines([]);
        break;

      default:
        addLines([
          { type: "error", content: `Unknown command: ${command}` },
          { type: "output", content: "Type 'help' for available commands." },
          { type: "output", content: "" },
        ]);
    }
  };

  const handleAwaitingInput = (input: string) => {
    const trimmedInput = input.trim();

    switch (awaitingInput.type) {
      case "username":
        if (!trimmedInput) {
          addLine({ type: "error", content: "Username cannot be empty." });
          return;
        }
        addLine({ type: "input", content: `username: ${trimmedInput}` });
        setAwaitingInput({ type: "password", data: { username: trimmedInput } });
        break;

      case "password":
        if (!trimmedInput) {
          addLine({ type: "error", content: "Password cannot be empty." });
          return;
        }
        addLine({ type: "input", content: "password: " + "*".repeat(8) });
        handleLogin(awaitingInput.data.username!, trimmedInput);
        setAwaitingInput({ type: null, data: {} });
        break;

      case "name":
        if (!trimmedInput) {
          addLine({ type: "error", content: "Name cannot be empty." });
          return;
        }
        addLine({ type: "input", content: `name: ${trimmedInput}` });
        const roomId = (awaitingInput.data as any).roomId;
        addLines([
          { type: "success", content: `Joining room ${roomId} as ${trimmedInput}...` },
          { type: "output", content: "" },
        ]);
        onStateChange({
          ...currentState,
          roomId,
          userName: trimmedInput,
          isJoined: true,
        });
        setAwaitingInput({ type: null, data: {} });
        break;
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (awaitingInput.type) {
        handleAwaitingInput(currentInput);
      } else {
        handleCommand(currentInput);
      }
      setCurrentInput("");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (commandHistory.length > 0 && !awaitingInput.type) {
        const newIndex =
          historyIndex === -1
            ? commandHistory.length - 1
            : Math.max(0, historyIndex - 1);
        setHistoryIndex(newIndex);
        setCurrentInput(commandHistory[newIndex]);
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIndex !== -1 && !awaitingInput.type) {
        const newIndex = historyIndex + 1;
        if (newIndex >= commandHistory.length) {
          setHistoryIndex(-1);
          setCurrentInput("");
        } else {
          setHistoryIndex(newIndex);
          setCurrentInput(commandHistory[newIndex]);
        }
      }
    }
  };

  const getLineColor = (type: TerminalLine["type"]) => {
    switch (type) {
      case "error":
        return "text-red-400";
      case "success":
        return "text-green-400";
      case "input":
        return "text-cyan-400";
      default:
        return "text-green-400";
    }
  };

  return (
    <div
      className="h-screen bg-black text-green-400 font-mono text-sm overflow-hidden flex flex-col"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="flex-1 overflow-y-auto p-4 space-y-1">
        {lines.map((line, index) => (
          <div key={index} className={`${getLineColor(line.type)} whitespace-pre-wrap`}>
            {line.content}
          </div>
        ))}
        <div className="flex items-center">
          <span className="text-green-400">{getPrompt()}</span>
          <input
            ref={inputRef}
            type={awaitingInput.type === "password" ? "password" : "text"}
            value={currentInput}
            onChange={(e) => setCurrentInput(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 bg-transparent outline-none text-green-400 caret-green-400 font-mono"
            autoFocus
            spellCheck={false}
            autoComplete="off"
          />
        </div>
        <div ref={terminalEndRef} />
      </div>
    </div>
  );
}

