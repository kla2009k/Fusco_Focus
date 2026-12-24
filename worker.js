// The cache is an allowlist of public notebook resources, never classroom responses.
self.addEventListener('install', event => event.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(FILES.map(path => new Request(path, {cache:'reload', credentials:'omit'})));
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (/^fusco-(personal|unified)-/.test(key) && key !== CACHE) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (FILES.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(async c => await c.match(url.pathname) || fetch(req)));
  } else if (req.mode === 'navigate' && /^\/(classroom|join|teacher|student)(\/|$)/.test(url.pathname)) {
    event.respondWith(fetch(req).catch(() => new Response(
      '<!doctype html><html lang="th"><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Fusco</title><h2>ห้องเรียนต้องเชื่อมต่ออินเทอร์เน็ต</h2><p>เชื่อมต่อแล้วโหลดหน้านี้ใหม่ หรือจดต่อในเครื่องได้</p><a href="/notes/">เปิดสมุดส่วนตัว</a></html>',
      {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
  }
});
