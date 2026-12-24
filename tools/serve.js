// Dev server: no caching, plus a capture endpoint for canvas screenshots. node tools/serve.js [port]
import http from 'node:http'; import { readFile, writeFile } from 'node:fs/promises'; import { join, extname, normalize, sep } from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png' };
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x');
  if (q.method === 'POST' && u.pathname === '/__shot') { const c = []; q.on('data', d => c.push(d)); q.on('end', async () => { const n = (u.searchParams.get('n') || 'a').replace(/\W/g, ''); await writeFile(join(ROOT, 'docs', `shot-${n}.png`), Buffer.from(Buffer.concat(c).toString().split(',')[1], 'base64')); r.end('ok'); }); return; }
  try { const p = normalize(join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname))); if (!p.startsWith(ROOT) || p.includes(sep + '.')) throw 0;
    const b = await readFile(p); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end('no'); }
}).listen(+process.argv[2] || 8177, '127.0.0.1', () => console.log('ready'));
