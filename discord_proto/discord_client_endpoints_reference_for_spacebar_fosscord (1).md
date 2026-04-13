# Discord Client Endpoints Reference (Reverse-Engineering Guide)

> ⚠️ This document is based on observed Discord client behavior (web app) and reverse engineering patterns. Endpoints may change frequently. Use responsibly.

---

# 1. AUTHENTICATION

## POST /api/v9/auth/login
Login with email/phone + password

### Request
```json
{
  "login": "email_or_phone",
  "password": "string",
  "undelete": false,
  "captcha_key": null,
  "login_source": null,
  "gift_code_sku_id": null
}
```

### Response
```json
{
  "token": "user_token",
  "user_settings": {},
  "user": {
    "id": "snowflake",
    "username": "string",
    "discriminator": "0001",
    "avatar": "hash"
  }
}
```

---

## POST /api/v9/auth/register

### Request
```json
{
  "fingerprint": "string",
  "email": "string",
  "username": "string",
  "password": "string",
  "invite": null,
  "consent": true,
  "date_of_birth": "YYYY-MM-DD"
}
```

### Response
Same as login

---

## POST /api/v9/auth/logout

### Request
```json
{}
```

---

# 2. USERS

## GET /api/v9/users/@me

### Response
```json
{
  "id": "snowflake",
  "username": "string",
  "global_name": "string|null",
  "avatar": "hash",
  "email": "string",
  "verified": true,
  "flags": 0
}
```

---

## PATCH /api/v9/users/@me

### Request
```json
{
  "username": "new",
  "avatar": "base64"
}
```

---

# 3. GUILDS

## GET /api/v9/users/@me/guilds

### Response
```json
[
  {
    "id": "snowflake",
    "name": "string",
    "icon": "hash",
    "owner": true,
    "permissions": "string"
  }
]
```

---

## GET /api/v9/guilds/{guild_id}

## GET /api/v9/guilds/{guild_id}/channels

## POST /api/v9/guilds

### Request
```json
{
  "name": "string",
  "icon": null
}
```

---

# 4. CHANNELS

## GET /api/v9/channels/{channel_id}

## POST /api/v9/channels/{channel_id}/messages

### Request
```json
{
  "content": "hello",
  "tts": false,
  "nonce": "optional",
  "allowed_mentions": {
    "parse": ["users", "roles"]
  }
}
```

### Response
Message object

---

## GET /api/v9/channels/{channel_id}/messages

Query params:
- limit
- before
- after
- around

---

## DELETE /api/v9/channels/{channel_id}/messages/{message_id}

---

# 5. MESSAGES OBJECT

```json
{
  "id": "snowflake",
  "channel_id": "snowflake",
  "author": {},
  "content": "string",
  "timestamp": "ISO8601",
  "edited_timestamp": null,
  "tts": false,
  "mention_everyone": false,
  "mentions": [],
  "attachments": [],
  "embeds": [],
  "reactions": []
}
```

---

# 6. GATEWAY (REALTIME)

## GET /api/v9/gateway

### Response
```json
{
  "url": "wss://gateway.discord.gg"
}
```

---

## WebSocket Lifecycle

### HELLO (OP 10)
```json
{
  "op": 10,
  "d": {
    "heartbeat_interval": 45000
  }
}
```

### IDENTIFY (OP 2)
```json
{
  "op": 2,
  "d": {
    "token": "user_token",
    "intents": 513,
    "properties": {
      "$os": "linux",
      "$browser": "chrome",
      "$device": "pc"
    }
  }
}
```

### HEARTBEAT (OP 1)
```json
{
  "op": 1,
  "d": null
}
```

---

# 7. VOICE GATEWAY

## Step Flow
1. Client sends VOICE_STATE_UPDATE (main gateway)
2. Receive VOICE_SERVER_UPDATE
3. Connect to voice WebSocket

---

## Voice Identify

```json
{
  "op": 0,
  "d": {
    "server_id": "guild_id",
    "user_id": "user_id",
    "session_id": "session",
    "token": "voice_token"
  }
}
```

---

## Voice Select Protocol

```json
{
  "op": 1,
  "d": {
    "protocol": "udp",
    "data": {
      "address": "ip",
      "port": 1234,
      "mode": "xsalsa20_poly1305"
    }
  }
}
```

---

## Voice Ready

```json
{
  "op": 2,
  "d": {
    "ssrc": 1,
    "ip": "ip",
    "port": 1234,
    "modes": ["xsalsa20_poly1305"]
  }
}
```

---

# 8. IMPORTANT MISSING ENDPOINTS FOR FOSSCORD

Commonly missing / partially implemented:

- /users/@me/settings
- /guilds/{id}/members
- /guilds/{id}/roles
- /channels/{id}/typing
- /interactions
- /applications
- /stickers
- /emojis
- /stage-instances
- /voice/regions

---

# 9. INTERACTIONS (SLASH COMMANDS)

## POST /api/v9/interactions

```json
{
  "type": 2,
  "application_id": "snowflake",
  "guild_id": "snowflake",
  "channel_id": "snowflake",
  "data": {
    "id": "command_id",
    "name": "ping",
    "options": []
  }
}
```

---

# 10. TYPING INDICATOR

## POST /channels/{id}/typing

---

# 11. PRESENCE UPDATE

Gateway OP 3

```json
{
  "op": 3,
  "d": {
    "since": null,
    "activities": [],
    "status": "online",
    "afk": false
  }
}
```

---

# 12. NOTES FOR SPACEBAR IMPLEMENTATION

