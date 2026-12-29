/* ==========================================================================
   RUSL Campus Navigation — Service Worker (Limited Offline Support)
   Fulfills FR-066 to FR-069 & AC-015:
   - Never returns a `redirected` Response to a navigate request (prevents
     Chrome ERR_FAILED on hosts like Vercel that issue clean-URL redirects).
   - Uses network-first for HTML navigations and stale-while-revalidate for
     static assets/JSON.
   - External OpenStreetMap tiles are intentionally NOT promised offline.
   ========================================================================== */

const CACHE_NAME = 'rusl-campus-nav-v4';

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './pages/directory.html',
  './pages/location.html',
  './pages/map.html',
  './pages/navigate.html',
  './css/variables.css',
  './css/base.css',
  './css/components.css',
  './css/pages.css',
  './js/storage.js',
  './js/i18n.js',
  './js/data.js',
  './js/routing.js',
  './js/search.js',
  './js/map.js',
  './js/share.js',
  './js/ui.js',
  './js/home-page.js',
  './js/directory-page.js',
  './js/location-page.js',
  './js/map-page.js',
  './js/navigate-page.js',
  './data/config.json',
  './data/categories.json',
  './data/locations.json',
  './data/route-nodes.json',
  './data/route-segments.json',
  './data/translations.json',
  './assets/images/rusl-logo-banner.png',
  './assets/images/rusl-crest.png',
  './assets/images/placeholder.svg',
  './assets/maps/official-campus-map.svg'
];

// Strip the `redirected` flag so Chrome never rejects a cached navigation response
async function cleanResponse(response) {
  if (!response || !response.redirected) {
    return response;
  }
  const body = await response.clone().arrayBuffer();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: new Headers(response.headers)
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          APP_SHELL_ASSETS.map(async (assetUrl) => {
            try {
              const res = await fetch(assetUrl, { cache: 'reload' });
              if (res && res.ok) {
                const safeRes = await cleanResponse(res);
                await cache.put(assetUrl, safeRes);
              }
            } catch (_err) {
              // Skip individual failures so install never aborts
            }
          })
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Let browser handle cross-origin requests (Leaflet CDN, OpenStreetMap tiles)
  if (url.origin !== self.location.origin) {
    return;
  }

  // Network-first for HTML page navigations (avoids stale/redirected ERR_FAILED)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(async (res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const safeToCache = await cleanResponse(res.clone());
            const cache = await caches.open(CACHE_NAME);
            cache.put(url.pathname, safeToCache);
          }
          return res;
        })
        .catch(async () => {
          const cached =
            (await caches.match(url.pathname)) ||
            (await caches.match(req, { ignoreSearch: true })) ||
            (await caches.match('./index.html'));
          if (cached) {
            return cleanResponse(cached);
          }
          return new Response('Offline — please reconnect to load this page.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
        })
    );
    return;
  }

  // Stale-while-revalidate for static assets (CSS, JS, JSON, images)
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then(async (res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const safeToCache = await cleanResponse(res.clone());
            const cache = await caches.open(CACHE_NAME);
            cache.put(req, safeToCache);
          }
          return res;
        })
        .catch(() => cached);

      return cached ? cleanResponse(cached) : networkFetch;
    })
  );
});
