/* NXL service worker v30 — cache-first, fully offline (rewritten).
   The original sw.js (v29) cached CDN URLs (Tailwind, Google Fonts,
   Firebase SDK) with cache.add() at install time. On a first visit
   WITHOUT network those adds fail, and — worse — the app shell itself
   depended on those CDNs at runtime, so the app could never boot
   offline. This version caches ONLY local files (all of them are in
   the repo now), so install succeeds with zero network, and the shell
   never waits on the network:
     - navigation + same-origin HTML: cache-first, background refresh
     - local CSS/JS/images/fonts: cache-first, background refresh
     - live-data hosts (Firebase RTDB/Auth, iTunes, Deezer, Wikipedia,
       DuckDuckGo, DiceBear): NOT intercepted — the app code handles
       their absence (local-first adapter + .catch() fallbacks).
   Version bump v29 -> v30 deletes the old cache on activate.
   v31 adds the self-hosted fonts (css/fonts.css + fonts/*.woff2).
   v32 adds js/ai.js (+ js/features2.js, missing before) for the Gemini/local assistant.
   Fonts are embedded as base64 in css/fonts.css (4 unique woff2), so no separate font files are precached.
*/
var CACHE_NAME = 'nxl-ultimate-cache-v33';
var CORE_ASSETS = [
  './',
  './Nxl.html',
  './manifest.json',
  './image.png',
  './css/tailwind.css',
  './css/app.css',
  './css/fonts.css',
  './js/store.js',
  './js/firebase-adapter.js',
  './js/00-utils.js',
  './js/01-config.js',
  './js/02-ui-core.js',
  './js/03-state.js',
  './js/04-notify-avatars.js',
  './js/05-verify-hearts.js',
  './js/06-wallet.js',
  './js/07-love.js',
  './js/08-auth.js',
  './js/09-app-init.js',
  './js/10-feed.js',
  './js/11-social.js',
  './js/12-chat.js',
  './js/13-games.js',
  './js/14-stories.js',
  './js/15-tools.js',
  './js/16-extras.js',
  './js/17-finish.js',
  './js/features.js',
  './js/features2.js',
  './js/ai.js',
  './js/nxl-config.local.js',
  './js/boot.js',
  './admin.html',
  './game.html'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.allSettled(CORE_ASSETS.map(function (asset) {
        return cache.add(asset).catch(function () { /* missing file must not fail install */ });
      }));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

var LIVE_HOSTS = [
  'firebaseio.com', 'identitytoolkit.googleapis.com', 'securetoken.googleapis.com',
  'firestore.googleapis.com', 'itunes.apple.com', 'deezer.com',
  'wikipedia.org', 'duckduckgo.com', 'api.dicebear.com', 'gstatic.com',
  'googleapis.com', 'instagram.com'
];

function isLiveHost(hostname) {
  return LIVE_HOSTS.some(function (h) { return hostname.indexOf(h) !== -1; });
}

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var url;
  try { url = new URL(event.request.url); } catch (e) { return; }
  // Live-data / third-party hosts: let the browser handle it; the app
  // treats failures as "offline" and uses local data instead.
  if (isLiveHost(url.hostname)) return;

  var isNavigate = event.request.mode === 'navigate';
  var isLocalAsset = url.origin === self.location.origin &&
    (/\.(png|jpg|jpeg|webp|svg|css|js|mjs|json|html|woff|woff2|ttf|otf)$/i.test(url.pathname) || url.pathname === '/' || url.pathname === '');

  if (isNavigate || isLocalAsset) {
    event.respondWith(
      caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
        var network = fetch(event.request).then(function (res) {
          if (res && res.status === 200) {
            var copy = res.clone();
            caches.open(CACHE_NAME).then(function (c) { c.put(event.request, copy).catch(function () {}); }).catch(function () {});
          }
          return res;
        }).catch(function () { return cached; });
        // Cache-first: instant offline render; network only refreshes the cache.
        if (cached) { network.catch(function () {}); return cached; }
        return network.then(function (res) {
          if (res) return res;
          return caches.match('./Nxl.html', { ignoreSearch: true });
        });
      })
    );
  }
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if ('focus' in list[i]) return list[i].focus();
      }
      if (clients.openWindow) return clients.openWindow('./Nxl.html');
    })
  );
});
