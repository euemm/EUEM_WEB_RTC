# TURN Server Setup Guide

This guide explains how to set up and configure a TURN server for your WebRTC application. TURN servers are essential for establishing connections when peers are behind strict NATs or firewalls.

## What is a TURN Server?

TURN (Traversal Using Relays around NAT) is a protocol that relays network traffic when direct peer-to-peer connections cannot be established. While STUN servers help peers discover their public IP addresses, TURN servers act as relay servers when direct connections fail.

## When Do You Need a TURN Server?

- Peers are behind symmetric NATs
- Corporate firewalls block peer-to-peer connections
- VPN or proxy configurations prevent direct connections
- Testing WebRTC in restrictive network environments

## Quick Start (Localhost Development)

### Using Coturn (Recommended)

1. Install Coturn:

**macOS:**
```bash
brew install coturn
```

**Ubuntu/Debian:**
```bash
sudo apt-get update
sudo apt-get install coturn
```

**Using Docker:**
```bash
docker pull coturn/coturn
```

2. Use the provided configuration:

The repository includes a `turnserver.conf` file configured for localhost development.

3. Start the TURN server:

```bash
# Using system installation
turnserver -c turnserver.conf

# Using Docker
docker run -d --network=host \
  -v $(pwd)/turnserver.conf:/etc/coturn/turnserver.conf \
  coturn/coturn
```

4. Configure server-side environment variables:

```env
# Server-side .env (not client-side)
TURN_SERVER_URL=turn:localhost:3478
TURN_SECRET=your-secret-key
```

**Important:** Ensure `TURN_SECRET` matches `static-auth-secret` in `turnserver.conf`.

5. Implement the `/auth/turn-credentials` API endpoint on your server (see `TURN_CREDENTIALS_API.md`)

6. Restart your development server:

```bash
npm run dev
```

7. The client will automatically fetch TURN credentials from your server endpoint

## Configuration Details

### Coturn Configuration File

The `turnserver.conf` file includes the following key settings:

