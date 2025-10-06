# Server Requirements

This document outlines the required server-side implementation for the EUEM WebRTC Client.

## Security Requirements

**CRITICAL**: The server MUST support secure protocols:

- **HTTPS** (not HTTP) for all API endpoints
- **WSS** (WebSocket Secure, not WS) for all WebSocket connections
- Valid SSL/TLS certificates (self-signed for development, CA-signed for production)
- Proper CORS configuration for secure origins

The client is configured to ONLY use HTTPS and WSS protocols.

## API Endpoints

### POST /auth/login

Authenticate user and issue JWT token.

**Request:**
```json
{
  "username": "string",
  "password": "string"
}
```

**Success Response (200):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "string",
    "username": "string"
  }
}
```

**Error Response (401):**
```json
{
  "message": "Invalid credentials"
}
```

## WebSocket Events

The signaling server must implement Socket.IO with the following events:

### Server-to-Client Events

#### auth:challenge
Sent immediately after client connects to request JWT authentication.

**Payload:** None

**Example:**
```javascript
socket.emit('auth:challenge');
```

#### auth:success
Sent after successful JWT validation.

**Payload:** None

**Example:**
```javascript
socket.emit('auth:success');
```

#### auth:failed
Sent when JWT validation fails.

**Payload:**
```javascript
{
  message: "string" // Error message
}
```

**Example:**
```javascript
socket.emit('auth:failed', { message: 'Invalid token' });
```

#### users-in-room
Sent to a user after they join a room, contains list of existing users.

**Payload:**
```javascript
[
  {
    socketId: "string",
    userName: "string"
  }
]
```

**Example:**
```javascript
socket.emit('users-in-room', [
  { socketId: 'abc123', userName: 'John' },
  { socketId: 'def456', userName: 'Jane' }
]);
```

#### user-joined
Broadcast to all users in a room when a new user joins.

**Payload:**
```javascript
{
  socketId: "string",
  userName: "string"
}
```

**Example:**
```javascript
socket.to(roomId).emit('user-joined', {
  socketId: socket.id,
  userName: 'John'
});
```

#### user-left
Broadcast to all users in a room when a user leaves.

**Payload:**
```javascript
{
  socketId: "string"
}
```

**Example:**
```javascript
socket.to(roomId).emit('user-left', {
  socketId: socket.id
});
```

#### signal
Forward WebRTC signaling data between peers.

**Payload:**
```javascript
{
  signal: Object,  // WebRTC signal data (offer/answer/ICE candidate)
  from: "string",  // Sender socket ID
  userName: "string"  // Sender username
}
```

**Example:**
```javascript
io.to(targetSocketId).emit('signal', {
  signal: signalData,
  from: socket.id,
  userName: 'John'
});
```

### Client-to-Server Events

#### auth:token
Client sends JWT token for authentication.

**Payload:**
```javascript
{
  token: "string"  // JWT token
}
```

**Handler:**
```javascript
socket.on('auth:token', async ({ token }) => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    socket.userId = decoded.id;
    socket.authenticated = true;
    socket.emit('auth:success');
  } catch (error) {
    socket.emit('auth:failed', { message: 'Invalid token' });
    socket.disconnect();
  }
});
```

#### join-room
Client requests to join a video room. Must be authenticated first.

**Payload:**
```javascript
{
  roomId: "string",
  userName: "string"
}
```

**Handler:**
```javascript
socket.on('join-room', ({ roomId, userName }) => {
  if (!socket.authenticated) {
    socket.emit('auth:failed', { message: 'Not authenticated' });
    return;
  }
  
  // Get existing users in room
  const usersInRoom = getUsersInRoom(roomId);
  
  // Join the room
  socket.join(roomId);
  socket.roomId = roomId;
  socket.userName = userName;
  
  // Send existing users to the new user
  socket.emit('users-in-room', usersInRoom);
  
  // Notify others in the room
  socket.to(roomId).emit('user-joined', {
    socketId: socket.id,
    userName: userName
  });
});
```

#### signal
Client sends WebRTC signaling data to another peer.

**Payload:**
```javascript
{
  signal: Object,  // WebRTC signal data
  to: "string",    // Target socket ID
  from: "string",  // Sender socket ID (optional, can use socket.id)
  userName: "string"  // Sender username
}
```

**Handler:**
```javascript
socket.on('signal', ({ signal, to, userName }) => {
  if (!socket.authenticated) {
    return;
  }
  
  io.to(to).emit('signal', {
    signal: signal,
    from: socket.id,
    userName: userName
  });
});
```

#### disconnect
Handle user disconnection.

**Handler:**
```javascript
socket.on('disconnect', () => {
  if (socket.roomId) {
    socket.to(socket.roomId).emit('user-left', {
      socketId: socket.id
    });
  }
});
```

## Authentication Flow

```
1. Client connects to WebSocket
   └─> Server: connection established

