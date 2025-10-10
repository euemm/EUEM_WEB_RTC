# EUEM WebRTC Client

A modern WebRTC video conferencing client built with Next.js, TypeScript, and Tailwind CSS.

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

## Environment Variables

Create a `.env` file in the root directory with the following variables:

```env
# API Base URL (for authentication and signaling) - MUST use HTTPS
NEXT_PUBLIC_API_BASE_URL=https://localhost:3001

# WebRTC Signaling Server Configuration (WebSocket URL)
NEXT_PUBLIC_SIGNALING_SERVER_URL=ws://localhost:8000

# WebRTC Configuration
NEXT_PUBLIC_STUN_SERVER_URL=stun:stun.l.google.com:19302

# Note: TURN credentials are fetched dynamically from the server
# See TURN_CREDENTIALS_API.md for server implementation details

# Application Configuration
NEXT_PUBLIC_APP_NAME=EUEM WebRTC Client
NEXT_PUBLIC_MAX_PARTICIPANTS=10
```

See `ENV_SETUP.md` for detailed configuration instructions, `TURN_SERVER_SETUP.md` for TURN server setup, and `TURN_CREDENTIALS_API.md` for implementing the server-side TURN credentials API.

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

## Usage

1. Login with your credentials (requires authentication server)
2. Enter your name and either create a new room or join an existing one
3. Share the room ID with others to invite them
4. Use the controls at the bottom to toggle audio/video or leave the room
5. Click logout to end your session

## Authentication Flow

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

For detailed authentication documentation, see `AUTHENTICATION.md`.

## Architecture

### Authentication Layer
- **JWT tokens** for secure authentication
- **localStorage** for token persistence
- **Challenge-response** authentication on WebSocket

### WebRTC Layer
- **Native WebSocket** for signaling (exchanging connection information)
- **Simple-Peer** for WebRTC peer connections
- **STUN servers** for NAT traversal
- **TURN servers** for relay when direct connection fails (credentials fetched from server)
- Dynamic ICE server configuration with time-limited TURN credentials
- Automatic ICE candidate gathering with STUN/TURN support

### Security
- **JWT Authentication**: All WebSocket connections require JWT authentication
- **Token Validation**: Tokens are validated on connection and for each signaling message
- Users must authenticate before accessing video rooms
- WebSocket connections are made to `/ws/{roomId}` endpoint with JWT in auth payload

## Browser Support

- Chrome 74+
- Firefox 66+
- Safari 12.1+
- Edge 79+

## License

MIT

