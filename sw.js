/* NXL service worker — update-safe: only old nxl-ultimate-cache-* asset caches are
   removed on activate; localStorage/IndexedDB user data is never touched by SW. */
/* NXL service worker — adapted from GitHub main sw.js (cache v58 lineage).
   Same idea: core assets cached, live data/AI always network. */
const CACHE_NAME = 'nxl-ultimate-cache-v64-meta';
const CORE_ASSETS = [
  './',
  './Nxl.html',
  './index.html',
  './image.png',
  './assets/image.png',
  './assets/logo.svg',
  './css/animations.css?v=64',
  './css/base.css?v=64',
  './css/chat-fx.css?v=64',
  './css/components.css?v=64',
  './css/github.css?v=64',
  './css/layout.css?v=64',
  './css/mega.css?v=64',
  './css/premium.css?v=64',
  './css/refine.css?v=64',
  './css/repair-v59.css?v=64',
  './css/notes-v60.css?v=64',
  './css/clean-v61.css?v=64',
  './css/screens.css?v=64',
  './css/tokens.css?v=64',
  './firebase-messaging-sw.js',
  './js/actions-mega.js?v=64',
  './js/ai.js?v=64',
  './js/app.js?v=64',
  './js/backend.js?v=64',
  './js/calls.js?v=64',
  './js/chat-fx.js?v=64',
  './js/components/ui.js?v=64',
  './js/data-mega.js?v=64',
  './js/data.js?v=64',
  './js/firebase-config.js?v=64',
  './js/github-extras.js?v=64',
  './js/legacy.js?v=64',
  './js/repair-v59.js?v=64',
  './js/notes-v60.js?v=64',
  './js/clean-v61.js?v=64',
  './js/router.js?v=64',
  './js/screens/activity.js?v=64',
  './js/screens/couple.js?v=64',
  './js/screens/create.js?v=64',
  './js/screens/explore.js?v=64',
  './js/screens/home.js?v=64',
  './js/screens/hubs.js?v=64',
  './js/screens/menu.js?v=64',
  './js/screens/messages.js?v=64',
  './js/screens/messaging-plus.js?v=64',
  './js/screens/nxl-plus.js?v=64',
  './js/screens/profile.js?v=64',
  './js/screens/reels.js?v=64',
  './js/screens/social-plus.js?v=64',
  './js/screens/surprises.js?v=64',
  './js/state.js?v=64',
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
