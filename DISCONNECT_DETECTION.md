# Immediate Disconnect Detection

## Problem
When a user disconnects:
- Their video freezes on the last frame
- The video window doesn't disappear
- Other users don't know they left

## Solution: Dual Detection System

### 1. Client-Side Peer Connection Monitoring

The client now listens for WebRTC peer connection close events:

```javascript
peer.on("close", () => {
  console.log("[useWebRTC] Peer connection closed for:", peerId);
  handleUserLeft(peerId);
});
```

**When it triggers:**
- Network disconnection
- Browser/tab closed
- Peer connection fails
- ICE connection drops

**Response time:** ~5-30 seconds (depends on ICE timeout)

### 2. Server-Side Disconnect Notification

The server must send `user_left` message when WebSocket closes:

```python
finally:
    await websocket_handler.disconnect(websocket, room_id)
    # This broadcasts user_left to all remaining users
```

**When it triggers:**
- WebSocket closes
- Connection lost
- User navigates away
- Browser closed

**Response time:** Immediate (milliseconds)

## Client Changes Made

### useWebRTC Hook

1. **Added peer close listener** on all peer connections
2. **Enhanced handleUserLeft** to:
   - Stop all remote stream tracks
   - Destroy peer connection
   - Remove from peers array
   - Log detailed disconnect info

```javascript
const handleUserLeft = (clientId: string) => {
  console.log("[useWebRTC] Handling user left:", clientId);
  const peerObj = peersRef.current.find((p) => p.peerId === clientId);
  
  if (peerObj) {
    // Stop the remote stream tracks
    if (peerObj.stream) {
      peerObj.stream.getTracks().forEach(track => track.stop());
    }
    
    // Destroy the peer connection
    peerObj.peer.destroy();
  }
  
  // Remove from peers list
  peersRef.current = peersRef.current.filter((p) => p.peerId !== clientId);
  setPeers([...peersRef.current]);
};
```

### VideoPlayer Component

1. **Returns null if no stream** - Component won't render without active stream
2. **Cleans up video element** on unmount or stream change
3. **Added detailed logging** to track stream lifecycle

```javascript
// Don't render if no stream
if (!peer.stream) {
  return null;
}
```

## Server Requirements

### CRITICAL: Disconnect Handler Must Be Called

Your server **MUST** call the disconnect handler in a `finally` block:

```python
@app.websocket("/ws/{room_id}")
async def websocket_endpoint(websocket: WebSocket, room_id: str):
    client_id = None
    try:
        # Connection and message loop
        pass
    finally:
        # ALWAYS called, even on error
        if client_id:
            await websocket_handler.disconnect(websocket, room_id)
```

### user_left Message Format

```json
{
  "type": "user_left",
  "room_id": "room123",
  "client_id": "client-abc123",
  "username": "User 1",
  "connected_users": 1
}
```

## Testing Disconnect Detection

### Test 1: Network Disconnect
1. User A and User B connected
2. Disconnect User B's network
3. **Expected:** User A sees User B's video disappear within 5-30 seconds
4. **Console:** `[useWebRTC] Peer connection closed for: client-B`

### Test 2: Browser Close
1. User A and User B connected
2. Close User B's browser
3. **Expected:** User A sees User B's video disappear immediately
4. **Console:** `[useWebRTC] Handling user left: client-B`

### Test 3: Tab Close
1. User A and User B connected
2. Close User B's tab
3. **Expected:** Same as browser close - immediate removal

### Test 4: Navigate Away
1. User A and User B connected
2. User B navigates to different page
3. **Expected:** Immediate removal via server notification

## Console Logs to Verify

**When opponent disconnects, you should see:**

```
[useWebRTC] Received message: user_left
[useWebRTC] User left: {client_id: "client-123", username: "User 1"}
[useWebRTC] Handling user left: client-123
[useWebRTC] Destroying peer connection for: client-123
[useWebRTC] Stopped remote track: video
[useWebRTC] Stopped remote track: audio
[useWebRTC] Peers count: 2 -> 1
[VideoPlayer] Cleanup for peer: client-123
```

**OR (if network disconnect):**

```
[useWebRTC] Peer connection closed for: client-123
[useWebRTC] Handling user left: client-123
[useWebRTC] Destroying peer connection for: client-123
...
```

## Troubleshooting

### Video Still Shows After Disconnect

**Possible causes:**
1. Server not sending `user_left` message
2. Server not calling disconnect handler in `finally` block
3. `client_id` mismatch between join and leave messages

**Debug steps:**
1. Check server logs - is disconnect handler called?
2. Check browser console - receiving `user_left` message?
3. Check `client_id` matches in both messages

### Video Takes Too Long to Disappear

**If > 30 seconds:**
- Only relying on peer connection close (ICE timeout)
- Server notification not working
- Fix: Implement server-side disconnect handler

**If 5-30 seconds:**
- Normal ICE connection timeout
- This is acceptable fallback behavior
- Server notification would make it instant

### Multiple Disconnect Events

**If seeing duplicate disconnects:**
- Both peer close AND user_left firing
- This is normal and handled correctly
- The second call to `handleUserLeft` won't find the peer (already removed)

## Benefits

### Before:
- Video freezes forever
- Users don't know others left
- Manual page refresh needed

### After:
- Video disappears immediately (server) or within 30s (peer close)
- Clean UI - no frozen videos
- Automatic cleanup
- Dual detection for reliability

## Network Failure Scenario

**What happens:**
1. User B loses network
2. Client B can't send disconnect (no network)
3. Server detects WebSocket close → sends `user_left`
4. User A receives `user_left` → removes video
5. **Fallback:** If server also loses connection, peer close triggers after ICE timeout

**Result:** Video always gets removed, worst case 30 seconds

