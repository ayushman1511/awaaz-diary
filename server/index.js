// Production server for Docker: serves the built app (dist/) and the same
// /api/* functions that run on Vercel, on one port. No key needed to start;
// without SARVAM_API_KEY the app uses the browser's speech and the offline parser.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const API = new Set(['health', 'stt', 'tts', 'extract']);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2', '.txt': 'text/plain',
};

async function api(name, req, res) {
  const mod = await import(`../api/${name}.js`);
  const fn = mod[req.method];
  if (!fn) return res.writeHead(405).end();
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const request = new Request(`http://localhost${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
  });
  const response = await fn(request);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function file(urlPath, res) {
  const rel = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  let path = join(DIST, rel);
  if (!path.startsWith(DIST) || !(await stat(path).catch(() => null))?.isFile()) path = join(DIST, 'index.html'); // SPA fallback
  const body = await readFile(path);
  const cache = path.includes(`${join(DIST, 'assets')}`) ? 'public, max-age=31536000, immutable' : 'no-cache';
  res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': cache });
  res.end(body);
}

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    const m = pathname.match(/^\/api\/([a-z-]+)$/);
    if (m) return API.has(m[1]) ? await api(m[1], req, res) : res.writeHead(404).end();
    await file(pathname, res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' });
    res.end('{"error":"server error"}');
  }
}).listen(PORT, () => {
  console.log(`Awaaz Diary on http://localhost:${PORT} (Sarvam ${process.env.SARVAM_API_KEY ? 'on' : 'off: set SARVAM_API_KEY to enable'})`);
});
