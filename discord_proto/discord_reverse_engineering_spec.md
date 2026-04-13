# Discord Client Reverse Engineering Spec (Full)
## NOTE: ChatGPT generated it is not us reverse enginering the client!

> Deep reference for implementing compatibility with Discord's official client (for Spacebar/Fosscord setups)

---

# 1. OVERVIEW

This document covers:
- REST API endpoints (complete coverage)
- Gateway protocol (events + opcodes)
- Voice protocol (UDP + encryption)
- Experiments system
- Client expectations & quirks

---

# 2. BASE API

Base:
https://discord.com/api/v9

Auth header:
Authorization: <token>

---

# 3. AUTH FLOW

## Login
POST /auth/login

Request:
{
  "login": "email",
  "password": "password"
}

Response:
{
  "token": "token",
  "user": { "id": "snowflake" }
}

---

# 4. EXPERIMENTS (CRITICAL)

GET /experiments

Response:
{
  "fingerprint": "string",
  "assignments": []
}

Used to enable:
- Threads
- New UI
- Voice features

---

# 5. READY EVENT (FULL STRUCTURE)

Gateway Event: READY

Contains:
- user
- guilds (partial)
- session_id
- analytics_token
- resume_gateway_url

---

# 6. GATEWAY

## URL
GET /gateway

## HELLO (OP 10)
{
  "heartbeat_interval": 45000
}

## IDENTIFY (OP 2)
{
  "token": "token",
  "intents": 513,
  "properties": {
    "$os": "linux",
    "$browser": "chrome",
    "$device": "pc"
  }
}

---

# 7. IMPORTANT EVENTS

MESSAGE_CREATE
MESSAGE_UPDATE
MESSAGE_DELETE
GUILD_CREATE
GUILD_DELETE
PRESENCE_UPDATE
TYPING_START

---

# 8. MEMBER CHUNKING

OP 8 Request Guild Members

Event:
GUILD_MEMBERS_CHUNK

---

# 9. THREADS

GET /channels/{id}/threads/active

---

# 10. ATTACHMENTS FLOW

POST /channels/{id}/attachments

Then upload to returned URL

---

# 11. VOICE FLOW

Steps:
1. VOICE_STATE_UPDATE
2. VOICE_SERVER_UPDATE
3. Connect voice WS
4. UDP hole punch

---

# 12. UDP DISCOVERY

Client sends 70-byte packet with SSRC

Server responds with IP + port

---

# 13. ENCRYPTION

Required:
xsalsa20_poly1305

---

# 14. SPEAKING EVENT

OP 5

---

# 15. RATE LIMITS

Headers:
X-RateLimit-Limit
X-RateLimit-Remaining
X-RateLimit-Reset

---

# 16. COMMON BREAKPOINTS

- Missing experiments
- Incorrect READY payload
- No member chunking
- Wrong JSON shape

---

# END
