# Debugging Guide: No Network Activity

If you don't see any network requests or WebSocket connections when joining a room, follow these steps:

## Step 1: Check Browser Console

Open Chrome DevTools (F12) and check the Console tab for errors.

**Look for:**
- Authentication errors
- WebSocket connection errors
- getUserMedia errors (camera/microphone permissions)

## Step 2: Check Network Tab

In Chrome DevTools, go to Network tab:

1. **Filter by "WS"** to see WebSocket connections
2. **Filter by "Fetch/XHR"** to see API requests

### What You Should See:

#### During Login:
```
POST http://localhost:3001/auth/login
Status: 200 OK
Response: { token: "...", user: {...} }
```

#### When Joining Room:
```
WebSocket connection to: ws://localhost:3001/
Status: 101 Switching Protocols
```

#### WebSocket Messages (click on WS connection):
```
⬆ send: {"auth":"..."}
⬇ receive: {"type":"auth:challenge"}
⬆ send: {"type":"auth:token", "data":{"token":"..."}}
⬇ receive: {"type":"auth:success"}
⬆ send: {"type":"join-room", "data":{"roomId":"...","userName":"..."}}
```

## Step 3: Check Authentication

Open Console and type:
```javascript
localStorage.getItem('euem_jwt_token')
```

**Expected:** Should return a JWT token string
**If null:** You're not authenticated - login first

## Step 4: Verify Signaling Server

The signaling server must be running on the configured port.

**Check your .env file:**
```bash
cat .env | grep SIGNALING_SERVER_URL
```

**Test if server is running:**
```bash
curl http://localhost:3001
# or
curl http://localhost:3001/health
```

**Expected:** Some response (not connection refused)
**If error:** Start your signaling server

## Step 5: Check Camera/Microphone Permissions

The WebSocket connection only starts AFTER getting media permissions.

**Check if browser is asking for permissions:**
- Look for permission popup in address bar
- Check browser settings for blocked permissions

**Grant permissions:**
- Click the camera icon in the address bar
- Allow camera and microphone access

## Step 6: Common Issues

### Issue 1: No Login Request
**Symptom:** No POST to /auth/login  
**Cause:** Not clicking the login button  
**Fix:** Fill in username/password and click "Sign In"

### Issue 2: Login Fails
**Symptom:** POST request returns 401/500  
**Cause:** Server not running or invalid credentials  
**Fix:** 
- Ensure signaling server is running
- Check server logs for errors
- Verify credentials are correct

### Issue 3: No WebSocket Connection
**Symptom:** No WS connection in Network tab  
**Cause:** 
- Not clicking "Join Room" button
- Camera/microphone permission denied
- Server not running

**Fix:**
- Click "Join Room" after login
- Grant camera/microphone permissions
- Ensure server supports WebSocket connections

### Issue 4: WebSocket Connection Fails
**Symptom:** WS connection shows error  
**Common Errors:**
- `net::ERR_CONNECTION_REFUSED` - Server not running
- `WebSocket is closed before the connection is established` - Wrong URL
- `401 Unauthorized` - JWT token invalid

**Fix:**
- Start signaling server
- Check SIGNALING_SERVER_URL in .env
- Re-login to get fresh token

## Step 7: Enable Debug Logging

Add console logs to see what's happening:

**Check if useWebRTC is running:**
```javascript
// In src/hooks/useWebRTC.ts
useEffect(() => {
  console.log('useWebRTC: Starting connection...');
  console.log('Room ID:', roomId);
  console.log('User Name:', userName);
  console.log('Server URL:', SIGNALING_SERVER_URL);
  
  const token = authService.getToken();
  console.log('JWT Token exists:', !!token);
  
  // ... rest of code
}, [roomId, userName]);
```

## Quick Checklist

- [ ] Signaling server is running
- [ ] Environment variables are correct (.env file)
- [ ] Logged in successfully (JWT token in localStorage)
- [ ] Clicked "Join Room" button
- [ ] Granted camera/microphone permissions
- [ ] Browser DevTools open to check Network/Console
- [ ] No errors in console

## Test Flow

Complete flow to test:

1. **Start signaling server** (separate terminal)
2. **Start Next.js app**: `npm run dev`
3. **Open browser**: http://localhost:3000
4. **Open DevTools**: Press F12
5. **Go to Network tab**: Enable "Preserve log"
6. **Login**: Enter username/password, click "Sign In"
   - Should see: POST /auth/login → 200 OK
7. **Join Room**: Enter room ID, click "Join Room"
   - Should see: Camera permission popup
   - Click "Allow"
   - Should see: WS connection established
8. **Check WebSocket**: Click on WS connection in Network tab
   - Should see: Messages being exchanged

## Still Not Working?

If nothing appears in Network tab after joining room:

1. **Check if VideoRoom component is rendering:**
   - Add `console.log('VideoRoom mounted')` in VideoRoom component
   
2. **Check if useWebRTC hook is running:**
   - Add `console.log('useWebRTC called')` at start of hook

3. **Check for JavaScript errors:**
   - Any red errors in Console tab?
   
4. **Try incognito/private mode:**
   - Rules out extension interference

5. **Check Server Requirements:**
   - See SERVER_REQUIREMENTS.md
   - Ensure server implements all required endpoints and events

