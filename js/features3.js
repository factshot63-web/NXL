/* NXL features3.js — NEW competitive features, batch 3 (additive only).
   Loads after js/features2.js and before js/boot.js. Nothing here edits an
   existing function or touches Firebase / auth / wallet / coin rules or the
   AI assistant: every feature is local-first (localStorage, plus read-only
   reads of the local IndexedDB mirror when available), guarded with ?.
   and try/catch, and silently does nothing if its anchor element is missing.
   Design rule: NO new colours, shapes, sizes or fonts. New UI reuses only
   the app's existing classes (liquid-glass, gradient-bg, gradient-text,
   lg-pill, lg-circle) and the app's own palette (#ff2a85, #ff7300,
   #00f5d4, #060609) plus Tailwind utilities already used in the app.
   What is NEW here (verified against the original, features.js and
   features2.js — none of these existed: features.js has drafts, JSON
   backup, install prompt, sync notice, reduced-motion, offline radio;
   features2.js has saved searches, mute/hide, pins, read-later,
   reminders, weekly stats, share/copy-link, focus mode, shortcuts,
   text export, recently viewed — none repeated):
     1. Custom lists — local user lists (e.g. "المقربون", "أتابعهم بشدة")
        to organise people; add/remove from any profile modal, managed
        from the settings panel.
     2. Private notes on users — a note only you see, shown in that
        user's profile modal (stored locally, never uploaded).
     3. Feed filter — locally hide a whole post type: polls / songs /
        images; applied live to rendered articles, remembered locally.
     4. Birthday / occasion reminders — scans locally cached profile
        data (nxl_cached_users + the local rtdb mirror) for birthday
        fields, plus birthdays you add manually; warns about upcoming
        ones (today / within 7 days), once per day each.
     5. Do Not Disturb — local, timed; while active, local
        notifications (NXL.notifyLocal from features.js) are suppressed.
     6. Automatic weekly backup reminder — records when you last
        exported (wraps NXL.exportMyData from features.js) and reminds
        you to export if a week passed without a backup.
     7. Best friends — top contacts computed from LOCAL interaction
        counts only (your likes/comments/poll votes on posts + your
        local chat messages), shown in settings.
     8. Quick post translation — one tap translates a post's text via
        the free MyMemory API when online (Arabic <-> English auto);
        offline it just shows the original text with a toast, no error.
     9. Post as shareable image — renders a post into a Canvas card in
        the app's own look (#060609 background, #ff2a85/#ff7300 accents,
        NXL header) and downloads it as PNG.
    10. My activity log — a local log of what you did in the app
        (posts, likes, comments, messages, feature actions), viewable
        in the settings panel.
   All lists live under localStorage keys prefixed "nxl_f3_".
*/
(function () {
    'use strict';
    window.NXL3 = window.NXL3 || {};
    var NXL3 = window.NXL3;
    window.NXL = window.NXL || {};
    window.NXL.features3 = NXL3;

    /* ---------------- shared helpers (all guarded) ---------------- */
    function $(id) { return document.getElementById(id); }
    function toast(msg) {
        try { if (typeof window.showToast === 'function') { window.showToast(msg); return; } } catch (e) {}
        try { console.log('[NXL3]', msg); } catch (e) {}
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
    function todayStr() { try { return new Date().toISOString().slice(0, 10); } catch (e) { return ''; } }
    function myUid() {
        try { return (window.currentUser && window.currentUser.uid) || null; } catch (e) { return null; }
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
            return { id: id, author: author, name: nameEl ? nameEl.textContent.trim() : '', text: text.trim() };
        } catch (e) { return null; }
    }
    function articleById(postId) {
        try { return document.querySelector('article[data-post-id="' + CSS.escape(postId) + '"]'); } catch (e) { return null; }
    }

    /* ---------------- 10. My activity log (used by all features) ---------------- */
    var ACTIVITY_KEY = 'nxl_f3_activity';
    function logActivity(text) {
        try {
            if (!text) return;
            var list = lsGet(ACTIVITY_KEY, []) || [];
            list.unshift({ text: String(text), ts: Date.now() });
            lsSet(ACTIVITY_KEY, list.slice(0, 50));
            if ($('nxl-f3-settings-box')) renderSettingsPanel();
        } catch (e) {}
    }
    NXL3.logActivity = logActivity;
    NXL3.getActivity = function () { try { return lsGet(ACTIVITY_KEY, []) || []; } catch (e) { return []; } };
    NXL3.clearActivity = function () {
        try { lsSet(ACTIVITY_KEY, []); renderSettingsPanel(); toast('🗑️ تم مسح سجل نشاطك'); } catch (e) {}
    };
    // Count own actions locally via delegation (no hooks into app functions).
    document.addEventListener('click', function (e) {
        try {
            var btn = e.target?.closest?.('button');
            if (!btn) return;
            var oc = btn.getAttribute('onclick') || '';
            if (oc.indexOf('togglePostLike') !== -1) logActivity('❤️ أعجبت بمنشور');
            else if (btn.id === 'submit-post-btn') logActivity('📝 نشرت منشوراً جديداً');
            else if (btn.id === 'send-private-btn' || btn.id === 'send-global-btn') logActivity('💬 أرسلت رسالة');
        } catch (err) {}
    });

    /* ---------------- 1. Custom lists ---------------- */
    var LISTS_KEY = 'nxl_f3_lists';
    function defaultLists() {
        return [
            { id: 'close', name: 'المقربون', uids: [] },
            { id: 'following-closely', name: 'أتابعهم بشدة', uids: [] }
        ];
    }
    function getLists() {
        try {
            var lists = lsGet(LISTS_KEY, null);
            if (!lists || !lists.length) { lists = defaultLists(); lsSet(LISTS_KEY, lists); }
            return lists;
        } catch (e) { return defaultLists(); }
    }
    NXL3.getLists = getLists;
    NXL3.createList = function (name) {
        try {
            name = String(name || '').trim();
            if (!name) { toast('اكتب اسم القائمة أولاً'); return; }
            var lists = getLists();
            lists.push({ id: 'list-' + Date.now(), name: name, uids: [] });
            lsSet(LISTS_KEY, lists);
            renderSettingsPanel();
            logActivity('📂 أنشأت قائمة "' + name + '"');
            toast('📂 تم إنشاء قائمة "' + name + '"');
        } catch (e) {}
    };
    NXL3.deleteList = function (listId) {
        try {
            lsSet(LISTS_KEY, getLists().filter(function (l) { return l.id !== listId; }));
            renderSettingsPanel();
        } catch (e) {}
    };
    NXL3.addToList = function (listId, uid, name) {
        try {
            if (!listId || !uid) return;
            var lists = getLists().map(function (l) {
                if (l.id === listId && l.uids.indexOf(uid) === -1) {
                    l.uids.push(uid);
                    toast('✅ أضفت ' + (name || 'المستخدم') + ' إلى قائمة "' + l.name + '"');
                    logActivity('📂 أضفت ' + (name || 'مستخدم') + ' إلى قائمة "' + l.name + '"');
                }
                return l;
            });
            lsSet(LISTS_KEY, lists);
            renderSettingsPanel();
            injectProfileExtras();
        } catch (e) {}
    };
    NXL3.removeFromList = function (listId, uid) {
        try {
            var lists = getLists().map(function (l) {
                if (l.id === listId) l.uids = (l.uids || []).filter(function (x) { return x !== uid; });
                return l;
            });
            lsSet(LISTS_KEY, lists);
            renderSettingsPanel();
            injectProfileExtras();
        } catch (e) {}
    };
    NXL3.listsOfUser = function (uid) {
        try { return getLists().filter(function (l) { return (l.uids || []).indexOf(uid) !== -1; }); } catch (e) { return []; }
    };

    /* ---------------- 2. Private notes on users ---------------- */
    var NOTES_KEY = 'nxl_f3_notes';
    function getNotes() { try { return lsGet(NOTES_KEY, {}) || {}; } catch (e) { return {}; } }
    NXL3.getNote = function (uid) {
        try { return (getNotes()[uid] && getNotes()[uid].text) || ''; } catch (e) { return ''; }
    };
    NXL3.saveNote = function (uid, text) {
        try {
            if (!uid) return;
            var notes = getNotes();
            text = String(text || '').trim();
            if (!text) { delete notes[uid]; toast('🗑️ تم حذف الملاحظة الخاصة'); }
            else {
                notes[uid] = { text: text.slice(0, 300), ts: Date.now() };
                toast('📝 تم حفظ ملاحظتك الخاصة — تظهر لك وحدك');
                logActivity('📝 كتبت ملاحظة خاصة على مستخدم');
            }
            lsSet(NOTES_KEY, notes);
            injectProfileExtras();
        } catch (e) {}
    };
    NXL3.deleteNote = function (uid) { NXL3.saveNote(uid, ''); };

    /* ---- inject note box + list picker into the user profile modal ---- */
    var lastProfileUid = null;
    var lastProfileName = '';
    function injectProfileExtras() {
        try {
            var modal = $('user-modal');
            var content = $('user-modal-content');
            if (!modal || modal.classList.contains('hidden') || !content || !lastProfileUid) return;
            var box = $('nxl-f3-profile-box');
            if (!box) {
                box = document.createElement('div');
                box.id = 'nxl-f3-profile-box';
                box.className = 'liquid-glass p-3 rounded-2xl space-y-2 mt-3 text-right';
                content.appendChild(box);
            }
            var note = NXL3.getNote(lastProfileUid);
            var lists = getLists();
            var memberOf = NXL3.listsOfUser(lastProfileUid);
            box.innerHTML =
                '<p class="text-[11px] font-black text-white">📝 ملاحظتي الخاصة <span class="text-[9px] text-gray-400 font-normal">(تظهر لك وحدك)</span></p>' +
                '<textarea id="nxl-f3-note-input" rows="2" maxlength="300" placeholder="اكتب ملاحظة خاصة عن ' + esc(lastProfileName || 'هذا المستخدم') + '..." class="w-full bg-black/35 text-[11px] rounded-2xl px-3 py-2 text-white border border-white/15 focus:outline-none resize-none">' + esc(note) + '</textarea>' +
                '<button type="button" id="nxl-f3-note-save" class="w-full py-1.5 rounded-full bg-white/10 text-[11px] font-black text-white">💾 حفظ الملاحظة</button>' +
                '<p class="text-[11px] font-black text-white pt-1">📂 القوائم</p>' +
                (memberOf.length ? '<p class="text-[10px] text-[#00f5d4]">في قوائم: ' + esc(memberOf.map(function (l) { return l.name; }).join('، ')) + '</p>' : '') +
                '<div class="flex gap-1.5 flex-wrap">' + lists.map(function (l) {
                    var inList = (l.uids || []).indexOf(lastProfileUid) !== -1;
                    return '<button type="button" data-f3-list="' + esc(l.id) + '" class="lg-pill px-2.5 py-1 text-[10px] font-bold ' + (inList ? 'gradient-bg text-white' : 'text-gray-200') + '">' + (inList ? '✓ ' : '+ ') + esc(l.name) + '</button>';
                }).join('') + '</div>';
            var saveBtn = $('nxl-f3-note-save');
            if (saveBtn) saveBtn.addEventListener('click', function () {
                var inp = $('nxl-f3-note-input');
                NXL3.saveNote(lastProfileUid, inp ? inp.value : '');
            });
            box.querySelectorAll('[data-f3-list]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var listId = b.getAttribute('data-f3-list');
                    var list = getLists().filter(function (l) { return l.id === listId; })[0];
                    if (!list) return;
                    if ((list.uids || []).indexOf(lastProfileUid) !== -1) NXL3.removeFromList(listId, lastProfileUid);
                    else NXL3.addToList(listId, lastProfileUid, lastProfileName);
                });
            });
        } catch (e) {}
    }
    try {
        if (typeof window.openUserProfileModal === 'function') {
            var origProfile = window.openUserProfileModal;
            window.openUserProfileModal = function (uid) {
                lastProfileUid = uid || null;
                try { lastProfileName = ($('modal-nickname')?.textContent || '').trim(); } catch (e) {}
                var res = origProfile.apply(null, arguments);
                var after = function () {
                    try { lastProfileName = ($('modal-nickname')?.textContent || lastProfileName || '').trim(); } catch (e) {}
                    injectProfileExtras();
                };
                if (res && typeof res.then === 'function') res.then(function () { setTimeout(after, 250); }).catch(function () {});
                else setTimeout(after, 400);
                return res;
            };
        }
    } catch (e) {}

    /* ---------------- 3. Feed filter (hide a post type, locally) ---------------- */
    var FILTER_KEY = 'nxl_f3_feed_filter';
    function getFilter() {
        try { return Object.assign({ polls: false, songs: false, images: false }, lsGet(FILTER_KEY, {}) || {}); } catch (e) { return { polls: false, songs: false, images: false }; }
    }
    NXL3.getFeedFilter = getFilter;
    NXL3.setFeedFilter = function (type, hide) {
        try {
            var f = getFilter();
            if (f[type] == null) return;
            f[type] = !!hide;
            lsSet(FILTER_KEY, f);
            applyFeedFilter();
            renderSettingsPanel();
            if (hide) logActivity('🙈 أخفيت منشورات من نوع: ' + type);
        } catch (e) {}
    };
    function postType(article) {
        try {
            if (!article) return 'text';
            // Poll: the rendered poll carries 📊 and/or poll-vote buttons.
            if (article.querySelector('button[onclick*="oll"]') || (article.textContent || '').indexOf('📊') !== -1) return 'poll';
            // Song/music: inline music bar (renderPostMusicBarHTML) carries music controls.
            if (article.querySelector('button[onclick*="usic"], button[onclick*="layInline"], [id*="music-play-icon"]')) return 'song';
            // Image: the post photo (not the avatar) opens the lightbox.
            if (article.querySelector('img[onclick*="openPostLightbox"]')) return 'image';
            return 'text';
        } catch (e) { return 'text'; }
    }
    function applyFeedFilter() {
        try {
            var f = getFilter();
            if (!f.polls && !f.songs && !f.images) {
                // Nothing hidden: make sure nothing stays hidden by us.
                document.querySelectorAll('article[data-post-id]').forEach(function (art) {
                    try { if (art.dataset.f3Filtered === '1') { art.style.display = ''; delete art.dataset.f3Filtered; } } catch (e) {}
                });
                return;
            }
            document.querySelectorAll('article[data-post-id]').forEach(function (art) {
                try {
                    var t = postType(art);
                    var hide = (t === 'poll' && f.polls) || (t === 'song' && f.songs) || (t === 'image' && f.images);
                    if (hide) { art.style.display = 'none'; art.dataset.f3Filtered = '1'; }
                    else if (art.dataset.f3Filtered === '1') { art.style.display = ''; delete art.dataset.f3Filtered; }
                } catch (e) {}
            });
        } catch (e) {}
    }
    try {
        var feedEl = $('home-posts-feed');
        if (feedEl && typeof MutationObserver !== 'undefined') {
            new MutationObserver(function () { applyFeedFilter(); }).observe(feedEl, { childList: true, subtree: false });
        }
        setTimeout(applyFeedFilter, 1200);
        setInterval(applyFeedFilter, 8000);
    } catch (e) {}

    /* ---------------- 4. Birthday / occasion reminders ---------------- */
    var BDAYS_KEY = 'nxl_f3_birthdays';
    var BDAY_NAGGED_KEY = 'nxl_f3_bday_nagged';
    var BDAY_FIELDS = ['birthday', 'birthDate', 'birthdate', 'dateOfBirth', 'dob'];
    function parseBirthday(val) {
        try {
            if (val == null) return null;
            if (typeof val === 'number') { var d0 = new Date(val); return isNaN(d0) ? null : { month: d0.getMonth(), day: d0.getDate() }; }
            var s = String(val).trim();
            if (!s) return null;
            var d = new Date(s);
            if (!isNaN(d)) return { month: d.getMonth(), day: d.getDate() };
            var m = s.match(/(\d{1,2})[\/\-.](\d{1,2})/);
            if (m) return { month: Number(m[2]) - 1, day: Number(m[1]) };
            return null;
        } catch (e) { return null; }
    }
    function getBirthdays() { try { return lsGet(BDAYS_KEY, {}) || {}; } catch (e) { return {}; } }
    NXL3.getBirthdays = getBirthdays;
    NXL3.addBirthday = function (uid, name, dateStr, label) {
        try {
            var parsed = parseBirthday(dateStr);
            if (!parsed) { toast('⚠️ اكتب تاريخاً صحيحاً (مثال: 1998-05-12)'); return; }
            var all = getBirthdays();
            all[uid || ('manual-' + Date.now())] = { name: name || 'صديق', month: parsed.month, day: parsed.day, label: label || 'عيد ميلاد', manual: !uid, ts: Date.now() };
            lsSet(BDAYS_KEY, all);
            renderSettingsPanel();
            toast('🎂 تم حفظ المناسبة — هنفكّرك قبلها');
            logActivity('🎂 حفظت مناسبة لـ ' + (name || 'صديق'));
        } catch (e) {}
    };
    NXL3.removeBirthday = function (uid) {
        try { var all = getBirthdays(); delete all[uid]; lsSet(BDAYS_KEY, all); renderSettingsPanel(); } catch (e) {}
    };
    function scanCachedBirthdays() {
        // Read-only scan of locally cached profile data for birthday fields.
        try {
            var all = getBirthdays();
            var changed = false;
            var consider = function (u) {
                try {
                    if (!u || !u.uid) return;
                    for (var i = 0; i < BDAY_FIELDS.length; i++) {
                        var parsed = parseBirthday(u[BDAY_FIELDS[i]]);
                        if (parsed && !all[u.uid]) {
                            all[u.uid] = { name: u.nickname || u.username || 'صديق', month: parsed.month, day: parsed.day, label: 'عيد ميلاد', manual: false, ts: Date.now() };
                            changed = true;
                            break;
                        }
                    }
                } catch (e) {}
            };
            try {
                var cached = lsGet('nxl_cached_users', null);
                if (Array.isArray(cached)) cached.forEach(consider);
                var me = lsGet('nxl_cached_user', null);
                if (me) consider(me);
            } catch (e) {}
            if (changed) lsSet(BDAYS_KEY, all);
        } catch (e) {}
        // Also scan the local IndexedDB mirror (read-only, best effort).
        try {
            if (window.NXLStore && typeof window.NXLStore.all === 'function') {
                window.NXLStore.all('rtdb').then(function (rows) {
                    try {
                        var all = getBirthdays();
                        var changed = false;
                        (rows || []).forEach(function (r) {
                            try {
                                if (!r || !r.key || r.key.indexOf('users/') !== 0 || !r.value) return;
                                var u = Object.assign({ uid: r.key.split('/')[1] }, r.value);
                                for (var i = 0; i < BDAY_FIELDS.length; i++) {
                                    var parsed = parseBirthday(u[BDAY_FIELDS[i]]);
                                    if (parsed && !all[u.uid]) {
                                        all[u.uid] = { name: u.nickname || u.username || 'صديق', month: parsed.month, day: parsed.day, label: 'عيد ميلاد', manual: false, ts: Date.now() };
                                        changed = true;
                                        break;
                                    }
                                }
                            } catch (e) {}
                        });
                        if (changed) { lsSet(BDAYS_KEY, all); checkBirthdays(); }
                    } catch (e) {}
                }).catch(function () {});
            }
        } catch (e) {}
    }
    function daysUntil(month, day) {
        try {
            var now = new Date();
            var next = new Date(now.getFullYear(), month, day);
            if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) next = new Date(now.getFullYear() + 1, month, day);
            return Math.round((next - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
        } catch (e) { return 999; }
    }
    function upcomingBirthdays(withinDays) {
        try {
            var all = getBirthdays();
            var out = [];
            Object.keys(all).forEach(function (uid) {
                var b = all[uid];
                var d = daysUntil(b.month, b.day);
                if (d <= (withinDays == null ? 7 : withinDays)) out.push({ uid: uid, name: b.name, label: b.label, days: d });
            });
            out.sort(function (a, b) { return a.days - b.days; });
            return out;
        } catch (e) { return []; }
    }
    NXL3.upcomingBirthdays = upcomingBirthdays;
    function checkBirthdays() {
        try {
            var nagged = lsGet(BDAY_NAGGED_KEY, {}) || {};
            var today = todayStr();
            upcomingBirthdays(7).forEach(function (b) {
                if (nagged[b.uid] === today) return;
                nagged[b.uid] = today;
                var when = b.days === 0 ? 'النهاردة! 🎉' : (b.days === 1 ? 'بكرة' : 'بعد ' + b.days + ' أيام');
                toast('🎂 ' + b.label + ' ' + b.name + ' ' + when + ' — جهّز تهنئة');
                logActivity('🎂 تذكير: ' + b.label + ' ' + b.name + ' ' + when);
            });
            lsSet(BDAY_NAGGED_KEY, nagged);
            renderSettingsPanel();
        } catch (e) {}
    }
    NXL3.checkBirthdays = checkBirthdays;
    setTimeout(function () { try { scanCachedBirthdays(); checkBirthdays(); } catch (e) {} }, 2500);
    setInterval(checkBirthdays, 3600000);

    /* ---------------- 5. Do Not Disturb (local, timed) ---------------- */
    var DND_KEY = 'nxl_f3_dnd';
    NXL3.setDND = function (minutes) {
        try {
            var mins = Number(minutes) || 0;
            if (mins <= 0) {
                lsSet(DND_KEY, { until: 0 });
                toast('🔔 تم إيقاف عدم الإزعاج — الإشعارات رجعت');
            } else {
                lsSet(DND_KEY, { until: Date.now() + mins * 60000 });
                toast('🔕 وضع عدم الإزعاج شغال لمدة ' + (mins >= 60 ? (mins / 60) + ' ساعة' : mins + ' دقيقة') + ' — الإشعارات المحلية متوقفة مؤقتاً');
                logActivity('🔕 فعّلت عدم الإزعاج لمدة ' + mins + ' دقيقة');
            }
            renderSettingsPanel();
        } catch (e) {}
    };
    NXL3.isDND = function () {
        try {
            var d = lsGet(DND_KEY, { until: 0 }) || { until: 0 };
            return Date.now() < Number(d.until || 0);
        } catch (e) { return false; }
    };
    NXL3.dndUntil = function () {
        try { return Number((lsGet(DND_KEY, { until: 0 }) || {}).until || 0); } catch (e) { return 0; }
    };
    // Suppress local notifications while DND is on (wraps features.js).
    try {
        if (window.NXL && typeof window.NXL.notifyLocal === 'function') {
            var origNotify = window.NXL.notifyLocal;
            window.NXL.notifyLocal = function (title, body) {
                try {
                    if (NXL3.isDND()) { logActivity('🔕 تم كتم إشعار محلي أثناء عدم الإزعاج: ' + (title || '')); return; }
                } catch (e) {}
                return origNotify(title, body);
            };
        }
    } catch (e) {}

    /* ---------------- 6. Automatic weekly backup reminder ---------------- */
    var LAST_BACKUP_KEY = 'nxl_f3_last_backup';
    var BACKUP_NAGGED_KEY = 'nxl_f3_backup_nagged';
    NXL3.markBackupDone = function () {
        try { lsSet(LAST_BACKUP_KEY, Date.now()); renderSettingsPanel(); } catch (e) {}
    };
    NXL3.lastBackup = function () {
        try { return Number(lsGet(LAST_BACKUP_KEY, 0)) || 0; } catch (e) { return 0; }
    };
    NXL3.exportBackupNow = function () {
        try {
            if (window.NXL && typeof window.NXL.exportMyData === 'function') {
                window.NXL.exportMyData().then(function () { NXL3.markBackupDone(); }).catch(function () {});
            } else toast('⚠️ النسخ الاحتياطي غير متاح حالياً');
        } catch (e) {}
    };
    // Record the backup time whenever the features.js export runs.
    try {
        if (window.NXL && typeof window.NXL.exportMyData === 'function') {
            var origExport = window.NXL.exportMyData;
            window.NXL.exportMyData = function () {
                var res = origExport.apply(null, arguments);
                if (res && typeof res.then === 'function') res.then(function () { NXL3.markBackupDone(); }).catch(function () {});
                else NXL3.markBackupDone();
                return res;
            };
        }
    } catch (e) {}
    function checkWeeklyBackup() {
        try {
            var last = NXL3.lastBackup();
            var days = last ? Math.floor((Date.now() - last) / 86400000) : 999;
            if (days < 7) return;
            var nagged = lsGet(BACKUP_NAGGED_KEY, '') || '';
            if (nagged === todayStr()) return;
            lsSet(BACKUP_NAGGED_KEY, todayStr());
            toast(last ? '💾 مر ' + days + ' أيام منذ آخر نسخة احتياطية — صدّر نسخة من الإعدادات' : '💾 لسه معملتش نسخة احتياطية — صدّر نسخة من الإعدادات لتحافظ على بياناتك');
            logActivity('💾 تذكير بالنسخة الاحتياطية الأسبوعية');
        } catch (e) {}
    }
    NXL3.checkWeeklyBackup = checkWeeklyBackup;
    setTimeout(checkWeeklyBackup, 4000);
    setInterval(checkWeeklyBackup, 3600000);

    /* ---------------- 7. Best friends (from local interactions) ---------------- */
    var BEST_KEY = 'nxl_f3_best_friends';
    function computeBestFriends() {
        try {
            var me = myUid();
            var scores = {};
            var names = {};
            var add = function (uid, pts, name) {
                if (!uid || uid === me) return;
                scores[uid] = (scores[uid] || 0) + pts;
                if (name) names[uid] = name;
            };
            var finish = function () {
                try {
                    var arr = Object.keys(scores).map(function (uid) {
                        return { uid: uid, name: names[uid] || uid, score: scores[uid] };
                    }).sort(function (a, b) { return b.score - a.score; }).slice(0, 5);
                    lsSet(BEST_KEY, { ts: Date.now(), list: arr });
                    renderSettingsPanel();
                } catch (e) {}
            };
            // Local chat messages (keys nxl_chat_msgs_*): count per peer.
            try {
                for (var i = 0; i < localStorage.length; i++) {
                    var k = localStorage.key(i);
                    if (k && k.indexOf('nxl_chat_msgs_') === 0) {
                        var msgs = lsGet(k, []) || [];
                        var peer = k.replace('nxl_chat_msgs_', '');
                        msgs.forEach(function (m) {
                            if (m && m.senderId === me) add(peer, 2, m.peerName || null);
                            else if (m) add(m.senderId, 1, m.senderName || null);
                        });
                    }
                }
            } catch (e) {}
            // Local rtdb mirror: my likes / comments / poll votes on posts.
            try {
                if (window.NXLStore && typeof window.NXLStore.all === 'function') {
                    window.NXLStore.all('rtdb').then(function (rows) {
                        try {
                            (rows || []).forEach(function (r) {
                                try {
                                    if (!r || !r.key || r.key.indexOf('posts/') !== 0 || !r.value) return;
                                    var p = r.value;
                                    if (p.likes && p.likes[me]) add(p.userId, 3, p.nickname);
                                    if (p.reactions && p.reactions[me]) add(p.userId, 2, p.nickname);
                                    if (p.comments) Object.keys(p.comments).forEach(function (cid) {
                                        if (p.comments[cid] && p.comments[cid].userId === me) add(p.userId, 2, p.nickname);
                                    });
                                    if (p.poll && p.poll.votes && p.poll.votes[me] != null) add(p.userId, 1, p.nickname);
                                } catch (e) {}
                            });
                        } catch (e) {}
                        finish();
                    }).catch(finish);
                    return;
                }
            } catch (e) {}
            finish();
        } catch (e) {}
    }
    NXL3.getBestFriends = function () {
        try {
            var cached = lsGet(BEST_KEY, null);
            if (cached && cached.list) return cached.list;
            return [];
        } catch (e) { return []; }
    };
    NXL3.refreshBestFriends = computeBestFriends;
    setTimeout(computeBestFriends, 5000);
    setInterval(computeBestFriends, 3600000);

    /* ---------------- 8. Quick post translation ---------------- */
    function detectTarget(text) {
        try { return /[\u0600-\u06FF]/.test(text || '') ? 'en' : 'ar'; } catch (e) { return 'ar'; }
    }
    NXL3.translatePost = function (postId) {
        try {
            var art = articleById(postId);
            var info = postInfo(art);
            if (!info || !info.text) { toast('مفيش نص للترجمة في المنشور ده'); return; }
            var existing = art ? art.querySelector('[data-f3-translation]') : null;
            if (existing) { existing.remove(); return; }
            if (!navigator.onLine) { toast('📵 الترجمة تحتاج إنترنت — ده النص الأصلي كما هو'); return; }
            var target = detectTarget(info.text);
            var url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(info.text.slice(0, 500)) + '&langpair=auto|' + target;
            fetch(url).then(function (r) { return r.json(); }).then(function (data) {
                try {
                    var translated = data && data.responseData && data.responseData.translatedText;
                    if (!translated || translated === info.text) { toast('تعذّرت الترجمة حالياً — النص الأصلي ظاهر كما هو'); return; }
                    var div = document.createElement('div');
                    div.setAttribute('data-f3-translation', '1');
                    div.className = 'bg-black/30 rounded-2xl p-2.5 mt-2';
                    div.innerHTML = '<p class="text-[9px] font-bold text-[#00f5d4] mb-1">🌐 ترجمة (' + (target === 'ar' ? 'العربية' : 'English') + ') — اضغط زر الترجمة تاني للإخفاء</p>' +
                        '<p class="text-xs text-gray-100 leading-relaxed whitespace-pre-line break-words">' + esc(translated) + '</p>';
                    var textEl = art.querySelector('p.nxl-scalable-text') || art.querySelector('p');
                    if (textEl && textEl.parentElement) textEl.parentElement.insertBefore(div, textEl.nextSibling);
                    else art.appendChild(div);
                    logActivity('🌐 ترجمت منشوراً إلى ' + (target === 'ar' ? 'العربية' : 'الإنجليزية'));
                } catch (e) {}
            }).catch(function () {
                toast('📵 الترجمة تحتاج إنترنت — النص الأصلي ظاهر كما هو');
            });
        } catch (e) {}
    };

    /* ---------------- 9. Post as shareable image (Canvas) ---------------- */
    function wrapCanvasText(ctx, text, maxWidth) {
        var lines = [];
        try {
            String(text || '').split('\n').forEach(function (para) {
                var words = para.split(/\s+/).filter(Boolean);
                var line = '';
                words.forEach(function (w) {
                    var test = line ? line + ' ' + w : w;
                    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
                    else line = test;
                });
                if (line) lines.push(line);
            });
        } catch (e) {}
        return lines.slice(0, 14);
    }
    NXL3.postToImage = function (postId) {
        try {
            var art = articleById(postId);
            var info = postInfo(art);
            if (!info) { toast('المنشور مش ظاهر حالياً'); return; }
            var W = 900, H = 1080;
            var canvas = document.createElement('canvas');
            canvas.width = W; canvas.height = H;
            var ctx = canvas.getContext('2d');
            if (!ctx) return;
            // App look: #060609 base, pink/orange glow accents.
            ctx.fillStyle = '#060609'; ctx.fillRect(0, 0, W, H);
            var glow = ctx.createRadialGradient(120, 120, 20, 120, 120, 480);
            glow.addColorStop(0, 'rgba(255,42,133,0.45)'); glow.addColorStop(1, 'rgba(255,42,133,0)');
            ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
            var glow2 = ctx.createRadialGradient(820, 980, 20, 820, 980, 520);
            glow2.addColorStop(0, 'rgba(255,115,0,0.35)'); glow2.addColorStop(1, 'rgba(255,115,0,0)');
            ctx.fillStyle = glow2; ctx.fillRect(0, 0, W, H);
            ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.roundRect(28, 28, W - 56, H - 56, 48); ctx.stroke();
            // Header: NXL in the app gradient.
            var grad = ctx.createLinearGradient(60, 0, 260, 0);
            grad.addColorStop(0, '#ff2a85'); grad.addColorStop(0.55, '#ff7300'); grad.addColorStop(1, '#00f5d4');
            ctx.fillStyle = grad;
            ctx.font = '900 64px Arial, sans-serif';
            ctx.textAlign = 'left'; ctx.textBaseline = 'top';
            ctx.fillText('NXL', 70, 70);
            ctx.fillStyle = 'rgba(255,255,255,0.65)';
            ctx.font = '28px Arial, sans-serif';
            ctx.fillText('منصة', 210, 92);
            // Author.
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 40px Arial, sans-serif';
            ctx.fillText((info.name || 'مستخدم NXL').slice(0, 30), 70, 190);
            ctx.fillStyle = '#ff7300';
            ctx.font = '26px Arial, sans-serif';
            ctx.fillText(new Date().toLocaleDateString(), 70, 245);
            ctx.strokeStyle = 'rgba(255,42,133,0.5)'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(70, 300); ctx.lineTo(W - 70, 300); ctx.stroke();
            // Body text (wrapped, RTL-friendly enough for a card).
            ctx.fillStyle = '#f3f4f6';
            ctx.font = '34px Arial, sans-serif';
            var lines = wrapCanvasText(ctx, info.text || '', W - 140);
            var y = 350;
            lines.forEach(function (ln) { ctx.fillText(ln, 70, y); y += 52; });
            // Footer.
            ctx.fillStyle = '#00f5d4';
            ctx.font = 'bold 30px Arial, sans-serif';
            ctx.fillText('✦ NXL', 70, H - 120);
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.font = '24px Arial, sans-serif';
            ctx.fillText('شاركها من تطبيق NXL', 70, H - 80);
            canvas.toBlob(function (blob) {
                try {
                    if (!blob) { toast('تعذّر إنشاء الصورة'); return; }
                    var a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = 'nxl-post-' + (postId || 'card') + '.png';
                    document.body.appendChild(a); a.click(); a.remove();
                    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
                    toast('🖼️ تم تنزيل المنشور كبطاقة صورة');
                    logActivity('🖼️ حوّلت منشوراً إلى بطاقة صورة');
                } catch (e) {}
            }, 'image/png');
        } catch (e) {}
    };

    /* ---- per-post buttons: translate + image card (own small buttons) ---- */
    function injectPostButtons() {
        try {
            document.querySelectorAll('article[data-post-id]').forEach(function (art) {
                try {
                    if (art.querySelector('[data-f3-post-btn]')) return;
                    var group = art.querySelector('.flex.items-center.gap-1.shrink-0');
                    if (!group) return;
                    var info = postInfo(art);
                    var mk = function (label, title, fn) {
                        var b = document.createElement('button');
                        b.type = 'button';
                        b.setAttribute('data-f3-post-btn', '1');
                        b.className = 'lg-circle w-7 h-7 text-xs text-gray-300';
                        b.title = title;
                        b.textContent = label;
                        b.addEventListener('click', function (ev) { ev.stopPropagation(); fn(info.id); });
                        group.appendChild(b);
                    };
                    mk('🌐', 'ترجمة المنشور', function (id) { NXL3.translatePost(id); });
                    mk('🖼️', 'تحويل المنشور إلى صورة', function (id) { NXL3.postToImage(id); });
                } catch (e) {}
            });
        } catch (e) {}
    }
    try {
        setTimeout(injectPostButtons, 1500);
        setInterval(injectPostButtons, 6000);
    } catch (e) {}

    /* ---------------- settings panel (one box, all batch-3 features) ---------------- */
    function renderSettingsPanel() {
        try {
            var sec = $('ssec-account');
            var saveBtn = $('save-all-settings-btn');
            if (!sec || !saveBtn) return;
            var box = $('nxl-f3-settings-box');
            if (!box) {
                box = document.createElement('div');
                box.id = 'nxl-f3-settings-box';
                box.className = 'liquid-glass p-3 rounded-2xl space-y-2';
                sec.insertBefore(box, saveBtn);
            }
            var f = getFilter();
            var dnd = NXL3.isDND();
            var last = NXL3.lastBackup();
            var lastTxt = last ? new Date(last).toLocaleDateString() : 'لم يتم بعد';
            var lastDays = last ? Math.floor((Date.now() - last) / 86400000) : null;
            var upcoming = upcomingBirthdays(7);
            var best = NXL3.getBestFriends();
            var lists = getLists();
            var activity = NXL3.getActivity().slice(0, 10);
            var check = function (on) { return on ? '☑' : '☐'; };
            box.innerHTML =
                '<p class="text-[11px] font-black text-white">🚀 مميزات NXL — الدفعة الثالثة</p>' +
                // DND
                '<div class="flex gap-2 flex-wrap">' +
                '<button type="button" data-f3-dnd="60" class="flex-1 py-2 rounded-full ' + (dnd ? 'gradient-bg' : 'bg-white/10') + ' text-[11px] font-black text-white">' + (dnd ? '🔕 عدم الإزعاج: شغال — اضغط للإيقاف' : '🔕 عدم الإزعاج (ساعة)') + '</button>' +
                '<button type="button" data-f3-dnd="480" class="py-2 px-3 rounded-full bg-white/10 text-[11px] font-black text-white">8 ساعات</button></div>' +
                // Feed filter
                '<p class="text-[10px] font-bold text-white pt-1">📰 تصفية الخلاصة (إخفاء نوع):</p>' +
                '<div class="flex gap-1.5 flex-wrap">' +
                '<button type="button" data-f3-filter="polls" class="lg-pill px-2.5 py-1 text-[10px] font-bold text-white">' + check(f.polls) + ' استفتاءات</button>' +
                '<button type="button" data-f3-filter="songs" class="lg-pill px-2.5 py-1 text-[10px] font-bold text-white">' + check(f.songs) + ' أغاني</button>' +
                '<button type="button" data-f3-filter="images" class="lg-pill px-2.5 py-1 text-[10px] font-bold text-white">' + check(f.images) + ' صور</button></div>' +
                // Backup
                '<p class="text-[10px] text-gray-300">💾 آخر نسخة احتياطية: ' + esc(lastTxt) + (lastDays != null ? ' (' + (lastDays === 0 ? 'النهاردة' : 'منذ ' + lastDays + ' يوم') + ')' : '') + '</p>' +
                '<button type="button" data-f3-backup="1" class="w-full py-2 rounded-full bg-white/10 text-[11px] font-black text-white">💾 تصدير نسخة احتياطية الآن</button>' +
                // Birthdays
                '<p class="text-[10px] font-bold text-white pt-1">🎂 مناسبات قادمة (7 أيام):</p>' +
                (upcoming.length ? upcoming.map(function (b) {
                    return '<div class="flex items-center justify-between gap-2 text-[10px]"><span class="text-gray-300 truncate flex-1">🎂 ' + esc(b.name) + ' — ' + (b.days === 0 ? 'النهاردة! 🎉' : (b.days === 1 ? 'بكرة' : 'بعد ' + b.days + ' أيام')) + '</span>' +
                        '<button type="button" data-f3-del-bday="' + esc(b.uid) + '" class="lg-pill px-2 py-0.5 text-red-300 font-bold shrink-0">حذف</button></div>';
                }).join('') : '<p class="text-[10px] text-gray-400">مفيش مناسبات قريبة — أضف عيد ميلاد صديق من بروفايله أو من هنا.</p>') +
                '<div class="flex gap-1.5"><input type="text" id="nxl-f3-bday-name" placeholder="اسم الصديق" class="flex-1 min-w-0 bg-black/35 text-[11px] rounded-full px-3 py-1.5 text-white border border-white/15 focus:outline-none">' +
                '<input type="date" id="nxl-f3-bday-date" class="bg-black/35 text-[11px] rounded-full px-2 py-1.5 text-white border border-white/15 focus:outline-none">' +
                '<button type="button" data-f3-add-bday="1" class="lg-pill px-3 py-1.5 text-[10px] font-black text-white shrink-0">＋ إضافة</button></div>' +
                // Lists
                '<p class="text-[10px] font-bold text-white pt-1">📂 قوائمي:</p>' +
                (lists.map(function (l) {
                    return '<div class="flex items-center justify-between gap-2 text-[10px]"><span class="text-gray-300 truncate flex-1">' + esc(l.name) + ' (' + (l.uids || []).length + ')</span>' +
                        (l.id !== 'close' && l.id !== 'following-closely' ? '<button type="button" data-f3-del-list="' + esc(l.id) + '" class="lg-pill px-2 py-0.5 text-red-300 font-bold shrink-0">حذف</button>' : '<span class="text-[9px] text-gray-500 shrink-0">افتراضية</span>') + '</div>';
                }).join('')) +
                '<div class="flex gap-1.5"><input type="text" id="nxl-f3-new-list" placeholder="اسم قائمة جديدة..." class="flex-1 min-w-0 bg-black/35 text-[11px] rounded-full px-3 py-1.5 text-white border border-white/15 focus:outline-none">' +
                '<button type="button" data-f3-new-list="1" class="lg-pill px-3 py-1.5 text-[10px] font-black text-white shrink-0">＋ إنشاء</button></div>' +
                '<p class="text-[9px] text-gray-400">أضف أي شخص لقائمة من بروفايله (زر 📂 في نافذة البروفايل).</p>' +
                // Best friends
                '<p class="text-[10px] font-bold text-white pt-1">👥 أفضل أصدقائك (من تفاعلاتك المحلية):</p>' +
                (best.length ? best.map(function (b, i) {
                    return '<div class="text-[10px] text-gray-300">' + (i + 1) + '. ' + esc(b.name || b.uid) + ' <span class="text-gray-500">(' + b.score + ' نقطة تفاعل)</span></div>';
                }).join('') : '<p class="text-[10px] text-gray-400">لسه مفيش بيانات كفاية — تفاعل مع المنشورات والمحادثات وهتظهر هنا.</p>') +
                // Activity log
                '<p class="text-[10px] font-bold text-white pt-1">📜 سجل نشاطي <button type="button" data-f3-clear-activity="1" class="lg-pill px-2 py-0.5 text-red-300 font-bold">مسح السجل</button></p>' +
                (activity.length ? activity.map(function (a) {
                    return '<div class="text-[10px] text-gray-400">' + esc(new Date(a.ts).toLocaleString()) + ' — ' + esc(a.text) + '</div>';
                }).join('') : '<p class="text-[10px] text-gray-400">لسه مفيش نشاط مسجّل.</p>') +
                '<p class="text-[9px] text-gray-400">كل حاجة هنا محلية على جهازك فقط — القوائم والملاحظات والمناسبات والسجل لا تُرفع لأي سيرفر.</p>';
            box.querySelectorAll('[data-f3-dnd]').forEach(function (b) {
                b.addEventListener('click', function () {
                    if (NXL3.isDND()) NXL3.setDND(0);
                    else NXL3.setDND(Number(b.getAttribute('data-f3-dnd')) || 60);
                });
            });
            box.querySelectorAll('[data-f3-filter]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var t = b.getAttribute('data-f3-filter');
                    var cur = getFilter();
                    NXL3.setFeedFilter(t, !cur[t]);
                });
            });
            box.querySelectorAll('[data-f3-backup]').forEach(function (b) { b.addEventListener('click', function () { NXL3.exportBackupNow(); }); });
            box.querySelectorAll('[data-f3-del-bday]').forEach(function (b) { b.addEventListener('click', function () { NXL3.removeBirthday(b.getAttribute('data-f3-del-bday')); }); });
            box.querySelectorAll('[data-f3-add-bday]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var name = $('nxl-f3-bday-name')?.value || '';
                    var date = $('nxl-f3-bday-date')?.value || '';
                    NXL3.addBirthday(null, name, date, 'عيد ميلاد');
                });
            });
            box.querySelectorAll('[data-f3-new-list]').forEach(function (b) {
                b.addEventListener('click', function () {
                    NXL3.createList($('nxl-f3-new-list')?.value || '');
                });
            });
            box.querySelectorAll('[data-f3-del-list]').forEach(function (b) { b.addEventListener('click', function () { NXL3.deleteList(b.getAttribute('data-f3-del-list')); }); });
            box.querySelectorAll('[data-f3-clear-activity]').forEach(function (b) { b.addEventListener('click', function () { NXL3.clearActivity(); }); });
        } catch (e) {}
    }
    NXL3.renderSettingsPanel = renderSettingsPanel;
    try {
        if (typeof window.openSettingsDrawer === 'function') {
            var origDrawer = window.openSettingsDrawer;
            window.openSettingsDrawer = function () {
                origDrawer();
                setTimeout(renderSettingsPanel, 150);
            };
        }
    } catch (e) {}
    setTimeout(function () { try { renderSettingsPanel(); } catch (e) {} }, 1500);
})();
