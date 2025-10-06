# Authentication Flow Documentation

This document describes the JWT-based authentication flow implemented in the EUEM WebRTC Client.

## Overview

The application uses JWT (JSON Web Token) authentication to secure both the API endpoints and WebSocket connections. Users must authenticate before they can join video rooms.

## Authentication Flow

### 1. User Login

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

### 2. WebSocket Authentication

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

### 3. RTC Signaling (After Authentication)

```
Client A                   Signaling Server              Client B
  |                             |                             |
  |  join-room { roomId }       |                             |
  |--------------------------->|                             |
  |                             |                             |
  |  users-in-room [users]     |                             |
  |<---------------------------|                             |
  |                             |  user-joined                |
  |                             |--------------------------->|
  |                             |                             |
  |  signal { offer }          |                             |
  |--------------------------->|  signal { offer }          |
  |                             |--------------------------->|
  |                             |                             |
  |                             |  signal { answer }         |
  |  signal { answer }         |<---------------------------|
  |<---------------------------|                             |
  |                             |                             |
```

## Implementation Details

### Authentication Service

Location: `src/services/authService.ts`

The `AuthService` class provides:
- `login(credentials)` - Authenticates user and stores JWT
- `getToken()` - Retrieves stored JWT
- `logout()` - Clears authentication data
- `isAuthenticated()` - Checks if user has valid token

Token storage: `localStorage` (key: `euem_jwt_token`)

### WebSocket Events

#### Client Events

- `auth:token` - Send JWT token for authentication
- `join-room` - Join a video room (after authentication)
- `signal` - Send WebRTC signaling data

#### Server Events

- `auth:challenge` - Request JWT authentication
- `auth:success` - Authentication successful
- `auth:failed` - Authentication failed
- `users-in-room` - List of users in the room
- `user-joined` - New user joined the room
- `user-left` - User left the room
- `signal` - Receive WebRTC signaling data

## Security Requirements

**IMPORTANT**: All communication must use secure protocols:
- **HTTPS** for API endpoints (not HTTP)
- **WSS** (WebSocket Secure) for signaling (not WS)

The client enforces these requirements and will automatically convert insecure protocols with a warning.

## API Endpoints

### POST /auth/login

Authenticate user and receive JWT token.

**URL**: `https://{API_BASE_URL}/auth/login` (HTTPS required)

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

## Security Considerations

1. **Protocol Security**:
   - **HTTPS is mandatory** for all API requests
   - **WSS (WebSocket Secure) is mandatory** for all WebSocket connections
   - Client enforces secure protocols and converts insecure ones automatically
   - Production environments must use valid SSL certificates from a Certificate Authority
   - Development can use self-signed certificates (browser warnings expected)

2. **Token Storage**: JWT tokens are stored in localStorage. For enhanced security in production:
   - Consider using httpOnly cookies
   - Implement token refresh mechanism
   - Set appropriate token expiration times

3. **Token Validation**: The server must validate JWT tokens on:
   - WebSocket connection
   - Each signaling message
   - API requests

4. **Error Handling**: 
   - Client automatically logs out on auth failures
   - Users are redirected to login screen
   - Connection errors are displayed to users

## Error Scenarios

### Invalid Token
- Server emits `auth:failed` event
- Client logs out user
- User redirected to login screen

### Connection Error
- Error displayed in UI
- User can retry login
- Previous session data cleared

### Token Expiration
- Server rejects expired tokens
- Client receives `auth:failed`
- User must login again

## Environment Configuration

Required environment variables:

```env
# API endpoint for authentication (HTTPS required)
NEXT_PUBLIC_API_BASE_URL=https://localhost:3001

# WebSocket server for signaling (HTTPS for WSS connection)
NEXT_PUBLIC_SIGNALING_SERVER_URL=https://localhost:3001
```

**Note**: Both URLs must use HTTPS protocol to ensure secure communication.

## Testing Authentication

### Test User Login
1. Start the signaling server
2. Access the client at `http://localhost:3000`
3. Enter credentials at login screen
4. Upon success, JWT is stored and user can join rooms

### Test WebSocket Auth
1. Login with valid credentials
2. Monitor browser console for auth events:
   - "Received auth challenge, sending token..."
   - "Authentication successful"
3. Attempt to join a room
4. Verify room joining works after authentication

### Test Auth Failure
1. Provide invalid credentials
2. Verify error message is displayed
3. Verify user cannot proceed without valid auth

## Component Flow

```
App Start
    |
    v
Check localStorage for JWT
    |
    +---> Token exists ---> Show JoinRoom
    |                           |
    +---> No token -----> Show Login
                              |
                              v
                        POST /auth/login
                              |
                              v
                        Store JWT token
                              |
                              v
                        Show JoinRoom
                              |
                              v
                        User joins room
                              |
                              v
                    Connect WebSocket with JWT
                              |
                              v
                    Server challenges: auth:challenge
                              |
                              v
                    Client responds: auth:token
                              |
                              v
                    Server validates JWT
                              |
                              +---> Valid ---> auth:success ---> RTC Signaling
                              |
                              +---> Invalid -> auth:failed ---> Logout & Login
```

## Future Enhancements

1. **Token Refresh**: Implement refresh token mechanism
2. **Role-Based Access**: Add user roles and permissions
3. **Session Management**: Track active sessions
4. **Two-Factor Authentication**: Add 2FA support
5. **OAuth Integration**: Support OAuth providers
6. **Rate Limiting**: Implement login attempt limits

