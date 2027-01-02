// Keeps the game playable offline. The build fills in both of these (vite.config.ts): a mark that changes with every version, and the files of this one.
const V = 'dev', FILES = [];
const CACHE = 'saltlight-' + V, PAGE = './';
// Install: store the page together with all it needs, or nothing at all. If that fails, the version before stays and the browser tries again at the next visit.
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const page = await fetch(PAGE, { cache: 'no-cache' }); if (!page.ok) throw new Error('no page');
  for (const m of (await page.clone().text()).matchAll(/assets\/[\w.-]+/g)) if (!FILES.includes(m[0])) throw new Error('the page is from another version');
  try { const c = await caches.open(CACHE); await c.addAll(FILES); await c.put(PAGE, page); } catch (x) { await caches.delete(CACHE); throw x; }
  await self.skipWaiting();
})()));
// Activate: this version is stored by now, so the ones before it can go.
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const n of await caches.keys()) if (n.startsWith('saltlight-') && n !== CACHE) await caches.delete(n); await self.clients.claim(); })()));
// The page comes fresh from the network, past the browser's own cache. Without a network, or with one that takes too long, the stored one opens.
async function page(url) {
  const kept = await caches.open(CACHE).then((c) => c.match(PAGE)).catch(() => null), net = fetch(url, { cache: 'no-cache' }); if (!kept) return net;
  return Promise.race([net.then((r) => (r.ok ? r : kept), () => kept), new Promise((r) => setTimeout(r, 4000, kept))]);
}
self.addEventListener('fetch', (e) => {
  const q = e.request; if (q.method !== 'GET' || new URL(q.url).origin !== location.origin || q.url.includes('/music/')) return; // songs are streamed in parts, straight from the network
  e.respondWith(q.mode === 'navigate' ? page(q.url) : caches.match(q).catch(() => null).then((h) => h || fetch(q)));
});
