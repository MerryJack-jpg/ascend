/* Starts a small local server and headless Chrome, with no packages to install.
   Set CHROME=/path/to/chrome if it isn't found. */
import { spawn, execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdtemp, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export function findChrome() {
  const list = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return list.find(p => p && existsSync(p)) || null;
}
export async function serve() {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[/\\]+/, '') || 'index.html';
    try { if (path.startsWith('..')) throw 0; const body = await readFile(join(ROOT, path)); res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); res.end(body); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}
export async function launch({ url, width = 1280, height = 720, mobile = false, scale = 1, args = [] } = {}) {
  const chrome = findChrome(); if (!chrome) throw new Error('Chrome was not found. Set CHROME=/path/to/chrome');
  const dir = await mkdtemp(join(tmpdir(), 'ascend-'));
  const flags = ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
    '--disable-background-networking', ...(process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : []), ...args, 'about:blank'];
  const child = spawn(chrome, flags, { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws0 = await new Promise((ok, bad) => { let t = ''; child.stderr.on('data', d => { t += d; const m = t.match(/DevTools listening on (ws:\S+)/); if (m) ok(m[1]); }); child.on('exit', () => bad(new Error('Chrome closed: ' + t.slice(-300)))); });
  const port = new URL(ws0).port;
  let page; for (let i = 0; i < 40 && !page; i++) { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); if (!page) await sleep(100); }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(), errors = [], requests = [];
  ws.onmessage = m => { const d = JSON.parse(m.data);
    if (d.id) { const w = wait.get(d.id); wait.delete(d.id); d.error ? w[1](new Error(d.error.message)) : w[0](d.result); }
    else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(a => a.value || a.description).join(' '));
    else if (d.method === 'Network.requestWillBeSent') requests.push(d.params.request.url); };
  const send = (method, params = {}) => new Promise((ok, bad) => { wait.set(++id, [ok, bad]); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await send('Runtime.enable'); await send('Network.enable'); await send('Page.enable');
  const size = (w, h, m = false, s = 1) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: s, mobile: m, screenWidth: w, screenHeight: h }).then(() => send('Emulation.setTouchEmulationEnabled', { enabled: m }));
  await size(width, height, mobile, scale);
  const until = async (e, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await ev(e).catch(() => false)) return true; await sleep(60); } throw new Error('Timed out waiting for: ' + e); };
  const open = async u => { await send('Page.navigate', { url: u }); await until("document.readyState === 'complete' && !!(window.ASCEND && ASCEND.game) && !document.getElementById('lock').hidden"); };
  const pin = async p => { await ev(`(()=>{const i=document.getElementById('lockPin');i.value='${p}';document.getElementById('lockForm').requestSubmit()})()`); await sleep(250); };
  if (url) await open(url);
  return { send, ev, until, open, pin, size, errors, requests,
    enter: async (p = '4821') => { await pin(p); if (await ev("!document.getElementById('lock').hidden")) await pin(p); await until("!document.getElementById('start').hidden"); },
    shot: async f => { const r = await send('Page.captureScreenshot', { format: f.endsWith('.jpg') ? 'jpeg' : 'png' }); await writeFile(f, Buffer.from(r.data, 'base64')); },
    close: async () => { try { ws.close(); } catch {} child.kill(); await sleep(150); } };
}
