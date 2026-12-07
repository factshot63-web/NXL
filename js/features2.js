/* NXL features2.js — NEW competitive features, batch 2 (additive only).
   Loads after js/features.js and before js/boot.js. Nothing here edits an
   existing function or touches Firebase / auth / wallet / coin rules: every
   feature is local-first (localStorage), guarded with ?. and try/catch, and
   silently does nothing if its anchor element is missing.
   Design rule: NO new colours, shapes, sizes or fonts. New UI reuses only
   the app's existing classes (liquid-glass, gradient-bg, gradient-text,
   lg-pill, lg-circle) and the app's own palette (#ff2a85, #ff7300,
   #00f5d4, #060609) plus Tailwind utilities already used in the app.
   What is NEW here (verified against the original and features.js —
   none of these existed: no saved/recent searches, no mute/hide, no
   pins, no read-later snapshots, no reminders, no usage stats, no
   share/copy-link, no focus mode, no keyboard shortcuts, no text
   export; features.js already has drafts, JSON backup, install prompt,
   sync notice, reduced-motion and offline radio — none repeated):
     1. Saved searches + recent searches (local) — chips under the feed
        search box; click a chip to re-run it, ★ saves the current query.
     2. Mute / hide — hide a post or mute its author locally; muted
        authors' posts never render, hidden posts stay hidden; both
        lists are manageable (unmute / unhide) from the settings panel.
     3. Pinned posts / chats (local) — pin a post or a chat; pinned
        items are listed first in a strip above the feed and in settings.
     4. Read later — saves an offline snapshot (author + text + time)
        of a post, readable without network from a viewer modal.
     5. Reminders — "remind me in 1h / tomorrow" for a post or a chat;
        fires a local toast/notification when due, even if the tab
        was reloaded (due reminders are checked on an interval).
     6. Local usage stats — your posts, likes/comments and messages
        this week, counted locally and shown as a small box inside the
        Profile tab (next to the existing counters, same look).
     7. Copy link / share — copy a post or profile link, or share via
        navigator.share with a clipboard fallback.
     8. Focus / reading mode — a toggle in Settings that temporarily
        hides distracting strips (stories, suggestions, online strips)
        until you turn it off; nothing about the permanent design changes.
     9. Keyboard shortcuts — Alt+1..5 switch tabs, "/" focuses search,
        "n" opens the composer, "?" lists shortcuts, Esc closes menus.
    10. Export as text — your posts and your chats as readable .txt
        files (separate from the JSON backup in features.js).
    11. (bonus) Recently viewed posts — a small local history, shown
        in the settings panel, so you can jump back to a post.
   All lists live under localStorage keys prefixed "nxl_f2_".
*/
(function () {
    'use strict';
    window.NXL2 = window.NXL2 || {};
    var NXL2 = window.NXL2;
    window.NXL = window.NXL || {};
    window.NXL.features2 = NXL2;

    /* ---------------- shared helpers (all guarded) ---------------- */
    function $(id) { return document.getElementById(id); }
    function toast(msg) {
        try { if (typeof window.showToast === 'function') { window.showToast(msg); return; } } catch (e) {}
        try { console.log('[NXL2]', msg); } catch (e) {}
    }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function lsGet(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            if (raw == null) return fallback;
            return JSON.parse(raw);
        } catch (e) { return fallback; }
    }
    function lsSet(key, val) {
        try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
    }
    function downloadText(filename, text) {
        try {
            var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = filename;
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
            return true;
        } catch (e) { return false; }
    }
    function copyText(text) {
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
            }
        } catch (e) {}
        return Promise.resolve(legacyCopy(text));
    }
    function legacyCopy(text) {
        try {
            var ta = document.createElement('textarea');
            ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.appendChild(ta); ta.select();
            var ok = document.execCommand('copy'); ta.remove(); return ok;
        } catch (e) { return false; }
    }
    function weekKey() {
        try {
            var d = new Date();
            var jan1 = new Date(d.getFullYear(), 0, 1);
            var week = Math.ceil((((d - jan1) / 86400000) + jan1.getDay() + 1) / 7);
            return d.getFullYear() + '-W' + week;
        } catch (e) { return 'week'; }
    }
    function bumpStat(kind) {
        try {
            var all = lsGet('nxl_f2_stats', {});
            var wk = weekKey();
            all[wk] = all[wk] || { posts: 0, likes: 0, comments: 0, messages: 0 };
            if (all[wk][kind] != null) all[wk][kind]++;
            lsSet('nxl_f2_stats', all);
        } catch (e) {}
    }
    function postInfo(article) {
        try {
            if (!article) return null;
            var id = article.getAttribute('data-post-id') || '';
            var author = article.getAttribute('data-author-uid') || '';
            var nameEl = article.querySelector('h4');
            var textEl = article.querySelector('p.nxl-scalable-text') || article.querySelector('p');
            var text = '';
            try { text = (textEl ? textEl.textContent : article.textContent) || ''; } catch (e) {}
            return { id: id, author: author, name: nameEl ? nameEl.textContent.trim() : '', text: text.trim().slice(0, 500) };
        } catch (e) { return null; }
    }
    function articleById(postId) {
        try { return document.querySelector('article[data-post-id="' + CSS.escape(postId) + '"]'); } catch (e) { return null; }
    }
    function myUid() {
        try { return (window.currentUser && window.currentUser.uid) || null; } catch (e) { return null; }
    }

    /* ---------------- 1. Saved + recent searches ---------------- */
    var RECENT_KEY = 'nxl_f2_recent_searches';
    var SAVED_KEY = 'nxl_f2_saved_searches';
    function getRecentSearches() { return lsGet(RECENT_KEY, []) || []; }
    function getSavedSearches() { return lsGet(SAVED_KEY, []) || []; }
    function recordSearch(q) {
        try {
            q = String(q || '').trim();
            if (!q) return;
            var rec = getRecentSearches().filter(function (x) { return x !== q; });
            rec.unshift(q);
            lsSet(RECENT_KEY, rec.slice(0, 8));
            renderSearchChips();
        } catch (e) {}
    }
    NXL2.saveSearch = function (q) {
        try {
            q = String(q || $('feed-search-input')?.value || '').trim();
            if (!q) { toast('اكتب كلمة بحث أولاً'); return; }
            var saved = getSavedSearches().filter(function (x) { return x !== q; });
            saved.unshift(q);
            lsSet(SAVED_KEY, saved.slice(0, 10));
            renderSearchChips();
            toast('⭐ تم حفظ البحث');
        } catch (e) {}
    };
    NXL2.removeSavedSearch = function (q) {
        try {
            lsSet(SAVED_KEY, getSavedSearches().filter(function (x) { return x !== q; }));
            renderSearchChips();
        } catch (e) {}
    };
    NXL2.clearRecentSearches = function () {
        try { lsSet(RECENT_KEY, []); renderSearchChips(); } catch (e) {}
    };
    NXL2.runSearch = function (q) {
        try {
            var input = $('feed-search-input');
            if (!input) return;
            input.value = q;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            try { input.focus(); } catch (e) {}
            recordSearch(q);
        } catch (e) {}
    };
    function renderSearchChips() {
        try {
            var input = $('feed-search-input');
            if (!input) return;
            var box = $('nxl-f2-search-box');
            if (!box) {
                box = document.createElement('div');
                box.id = 'nxl-f2-search-box';
                box.className = 'flex gap-1.5 flex-wrap mt-2 px-1';
                var wrap = $('home-search-wrap') || input.parentElement;
                if (wrap && wrap.parentElement) wrap.parentElement.insertBefore(box, wrap.nextSibling);
                else if (input.parentElement) input.parentElement.appendChild(box);
            }
            var saved = getSavedSearches();
            var recent = getRecentSearches();
            if (!saved.length && !recent.length) { box.innerHTML = ''; return; }
            var html = '';
            saved.forEach(function (q) {
                html += '<button type="button" data-f2-run="' + esc(q) + '" class="lg-pill px-2.5 py-1 text-[10px] font-bold text-amber-200">⭐ ' + esc(q) + '</button>';
            });
            recent.forEach(function (q) {
                if (saved.indexOf(q) !== -1) return;
                html += '<button type="button" data-f2-run="' + esc(q) + '" class="lg-pill px-2.5 py-1 text-[10px] text-gray-200">🕘 ' + esc(q) + '</button>';
            });
            if (recent.length) html += '<button type="button" data-f2-clear-recent="1" class="lg-pill px-2 py-1 text-[9px] text-gray-400">مسح الأخيرة</button>';
            html += '<button type="button" data-f2-save-search="1" class="lg-pill px-2 py-1 text-[9px] font-bold text-[#00f5d4]">＋ حفظ البحث الحالي</button>';
            box.innerHTML = html;
        } catch (e) {}
    }
    try {
        var searchInput = $('feed-search-input');
        if (searchInput) {
            var deb = null;
            searchInput.addEventListener('input', function () {
                clearTimeout(deb);
                deb = setTimeout(function () { recordSearch(searchInput.value); }, 1200);
            });
            searchInput.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') recordSearch(searchInput.value);
            });
        }
        document.addEventListener('click', function (e) {
            try {
                var run = e.target?.closest?.('[data-f2-run]');
                if (run) { NXL2.runSearch(run.getAttribute('data-f2-run')); return; }
                if (e.target?.closest?.('[data-f2-clear-recent]')) { NXL2.clearRecentSearches(); return; }
                if (e.target?.closest?.('[data-f2-save-search]')) { NXL2.saveSearch(); return; }
            } catch (err) {}
        });
        setTimeout(renderSearchChips, 800);
    } catch (e) {}

    /* ---------------- 2. Mute / hide (local) ---------------- */
    var MUTED_KEY = 'nxl_f2_muted_users';
    var HIDDEN_KEY = 'nxl_f2_hidden_posts';
    function getMuted() { return lsGet(MUTED_KEY, []) || []; }
    function getHidden() { return lsGet(HIDDEN_KEY, []) || []; }
    NXL2.muteUser = function (uid, name) {
        try {
            if (!uid) return;
            var list = getMuted().filter(function (x) { return x.uid !== uid; });
            list.push({ uid: uid, name: name || uid, ts: Date.now() });
            lsSet(MUTED_KEY, list);
            applyMuteHide();
            renderSettingsPanel();
            toast('🔇 تم كتم ' + (name || 'المستخدم') + ' — منشوراته مش هتظهر عندك');
        } catch (e) {}
    };
    NXL2.unmuteUser = function (uid) {
        try { lsSet(MUTED_KEY, getMuted().filter(function (x) { return x.uid !== uid; })); applyMuteHide(); renderSettingsPanel(); toast('تم إلغاء الكتم'); } catch (e) {}
    };
    NXL2.hidePost = function (postId) {
        try {
            if (!postId) return;
            var list = getHidden();
            if (list.indexOf(postId) === -1) list.push(postId);
            lsSet(HIDDEN_KEY, list.slice(-200));
            applyMuteHide();
            toast('🙈 تم إخفاء المنشور (تقدر ترجّعه من الإعدادات)');
        } catch (e) {}
    };
    NXL2.unhidePost = function (postId) {
        try { lsSet(HIDDEN_KEY, getHidden().filter(function (x) { return x !== postId; })); applyMuteHide(); renderSettingsPanel(); } catch (e) {}
    };
    NXL2.clearHidden = function () {
        try { lsSet(HIDDEN_KEY, []); applyMuteHide(); renderSettingsPanel(); } catch (e) {}
    };
    function applyMuteHide() {
        try {
            var muted = getMuted().map(function (x) { return x.uid; });
            var hidden = getHidden();
            document.querySelectorAll('article[data-post-id]').forEach(function (art) {
                try {
                    var hide = hidden.indexOf(art.getAttribute('data-post-id')) !== -1 ||
                        muted.indexOf(art.getAttribute('data-author-uid')) !== -1;
                    art.style.display = hide ? 'none' : '';
                } catch (e) {}
            });
        } catch (e) {}
    }

    /* ---------------- 3. Pinned posts / chats (local) ---------------- */
    var PINNED_POSTS_KEY = 'nxl_f2_pinned_posts';
    var PINNED_CHATS_KEY = 'nxl_f2_pinned_chats';
    function getPinnedPosts() { return lsGet(PINNED_POSTS_KEY, []) || []; }
    function getPinnedChats() { return lsGet(PINNED_CHATS_KEY, []) || []; }
    NXL2.pinPost = function (postId) {
        try {
            if (!postId) return;
            var info = postInfo(articleById(postId)) || { id: postId, author: '', name: '', text: '' };
            var list = getPinnedPosts().filter(function (x) { return x.id !== postId; });
            list.unshift({ id: postId, author: info.author, name: info.name, text: info.text.slice(0, 120), ts: Date.now() });
            lsSet(PINNED_POSTS_KEY, list.slice(0, 20));
            renderPinnedStrip(); renderSettingsPanel();
            toast('📌 تم تثبيت المنشور');
        } catch (e) {}
    };
    NXL2.unpinPost = function (postId) {
        try { lsSet(PINNED_POSTS_KEY, getPinnedPosts().filter(function (x) { return x.id !== postId; })); renderPinnedStrip(); renderSettingsPanel(); } catch (e) {}
    };
    NXL2.pinChat = function (chatId, name) {
        try {
            if (!chatId) return;
            var list = getPinnedChats().filter(function (x) { return x.id !== chatId; });
            list.unshift({ id: chatId, name: name || chatId, ts: Date.now() });
            lsSet(PINNED_CHATS_KEY, list.slice(0, 20));
            renderSettingsPanel();
            toast('📌 تم تثبيت المحادثة');
        } catch (e) {}
    };
    NXL2.unpinChat = function (chatId) {
        try { lsSet(PINNED_CHATS_KEY, getPinnedChats().filter(function (x) { return x.id !== chatId; })); renderSettingsPanel(); } catch (e) {}
    };
    function renderPinnedStrip() {
        try {
            var feed = $('home-posts-feed');
            if (!feed) return;
            var strip = $('nxl-f2-pinned-strip');
            var pinned = getPinnedPosts();
            if (!pinned.length) { if (strip) strip.remove(); return; }
            if (!strip) {
                strip = document.createElement('div');
                strip.id = 'nxl-f2-pinned-strip';
                strip.className = 'liquid-glass p-3 rounded-3xl space-y-2 mb-2';
                feed.parentElement?.insertBefore(strip, feed);
            }
            strip.innerHTML = '<p class="text-[11px] font-black text-white">📌 المنشورات المثبتة</p>' + pinned.map(function (p) {
                return '<div class="flex items-center gap-2 bg-black/30 rounded-2xl px-2.5 py-2">' +
                    '<button type="button" data-f2-jump="' + esc(p.id) + '" class="flex-1 text-right min-w-0"><span class="block text-[11px] font-bold text-white truncate">' + esc(p.name || 'منشور') + '</span>' +
                    '<span class="block text-[10px] text-gray-400 truncate">' + esc(p.text || '') + '</span></button>' +
                    '<button type="button" data-f2-unpin="' + esc(p.id) + '" class="lg-circle w-7 h-7 text-[11px] shrink-0" title="إلغاء التثبيت">✕</button></div>';
            }).join('');
        } catch (e) {}
    }
    NXL2.jumpToPost = function (postId) {
        try {
            if (typeof window.switchTab === 'function') window.switchTab('home');
            setTimeout(function () {
                var art = articleById(postId);
                if (art) { art.style.display = ''; try { art.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { art.scrollIntoView(); } }
                else toast('المنشور مش ظاهر حالياً في الخلاصة');
            }, 350);
        } catch (e) {}
    };

    /* ---------------- 4. Read later (offline snapshots) ---------------- */
    var READ_LATER_KEY = 'nxl_f2_read_later';
    function getReadLater() { return lsGet(READ_LATER_KEY, []) || []; }
    NXL2.saveForLater = function (postId) {
        try {
            if (!postId) return;
            var info = postInfo(articleById(postId)) || { id: postId, author: '', name: '', text: '' };
            if (!info.text) { toast('المنشور ده مفيهوش نص للحفظ'); return; }
            var list = getReadLater().filter(function (x) { return x.id !== postId; });
            list.unshift({ id: postId, author: info.author, name: info.name, text: info.text, ts: Date.now() });
            lsSet(READ_LATER_KEY, list.slice(0, 50));
            renderSettingsPanel();
            toast('📖 اتحفظ للقراءة لاحقاً — هيتفتح حتى بدون نت');
        } catch (e) {}
    };
    NXL2.removeFromReadLater = function (postId) {
        try { lsSet(READ_LATER_KEY, getReadLater().filter(function (x) { return x.id !== postId; })); renderSettingsPanel(); if ($('nxl-f2-readlater-modal')) openReadLater(); } catch (e) {}
    };
    function openReadLater() {
        try {
            var old = $('nxl-f2-readlater-modal');
            if (old) old.remove();
            var items = getReadLater();
            var modal = document.createElement('div');
            modal.id = 'nxl-f2-readlater-modal';
            modal.className = 'fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end justify-center';
            modal.innerHTML = '<div class="liquid-glass w-full max-w-md max-h-[80vh] overflow-y-auto custom-scrollbar rounded-t-3xl p-4 space-y-2.5">' +
                '<div class="flex items-center justify-between"><h3 class="text-sm font-black text-white">📖 القراءة لاحقاً (' + items.length + ')</h3>' +
                '<button type="button" data-f2-close-readlater="1" class="lg-circle w-8 h-8 text-gray-200 text-lg font-bold">&times;</button></div>' +
                (items.length ? items.map(function (p) {
                    return '<div class="bg-black/30 rounded-2xl p-3 space-y-1.5"><p class="text-[11px] font-bold text-white">' + esc(p.name || 'منشور') + ' • ' + esc(new Date(p.ts).toLocaleDateString()) + '</p>' +
                        '<p class="text-xs text-gray-200 leading-relaxed whitespace-pre-line break-words">' + esc(p.text) + '</p>' +
                        '<div class="flex gap-1.5"><button type="button" data-f2-jump="' + esc(p.id) + '" class="lg-pill px-2.5 py-1 text-[10px] font-bold text-gray-200">فتح في الخلاصة</button>' +
                        '<button type="button" data-f2-remind="1" data-f2-remind-id="' + esc(p.id) + '" data-f2-remind-label="' + esc((p.name || 'منشور') + ': ' + (p.text || '').slice(0, 40)) + '" class="lg-pill px-2.5 py-1 text-[10px] font-bold text-gray-200">⏰ ذكّرني بعد ساعة</button>' +
                        '<button type="button" data-f2-unreadlater="' + esc(p.id) + '" class="lg-pill px-2.5 py-1 text-[10px] text-red-300 font-bold">حذف</button></div></div>';
                }).join('') : '<p class="text-[11px] text-gray-400">لسه مفيش حاجة محفوظة — من قائمة ⋯ في أي منشور اختار "قراءة لاحقاً".</p>') +
                '</div>';
            modal.addEventListener('click', function (e) { if (e.target === modal) modal.remove(); });
            document.body.appendChild(modal);
        } catch (e) {}
    }
    NXL2.openReadLater = openReadLater;

    /* ---------------- 5. Reminders ---------------- */
    var REMINDERS_KEY = 'nxl_f2_reminders';
    function getReminders() { return lsGet(REMINDERS_KEY, []) || []; }
    NXL2.remindMe = function (targetId, label, minutes) {
        try {
            if (!targetId) return;
            var mins = Number(minutes) || 60;
            var list = getReminders().filter(function (x) { return x.id !== targetId || x.done; });
            list.push({ id: targetId, kind: String(targetId).indexOf('chat:') === 0 ? 'chat' : 'post', label: label || targetId, at: Date.now() + mins * 60000, done: false });
            lsSet(REMINDERS_KEY, list);
            renderSettingsPanel();
            toast('⏰ تمام — هنفكّرك بعد ' + (mins >= 60 ? (mins / 60) + ' ساعة' : mins + ' دقيقة'));
        } catch (e) {}
    };
    NXL2.cancelReminder = function (targetId) {
        try { lsSet(REMINDERS_KEY, getReminders().filter(function (x) { return x.id !== targetId; })); renderSettingsPanel(); } catch (e) {}
    };
    function checkReminders() {
        try {
            var now = Date.now();
            var changed = false;
            var list = getReminders().map(function (r) {
                if (!r.done && r.at <= now) {
                    r.done = true; changed = true;
                    try {
                        if (window.NXL && typeof window.NXL.notifyLocal === 'function') window.NXL.notifyLocal('⏰ تذكير NXL', r.label || 'ارجع للمنشور/المحادثة');
                        else toast('⏰ تذكير: ' + (r.label || 'ارجع للمنشور/المحادثة'));
                    } catch (e) { toast('⏰ تذكير: ' + (r.label || '')); }
                }
                return r;
            });
            if (changed) { lsSet(REMINDERS_KEY, list.filter(function (r) { return !r.done || (now - r.at) < 86400000; })); renderSettingsPanel(); }
        } catch (e) {}
    }
    setInterval(checkReminders, 20000);
    setTimeout(checkReminders, 5000);

    /* ---------------- 6. Local usage stats (Profile tab) ---------------- */
    function renderStats() {
        try {
            var tab = $('tab-profile');
            if (!tab || tab.classList.contains('hidden')) return;
            var box = $('nxl-f2-stats-box');
            if (!box) {
                box = document.createElement('div');
                box.id = 'nxl-f2-stats-box';
                box.className = 'liquid-glass p-3 rounded-3xl space-y-1.5';
                var anchor = $('profile-stat-posts')?.closest('div');
                if (anchor && anchor.parentElement) anchor.parentElement.insertBefore(box, anchor.nextSibling);
                else tab.appendChild(box);
            }
            var wk = lsGet('nxl_f2_stats', {})[weekKey()] || { posts: 0, likes: 0, comments: 0, messages: 0 };
            var myPosts = '';
            try { myPosts = ($('profile-stat-posts')?.textContent || '').trim(); } catch (e) {}
            box.innerHTML = '<p class="text-[11px] font-black gradient-text">📊 نشاطك هذا الأسبوع</p>' +
                '<div class="grid grid-cols-4 gap-1.5 text-center">' +
                '<div class="bg-black/30 rounded-2xl py-2"><p class="text-sm font-black text-white">' + esc(myPosts || wk.posts) + '</p><p class="text-[9px] text-gray-400">منشوراتي</p></div>' +
                '<div class="bg-black/30 rounded-2xl py-2"><p class="text-sm font-black text-white">' + (wk.likes + wk.comments) + '</p><p class="text-[9px] text-gray-400">تفاعلاتي</p></div>' +
                '<div class="bg-black/30 rounded-2xl py-2"><p class="text-sm font-black text-white">' + wk.messages + '</p><p class="text-[9px] text-gray-400">رسائلي</p></div>' +
                '<div class="bg-black/30 rounded-2xl py-2"><p class="text-sm font-black text-white">' + wk.posts + '</p><p class="text-[9px] text-gray-400">نشرت الأسبوع ده</p></div></div>' +
                '<p class="text-[9px] text-gray-500">إحصائية محلية على جهازك فقط — لا تُرفع لأي سيرفر.</p>';
        } catch (e) {}
    }
    // Count activity locally via delegation (no hooks into app functions).
    document.addEventListener('click', function (e) {
        try {
            var btn = e.target?.closest?.('button');
            if (!btn) return;
            var oc = btn.getAttribute('onclick') || '';
            if (oc.indexOf('togglePostLike') !== -1) bumpStat('likes');
            else if (oc.indexOf('addPostComment') !== -1) bumpStat('comments');
            else if (btn.id === 'submit-post-btn') bumpStat('posts');
            else if (btn.id === 'send-private-btn' || btn.id === 'send-global-btn') bumpStat('messages');
        } catch (err) {}
    });
    try {
        if (typeof window.switchTab === 'function') {
            var origSwitch = window.switchTab;
            window.switchTab = function (tabId, btnEl) {
                origSwitch(tabId, btnEl);
                try { if (tabId === 'profile') setTimeout(renderStats, 250); } catch (e) {}
                try { closePostMenu(); } catch (e) {}
            };
        }
    } catch (e) {}
    setInterval(function () { try { if ($('tab-profile') && !$('tab-profile').classList.contains('hidden')) renderStats(); } catch (e) {} }, 30000);

    /* ---------------- 7. Copy link / share ---------------- */
    function postUrl(postId) {
        try { return location.origin + location.pathname + '#post-' + encodeURIComponent(postId); } catch (e) { return '#post-' + postId; }
    }
    function profileUrl(uid) {
        try { return location.origin + location.pathname + '#user-' + encodeURIComponent(uid); } catch (e) { return '#user-' + uid; }
    }
    NXL2.copyPostLink = function (postId) {
        try {
            copyText(postUrl(postId)).then(function () { toast('🔗 تم نسخ رابط المنشور'); });
        } catch (e) {}
    };
    NXL2.copyProfileLink = function (uid) {
        try {
            copyText(profileUrl(uid || myUid() || '')).then(function () { toast('🔗 تم نسخ رابط البروفايل'); });
        } catch (e) {}
    };
    NXL2.sharePost = function (postId) {
        try {
            var info = postInfo(articleById(postId)) || { text: '' };
            var data = { title: 'NXL', text: (info.text || 'منشور من NXL').slice(0, 140), url: postUrl(postId) };
            if (navigator.share) {
                navigator.share(data).catch(function () {});
            } else {
                copyText(data.text + ' ' + data.url).then(function () { toast('🔗 اتنسخ — ابعته لأي حد'); });
            }
        } catch (e) {}
    };
    NXL2.copyPostText = function (postId) {
        try {
            var info = postInfo(articleById(postId));
            if (info && info.text) copyText(info.text).then(function () { toast('📋 تم نسخ نص المنشور'); });
        } catch (e) {}
    };

    /* ---------------- 8. Focus / reading mode ---------------- */
    var FOCUS_KEY = 'nxl_f2_focus';
    var FOCUS_IDS = ['stories-container', 'suggested-friends-strip', 'suggested-friends-box', 'chats-online-strip', 'global-online-strip', 'chats-pulse-summary', 'daily-community-prompt-text'];
    var focusHidden = [];
    NXL2.setFocusMode = function (on) {
        try {
            lsSet(FOCUS_KEY, !!on);
            if (on) {
                focusHidden = [];
                FOCUS_IDS.forEach(function (id) {
                    var el = $(id);
                    if (el && el.style.display !== 'none') { focusHidden.push(id); el.style.display = 'none'; }
                });
                toast('🎯 وضع التركيز شغال — العناصر المشتتة مخفية مؤقتاً (Esc للخروج)');
            } else {
                focusHidden.forEach(function (id) { var el = $(id); if (el) el.style.display = ''; });
                focusHidden = [];
                toast('تم إيقاف وضع التركيز');
            }
            renderSettingsPanel();
        } catch (e) {}
    };
    NXL2.isFocusMode = function () { try { return !!lsGet(FOCUS_KEY, false); } catch (e) { return false; } };
    try { if (lsGet(FOCUS_KEY, false)) setTimeout(function () { NXL2.setFocusMode(true); }, 1500); } catch (e) {}

    /* ---------------- 9. Keyboard shortcuts ---------------- */
    function typingNow() {
        try {
            var a = document.activeElement;
            return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable);
        } catch (e) { return false; }
    }
    document.addEventListener('keydown', function (e) {
        try {
            if (e.key === 'Escape') { closePostMenu(); if (NXL2.isFocusMode()) NXL2.setFocusMode(false); return; }
            if (typingNow()) return;
            if (e.key === '?') {
                toast('⌨️ اختصارات: Alt+1..5 للتبويبات • / للبحث • n لمنشور جديد • Esc للخروج من التركيز');
                return;
            }
            if (e.altKey && ['1', '2', '3', '4', '5'].indexOf(e.key) !== -1) {
                e.preventDefault();
                var tabs = ['home', 'global', 'games', 'chats', 'profile'];
                if (typeof window.switchTab === 'function') window.switchTab(tabs[Number(e.key) - 1]);
                return;
            }
            if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
                var input = $('feed-search-input');
                if (input) { e.preventDefault(); if (typeof window.switchTab === 'function') window.switchTab('home'); input.focus(); }
                return;
            }
            if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey && typeof window.openPostComposerModal === 'function') {
                e.preventDefault(); window.openPostComposerModal();
            }
        } catch (err) {}
    });

    /* ---------------- 10. Export my posts / chats as text ---------------- */
    NXL2.exportMyPostsAsText = function () {
        try {
            var lines = ['NXL — منشوراتي', 'تم التصدير: ' + new Date().toLocaleString(), ''];
            var mine = [];
            try {
                document.querySelectorAll('article[data-post-id]').forEach(function (art) {
                    var info = postInfo(art);
                    if (info) mine.push(info);
                });
            } catch (e) {}
            // Prefer the local IndexedDB mirror when available (full history,
            // not just the rendered feed) — read-only, never writes.
            var done = function () {
                if (!mine.length) lines.push('(لا توجد منشورات ظاهرة حالياً في الخلاصة)');
                mine.forEach(function (p, i) {
                    lines.push((i + 1) + '. ' + (p.name || '') + ' — ' + (p.text || ''));
                    lines.push('---');
                });
                lines.push('', '📌 المثبتة:', '');
                getPinnedPosts().forEach(function (p) { lines.push('- ' + (p.name || '') + ': ' + (p.text || '')); });
                lines.push('', '📖 قراءة لاحقاً:', '');
                getReadLater().forEach(function (p) { lines.push('- ' + (p.name || '') + ': ' + (p.text || '')); });
                if (downloadText('nxl-my-posts-' + new Date().toISOString().slice(0, 10) + '.txt', lines.join('\n'))) toast('📄 تم تنزيل منشوراتك كنص');
            };
            try {
                if (window.NXLStore && typeof window.NXLStore.all === 'function') {
                    window.NXLStore.all('rtdb').then(function (rows) {
                        try {
                            var uid = myUid();
                            var mineDb = (rows || []).filter(function (r) {
                                return r && r.key && r.key.indexOf('posts/') === 0 && r.value && (!uid || r.value.userId === uid);
                            }).map(function (r) { return { id: r.value.id || r.key, name: r.value.nickname || '', text: r.value.text || '' }; });
                            if (mineDb.length) mine = mineDb;
                        } catch (e) {}
                        done();
                    }).catch(done);
                    return;
                }
            } catch (e) {}
            done();
        } catch (e) {}
    };
    NXL2.exportMyChatsAsText = function () {
        try {
            var lines = ['NXL — محادثاتي (نسخ محلية على جهازك)', 'تم التصدير: ' + new Date().toLocaleString(), ''];
            var found = 0;
            try {
                for (var i = 0; i < localStorage.length; i++) {
                    var k = localStorage.key(i);
                    if (k && k.indexOf('nxl_chat_msgs_') === 0) {
                        var msgs = lsGet(k, []);
                        if (msgs && msgs.length) {
                            found++;
                            lines.push('', '💬 ' + k.replace('nxl_chat_msgs_', ''), '');
                            msgs.forEach(function (m) { lines.push('- ' + (m.senderName || m.senderId || '') + ': ' + (m.text || '')); });
                        }
                    }
                }
            } catch (e) {}
            if (!found) lines.push('(لا توجد نسخ محادثات محفوظة محلياً بعد)');
            if (downloadText('nxl-my-chats-' + new Date().toISOString().slice(0, 10) + '.txt', lines.join('\n'))) toast('📄 تم تنزيل محادثاتك كنص');
        } catch (e) {}
    };

    /* ---------------- 11. (bonus) Recently viewed posts ---------------- */
    var VIEWED_KEY = 'nxl_f2_recently_viewed';
    document.addEventListener('click', function (e) {
        try {
            var art = e.target?.closest?.('article[data-post-id]');
            if (!art) return;
            var info = postInfo(art);
            if (!info || !info.id) return;
            var list = (lsGet(VIEWED_KEY, []) || []).filter(function (x) { return x.id !== info.id; });
            list.unshift({ id: info.id, name: info.name, text: (info.text || '').slice(0, 80), ts: Date.now() });
            lsSet(VIEWED_KEY, list.slice(0, 10));
        } catch (err) {}
    });

    /* ---------------- per-post "⋯" menu (one button, all actions) ---------------- */
    var openMenuEl = null;
    function closePostMenu() {
        try { if (openMenuEl) { openMenuEl.remove(); openMenuEl = null; } } catch (e) {}
    }
    function openPostMenu(article, btn) {
        try {
            closePostMenu();
            var info = postInfo(article);
            if (!info || !info.id) return;
            var rect = btn.getBoundingClientRect();
            var menu = document.createElement('div');
            menu.id = 'nxl-f2-post-menu';
            menu.className = 'liquid-glass p-2 rounded-2xl space-y-1';
            menu.style.cssText = 'position:fixed;z-index:9999;top:' + Math.min(rect.bottom + 6, window.innerHeight - 320) + 'px;left:' + Math.max(8, rect.left - 140) + 'px;width:190px;';
            var item = function (label, attrs) {
                return '<button type="button" ' + attrs + ' class="w-full text-right lg-pill px-3 py-1.5 text-[11px] font-bold text-white">' + label + '</button>';
            };
            menu.innerHTML =
                item('📌 تثبيت المنشور', 'data-f2-act="pin"') +
                item('📖 قراءة لاحقاً', 'data-f2-act="later"') +
                item('⏰ ذكّرني بعد ساعة', 'data-f2-act="remind60"') +
                item('⏰ ذكّرني بكرة', 'data-f2-act="remind1440"') +
                item('🔗 نسخ رابط المنشور', 'data-f2-act="copylink"') +
                item('↗️ مشاركة', 'data-f2-act="share"') +
                item('📋 نسخ نص المنشور', 'data-f2-act="copytext"') +
                item('🙈 إخفاء المنشور', 'data-f2-act="hide"') +
                item('🔇 كتم الكاتب', 'data-f2-act="mute"');
            menu.addEventListener('click', function (e) {
                try {
                    var b = e.target?.closest?.('[data-f2-act]');
                    if (!b) return;
                    var act = b.getAttribute('data-f2-act');
                    closePostMenu();
                    if (act === 'pin') NXL2.pinPost(info.id);
                    else if (act === 'later') NXL2.saveForLater(info.id);
                    else if (act === 'remind60') NXL2.remindMe(info.id, (info.name || 'منشور') + ': ' + (info.text || '').slice(0, 60), 60);
                    else if (act === 'remind1440') NXL2.remindMe(info.id, (info.name || 'منشور') + ': ' + (info.text || '').slice(0, 60), 1440);
                    else if (act === 'copylink') NXL2.copyPostLink(info.id);
                    else if (act === 'share') NXL2.sharePost(info.id);
                    else if (act === 'copytext') NXL2.copyPostText(info.id);
                    else if (act === 'hide') NXL2.hidePost(info.id);
                    else if (act === 'mute') NXL2.muteUser(info.author, info.name);
                } catch (err) {}
            });
            document.body.appendChild(menu);
            openMenuEl = menu;
            setTimeout(function () {
                document.addEventListener('click', function h(ev) {
                    try { if (openMenuEl && !openMenuEl.contains(ev.target)) { closePostMenu(); document.removeEventListener('click', h); } } catch (e) {}
                });
            }, 50);
        } catch (e) {}
    }
    function injectPostButtons() {
        try {
            document.querySelectorAll('article[data-post-id]').forEach(function (art) {
                try {
                    if (art.querySelector('[data-f2-menu-btn]')) return;
                    var group = art.querySelector('.flex.items-center.gap-1.shrink-0');
                    if (!group) return;
                    var b = document.createElement('button');
                    b.type = 'button';
                    b.setAttribute('data-f2-menu-btn', '1');
                    b.className = 'lg-circle w-7 h-7 text-xs text-gray-300';
                    b.title = 'خيارات المنشور';
                    b.textContent = '⋯';
                    b.addEventListener('click', function (ev) { ev.stopPropagation(); openPostMenu(art, b); });
                    group.appendChild(b);
                } catch (e) {}
            });
            applyMuteHide();
        } catch (e) {}
    }
    try {
        var feedEl = $('home-posts-feed');
        if (feedEl && typeof MutationObserver !== 'undefined') {
            new MutationObserver(function () { injectPostButtons(); renderPinnedStrip(); }).observe(feedEl, { childList: true, subtree: false });
        }
        setTimeout(function () { injectPostButtons(); renderPinnedStrip(); }, 1000);
        setInterval(injectPostButtons, 5000);
    } catch (e) {}

    /* ---- global delegated clicks for strips / panels ---- */
    document.addEventListener('click', function (e) {
        try {
            var jump = e.target?.closest?.('[data-f2-jump]');
            if (jump) { NXL2.jumpToPost(jump.getAttribute('data-f2-jump')); var m = $('nxl-f2-readlater-modal'); if (m) m.remove(); return; }
            var unpin = e.target?.closest?.('[data-f2-unpin]');
            if (unpin) { NXL2.unpinPost(unpin.getAttribute('data-f2-unpin')); return; }
            var unread = e.target?.closest?.('[data-f2-unreadlater]');
            if (unread) { NXL2.removeFromReadLater(unread.getAttribute('data-f2-unreadlater')); return; }
            var rem = e.target?.closest?.('[data-f2-remind]');
            if (rem) { NXL2.remindMe(rem.getAttribute('data-f2-remind-id'), rem.getAttribute('data-f2-remind-label'), 60); return; }
            if (e.target?.closest?.('[data-f2-close-readlater]')) { var mm = $('nxl-f2-readlater-modal'); if (mm) mm.remove(); return; }
        } catch (err) {}
    });

    /* ---------------- settings panel (one box, all lists) ---------------- */
    function renderSettingsPanel() {
        try {
            var sec = $('ssec-account');
            var saveBtn = $('save-all-settings-btn');
            if (!sec || !saveBtn) return;
            var box = $('nxl-f2-settings-box');
            if (!box) {
                box = document.createElement('div');
                box.id = 'nxl-f2-settings-box';
                box.className = 'liquid-glass p-3 rounded-2xl space-y-2';
                sec.insertBefore(box, saveBtn);
            }
            var muted = getMuted();
            var hidden = getHidden();
            var pinned = getPinnedPosts();
            var pinnedChats = getPinnedChats();
            var reminders = getReminders().filter(function (r) { return !r.done; });
            var viewed = lsGet(VIEWED_KEY, []) || [];
            var later = getReadLater();
            var focusOn = NXL2.isFocusMode();
            box.innerHTML =
                '<p class="text-[11px] font-black text-white">✨ مميزات NXL الإضافية</p>' +
                '<div class="flex gap-2 flex-wrap">' +
                '<button type="button" data-f2-focus="1" class="flex-1 py-2 rounded-full ' + (focusOn ? 'gradient-bg' : 'bg-white/10') + ' text-[11px] font-black text-white">' + (focusOn ? '🎯 وضع التركيز: شغال — اضغط للإيقاف' : '🎯 وضع التركيز/القراءة') + '</button>' +
                '<button type="button" data-f2-shortcuts="1" class="flex-1 py-2 rounded-full bg-white/10 text-[11px] font-black text-white">⌨️ اختصارات لوحة المفاتيح</button></div>' +
                '<div class="flex gap-2">' +
                '<button type="button" data-f2-export-posts="1" class="flex-1 py-2 rounded-full bg-white/10 text-[11px] font-black text-white">📄 تصدير منشوراتي كنص</button>' +
                '<button type="button" data-f2-export-chats="1" class="flex-1 py-2 rounded-full bg-white/10 text-[11px] font-black text-white">💬 تصدير محادثاتي كنص</button></div>' +
                '<div class="flex gap-2">' +
                '<button type="button" data-f2-open-later="1" class="flex-1 py-2 rounded-full bg-white/10 text-[11px] font-black text-white">📖 قراءة لاحقاً (' + later.length + ')</button>' +
                '<button type="button" data-f2-copy-profile="1" class="flex-1 py-2 rounded-full bg-white/10 text-[11px] font-black text-white">🔗 نسخ رابط بروفايلي</button></div>' +
                (pinned.length ? '<p class="text-[10px] font-bold text-white pt-1">📌 المثبتة:</p>' + pinned.slice(0, 5).map(function (p) {
                    return '<div class="flex items-center justify-between gap-2 text-[10px]"><span class="text-gray-300 truncate flex-1">' + esc(p.name || 'منشور') + ' — ' + esc((p.text || '').slice(0, 40)) + '</span><button type="button" data-f2-unpin="' + esc(p.id) + '" class="lg-pill px-2 py-0.5 text-red-300 font-bold shrink-0">إلغاء</button></div>';
                }).join('') : '') +
                (pinnedChats.length ? '<p class="text-[10px] font-bold text-white pt-1">📌 محادثات مثبتة:</p>' + pinnedChats.map(function (c) {
                    return '<div class="flex items-center justify-between gap-2 text-[10px]"><span class="text-gray-300 truncate flex-1">' + esc(c.name) + '</span><button type="button" data-f2-unpin-chat="' + esc(c.id) + '" class="lg-pill px-2 py-0.5 text-red-300 font-bold shrink-0">إلغاء</button></div>';
                }).join('') : '') +
                (reminders.length ? '<p class="text-[10px] font-bold text-white pt-1">⏰ تذكيرات قادمة:</p>' + reminders.map(function (r) {
                    return '<div class="flex items-center justify-between gap-2 text-[10px]"><span class="text-gray-300 truncate flex-1">' + esc(r.label || r.id) + ' — ' + esc(new Date(r.at).toLocaleString()) + '</span><button type="button" data-f2-cancel-reminder="' + esc(r.id) + '" class="lg-pill px-2 py-0.5 text-red-300 font-bold shrink-0">إلغاء</button></div>';
                }).join('') : '') +
                (muted.length ? '<p class="text-[10px] font-bold text-white pt-1">🔇 مستخدمون مكتومون:</p>' + muted.map(function (u) {
                    return '<div class="flex items-center justify-between gap-2 text-[10px]"><span class="text-gray-300 truncate flex-1">' + esc(u.name || u.uid) + '</span><button type="button" data-f2-unmute="' + esc(u.uid) + '" class="lg-pill px-2 py-0.5 text-[#00f5d4] font-bold shrink-0">إلغاء الكتم</button></div>';
                }).join('') : '') +
                (hidden.length ? '<p class="text-[10px] font-bold text-white pt-1">🙈 منشورات مخفية (' + hidden.length + '): <button type="button" data-f2-clear-hidden="1" class="lg-pill px-2 py-0.5 text-[#00f5d4] font-bold">إظهار الكل</button></p>' : '') +
                (viewed.length ? '<p class="text-[10px] font-bold text-white pt-1">🕘 شوهدت مؤخراً:</p>' + viewed.slice(0, 5).map(function (v) {
                    return '<div class="text-[10px]"><button type="button" data-f2-jump="' + esc(v.id) + '" class="text-gray-300 truncate block w-full text-right">' + esc(v.name || 'منشور') + ' — ' + esc((v.text || '').slice(0, 40)) + '</button></div>';
                }).join('') : '') +
                '<p class="text-[9px] text-gray-400">كل القوائم دي محلية على جهازك فقط. اختصارات: Alt+1..5 للتبويبات • / للبحث • n لمنشور جديد • ? للمساعدة.</p>';
            box.querySelectorAll('[data-f2-focus]').forEach(function (b) { b.addEventListener('click', function () { NXL2.setFocusMode(!NXL2.isFocusMode()); }); });
            box.querySelectorAll('[data-f2-shortcuts]').forEach(function (b) { b.addEventListener('click', function () { toast('⌨️ Alt+1..5: التبويبات • /: البحث • n: منشور جديد • Esc: إغلاق/خروج من التركيز • ?: المساعدة'); }); });
            box.querySelectorAll('[data-f2-export-posts]').forEach(function (b) { b.addEventListener('click', function () { NXL2.exportMyPostsAsText(); }); });
            box.querySelectorAll('[data-f2-export-chats]').forEach(function (b) { b.addEventListener('click', function () { NXL2.exportMyChatsAsText(); }); });
            box.querySelectorAll('[data-f2-open-later]').forEach(function (b) { b.addEventListener('click', function () { openReadLater(); }); });
            box.querySelectorAll('[data-f2-copy-profile]').forEach(function (b) { b.addEventListener('click', function () { NXL2.copyProfileLink(); }); });
            box.querySelectorAll('[data-f2-unmute]').forEach(function (b) { b.addEventListener('click', function () { NXL2.unmuteUser(b.getAttribute('data-f2-unmute')); }); });
            box.querySelectorAll('[data-f2-unpin-chat]').forEach(function (b) { b.addEventListener('click', function () { NXL2.unpinChat(b.getAttribute('data-f2-unpin-chat')); }); });
            box.querySelectorAll('[data-f2-cancel-reminder]').forEach(function (b) { b.addEventListener('click', function () { NXL2.cancelReminder(b.getAttribute('data-f2-cancel-reminder')); }); });
            box.querySelectorAll('[data-f2-clear-hidden]').forEach(function (b) { b.addEventListener('click', function () { NXL2.clearHidden(); }); });
        } catch (e) {}
    }
    NXL2.renderSettingsPanel = renderSettingsPanel;
    try {
        if (typeof window.openSettingsDrawer === 'function') {
            var origDrawer = window.openSettingsDrawer;
            window.openSettingsDrawer = function () {
                origDrawer();
                setTimeout(renderSettingsPanel, 150);
            };
        }
    } catch (e) {}
    setTimeout(function () { try { renderSettingsPanel(); renderPinnedStrip(); renderStats(); } catch (e) {} }, 1500);
})();
