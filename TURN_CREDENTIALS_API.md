# TURN Credentials API - Server-Side Implementation

## Overview

The WebRTC client now fetches TURN server credentials dynamically from the server instead of using hardcoded environment variables. This provides better security and allows for time-limited credentials.

## Implementation

### Client-Side

The client fetches TURN credentials when initializing the WebRTC connection:

```typescript
// Fetch TURN credentials from server
const fetchTurnCredentials = async (token: string): Promise<RTCIceServer[]> => {
  try {
    const response = await fetch('https://localhost:8000/auth/turn-credentials', {
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      return [];
    }

    const creds = await response.json();
    
    return [{
      urls: creds.urls,
      username: creds.username,
      credential: creds.credential
    }];
  } catch (error) {
    console.warn('Error fetching TURN credentials:', error);
    return [];
  }
};
```

### Server-Side API Endpoint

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

Or for multiple TURN servers:
```json
{
  "urls": [
    "turn:turn1.example.com:3478",
    "turn:turn2.example.com:3478"
  ],
  "username": "1697654400:user123",
  "credential": "generated-credential-hash"
}
```

## Server Implementation Example

### Node.js/Express Example

```javascript
const express = require('express');
const crypto = require('crypto');

const router = express.Router();

// TURN server configuration
const TURN_SERVER_URL = process.env.TURN_SERVER_URL || 'turn:localhost:3478';
const TURN_SECRET = process.env.TURN_SECRET || 'your-secret-key';
const TURN_TTL = 86400; // 24 hours

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

// Generate time-limited TURN credentials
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

// TURN credentials endpoint
router.get('/auth/turn-credentials', authenticateToken, (req, res) => {
  try {
    const credentials = generateTurnCredentials(req.user.username);
    res.json(credentials);
  } catch (error) {
    console.error('Error generating TURN credentials:', error);
    res.status(500).json({ error: 'Failed to generate credentials' });
  }
});

module.exports = router;
```

### Python/FastAPI Example

```python
from fastapi import APIRouter, Depends, HTTPException, Header
from datetime import datetime, timedelta
import hashlib
import hmac
import base64
import os

router = APIRouter()

TURN_SERVER_URL = os.getenv('TURN_SERVER_URL', 'turn:localhost:3478')
TURN_SECRET = os.getenv('TURN_SECRET', 'your-secret-key')
TURN_TTL = 86400  # 24 hours

async def verify_token(authorization: str = Header(None)):
    if not authorization or not authorization.startswith('Bearer '):
        raise HTTPException(status_code=401, detail="No token provided")
    
    token = authorization.split(' ')[1]
    # Verify JWT token here
    # ... token verification logic ...
    return user  # Return user object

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

## Coturn Configuration for Time-Limited Credentials

Configure Coturn to use static authentication secret:

```conf
# turnserver.conf

listening-port=3478
external-ip=127.0.0.1
realm=localhost

# Use static auth secret instead of user database
use-auth-secret
static-auth-secret=your-secret-key

# Credential lifetime (should match or exceed TURN_TTL)
max-allocate-lifetime=86400

fingerprint
lt-cred-mech
verbose
```

**Important:** The `static-auth-secret` in Coturn must match the `TURN_SECRET` used in your server code.

## Security Benefits

1. **Time-Limited Credentials**: Credentials expire after TTL, preventing reuse
2. **Per-User Credentials**: Each user gets unique credentials tied to their username
3. **No Client-Side Secrets**: TURN secret never exposed to the client
4. **Token-Based Access**: Only authenticated users can get TURN credentials
5. **Server-Side Control**: Easy to disable, rate-limit, or audit TURN access

## Testing

### Test the Endpoint

```bash
# Get JWT token from login
TOKEN="your-jwt-token"

# Fetch TURN credentials
curl -X GET https://localhost:8000/auth/turn-credentials \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Response:**
```json
{
  "urls": "turn:localhost:3478",
  "username": "1697654400:john_doe",
  "credential": "xYz123AbC+=="
}
```

### Test in Browser

Open browser console during WebRTC connection and look for:

```
[useWebRTC] Fetching TURN credentials from server...
[useWebRTC] TURN credentials received: turn:localhost:3478
[useWebRTC] ICE servers configured with STUN and TURN
```

