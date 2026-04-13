// Configuration - loads from .env file
require('dotenv').config({ path: require('path').join(__dirname, '.env') });

module.exports = {
    DISCORD: process.env.DISCORD_URL || 'https://discord.com',
    SPACEBAR: process.env.DEFAULT_INSTANCE_URL || 'http://localhost:3001',
    HTTPS_PORT: parseInt(process.env.HTTPS_PORT) || 3002,
    get LOCAL_URL() {
        return `https://localhost:${this.HTTPS_PORT}`;
    },
    // Use this for protocol-relative rewrites
    get LOCAL_HOST() {
        return `localhost:${this.HTTPS_PORT}`;
    },
    SSL: {
        keyPath: './key.pem',
        certPath: './cert.pem'
    }
};
