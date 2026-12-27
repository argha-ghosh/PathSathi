// scripts/gen-assets.js
// Renders assets/logo.svg into the PNG assets Expo needs (icon, adaptive icon,
// splash, favicon, in-app logo) using headless Chrome.
// Run from app/: node scripts/gen-assets.js   (set CHROME_PATH if Chrome is elsewhere)

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const appDir = path.join(__dirname, '..');
const assets = path.join(appDir, 'assets');
const svg = fs.readFileSync(path.join(assets, 'logo.svg'), 'utf8');
const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pathsathi-assets-'));
fs.mkdirSync(tmp, { recursive: true });

function svgWith({ square = false, markOnly = false, scale = 1 }) {
  let body = inner;
  if (square) body = body.replace('rx="230"', 'rx="0"');
  if (markOnly) body = body.replace(/<rect id="tile"[^>]*\/>/, '');
  const off = (1024 - 1024 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="100%" height="100%">
    <g transform="translate(${off} ${off}) scale(${scale})">${body}</g></svg>`;
}

function render(name, w, h, html) {
  const file = path.join(tmp, name + '.html');
  fs.writeFileSync(file, `<!DOCTYPE html><html><head><style>
    html,body{margin:0;padding:0;width:${w}px;height:${h}px;overflow:hidden;background:transparent}
    </style></head><body>${html}</body></html>`);
  const out = path.join(assets, name);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--default-background-color=00000000',
    `--window-size=${w},${h}`, `--screenshot=${out}`, 'file:///' + file.replace(/\\/g, '/')],
    { stdio: 'ignore' });
  console.log('wrote', name, w + 'x' + h);
}

const box = (s, svgStr) => `<div style="width:${s}px;height:${s}px">${svgStr}</div>`;

// App icon (iOS masks corners itself, so full-bleed square)
render('icon.png', 1024, 1024, box(1024, svgWith({ square: true })));
// Android adaptive foreground: mark only, inside the 66% safe zone
render('adaptive-icon.png', 1024, 1024, box(1024, svgWith({ markOnly: true, scale: 0.72 })));
// In-app logo
render('logo.png', 512, 512, box(512, svgWith({})));
// Favicon
render('favicon.png', 48, 48, box(48, svgWith({})));
// Splash: logo tile + wordmark on white
render('splash.png', 1024, 1024, `
  <div style="width:1024px;height:1024px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Segoe UI',Roboto,Arial,sans-serif">
    ${box(360, svgWith({}))}
    <div style="margin-top:40px;font-size:96px;font-weight:800;letter-spacing:-2px;color:#0F172A">Path<span style="color:#0D9488">Sathi</span></div>
    <div style="margin-top:6px;font-size:36px;color:#64748B">Find your tutor, find your path</div>
  </div>`);
