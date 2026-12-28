// Un piccolo server per vedere dist/ sul proprio computer, sotto lo stesso percorso di GitHub Pages.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';

const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.wasm': 'application/wasm', '.apk': 'application/vnd.android.package-archive', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
const BASE = '/multi-tool-web/';
export function servi(porta = 0) {
  const finti = new Map(); // per le prove: file da dare al posto di quelli veri
  const dist = join(import.meta.dirname, 'dist');
  const s = createServer(async (q, r) => {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const f = normalize(join(dist, p.slice(BASE.length - 1), p.endsWith('/') ? 'index.html' : ''));
    try {
      if (!p.startsWith(BASE) || !f.startsWith(dist)) throw 0; // fuori dalla cartella dell'app non c'è niente, come online
      const d = finti.get(p.slice(BASE.length)) ?? await readFile(f);
      r.writeHead(200, { 'content-type': TIPI[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(d);
    } catch { r.writeHead(404).end(); }
  });
  return new Promise((ok) => s.listen(porta, '127.0.0.1', () => ok({ finti, url: `http://127.0.0.1:${s.address().port}${BASE}`, chiudi: () => { s.closeAllConnections(); s.close(); } })));
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log((await servi(8080)).url);
