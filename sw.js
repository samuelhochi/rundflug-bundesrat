/* sw.js – Service Worker für «"Bilaterale III" – Rundflug mit Bundesrat»
 * AUTOMATISCH ERZEUGT durch source/scripts/build-sw.mjs – nicht von Hand bearbeiten.
 * Strategie: Alle Spieldateien werden beim Installieren gespeichert (Offline-Betrieb).
 * Danach: Cache zuerst, bei Fehlen Netzwerk. Eine neue Version wartet, bis der Spieler
 * «Aktualisieren» tippt (kein Wechsel mitten im Rundflug).
 */
const VERSION = 'e115cddb3945';
const CACHE = 'rundflug-' + VERSION;
const FILES = ["./","app/shell.css","app/shell.js","assets/audio/correct.wav","assets/audio/door.wav","assets/audio/engine_off.wav","assets/audio/fail.wav","assets/audio/fuel.wav","assets/audio/puff.wav","assets/audio/radio_click.wav","assets/audio/radio_squelch.wav","assets/audio/radio_static.wav","assets/audio/starter.wav","assets/audio/success.wav","assets/audio/tick.wav","assets/audio/touchdown.wav","assets/audio/warning.wav","assets/audio/wrong.wav","assets/documents/Bundesrat_Sie_luegen_mich_an_01.09.2026_V1.7.pdf","assets/images/airfield.jpg","assets/images/apron.jpg","assets/images/apron_bg.jpg","assets/images/apron_ground.jpg","assets/images/card_roll.jpg","assets/images/card_taxi.jpg","assets/images/cloud1.png","assets/images/cloud2.png","assets/images/cloud3.png","assets/images/cockpit.jpg","assets/images/cockpit_frame.png","assets/images/credits_samuel.jpg","assets/images/flight.jpg","assets/images/fueling.jpg","assets/images/icon-180.png","assets/images/icon-192.png","assets/images/icon-512.png","assets/images/icon-maskable-512.png","assets/images/lake.jpg","assets/images/land_airfield.jpg","assets/images/land_base.jpg","assets/images/land_cross.jpg","assets/images/land_up.jpg","assets/images/landing.jpg","assets/images/menu_bg.jpg","assets/images/plane_bank.png","assets/images/plane_climb.png","assets/images/plane_fly.png","assets/images/plane_park.png","assets/images/start.jpg","assets/images/takeoff.jpg","assets/images/view_air.jpg","assets/images/view_final.jpg","assets/images/view_runway.jpg","assets/images/yoke_L.png","assets/images/yoke_R.png","css/style.css","index.html","js/aircraft.js","js/animation.js","js/assets.js","js/audio.js","js/camera.js","js/cockpit.js","js/config.js","js/controls.js","js/engine.js","js/game.js","js/hbtdd.js","js/main.js","js/minimap.js","js/navigation.js","js/physics.js","js/questions.js","js/scene.js","js/scene2d.js","js/settings.js","js/state.js","js/statistics.js","js/ui.js","js/util.js","js/world.js","manifest.webmanifest","vendor/three.LICENSE.txt","vendor/three.min.js"];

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
