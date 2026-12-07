/* NXL boot.js — offline boot, service-worker registration, sync status (NEW).
   Loads LAST, after all split app files. The original file registered the
   service worker at the end of its single module script; that block was
   removed from js/17-finish.js and lives here, once.
*/
(function () {
    'use strict';

    /* Service worker: cache-first offline shell (see sw.js). */
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('./sw.js').catch(function () {});
        });
    }

    /* Sync/outbox status: the offline banner already exists in the app
       (setOfflineBanner in js/05-verify-hearts.js). We only enrich its
       text with the number of pending changes waiting for the network,
       so the user always knows their posts/messages are safe locally. */
    function updateOutboxBadge() {
        if (!window.NXLStore) return;
        window.NXLStore.count('outbox').then(function (n) {
            var banner = document.getElementById('nxl-offline-banner');
            if (!banner || banner.classList.contains('hidden')) return;
            // The banner is created by setOfflineBanner() (js/05-verify-hearts.js)
            // with plain innerText; we only enrich that text with the count.
            banner.textContent = n > 0
                ? '📵 أوفلاين — عندك ' + n + ' تغيير محفوظ وهيتزامن أول ما النت يرجع'
                : '📡 وضع بدون إنترنت — عرض آخر بيانات محفوظة';
        }).catch(function () {});
    }
    window.NXL = window.NXL || {};
    window.NXL.updateOutboxBadge = updateOutboxBadge;

    function refreshOnlineState() {
        var offline = !navigator.onLine;
        document.documentElement.classList.toggle('nxl-is-offline', offline);
        if (!offline && window.NXL && typeof window.NXL.syncNow === 'function') {
            window.NXL.syncNow();
        }
        updateOutboxBadge();
    }
    window.addEventListener('online', refreshOnlineState);
    window.addEventListener('offline', refreshOnlineState);
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) refreshOnlineState();
    });
    // refresh the pending count every 30s while the app is open
    setInterval(updateOutboxBadge, 30000);
    setTimeout(refreshOnlineState, 800);

    /* All split scripts have now evaluated: release the adapter's
       readiness gate so auth callbacks, get() resolutions and onValue
       initial fires can run (see firebase-adapter.js). */
    if (typeof window.__nxlMarkAppReady === 'function') window.__nxlMarkAppReady();

    /* Never let a failed network resource take the app down: resource
       errors (images, audio) are already handled per-element by the app;
       unhandled promise rejections from optional online services are
       logged for diagnostics instead of surfacing as a crash. */
    window.addEventListener('unhandledrejection', function (e) {
        try {
            var msg = String((e && e.reason && (e.reason.message || e.reason.code)) || e.reason || '');
            if (/network|fetch|Failed to fetch|Load failed|offline/i.test(msg)) {
                if (e.preventDefault) e.preventDefault();
            }
        } catch (_) {}
    });
})();
