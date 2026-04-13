# Plugin System

Drop `.js` files in this directory to auto-load on server start.

## Plugin Structure

```javascript
module.exports = {
    id: 'my-plugin',           // Unique identifier
    name: 'My Plugin',
    version: '1.0.0',
    description: 'What it does',
    author: 'Your Name',

    init(api) {
        // Use api.injectCSS(), api.injectJS(), etc.
    }
};
```

## Injection API

Inject HTML, CSS, and JavaScript into Discord's interface:

### CSS Injection

```javascript
// Direct CSS injection
api.injectCSS(`
    ::-webkit-scrollbar { width: 12px; }
    .custom-class { color: red; }
`);

// As file asset (served at /_plugins/assets/my-plugin/styles.css)
api.addCSSAsset('styles.css', `
    body { background: black; }
`);

// Inject external stylesheet
api.injectStylesheet('https://example.com/style.css');
```

### JavaScript Injection

```javascript
// Direct JS injection
api.injectJS(`
    console.log('Hello from plugin!');
    document.title = 'Modified Discord';
`);

// As file asset
api.addJSAsset('script.js', `
    // Your JavaScript code here
    alert('Plugin loaded!');
`);

// External script
api.injectScript('https://example.com/script.js', true, 'head');
```

### HTML Injection

```javascript
// Inject at positions: 'head', 'bodyStart', 'bodyEnd'
api.injectHTML('bodyEnd', `
    <div id="my-widget">Hello!</div>
`);

// Add component before/after selectors
api.addComponent('before:nav', '<div>Above nav</div>');
api.addComponent('after:header', '<div>Below header</div>');
```

### DOM Manipulation

```javascript
// Hide elements
api.hideElement('.class-to-hide');

// Modify styles
api.modifyElement('.target', {
    'background': 'black',
    'color': 'white'
});

// Wait for element then execute
api.waitForElement('.toolbar', (element) => {
    element.style.border = '2px solid red';
});

// Add event listeners
api.onEvent('.button', 'click', () => {
    console.log('Button clicked!');
});
```

## Other APIs

### Custom Routes

```javascript
// Express routes
api.app.get('/my-endpoint', (req, res) => {
    res.json({ hello: 'world' });
});

// Proxy routing
api.addRoute(
    (url) => url.startsWith('/api/custom'),
    'http://localhost:8080'
);
```

### Assets

```javascript
// Add any file as asset (access at /_plugins/assets/my-plugin/filename)
api.addAsset('image.png', imageBuffer, 'image/png');
api.addAsset('data.json', JSON.stringify(data), 'application/json');
```

### Storage

```javascript
// Per-plugin persistent storage (in-memory, resets on restart)
api.storage.set('key', 'value');
const value = api.storage.get('key');
```

### Logging

```javascript
api.log('Info message');      // [My Plugin] Info message
api.error('Error message');   // [My Plugin] Error message
```

## Plugin Info Endpoint

Visit `https://localhost:3002/_plugins/info` to see loaded plugins and injection stats.

## Examples

See `example-plugin.js` for a comprehensive demonstration of all features.
