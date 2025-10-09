# Server Requirements

This document outlines the required server-side implementation for the EUEM WebRTC Client.

## Security Requirements

The server should implement:

- **HTTPS** for API endpoints (recommended for production)
- **WebSocket** connections at `/ws/{roomId}` endpoint
- JWT authentication for WebSocket connections
- Proper CORS configuration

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

## WebSocket Endpoint

The signaling server must implement native WebSocket at the following endpoint:

**Endpoint:** `ws://localhost:8000/ws/{roomId}`

Where `{roomId}` is the room identifier that clients will connect to.

**Important:** The client uses native WebSocket API (not Socket.IO). The server must handle WebSocket connections directly and exchange JSON messages.

## WebSocket Message Format

All messages are sent as JSON strings with a `type` field to identify the message type.

### Message Types

### Server-to-Client Messages

#### auth:success
Sent after successful JWT validation.

**Message:**
```json
{
  "type": "auth:success"
}
```

**Example:**
```javascript
ws.send(JSON.stringify({ type: 'auth:success' }));
```

#### auth:failed
Sent when JWT validation fails.

**Message:**
```json
{
  "type": "auth:failed",
  "message": "Invalid token"
}
```

**Example:**
```javascript
ws.send(JSON.stringify({ 
  type: 'auth:failed', 
  message: 'Invalid token' 
}));
```

#### users-in-room
Sent to a user after they join a room, contains list of existing users.

**Message:**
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

**Example:**
```javascript
ws.send(JSON.stringify({
  type: 'users-in-room',
  users: [
    { socketId: 'client-123', userName: 'John' },
    { socketId: 'client-456', userName: 'Jane' }
  ]
}));
```

#### user-joined
Broadcast to all users in a room when a new user joins.

**Message:**
```json
{
  "type": "user-joined",
  "socketId": "client-123",
  "userName": "John"
}
```

**Example:**
```javascript
// Broadcast to all other users in the room
ws.send(JSON.stringify({
  type: 'user-joined',
  socketId: 'client-123',
  userName: 'John'
}));
```

#### user-left
Broadcast to all users in a room when a user leaves.

**Message:**
```json
{
  "type": "user-left",
  "socketId": "client-123"
}
```

**Example:**
```javascript
ws.send(JSON.stringify({
  type: 'user-left',
  socketId: 'client-123'
}));
```

#### signal
Forward WebRTC signaling data between peers.

**Message:**
```json
{
  "type": "signal",
  "signal": {},
  "from": "client-123",
  "userName": "John"
}
```

**Example:**
```javascript
ws.send(JSON.stringify({
  type: 'signal',
  signal: signalData,
  from: 'client-123',
  userName: 'John'
}));
```

### Client-to-Server Messages

#### auth
Client sends JWT token for authentication immediately after connection.

**Message:**
```json
{
  "type": "auth",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "clientId": "client-123"
}
```

**Handler:**
```javascript
ws.on('message', (data) => {
  const message = JSON.parse(data);
  
  if (message.type === 'auth') {
    try {
      const decoded = jwt.verify(message.token, JWT_SECRET);
      ws.userId = decoded.id;
      ws.clientId = message.clientId;
      ws.authenticated = true;
      ws.send(JSON.stringify({ type: 'auth:success' }));
    } catch (error) {
      ws.send(JSON.stringify({ 
        type: 'auth:failed', 
        message: 'Invalid token' 
      }));
      ws.close();
    }
  }
});
```

#### join-room
Client requests to join a video room. Must be authenticated first.

**Message:**
```json
{
  "type": "join-room",
  "roomId": "room123",
  "userName": "John",
  "clientId": "client-123"
}
```

**Handler:**
```javascript
if (message.type === 'join-room') {
  if (!ws.authenticated) {
    ws.send(JSON.stringify({ 
      type: 'auth:failed', 
      message: 'Not authenticated' 
    }));
    return;
  }
  
  const { roomId, userName, clientId } = message;
  
  // Get existing users in room
  const usersInRoom = getUsersInRoom(roomId);
  
  // Add user to room
  ws.roomId = roomId;
  ws.userName = userName;
  ws.clientId = clientId;
  
  // Send existing users to the new user
  ws.send(JSON.stringify({
    type: 'users-in-room',
    users: usersInRoom
  }));
  
  // Notify others in the room
  broadcastToRoom(roomId, {
    type: 'user-joined',
    socketId: clientId,
    userName: userName
  }, ws);
}
```

#### signal
Client sends WebRTC signaling data to another peer.

**Message:**
```json
{
  "type": "signal",
  "signal": {},
  "to": "client-456",
  "from": "client-123",
  "userName": "John"
}
```

**Handler:**
```javascript
if (message.type === 'signal') {
  if (!ws.authenticated) {
    return;
  }
  
  const { signal, to, userName } = message;
  
  // Forward signal to the target peer
  sendToClient(to, {
    type: 'signal',
    signal: signal,
    from: ws.clientId,
    userName: userName
  });
}
```

#### disconnect (close)
Handle user disconnection.

**Handler:**
```javascript
ws.on('close', () => {
  if (ws.roomId && ws.clientId) {
    broadcastToRoom(ws.roomId, {
      type: 'user-left',
      socketId: ws.clientId
    }, ws);
  }
});
```

