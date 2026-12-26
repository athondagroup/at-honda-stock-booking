// Installs the app on phones (home screen). Pages load from the network first so everyone gets the newest
// version (15/12: asks the server every time, not the browser's 10-minute copy); the last copy is used only when offline. Data (Supabase) is never cached here.
const CACHE = 'at-honda-v3';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'gate.js', 'manifest.webmanifest']))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== ASSETS).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// 25/12: รูปใน Storage (bucket assets) ไม่เปลี่ยนหลังอัปโหลด จึงเก็บไว้ในเครื่องตาม id ของรูป แต่ละเครื่องโหลดรูปเดียวกันครั้งเดียว
// (ลิงก์รูปมี token ที่เปลี่ยนได้ จึงใช้ id เป็นกุญแจแทนลิงก์) · เก็บล่าสุด 400 รูป · ไม่แตะข้อมูลอื่นของ Supabase
const ASSETS = 'at-honda-assets-v1', ASSET_MAX = 400;
const assetId = u => { const m = u.pathname.match(/\/storage\/v1\/object\/sign\/assets\/([A-Za-z0-9_-]+)$/); return m ? m[1] : null; };
async function assetFetch(req, id) {
  const c = await caches.open(ASSETS), key = new Request(self.registration.scope + '__asset/' + id);
  const hit = await c.match(key);
  if (hit) return hit;
  const r = await fetch(req.url, { mode: 'cors', credentials: 'omit' });
  if (r.ok) {
    await c.put(key, r.clone());
    c.keys().then(ks => { if (ks.length > ASSET_MAX) ks.slice(0, ks.length - ASSET_MAX).forEach(k => c.delete(k)); });
  }
  return r;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'GET' && u.origin !== location.origin) { const id = assetId(u); if (id) { e.respondWith(assetFetch(e.request, id).catch(() => fetch(e.request))); return; } }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