- Implement Gateway FIRST (client depends heavily on it)
- Use Snowflake IDs
- Strict JSON shape matching is critical
- Many endpoints return partial objects depending on context
- Rate limits are enforced per-route

---

# 13. RATE LIMIT FORMAT

Headers:

```
X-RateLimit-Limit
X-RateLimit-Remaining
X-RateLimit-Reset
X-RateLimit-Bucket
```

---

# 14. CDN

- /avatars/{user_id}/{hash}.png
- /icons/{guild_id}/{hash}.png

---

---

# 15. GATEWAY PROTOCOL (FULL DETAIL)

## Gateway URL
GET /gateway
GET /gateway/bot

Response:
```json
{
  "url": "wss://gateway.discord.gg",
  "shards": 1,
  "session_start_limit": {
    "total": 1000,
    "remaining": 999,
    "reset_after": 14400000
  }
}
```

---

## Opcodes

| OP | Name | Description |
|----|------|------------|
| 0 | DISPATCH | Event payload |
| 1 | HEARTBEAT | Keepalive |
| 2 | IDENTIFY | Start session |
| 3 | PRESENCE_UPDATE | Update presence |
| 4 | VOICE_STATE_UPDATE | Join voice |
| 6 | RESUME | Resume session |
| 7 | RECONNECT | Reconnect |
| 8 | REQUEST_GUILD_MEMBERS | Chunk request |
| 9 | INVALID_SESSION | Session invalid |
| 10 | HELLO | Heartbeat interval |
| 11 | HEARTBEAT_ACK | Ack |

---

## HELLO (OP 10)
```json
{
  "op": 10,
  "d": {
    "heartbeat_interval": 41250
  }
}
```

---

## HEARTBEAT FLOW

Client:
```json
{ "op": 1, "d": 123 }
```

Server:
```json
{ "op": 11 }
```

---

## IDENTIFY (OP 2)
```json
{
  "op": 2,
  "d": {
    "token": "token",
    "intents": 513,
    "compress": false,
    "large_threshold": 250,
    "properties": {
      "$os": "linux",
      "$browser": "chrome",
      "$device": "pc"
    }
  }
}
```

---

## RESUME (OP 6)
```json
{
  "op": 6,
  "d": {
    "token": "token",
    "session_id": "session",
    "seq": 1337
  }
}
```

---

## DISPATCH EVENTS (OP 0)

Envelope:
```json
{
  "op": 0,
  "t": "EVENT_NAME",
  "s": 42,
  "d": {}
}
```

---

## CRITICAL EVENTS

### READY
Initial state

### GUILD_CREATE
Full guild object

### MESSAGE_CREATE
Message payload

### MESSAGE_UPDATE
Partial message

### MESSAGE_DELETE
```json
{
  "id": "msg",
  "channel_id": "channel"
}
```

---

## GUILD MEMBER LIST UPDATE (LAZY LOADING)

```json
{
  "ops": [
    {
      "op": "SYNC",
      "items": []
    }
  ]
}
```

---

# 16. VOICE PROTOCOL (FULL)

## Voice Gateway URL
From VOICE_SERVER_UPDATE

---

## Voice Opcodes

| OP | Name |
|----|------|
| 0 | IDENTIFY |
| 1 | SELECT_PROTOCOL |
| 2 | READY |
| 3 | HEARTBEAT |
| 4 | SESSION_DESCRIPTION |
| 5 | SPEAKING |
| 6 | HEARTBEAT_ACK |
| 8 | HELLO |

---

## Voice HELLO
```json
{
  "op": 8,
  "d": {
    "heartbeat_interval": 13750
  }
}
```

---

## Voice READY
```json
{
  "op": 2,
  "d": {
    "ssrc": 1,
    "ip": "127.0.0.1",
    "port": 5000,
    "modes": ["xsalsa20_poly1305"]
  }
}
```

---

## UDP DISCOVERY PACKET

Client sends:
- 70 bytes
- first 4 bytes = SSRC

Server returns:
- external IP (string)
- external port

---

## SELECT PROTOCOL
```json
{
  "op": 1,
  "d": {
    "protocol": "udp",
    "data": {
      "address": "ip",
      "port": 5000,
      "mode": "xsalsa20_poly1305"
    }
  }
}
```

---

## SESSION DESCRIPTION
```json
{
  "op": 4,
  "d": {
    "secret_key": [1,2,3]
  }
}
```

---

## SPEAKING
```json
{
  "op": 5,
  "d": {
    "speaking": 1,
    "ssrc": 1
  }
}
```

---

## RTP PACKET STRUCTURE

- Header: 12 bytes
- Sequence
- Timestamp
- SSRC
- Encrypted Opus data

---

# 17. NITRO / PREMIUM ENDPOINTS

## GET /users/@me/billing/subscriptions

```json
[
  {
    "id": "sub_id",
    "type": 1,
    "status": 1
  }
]
```

---

## GET /users/@me/billing/payment-sources

---

## POST /users/@me/billing/payment-sources

---

## GET /users/@me/entitlements

```json
[
  {
    "id": "entitlement_id",
    "type": 8,
    "sku_id": "nitro"
  }
]
```

---

## GET /store/skus

---

## GET /store/published-listings/skus

---

## PREMIUM FEATURES ENABLED BY NITRO

- Higher upload limits
- Animated avatar
- Server boosts
- Custom emojis anywhere

---

# 18. VOICE + NITRO EDGE CASES

- Higher bitrate (128kbps → 384kbps)
- Go Live streaming endpoints (RTC)
- Screenshare uses separate RTC server

---

# END

