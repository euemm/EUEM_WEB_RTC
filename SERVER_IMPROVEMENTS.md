# Server WebSocket Handler Improvements

## Issues with Current Implementation

1. **No Client ID Tracking** - Can't identify who sent messages
2. **Broadcasts to Sender** - Offers/answers sent back to originator
3. **No Targeted Messaging** - Everything is broadcast to all
4. **No Username in Messages** - Client can't identify peers properly

## Required Changes

### 1. Track Client IDs in Connection

```python
async def connect(self, websocket: WebSocket, room_id: str, username: str = None, client_id: str = None):
    """Accept WebSocket connection and add to room"""
    # Store client_id
    if not client_id:
        client_id = str(uuid.uuid4())
    
    # Add to room
    if room_id not in self.rooms:
        self.rooms[room_id] = set()
    
    self.rooms[room_id].add(websocket)
    
    # Store connection metadata including client_id
    self.connection_metadata[websocket] = {
        "room_id": room_id,
        "username": username,
        "client_id": client_id,
        "connected_at": None
    }
    
    logger.info(f"User {username} (client_id: {client_id}) connected to room {room_id}")
    
    # Get list of existing users in room (excluding this connection)
    existing_users = []
    for ws in self.rooms[room_id]:
        if ws != websocket and ws in self.connection_metadata:
            metadata = self.connection_metadata[ws]
            existing_users.append({
                "client_id": metadata.get("client_id"),
                "username": metadata.get("username")
            })
    
    # Send existing users list to the new user
    if existing_users:
        await websocket.send_text(json.dumps({
            "type": "users_in_room",
            "users": existing_users
        }))
    
    # Notify other clients in the room about new connection
    await self.broadcast_to_room(room_id, {
        "type": "user_joined",
        "room_id": room_id,
        "username": username,
        "client_id": client_id,
        "connected_users": len(self.rooms[room_id])
    }, exclude_websocket=websocket)
```

### 2. Add Client ID to All Messages

```python
async def handle_offer(self, room_id: str, sender: WebSocket, message: Dict):
    """Handle WebRTC offer message"""
    sender_metadata = self.connection_metadata.get(sender, {})
    target_client_id = message.get("to")  # Target specific peer
    
    offer_message = {
        "type": "offer",
        "offer": message.get("offer"),
        "from": sender_metadata.get("client_id"),
        "username": sender_metadata.get("username")
    }
    
    # If target specified, send only to that client
    if target_client_id:
        target_ws = self.find_websocket_by_client_id(room_id, target_client_id)
        if target_ws:
            await target_ws.send_text(json.dumps(offer_message))
        else:
            logger.warning(f"Target client {target_client_id} not found")
    else:
        # Broadcast to all except sender
        await self.broadcast_to_room(room_id, offer_message, exclude_websocket=sender)
    
    logger.info(f"Offer forwarded in room {room_id} from {sender_metadata.get('client_id')}")

async def handle_answer(self, room_id: str, sender: WebSocket, message: Dict):
    """Handle WebRTC answer message"""
    sender_metadata = self.connection_metadata.get(sender, {})
    target_client_id = message.get("to")
    
    answer_message = {
        "type": "answer",
        "answer": message.get("answer"),
        "from": sender_metadata.get("client_id"),
        "username": sender_metadata.get("username")
    }
    
    # Answer should go to specific peer who sent the offer
    if target_client_id:
        target_ws = self.find_websocket_by_client_id(room_id, target_client_id)
        if target_ws:
            await target_ws.send_text(json.dumps(answer_message))
        else:
            logger.warning(f"Target client {target_client_id} not found")
    else:
        # Fallback: broadcast to all except sender
        await self.broadcast_to_room(room_id, answer_message, exclude_websocket=sender)
    
    logger.info(f"Answer forwarded in room {room_id} from {sender_metadata.get('client_id')}")

async def handle_ice_candidate(self, room_id: str, sender: WebSocket, message: Dict):
    """Handle ICE candidate message"""
    sender_metadata = self.connection_metadata.get(sender, {})
    target_client_id = message.get("to")
    
    ice_message = {
        "type": "ice_candidate",
        "candidate": message.get("candidate"),
        "from": sender_metadata.get("client_id"),
        "username": sender_metadata.get("username")
    }
    
    # ICE candidates can go to specific peer or broadcast
    if target_client_id:
        target_ws = self.find_websocket_by_client_id(room_id, target_client_id)
        if target_ws:
            await target_ws.send_text(json.dumps(ice_message))
    else:
        # Broadcast to all except sender
        await self.broadcast_to_room(room_id, ice_message, exclude_websocket=sender)
    
    logger.info(f"ICE candidate forwarded in room {room_id}")
```

