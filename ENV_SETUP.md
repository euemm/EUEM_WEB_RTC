# Environment Variables Setup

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

## Environment Variables Explanation

### NEXT_PUBLIC_API_BASE_URL
The base URL for the API server that handles authentication and signaling.
- **MUST use HTTPS protocol** (not HTTP)
- Default: `https://localhost:3001`
- Authentication endpoint: `{API_BASE_URL}/auth/login`
- The client will automatically convert HTTP to HTTPS with a warning
- Update this to your deployed API server URL in production

### NEXT_PUBLIC_SIGNALING_SERVER_URL
The WebSocket URL of your WebRTC signaling server. This server handles the exchange of connection information between peers.
- Default: `ws://localhost:8000`
- WebSocket connections are made directly to `{SIGNALING_SERVER_URL}/ws/{roomId}`
- Must be a WebSocket URL (ws:// or wss://)
- Must support native WebSocket connections (not Socket.IO) with JWT authentication
- Update this to your deployed signaling server URL in production (use wss:// for secure connections)

### NEXT_PUBLIC_STUN_SERVER_URL
STUN (Session Traversal Utilities for NAT) server URL for NAT traversal.
- Default: `stun:stun.l.google.com:19302` (Google's public STUN server)
- Other options: `stun:stun1.l.google.com:19302`, `stun:stun2.l.google.com:19302`

### TURN Server Configuration

**Important:** TURN credentials are now fetched dynamically from the server API instead of being configured as environment variables.

The client fetches TURN credentials from the server endpoint:
```
GET /auth/turn-credentials
Authorization: Bearer <jwt-token>
```

This provides:
- Time-limited credentials
- Better security (no hardcoded secrets)
- Per-user credential tracking
- Easier credential rotation

For implementation details, see `TURN_CREDENTIALS_API.md`.

**Server-Side Requirements:**
- Implement `/auth/turn-credentials` endpoint
- Generate time-limited credentials using HMAC-SHA1
- Configure Coturn with `use-auth-secret` and `static-auth-secret`

**No client-side TURN environment variables are needed.**

### NEXT_PUBLIC_APP_NAME
Application name displayed in the UI.
- Default: `EUEM WebRTC Client`

### NEXT_PUBLIC_MAX_PARTICIPANTS
Maximum number of participants allowed in a room.
- Default: `10`
- Note: This is a soft limit and needs to be enforced in the application logic

## Quick Setup

Run this command to create your `.env` file:

```bash
cat > .env << 'EOF'
NEXT_PUBLIC_API_BASE_URL=https://localhost:3001
NEXT_PUBLIC_SIGNALING_SERVER_URL=ws://localhost:8000
NEXT_PUBLIC_STUN_SERVER_URL=stun:stun.l.google.com:19302
NEXT_PUBLIC_APP_NAME=EUEM WebRTC Client
NEXT_PUBLIC_MAX_PARTICIPANTS=10
EOF
```

## Important Notes

1. All environment variables prefixed with `NEXT_PUBLIC_` are exposed to the browser
2. Never put sensitive credentials in `NEXT_PUBLIC_` variables
3. Restart the development server after changing environment variables
4. The `.env` file is git-ignored for security
5. WebSocket connections are made to `{SIGNALING_SERVER_URL}/ws/{roomId}` where `{roomId}` is the room identifier

## SSL/TLS Setup for Local Development

For HTTPS locally, your server needs SSL certificates. You can generate self-signed certificates:

```bash
# Generate self-signed certificate (for development only)
openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes
```

Note: Production environments should use proper SSL certificates from a Certificate Authority (Let's Encrypt, etc.)

## TURN Server Setup for Localhost

TURN servers are essential for WebRTC connections when peers are behind strict NATs or firewalls. Here's how to set up a TURN server on localhost for development.

### Option 1: Using Coturn (Recommended)

Coturn is a popular, open-source TURN/STUN server implementation.

#### Installation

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

#### Configuration

1. Create a configuration file `turnserver.conf`:

```conf
# TURN server listening port
listening-port=3478

# External IP address (use your local IP or 127.0.0.1 for localhost)
external-ip=127.0.0.1

# Realm for authentication
realm=localhost

# User credentials (username:password format)
user=username:password

# Allow fingerprinting
fingerprint

# Use long-term credentials mechanism
lt-cred-mech

# Logging
verbose

# Allow localhost connections (for development only)
no-stun-backward-compatibility
```

2. Run the TURN server:

```bash
# Using system installation
turnserver -c turnserver.conf

# Using Docker
docker run -d --network=host \
  -v $(pwd)/turnserver.conf:/etc/coturn/turnserver.conf \
  coturn/coturn
```

#### Verify TURN Server

Test your TURN server using online tools or with the following command:

```bash
# Check if TURN server is running
netstat -an | grep 3478
```

### Option 2: Using Node.js turn-server

A lightweight TURN server implementation for Node.js.

#### Installation

```bash
npm install -g turn-server
```

#### Running

```bash
turn-server --port 3478 --authMech long \
  --credentials username:password \
  --realm localhost
```

### Server-Side Configuration

After setting up your TURN server, configure the server-side API to generate credentials:

**Server Environment Variables:**
```env
TURN_SERVER_URL=turn:localhost:3478
TURN_SECRET=your-secret-key
```

**Important:** The `TURN_SECRET` must match the `static-auth-secret` in your Coturn configuration.

For API implementation details, see `TURN_CREDENTIALS_API.md`.

### Testing TURN Connection

To verify TURN server is working with your WebRTC application:

1. Start your TURN server
2. Run your WebRTC client application
3. Open browser console and look for log messages like:
   ```
   [useWebRTC] TURN server configured: turn:localhost:3478
   ```
4. Check WebRTC connection stats in browser DevTools (chrome://webrtc-internals)

### Production Considerations

For production deployments:

1. Use a dedicated server with a public IP address
2. Configure proper firewall rules (UDP/TCP ports 3478, 5349 for TLS)
3. Use TLS for secure TURN (turns://)
4. Implement time-limited credentials
5. Set up rate limiting and monitoring
6. Consider using cloud TURN services for reliability and global coverage

Example production TURN URL:
```env
NEXT_PUBLIC_TURN_SERVER_URL=turns:turn.example.com:5349
```

