# Discord Client Endpoints Reference (Reverse-Engineering Guide)
## NOTE: ChatGPT generated it is not us reverse enginering the client!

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

# END

