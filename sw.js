const CACHE_NAME = 'nxl-ultimate-cache-v66-base-plus';
const CORE_ASSETS = [
  './',
  './Nxl',
  './index.html',
  './manifest.json',
  './Nxl.html',
  './css/plus.css?v=66',
  './js/plus.js?v=66',
  './image.png',
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Aref+Ruqaa:wght@700&family=Cairo:wght@300;400;600;700;900&display=swap',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((asset) =>
          cache.add(new Request(asset, { mode: asset.startsWith('http') ? 'cors' : 'same-origin' })).catch(() =>
            cache.add(asset).catch(() => {})
          )
        )
      )
    )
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

function fetchWithTimeout(request, timeoutMs = 2500) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
    fetch(request)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // مسارات البيانات الحية والذكاء الاصطناعي تفضل على الشبكة مباشرة
  if (
    url.hostname.includes('firebaseio.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com') ||
    url.hostname.includes('generativelanguage.googleapis.com') ||
    url.hostname.includes('aiplatform.googleapis.com') ||
    url.hostname.includes('itunes.apple.com') ||
    url.hostname.includes('deezer.com') ||
    url.hostname.includes('wikipedia.org') ||
    url.hostname.includes('duckduckgo.com')
  ) {
    return;
  }

  // مكتبات التشغيل (Firebase SDK, Tailwind, Google Fonts) + الصور والملفات الثابتة: من الكاش أولاً مع تحديث في الخلفية
  const isCdnRuntime =
    url.hostname === 'www.gstatic.com' ||
    url.hostname === 'cdn.tailwindcss.com' ||
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com';

  const isStaticAsset =
    /\.(png|jpg|jpeg|webp|svg|css|js|mjs|woff2?)$/i.test(url.pathname) ||
    url.pathname.endsWith('manifest.json');

  if (isCdnRuntime || (isStaticAsset && url.origin === self.location.origin)) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const netFetch = fetch(event.request)
          .then((res) => {
            if (res && (res.status === 200 || res.type === 'opaque')) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(event.request, clone)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || netFetch;
      })
    );
    return;
  }

  // صفحات HTML: محاولة سريعة من الشبكة (2.5 ثانية حد أقصى) ثم فتح فوري من الكاش بدون نت
  if (event.request.mode === 'navigate' || url.origin === self.location.origin) {
    event.respondWith(
      fetchWithTimeout(event.request, 2500)
        .then((response) => {
          if (response && response.status === 200 && url.origin === self.location.origin) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone)).catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches.match(event.request, { ignoreSearch: true }).then(
            (cached) =>
              cached ||
              caches.match('./Nxl', { ignoreSearch: true }) ||
              caches.match('./index.html', { ignoreSearch: true }) ||
              caches.match('./', { ignoreSearch: true })
          )
        )
    );
  }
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
