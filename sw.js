/* A&A service worker — installable PWA shell + faster repeat loads.
   Live data (Firestore, translation API) is NEVER cached, so messages stay real-time. */
var CACHE = 'aa-shell-v1';
var SHELL = [
  './index%20-%20copia.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL).catch(function () {}); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // Never intercept live/dynamic endpoints — keep real-time sync intact.
  if (/firestore|firebaseio|googleapis|mymemory|google-analytics|firebaseinstallations|identitytoolkit/.test(url.href)) {
    return;
  }

  // App document: network-first so updates always show; cached copy is the offline fallback.
  if (req.mode === 'navigate' || req.destination === 'document') {
    e.respondWith(
      fetch(req).then(function (r) {
        var cp = r.clone();
        caches.open(CACHE).then(function (c) { c.put(req, cp); });
        return r;
      }).catch(function () {
        return caches.match(req).then(function (m) { return m || caches.match('./index%20-%20copia.html'); });
      })
    );
    return;
  }

  // Static assets (icons, Firebase SDK from gstatic, fonts): cache-first for speed.
  e.respondWith(
    caches.match(req).then(function (m) {
      return m || fetch(req).then(function (r) {
        if (r && r.ok && (r.type === 'basic' || r.type === 'cors')) {
          var cp = r.clone();
          caches.open(CACHE).then(function (c) { c.put(req, cp); });
        }
        return r;
      }).catch(function () { return m; });
    })
  );
});
