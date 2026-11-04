/**
 * Service Worker (sw.js) — Cache complet Hors-Ligne (App + 11 Enregistrements Studio .ogg)
 */
const CACHE_NAME = 'aether-zen-pwa-v5';

const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './audio-engine.js',
  './app.js',
  './manifest.json',
  './assets/sounds/rain.ogg',
  './assets/sounds/waves.ogg',
  './assets/sounds/river.ogg',
  './assets/sounds/fire.ogg',
  './assets/sounds/tapping.ogg',
  './assets/sounds/scratching.ogg',
  './assets/sounds/pages.ogg',
  './assets/sounds/plastic.ogg',
  './assets/sounds/bubbles.ogg',
  './assets/sounds/ice.ogg',
  './assets/sounds/snow.ogg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});