2. Server sends auth:challenge
   └─> Server: socket.emit('auth:challenge')

3. Client sends auth:token with JWT
   └─> Client: socket.emit('auth:token', { token })

4. Server validates JWT
   ├─> Valid: socket.emit('auth:success')
   └─> Invalid: socket.emit('auth:failed', { message })
           └─> socket.disconnect()

5. Client can now join rooms and signal
```

## Middleware Example

```javascript
const jwt = require('jsonwebtoken');

io.use((socket, next) => {
  // Optional: Accept token in connection auth
  const token = socket.handshake.auth.token;
  
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      socket.authenticated = true;
      return next();
    } catch (error) {
      // Will challenge for token via auth:challenge
    }
  }
  
  // Continue without auth, will challenge via auth:challenge
  next();
});

io.on('connection', (socket) => {
  if (!socket.authenticated) {
    // Challenge for authentication
    socket.emit('auth:challenge');
  }
  
  // ... handle other events
});
```

## Room Management

The server should maintain:
- Map of rooms to socket IDs
- User information per socket (userName, userId)
- Authentication state per socket

Example data structure:
```javascript
{
  rooms: {
    'room123': [
      { socketId: 'abc', userName: 'John', userId: '1' },
      { socketId: 'def', userName: 'Jane', userId: '2' }
    ]
  }
}
```

## Security Considerations

1. **HTTPS/WSS Required**: 
   - Server MUST use HTTPS (not HTTP)
   - WebSocket connections MUST use WSS (not WS)
   - Valid SSL/TLS certificates required
   - Self-signed certificates acceptable for development only
2. **JWT Validation**: Always validate JWT before processing room/signal events
3. **Token Expiration**: Set appropriate JWT expiration times
4. **Room Authorization**: Optionally add room-level access control
5. **Rate Limiting**: Implement rate limiting on auth attempts
6. **CORS**: Configure appropriate CORS settings for HTTPS origins only
7. **Connection Limits**: Set max connections per user/IP
8. **Message Validation**: Validate all incoming message payloads

## Environment Variables

Server should use:
```env
JWT_SECRET=your-secret-key
PORT=3001
CORS_ORIGIN=https://localhost:3000

# SSL Certificate paths (for HTTPS)
SSL_KEY_PATH=./key.pem
SSL_CERT_PATH=./cert.pem
```

## SSL Certificate Setup

### Development (Self-Signed Certificate)

Generate a self-signed certificate:

```bash
openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes
```

### Production

Use certificates from a Certificate Authority:
- Let's Encrypt (free, automated)
- Commercial CA (Digicert, GlobalSign, etc.)

Configure your server to use these certificates for HTTPS/WSS.

## Testing Checklist

- [ ] POST /auth/login returns valid JWT
- [ ] WebSocket connects successfully
- [ ] auth:challenge sent on connection
- [ ] auth:success sent with valid token
- [ ] auth:failed sent with invalid token
- [ ] join-room works after authentication
- [ ] users-in-room returns correct user list
- [ ] user-joined broadcast to room members
- [ ] signal events forwarded correctly
- [ ] user-left broadcast on disconnect
- [ ] Unauthenticated requests rejected

## Example Implementation (Node.js)

See example server implementation:

```javascript
const express = require('express');
const https = require('https');
const fs = require('fs');
const socketIO = require('socket.io');
const jwt = require('jsonwebtoken');

const app = express();

// SSL Certificate configuration (REQUIRED)
const serverOptions = {
  key: fs.readFileSync(process.env.SSL_KEY_PATH || './key.pem'),
  cert: fs.readFileSync(process.env.SSL_CERT_PATH || './cert.pem')
};

// Create HTTPS server (not HTTP)
const server = https.createServer(serverOptions, app);

// Socket.IO with secure configuration
const io = socketIO(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'https://localhost:3000',
    methods: ['GET', 'POST'],
    credentials: true
  },
  transports: ['websocket'],  // WSS only
  secure: true
});

// Auth endpoint
app.post('/auth/login', async (req, res) => {
  const { username, password } = req.body;
  
  // Validate credentials (implement your logic)
  if (validateCredentials(username, password)) {
    const token = jwt.sign(
      { id: userId, username },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    res.json({
      token,
      user: { id: userId, username }
    });
  } else {
    res.status(401).json({ message: 'Invalid credentials' });
  }
});

// Socket.IO connection
io.on('connection', (socket) => {
  socket.emit('auth:challenge');
  
  socket.on('auth:token', ({ token }) => {
    // Validate JWT and handle authentication
  });
  
  socket.on('join-room', ({ roomId, userName }) => {
    // Handle room joining
  });
  
  socket.on('signal', ({ signal, to, userName }) => {
    // Forward signaling data
  });
  
  socket.on('disconnect', () => {
    // Handle disconnection
  });
});

server.listen(3001, () => {
  console.log('Server running on port 3001');
});
```

