const http = require('http');
const https = require('https');
const fs = require('fs');
const httpProxy = require('http-proxy');

const DISCORD = 'https://discord.com';
const SPACEBAR = 'http://81.169.237.72:3001';

const HTTPS_PORT = 3002;
const LOCAL_URL = `https://localhost:${HTTPS_PORT}`;

// SSL
const ssl = {
    key: fs.readFileSync('./key.pem'),
    cert: fs.readFileSync('./cert.pem')
};

const proxy = httpProxy.createProxyServer({
    changeOrigin: true,
    ws: true
});

// =========================
// ROUTING LOGIC
// =========================
function route(req) {
    const url = req.url || '';

    // Everything backend-related → Spacebar
    if (
        url.startsWith('/api') ||
        url.startsWith('/gateway') ||
        url.includes('gateway') ||
        url.startsWith('/science') ||
        url.startsWith('/experiments')
    ) {
        return SPACEBAR;
    }

    // Everything else (frontend /app, /login, /register, assets, etc.) → real Discord
    return DISCORD;
}

// =========================
// RESPONSE REWRITING + REDIRECT PROTECTION
// =========================
proxy.on('proxyRes', (proxyRes, req, res) => {
    const target = req._target || DISCORD;

    // 🔥 FORCE ALL REDIRECTS TO STAY LOCAL (this was the #1 cause of switching to discord.com)
    if (proxyRes.headers.location) {
        let location = proxyRes.headers.location;

        // Full URLs
        location = location.replace(
            /https?:\/\/(?:www\.)?discord(?:app)?\.com/g,
            LOCAL_URL
        );

        // Gateway in redirects
        location = location.replace(
            /https?:\/\/gateway\.discord\.gg/g,
            `${LOCAL_URL}/gateway`
        );

        proxyRes.headers.location = location;
        console.log(`[REDIRECT FIXED] → ${location}`);
    }

    // Remove blocking headers
    delete proxyRes.headers['content-security-policy'];
    delete proxyRes.headers['content-security-policy-report-only'];
    delete proxyRes.headers['strict-transport-security'];   // prevents HSTS forcing real domain

    proxyRes.headers['access-control-allow-origin'] = '*';
    proxyRes.headers['access-control-allow-credentials'] = 'true';

    // Only rewrite bodies that came from real Discord
    if (target !== DISCORD) {
        return; // Spacebar responses untouched
    }

    // Collect body (uncompressed because we deleted accept-encoding)
    const bodyBuffers = [];
    proxyRes.on('data', chunk => bodyBuffers.push(chunk));
    proxyRes.on('end', () => {
        let bodyStr = Buffer.concat(bodyBuffers).toString('utf8');

        // === ULTRA-AGGRESSIVE REWRITE SO /APP AND EVERYTHING STAYS ON LOCALHOST ===
        // This now catches:
        //   • Full https://discord.com URLs
        //   • //discord.com protocol-relative
        //   • Bare "discord.com" inside JS configs, constants, domain checks, etc.
        //   (the bare replace uses negative lookbehind so it does NOT break cdn.discordapp.com)

        // 1. Full HTTP(S) URLs
        bodyStr = bodyStr.replace(
            /https?:\/\/(?:www\.)?discord(?:app)?\.com/g,
            LOCAL_URL
        );

        // 2. Protocol-relative
        bodyStr = bodyStr.replace(
            /\/\/(?:www\.)?discord(?:app)?\.com/g,
            `//localhost:${HTTPS_PORT}`
        );

        // 3. Bare domain inside JS (the part that was still letting /app redirect to real discord.com)
        bodyStr = bodyStr.replace(
            /(?<![\w\.-])discord(?:app)?\.com/gi,
            `localhost:${HTTPS_PORT}`
        );

        // 4. Gateway WebSocket (critical)
        bodyStr = bodyStr.replace(
            /wss?:\/\/gateway\.discord\.gg/g,
            `wss://localhost:${HTTPS_PORT}/gateway`
        );
        bodyStr = bodyStr.replace(
            /\/\/gateway\.discord\.gg/g,
            `//localhost:${HTTPS_PORT}/gateway`
        );

        const modifiedBody = Buffer.from(bodyStr, 'utf8');

        // Update length
        if (proxyRes.headers['content-length']) {
            proxyRes.headers['content-length'] = String(modifiedBody.length);
        }

        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        res.end(modifiedBody);
    });
});

// =========================
// HTTPS SERVER
// =========================
const server = https.createServer(ssl, (req, res) => {
    const target = route(req);
    req._target = target;

    // Force uncompressed responses from Discord so we can rewrite them
    if (target === DISCORD) {
        delete req.headers['accept-encoding'];
    }

    console.log(`[HTTP] ${req.method} ${req.url} → ${target}`);

    proxy.web(req, res, {
        target,
        changeOrigin: true,
        selfHandleResponse: target === DISCORD
    }, (err) => {
        if (err) {
            console.error('Proxy error:', err);
            if (!res.headersSent) {
                res.writeHead(502);
                res.end('Bad gateway');
            }
        }
    });
});

// =========================
// WEBSOCKET
// =========================
server.on('upgrade', (req, socket, head) => {
    const target = route(req);
    req._target = target;

    console.log(`[WS] ${req.url} → ${target}`);

    proxy.ws(req, socket, head, { target });
});

// =========================
// START
// =========================
server.listen(HTTPS_PORT, () => {
    console.log(`🚀 Proxy running: ${LOCAL_URL}`);
    console.log('   • /api, /gateway, /science, /experiments → Spacebar');
    console.log('   • /app, /login, /register, assets → real Discord BUT FULLY REWRITTEN');
    console.log('   • Browser URL bar + every internal link/redirect/JS navigation FORCED to stay on localhost');
    console.log('   • Open https://localhost:3002 (trust the cert first)');
});