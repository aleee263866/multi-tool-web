// Fa funzionare l'app senza internet. Una versione nuova prende il posto della vecchia quando l'app viene chiusa e riaperta,
// oppure quando la pagina dice che non c'è niente a metà e nessun'altra scheda la sta usando.
const APP = 'app-__APP__', TESTO = 'testo-__TESTO__', FILE = __FILE__;
self.addEventListener('install', (e) => e.waitUntil(caches.open(APP).then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: 'reload' }))))));
self.addEventListener('message', (e) => { if (e.data === 'subito') e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((v) => v.length < 2 && self.skipWaiting())); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (/^(app|testo)-/.test(k) && k !== APP && k !== TESTO) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), qui = new URL('./', self.location).href;
  if (e.request.method !== 'GET' || !u.href.startsWith(qui)) return;
  // Il modello del parlato lo conserva ascolto.js, a pezzi
  if (u.href.startsWith(qui + 'voce/')) return;
  if (u.pathname.endsWith('.apk')) return; // l'app per Android si scarica dal sito, non è una pagina
  e.respondWith((async () => {
    const c = await caches.open(u.href.startsWith(qui + 'testo/') ? TESTO : APP);
    // Solo la pagina dell'app: gli altri file aperti a mano restano quello che sono
    const chiave = e.request.mode === 'navigate' && /\/(index\.html)?$/.test(u.pathname) ? qui : e.request;
    const gia = await c.match(chiave, { ignoreSearch: true });
    if (gia) return gia;
    const r = await fetch(e.request);
    if (r.status === 200) e.waitUntil(c.put(chiave, r.clone()).catch(() => {}));
    return r;
  })());
});
