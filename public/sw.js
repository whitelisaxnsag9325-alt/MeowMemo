/* MeowMemo v1.0.1.8. Vite fills this list with the hashes of the actual build. */
const ASSETS = /* PRECACHE */ [];
const PREFIX = 'meowmemo-offline-';
const CACHE_NAME = 'meowmemo-offline-v1.0.1.8-__BUILD_ID__';
const scope = self.registration.scope;
const urls = new Set(ASSETS.map(([path]) => new URL(path, scope).href));

async function matches(response, expected) {
  if (!response?.ok) return false;
  const data = await response.clone().arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', data);
  return btoa(String.fromCharCode(...new Uint8Array(digest))) === expected;
}

async function install() {
  if (!ASSETS.length) throw new Error('Missing build manifest');
  const previous = (await caches.keys()).filter((k) => k.startsWith(PREFIX));
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(ASSETS.map(async ([path, hash]) => {
    const url = new URL(path, scope).href;
    for (const key of previous) {
      const saved = await caches.match(url, { cacheName: key });
      if (await matches(saved, hash)) {
        if (key !== CACHE_NAME) await cache.put(url, saved);
        return;
      }
    }
    const fresh = await fetch(url, { cache: 'no-store' });
    if (!(await matches(fresh, hash))) throw new Error('Incomplete release: ' + path);
    await cache.put(url, fresh);
  }));
  await self.skipWaiting();
}

self.addEventListener('install', (event) => event.waitUntil(install()));

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE_NAME)
      .map((key) => caches.delete(key)));
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(scope)) return;
  const url = req.mode === 'navigate' ? new URL('index.html', scope).href : req.url;
  if (!urls.has(url)) return;
  event.respondWith(caches.match(url, { cacheName: CACHE_NAME }).then((hit) => hit || fetch(req)));
});
