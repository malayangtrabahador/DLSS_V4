// sw.js – DLSS v2.0 Service Worker (offline-first)
const CACHE = 'dlss-v2.0';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './js/db.js',
  './js/geo.js',
  './js/app.js',
  './js/projects.js',
  './js/poles.js',
  './js/spans.js',
  './js/angles.js',
  './js/sketch.js',
  './js/export.js',
  './js/pdf.js',
  './icons/icon-192.svg',
  './icons/icon-512.svg'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request).catch(() => cached))
  );
});
