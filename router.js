const config = require('./config');

class Router {
    constructor(instanceManager = null) {
        this.routes = [];
        this.instanceManager = instanceManager;
        this.registerDefaultRoutes();
    }

    registerDefaultRoutes() {
        // Backend routes → Spacebar (via InstanceManager if available)
        this.addRoute(
            (url) => url.startsWith('/api') ||
                     url.startsWith('/gateway') ||
                     url.includes('gateway') ||
                     url.startsWith('/science') ||
                     url.startsWith('/experiments'),
            (req) => this.getSpacebarUrl(req)
        );

        // Default → Discord
        this.addRoute(() => true, config.DISCORD);
    }

    addRoute(matcher, target) {
        this.routes.push({ matcher, target });
        return this;
    }

    setInstanceManager(instanceManager) {
        this.instanceManager = instanceManager;
    }

    getSpacebarUrl(req) {
        if (this.instanceManager) {
            const instance = this.instanceManager.select(req);
            return instance?.url || config.SPACEBAR;
        }
        return config.SPACEBAR;
    }

    route(req) {
        const url = req.url || '';
        for (const route of this.routes) {
            if (route.matcher(url, req)) {
                const target = typeof route.target === 'function' 
                    ? route.target(req) 
                    : route.target;
                return target;
            }
        }
        return config.DISCORD;
    }
}

module.exports = Router;
