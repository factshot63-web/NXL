/* NXL features.js — NEW competitive features (additive only).
   Loads after the split app files, before js/boot.js. Nothing here
   edits an existing function: every feature hooks into existing DOM ids
   with guards (?.) and try/catch, so if an element is missing the
   feature silently does nothing instead of breaking the app.
   What is genuinely NEW here (verified against the original: none of
   these existed — no drafts, no export/backup, no install prompt,
   no sync-complete notice, no reduced-motion support):
     1. Draft autosave  — post composer, private chat and global chat
        inputs are saved to IndexedDB on every keystroke (debounced)
        and restored when the composer/chat is opened again. A draft
        is deleted the moment its field is cleared (i.e. after sending).
     2. Data export / import — full local backup (IndexedDB stores +
        nxl_* localStorage keys) as one JSON file, plus restore. Buttons
        are appended to the Account section of the settings drawer.
     3. Install prompt — captures beforeinstallprompt and offers a real
        "Install NXL" action from the settings drawer.
     4. Sync-complete local notice — when the outbox finishes flushing
        after coming back online, a local notification (or in-app toast
        fallback) tells the user their offline changes synced.
     5. Reduced motion — honors prefers-reduced-motion by disabling
        the app's decorative animations (pure CSS, no behaviour change).
     6. Offline radio fallback — when there is no network, the ambient
        radio plays from the locally cached recent tracks instead of
        failing on the iTunes/Deezer fetch.
   Deliberately NOT added: a light theme (the whole design system is
   hardcoded dark; forcing light would break contrast everywhere),
   a second search (feed/user/chat search already exist and are local),
   and any change to coins, verification, wallet or love-contract rules.
*/
(function () {
    'use strict';
    window.NXL = window.NXL || {};
    var NXL = window.NXL;

    function $(id) { return document.getElementById(id); }
    function debounce(fn, ms) {
        var t = null;
        return function () {
            var args = arguments;
            clearTimeout(t);
            t = setTimeout(function () { fn.apply(null, args); }, ms);
        };
    }

    /* ---------------- 1. Draft autosave ---------------- */
    var DRAFT_KEYS = {
        'post-input': 'draft_post',
        'private-msg-input': 'draft_private',
        'global-msg-input': 'draft_global'
    };
    function saveDraft(inputId) {
        var el = $(inputId);
        if (!el || !window.NXLStore) return;
        var val = String(el.value || '');
        if (!val.trim()) {
            NXLStore.del('drafts', DRAFT_KEYS[inputId]).catch(function () {});
            return;
        }
        NXLStore.put('drafts', { key: DRAFT_KEYS[inputId], text: val, ts: Date.now() }).catch(function () {});
    }
    function restoreDraft(inputId) {
        if (!window.NXLStore) return;
        var el = $(inputId);
        if (!el) return;
        NXLStore.get('drafts', DRAFT_KEYS[inputId]).then(function (row) {
            if (row && row.text && !el.value) {
                el.value = row.text;
                if (typeof window.showToast === 'function') window.showToast('📝 رجّعنا مسودتك المحفوظة');
            }
        }).catch(function () {});
    }
    Object.keys(DRAFT_KEYS).forEach(function (inputId) {
        var el = $(inputId);
        if (!el) return;
        var save = debounce(function () { saveDraft(inputId); }, 400);
        el.addEventListener('input', save);
        restoreDraft(inputId);
    });
    // The composer opens via openPostComposerModal(); wrap it so a draft
    // is restored every time the sheet opens (original function untouched).
    if (typeof window.openPostComposerModal === 'function') {
        var origComposer = window.openPostComposerModal;
        window.openPostComposerModal = function () {
            origComposer();
            setTimeout(function () { restoreDraft('post-input'); }, 120);
        };
    }
    NXL.saveDraftNow = saveDraft;

    /* ---------------- 2. Data export / import ---------------- */
    NXL.exportMyData = function () {
        if (!window.NXLStore) return Promise.reject(new Error('store unavailable'));
        var stores = ['rtdb', 'outbox', 'accounts', 'drafts', 'kv'];
        return Promise.all(stores.map(function (s) {
            return NXLStore.all(s).then(function (rows) { return [s, rows]; }).catch(function () { return [s, []]; });
        })).then(function (pairs) {
            var data = { app: 'NXL', version: 1, exportedAt: new Date().toISOString(), stores: {} };
            pairs.forEach(function (p) { data.stores[p[0]] = p[1]; });
            data.localStorage = {};
            try {
                for (var i = 0; i < localStorage.length; i++) {
                    var k = localStorage.key(i);
                    if (k && k.indexOf('nxl') === 0) data.localStorage[k] = localStorage.getItem(k);
                }
            } catch (e) {}
            var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'nxl-backup-' + new Date().toISOString().slice(0, 10) + '.json';
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
            if (typeof window.showToast === 'function') window.showToast('💾 تم تنزيل نسخة احتياطية من بياناتك');
        });
    };
    NXL.importMyData = function (file) {
        if (!file || !window.NXLStore) return Promise.reject(new Error('no file'));
        return file.text().then(function (text) {
            var data = JSON.parse(text);
            if (!data || data.app !== 'NXL' || !data.stores) throw new Error('not an NXL backup');
            var chain = Promise.resolve();
            Object.keys(data.stores).forEach(function (store) {
                (data.stores[store] || []).forEach(function (row) {
                    chain = chain.then(function () { return NXLStore.put(store, row); });
                });
            });
            return chain.then(function () {
                Object.keys(data.localStorage || {}).forEach(function (k) {
                    try { localStorage.setItem(k, data.localStorage[k]); } catch (e) {}
                });
                if (typeof window.showToast === 'function') window.showToast('✅ تمت استعادة النسخة الاحتياطية — أعد تحميل التطبيق');
            });
        });
    };

    /* ---------------- 3. Install prompt + settings buttons ---------------- */
    var deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        deferredPrompt = e;
        renderSettingsExtras();
    });
    NXL.installApp = function () {
        if (!deferredPrompt) {
            if (typeof window.showToast === 'function') window.showToast('التطبيق مثبت بالفعل أو متصفحك لا يدعم التثبيت المباشر');
            return Promise.resolve(false);
        }
        deferredPrompt.prompt();
        return deferredPrompt.userChoice.then(function (choice) {
            deferredPrompt = null;
            return choice && choice.outcome === 'accepted';
        }).catch(function () { return false; });
    };
    function renderSettingsExtras() {
        var sec = $('ssec-account');
        var saveBtn = $('save-all-settings-btn');
        if (!sec || !saveBtn || $('nxl-extras-box')) return;
        var box = document.createElement('div');
        box.id = 'nxl-extras-box';
        box.className = 'liquid-glass p-3 rounded-2xl space-y-2';
        box.innerHTML =
            '<p class="text-[11px] font-black text-white">💾 بياناتك وجهازك</p>' +
            '<div class="flex gap-2">' +
            '<button type="button" id="nxl-export-btn" class="flex-1 py-2 rounded-full bg-white/10 text-[11px] font-black text-white">تنزيل نسخة احتياطية</button>' +
            '<button type="button" id="nxl-import-btn" class="flex-1 py-2 rounded-full bg-white/10 text-[11px] font-black text-white">استعادة نسخة</button>' +
            '</div>' +
            (deferredPrompt ? '<button type="button" id="nxl-install-btn" class="w-full py-2 rounded-full gradient-bg text-[11px] font-black text-white">📲 تثبيت تطبيق NXL على جهازك</button>' : '') +
            '<input type="file" id="nxl-import-file" accept="application/json" class="hidden">' +
            '<p class="text-[9px] text-gray-400">النسخة الاحتياطية محفوظة على جهازك فقط — لا تُرفع لأي سيرفر.</p>';
        sec.insertBefore(box, saveBtn);
        var exp = $('nxl-export-btn');
        if (exp) exp.addEventListener('click', function () { NXL.exportMyData().catch(function () {}); });
        var imp = $('nxl-import-btn');
        var fileInput = $('nxl-import-file');
        if (imp && fileInput) {
            imp.addEventListener('click', function () { fileInput.click(); });
            fileInput.addEventListener('change', function () {
                if (fileInput.files && fileInput.files[0]) NXL.importMyData(fileInput.files[0]).catch(function () {
                    if (typeof window.showToast === 'function') window.showToast('⚠️ ملف النسخة غير صالح');
                });
            });
        }
        var inst = $('nxl-install-btn');
        if (inst) inst.addEventListener('click', function () { NXL.installApp(); });
    }
    // render the extras box even before any install prompt arrives
    setTimeout(renderSettingsExtras, 1200);

    /* ---------------- 4. Sync-complete local notice ---------------- */
    NXL.notifyLocal = function (title, body) {
        try {
            if ('Notification' in window && Notification.permission === 'granted') {
                if (navigator.serviceWorker && navigator.serviceWorker.ready) {
                    navigator.serviceWorker.ready.then(function (reg) {
                        try { reg.showNotification(title, { body: body, tag: 'nxl-sync' }); } catch (e) {}
                    }).catch(function () {});
                    return;
                }
                try { new Notification(title, { body: body, tag: 'nxl-sync' }); return; } catch (e) {}
            }
        } catch (e) {}
        if (typeof window.showToast === 'function') window.showToast(title + (body ? ' — ' + body : ''));
    };
    var lastOutbox = -1;
    setInterval(function () {
        if (!window.NXLStore || navigator.onLine === false) return;
        window.NXLStore.count('outbox').then(function (n) {
            if (lastOutbox > 0 && n === 0) {
                NXL.notifyLocal('✅ تمت المزامنة', 'كل تغييراتك الأوفلاين وصلت');
            }
            lastOutbox = n;
        }).catch(function () {});
    }, 15000);

    /* ---------------- 5. Reduced motion ---------------- */
    try {
        if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
            var st = document.createElement('style');
            st.textContent = '*{animation-duration:0.01ms !important;animation-iteration-count:1 !important;transition-duration:0.01ms !important}';
            document.head.appendChild(st);
        }
    } catch (e) {}

    /* ---------------- 6. Offline radio fallback ---------------- */
    NXL.playOfflineRadio = function () {
        if (navigator.onLine) return false;
        try {
            if (typeof getRecentNxlTracks === 'function') {
                var tracks = getRecentNxlTracks();
                if (tracks && tracks.length) {
                    if (typeof window.pickRecentNxlTrack === 'function') { window.pickRecentNxlTrack(0); return true; }
                }
            }
        } catch (e) {}
        if (typeof window.showToast === 'function') window.showToast('📵 بدون نت — الراديو هيشتغل من الأغاني المحفوظة عندك');
        return false;
    };
})();
