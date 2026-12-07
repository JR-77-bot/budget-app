// Service Worker: speichert alle Programmdateien, damit die App offline startet.
// Die Liste der Dateien und die Version setzt der Build automatisch ein.
const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const CACHE = `budget-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('budget-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  if (req.mode === 'navigate') {
    // Die App-Seite immer aus dem Speicher: startet sofort, auch im Flugmodus
    event.respondWith(caches.open(CACHE).then((c) => c.match('./index.html', { ignoreVary: true })).then((r) => r || fetch(req)));
    return;
  }
  event.respondWith(caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((r) => r || fetch(req)));
});
