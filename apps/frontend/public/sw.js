// Service Worker for Riwaq SaaS (PWA)
// v2: only static assets are cached; HTML navigations are never cached so a
// shared device can never serve another session's page from Cache Storage.
// Approved white-background icon rollout: refresh the previous static family.
const CACHE_NAME = 'riwaq-cache-v3-white-icons';
const STATIC_ASSETS = [
  '/manifest.webmanifest',
  '/manifest.json',
  '/favicon.ico',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-192.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
  '/brand/riwaq-wordmark-inverse.svg',
  '/brand/riwaq-wordmark.svg',
  '/logo.png',
  '/logo.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {
        // Continue if some static assets fail
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

const isCacheableAsset = (request, url) => {
  if (request.method !== 'GET') return false;
  if (request.mode === 'navigate') return false;
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.startsWith('/_next/static/')) return true;
  return /\.(?:css|js|mjs|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|otf|mp4|webm|pdf)$/i.test(url.pathname);
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // API and signed stream URLs are always network-only.
  if (request.method !== 'GET' || url.pathname.includes('/api/') || url.pathname.includes('/stream-url')) {
    return;
  }

  if (isCacheableAsset(request, url)) {
    // Stale-while-revalidate for immutable static assets only.
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response && response.status === 200 && response.type === 'basic') {
              const responseClone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
            }
            return response;
          })
          .catch(() => cached || new Response('Resource unavailable offline', { status: 503 }));
        return cached || network;
      })
    );
    return;
  }

  // Navigations and all other requests: network only. The offline fallback is
  // the cached root shell, never a previously-authenticated page.
  event.respondWith(
    fetch(request).catch(() =>
      request.mode === 'navigate'
        ? caches.match('/').then((cached) => cached || new Response('Offline', { status: 503 }))
        : new Response('Network error occurred', { status: 503, statusText: 'Service Unavailable' })
    )
  );
});
