// Installable app (PWA): network first, cache as fallback, so the bank also opens without a connection
// with what the visitor has already seen. Same file in all six banks; only DATA differs.
const CACHE = 'bank-app-v1';
const DATA = 'https://raw.githubusercontent.com/Eisatopon/national-olympiads-bank/main/';   // public raw data prefix of this bank
const CDN = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'manifest.webmanifest'])).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
// one cache entry per file: the ?v= version and cache-busting parameters are dropped from the key,
// so a newer version replaces the older one instead of piling up
function key(u, nav) {
  if (nav) return new URL('./', self.registration.scope).href;
  const k = new URL(u); k.searchParams.delete('v'); k.searchParams.delete('x'); k.hash = '';
  return k.href;
}
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const same = u.origin === self.location.origin;
  if (same && /^\/(p|i)\//.test(u.pathname)) return;          // share-worker pages: never touched
  const data = r.url.startsWith(DATA);
  if (!same && !data && !CDN.includes(u.hostname)) return;    // anything else: browser default
  const nav = r.mode === 'navigate';
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch(r);
      if (res.ok && (res.type === 'basic' || res.type === 'cors')) c.put(key(r.url, nav), res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const hit = await c.match(key(r.url, nav));
      if (hit) return hit;
      throw err;
    }
  })());
});
