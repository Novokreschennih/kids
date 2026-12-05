/* Slogomir PWA service worker.
 * CACHE_VERSION and the precache list are injected at build time.
 */
const CACHE_VERSION = '__CACHE_VERSION__';
const CORE_CACHE = `${CACHE_VERSION}-core`;
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const AUDIO_CACHE = `${CACHE_VERSION}-audio`;

const PRECACHE_ASSETS = /* __PRECACHE_ASSETS__ */ [];

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/favicon-32.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CORE_CACHE).then(async (cache) => {
      const urls = [...new Set([...CORE_ASSETS, ...PRECACHE_ASSETS])];
      await Promise.allSettled(urls.map((url) => cache.add(url)));
      await self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(CACHE_VERSION))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isBackendRequest(url) {
  return (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/.netlify/functions/') ||
    url.hostname.endsWith('apigw.yandexcloud.net')
  );
}

function isStaticAsset(url) {
  return (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/assets/') ||
      url.pathname.startsWith('/audio/') ||
      url.pathname.startsWith('/src/assets/') ||
      url.pathname.startsWith('/themes/') ||
      url.pathname.startsWith('/icons/') ||
      /\.(?:css|js|mjs|png|jpe?g|webp|svg|gif|woff2?|ttf|otf|mp3|wav|ogg|m4a)$/i.test(
        url.pathname
      ))
  );
}

async function cacheResponse(cacheName, request, response) {
  if (!response || response.status !== 200 || response.type === 'opaque') {
    return;
  }
  const cache = await caches.open(cacheName);
  await cache.put(request, response.clone());
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (isBackendRequest(url)) return;

  const isThemeManifest =
    url.pathname === '/themes/index.json' ||
    /^\/themes\/[^/]+\/theme\.json$/.test(url.pathname);

  if (isThemeManifest) {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response && response.ok) {
            const cache = await caches.open(STATIC_CACHE);
            await cache.put(request, response.clone());
          }
          return response;
        } catch {
          return (
            (await caches.match(request, { ignoreVary: true })) || Response.error()
          );
        }
      })()
    );
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response && response.ok) {
            const cache = await caches.open(CORE_CACHE);
            await cache.put('/index.html', response.clone());
          }
          return response;
        } catch {
          return (
            (await caches.match('/index.html', { ignoreVary: true })) ||
            (await caches.match('/', { ignoreVary: true })) ||
            Response.error()
          );
        }
      })()
    );
    return;
  }

  if (!isStaticAsset(url)) return;

  event.respondWith(
    (async () => {
      const cached =
        (await caches.match(request, { ignoreVary: true })) ||
        (await caches.match(url.pathname, { ignoreVary: true }));
      if (cached) return cached;
      try {
        const response = await fetch(request);
        const cacheName = url.pathname.startsWith('/audio/')
          ? AUDIO_CACHE
          : STATIC_CACHE;
        await cacheResponse(cacheName, request, response);
        return response;
      } catch {
        return Response.error();
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
