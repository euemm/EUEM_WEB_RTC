# WebSocket Connections Disabled

WebSocket connections have been temporarily **DISABLED** to allow testing of TURN server credentials in isolation.

## Current State

The application will:
- Fetch TURN credentials from the server
- Configure ICE servers (STUN + TURN)
- Display the local video stream
- **NOT** connect to the WebSocket signaling server
- **NOT** establish peer-to-peer connections

## What You'll See

When you run the application, browser console will show:

```
[useWebRTC] Fetching TURN credentials from server...
[useWebRTC] TURN credentials received: turn:localhost:3478
[useWebRTC] ICE servers configured with STUN and TURN
[useWebRTC] Media access granted, stream: MediaStream {...}
[useWebRTC] WebSocket connections are DISABLED
[useWebRTC] Testing TURN server configuration only
[useWebRTC] ICE servers configured: { iceServers: [...] }
```

## Testing TURN Server

With WebSocket disabled, you can:

1. **Verify TURN Credentials Endpoint:**
   - Check that `/auth/turn-credentials` is being called
   - Verify the response contains valid credentials
   - Check network tab in browser DevTools

2. **Inspect ICE Configuration:**
   - Open browser console
   - Check the logged ICE servers configuration
   - Verify TURN server is included with credentials

3. **Test Server Endpoint Directly:**
```bash
curl -X GET https://localhost:8000/auth/turn-credentials \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

Expected response:
```json
{
  "urls": "turn:localhost:3478",
  "username": "1697654400:user123",
  "credential": "generated-credential"
}
```

## Re-enabling WebSocket Connections

To re-enable WebSocket signaling after testing:

### Option 1: Quick Fix (Remove Early Return)

**File:** `src/hooks/useWebRTC.ts`

**Lines 122-132:** Remove or comment out this section:
```typescript
// ============================================================
// WebSocket connections DISABLED for TURN server testing
// ============================================================
console.log('[useWebRTC] WebSocket connections are DISABLED');
console.log('[useWebRTC] Testing TURN server configuration only');
console.log('[useWebRTC] ICE servers configured:', iceServersConfigRef.current);

// Mark as authenticated for UI purposes
setIsAuthenticated(true);

return; // Exit here to skip all WebSocket code
```

### Option 2: Uncomment WebSocket Code

**File:** `src/hooks/useWebRTC.ts`

**Lines 134-558:** Uncomment the entire WebSocket block:
```typescript
/* ============================================================
   WebSocket code commented out for TURN server testing
   Uncomment this entire block to re-enable WebSocket signaling
   ============================================================

// ... all WebSocket code ...

============================================================ */
```

Remove the opening `/*` (line 134) and closing `*/` (line 558).

### Option 3: Full Restore

1. Remove lines 122-132 (the disable block)
2. Remove lines 134 and 558 (the comment markers)
3. Save the file

The WebSocket signaling will be fully restored.

## What to Test

### With WebSocket Disabled

Focus on server-side TURN implementation:
- ✅ TURN credentials endpoint working
- ✅ Credentials returned in correct format
- ✅ ICE servers properly configured
- ✅ JWT authentication working
- ✅ Time-limited credentials generated correctly

### After Re-enabling WebSocket

Test full WebRTC functionality:
- ✅ WebSocket connection establishes
- ✅ Peer discovery works
- ✅ ICE candidates include TURN relay
- ✅ Video/audio connections work
- ✅ TURN relay used when needed
- ✅ Connections behind NATs/firewalls work

## Verification Steps

### 1. Check TURN Endpoint

```bash
# Get JWT token from login
TOKEN="your-jwt-token"

# Test TURN credentials endpoint
curl -X GET https://localhost:8000/auth/turn-credentials \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

### 2. Verify Coturn Server

```bash
# Check if Coturn is running
netstat -an | grep 3478

# Check Coturn logs
tail -f /var/log/turnserver.log
```

### 3. Test in Browser

1. Open application
2. Login
3. Join a room
4. Open browser console
5. Check for TURN configuration logs
6. Verify no WebSocket connection attempts

## Current Limitations

With WebSocket disabled:
- ❌ Cannot establish peer connections
- ❌ Cannot send/receive signaling messages
- ❌ Cannot see remote participants
- ❌ No offer/answer exchange
- ❌ No ICE candidate exchange

These are expected! This mode is only for testing TURN credential fetching.

## Next Steps

1. ✅ Verify TURN credentials endpoint works
2. ✅ Confirm ICE servers are properly configured
3. ✅ Test credential generation on server
4. ✅ Verify Coturn accepts the credentials
5. Re-enable WebSocket connections
6. Test full WebRTC with TURN relay

## Files Modified

- **src/hooks/useWebRTC.ts**: Added early return to skip WebSocket code

## Troubleshooting

### No ICE Configuration Shown

**Problem:** Console doesn't show ICE servers

**Solution:**
- Check browser console for errors
- Verify TURN endpoint is implemented
- Check JWT token is valid

### TURN Credentials Not Fetched

**Problem:** No network request to `/auth/turn-credentials`

**Solution:**
- Verify API_BASE_URL in .env
- Check CORS configuration
- Verify authentication token exists

### "WebSocket connections are DISABLED" Not Shown

**Problem:** WebSocket is still trying to connect

**Solution:**
- Verify changes to useWebRTC.ts were saved
- Restart development server
- Clear browser cache

## Reference

- **TURN Credentials API**: See `TURN_CREDENTIALS_API.md`
- **TURN Server Setup**: See `TURN_SERVER_SETUP.md`
- **Implementation Summary**: See `TURN_IMPLEMENTATION_SUMMARY.md`

## When You're Done Testing

Remember to re-enable WebSocket connections before deploying or continuing with full WebRTC testing!

Simply remove the early return and uncomment the WebSocket code block in `src/hooks/useWebRTC.ts`.

