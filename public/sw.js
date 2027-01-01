// Keeps the game playable offline. The page itself is always fetched fresh when there is a network.
const CACHE = 'saltlight-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('saltlight-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin) return;
  const keep = (r) => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then((k) => k.put(q, c))); } return r; };
  if (u.pathname.includes('/assets/')) e.respondWith(caches.match(q).then((h) => h || fetch(q).then(keep)));
  else e.respondWith(fetch(q).then(keep).catch(() => caches.match(q, { ignoreSearch: true }).then((h) => h || caches.match('./'))));
});
