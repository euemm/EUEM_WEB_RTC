# Security Documentation

This document outlines the security measures implemented in the EUEM WebRTC Client.

## Secure Communication Protocol

### HTTPS/WSS Only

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

**What happens:**
1. If you accidentally configure HTTP URLs, the client converts them to HTTPS
2. If you configure WS URLs, the client converts them to WSS
3. A warning is logged to the console for debugging
4. No insecure connections are allowed

## Authentication Security

### JWT-Based Authentication

**Token Flow:**
1. User provides credentials
2. Server validates and issues JWT
3. JWT stored in localStorage
4. JWT sent with every WebSocket connection
5. Server validates JWT for every operation

### Challenge-Response Authentication

WebSocket connections use a challenge-response mechanism:

```
1. Client connects with JWT in auth object
2. Server sends: auth:challenge
3. Client responds: auth:token { token }
4. Server validates JWT
5. Server sends: auth:success or auth:failed
```

This prevents:
- Unauthorized WebSocket connections
- Replay attacks
- Token theft

### Token Storage

**Current Implementation:**
- Tokens stored in localStorage
- Accessible only to same origin
- Cleared on logout

**Security Considerations:**
- localStorage is vulnerable to XSS attacks
- HTTPS prevents token interception in transit
- Consider httpOnly cookies for enhanced security in production

## SSL/TLS Certificates

### Development Environment

**Self-Signed Certificates:**
```bash
openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes
```

**Browser Warnings:**
- Browsers will show security warnings
- You can accept the certificate for local development
- These certificates are NOT suitable for production

**Configuration:**
```javascript
// Server side
const serverOptions = {
  key: fs.readFileSync('./key.pem'),
  cert: fs.readFileSync('./cert.pem')
};
const server = https.createServer(serverOptions, app);
```

### Production Environment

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

**Configuration:**
```javascript
const serverOptions = {
  key: fs.readFileSync('/etc/letsencrypt/live/yourdomain.com/privkey.pem'),
  cert: fs.readFileSync('/etc/letsencrypt/live/yourdomain.com/fullchain.pem')
};
```

## WebSocket Security

### Connection Configuration

```typescript
socketRef.current = io(secureUrl, {
  auth: {
    token: token,  // JWT token
  },
  transports: ["websocket"],  // WebSocket only, no polling
  secure: true,  // Force secure connection
  rejectUnauthorized: process.env.NODE_ENV === "production",
});
```

**Security Features:**
- JWT authentication required
- WSS (encrypted WebSocket) only
- Certificate validation in production
- Self-signed certificates accepted in development

### Message Validation

All signaling messages are:
1. Authenticated (JWT validated)
2. Room-scoped (only sent to authorized users)
3. Validated on server side

## WebRTC Security

### ICE Servers

**STUN Server:**
```
stun:stun.l.google.com:19302
```
- No authentication required
- Public STUN servers acceptable
- Used only for NAT traversal discovery

**TURN Server (Optional):**
```env
NEXT_PUBLIC_TURN_SERVER_URL=turn:turn.example.com:3478
NEXT_PUBLIC_TURN_USERNAME=username
NEXT_PUBLIC_TURN_CREDENTIAL=credential
```
- Authentication required
- Relays media when direct connection fails
- Credentials should be time-limited

### Peer-to-Peer Encryption

WebRTC provides built-in encryption:
- **DTLS** (Datagram Transport Layer Security) for data channels
- **SRTP** (Secure Real-time Transport Protocol) for media
- End-to-end encryption between peers
- No server can decrypt media streams

## CORS Configuration

### Server-Side CORS

```javascript
const io = socketIO(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'https://localhost:3000',
    methods: ['GET', 'POST'],
    credentials: true
  }
});
```

**Best Practices:**
- Explicitly set allowed origins (no wildcards in production)
- Use HTTPS origins only
- Enable credentials for cookie-based auth
- Restrict HTTP methods

## Data Protection

### In Transit
- All data encrypted with TLS/SSL (HTTPS/WSS)
- WebRTC media streams encrypted with SRTP
- Signaling data encrypted in WebSocket

