// Service worker: makes repeat visits fast on slow connections.
//  - models / audio / textures: served from the cache instantly, refreshed in the background
//  - code (html / js): network first, cache only as an offline fallback, so updates show up right away
// If you replace a model with the same file name, bump CACHE so every visitor re-downloads it.
const CACHE = 'metal-run-69-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const pinnedCdn = url.hostname === 'cdn.jsdelivr.net' && /\/npm\/three@/.test(url.pathname); // version-pinned, never changes
  const fontsOrApi = !sameOrigin && !pinnedCdn;
  if (fontsOrApi) return;

  const isCode = sameOrigin && (req.mode === 'navigate' || /\.(html|js|json)$/.test(url.pathname) || url.pathname.endsWith('/'));
  if (isCode) {
    event.respondWith(
      fetch(req)
        .then((res) => { if (res.status === 200) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); } return res; })
        .catch(() => caches.match(req))
    );
    return;
  }

  // static assets: cache first, refresh in the background
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then((cached) => {
        const refresh = fetch(req).then((res) => { if (res && (res.status === 200 || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {}); return res; }).catch(() => cached);
        return cached || refresh;
      })
    )
  );
});
