import Peer from "simple-peer";

export interface PeerConnection {
  peerId: string;
  peer: Peer.Instance;
  userName: string;
  stream: MediaStream | null;
}

export interface SignalData {
  signal: Peer.SignalData;
  to: string;
  from: string;
  userName: string;
}

export interface RoomUser {
  socketId: string;
  userName: string;
}


