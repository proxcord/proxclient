# Tor Proxy Plugin

Secure Tor proxy and .onion hidden service hosting via `torrc` configuration. No UI injection - managed via API only.

## Features

- **Tor Proxy**: SOCKS5 proxy on localhost (port 9050)
- **Onion Hosting**: Create Tor hidden services via API
- **torrc-based**: Uses standard Tor configuration file
- **Secure**: Cookie authentication, localhost-only API, input sanitization

## Prerequisites

Install Tor on your system:

```bash
# Debian/Ubuntu
sudo apt-get install tor

# macOS
brew install tor

# Arch
sudo pacman -S tor
```

## Configuration

The plugin auto-generates a `torrc` file on first run. Edit `/home/linux/spaceprox/plugins/tor-proxy/torrc` to customize:

```
# SOCKS5 proxy (localhost only)
SocksPort 127.0.0.1:9050

# Control port with cookie auth
ControlPort 127.0.0.1:9051
CookieAuthentication 1

# Security
Sandbox 1
DisableDebuggerAttachment 1
StrictNodes 1
```

## API Endpoints (localhost-only)

All API endpoints require localhost access (127.0.0.1). Remote requests are rejected.

### Get Tor Status
```
GET http://localhost:3000/_tor/status
```

### List Hidden Services
```
GET http://localhost:3000/_tor/onions
```

### Create Hidden Service
```bash
curl -X POST http://localhost:3000/_tor/onions \
  -H "Content-Type: application/json" \
  -d '{"port": 3000, "name": "my-service"}'
```

Response:
```json
{
  "success": true,
  "name": "my-service",
  "onion": "abc123xyz.onion",
  "url": "http://abc123xyz.onion",
  "port": 3000
}
```

### Delete Hidden Service
```
DELETE http://localhost:3000/_tor/onions/:name
```

### Reload Tor Configuration
```
POST http://localhost:3000/_tor/reload
```

## Security

- **Localhost-only API**: All `/_tor/*` endpoints reject non-localhost connections
- **Cookie authentication**: Tor control port uses secure cookie auth
- **Directory permissions**: `hidden_services/` and `tor_data/` are set to 0700
- **torrc permissions**: Configuration file is set to 0600
- **Input sanitization**: Service names are sanitized (alphanumeric, hyphens, underscores only)
- **No UI injection**: Plugin does not inject any CSS/JS into web pages

Hidden service private keys are stored in `hidden_services/*/private_key`. **Back these up** - losing them means losing your .onion address.

## Troubleshooting

**Tor won't start**: Check if Tor is already running (`sudo systemctl status tor`) or check `tor.log`

**SOCKS connection refused**: Verify Tor is running: `curl --socks5 localhost:9050 https://check.torproject.org`

**Hidden service not created**: Ensure Tor has write permissions to `plugins/tor-proxy/`

**Permission denied**: Check that directories are owned by the user running the server:
```bash
chown -R $USER:$USER plugins/tor-proxy/
chmod 700 plugins/tor-proxy/hidden_services/
```