## Environment Variables

### Client-Side (.env)

```env
# API base URL for fetching TURN credentials
NEXT_PUBLIC_API_BASE_URL=https://localhost:8000

# STUN server (still used from environment)
NEXT_PUBLIC_STUN_SERVER_URL=stun:stun.l.google.com:19302
```

**Note:** TURN environment variables are no longer used by the client.

### Server-Side

```env
# TURN server URL
TURN_SERVER_URL=turn:localhost:3478

# Secret for generating credentials (must match Coturn config)
TURN_SECRET=your-secret-key

# JWT secret for token verification
JWT_SECRET=your-jwt-secret
```

## Fallback Behavior

If TURN credential fetching fails:

1. Client logs a warning: `Failed to fetch TURN credentials`
2. Connection proceeds with STUN only
3. Direct P2P connections may still work
4. Connections behind strict NATs may fail

To handle this gracefully, ensure your TURN server is always available and the endpoint is properly implemented.

## Migration from Environment Variables

### Old Approach (Environment Variables)
```env
NEXT_PUBLIC_TURN_SERVER_URL=turn:localhost:3478
NEXT_PUBLIC_TURN_USERNAME=username
NEXT_PUBLIC_TURN_CREDENTIAL=password
```

### New Approach (Server API)
```typescript
// Credentials fetched dynamically
const creds = await fetch('/auth/turn-credentials', {
  headers: { 'Authorization': `Bearer ${token}` }
});
```

**Benefits of Migration:**
- No hardcoded credentials in client
- Time-limited credentials
- Better security
- Easier credential rotation
- Per-user tracking

## Troubleshooting

### TURN Credentials Not Loading

**Problem:** Client logs show `Failed to fetch TURN credentials`

**Solutions:**
1. Verify API endpoint is implemented: `/auth/turn-credentials`
2. Check server logs for errors
3. Verify JWT token is valid and not expired
4. Ensure API base URL is correct in `.env`
5. Check CORS configuration on server

### Invalid Credentials

**Problem:** TURN authentication fails

**Solutions:**
1. Verify `TURN_SECRET` matches between server and Coturn
2. Check Coturn is configured with `use-auth-secret`
3. Verify timestamp in username is in the future
4. Check credential is properly base64 encoded

### Connection Still Fails

**Problem:** WebRTC connection doesn't establish

**Solutions:**
1. Verify Coturn server is running: `netstat -an | grep 3478`
2. Check firewall allows TURN traffic
3. Verify TURN URL is correct (turn: not turns: for non-TLS)
4. Check WebRTC internals: `chrome://webrtc-internals`
5. Look for relay candidates in ICE gathering

## Best Practices

1. **Use Short TTL**: Keep credentials short-lived (4-24 hours)
2. **Implement Rate Limiting**: Prevent credential farming
3. **Log Access**: Track TURN credential requests
4. **Monitor Usage**: Alert on excessive TURN usage
5. **Rotate Secrets**: Regularly update `TURN_SECRET`
6. **Use HTTPS**: Always fetch credentials over HTTPS
7. **Handle Errors**: Gracefully degrade to STUN-only if TURN fails

## Production Considerations

1. Use `turns://` (TLS) instead of `turn://` for production
2. Implement credential caching on client (with expiry)
3. Set up multiple TURN servers for redundancy
4. Monitor TURN server bandwidth usage
5. Implement usage quotas per user
6. Consider cloud TURN services for scaling
7. Set up health checks for TURN endpoint

## Resources

- **RFC 5766**: TURN Protocol Specification
- **Coturn Documentation**: https://github.com/coturn/coturn/wiki
- **WebRTC Security**: https://webrtc-security.github.io/
- **Time-Limited Credentials**: https://tools.ietf.org/html/draft-uberti-behave-turn-rest-00

## Support

For issues with the TURN credentials API:

1. Check server logs for endpoint errors
2. Verify JWT authentication is working
3. Test endpoint with curl/Postman
4. Check client network tab in DevTools
5. Verify Coturn configuration
6. Review WebRTC connection logs

For application-specific issues, see the main README.md and other documentation files.

