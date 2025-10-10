# WebRTC with TURN Server - Complete Flow

## Understanding the Architecture

### The Three Key Components

```
┌─────────────────────────────────────────────────────────────┐
│                    WebRTC Architecture                       │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  1. SIGNALING SERVER (WebSocket)                            │
│     - Exchanges connection info (SDP)                       │
│     - Shares ICE candidates                                 │
│     - Manages rooms/peers                                   │
│     ws://localhost:8000                                     │
│                                                              │
│  2. STUN SERVER                                             │
│     - Discovers public IP addresses                         │
│     - Used during ICE gathering                             │
│     stun:stun.l.google.com:19302                           │
│                                                              │
│  3. TURN SERVER                                             │
│     - Relays media when P2P fails                          │
│     - Fallback for strict NATs/firewalls                   │
│     turn:localhost:3478                                     │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Critical Understanding

**TURN is NOT a replacement for signaling!**

- **Signaling (WebSocket)**: How peers find and negotiate with each other
- **TURN**: How media flows when direct connection fails
- **You need BOTH for WebRTC to work**

## Complete Connection Flow

### Phase 1: Initial Setup

```typescript
// 1. User logs in
POST /auth/login
Response: { token: "jwt-token..." }

// 2. User joins room
Client opens video room component
useWebRTC hook initializes

// 3. Fetch TURN credentials
GET /auth/turn-credentials
Headers: { Authorization: "Bearer jwt-token" }
Response: {
  urls: "turn:localhost:3478",
  username: "1697654400:user123",
  credential: "hmac-hash"
}

// 4. Build ICE configuration
iceServers = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "turn:localhost:3478", username: "...", credential: "..." }
]

// 5. Get media access
navigator.mediaDevices.getUserMedia({ video: true, audio: true })
```

### Phase 2: WebSocket Signaling

```typescript
// 6. Connect to WebSocket signaling server
ws = new WebSocket('ws://localhost:8000/ws/room123')

// 7. Authenticate
ws.onmessage → type: "auth_required"
ws.send({ type: "auth_token", token: "jwt-token" })

// 8. Server confirms auth
ws.onmessage → type: "auth_success"

// 9. Server sends existing peers
ws.onmessage → type: "users_in_room"
  {
    users: [
      { client_id: "client-abc", username: "Alice" },
      { client_id: "client-xyz", username: "Bob" }
    ]
  }
```

### Phase 3: Peer Connection Setup

```typescript
// For each existing peer, create RTCPeerConnection

// 10. Create peer connection with ICE config
const peer = new Peer({
  initiator: true,  // You're creating the offer
  stream: localMediaStream,
  config: {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "turn:localhost:3478", username: "...", credential: "..." }
    ]
  }
})

// 11. Peer starts generating offer
peer.on('signal', (signal) => {
  if (signal.type === 'offer') {
    // Send offer via WebSocket
    ws.send({
      type: 'offer',
      offer: signal,
      to: 'client-abc'
    })
  }
})
```

### Phase 4: ICE Candidate Gathering

**This is where TURN comes in!**

```typescript
// Browser automatically gathers ICE candidates:

// Host candidate (local IP)
candidate: {
  type: "host",
  ip: "192.168.1.5",
  port: 54321
}

// Server reflexive candidate (public IP via STUN)
candidate: {
  type: "srflx", 
  ip: "203.0.113.5",
  port: 12345,
  relatedAddress: "192.168.1.5"
}

// Relay candidate (via TURN)
candidate: {
  type: "relay",
  ip: "127.0.0.1",  // TURN server IP
  port: 3478,
  relatedAddress: "203.0.113.5"
}

// All candidates sent via WebSocket
ws.send({
  type: 'ice_candidate',
  candidate: candidate,
  to: 'client-abc'
})
```

### Phase 5: Answer and Connection

```typescript
// Remote peer receives offer

// 12. Remote peer creates answer
remote.on('signal', (signal) => {
  if (signal.type === 'answer') {
    // Send answer back via WebSocket
    ws.send({
      type: 'answer',
      answer: signal,
      to: 'client-you'
    })
  }
})

// 13. Your peer receives answer
ws.onmessage → type: "answer"
peer.signal(answer)

// 14. Both peers receive ICE candidates
ws.onmessage → type: "ice_candidate"
peer.signal(candidate)

