# Environment Variables Setup

Create a `.env` file in the root directory with the following content:

```env
# API Base URL (for authentication and signaling) - MUST use HTTPS
NEXT_PUBLIC_API_BASE_URL=https://localhost:3001

# WebRTC Signaling Server Configuration - MUST use HTTPS for WSS connection
NEXT_PUBLIC_SIGNALING_SERVER_URL=https://localhost:3001

# WebRTC Configuration
NEXT_PUBLIC_STUN_SERVER_URL=stun:stun.l.google.com:19302
NEXT_PUBLIC_TURN_SERVER_URL=
NEXT_PUBLIC_TURN_USERNAME=
NEXT_PUBLIC_TURN_CREDENTIAL=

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
The URL of your WebRTC signaling server. This server handles the exchange of connection information between peers.
- **MUST use HTTPS protocol** (WebSocket will use WSS over HTTPS)
- Default: `https://localhost:3001`
- Must support secure WebSocket (WSS) connections with JWT authentication
- The client will automatically convert HTTP to HTTPS and WS to WSS with a warning
- Update this to your deployed signaling server URL in production

### NEXT_PUBLIC_STUN_SERVER_URL
STUN (Session Traversal Utilities for NAT) server URL for NAT traversal.
- Default: `stun:stun.l.google.com:19302` (Google's public STUN server)
- Other options: `stun:stun1.l.google.com:19302`, `stun:stun2.l.google.com:19302`

### NEXT_PUBLIC_TURN_SERVER_URL (Optional)
TURN (Traversal Using Relays around NAT) server URL for cases where direct peer connection fails.
- Required for connections behind strict firewalls or symmetric NATs
- Example: `turn:turn.example.com:3478`

### NEXT_PUBLIC_TURN_USERNAME (Optional)
Username for TURN server authentication.

### NEXT_PUBLIC_TURN_CREDENTIAL (Optional)
Password/credential for TURN server authentication.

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
NEXT_PUBLIC_SIGNALING_SERVER_URL=https://localhost:3001
NEXT_PUBLIC_STUN_SERVER_URL=stun:stun.l.google.com:19302
NEXT_PUBLIC_TURN_SERVER_URL=
NEXT_PUBLIC_TURN_USERNAME=
NEXT_PUBLIC_TURN_CREDENTIAL=
NEXT_PUBLIC_APP_NAME=EUEM WebRTC Client
NEXT_PUBLIC_MAX_PARTICIPANTS=10
EOF
```

## Important Notes

1. **HTTPS/WSS Required**: All URLs MUST use HTTPS protocol. WebSocket connections will automatically use WSS (secure WebSocket) when connecting to HTTPS URLs
2. All environment variables prefixed with `NEXT_PUBLIC_` are exposed to the browser
3. Never put sensitive credentials in `NEXT_PUBLIC_` variables
4. Restart the development server after changing environment variables
5. The `.env` file is git-ignored for security
6. For local development with self-signed certificates, you may need to configure your browser to accept them

## SSL/TLS Setup for Local Development

For HTTPS locally, your server needs SSL certificates. You can generate self-signed certificates:

```bash
# Generate self-signed certificate (for development only)
openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes
```

Note: Production environments should use proper SSL certificates from a Certificate Authority (Let's Encrypt, etc.)

