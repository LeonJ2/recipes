// Keeps the whole book on the phone, so it opens at once and works with no signal.
// Raise V with every upload: phones fetch the new version in the background and show it the next time the app is opened.
// Raise M only when a picture or font changes.
const V = 'recipes-7', M = 'recipes-art-1';
const APP = ['./', 'style.css', 'lock.js', 'book.bin', 'manifest.webmanifest'];
const NOW = ['cover-lotus.png', 'leather.png', 'paper.png', 'lotus-red.png', 'rose-corner.png', 'peony.jpg'].map(f => 'img/' + f)
  .concat(['title', 'title-i', 'text', 'text-i', 'text-b', 'heb', 'nums', 'nums-i', 'title-x', 'title-i-x', 'text-x', 'text-i-x', 'text-b-x'].map(f => 'fonts/' + f + '.woff2'));
const CH = ['challah', 'desserts', 'meat', 'appetizers', 'parve', 'dairy'];
const SOON = CH.map(c => 'img/' + c + '-s.jpg').concat(['rose-stem', 'rose-left', 'rose-right'].map(f => 'img/' + f + '.png'), CH.map(c => 'img/' + c + '.jpg'), ['icons/icon-180.png', 'icons/icon-192.png']);
const ART = NOW.concat(SOON), fresh = u => new Request(u, { cache: 'no-cache' });
async function save(list) { const c = await caches.open(M); for (const f of list) if (!await c.match(f)) await c.add(fresh(f)).catch(() => {}); }
self.addEventListener('install', e => e.waitUntil((async () => {
  await (await caches.open(V)).addAll(APP.map(fresh)); await save(NOW); await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('recipes-') && k !== V && k !== M) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'rest') e.waitUntil(save(SOON)); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || r.headers.has('range') || u.origin !== location.origin) return;
  const name = u.pathname.slice(new URL(self.registration.scope).pathname.length), key = r.mode === 'navigate' && (!name || name === 'index.html') ? './' : name;
  if (ART.includes(key)) e.respondWith((async () => {
    const c = await caches.open(M), hit = await c.match(key); if (hit) return hit;
    const x = await fetch(r); if (x.status === 200) e.waitUntil(c.put(key, x.clone())); return x;
  })());
  else if (APP.includes(key)) e.respondWith((async () => (await (await caches.open(V)).match(key)) || fetch(r))());
});