// 15. Browser tries candidates in order
// Priority: host > srflx > relay
```

### Phase 6: Media Flow

```typescript
// 16. Connection established!
peer.on('connect', () => {
  console.log('Peer connected')
})

// 17. Receive remote stream
peer.on('stream', (remoteStream) => {
  // Display remote video
  videoElement.srcObject = remoteStream
})

// Media flows through best available path:
// ✅ Best: Direct P2P (host)
// ✅ Good: Via STUN (srflx) 
// ✅ Fallback: Via TURN (relay)
```

## Message Flow Diagram

```
Client A                 WebSocket Server                Client B
   |                            |                            |
   |--- connect --------------->|                            |
   |<-- auth_required ----------|                            |
   |--- auth_token ------------>|                            |
   |<-- auth_success -----------|                            |
   |                            |<--- connect ---------------|
   |                            |---- auth_required -------->|
   |                            |<--- auth_token ------------|
   |                            |---- auth_success --------->|
   |<-- users_in_room ----------|                            |
   |                            |---- users_in_room -------->|
   |                            |                            |
   |                   (ICE gathering starts)                |
   |                            |                            |
   |--- offer ----------------->|                            |
   |                            |---- offer ---------------->|
   |                            |                            |
   |--- ice_candidate --------->|                            |
   |                            |---- ice_candidate -------->|
   |                            |                            |
   |                            |<--- answer ---------------|
   |<-- answer -----------------|                            |
   |                            |                            |
   |                            |<--- ice_candidate ---------|
   |<-- ice_candidate ----------|                            |
   |                            |                            |
   |============ Media Flows (possibly via TURN) ===========|
```

## Backend Requirements

### 1. WebSocket Signaling Server (Required)

**Endpoints:**
- `ws://localhost:8000/ws/{roomId}` - WebSocket connection

**Messages to Handle:**
```typescript
// Client → Server
{
  type: "auth_token",
  token: "jwt-token"
}

// Server → Client
{
  type: "auth_success",
  user: { username: "..." }
}

// Server → Client
{
  type: "users_in_room",
  users: [{ client_id: "...", username: "..." }]
}

// Client → Server (relayed to target)
{
  type: "offer",
  offer: { sdp: "...", type: "offer" },
  to: "client-id"
}

// Client → Server (relayed to target)
{
  type: "answer",
  answer: { sdp: "...", type: "answer" },
  to: "client-id"
}

// Client → Server (relayed to target)
{
  type: "ice_candidate",
  candidate: { candidate: "...", sdpMid: "...", sdpMLineIndex: 0 },
  to: "client-id"
}

// Server → Client
{
  type: "user_joined",
  client_id: "...",
  username: "..."
}

// Server → Client
{
  type: "user_left",
  client_id: "..."
}
```

### 2. TURN Credentials API (Required)

**Endpoint:**
```
GET /auth/turn-credentials
Authorization: Bearer {jwt-token}
```

**Response:**
```json
{
  "urls": "turn:localhost:3478",
  "username": "1697654400:user123",
  "credential": "generated-hmac-hash"
}
```

**Implementation:**
```python
import hmac
import hashlib
import base64
from datetime import datetime, timedelta

def generate_turn_credentials(username: str):
    TURN_SECRET = "your-secret-key"
    TTL = 86400  # 24 hours
    
    timestamp = int((datetime.now() + timedelta(seconds=TTL)).timestamp())
    turn_username = f"{timestamp}:{username}"
    
    mac = hmac.new(
        TURN_SECRET.encode('utf-8'),
        turn_username.encode('utf-8'),
        hashlib.sha1
    )
    credential = base64.b64encode(mac.digest()).decode('utf-8')
    
    return {
        "urls": "turn:localhost:3478",
        "username": turn_username,
        "credential": credential
    }
```

### 3. Coturn TURN Server (Required)

**Configuration:** `turnserver.conf`
```conf
listening-port=3478
external-ip=127.0.0.1
realm=localhost

# Match server's TURN_SECRET
use-auth-secret
static-auth-secret=your-secret-key

fingerprint
lt-cred-mech
verbose
```

**Start:**
```bash
turnserver -c turnserver.conf
```

## What Happens When Two Clients Join

### Timeline

