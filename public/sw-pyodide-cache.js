const CACHE_NAME = 'codelab-pyodide-v0.27.2';
const PYODIDE_ORIGIN = 'https://cdn.jsdelivr.net';
const PYODIDE_PREFIX = '/pyodide/v0.27.2/';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('codelab-pyodide-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Strictly scope runtime caching to immutable Pyodide WASM/wheel CDN assets.
  if (url.origin !== PYODIDE_ORIGIN || !url.pathname.startsWith(PYODIDE_PREFIX)) {
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response && response.ok) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
  );
});
