/* sw.js – Service Worker für «"Bilaterale III" – Rundflug mit Bundesrat»
 * AUTOMATISCH ERZEUGT durch source/scripts/build-sw.mjs – nicht von Hand bearbeiten.
 * Strategie: Alle Spieldateien werden beim Installieren gespeichert (Offline-Betrieb).
 * Danach: Cache zuerst, bei Fehlen Netzwerk. Eine neue Version wartet, bis der Spieler
 * «Aktualisieren» tippt (kein Wechsel mitten im Rundflug).
 */
const VERSION = '__VERSION__';
const CACHE = 'rundflug-' + VERSION;
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('rundflug-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // fremde Server (z. B. CDN-Ersatz) nicht anfassen
  const isPage = req.mode === 'navigate' && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'));
  if (isPage) {
    // Startseite: aus dem Cache (auch mit ?-Parametern), sonst Netzwerk
    event.respondWith(
      caches.match('./index.html', { cacheName: CACHE }).then((hit) => hit || fetch(req))
    );
    return;
  }
  event.respondWith(
    caches.match(req, { cacheName: CACHE, ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