- **listening-port**: Port for TURN server (default: 3478)
- **external-ip**: Server's external IP address (127.0.0.1 for localhost)
- **realm**: Authentication realm (localhost for development)
- **use-auth-secret**: Enable time-limited credential generation
- **static-auth-secret**: Secret key for generating credentials (must match server's TURN_SECRET)
- **fingerprint**: Required for WebRTC
- **lt-cred-mech**: Long-term credentials mechanism

**New Approach:** This configuration uses `use-auth-secret` instead of static `user` credentials. The server generates time-limited credentials using HMAC-SHA1, providing better security.

### Environment Variables

**Client-Side (.env):**
No TURN-specific variables needed. The client fetches credentials dynamically.

**Server-Side:**
Configure these on your backend server:

| Variable | Description | Example |
|----------|-------------|---------|
| TURN_SERVER_URL | TURN server URL | turn:localhost:3478 |
| TURN_SECRET | Secret for generating credentials | your-secret-key |
| JWT_SECRET | Secret for JWT token verification | your-jwt-secret |

### Multiple TURN Servers

Your server endpoint can return multiple TURN servers for failover:

```json
{
  "urls": [
    "turn:turn1.example.com:3478",
    "turn:turn2.example.com:3478"
  ],
  "username": "1697654400:user123",
  "credential": "generated-hash"
}
```

See `TURN_CREDENTIALS_API.md` for implementation details.

## Testing Your TURN Server

### 1. Check if Server is Running

```bash
# Check listening ports
netstat -an | grep 3478

# Test with netcat
nc -vz localhost 3478
```

### 2. Verify in Browser Console

When your WebRTC application connects, you should see:

```
[useWebRTC] Fetching TURN credentials from server...
[useWebRTC] TURN credentials received: turn:localhost:3478
[useWebRTC] ICE servers configured with STUN and TURN
```

### 3. Check WebRTC Internals

1. Open Chrome/Edge: `chrome://webrtc-internals`
2. Start a video call
3. Look for "relay" candidates in the ICE candidates section
4. Check connection stats to verify TURN is being used

### 4. Online Testing Tools

Use online TURN/STUN testing tools:
- https://webrtc.github.io/samples/src/content/peerconnection/trickle-ice/
- Enter your TURN server credentials and test connectivity

## Advanced Configuration

### Secure TURN (TLS)

For production, use TURNS (TURN over TLS):

1. Generate SSL certificates:

```bash
openssl req -x509 -newkey rsa:4096 \
  -keyout turn-key.pem -out turn-cert.pem \
  -days 365 -nodes
```

2. Update `turnserver.conf`:

```conf
tls-listening-port=5349
cert=turn-cert.pem
pkey=turn-key.pem
```

3. Update `.env`:

```env
NEXT_PUBLIC_TURN_SERVER_URL=turns:localhost:5349
```

### Dynamic Credentials

For production, implement time-limited credentials:

```javascript
// Server-side credential generation
const crypto = require('crypto');

function generateTurnCredentials(username, secret) {
  const timestamp = Math.floor(Date.now() / 1000) + 86400; // 24 hours
  const turnUsername = `${timestamp}:${username}`;
  const hmac = crypto.createHmac('sha1', secret);
  hmac.update(turnUsername);
  const turnPassword = hmac.digest('base64');
  
  return {
    username: turnUsername,
    password: turnPassword,
    ttl: 86400
  };
}
```

### Port Configuration

TURN server needs these ports open:

- **UDP/TCP 3478**: Standard TURN port
- **UDP/TCP 5349**: TURN over TLS
- **UDP 49152-65535**: Relay port range

## Production Deployment

### 1. Server Requirements

- Public IP address
- Sufficient bandwidth (relay traffic is bandwidth-intensive)
- Open firewall ports
- SSL certificates

### 2. Coturn Production Configuration

```conf
listening-port=3478
tls-listening-port=5349
external-ip=YOUR_PUBLIC_IP
realm=your.domain.com

# Use database for user management
userdb=/var/db/turndb

# Enable TLS
cert=/path/to/cert.pem
pkey=/path/to/key.pem

# Logging
log-file=/var/log/turnserver.log
syslog

# Security
no-loopback-peers
no-multicast-peers
fingerprint
lt-cred-mech

# Performance
max-allocate-lifetime=3600
total-quota=100
bps-capacity=0
```

### 3. Systemd Service

Create `/etc/systemd/system/coturn.service`:

```ini
[Unit]
Description=Coturn TURN Server
After=network.target

[Service]
Type=simple
User=turnserver
ExecStart=/usr/bin/turnserver -c /etc/turnserver.conf
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Enable and start:

```bash
sudo systemctl enable coturn
sudo systemctl start coturn
sudo systemctl status coturn
```

### 4. Cloud TURN Services

Consider managed TURN services for production:

- **Twilio Network Traversal Service**
- **Xirsys**
- **Metered TURN servers**
- **Amazon Kinesis Video Streams**

These services provide:
- Global distribution
- High availability
- Automatic scaling
- DDoS protection
- Usage-based billing

## Troubleshooting

### TURN Server Not Starting

1. Check if port is already in use:
```bash
lsof -i :3478
```

2. Verify configuration syntax:
```bash
turnserver -c turnserver.conf --check-config
```

3. Check logs for errors:
```bash
tail -f /var/log/turnserver.log
```

### Connection Not Using TURN

1. Verify TURN credentials in `.env`
2. Check browser console for errors
3. Verify firewall allows TURN traffic
4. Test TURN server with online tools

### High Latency or Poor Quality

1. Check server bandwidth and CPU usage
2. Reduce `max-allocate-lifetime` in config
3. Consider adding more TURN servers
4. Use servers geographically closer to users

## Monitoring and Maintenance

### Check Server Status

```bash
# Active connections
turnutils_uclient -v -t -u username -w password localhost

# Server statistics
netstat -an | grep 3478 | wc -l
```

### Bandwidth Monitoring

```bash
# Monitor network traffic
iftop -i eth0

# Check TURN usage
vnstat -i eth0 -l
```

### Log Analysis

```bash
# Failed authentication attempts
grep "Unauthorized" /var/log/turnserver.log

# Active allocations
grep "allocation" /var/log/turnserver.log | tail
```

## Security Best Practices

1. Use strong credentials (change default username/password)
2. Enable TLS for production (use TURNS)
3. Implement rate limiting
4. Use time-limited credentials
5. Monitor for abuse
6. Keep Coturn updated
7. Restrict access with firewall rules
8. Use separate credentials for each client

## Cost Considerations

TURN servers can be bandwidth-intensive:

- Direct P2P: 0 bytes through TURN
- TURN relay: 2x bandwidth (upload + download)
- Example: 1 hour HD video call = ~2GB through TURN

Strategies to reduce costs:
1. Ensure STUN works properly (avoid unnecessary TURN usage)
2. Use TURN only as fallback
3. Implement connection quality monitoring
4. Consider cloud TURN services with pay-as-you-go pricing

## Resources

- **Coturn Project**: https://github.com/coturn/coturn
- **WebRTC Glossary**: https://webrtcglossary.com/
- **TURN RFC**: https://tools.ietf.org/html/rfc5766
- **Testing Tool**: https://webrtc.github.io/samples/src/content/peerconnection/trickle-ice/

## Support

If you encounter issues:

1. Check the logs: `turnserver -v`
2. Test with online TURN testers
3. Verify network connectivity
4. Review Coturn documentation
5. Check WebRTC internal stats in browser

For application-specific issues, check the main README.md and other documentation files.


