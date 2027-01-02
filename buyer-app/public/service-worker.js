const CACHE_NAME = 'satfeed-buyer-shell-v4';
const SHELL = ['./','./index.html','./manifest.webmanifest','./pwa-icon.svg'];
self.addEventListener('install', event => { event.waitUntil((async () => { await caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)); if (self.registration.active) { const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); for (const client of clients) client.postMessage({ type: 'SATFEED_PWA_UPDATE_AVAILABLE' }); } await self.skipWaiting(); })()); });
self.addEventListener('activate', event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', event => {
 const request = event.request; if (request.method !== 'GET') return;
 const url = new URL(request.url); if (url.origin !== self.location.origin) return;
 if (url.pathname.startsWith('/rest/') || url.pathname.startsWith('/auth/') || url.pathname.startsWith('/functions/')) return;
 if (request.mode === 'navigate') { event.respondWith(fetch(request).catch(() => caches.match('./index.html'))); return; }
 event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => { if (response.ok && response.type === 'basic') { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(request, copy)); } return response; })));
});