### At Rest
- JWT tokens in localStorage (same-origin only)
- No sensitive data stored in cookies
- No persistent storage of media streams

## Security Checklist

### Client-Side
- [x] HTTPS enforced for all API requests
- [x] WSS enforced for all WebSocket connections
- [x] Automatic protocol conversion with warnings
- [x] JWT authentication implemented
- [x] Token validation on connection
- [x] Logout clears all authentication data
- [x] Error handling for auth failures

### Server-Side Requirements
- [ ] HTTPS/TLS enabled with valid certificates
- [ ] WSS enabled for WebSocket connections
- [ ] JWT validation on connection
- [ ] JWT validation for all signaling messages
- [ ] Room-based access control
- [ ] Rate limiting on auth endpoints
- [ ] CORS properly configured
- [ ] Message payload validation

## Common Security Issues

### Issue: Mixed Content

**Problem:** HTTPS page loading HTTP resources

**Solution:**
- All URLs must use HTTPS
- Client enforces this automatically
- Check browser console for warnings

### Issue: Self-Signed Certificate Warnings

**Problem:** Browser shows security warning

**Solution (Development):**
- Accept the certificate warning
- Add certificate to trusted certificates
- Use valid CA certificate in production

### Issue: WebSocket Connection Fails

**Problem:** WSS connection not established

**Common Causes:**
1. Server not using HTTPS
2. Invalid SSL certificate
3. Firewall blocking port
4. CORS misconfiguration

**Solution:**
- Verify server is using HTTPS
- Check certificate validity
- Open required ports (443 for HTTPS)
- Configure CORS for your client origin

### Issue: Token Expiration

**Problem:** User logged out unexpectedly

**Solution:**
- Implement token refresh mechanism
- Set appropriate expiration time
- Show warning before expiration
- Auto-refresh tokens

## Vulnerability Mitigation

### XSS (Cross-Site Scripting)
- React automatically escapes user input
- No dangerouslySetInnerHTML used
- Content Security Policy recommended

### CSRF (Cross-Site Request Forgery)
- JWT in localStorage (not cookies)
- Origin validation on server
- CORS properly configured

### Man-in-the-Middle
- HTTPS/WSS encryption mandatory
- Certificate validation in production
- No downgrade to HTTP/WS allowed

### Token Theft
- HTTPS prevents interception
- localStorage same-origin policy
- Tokens cleared on logout
- Consider httpOnly cookies for enhanced security

### Replay Attacks
- Challenge-response authentication
- Token expiration
- Server-side validation

## Compliance

### GDPR Considerations
- No persistent storage of personal data
- Users can delete account and data
- Media streams are ephemeral
- Clear privacy policy required

### Data Residency
- Client-side application
- Media streams peer-to-peer (no server recording)
- Signaling data minimal and transient

## Recommended Production Setup

```
1. Valid SSL/TLS certificate from CA (Let's Encrypt recommended)
2. HTTPS enforced (redirect HTTP to HTTPS)
3. WSS for WebSocket connections
4. JWT with reasonable expiration (1-24 hours)
5. Token refresh mechanism implemented
6. Rate limiting on authentication
7. CORS restricted to specific origins
8. Content Security Policy headers
9. Security headers (HSTS, X-Frame-Options, etc.)
10. Regular security audits
```

## Monitoring and Logging

**Security Events to Log:**
- Failed authentication attempts
- Invalid JWT tokens
- Protocol downgrade attempts
- Unusual connection patterns
- WebSocket disconnections

**Privacy Considerations:**
- Don't log passwords or tokens
- Anonymize user identifiers
- Comply with data retention policies

## Further Reading

- [OWASP WebSocket Security](https://owasp.org/www-community/vulnerabilities/WebSocket_Security)
- [WebRTC Security Architecture](https://datatracker.ietf.org/doc/html/rfc8827)
- [JWT Best Practices](https://datatracker.ietf.org/doc/html/rfc8725)
- [TLS Best Practices](https://wiki.mozilla.org/Security/Server_Side_TLS)

