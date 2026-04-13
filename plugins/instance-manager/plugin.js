// Instance Manager Plugin - Complete instance management UI + API
const fs = require('fs');

module.exports = {
    id: 'instance-manager',
    name: 'Instance Manager',
    version: '2.0.0',
    description: 'Instance selection and management with embedded API',
    author: 'SpaceProx',

    init(api) {
        const { injectCSS, addJSAsset, log, app } = api;
        const instanceManager = api.instanceManager || api.router?.instanceManager;

        // API Routes - only register if we have access to instance manager
        if (instanceManager) {
            // List all instances
            app.get('/_instances', (req, res) => {
                res.json({
                    instances: instanceManager.list(),
                    health: instanceManager.getHealth(),
                    routing: instanceManager.routingConfig
                });
            });

            // Get current selected instance
            app.get('/_instances/current', (req, res) => {
                const instance = instanceManager.select(req);
                res.json({
                    instance,
                    available: instanceManager.listEnabled(),
                    selection: instanceManager.getForcedSelection?.(req) || null
                });
            });

            // Get specific instance
            app.get('/_instances/:id', (req, res) => {
                const instance = instanceManager.get(req.params.id, req);
                if (!instance) {
                    return res.status(404).json({ error: 'Instance not found' });
                }
                res.json({ instance });
            });

            // Select instance (sets cookie)
            app.post('/_instances/:id/select', (req, res) => {
                const id = req.params.id;
                let instance = instanceManager.instances?.get(id) || instanceManager.get(id, req);

                if (!instance) {
                    return res.status(404).json({ error: 'Instance not found' });
                }
                if (!instance.enabled) {
                    return res.status(400).json({ error: 'Instance is disabled' });
                }

                const cookieName = instanceManager.selectionConfig?.cookie || 'spacebar_instance';
                res.cookie(cookieName, id, {
                    maxAge: 7 * 24 * 60 * 60 * 1000,
                    httpOnly: false,
                    sameSite: 'lax'
                });

                res.json({ success: true, selected: id, instance });
            });

            // Set custom instance
            app.post('/_instances/custom', (req, res) => {
                const { url, name } = req.body;
                if (!url) {
                    return res.status(400).json({ error: 'URL is required' });
                }

                try {
                    new URL(url);
                } catch {
                    return res.status(400).json({ error: 'Invalid URL format' });
                }

                const customInstance = {
                    id: 'custom',
                    name: name || 'Custom Instance',
                    url: url,
                    enabled: true,
                    region: 'custom',
                    features: ['api', 'gateway', 'cdn']
                };

                res.cookie('spacebar_custom_instance', JSON.stringify(customInstance), {
                    maxAge: 30 * 24 * 60 * 60 * 1000,
                    httpOnly: false,
                    sameSite: 'lax'
                });

                const cookieName = instanceManager.selectionConfig?.cookie || 'spacebar_instance';
                res.cookie(cookieName, 'custom', {
                    maxAge: 7 * 24 * 60 * 60 * 1000,
                    httpOnly: false,
                    sameSite: 'lax'
                });

                res.json({ success: true, instance: customInstance });
            });

            // Clear custom instance
            app.post('/_instances/custom/clear', (req, res) => {
                res.clearCookie('spacebar_custom_instance');
                const cookieName = instanceManager.selectionConfig?.cookie || 'spacebar_instance';
                res.clearCookie(cookieName);
                res.json({ success: true });
            });

            log('Instance Manager API routes registered');
        }

        injectCSS(`
            #instance-manager {
                position: fixed;
                bottom: 20px;
                right: 20px;
                width: 300px;
                background: #36393f;
                border: 1px solid #202225;
                border-radius: 12px;
                box-shadow: 0 8px 32px rgba(0,0,0,0.4);
                z-index: 999999;
                font-family: 'gg sans', 'Helvetica Neue', Helvetica, Arial, sans-serif;
                overflow: hidden;
            }
            
            #instance-manager.collapsed {
                width: auto;
                min-width: 200px;
            }
            
            .im-header {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 12px 16px;
                cursor: pointer;
                background: linear-gradient(135deg, #5865f2, #4752c4);
                color: white;
                transition: background 0.2s;
            }
            
            .im-header:hover {
                background: linear-gradient(135deg, #4752c4, #3b45a8);
            }
            
            .im-icon {
                font-size: 18px;
                width: 28px;
                height: 28px;
                display: flex;
                align-items: center;
                justify-content: center;
                background: rgba(255,255,255,0.2);
                border-radius: 6px;
            }
            
            .im-info {
                flex: 1;
            }
            
            .im-label {
                font-size: 10px;
                opacity: 0.8;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            
            .im-name {
                font-size: 13px;
                font-weight: 600;
            }
            
            .im-chevron {
                font-size: 12px;
                transition: transform 0.2s;
            }
            
            #instance-manager:not(.collapsed) .im-chevron {
                transform: rotate(180deg);
            }
            
            .im-body {
                max-height: 400px;
                overflow-y: auto;
            }
            
            #instance-manager.collapsed .im-body {
                display: none;
            }
            
            .im-section {
                padding: 10px 16px 6px;
                font-size: 11px;
                font-weight: 700;
                text-transform: uppercase;
                color: #72767d;
                letter-spacing: 0.5px;
            }
            
            .im-select-row {
                display: flex;
                gap: 8px;
                padding: 8px 16px;
                align-items: center;
            }
            
            .im-select {
                flex: 1;
                background: #202225;
                border: 1px solid #040405;
                border-radius: 4px;
                padding: 8px 10px;
                color: #dcddde;
                font-size: 13px;
                outline: none;
                cursor: pointer;
            }
            
            .im-select:focus {
                border-color: #5865f2;
            }
            
            .im-btn {
                background: #5865f2;
                border: none;
                border-radius: 4px;
                color: white;
                padding: 8px 14px;
                font-size: 13px;
                font-weight: 500;
                cursor: pointer;
                transition: background 0.15s;
            }
            
            .im-btn:hover {
                background: #4752c4;
            }
            
            .im-btn.secondary {
                background: #4f545c;
            }
            
            .im-btn.secondary:hover {
                background: #686d73;
            }
            
            .im-btn.danger {
                background: #ed4245;
            }
            
            .im-btn.danger:hover {
                background: #c03537;
            }
            
            .im-input-row {
                display: flex;
                gap: 8px;
                padding: 8px 16px 12px;
            }
            
            .im-input {
                flex: 1;
                background: #202225;
                border: 1px solid #040405;
                border-radius: 4px;
                padding: 8px 10px;
                color: #dcddde;
                font-size: 13px;
                outline: none;
            }
            
            .im-input:focus {
                border-color: #5865f2;
            }
            
            .im-divider {
                height: 1px;
                background: #202225;
                margin: 8px 0;
            }
            
            .im-status {
                display: flex;
                align-items: center;
                gap: 6px;
                padding: 8px 16px;
                font-size: 12px;
                color: #72767d;
            }
            
            .im-status-dot {
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: #ed4245;
            }
            
            .im-status-dot.online {
                background: #3ba55d;
            }
            
            .im-custom-actions {
                display: flex;
                gap: 8px;
                padding: 0 16px 12px;
            }
        `);

        addJSAsset('instance-manager.js', `
            window.InstanceManagerUI = {
                async init() {
                    if (!window.location.pathname.includes('/login')) return;
                    
                    // Check if logged in
                    try {
                        const hasToken = document.cookie.includes('token=') || 
                                         (window.localStorage && window.localStorage.getItem('token'));
                        if (hasToken) {
                            console.log('[InstanceManager] User logged in, hiding');
                            return;
                        }
                    } catch (e) {}
                    
                    let current = { id: 'default', name: 'Default' };
                    let instances = [];
                    let health = {};
                    
                    try {
                        const res = await fetch('/_instances/current');
                        const data = await res.json();
                        current = data.instance || current;
                        instances = data.available || [];
                    } catch (err) {
                        console.log('[InstanceManager] Failed to load instances');
                    }
                    
                    // Build options
                    const options = instances.map(function(i) {
                        const selected = i.id === current.id ? ' selected' : '';
                        return '<option value="' + i.id + '"' + selected + '>' + i.name + '</option>';
                    }).join('');
                    
                    // Create UI
                    const div = document.createElement('div');
                    div.id = 'instance-manager';
                    div.className = 'collapsed';
                    div.innerHTML = 
                        '<div class="im-header">' +
                            '<div class="im-icon">🌐</div>' +
                            '<div class="im-info">' +
                                '<div class="im-label">Instance</div>' +
                                '<div class="im-name">' + (current.name || current.id) + '</div>' +
                            '</div>' +
                            '<div class="im-chevron">▼</div>' +
                        '</div>' +
                        '<div class="im-body">' +
                            '<div class="im-section">Select Instance</div>' +
                            '<div class="im-select-row">' +
                                '<select class="im-select" id="im-select">' + options + '</select>' +
                                '<button class="im-btn" id="im-apply">Apply</button>' +
                            '</div>' +
                            '<div class="im-divider"></div>' +
                            '<div class="im-section">Custom Instance</div>' +
                            '<div class="im-input-row">' +
                                '<input type="text" class="im-input" id="im-custom-url" placeholder="https://instance.com:3001">' +
                                '<button class="im-btn" id="im-set">Set</button>' +
                            '</div>' +
                            '<div class="im-custom-actions" id="im-custom-actions" style="display:none;">' +
                                '<button class="im-btn secondary" id="im-clear">Clear Custom</button>' +
                            '</div>' +
                        '</div>';
                    
                    document.body.appendChild(div);
                    
                    // Event handlers
                    const header = div.querySelector('.im-header');
                    header.addEventListener('click', function() {
                        div.classList.toggle('collapsed');
                    });
                    
                    const select = div.querySelector('#im-select');
                    const applyBtn = div.querySelector('#im-apply');
                    applyBtn.addEventListener('click', async function() {
                        const id = select.value;
                        try {
                            await fetch('/_instances/' + id + '/select', { method: 'POST' });
                            window.location.reload();
                        } catch (err) {
                            alert('Failed to switch instance');
                        }
                    });
                    
                    const customInput = div.querySelector('#im-custom-url');
                    const setBtn = div.querySelector('#im-set');
                    const customActions = div.querySelector('#im-custom-actions');
                    const clearBtn = div.querySelector('#im-clear');
                    
                    if (current.id === 'custom') {
                        customActions.style.display = 'flex';
                        customInput.value = current.url || '';
                    }
                    
                    setBtn.addEventListener('click', async function() {
                        const url = customInput.value.trim();
                        if (!url) return;
                        try {
                            await fetch('/_instances/custom', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ url: url, name: 'Custom' })
                            });
                            window.location.reload();
                        } catch (err) {
                            alert('Failed to set custom instance');
                        }
                    });
                    
                    clearBtn.addEventListener('click', async function() {
                        try {
                            await fetch('/_instances/custom/clear', { method: 'POST' });
                            window.location.reload();
                        } catch (err) {
                            alert('Failed to clear');
                        }
                    });
                    
                    console.log('[InstanceManager] UI loaded');
                }
            };
            
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', window.InstanceManagerUI.init);
            } else {
                window.InstanceManagerUI.init();
            }
        `);

        log('Instance Manager plugin loaded');
    }
};
