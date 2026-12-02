const cachePrefix = `dinomate:${self.registration.scope}:`;
const cacheName = cachePrefix + "BUILD_VERSION";
const assets = "BUILD_ASSETS".map((asset) => new URL(asset, self.registration.scope).href);
const assetSet = new Set(assets);
const indexUrl = new URL('index.html', self.registration.scope).href;
const probeUrl = new URL('__pwa_ready__', self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map((asset) => new Request(asset, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  if (url.href === probeUrl && event.request.mode !== 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      const entries = await Promise.all(assets.map((asset) => cache.match(asset)));
      const status = entries.every(Boolean) ? 'ready' : 'incomplete';
      return new Response(null, { status: 204, headers: { 'X-DinoMate-Precache': status } });
    })());
    return;
  }
  const isAppNavigation = event.request.mode === 'navigate'
    && (url.href === self.registration.scope || url.href === indexUrl);
  const asset = isAppNavigation ? indexUrl : url.href;
  if (!assetSet.has(asset)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(asset) ?? fetch(event.request);
  })());
});
