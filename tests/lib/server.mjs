// Tiny static server that behaves like GitHub Pages: clean URLs, trailing-slash directories, 404.html with a 404 status.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../_site');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

const resolve = urlPath => {
  const rel = decodeURIComponent(urlPath).replace(/^\/+/, '');
  const tries = urlPath.endsWith('/') ? [path.join(rel, 'index.html')] : [rel, rel + '.html', path.join(rel, 'index.html')];
  for (const t of tries) {
    const f = path.join(ROOT, t);
    if (f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  }
  return null;
};

export function start(port = 4173) {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    let file = resolve(u.pathname), status = 200;
    // GitHub Pages redirects /privacy to /privacy/ for directories.
    if (!u.pathname.endsWith('/') && file?.endsWith('index.html') && !u.pathname.includes('.')) {
      res.writeHead(301, { location: u.pathname + '/' + u.search }); return res.end();
    }
    if (!file) { file = path.join(ROOT, '404.html'); status = 404; }
    const body = fs.readFileSync(file);
    res.writeHead(status, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : body);
  });
  return new Promise(ok => server.listen(port, '127.0.0.1', () => ok(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) start(+process.env.PORT || 4173).then(() => console.log('serving _site on :' + (process.env.PORT || 4173)));
