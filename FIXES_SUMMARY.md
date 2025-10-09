# WebRTC Duplicate Peer Connection Fixes

## Problem
Users were seeing multiple duplicate video windows:
- Initial user: 2 windows (should be 1)
- After opponent joins: 6 windows (should be 2)
- Opponent sees: 2 windows (should be 2)

## Root Causes

1. **Server broadcasting to sender** - Offers/answers sent back to originator
2. **Double peer creation** - Client creating peers on both `user_joined` AND when receiving `offer`
3. **No client ID tracking** - Can't identify which peer is which
4. **No duplicate prevention** - Same user could have multiple peer connections

## Client-Side Fixes Applied

### 1. Removed Duplicate Peer Creation
**Before:**
- Created peer when `user_joined` received
- Created ANOTHER peer when `offer` received
- Result: 2 peers for same user

**After:**
- Only create peer when receiving `users_in_room` list (for existing users)
- Only create peer when receiving `offer` from new users
- Check for existing peer before creating new one

### 2. Added Client ID Tracking
**Before:**
```javascript
const peerId = `peer-${Date.now()}`; // Random, can't match
```

**After:**
```javascript
const peerId = user.client_id || user.clientId; // Stable ID from server
```

### 3. Added Duplicate Prevention
```javascript
// Check if we already have a peer for this user
if (peersRef.current.find(p => p.peerId === peerId)) {
  console.log("[useWebRTC] Peer already exists for:", peerId);
  return;
}
```

### 4. Added Targeted Signaling
**Before:**
```javascript
sendMessage({ type: "offer", offer: signal });
```

**After:**
```javascript
sendMessage({ 
  type: "offer", 
  offer: signal,
  to: peerId  // Target specific peer
});
```

### 5. Better Message Handling
- Extract `from` field from all incoming messages
- Route answers/ICE candidates to specific peers
- Fallback to broadcast only if peer not found

## Server-Side Improvements Required

See `SERVER_IMPROVEMENTS.md` for detailed server changes needed:

1. **Track client IDs** - Store client_id in connection metadata
2. **Send users list** - New user receives list of existing users
3. **Don't echo messages** - Use `exclude_websocket` for all broadcasts
4. **Include sender info** - Add `from` and `username` to all messages
5. **Support targeted messaging** - Forward offers/answers to specific peers

## Testing

After both client and server fixes:

1. **User A joins room** → Sees 1 window (their own)
2. **User B joins same room** → 
   - User A sees 2 windows (A + B)
   - User B sees 2 windows (A + B)
3. **User C joins** →
   - All see 3 windows (A + B + C)

## Key Flow After Fixes

### When User B Joins After User A:

1. **Server sends to User B:**
   ```json
   {
     "type": "users_in_room",
     "users": [{"client_id": "A-id", "username": "User A"}]
   }
   ```

2. **User B creates peer (initiator) and sends offer to User A**

3. **Server forwards to User A (NOT back to B):**
   ```json
   {
     "type": "offer",
     "offer": {...},
     "from": "B-id",
     "username": "User B"
   }
   ```

4. **User A creates peer (answerer) and sends answer to User B**

5. **Server forwards to User B (NOT back to A):**
   ```json
   {
     "type": "answer",
     "answer": {...},
     "from": "A-id"
   }
   ```

6. **Connection established! Both see each other's video.**

## Console Logs to Look For

With fixes in place, you should see:
```
[useWebRTC] Creating peers for existing users: [...]
[useWebRTC] Creating initiator peer for: client-123
[useWebRTC] Sending signal to client-123: offer
[useWebRTC] Received offer: from client-456
[useWebRTC] Handling offer from: client-456
[useWebRTC] Received remote stream from: client-456
[useWebRTC] Total peers after offer: 1
```

NOT this (duplicates):
```
[useWebRTC] Creating initiator peer for: client-123
[useWebRTC] Handling offer from: client-123  ← DUPLICATE!
[useWebRTC] Total peers after offer: 2        ← SHOULD BE 1!
```

## Next Steps

1. **Clear localStorage** - Remove old "undefined" token
2. **Implement server improvements** - See SERVER_IMPROVEMENTS.md
3. **Test with 2 users** - Should see exactly 2 windows each
4. **Check console logs** - Should NOT see duplicates
5. **Test with 3+ users** - Each should see N windows (N = total users)