## Authentication Flow

```
1. Client connects to WebSocket
   └─> Server: connection established (ws://localhost:8000/ws/{roomId})

2. Client sends auth message with JWT
   └─> Client: ws.send(JSON.stringify({ type: 'auth', token, clientId }))

3. Server validates JWT
   ├─> Valid: ws.send(JSON.stringify({ type: 'auth:success' }))
   └─> Invalid: ws.send(JSON.stringify({ type: 'auth:failed', message }))
           └─> ws.close()

4. Client can now join rooms and signal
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

1. **JWT Validation**: Always validate JWT before processing room/signal events
2. **Token Expiration**: Set appropriate JWT expiration times
3. **Room Authorization**: Optionally add room-level access control
4. **Rate Limiting**: Implement rate limiting on auth attempts
5. **CORS**: Configure appropriate CORS settings
6. **Connection Limits**: Set max connections per user/IP
7. **Message Validation**: Validate all incoming message payloads
8. **WebSocket Endpoint**: Connections are made to `/ws/{roomId}` where roomId is included in the path

## Environment Variables

Server should use:
```env
JWT_SECRET=your-secret-key
PORT=8000
CORS_ORIGIN=http://localhost:3000
```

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

See example server implementation using native WebSocket:

```javascript
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const url = require('url');

const app = express();
const server = http.createServer(app);

// Create WebSocket server
const wss = new WebSocket.Server({ noServer: true });

// Store connected clients by room
const rooms = new Map();

// Handle WebSocket upgrade
server.on('upgrade', (request, socket, head) => {
  const pathname = url.parse(request.url).pathname;
  
  // Check if path matches /ws/{roomId}
  if (pathname.startsWith('/ws/')) {
    wss.handleUpgrade(request, socket, head, (ws) => {
      const roomId = pathname.replace('/ws/', '');
      wss.emit('connection', ws, request, roomId);
    });
  } else {
    socket.destroy();
  }
});

// Handle WebSocket connections
wss.on('connection', (ws, request, roomId) => {
  console.log(`New connection to room: ${roomId}`);
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      
      switch (message.type) {
        case 'auth':
          handleAuth(ws, message);
          break;
        case 'join-room':
          handleJoinRoom(ws, message, roomId);
          break;
        case 'signal':
          handleSignal(ws, message);
          break;
      }
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  });
  
  ws.on('close', () => {
    handleDisconnect(ws, roomId);
  });
});

function handleAuth(ws, message) {
  try {
    const decoded = jwt.verify(message.token, process.env.JWT_SECRET);
    ws.userId = decoded.id;
    ws.clientId = message.clientId;
    ws.authenticated = true;
    ws.send(JSON.stringify({ type: 'auth:success' }));
  } catch (error) {
    ws.send(JSON.stringify({ 
      type: 'auth:failed', 
      message: 'Invalid token' 
    }));
    ws.close();
  }
}

function handleJoinRoom(ws, message, roomId) {
  if (!ws.authenticated) {
    ws.send(JSON.stringify({ 
      type: 'auth:failed', 
      message: 'Not authenticated' 
    }));
    return;
  }
  
  ws.roomId = roomId;
  ws.userName = message.userName;
  
  // Get existing users in room
  const usersInRoom = getUsersInRoom(roomId);
  
  // Add user to room
  if (!rooms.has(roomId)) {
    rooms.set(roomId, new Set());
  }
  rooms.get(roomId).add(ws);
  
  // Send existing users to new user
  ws.send(JSON.stringify({
    type: 'users-in-room',
    users: usersInRoom
  }));
  
  // Notify others in room
  broadcastToRoom(roomId, {
    type: 'user-joined',
    socketId: ws.clientId,
    userName: ws.userName
  }, ws);
}

function handleSignal(ws, message) {
  if (!ws.authenticated) return;
  
  const { signal, to, userName } = message;
  
  // Find target client
  const targetClient = findClientById(to);
  if (targetClient && targetClient.readyState === WebSocket.OPEN) {
    targetClient.send(JSON.stringify({
      type: 'signal',
      signal: signal,
      from: ws.clientId,
      userName: userName
    }));
  }
}

function handleDisconnect(ws, roomId) {
  if (rooms.has(roomId)) {
    rooms.get(roomId).delete(ws);
    
    if (ws.clientId) {
      broadcastToRoom(roomId, {
        type: 'user-left',
        socketId: ws.clientId
      });
    }
  }
}

function getUsersInRoom(roomId) {
  if (!rooms.has(roomId)) return [];
  
  return Array.from(rooms.get(roomId))
    .filter(client => client.authenticated)
    .map(client => ({
      socketId: client.clientId,
      userName: client.userName
    }));
}

function broadcastToRoom(roomId, message, excludeWs = null) {
  if (!rooms.has(roomId)) return;
  
  rooms.get(roomId).forEach(client => {
    if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(message));
    }
  });
}

function findClientById(clientId) {
  for (const room of rooms.values()) {
    for (const client of room) {
      if (client.clientId === clientId) {
        return client;
      }
    }
  }
  return null;
}

// Auth endpoint
app.use(express.json());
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

server.listen(8000, () => {
  console.log('Server running on port 8000');
});
```

