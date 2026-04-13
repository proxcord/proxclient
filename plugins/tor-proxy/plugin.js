// Tor Proxy Plugin - Secure Tor management via torrc config
const { spawn, exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const net = require('net');

module.exports = {
    id: 'tor-proxy',
    name: 'Tor Proxy',
    version: '1.1.0',
    description: 'Secure Tor proxy and onion hosting via torrc',
    author: 'SpaceProx',

    init(api) {
        const { log, app } = api;
        
        // Paths
        const pluginDir = __dirname;
        const torrcPath = path.join(pluginDir, 'torrc');
        const hiddenServicesDir = path.join(pluginDir, 'hidden_services');
        const torDataDir = path.join(pluginDir, 'tor_data');
        const torLogPath = path.join(pluginDir, 'tor.log');
        
        // Load config from torrc or use defaults
        const config = loadTorrcConfig();
        let torProcess = null;
        let hiddenServices = new Map();

        // Ensure secure directories exist
        [hiddenServicesDir, torDataDir].forEach(dir => {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
            } else {
                fs.chmodSync(dir, 0o700);
            }
        });

        // ============ TORRC CONFIGURATION ============

        function loadTorrcConfig() {
            const defaults = {
                socksPort: 9050,
                controlPort: 9051,
                dataDirectory: torDataDir,
                logFile: torLogPath
            };

            if (!fs.existsSync(torrcPath)) {
                createDefaultTorrc();
                return defaults;
            }

            const content = fs.readFileSync(torrcPath, 'utf8');
            const lines = content.split('\n');
            
            lines.forEach(line => {
                line = line.trim();
                if (line.startsWith('SocksPort')) {
                    const match = line.match(/(\d+)/);
                    if (match) defaults.socksPort = parseInt(match[1]);
                }
                if (line.startsWith('ControlPort')) {
                    const match = line.match(/(\d+)/);
                    if (match) defaults.controlPort = parseInt(match[1]);
                }
            });

            return defaults;
        }

        function createDefaultTorrc() {
            const template = `# SpaceProx Tor Configuration
# Auto-generated secure defaults

# SOCKS5 proxy (localhost only)
SocksPort 127.0.0.1:9050
SocksPolicy accept 127.0.0.1
SocksPolicy reject *

# Control port with cookie auth
ControlPort 127.0.0.1:9051
CookieAuthentication 1
CookieAuthFile ${path.join(pluginDir, 'tor_auth_cookie')}

# Security hardening
DisableDebuggerAttachment 1
StrictNodes 1
Sandbox 1

# Data directory
DataDirectory ${torDataDir}

# Logging
Log notice file ${torLogPath}

# Hidden services are configured below or via API
`;
            fs.writeFileSync(torrcPath, template, { mode: 0o600 });
            log('Created default torrc at', torrcPath);
        }

        function updateTorrcWithHiddenService(name, port) {
            const serviceDir = path.join(hiddenServicesDir, name);
            if (!fs.existsSync(serviceDir)) {
                fs.mkdirSync(serviceDir, { recursive: true, mode: 0o700 });
            }

            const lines = [
                ``,
                `# Hidden Service: ${name}`,
                `HiddenServiceDir ${serviceDir}`,
                `HiddenServicePort 80 127.0.0.1:${port}`
            ];

            fs.appendFileSync(torrcPath, lines.join('\n'));
            log(`Added hidden service ${name} to torrc`);
        }

        // ============ TOR PROCESS MANAGEMENT ============

        function startTor() {
            return new Promise((resolve, reject) => {
                if (!fs.existsSync(torrcPath)) {
                    createDefaultTorrc();
                }

                // Check if Tor is already running on our ports
                checkTorRunning().then(running => {
                    if (running) {
                        log('Tor appears to be already running');
                        loadHiddenServices();
                        resolve(null);
                        return;
                    }

                    exec('which tor', (err) => {
                        if (err) {
                            log('ERROR: Tor binary not found. Install with: apt-get install tor');
                            reject(new Error('Tor not installed'));
                            return;
                        }

                        log('Starting Tor with torrc:', torrcPath);
                        const tor = spawn('tor', ['-f', torrcPath], { 
                            detached: false,
                            stdio: ['ignore', 'pipe', 'pipe']
                        });
                        
                        let bootstrapped = false;
                        let output = '';
                        
                        tor.stdout.on('data', (data) => {
                            const line = data.toString();
                            output += line;
                            
                            if (line.includes('Bootstrapped 100%')) {
                                bootstrapped = true;
                                torProcess = tor;
                                log('Tor is ready! SOCKS5 on port', config.socksPort);
                                loadHiddenServices();
                                resolve(tor);
                            }
                        });

                        tor.stderr.on('data', (data) => {
                            const line = data.toString().trim();
                            if (line.includes('WARN')) log('[Tor WARN]', line);
                            if (line.includes('ERR')) log('[Tor ERROR]', line);
                        });

                        tor.on('error', (err) => {
                            log('Tor process error:', err.message);
                            reject(err);
                        });

                        tor.on('exit', (code) => {
                            if (!bootstrapped) {
                                reject(new Error(`Tor exited with code ${code}`));
                            }
                        });

                        setTimeout(() => {
                            if (!bootstrapped) {
                                tor.kill();
                                reject(new Error('Tor bootstrap timeout'));
                            }
                        }, 60000);
                    });
                });
            });
        }

        function checkTorRunning() {
            return new Promise((resolve) => {
                const client = new net.Socket();
                client.setTimeout(1000);
                client.on('connect', () => {
                    client.destroy();
                    resolve(true);
                });
                client.on('error', () => resolve(false));
                client.on('timeout', () => {
                    client.destroy();
                    resolve(false);
                });
                client.connect(config.socksPort, '127.0.0.1');
            });
        }

        function stopTor() {
            if (torProcess) {
                torProcess.kill('SIGTERM');
                torProcess = null;
                log('Tor process stopped');
            }
        }

        // Send command to Tor control port using cookie auth
        function sendControlCommand(cmd) {
            return new Promise((resolve, reject) => {
                const cookiePath = path.join(pluginDir, 'tor_auth_cookie');
                
                let authData;
                if (fs.existsSync(cookiePath)) {
                    authData = fs.readFileSync(cookiePath).toString('hex');
                } else {
                    authData = '';
                }

                const client = new net.Socket();
                let response = '';
                let authenticated = false;

                client.setTimeout(5000);
                client.connect(config.controlPort, '127.0.0.1', () => {
                    if (authData) {
                        client.write(`AUTHENTICATE ${authData}\r\n`);
                    } else {
                        client.write('AUTHENTICATE\r\n');
                    }
                });

                client.on('data', (data) => {
                    response += data.toString();
                    
                    if (response.includes('250 OK') && !authenticated) {
                        authenticated = true;
                        client.write(`${cmd}\r\n`);
                    }
                    if (response.includes('250 OK') && authenticated) {
                        client.write(`QUIT\r\n`);
                    }
                    if (response.includes('250 closing connection')) {
                        client.destroy();
                        resolve(response);
                    }
                });

                client.on('error', reject);
                client.on('timeout', () => {
                    client.destroy();
                    reject(new Error('Control port timeout'));
                });
            });
        }

        // Load existing hidden services from disk
        function loadHiddenServices() {
            hiddenServices.clear();
            
            if (!fs.existsSync(hiddenServicesDir)) return;
            
            const entries = fs.readdirSync(hiddenServicesDir, { withFileTypes: true });
            for (const entry of entries) {
                if (entry.isDirectory()) {
                    const serviceDir = path.join(hiddenServicesDir, entry.name);
                    const hostnameFile = path.join(serviceDir, 'hostname');
                    
                    if (fs.existsSync(hostnameFile)) {
                        const onion = fs.readFileSync(hostnameFile, 'utf8').trim();
                        // Extract port from torrc
                        const port = getServicePort(entry.name);
                        hiddenServices.set(entry.name, {
                            name: entry.name,
                            onion,
                            port,
                            dir: serviceDir
                        });
                    }
                }
            }
            
            log(`Loaded ${hiddenServices.size} hidden service(s)`);
        }

        function getServicePort(name) {
            if (!fs.existsSync(torrcPath)) return null;
            const content = fs.readFileSync(torrcPath, 'utf8');
            const lines = content.split('\n');
            
            let inService = false;
            for (const line of lines) {
                if (line.includes(`HiddenServiceDir`) && line.includes(name)) {
                    inService = true;
                }
                if (inService && line.includes('HiddenServicePort')) {
                    const match = line.match(/127\.0\.0\.1:(\d+)/);
                    return match ? parseInt(match[1]) : null;
                }
            }
            return null;
        }

        // Create hidden service (adds to torrc and waits for Tor to generate)
        async function createHiddenService(localPort, serviceName) {
            const sanitizedName = serviceName.replace(/[^a-z0-9_-]/gi, '_');
            
            if (hiddenServices.has(sanitizedName)) {
                throw new Error(`Service '${sanitizedName}' already exists`);
            }

            // Update torrc
            updateTorrcWithHiddenService(sanitizedName, localPort);
            
            // Signal Tor to reload config
            await sendControlCommand('SIGNAL RELOAD');
            
            // Wait for hostname file
            const serviceDir = path.join(hiddenServicesDir, sanitizedName);
            return new Promise((resolve, reject) => {
                const checkInterval = setInterval(() => {
                    const hostnameFile = path.join(serviceDir, 'hostname');
                    if (fs.existsSync(hostnameFile)) {
                        clearInterval(checkInterval);
                        const onion = fs.readFileSync(hostnameFile, 'utf8').trim();
                        hiddenServices.set(sanitizedName, {
                            name: sanitizedName,
                            onion,
                            port: localPort,
                            dir: serviceDir
                        });
                        resolve(onion);
                    }
                }, 1000);

                setTimeout(() => {
                    clearInterval(checkInterval);
                    reject(new Error('Timeout waiting for hidden service creation'));
                }, 30000);
            });
        }

        function deleteHiddenService(name) {
            const service = hiddenServices.get(name);
            if (!service) {
                throw new Error('Hidden service not found');
            }

            // Remove from torrc
            removeServiceFromTorrc(name);
            
            // Remove directory
            fs.rmSync(service.dir, { recursive: true, force: true });
            hiddenServices.delete(name);
            
            // Reload Tor
            return sendControlCommand('SIGNAL RELOAD');
        }

        function removeServiceFromTorrc(name) {
            if (!fs.existsSync(torrcPath)) return;
            
            let content = fs.readFileSync(torrcPath, 'utf8');
            const lines = content.split('\n');
            const newLines = [];
            let skipUntil = -1;
            
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                if (line.includes(`# Hidden Service: ${name}`)) {
                    skipUntil = i + 3; // Skip this line + next 2
                }
                if (i <= skipUntil) continue;
                newLines.push(line);
            }
            
            fs.writeFileSync(torrcPath, newLines.join('\n'));
        }

        // ============ SECURITY FUNCTIONS ============

        function validateRequest(req, res, next) {
            // Only allow localhost access to Tor API
            const clientIp = req.ip || req.connection.remoteAddress;
            if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(clientIp)) {
                return res.status(403).json({ error: 'Access denied' });
            }
            next();
        }

        function sanitizeInput(str) {
            return str.replace(/[^a-z0-9_-]/gi, '_').substring(0, 64);
        }

        // ============ API ROUTES (localhost-only) ============

        const torRouter = require('express').Router();
        torRouter.use(validateRequest);

        // Get Tor status
        torRouter.get('/status', async (req, res) => {
            const running = await checkTorRunning();
            res.json({
                running,
                config: {
                    socksPort: config.socksPort,
                    controlPort: config.controlPort,
                    torrc: torrcPath,
                    dataDir: torDataDir
                },
                hiddenServices: Array.from(hiddenServices.values()).map(s => ({
                    name: s.name,
                    onion: s.onion,
                    port: s.port
                }))
            });
        });

        // List hidden services
        torRouter.get('/onions', (req, res) => {
            res.json({
                services: Array.from(hiddenServices.values()).map(s => ({
                    name: s.name,
                    onion: s.onion,
                    port: s.port,
                    url: `http://${s.onion}`
                }))
            });
        });

        // Create hidden service
        torRouter.post('/onions', async (req, res) => {
            const { port, name } = req.body;
            
            if (!port || !Number.isInteger(parseInt(port))) {
                return res.status(400).json({ error: 'Valid port number required' });
            }

            const localPort = parseInt(port);
            if (localPort < 1 || localPort > 65535) {
                return res.status(400).json({ error: 'Port out of range' });
            }

            const serviceName = name ? sanitizeInput(name) : `svc_${Date.now()}`;

            try {
                const onion = await createHiddenService(localPort, serviceName);
                res.json({
                    success: true,
                    name: serviceName,
                    onion,
                    url: `http://${onion}`,
                    port: localPort
                });
            } catch (err) {
                res.status(500).json({ error: err.message });
            }
        });

        // Get specific service
        torRouter.get('/onions/:name', (req, res) => {
            const name = sanitizeInput(req.params.name);
            const service = hiddenServices.get(name);
            if (!service) {
                return res.status(404).json({ error: 'Service not found' });
            }
            res.json(service);
        });

        // Delete hidden service
        torRouter.delete('/onions/:name', async (req, res) => {
            const name = sanitizeInput(req.params.name);
            
            try {
                await deleteHiddenService(name);
                res.json({ success: true });
            } catch (err) {
                res.status(500).json({ error: err.message });
            }
        });

        // Reload Tor configuration
        torRouter.post('/reload', async (req, res) => {
            try {
                await sendControlCommand('SIGNAL RELOAD');
                loadHiddenServices();
                res.json({ success: true, message: 'Tor configuration reloaded' });
            } catch (err) {
                res.status(500).json({ error: err.message });
            }
        });

        // Mount routes
        app.use('/_tor', torRouter);

        // ============ INITIALIZATION ============

        // Auto-start Tor if not running
        startTor().then(() => {
            log('Tor Proxy plugin loaded');
            log('API available at http://localhost:3000/_tor/*');
            log('Socks5 proxy on port', config.socksPort);
        }).catch(err => {
            log('Tor not started:', err.message);
            log('Install Tor: apt-get install tor');
        });

        // Cleanup on exit
        process.on('SIGTERM', stopTor);
        process.on('SIGINT', stopTor);
    }
};
