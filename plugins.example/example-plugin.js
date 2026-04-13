// Example plugin demonstrating the injection API
module.exports = {
    id: 'example',
    name: 'Example Plugin',
    version: '2.0.0',
    description: 'Demonstrates HTML/CSS/JS injection capabilities',
    author: 'SpaceProx',

    init(api) {
        const { 
            app, 
            injectHTML, injectCSS, injectJS, 
            injectScript, injectStylesheet,
            addCSSAsset, addJSAsset, addAsset,
            addComponent, modifyElement, hideElement,
            onEvent, waitForElement,
            log, storage 
        } = api;

        // === 1. CUSTOM ENDPOINTS ===
        
        app.get('/health', (req, res) => {
            res.json({ 
                status: 'ok', 
                plugin: 'example',
                storage: storage.get('counter') || 0
            });
        });

        // === 2. CSS INJECTION ===

        // Method 1: Direct CSS injection
        injectCSS(`
            /* Custom scrollbar */
            ::-webkit-scrollbar {
                width: 12px;
            }
            ::-webkit-scrollbar-track {
                background: #1a1a1a;
            }
            ::-webkit-scrollbar-thumb {
                background: #5865f2;
                border-radius: 6px;
            }
            
            /* Plugin Settings Integration */
            .plugin-settings-item {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 10px 16px;
                margin: 2px 8px;
                border-radius: 4px;
                cursor: pointer;
                color: #b9bbbe;
                font-size: 16px;
                font-weight: 500;
                transition: all 0.15s ease;
            }
            
            .plugin-settings-item:hover {
                background: #40444b;
                color: #dcddde;
            }
            
            .plugin-settings-item.active {
                background: #40444b;
                color: #fff;
            }
            
            .plugin-settings-item svg {
                width: 20px;
                height: 20px;
                flex-shrink: 0;
            }
            
            .plugin-settings-content {
                padding: 40px;
                max-width: 660px;
            }
            
            .plugin-settings-header {
                font-size: 24px;
                font-weight: 700;
                color: #fff;
                margin-bottom: 24px;
                display: flex;
                align-items: center;
                gap: 12px;
            }
            
            .plugin-card {
                background: #2f3136;
                border: 1px solid #202225;
                border-radius: 8px;
                padding: 20px;
                margin-bottom: 16px;
            }
            
            .plugin-card-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin-bottom: 12px;
            }
            
            .plugin-card-title {
                font-size: 18px;
                font-weight: 600;
                color: #fff;
            }
            
            .plugin-card-version {
                font-size: 12px;
                color: #72767d;
                background: #202225;
                padding: 4px 8px;
                border-radius: 4px;
            }
            
            .plugin-card-desc {
                color: #b9bbbe;
                font-size: 14px;
                line-height: 1.5;
            }
            
            .plugin-card-author {
                color: #72767d;
                font-size: 12px;
                margin-top: 8px;
            }
            
            .plugin-divider {
                height: 1px;
                background: #202225;
                margin: 24px 0;
            }
            
            .plugin-settings-section {
                margin-bottom: 32px;
            }
            
            .plugin-settings-section-title {
                font-size: 14px;
                font-weight: 700;
                color: #fff;
                text-transform: uppercase;
                margin-bottom: 16px;
            }
            
            .plugin-info-row {
                display: flex;
                justify-content: space-between;
                padding: 12px 0;
                border-bottom: 1px solid #202225;
                font-size: 14px;
            }
            
            .plugin-info-label {
                color: #b9bbbe;
            }
            
            .plugin-info-value {
                color: #fff;
                font-family: monospace;
            }
        `);

        // Method 2: CSS file as asset
        addCSSAsset('styles.css', `
            .custom-notification {
                position: fixed;
                bottom: 20px;
                right: 20px;
                background: #36393f;
                border: 1px solid #5865f2;
                border-radius: 8px;
                padding: 16px;
                color: white;
                font-family: 'gg sans', sans-serif;
                z-index: 999999;
                max-width: 300px;
                animation: slideIn 0.3s ease-out;
            }
            
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `);

        // === 3. JAVASCRIPT INJECTION ===

        // Method 2: JS file as asset
        addJSAsset('script.js', `
            // Plugin utilities
            window.Plugins = window.Plugins || {};
            window.Plugins.showNotification = function(message, type = 'info') {
                const notif = document.createElement('div');
                notif.className = 'custom-notification';
                notif.innerHTML = '<strong>' + type.toUpperCase() + '</strong><br>' + message;
                document.body.appendChild(notif);
                
                setTimeout(() => {
                    notif.style.animation = 'slideIn 0.3s ease-out reverse';
                    setTimeout(() => notif.remove(), 300);
                }, 3000);
            };
            
            // Auto-show welcome notification
            document.addEventListener('DOMContentLoaded', () => {
                setTimeout(() => {
                    if (window.Plugins.showNotification) {
                        window.Plugins.showNotification(
                            'Example Plugin loaded successfully!',
                            'success'
                        );
                    }
                }, 2000);
            });
        `);

        // === 4. HTML COMPONENT INJECTION ===

        // Add floating action button
        injectHTML('bodyEnd', `
            <div id="plugin-fab" style="
                position: fixed;
                bottom: 30px;
                left: 30px;
                width: 56px;
                height: 56px;
                border-radius: 50%;
                background: #5865f2;
                color: white;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                z-index: 999998;
                font-size: 24px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.3);
                transition: transform 0.2s;
            " onmouseover="this.style.transform='scale(1.1)'" 
               onmouseout="this.style.transform='scale(1)'"
               onclick="window.Plugins.showNotification('FAB Clicked,hello world!', 'info')">
                ⚡
            </div>
        `);

        // === 5. DOM MODIFICATIONS ===

        // Hide specific elements (example: Discord's upsell banners)
        // hideElement('[class*="upsell"], [class*="premium"], [class*="nitro"]');

        // Modify element styles
        modifyElement('[class*="titleBar"]', {
            'background': '#1a1a1a',
            'border-bottom': '1px solid #5865f2'
        });

        // === 6. EVENT HANDLING ===

        // Wait for element and attach event listener
        waitForElement('[class*="toolbar"]', (toolbar) => {
            log('Toolbar found, attaching custom button');
            
            const btn = document.createElement('button');
            btn.textContent = '🎨';
            btn.title = 'Toggle Custom Theme';
            btn.style.cssText = 'margin-right: 8px; background: transparent; border: none; cursor: pointer; font-size: 18px;';
            btn.onclick = () => {
                document.body.classList.toggle('custom-theme');
                window.Plugins.showNotification('Custom theme toggled!', 'info');
            };
            
            toolbar.insertBefore(btn, toolbar.firstChild);
        });

        // === 7. STORAGE EXAMPLE ===

        // Increment counter on each page load
        const counter = (storage.get('pageLoads') || 0) + 1;
        storage.set('pageLoads', counter);
        log(`This is page load #${counter}`);

        log('Example plugin initialized with full injection capabilities');
    }
};