### 3. Add Helper Method to Find WebSocket by Client ID

```python
def find_websocket_by_client_id(self, room_id: str, client_id: str) -> Optional[WebSocket]:
    """Find WebSocket connection by client ID in a room"""
    if room_id not in self.rooms:
        return None
    
    for ws in self.rooms[room_id]:
        if ws in self.connection_metadata:
            if self.connection_metadata[ws].get("client_id") == client_id:
                return ws
    
    return None
```

### 4. Update Disconnect to Include Client ID

**CRITICAL: This must be called when WebSocket closes!**

```python
async def disconnect(self, websocket: WebSocket, room_id: str):
    """Remove WebSocket connection from room"""
    # Get metadata before removing
    metadata = self.connection_metadata.get(websocket, {})
    client_id = metadata.get("client_id")
    username = metadata.get("username")
    
    logger.info(f"Client {client_id} ({username}) disconnecting from room {room_id}")
    
    if room_id in self.rooms:
        self.rooms[room_id].discard(websocket)
        
        # Clean up empty rooms
        if not self.rooms[room_id]:
            del self.rooms[room_id]
            logger.info(f"Room {room_id} is now empty, cleaned up")
    
    # Remove metadata
    if websocket in self.connection_metadata:
        del self.connection_metadata[websocket]
    
    # Notify other clients in the room about disconnection
    # THIS IS CRITICAL - Without this, other clients won't know user left!
    if room_id in self.rooms:
        await self.broadcast_to_room(room_id, {
            "type": "user_left",
            "room_id": room_id,
            "client_id": client_id,
            "username": username,
            "connected_users": len(self.rooms[room_id])
        })
        logger.info(f"Notified {len(self.rooms[room_id])} users about {username} leaving")
```

**Make sure to call this in your WebSocket endpoint's exception/finally block:**

```python
@app.websocket("/ws/{room_id}")
async def websocket_endpoint(websocket: WebSocket, room_id: str):
    client_id = None
    try:
        # ... authentication and connection ...
        await websocket_handler.connect(websocket, room_id, user.username, client_id)
        
        # Main message loop
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            await websocket_handler.handle_message(room_id, websocket, message)
    
    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected for room {room_id}")
    except Exception as e:
        logger.error(f"Error in WebSocket: {e}")
    finally:
        # CRITICAL: Always disconnect, even on error
        if client_id:
            await websocket_handler.disconnect(websocket, room_id)
```

### 5. Update WebSocket Endpoint to Extract Client ID

```python
@app.websocket("/ws/{room_id}")
async def websocket_endpoint(websocket: WebSocket, room_id: str):
    # ... authentication code ...
    
    # Wait for first message which should include client_id
    auth_data = await websocket.receive_text()
    auth_message = json.loads(auth_data)
    
    if auth_message.get("type") != "auth_token":
        await websocket.close(code=1008, reason="Authentication required")
        return
    
    token = auth_message.get("token")
    client_id = auth_message.get("clientId")  # Get client ID from auth message
    
    # ... token validation ...
    
    # Connect to room with user context AND client_id
    await websocket_handler.connect(websocket, room_id, user.username, client_id)
    
    # ... rest of code ...
```

## Key Improvements Summary

1. **Client ID Tracking** - Every connection has a unique ID
2. **No Echo** - Messages not sent back to originator (exclude_websocket used)
3. **Targeted Messaging** - Offers/answers can be sent to specific peers
4. **Users List** - New users receive list of existing users
5. **Proper Metadata** - All messages include sender info