```
T=0s: Client A joins room "abc123"
  - Connects to WebSocket
  - Authenticates
  - Receives: users_in_room = []
  - Waits for peers

T=5s: Client B joins room "abc123"
  - Connects to WebSocket
  - Authenticates
  - Receives: users_in_room = [Client A]
  
T=5s: Server notifies Client A
  - Sends: user_joined = Client B

T=6s: Client A creates offer for Client B
  - Creates peer connection with ICE config
  - Starts ICE gathering (including TURN)
  - Generates SDP offer
  - Sends offer to Client B via WebSocket

T=6s: Client B receives offer
  - Creates peer connection
  - Sets remote description (offer)
  - Starts ICE gathering
  - Generates SDP answer
  - Sends answer to Client A via WebSocket

T=7s: ICE candidates exchange
  - Both clients gather candidates
  - Host candidates (local IPs)
  - STUN candidates (public IPs)
  - TURN candidates (relay via TURN server)
  - All candidates sent via WebSocket

T=8s: Connection established
  - Browser selects best candidate pair
  - ICE connection state: connected
  - Media starts flowing

T=8s: Both clients see each other
  - Client A sees Client B's video
  - Client B sees Client A's video
```

## Debugging Steps

### 1. Check TURN Credentials Fetch

**Browser Console:**
```
[useWebRTC] Fetching TURN credentials from server...
[useWebRTC] TURN credentials received: turn:localhost:3478
[useWebRTC] ICE servers configured with STUN and TURN
```

**Network Tab:**
```
GET /auth/turn-credentials
Status: 200
Response: { urls: "...", username: "...", credential: "..." }
```

### 2. Check WebSocket Connection

**Browser Console:**
```
[useWebRTC] Connecting to signaling server with ICE config: {...}
[useWebRTC] Connecting to WebSocket: ws://localhost:8000/ws/room123
[useWebRTC] WebSocket connected, client ID: client-xxx
[useWebRTC] Received message: auth_required
[useWebRTC] Received message: auth_success
[useWebRTC] Received message: users_in_room
```

### 3. Check Peer Creation

**Browser Console:**
```
[useWebRTC] Creating initiator peer for: client-abc Alice
[useWebRTC] Sending signal to client-abc : offer
[useWebRTC] Received message: answer
[useWebRTC] Received message: ice_candidate
[useWebRTC] Received stream from: client-abc
```

### 4. Check ICE Candidates in chrome://webrtc-internals

Look for:
- **host** candidates (local network)
- **srflx** candidates (via STUN)
- **relay** candidates (via TURN) ← This confirms TURN is working

### 5. Check Coturn Logs

```bash
tail -f /var/log/turnserver.log
```

Look for:
- Authentication attempts
- Allocation requests
- Data relaying (if TURN is being used)

## Common Issues

### Issue: Peers Don't See Each Other

**Cause:** WebSocket signaling not working

**Check:**
1. Is WebSocket server running?
2. Is WebSocket connection established?
3. Are signaling messages being exchanged?
4. Check browser console for WebSocket errors

### Issue: Connection Fails Behind Firewall

**Cause:** TURN not configured or not working

**Check:**
1. Is Coturn running? `netstat -an | grep 3478`
2. Are TURN credentials being fetched?
3. Are relay candidates appearing in ICE candidates?
4. Check Coturn logs for authentication failures

### Issue: TURN Credentials Invalid

**Cause:** Secret mismatch

**Check:**
1. Server's `TURN_SECRET` matches Coturn's `static-auth-secret`
2. Timestamp in username is in the future
3. HMAC-SHA1 algorithm is used correctly
4. Credential is base64 encoded

## Summary

### What Each Component Does

| Component | Purpose | Required |
|-----------|---------|----------|
| **WebSocket Server** | Signaling (peer discovery, SDP exchange, ICE exchange) | ✅ Yes |
| **TURN Credentials API** | Generate time-limited TURN credentials | ✅ Yes |
| **Coturn TURN Server** | Relay media when P2P fails | ✅ Yes (for NAT/firewall) |
| **STUN Server** | Discover public IP addresses | ✅ Yes |

### The Flow in One Sentence

**Peers find each other via WebSocket signaling, exchange connection info (including TURN candidates), and establish a connection with media flowing either directly or through the TURN relay.**

### Key Takeaway

**TURN doesn't replace signaling - it's a media relay that gets discovered during ICE candidate gathering and used as a fallback when direct P2P connection fails.**

Now your application should work with both clients seeing each other!

