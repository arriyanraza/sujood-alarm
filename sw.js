/* Offline cache, so the demo works with no signal.

   App code (HTML/CSS/JS) is network-first: always take the fresh copy when
   there's a connection, fall back to cache when there isn't. Cache-first would
   mean editing a file and still seeing the old build until the cache name
   changed — which is exactly the trap this avoids.

   Heavy static things (audio, icons, fonts) are cache-first: they're big and
   they only change when you regenerate them. Bump CACHE when they do. */

const CACHE = 'sujood-v3';

const SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './assets/alarm.mp3',
  './assets/logo.png',
  './assets/icon-180.png',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function save(req, res) {
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = /fonts\.(googleapis|gstatic)\.com/.test(req.url);

  // Fonts and our own binary assets: cache first.
  const heavy = /\.(png|jpe?g|mp3|woff2?)$/i.test(url.pathname);
  if (isFont || (sameOrigin && heavy)) {
    e.respondWith(
      caches.match(req).then((hit) =>
        hit || fetch(req).then((res) => save(req, res)).catch(() => hit))
    );
    return;
  }

  // App code and navigations: network first.
  if (sameOrigin) {
    e.respondWith(
      fetch(req)
        .then((res) => save(req, res))
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  e.respondWith(fetch(req).catch(() => caches.match(req)));
});
