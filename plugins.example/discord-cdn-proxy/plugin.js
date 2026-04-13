// Discord CDN Proxy Plugin - Merges default Discord assets with upstream CDN
const http = require('http');
const https = require('https');
const { URL } = require('url');
const config = require('../../config');

module.exports = {
    id: 'discord-cdn-proxy',
    name: 'Discord CDN Proxy',
    version: '1.0.0',
    description: 'Proxies CDN requests with fallback to Discord for missing assets',
    author: 'SpaceProx',

    init(api) {
        const { log, addRewriter, app } = api;
        const SPACEBAR_CDN = this.getSpacebarCdnUrl(api);
        const DISCORD_CDN = 'https://cdn.discordapp.com';

        log('CDN Proxy initializing...');

        // Register Express route handlers for CDN requests (these take precedence over proxy)
        app.get('/cdn/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/attachments/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/icons/:guildId/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/splashes/:guildId/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/banners/:guildId/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/app-icons/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/stickers/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/emojis/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/avatars/:userId/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/guild-profiles/:guildId/users/:userId/avatars/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/role-icons/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/channel-icons/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/gifs/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/activity-assets/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/clan-badges/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/clan-banners/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/changelogs/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN, DISCORD_CDN, api));
        app.get('/media/*', (req, res) => this.handleCdnRequest(req, res, SPACEBAR_CDN.replace(':3003', ':3004') || SPACEBAR_CDN, 'https://media.discordapp.net', api));

        // Add URL rewriter for CDN URLs in responses
        addRewriter(/https:\/\/cdn\.discordapp\.com/g, `${config.LOCAL_URL}/cdn`);
        addRewriter(/https:\/\/media\.discordapp\.net/g, `${config.LOCAL_URL}/media`);

        // Also rewrite protocol-relative URLs
        addRewriter(/\/\/cdn\.discordapp\.com/g, `//${config.LOCAL_HOST}/cdn`);
        addRewriter(/\/\/media\.discordapp\.net/g, `//${config.LOCAL_HOST}/media`);

        log('CDN Proxy routes registered');
    },

    getSpacebarCdnUrl(api) {
        // Try to get from instance manager or fall back to default
        const instanceManager = api.instanceManager;
        if (instanceManager) {
            const instance = instanceManager.getDefault?.() || instanceManager.listEnabled?.()[0];
            if (instance?.url) {
                // Spacebar CDN is usually at the same host or /cdn
                return instance.url.replace(/:\d+$/, ':3003') || instance.url;
            }
        }
        // Default fallback - try to construct from spacebar URL
        const spacebarUrl = config.SPACEBAR || 'http://81.169.237.72:3001';
        return spacebarUrl.replace(/:\d+$/, ':3003');
    },

    isCdnRequest(url) {
        const cdnPatterns = [
            '/cdn/',
            '/attachments/',
            '/icons/',
            '/splashes/',
            '/banners/',
            '/app-icons/',
            '/stickers/',
            '/emojis/',
            '/avatars/',
            '/guild-profiles/',
            '/role-icons/',
            '/channel-icons/',
            '/gifs/',
            '/activity-assets/',
            '/clan-badges/',
            '/clan-banners/',
            '/changelogs/',
            '/media/'
        ];
        return cdnPatterns.some(pattern => url.startsWith(pattern));
    },

    async handleCdnRequest(req, res, spacebarCdn, discordCdn, api) {
        const { log } = api;
        const assetPath = req.url;

        log(`[CDN] ${req.method} ${assetPath}`);

        // Try Spacebar CDN first
        try {
            const spacebarUrl = `${spacebarCdn}${assetPath}`;
            log(`[CDN] Trying Spacebar: ${spacebarUrl}`);

            const spacebarResponse = await this.proxyRequest(spacebarUrl, req);

            if (spacebarResponse.statusCode === 200) {
                log(`[CDN] ✓ Served from Spacebar: ${assetPath}`);
                this.sendResponse(res, spacebarResponse);
                return;
            }
        } catch (err) {
            log(`[CDN] Spacebar failed: ${err.message}`);
        }

        // Fallback to Discord CDN
        try {
            const discordUrl = `${discordCdn}${assetPath}`;
            log(`[CDN] Falling back to Discord: ${discordUrl}`);

            const discordResponse = await this.proxyRequest(discordUrl, req);

            if (discordResponse.statusCode === 200) {
                log(`[CDN] ✓ Served from Discord: ${assetPath}`);
                this.sendResponse(res, discordResponse);
                return;
            }

            // If Discord also 404s, send the Discord response (which will be a 404)
            this.sendResponse(res, discordResponse);
        } catch (err) {
            log(`[CDN] Discord fallback failed: ${err.message}`);
            res.status(502).json({ error: 'CDN unavailable', path: assetPath });
        }
    },

    proxyRequest(url, originalReq) {
        return new Promise((resolve, reject) => {
            const parsedUrl = new URL(url);
            const isHttps = parsedUrl.protocol === 'https:';
            const client = isHttps ? https : http;

            const options = {
                hostname: parsedUrl.hostname,
                port: parsedUrl.port || (isHttps ? 443 : 80),
                path: parsedUrl.pathname + parsedUrl.search,
                method: originalReq.method,
                headers: {
                    ...originalReq.headers,
                    host: parsedUrl.hostname
                },
                timeout: 10000
            };

            // Remove hop-by-hop headers
            delete options.headers.connection;
            delete options.headers['proxy-connection'];
            delete options.headers['keep-alive'];
            delete options.headers['transfer-encoding'];
            delete options.headers.upgrade;

            const proxyReq = client.request(options, (proxyRes) => {
                const chunks = [];
                proxyRes.on('data', chunk => chunks.push(chunk));
                proxyRes.on('end', () => {
                    resolve({
                        statusCode: proxyRes.statusCode,
                        headers: proxyRes.headers,
                        body: Buffer.concat(chunks)
                    });
                });
            });

            proxyReq.on('error', reject);
            proxyReq.on('timeout', () => {
                proxyReq.destroy();
                reject(new Error('Request timeout'));
            });

            proxyReq.end();
        });
    },

    sendResponse(res, response) {
        // Clean up headers
        const headers = { ...response.headers };
        delete headers.connection;
        delete headers['content-encoding']; // We're not re-encoding

        // Set content length from actual body
        headers['content-length'] = response.body.length;

        res.status(response.statusCode).set(headers).send(response.body);
    }
};
