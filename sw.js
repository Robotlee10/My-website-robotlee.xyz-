// robotlee.xyz service worker — offline cache for the app shell.
// No third-party scripts are imported here.
const CACHE = 'robotlee-v2';
const SHELL = ['/', '/index.html', '/about.html', '/services.html', '/404.html',
               '/assets/tailwind.css', '/assets/site.css', '/manifest.json', '/favicon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  // Pages: network first, fall back to cache (then the 404 page) when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(request, copy)); return res; })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('/404.html')))
    );
    return;
  }
  // Assets: stale-while-revalidate. Cross-origin (Supabase, CDNs) is left alone.
  if (new URL(request.url).origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((hit) => {
        const network = fetch(request).then((res) => {
          const copy = res.clone(); caches.open(CACHE).then((c) => c.put(request, copy)); return res;
        }).catch(() => hit);
        return hit || network;
      })
    );
  }
});
