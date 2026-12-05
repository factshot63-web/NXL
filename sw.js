const CACHE_NAME = 'nxl-ultimate-cache-v25';
const CORE_ASSETS = [
  './',
  './Nxl',
  './index.html',
  './manifest.json',
  './image.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Firebase APIs تفضل على الشبكة مباشرة
  if (url.origin.includes('firebaseio.com') || url.origin.includes('googleapis.com') || url.origin.includes('firebase')) {
    return;
  }

  // توفير النت: الملفات الثابتة والصور من الكاش أولاً
  const isStaticAsset = /\.(png|jpg|jpeg|webp|svg|css|woff2?)$/i.test(url.pathname) || url.pathname.endsWith('manifest.json');
  if (isStaticAsset && url.origin === self.location.origin) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, clone)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }

  // صفحات HTML: الشبكة أولاً عشان التحديثات توصل فوراً
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && url.origin === self.location.origin) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME)
            .then((cache) => cache.put(event.request, responseClone))
            .catch(() => {});
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then(
          (cached) => cached || caches.match('./Nxl') || caches.match('./index.html')
        )
      )
  );
});

// فتح التطبيق عند الضغط على أي إشعار
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('./Nxl');
    })
  );
});
