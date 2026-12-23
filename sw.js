/* NXL service worker — update-safe: only old nxl-ultimate-cache-* asset caches are
   removed on activate; localStorage/IndexedDB user data is never touched by SW. */
/* NXL service worker — adapted from GitHub main sw.js (cache v58 lineage).
   Same idea: core assets cached, live data/AI always network. */
const CACHE_NAME = 'nxl-ultimate-cache-v62-meta';
const CORE_ASSETS = [
  './',
  './Nxl.html',
  './index.html',
  './image.png',
  './assets/image.png',
  './assets/logo.svg',
  './css/animations.css',
  './css/base.css',
  './css/chat-fx.css',
  './css/components.css',
  './css/github.css',
  './css/layout.css',
  './css/mega.css',
  './css/premium.css',
  './css/refine.css',
  './css/repair-v59.css',
  './css/notes-v60.css',
  './css/clean-v61.css',
  './css/screens.css',
  './css/tokens.css',
  './firebase-messaging-sw.js',
  './js/actions-mega.js',
  './js/ai.js',
  './js/app.js',
  './js/backend.js',
  './js/calls.js',
  './js/chat-fx.js',
  './js/components/ui.js',
  './js/data-mega.js',
  './js/data.js',
  './js/firebase-config.js',
  './js/github-extras.js',
  './js/legacy.js',
  './js/repair-v59.js',
  './js/notes-v60.js',
  './js/clean-v61.js',
  './js/router.js',
  './js/screens/activity.js',
  './js/screens/couple.js',
  './js/screens/create.js',
  './js/screens/explore.js',
  './js/screens/home.js',
  './js/screens/hubs.js',
  './js/screens/menu.js',
  './js/screens/messages.js',
  './js/screens/messaging-plus.js',
  './js/screens/nxl-plus.js',
  './js/screens/profile.js',
  './js/screens/reels.js',
  './js/screens/social-plus.js',
  './js/screens/surprises.js',
  './js/state.js',
  './manifest.json',
  './sw.js',
  'https://fonts.googleapis.com/css2?family=Aref+Ruqaa:wght@700&family=Cairo:wght@300;400;600;700;900&display=swap',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js'
];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) =>
    Promise.allSettled(CORE_ASSETS.map((a) => cache.add(a).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE_NAME && k.startsWith('nxl-ultimate-cache-')).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.hostname.includes('firebaseio.com') ||
      url.hostname.includes('identitytoolkit.googleapis.com') ||
      url.hostname.includes('securetoken.googleapis.com') ||
      url.hostname.includes('generativelanguage.googleapis.com')) return; // live data + AI: network only, as in main
  event.respondWith(
    fetch(event.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(event.request))
  );
});
