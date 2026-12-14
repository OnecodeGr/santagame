// Santa Claws: Night Shift — service worker.
// Network first (so a new deploy is picked up straight away), with the cached
// copy as the offline fallback. The API and the music are never cached.
const CACHE = 'scn-v2';
const SHELL = [
  '/', '/css/style.css', '/manifest.webmanifest',
  '/js/main.js', '/js/game.js', '/js/audio.js', '/js/data.js', '/js/i18n.js', '/js/icons.js', '/js/api.js', '/js/share.js', '/js/flight.js',
  '/fonts/Manrope-Medium.woff2', '/fonts/Manrope-SemiBold.woff2', '/fonts/Manrope-Bold.woff2', '/fonts/Manrope-ExtraBold.woff2',
  '/brand/onecode-logo.svg', '/brand/onecode-mark.svg', '/brand/brush-stroke-dark.svg', '/brand/qr-santanight.svg',
  '/icons/icon.svg', '/icons/icon-192.png', '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/audio/')) return;
  const nav = req.mode === 'navigate';
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(nav ? '/' : req, copy));
        }
        return res;
      })
      .catch(() => caches.match(nav ? '/' : req, { ignoreSearch: nav }).then((r) => r || Response.error()))
  );
});
