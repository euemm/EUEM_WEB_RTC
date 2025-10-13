# EUEM WebRTC Client - Complete Documentation

A modern WebRTC video conferencing client built with Next.js, TypeScript, and Tailwind CSS.

## Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [Tech Stack](#tech-stack)
4. [Prerequisites](#prerequisites)
5. [Installation](#installation)
6. [Environment Setup](#environment-setup)
7. [Project Structure](#project-structure)
8. [Usage](#usage)
9. [Authentication](#authentication)
10. [Server Requirements](#server-requirements)
11. [TURN Server Setup](#turn-server-setup)
12. [Security](#security)
13. [Troubleshooting](#troubleshooting)
14. [Implementation Details](#implementation-details)
15. [Production Deployment](#production-deployment)
    - [PM2 Process Manager](#pm2-process-manager)
    - [Nginx Reverse Proxy](#nginx-reverse-proxy)
16. [Browser Support](#browser-support)
17. [License](#license)

---

## Overview

EUEM WebRTC Client is a secure, modern video conferencing application that supports multiple participants, JWT authentication, and works even behind strict NATs/firewalls using TURN server relay.

## Features

- JWT-based authentication with secure login
- Real-time video and audio communication
- Room-based video conferencing
- Multiple participants support
- Audio/Video toggle controls
- Responsive and modern UI
- Dark mode support
- WebSocket authentication with challenge-response
- TURN server support for connections behind strict NATs/firewalls
- Configurable STUN/TURN servers
- Dynamic TURN credential generation
- Immediate disconnect detection

## Tech Stack

- **Framework:** Next.js 14 with App Router
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **WebRTC:** Simple-Peer
- **Signaling:** Native WebSocket API

## Prerequisites

- Node.js 18.x or higher
- npm or yarn package manager
- A running signaling server (for WebRTC signaling)
- Coturn TURN server (for NAT traversal)

---

## Installation

1. Install dependencies:

```bash
npm install
```

2. Copy the example environment file and configure it:

```bash
cp .env.example .env
```

3. Update the `.env` file with your signaling server URL and other configurations.

## Development

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Building for Production

Build the application:

```bash
npm run build
```

Start the production server:

```bash
npm start
```

---

## Environment Setup

Create a `.env` file in the root directory with the following content:

```env
# API Base URL (for authentication and signaling) - MUST use HTTPS
NEXT_PUBLIC_API_BASE_URL=https://localhost:3001

# WebRTC Signaling Server Configuration (WebSocket URL)
NEXT_PUBLIC_SIGNALING_SERVER_URL=ws://localhost:8000

# WebRTC Configuration
NEXT_PUBLIC_STUN_SERVER_URL=stun:stun.l.google.com:19302

# Note: TURN credentials are now fetched dynamically from the server
# No client-side TURN configuration needed

# Application Configuration
NEXT_PUBLIC_APP_NAME=EUEM WebRTC Client
NEXT_PUBLIC_MAX_PARTICIPANTS=10
```

### Environment Variables Explanation

#### NEXT_PUBLIC_API_BASE_URL
The base URL for the API server that handles authentication and signaling.
- **MUST use HTTPS protocol** (not HTTP)
- Default: `https://localhost:3001`
- Authentication endpoint: `{API_BASE_URL}/auth/login`
- The client will automatically convert HTTP to HTTPS with a warning
- Update this to your deployed API server URL in production

#### NEXT_PUBLIC_SIGNALING_SERVER_URL
The WebSocket URL of your WebRTC signaling server. This server handles the exchange of connection information between peers.
- Default: `ws://localhost:8000`
- WebSocket connections are made directly to `{SIGNALING_SERVER_URL}/ws/{roomId}`
- Must be a WebSocket URL (ws:// or wss://)
- Must support native WebSocket connections (not Socket.IO) with JWT authentication
- Update this to your deployed signaling server URL in production (use wss:// for secure connections)

#### NEXT_PUBLIC_STUN_SERVER_URL
STUN (Session Traversal Utilities for NAT) server URL for NAT traversal.
- Default: `stun:stun.l.google.com:19302` (Google's public STUN server)
- Other options: `stun:stun1.l.google.com:19302`, `stun:stun2.l.google.com:19302`

### Important Notes

1. All environment variables prefixed with `NEXT_PUBLIC_` are exposed to the browser
2. Never put sensitive credentials in `NEXT_PUBLIC_` variables
3. Restart the development server after changing environment variables
4. The `.env` file is git-ignored for security
5. WebSocket connections are made to `{SIGNALING_SERVER_URL}/ws/{roomId}` where `{roomId}` is the room identifier

---

## Project Structure

```
src/
├── app/
│   ├── layout.tsx          # Root layout component
│   ├── page.tsx            # Home page with auth flow
│   └── globals.css         # Global styles
├── components/
│   ├── Login.tsx           # Authentication login form
│   ├── JoinRoom.tsx        # Room joining interface
│   ├── VideoRoom.tsx       # Main video conferencing room
│   └── VideoPlayer.tsx     # Individual video player component
├── hooks/
│   └── useWebRTC.ts        # WebRTC connection with JWT auth
├── services/
│   └── authService.ts      # Authentication service
└── types/
    ├── auth.ts             # Authentication type definitions
    └── webrtc.ts           # WebRTC type definitions
```

---

## Usage

1. Login with your credentials (requires authentication server)
2. Enter your name and either create a new room or join an existing one
3. Share the room ID with others to invite them
4. Use the controls at the bottom to toggle audio/video or leave the room
5. Click logout to end your session

---

## Authentication

### Authentication Flow

The application implements JWT-based authentication:

1. User enters username and password
2. Client sends credentials to `/auth/login` endpoint
3. Server validates and returns JWT token
4. Client stores JWT in localStorage
5. WebSocket connection includes JWT in auth
6. Server challenges: `auth:challenge`
7. Client responds with JWT: `auth:token`
8. Server validates and emits: `auth:success`
9. RTC signaling begins

### User Login Flow

```
Client                     Auth Server
  |                             |
  |  POST /auth/login          |
  |  { username, password }    |
  |--------------------------->|
  |                             |
  |  200 OK                    |
  |  { token, user }           |
  |<---------------------------|
  |                             |
  | Store JWT in localStorage  |
  |                             |
```

### WebSocket Authentication Flow

```
Client                     Signaling Server
  |                             |
  |  Connect with auth.token   |
  |--------------------------->|
  |                             |
  |  auth:challenge            |
  |<---------------------------|
  |                             |
  |  auth:token { token }      |
  |--------------------------->|
  |                             |
  |  Verify JWT                |
  |                             |
  |  auth:success              |
  |<---------------------------|
  |                             |
  | Ready for RTC signaling    |
  |                             |
```

### Authentication Service

Location: `src/services/authService.ts`

The `AuthService` class provides:
- `login(credentials)` - Authenticates user and stores JWT
- `getToken()` - Retrieves stored JWT
- `logout()` - Clears authentication data
- `isAuthenticated()` - Checks if user has valid token

Token storage: `localStorage` (key: `euem_jwt_token`)

### API Endpoint: POST /auth/login

Authenticate user and receive JWT token.

**URL**: `{API_BASE_URL}/auth/login`

**Request:**
```json
{
  "username": "string",
  "password": "string"
}
```

**Response (200 OK):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "user-id",
    "username": "username"
  }
}
```

**Response (401 Unauthorized):**
```json
{
  "message": "Invalid credentials"
}
```

---

## Server Requirements

This document outlines the required server-side implementation for the EUEM WebRTC Client.

### Security Requirements

The server should implement:

- **HTTPS** for API endpoints (recommended for production)
- **WebSocket** connections at `/ws/{roomId}` endpoint
- JWT authentication for WebSocket connections
- Proper CORS configuration

### WebSocket Endpoint

The signaling server must implement native WebSocket at the following endpoint:

**Endpoint:** `ws://localhost:8000/ws/{roomId}`

Where `{roomId}` is the room identifier that clients will connect to.

**Important:** The client uses native WebSocket API (not Socket.IO). The server must handle WebSocket connections directly and exchange JSON messages.

### WebSocket Message Types

All messages are sent as JSON strings with a `type` field to identify the message type.

#### Server-to-Client Messages

##### auth:success
Sent after successful JWT validation.

```json
{
  "type": "auth:success"
}
```

##### auth:failed
Sent when JWT validation fails.

```json
{
  "type": "auth:failed",
  "message": "Invalid token"
}
```

##### users-in-room
Sent to a user after they join a room, contains list of existing users.

```json
{
  "type": "users-in-room",
  "users": [
    {
      "socketId": "client-123",
      "userName": "John"
    },
    {
      "socketId": "client-456",
      "userName": "Jane"
    }
  ]
}
```

##### user-joined
Broadcast to all users in a room when a new user joins.

```json
{
  "type": "user-joined",
  "socketId": "client-123",
  "userName": "John"
}
```

##### user-left
Broadcast to all users in a room when a user leaves.

```json
{
  "type": "user-left",
  "socketId": "client-123"
}
```

##### signal
Forward WebRTC signaling data between peers.

```json
{
  "type": "signal",
  "signal": {},
  "from": "client-123",
  "userName": "John"
}
```

#### Client-to-Server Messages

##### auth
Client sends JWT token for authentication immediately after connection.

```json
{
  "type": "auth",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "clientId": "client-123"
}
```

##### join-room
Client requests to join a video room. Must be authenticated first.

```json
{
  "type": "join-room",
  "roomId": "room123",
  "userName": "John",
  "clientId": "client-123"
}
```

##### signal
Client sends WebRTC signaling data to another peer.

```json
{
  "type": "signal",
  "signal": {},
  "to": "client-456",
  "from": "client-123",
  "userName": "John"
}
```

### Server Environment Variables

```env
JWT_SECRET=your-secret-key
PORT=8000
CORS_ORIGIN=http://localhost:3000
TURN_SERVER_URL=turn:localhost:3478
TURN_SECRET=your-secret-key
```

---

## TURN Server Setup

TURN (Traversal Using Relays around NAT) servers are essential for establishing connections when peers are behind strict NATs or firewalls.

### When Do You Need a TURN Server?

- Peers are behind symmetric NATs
- Corporate firewalls block peer-to-peer connections
- VPN or proxy configurations prevent direct connections
- Testing WebRTC in restrictive network environments

### Quick Start (Localhost Development)

#### 1. Install Coturn

**macOS:**
```bash
brew install coturn
```

**Ubuntu/Debian:**
```bash
sudo apt-get update
sudo apt-get install coturn
```

**Docker:**
```bash
docker pull coturn/coturn
```

#### 2. Configure Coturn

Create `turnserver.conf`:

```conf
# TURN server listening port
listening-port=3478

# External IP address (use your local IP or 127.0.0.1 for localhost)
external-ip=127.0.0.1

# Realm for authentication
realm=localhost

# Use time-limited credentials
use-auth-secret
static-auth-secret=your-secret-key

# Credential lifetime (should match or exceed TURN_TTL)
max-allocate-lifetime=86400

# Allow fingerprinting
fingerprint

# Use long-term credentials mechanism
lt-cred-mech

# Logging
verbose
```

**Important:** The `static-auth-secret` in Coturn must match the `TURN_SECRET` used in your server code.

#### 3. Start TURN Server

```bash
# Using system installation
turnserver -c turnserver.conf

# Using Docker
docker run -d --network=host \
  -v $(pwd)/turnserver.conf:/etc/coturn/turnserver.conf \
  coturn/coturn
```

#### 4. Configure Server-Side

**Server Environment Variables:**
```env
TURN_SERVER_URL=turn:localhost:3478
TURN_SECRET=your-secret-key
JWT_SECRET=your-jwt-secret
```

#### 5. Implement TURN Credentials API

The server must implement the `/auth/turn-credentials` endpoint:

**Endpoint:** `GET /auth/turn-credentials`

**Authentication:** Bearer JWT token (required)

**Response Format:**
```json
{
  "urls": "turn:localhost:3478",
  "username": "1697654400:user123",
  "credential": "generated-credential-hash"
}
```

**Node.js/Express Example:**

```javascript
const crypto = require('crypto');

const TURN_SERVER_URL = process.env.TURN_SERVER_URL || 'turn:localhost:3478';
const TURN_SECRET = process.env.TURN_SECRET || 'your-secret-key';
const TURN_TTL = 86400; // 24 hours

function generateTurnCredentials(username) {
  const timestamp = Math.floor(Date.now() / 1000) + TURN_TTL;
  const turnUsername = `${timestamp}:${username}`;
  
  const hmac = crypto.createHmac('sha1', TURN_SECRET);
  hmac.update(turnUsername);
  const turnPassword = hmac.digest('base64');
  
  return {
    urls: TURN_SERVER_URL,
    username: turnUsername,
    credential: turnPassword
  };
}

router.get('/auth/turn-credentials', authenticateToken, (req, res) => {
  try {
    const credentials = generateTurnCredentials(req.user.username);
    res.json(credentials);
  } catch (error) {
    console.error('Error generating TURN credentials:', error);
    res.status(500).json({ error: 'Failed to generate credentials' });
  }
});
```

**Python/FastAPI Example:**

```python
from fastapi import APIRouter, Depends, HTTPException, Header
from datetime import datetime, timedelta
import hashlib
import hmac
import base64
import os

TURN_SERVER_URL = os.getenv('TURN_SERVER_URL', 'turn:localhost:3478')
TURN_SECRET = os.getenv('TURN_SECRET', 'your-secret-key')
TURN_TTL = 86400  # 24 hours

def generate_turn_credentials(username: str):
    timestamp = int((datetime.now() + timedelta(seconds=TURN_TTL)).timestamp())
    turn_username = f"{timestamp}:{username}"
    
    mac = hmac.new(
        TURN_SECRET.encode('utf-8'),
        turn_username.encode('utf-8'),
        hashlib.sha1
    )
    turn_password = base64.b64encode(mac.digest()).decode('utf-8')
    
    return {
        "urls": TURN_SERVER_URL,
        "username": turn_username,
        "credential": turn_password
    }

@router.get("/auth/turn-credentials")
async def get_turn_credentials(user = Depends(verify_token)):
    try:
        credentials = generate_turn_credentials(user['username'])
        return credentials
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to generate credentials")
```

### Testing TURN Server

#### 1. Check if Server is Running

```bash
# Check listening ports
netstat -an | grep 3478

# Test with netcat
nc -vz localhost 3478
```

#### 2. Verify in Browser Console

When your WebRTC application connects, you should see:

```
[useWebRTC] Fetching TURN credentials from server...
[useWebRTC] TURN credentials received: turn:localhost:3478
[useWebRTC] ICE servers configured with STUN and TURN
```

#### 3. Check WebRTC Internals

1. Open Chrome/Edge: `chrome://webrtc-internals`
2. Start a video call
3. Look for "relay" candidates in the ICE candidates section
4. Check connection stats to verify TURN is being used

### Production Deployment

For production use:

1. Deploy Coturn on a server with public IP address
2. Configure TLS certificates for secure TURN (turns://)
3. Update environment variables:
```env
TURN_SERVER_URL=turns:turn.example.com:5349
```
4. Implement time-limited credentials for better security
5. Set up monitoring and rate limiting
6. Consider using managed TURN services for production

### Security Benefits of Dynamic TURN Credentials

1. **Time-Limited Credentials**: Expire after TTL, preventing reuse
2. **Per-User Credentials**: Each user gets unique credentials tied to their username
3. **No Client-Side Secrets**: TURN secret never exposed to the client
4. **Token-Based Access**: Only authenticated users can get TURN credentials
5. **Server-Side Control**: Easy to disable, rate-limit, or audit TURN access

---

## Security

### Secure Communication Protocol

#### HTTPS/WSS Only

**All communication uses secure protocols:**

- **HTTPS** (Hypertext Transfer Protocol Secure) for API requests
- **WSS** (WebSocket Secure) for real-time signaling

**Why this matters:**
- Encrypts all data in transit
- Prevents man-in-the-middle attacks
- Protects JWT tokens from interception
- Ensures data integrity

### Automatic Protocol Enforcement

The client automatically enforces secure protocols:

```typescript
// In authService.ts
const ensureHttps = (url: string): string => {
  if (url.startsWith("http://")) {
    console.warn("Converting HTTP to HTTPS for security");
    return url.replace("http://", "https://");
  }
  return url;
};

// In useWebRTC.ts
const ensureSecureProtocol = (url: string): string => {
  if (url.startsWith("http://")) {
    console.warn("Converting HTTP to HTTPS for secure WebSocket (WSS) connection");
    return url.replace("http://", "https://");
  }
  if (url.startsWith("ws://")) {
    console.warn("Converting WS to WSS for secure WebSocket connection");
    return url.replace("ws://", "wss://");
  }
  return url;
};
```

### SSL/TLS Certificates

#### Development Environment

**Self-Signed Certificates:**
```bash
openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes
```

**Browser Warnings:**
- Browsers will show security warnings
- You can accept the certificate for local development
- These certificates are NOT suitable for production

#### Production Environment

**Certificate Authority (CA) Certificates:**

**Option 1: Let's Encrypt (Recommended)**
- Free, automated certificate management
- Trusted by all major browsers
- Auto-renewal available

```bash
# Using certbot
certbot certonly --standalone -d yourdomain.com
```

**Option 2: Commercial CA**
- Digicert, GlobalSign, Comodo, etc.
- Extended validation options
- Wildcard certificates available

### WebRTC Security

#### ICE Servers

**STUN Server:**
```
stun:stun.l.google.com:19302
```
- No authentication required
- Public STUN servers acceptable
- Used only for NAT traversal discovery

**TURN Server:**
- Authentication required
- Relays media when direct connection fails
- Credentials are time-limited and fetched from server

#### Peer-to-Peer Encryption

WebRTC provides built-in encryption:
- **DTLS** (Datagram Transport Layer Security) for data channels
- **SRTP** (Secure Real-time Transport Protocol) for media
- End-to-end encryption between peers
- No server can decrypt media streams

### Security Checklist

#### Client-Side
- HTTPS enforced for all API requests
- WSS enforced for all WebSocket connections
- Automatic protocol conversion with warnings
- JWT authentication implemented
- Token validation on connection
- Logout clears all authentication data
- Error handling for auth failures

#### Server-Side Requirements
- HTTPS/TLS enabled with valid certificates
- WSS enabled for WebSocket connections
- JWT validation on connection
- JWT validation for all signaling messages
- Room-based access control
- Rate limiting on auth endpoints
- CORS properly configured
- Message payload validation

### Vulnerability Mitigation

#### XSS (Cross-Site Scripting)
- React automatically escapes user input
- No dangerouslySetInnerHTML used
- Content Security Policy recommended

#### CSRF (Cross-Site Request Forgery)
- JWT in localStorage (not cookies)
- Origin validation on server
- CORS properly configured

#### Man-in-the-Middle
- HTTPS/WSS encryption mandatory
- Certificate validation in production
- No downgrade to HTTP/WS allowed

#### Token Theft
- HTTPS prevents interception
- localStorage same-origin policy
- Tokens cleared on logout
- Consider httpOnly cookies for enhanced security

#### Replay Attacks
- Challenge-response authentication
- Token expiration
- Server-side validation

---

## Troubleshooting

### Debugging: No Network Activity

If you don't see any network requests or WebSocket connections when joining a room, follow these steps:

#### Step 1: Check Browser Console

Open Chrome DevTools (F12) and check the Console tab for errors.

**Look for:**
- Authentication errors
- WebSocket connection errors
- getUserMedia errors (camera/microphone permissions)

#### Step 2: Check Network Tab

In Chrome DevTools, go to Network tab:

1. **Filter by "WS"** to see WebSocket connections
2. **Filter by "Fetch/XHR"** to see API requests

**What You Should See:**

During Login:
```
POST http://localhost:3001/auth/login
Status: 200 OK
Response: { token: "...", user: {...} }
```

When Joining Room:
```
WebSocket connection to: ws://localhost:3001/
Status: 101 Switching Protocols
```

#### Step 3: Check Authentication

Open Console and type:
```javascript
localStorage.getItem('euem_jwt_token')
```

**Expected:** Should return a JWT token string
**If null:** You're not authenticated - login first

#### Step 4: Verify Signaling Server

The signaling server must be running on the configured port.

**Check your .env file:**
```bash
cat .env | grep SIGNALING_SERVER_URL
```

**Test if server is running:**
```bash
curl http://localhost:3001
# or
curl http://localhost:3001/health
```

#### Step 5: Check Camera/Microphone Permissions

The WebSocket connection only starts AFTER getting media permissions.

**Check if browser is asking for permissions:**
- Look for permission popup in address bar
- Check browser settings for blocked permissions

**Grant permissions:**
- Click the camera icon in the address bar
- Allow camera and microphone access

### Common Issues

#### Issue 1: No Login Request
**Symptom:** No POST to /auth/login  
**Cause:** Not clicking the login button  
**Fix:** Fill in username/password and click "Sign In"

#### Issue 2: Login Fails
**Symptom:** POST request returns 401/500  
**Cause:** Server not running or invalid credentials  
**Fix:** 
- Ensure signaling server is running
- Check server logs for errors
- Verify credentials are correct

#### Issue 3: No WebSocket Connection
**Symptom:** No WS connection in Network tab  
**Cause:** 
- Not clicking "Join Room" button
- Camera/microphone permission denied
- Server not running

**Fix:**
- Click "Join Room" after login
- Grant camera/microphone permissions
- Ensure server supports WebSocket connections

#### Issue 4: WebSocket Connection Fails
**Symptom:** WS connection shows error  
**Common Errors:**
- `net::ERR_CONNECTION_REFUSED` - Server not running
- `WebSocket is closed before the connection is established` - Wrong URL
- `401 Unauthorized` - JWT token invalid

**Fix:**
- Start signaling server
- Check SIGNALING_SERVER_URL in .env
- Re-login to get fresh token

### Disconnect Detection Issues

#### Video Still Shows After Disconnect

**Possible causes:**
1. Server not sending `user_left` message
2. Server not calling disconnect handler in `finally` block
3. `client_id` mismatch between join and leave messages

**Debug steps:**
1. Check server logs - is disconnect handler called?
2. Check browser console - receiving `user_left` message?
3. Check `client_id` matches in both messages

#### Video Takes Too Long to Disappear

**If > 30 seconds:**
- Only relying on peer connection close (ICE timeout)
- Server notification not working
- Fix: Implement server-side disconnect handler

**If 5-30 seconds:**
- Normal ICE connection timeout
- This is acceptable fallback behavior
- Server notification would make it instant

### TURN Server Issues

#### TURN Credentials Not Loading

**Problem:** Client logs show `Failed to fetch TURN credentials`

**Solutions:**
1. Verify API endpoint is implemented: `/auth/turn-credentials`
2. Check server logs for errors
3. Verify JWT token is valid and not expired
4. Ensure API base URL is correct in `.env`
5. Check CORS configuration on server

#### Invalid Credentials

**Problem:** TURN authentication fails

**Solutions:**
1. Verify `TURN_SECRET` matches between server and Coturn
2. Check Coturn is configured with `use-auth-secret`
3. Verify timestamp in username is in the future
4. Check credential is properly base64 encoded

#### Connection Still Fails

**Problem:** WebRTC connection doesn't establish

**Solutions:**
1. Verify Coturn server is running: `netstat -an | grep 3478`
2. Check firewall allows TURN traffic
3. Verify TURN URL is correct (turn: not turns: for non-TLS)
4. Check WebRTC internals: `chrome://webrtc-internals`
5. Look for relay candidates in ICE gathering

### Quick Checklist

- Signaling server is running
- Environment variables are correct (.env file)
- Logged in successfully (JWT token in localStorage)
- Clicked "Join Room" button
- Granted camera/microphone permissions
- Browser DevTools open to check Network/Console
- No errors in console
- TURN server is running (if needed)

---

## Implementation Details

### Disconnect Detection

The application uses a dual detection system for immediate disconnect detection:

#### 1. Client-Side Peer Connection Monitoring

The client listens for WebRTC peer connection close events:

```javascript
peer.on("close", () => {
  console.log("[useWebRTC] Peer connection closed for:", peerId);
  handleUserLeft(peerId);
});
```

**When it triggers:**
- Network disconnection
- Browser/tab closed
- Peer connection fails
- ICE connection drops

**Response time:** ~5-30 seconds (depends on ICE timeout)

#### 2. Server-Side Disconnect Notification

The server sends `user_left` message when WebSocket closes:

```python
finally:
    await websocket_handler.disconnect(websocket, room_id)
    # This broadcasts user_left to all remaining users
```

**When it triggers:**
- WebSocket closes
- Connection lost
- User navigates away
- Browser closed

**Response time:** Immediate (milliseconds)

### WebRTC Duplicate Peer Connection Fixes

#### Problem
Users were seeing multiple duplicate video windows due to:
1. Server broadcasting to sender
2. Double peer creation (on both `user_joined` AND receiving `offer`)
3. No client ID tracking
4. No duplicate prevention

#### Solution
1. Removed duplicate peer creation
2. Added stable client ID tracking from server
3. Added duplicate prevention checks
4. Added targeted signaling with `to` field
5. Better message handling with `from` field extraction

### Server-Side Improvements

The server implementation should:

1. **Track Client IDs** - Store client_id in connection metadata
2. **Send Users List** - New user receives list of existing users
3. **Don't Echo Messages** - Use `exclude_websocket` for all broadcasts
4. **Include Sender Info** - Add `from` and `username` to all messages
5. **Support Targeted Messaging** - Forward offers/answers to specific peers
6. **Call Disconnect Handler** - Always call in `finally` block to notify others

### WebRTC with TURN Flow

Complete connection flow:

1. **User logs in** → Receives JWT token
2. **User joins room** → useWebRTC hook initializes
3. **Fetch TURN credentials** → GET /auth/turn-credentials with JWT
4. **Build ICE configuration** → STUN + dynamic TURN credentials
5. **Get media access** → getUserMedia
6. **Connect to WebSocket** → Authenticate with JWT
7. **Server sends peers** → users_in_room message
8. **Create peer connections** → With ICE config including TURN
9. **ICE gathering starts** → Includes relay candidates via TURN
10. **Exchange offers/answers** → Via WebSocket signaling
11. **Exchange ICE candidates** → Via WebSocket signaling
12. **Connection established** → Media flows (direct or via TURN)

---

## Production Deployment

### PM2 Process Manager

PM2 is a production process manager for Node.js applications with built-in load balancing, monitoring, and auto-restart capabilities.

#### Prerequisites

PM2 should be installed globally:
```bash
npm install -g pm2
```

#### Quick Start

**1. Start the Application:**
```bash
npm run pm2:start
```
This will:
- Build the production version (`npm run build`)
- Start the app with PM2 using the ecosystem config
- Run on port 3030 by default

**2. View Application Status:**
```bash
pm2 status
# or
pm2 list
```

**3. View Logs:**
```bash
npm run pm2:logs
# or
pm2 logs euem-webrtc
```

**4. Monitor Application:**
```bash
npm run pm2:monit
# or
pm2 monit
```

#### Available PM2 Commands

**Start/Stop:**
```bash
npm run pm2:start    # Build and start the app
npm run pm2:stop     # Stop the app
npm run pm2:restart  # Restart the app (with downtime)
npm run pm2:reload   # Reload the app (zero downtime)
npm run pm2:delete   # Stop and remove from PM2
```

**Monitoring:**
```bash
npm run pm2:logs     # View real-time logs
npm run pm2:monit    # Interactive monitoring dashboard
```

**Direct PM2 Commands:**
```bash
pm2 status                       # Show all apps
pm2 logs euem-webrtc            # View logs
pm2 logs euem-webrtc --lines 100  # Last 100 lines
pm2 flush euem-webrtc           # Clear logs
pm2 describe euem-webrtc        # Detailed app info
pm2 restart euem-webrtc         # Restart app
pm2 stop euem-webrtc            # Stop app
pm2 delete euem-webrtc          # Remove app
```

#### PM2 Configuration

The PM2 configuration is in `ecosystem.config.js`:

```javascript
{
  name: 'euem-webrtc',           // App name
  instances: 1,                   // Number of instances
  exec_mode: 'cluster',          // Cluster mode for load balancing
  max_memory_restart: '1G',      // Auto-restart if memory exceeds 1GB
  autorestart: true,             // Auto-restart on crash
  watch: false,                  // Don't watch file changes in production
  env: {
    NODE_ENV: 'production',
    PORT: 3030,
    NEXT_PUBLIC_BASE_PATH: '/web-rtc',
  }
}
```

**Changing the Port:**

Edit `ecosystem.config.js`:
```javascript
env: {
  NODE_ENV: 'production',
  PORT: 3001,  // Change this
}
```

Then restart:
```bash
npm run pm2:restart
```

**Running Multiple Instances:**

For load balancing, edit `ecosystem.config.js`:
```javascript
instances: 'max',  // Use all CPU cores
// or
instances: 2,      // Run 2 instances
```

#### Auto-start on System Boot

**1. Save PM2 Process List:**
```bash
pm2 save
```

**2. Generate Startup Script:**
```bash
pm2 startup
```

This will output a command to run with sudo. Execute that command, then:
```bash
pm2 save
```

Now your app will auto-start when the system reboots.

#### PM2 Logs

Logs are stored in `./logs/`:
- `pm2-error.log` - Error logs
- `pm2-out.log` - Standard output logs
- `pm2-combined.log` - Combined logs

View logs in real-time:
```bash
tail -f logs/pm2-combined.log
```

#### PM2 vs npm start

**npm start:**
- Simple, single process
- No auto-restart on crash
- No log management
- No monitoring
- Stops when terminal closes

**PM2:**
- Process manager with auto-restart
- Cluster mode for load balancing
- Built-in log management
- Monitoring dashboard
- Runs as daemon (background)
- Auto-start on system boot
- Zero-downtime reloads

### Nginx Reverse Proxy

This application is configured to work behind nginx at the `/web-rtc/` subdirectory.

#### Configuration Applied

The app is configured to work with the base path `/web-rtc`:

1. **next.config.js**: Added `basePath` and `assetPrefix`
2. **ecosystem.config.js**: Added `NEXT_PUBLIC_BASE_PATH` environment variable
3. Port configured: `3030`

#### Deployment Steps

**1. Build the Application:**

```bash
npm run build
```

This will build the app with the `/web-rtc` base path configured.

**2. Start with PM2:**

```bash
npm run pm2:start
```

Or if already running:

```bash
npm run pm2:restart
```

The app will now be available at `http://localhost:3030/web-rtc/`

**3. Configure Nginx:**

Add the following to your nginx server block:

```nginx
# Serve the Next.js app from /web-rtc/ subdirectory
location /web-rtc/ {
    proxy_pass http://localhost:3030/web-rtc/;
    
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
    
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

# Handle Next.js static files
location /web-rtc/_next/ {
    proxy_pass http://localhost:3030/web-rtc/_next/;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    add_header Cache-Control "public, max-age=3600, immutable";
}
```

See `nginx.conf.example` for the complete configuration.

**4. Test Nginx Configuration:**

```bash
sudo nginx -t
```

**5. Reload Nginx:**

```bash
sudo nginx -s reload
# or
sudo systemctl reload nginx
```

#### Access Your App

After deployment, your app will be available at:

```
http://your-domain.com/web-rtc/
```

#### Changing the Base Path

If you need to use a different subdirectory (not `/web-rtc`):

**1. Update ecosystem.config.js:**

```javascript
env: {
  NEXT_PUBLIC_BASE_PATH: '/your-path',  // Change this
}
```

**2. Update nginx configuration:**

```nginx
location /your-path/ {
    proxy_pass http://localhost:3030/your-path/;
    ...
}
```

**3. Rebuild and restart:**

```bash
npm run build
npm run pm2:restart
sudo nginx -s reload
```

#### Development Mode with Base Path

For local development with the base path:

```bash
NEXT_PUBLIC_BASE_PATH=/web-rtc npm run dev
```

Then access at: `http://localhost:3000/web-rtc/`

#### Nginx Troubleshooting

**Static files (CSS/JS) not loading:**

Problem: Console shows 404 errors for `/_next/static/...` files

Solution:
1. Ensure nginx has the `/_next/` location block
2. Verify `assetPrefix` is set in `next.config.js`
3. Clear browser cache

**Pages return 404:**

Problem: Routes like `/web-rtc/page` return 404

Solution:
1. Ensure `basePath` matches in both `next.config.js` and nginx
2. Make sure nginx `proxy_pass` includes the trailing slash and base path
3. Restart both Next.js and nginx after config changes

**Home page works but navigation doesn't:**

Problem: Initial page loads but clicking links breaks

Solution:
- This usually means `basePath` is set but nginx isn't configured properly
- Ensure nginx `location` and `proxy_pass` both include `/web-rtc/`

**Blank page or loading forever:**

Problem: Page loads but shows nothing

Solution:
1. Check browser console for errors
2. Verify environment variable is set: `echo $NEXT_PUBLIC_BASE_PATH`
3. Rebuild: `npm run build && npm run pm2:restart`

**Quick Debug Checklist:**

```bash
# 1. Check if Next.js is running
curl http://localhost:3030/web-rtc/

# 2. Check nginx configuration
sudo nginx -t

# 3. Check PM2 logs
npm run pm2:logs

# 4. Check nginx access logs
sudo tail -f /var/log/nginx/access.log

# 5. Check nginx error logs
sudo tail -f /var/log/nginx/error.log

# 6. Verify environment variable
pm2 describe euem-webrtc | grep NEXT_PUBLIC_BASE_PATH
```

#### Complete Nginx Server Block Example

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Your app at subdirectory
    location /web-rtc/ {
        proxy_pass http://localhost:3030/web-rtc/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Next.js static files
    location /web-rtc/_next/ {
        proxy_pass http://localhost:3030/web-rtc/_next/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        add_header Cache-Control "public, max-age=3600, immutable";
    }

    # Optional: Other apps or static sites
    location / {
        root /var/www/html;
        index index.html;
    }
}
```

#### Disabling Base Path (Serve from Root)

If you want to serve from root (`/`) instead of `/web-rtc/`:

**1. Update ecosystem.config.js:**

Remove or set to empty:
```javascript
env: {
  NEXT_PUBLIC_BASE_PATH: '',  // Empty for root
}
```

**2. Update nginx:**

```nginx
location / {
    proxy_pass http://localhost:3030/;
    ...
}
```

**3. Rebuild:**

```bash
npm run build
npm run pm2:restart
```

#### Production Deployment Checklist

- [ ] Built with `npm run build`
- [ ] PM2 started with `npm run pm2:start`
- [ ] Nginx configured with `/web-rtc/` location
- [ ] Nginx configuration tested: `sudo nginx -t`
- [ ] Nginx reloaded: `sudo nginx -s reload`
- [ ] App accessible at `http://your-domain.com/web-rtc/`
- [ ] Static assets loading (check browser console)
- [ ] Navigation between pages works
- [ ] PM2 auto-start configured: `pm2 startup && pm2 save`
- [ ] Logs directory exists: `mkdir -p logs`
- [ ] Environment variables configured in `ecosystem.config.js`

---

## Browser Support

- Chrome 74+
- Firefox 66+
- Safari 12.1+
- Edge 79+

---

## License

MIT

---

## Additional Resources

### Key Concepts

**STUN vs TURN:**
- STUN: Discovers public IP addresses
- TURN: Relays media when direct P2P fails
- Both are needed for reliable WebRTC connections

**Signaling vs Media:**
- Signaling: WebSocket for peer discovery and coordination
- Media: Direct P2P (or via TURN) for audio/video streams
- They are separate channels serving different purposes

**Dynamic Credentials:**
- TURN credentials fetched from server at runtime
- Time-limited credentials for better security
- No hardcoded secrets in client code

### Architecture Overview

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

### What Each Component Does

| Component | Purpose | Required |
|-----------|---------|----------|
| **WebSocket Server** | Signaling (peer discovery, SDP exchange, ICE exchange) | Yes |
| **TURN Credentials API** | Generate time-limited TURN credentials | Yes |
| **Coturn TURN Server** | Relay media when P2P fails | Yes (for NAT/firewall) |
| **STUN Server** | Discover public IP addresses | Yes |

---

## Support and Contact

For issues or questions:
1. Check this documentation
2. Review browser console logs
3. Check server logs
4. Test endpoints with curl
5. Verify Coturn configuration
6. Check WebRTC internals in browser

Happy coding!
