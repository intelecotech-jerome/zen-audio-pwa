/**
 * Service Worker (sw.js) — Cache v12 (Mise à jour réseau prioritaire sans cache HTTP obsolète)
 */
const CACHE_NAME = 'aether-zen-pwa-v12';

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

  const url = new URL(event.request.url);
  const isCodeOrHtml =
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.json');

  // Pour le code (HTML/JS/CSS), on force cache: 'no-cache' afin que le téléphone
  // télécharge toujours immédiatement la dernière version publiée sur GitHub Pages
  const fetchPromise = isCodeOrHtml
    ? fetch(event.request, { cache: 'no-cache' })
    : fetch(event.request);

  event.respondWith(
    fetchPromise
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
