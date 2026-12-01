/**
 * Service Worker (sw.js) — Cache v13
 * - Code UI (HTML/JS/CSS) : Network-First avec `cache: 'no-cache'` (mise à jour immédiate)
 * - Fichiers Audio (.mp3 / .ogg) : Cache-First à la demande (zéro re-téléchargement en voiture / hors-ligne !)
 */
const CACHE_NAME = 'aether-zen-pwa-v13';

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
  './assets/sounds/fire.ogg'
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
  const isAudioAsset =
    url.pathname.endsWith('.mp3') ||
    url.pathname.endsWith('.ogg') ||
    url.pathname.endsWith('.m4a') ||
    url.pathname.endsWith('.wav');

  // 1. Pistes audio (Nature & Musiques Zen) : Cache-First avec mise en cache automatique dès la 1re écoute
  // Permet un démarrage instantané et une écoute 100% hors-ligne en voiture sans saturer l'installation initiale
  if (isAudioAsset && !event.request.headers.has('range')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // 2. Code de l'application (HTML / JS / CSS / JSON) : Réseau prioritaire sans cache HTTP obsolète
  const isCodeOrHtml =
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.json');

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
