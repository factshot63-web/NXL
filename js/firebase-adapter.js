/* NXL firebase-adapter.js — local-first Firebase-compatible adapter (NEW).
   Loads after js/store.js, before the split app files (js/01-config.js
   calls initializeApp/getAuth/getDatabase at top level, so this file MUST
   define those globals first).

   WHY: the original file did
       import { ... } from "https://www.gstatic.com/firebasejs/10.7.1/..."
   inside a <script type="module">. Offline that import never resolves:
   the module fails to load AT ALL, so zero app code runs — blank screen.
   The same applies to Tailwind CDN and Google Fonts (fixed in the shell
   with local CSS). This adapter provides globals with the EXACT same
   names/signatures the app already uses, so the 17 split files needed
   zero edits.

   HOW IT WORKS
   - Local-first RTDB: every path is mirrored in IndexedDB (store "rtdb")
     plus an in-memory cache. set/update/push/remove/runTransaction and
     get/onValue/query/limitToLast/child all work offline against local
     data, with the same snapshot shape ({exists(), val(), forEach(),
     key}) the app expects.
   - Auth: accounts live in IndexedDB ("accounts") with a SHA-256 password
     hash (never plaintext). Sign-up / sign-in work offline against local
     accounts; onAuthStateChanged fires the cached session immediately.
   - Sync queue: every local write is appended to the "outbox". When the
     device is online AND the real Firebase SDK loads successfully AND a
     real Firebase session exists, outbox ops are replayed to RTDB and
     live onValue subscriptions are attached (remote -> local merge).
     If any of those is missing, writes stay local and the app keeps
     working — no error is ever surfaced for being offline.
   - SDK lazy-load: the real SDK is imported dynamically (dynamic import()
     of the same gstatic ESM URLs) only when navigator.onLine, with an
     8s timeout, retried at most once a minute. A failed load is silent.

   HONEST LIMITS (do not promise otherwise):
   - Multi-user live data, email verification mails and password-reset
     mails inherently need the network; offline they are queued/skipped
     and the app says so via its normal toasts. A cached offline session
     cannot silently re-authenticate to real Firebase (we never store a
     plaintext password), so its writes sync after the user signs in
     online again. Local data is never lost because of this.
   - Presence (.info/connected, onDisconnect) is emulated locally:
     .info/connected reports false offline, true when the SDK is live.
*/
(function () {
    'use strict';

    /* ---------------- utilities ---------------- */
    function clone(v) {
        if (v === undefined) return undefined;
        try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; }
    }
    function normPath(p) {
        return String(p || '').replace(/^\/+|\/+$/g, '');
    }
    function joinPath(a, b) {
        a = normPath(a); b = normPath(b);
        return a && b ? a + '/' + b : (a || b);
    }
    function err(code, message) {
        var e = new Error(message || code);
        e.code = code;
        return e;
    }
    function genKey() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    }
    function sha256(str) {
        try {
            if (window.crypto && crypto.subtle) {
                return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str))
                    .then(function (buf) {
                        return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
                    });
            }
        } catch (e) {}
        var h = 0; // tiny non-crypto fallback (offline old WebViews only)
        for (var i = 0; i < str.length; i++) { h = ((h << 5) - h + str.charCodeAt(i)) | 0; }
        return Promise.resolve('fallback-' + (h >>> 0).toString(16));
    }

    /* ---------------- local RTDB cache ---------------- */
    /* Readiness gate: the split app files load as separate classic
       scripts, and promise microtasks run BETWEEN scripts (unlike a
       single module, where they run after the whole file evaluated).
       Without this gate, the auth listener registered in js/08-auth.js
       would fire (via restoreSession) before js/09-17 had loaded and
       crash on functions not defined yet. So nothing in this adapter
       invokes app code until js/boot.js (loaded last) marks the app
       ready. Local writes/reads still work immediately; only the
       delivery of values to app callbacks waits. */
    var appReady = false;
    var readyQueue = [];
    function whenReady(fn) {
        if (appReady) { try { fn(); } catch (e) {} }
        else readyQueue.push(fn);
    }
    window.__nxlMarkAppReady = function () {
        appReady = true;
        var q = readyQueue; readyQueue = [];
        q.forEach(function (fn) { try { fn(); } catch (e) {} });
    };

    var cache = new Map();          // exact path -> value
    var cacheReady = null;
    var listeners = new Map();      // path -> Set({cb, limit})
    var sdk = null;                 // real Firebase SDK modules once loaded
    var sdkLoading = null;
    var sdkLastTry = 0;
    var sdkLive = false;            // SDK loaded AND authed
    var flushing = false;

    /* Seed the local RTDB mirror from the app's existing localStorage
       fast-caches (nxl_cached_posts/users/chats/stories). The original
       app saved these on every successful online load so the UI could
       open instantly offline; without seeding, the first onValue fire
       after boot would return an empty local snapshot and wipe the
       cached feed the hydrate step had just rendered. Only paths not
       already in IndexedDB are seeded, and seeds are persisted to IDB
       so later boots find them there. */
    function seedFromFastCache() {
        try {
            var posts = NXLStore.fastGet('nxl_cached_posts');
            if (Array.isArray(posts)) posts.forEach(function (p) {
                if (p && p.id && !cache.has('posts/' + p.id)) {
                    var v = Object.assign({}, p); delete v.id;
                    cache.set('posts/' + p.id, v);
                    NXLStore.put('rtdb', { path: 'posts/' + p.id, value: v }).catch(function () {});
                }
            });
            var users = NXLStore.fastGet('nxl_cached_users');
            if (Array.isArray(users)) users.forEach(function (u) {
                if (u && u.uid && !cache.has('users/' + u.uid)) {
                    var uv = Object.assign({}, u); delete uv.uid;
                    cache.set('users/' + u.uid, uv);
                    NXLStore.put('rtdb', { path: 'users/' + u.uid, value: uv }).catch(function () {});
                }
            });
            var uid = null;
            try { uid = localStorage.getItem('nxl_cached_uid'); } catch (e) {}
            var chats = NXLStore.fastGet('nxl_cached_chats');
            if (uid && Array.isArray(chats)) chats.forEach(function (c) {
                if (c && c.targetUid && !cache.has('users/' + uid + '/chats/' + c.targetUid)) {
                    var cv = Object.assign({}, c); delete cv.targetUid;
                    cache.set('users/' + uid + '/chats/' + c.targetUid, cv);
                    NXLStore.put('rtdb', { path: 'users/' + uid + '/chats/' + c.targetUid, value: cv }).catch(function () {});
                }
            });
            var stories = NXLStore.fastGet('nxl_cached_stories');
            if (Array.isArray(stories)) stories.forEach(function (s) {
                if (s && s.id && !cache.has('stories/' + s.id)) {
                    var sv = Object.assign({}, s); delete sv.id;
                    cache.set('stories/' + s.id, sv);
                    NXLStore.put('rtdb', { path: 'stories/' + s.id, value: sv }).catch(function () {});
                }
            });
        } catch (e) {}
    }

    function cacheHydrate() {
        if (cacheReady) return cacheReady;
        cacheReady = NXLStore.all('rtdb').then(function (rows) {
            rows.forEach(function (r) { if (r && r.path) cache.set(r.path, r.value); });
            seedFromFastCache();
            return true;
        }).catch(function () { return false; });
        return cacheReady;
    }
    cacheHydrate();

    function readValue(path) {
        path = normPath(path);
        if (path === '') {
            var root = {};
            cache.forEach(function (v, k) { setNested(root, k.split('/'), v); });
            return Object.keys(root).length ? root : null;
        }
        if (cache.has(path)) return clone(cache.get(path));
        var prefix = path + '/';
        var out = null;
        cache.forEach(function (v, k) {
            if (k.indexOf(prefix) === 0) {
                if (!out) out = {};
                setNested(out, k.slice(prefix.length).split('/'), v);
            }
        });
        return out;
    }
    function setNested(obj, parts, value) {
        var cur = obj;
        for (var i = 0; i < parts.length - 1; i++) {
            if (typeof cur[parts[i]] !== 'object' || cur[parts[i]] === null) cur[parts[i]] = {};
            cur = cur[parts[i]];
        }
        cur[parts[parts.length - 1]] = clone(value);
    }
    function descendants(path) {
        var prefix = path ? path + '/' : '';
        var out = [];
        cache.forEach(function (_, k) {
            if (path === '' || k === path || k.indexOf(prefix) === 0) out.push(k);
        });
        return out;
    }

    function makeSnap(path, value) {
        var key = normPath(path).split('/').pop() || null;
        return {
            key: key,
            exists: function () { return value !== null && value !== undefined; },
            val: function () { return clone(value); },
            forEach: function (cb) {
                if (!value || typeof value !== 'object') return false;
                var keys = Object.keys(value).sort();
                for (var i = 0; i < keys.length; i++) {
                    var child = makeSnap(joinPath(path, keys[i]), value[keys[i]]);
                    if (cb(child) === true) return true;
                }
                return false;
            }
        };
    }
    function queryValue(q) {
        var val = readValue(q.ref.path);
        if (!q.limit || !val || typeof val !== 'object') return val;
        var keys = Object.keys(val).sort().slice(-q.limit);
        var out = {};
        keys.forEach(function (k) { out[k] = val[k]; });
        return out;
    }
    function targetPath(t) { return t && t.__query ? t.ref.path : t.path; }
    function targetValue(t) { return t && t.__query ? queryValue(t) : readValue(t.path); }

    function notify(path) {
        if (!appReady) return; // initial onValue fires deliver current values once ready
        path = normPath(path);
        listeners.forEach(function (set, listenPath) {
            var lp = normPath(listenPath);
            var related = lp === path || path.indexOf(lp + '/') === 0 || lp.indexOf(path + '/') === 0 || lp === '';
            if (!related) return;
            set.forEach(function (entry) {
                try {
                    var t = entry.query ? { __query: true, ref: { path: lp }, limit: entry.query } : { path: lp };
                    entry.cb(makeSnap(lp, targetValue(t)));
                } catch (e) {}
            });
        });
    }
    function persist(path, value) {
        if (value === null || value === undefined) {
            descendants(path).forEach(function (k) {
                cache.delete(k);
                NXLStore.del('rtdb', k).catch(function () {});
            });
            return;
        }
        descendants(path).forEach(function (k) {
            if (k !== path) { cache.delete(k); NXLStore.del('rtdb', k).catch(function () {}); }
        });
        cache.set(path, clone(value));
        NXLStore.put('rtdb', { path: path, value: clone(value) }).catch(function () {});
    }

    function enqueue(op) {
        NXLStore.put('outbox', { op: op.op, path: op.path, value: clone(op.value), ts: Date.now() }).catch(function () {});
        if (typeof window !== 'undefined' && window.NXL && typeof window.NXL.updateOutboxBadge === 'function') {
            try { window.NXL.updateOutboxBadge(); } catch (e) {}
        }
    }

    /* ---------------- SDK lazy load + sync ---------------- */
    function loadSdk() {
        if (sdk) return Promise.resolve(sdk);
        if (sdkLoading) return sdkLoading;
        var now = Date.now();
        if (now - sdkLastTry < 60000) return Promise.reject(new Error('sdk cooldown'));
        sdkLastTry = now;
        if (!navigator.onLine) return Promise.reject(new Error('offline'));
        sdkLoading = Promise.race([
            Promise.all([
                import('https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js'),
                import('https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js'),
                import('https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js')
            ]),
            new Promise(function (_, rej) { setTimeout(function () { rej(new Error('sdk timeout')); }, 8000); })
        ]).then(function (mods) {
            sdk = { appMod: mods[0], authMod: mods[1], dbMod: mods[2], app: null, auth: null, db: null };
            try {
                var cfg = (typeof firebaseConfig !== 'undefined') ? firebaseConfig : null;
                if (cfg) {
                    sdk.app = sdk.appMod.initializeApp(cfg);
                    sdk.auth = sdk.authMod.getAuth(sdk.app);
                    sdk.db = sdk.dbMod.getDatabase(sdk.app);
                    sdk.authMod.onAuthStateChanged(sdk.auth, function (u) {
                        sdkLive = !!u;
                        if (u) flushOutbox();
                    });
                    // live remote -> local merge for paths the app listens to
                    sdkLive = !!sdk.auth.currentUser;
                }
            } catch (e) { sdk = null; throw e; }
            return sdk;
        }).catch(function (e) { sdkLoading = null; throw e; });
        return sdkLoading;
    }
    function tryLoadSdkSoon() {
        if (sdk || !navigator.onLine) return;
        loadSdk().then(function () { attachRemoteListeners(); flushOutbox(); }).catch(function () {});
    }
    function attachRemoteListeners() {
        if (!sdk || !sdk.db) return;
        listeners.forEach(function (_, listenPath) {
            if (listenPath === '.info/connected' || listenPath === '') return;
            try {
                var r = sdk.dbMod.ref(sdk.db, listenPath);
                sdk.dbMod.onValue(r, function (snap) {
                    var v = snap.val();
                    if (v !== null && v !== undefined) {
                        cache.set(normPath(listenPath), clone(v));
                        NXLStore.put('rtdb', { path: normPath(listenPath), value: clone(v) }).catch(function () {});
                        notify(listenPath);
                    }
                }, function () {});
            } catch (e) {}
        });
    }
    function flushOutbox() {
        if (flushing || !sdk || !sdk.db || !sdk.auth || !sdk.auth.currentUser) return;
        flushing = true;
        NXLStore.all('outbox').then(function (ops) {
            ops.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
            var chain = Promise.resolve();
            ops.forEach(function (op) {
                chain = chain.then(function () {
                    var r = sdk.dbMod.ref(sdk.db, op.path);
                    var p;
                    if (op.op === 'set') p = sdk.dbMod.set(r, op.value);
                    else if (op.op === 'update') p = sdk.dbMod.update(r, op.value);
                    else if (op.op === 'remove') p = sdk.dbMod.remove(r);
                    else p = Promise.resolve();
                    return p.then(function () { return NXLStore.del('outbox', op.id); }).catch(function () {});
                });
            });
            return chain;
        }).catch(function () {}).finally(function () { flushing = false; });
    }
    window.addEventListener('online', function () { tryLoadSdkSoon(); });

    /* ---------------- RTDB API (same names as the SDK imports) ---------------- */
    function ref(dbOrPath, path) {
        if (typeof dbOrPath === 'string' && path === undefined) return { path: normPath(dbOrPath) };
        if (path === undefined) return { path: '' };
        return { path: normPath(path) };
    }
    function child(parentRef, path) {
        return { path: joinPath(parentRef && parentRef.path, path) };
    }
    function query(refObj, constraint) {
        return { __query: true, ref: refObj, limit: constraint && constraint.__limitToLast ? constraint.__limitToLast : null };
    }
    function limitToLast(n) { return { __limitToLast: n }; }
    function get(target) {
        return new Promise(function (resolve) {
            whenReady(function () {
                cacheHydrate().then(function () {
                    if (target && target.path === '.info/connected') {
                        resolve(makeSnap('.info/connected', sdkLive));
                    } else {
                        resolve(makeSnap(targetPath(target), targetValue(target)));
                    }
                });
            });
        });
    }
    function set(refObj, value) {
        return cacheHydrate().then(function () {
            persist(refObj.path, value);
            enqueue({ op: 'set', path: refObj.path, value: value });
            notify(refObj.path);
            if (sdk && sdk.db && sdk.auth && sdk.auth.currentUser) {
                try { sdk.dbMod.set(sdk.dbMod.ref(sdk.db, refObj.path), clone(value)).catch(function () {}); } catch (e) {}
            }
        });
    }
    function update(refObj, values) {
        return cacheHydrate().then(function () {
            Object.keys(values || {}).forEach(function (k) {
                var p = joinPath(refObj.path, k);
                persist(p, values[k]);
                enqueue({ op: 'set', path: p, value: values[k] });
            });
            notify(refObj.path);
            if (sdk && sdk.db && sdk.auth && sdk.auth.currentUser) {
                try { sdk.dbMod.update(sdk.dbMod.ref(sdk.db, refObj.path), clone(values)).catch(function () {}); } catch (e) {}
            }
        });
    }
    function push(refObj, value) {
        var key = genKey();
        var newRef = { path: joinPath(refObj.path, key), key: key };
        if (value === undefined) return newRef;
        return set(newRef, value).then(function () { return newRef; });
    }
    function remove(refObj) {
        return cacheHydrate().then(function () {
            persist(refObj.path, null);
            enqueue({ op: 'remove', path: refObj.path });
            notify(refObj.path);
            if (sdk && sdk.db && sdk.auth && sdk.auth.currentUser) {
                try { sdk.dbMod.remove(sdk.dbMod.ref(sdk.db, refObj.path)).catch(function () {}); } catch (e) {}
            }
        });
    }
    function onValue(target, cb, errCb) {
        var path = targetPath(target);
        var limit = target && target.__query ? target.limit : null;
        if (!listeners.has(path)) listeners.set(path, new Set());
        var entry = { cb: cb, query: limit };
        listeners.get(path).add(entry);
        if (path === '.info/connected') {
            whenReady(function () { try { cb(makeSnap(path, sdkLive)); } catch (e) {} });
        } else {
            whenReady(function () {
                cacheHydrate().then(function () {
                    try { cb(makeSnap(path, targetValue(target))); } catch (e) {}
                });
            });
        }
        // when the SDK becomes live, also mirror remote values for this path
        if (sdk && sdk.db && path !== '.info/connected' && path !== '') {
            try {
                sdk.dbMod.onValue(sdk.dbMod.ref(sdk.db, path), function (snap) {
                    var v = snap.val();
                    if (v !== null && v !== undefined) {
                        cache.set(path, clone(v));
                        NXLStore.put('rtdb', { path: path, value: clone(v) }).catch(function () {});
                        notify(path);
                    }
                }, function () {});
            } catch (e) {}
        }
        return function unsubscribe() {
            var set = listeners.get(path);
            if (set) { set.delete(entry); if (!set.size) listeners.delete(path); }
        };
    }
    function runTransaction(refObj, fn) {
        return cacheHydrate().then(function () {
            var cur = readValue(refObj.path);
            var next = fn(clone(cur));
            if (next === undefined) return { committed: false, snapshot: makeSnap(refObj.path, cur) };
            persist(refObj.path, next);
            enqueue({ op: 'set', path: refObj.path, value: next });
            notify(refObj.path);
            if (sdk && sdk.db && sdk.auth && sdk.auth.currentUser) {
                try { sdk.dbMod.runTransaction(sdk.dbMod.ref(sdk.db, refObj.path), fn).catch(function () {}); } catch (e) {}
            }
            return { committed: true, snapshot: makeSnap(refObj.path, next) };
        });
    }
    function onDisconnect(refObj) {
        return {
            set: function () { return Promise.resolve(); },
            update: function () { return Promise.resolve(); },
            remove: function () { return Promise.resolve(); },
            cancel: function () { return Promise.resolve(); }
        };
    }

    /* ---------------- Auth API ---------------- */
    var authObj = { currentUser: null, _listeners: new Set() };
    var browserLocalPersistence = 'local';
    function fireAuth(user) {
        authObj.currentUser = user || null;
        authObj._listeners.forEach(function (cb) {
            try { cb(user || null); } catch (e) {}
        });
    }
    function restoreSession() {
        // session is stored as a plain uid string in the original code
        var uid = null;
        try { uid = localStorage.getItem('nxl_cached_uid'); } catch (e) {}
        if (uid) {
            return NXLStore.get('rtdb', 'users/' + uid).then(function (row) {
                var email = row && row.value && row.value.email ? row.value.email : '';
                return { uid: uid, email: email, emailVerified: localStorage.getItem('nxl_email_verified') === '1' };
            }).catch(function () { return { uid: uid, email: '', emailVerified: false }; });
        }
        return Promise.resolve(null);
    }
    function initializeApp(config) {
        window.__nxlFirebaseConfig = config;
        // kick off SDK load in the background when online; never blocks boot
        setTimeout(tryLoadSdkSoon, 1500);
        return { name: '[DEFAULT]', options: config || {} };
    }
    function getAuth(app) { return authObj; }
    function getDatabase(app) { return { _local: true, app: app }; }
    function setPersistence(auth, persistence) { return Promise.resolve(); }
    function onAuthStateChanged(auth, cb) {
        authObj._listeners.add(cb);
        restoreSession().then(function (u) {
            // gated: the app's auth handler calls initAppUI/render* from
            // later split files; it must not run before they loaded.
            whenReady(function () {
                if (u) fireAuth(u); else { try { cb(null); } catch (e) {} }
            });
        });
        return function () { authObj._listeners.delete(cb); };
    }
    function localAccountByEmail(email) {
        return NXLStore.get('accounts', String(email || '').toLowerCase());
    }
    function createUserWithEmailAndPassword(auth, email, password) {
        email = String(email || '').trim().toLowerCase();
        return localAccountByEmail(email).then(function (existing) {
            if (existing) throw err('auth/email-already-in-use', 'auth/email-already-in-use');
            return sha256(String(password || '')).then(function (hash) {
                var uid = 'local_' + genKey();
                var user = { uid: uid, email: email, emailVerified: false };
                return NXLStore.put('accounts', { email: email, uid: uid, pwHash: hash, emailVerified: false, createdAt: Date.now() })
                    .then(function () {
                        try { localStorage.setItem('nxl_cached_uid', uid); } catch (e) {}
                        fireAuth(user);
                        // online: also create the real Firebase account when possible
                        if (navigator.onLine) {
                            loadSdk().then(function () {
                                if (sdk && sdk.auth) {
                                    return sdk.authMod.createUserWithEmailAndPassword(sdk.auth, email, password)
                                        .then(function (cred) {
                                            try { sdk.authMod.sendEmailVerification(cred.user).catch(function () {}); } catch (e) {}
                                        }).catch(function () {});
                                }
                            }).catch(function () {});
                        }
                        return { user: user };
                    });
            });
        });
    }
    function signInWithEmailAndPassword(auth, email, password) {
        email = String(email || '').trim().toLowerCase();
        // online first: real Firebase sign-in (also refreshes local mirror)
        if (navigator.onLine) {
            return loadSdk().then(function () {
                if (!sdk || !sdk.auth) throw err('auth/network-request-failed', 'auth/network-request-failed');
                return sdk.authMod.signInWithEmailAndPassword(sdk.auth, email, password).then(function (cred) {
                    var u = cred.user;
                    var user = { uid: u.uid, email: u.email || email, emailVerified: !!u.emailVerified };
                    try { localStorage.setItem('nxl_cached_uid', u.uid); } catch (e) {}
                    fireAuth(user);
                    return { user: user };
                });
            }).catch(function (e) {
                // An account created offline exists only locally: real
                // Firebase will answer user-not-found / invalid-credential
                // for it. Fall back to the local account instead of
                // locking the user out of data they created offline.
                if (e && (e.code === 'auth/user-not-found' || e.code === 'auth/invalid-credential')) {
                    return signInLocal(email, password).catch(function () { throw e; });
                }
                if (e && e.code && e.code.indexOf('auth/') === 0 && e.code !== 'auth/network-request-failed') throw e;
                return signInLocal(email, password);
            });
        }
        return signInLocal(email, password);
    }
    function signInLocal(email, password) {
        return localAccountByEmail(email).then(function (acc) {
            if (!acc) throw err('auth/user-not-found', 'auth/user-not-found');
            return sha256(String(password || '')).then(function (hash) {
                if (hash !== acc.pwHash) throw err('auth/invalid-credential', 'auth/invalid-credential');
                var user = { uid: acc.uid, email: email, emailVerified: !!acc.emailVerified };
                try { localStorage.setItem('nxl_cached_uid', acc.uid); } catch (e) {}
                fireAuth(user);
                return { user: user };
            });
        });
    }
    function sendPasswordResetEmail(auth, email) {
        if (navigator.onLine) {
            return loadSdk().then(function () {
                if (sdk && sdk.auth) return sdk.authMod.sendPasswordResetEmail(sdk.auth, email);
                throw err('auth/network-request-failed', 'auth/network-request-failed');
            }).catch(function (e) { throw e; });
        }
        return Promise.reject(err('auth/network-request-failed', 'auth/network-request-failed'));
    }
    /* Wait for a real Firebase session to appear (up to timeoutMs).
       Needed at signup: createUser fires the local account immediately
       while the real SDK account is still being created in the
       background, so sdk.auth.currentUser may appear a few seconds
       after loadSdk() resolves. Without this wait, send/reload would
       wrongly report "no session" right after signup. */
    function waitForSdkUser(timeoutMs) {
        var start = Date.now();
        return new Promise(function (resolve) {
            (function tick() {
                if (sdk && sdk.auth && sdk.auth.currentUser) return resolve(sdk.auth.currentUser);
                if (Date.now() - start >= timeoutMs) return resolve(null);
                setTimeout(tick, 400);
            })();
        });
    }
    function sendEmailVerification(user) {
        // Honest errors only: previously this silently resolved when
        // there was no SDK session (or swallowed real SDK errors), so
        // the UI claimed "link sent" while nothing was ever sent.
        if (!navigator.onLine) return Promise.reject(err('auth/network-request-failed', 'لا يوجد اتصال بالإنترنت — أعد المحاولة بعد عودة النت'));
        return loadSdk().then(function () {
            return waitForSdkUser(8000);
        }).then(function (sdkUser) {
            if (!sdkUser) throw err('auth/no-current-user', 'لا توجد جلسة Firebase حقيقية — سجّل خروجك ثم سجّل دخولك بالإيميل وأنت متصل بالإنترنت');
            return sdk.authMod.sendEmailVerification(sdkUser);
        }).catch(function (e) {
            if (e && e.code && String(e.code).indexOf('auth/') === 0) throw e;
            throw err('auth/network-request-failed', 'تعذّر إرسال رابط التفعيل — تأكد من الإنترنت وحاول مجدداً');
        });
    }
    function reload(user) {
        // ROOT FIX: the old version only set a localStorage flag when
        // the SDK user was verified, but never wrote emailVerified
        // back to authObj.currentUser — the plain local object that
        // checkEmailVerificationNow and the poller actually read.
        // So the check saw stale `false` forever, even after the user
        // clicked the real Firebase link. This version syncs the
        // verified state onto the local user object AND the local
        // accounts record, and throws real errors instead of
        // silently resolving.
        if (!navigator.onLine) return Promise.reject(err('auth/network-request-failed', 'لا يوجد اتصال بالإنترنت — أعد المحاولة بعد عودة النت'));
        return loadSdk().then(function () {
            return waitForSdkUser(5000);
        }).then(function (sdkUser) {
            if (!sdkUser) throw err('auth/no-current-user', 'لا توجد جلسة Firebase حقيقية — سجّل خروجك ثم سجّل دخولك بالإيميل وأنت متصل بالإنترنت');
            return sdk.authMod.reload(sdkUser).then(function () {
                var verified = !!sdkUser.emailVerified;
                if (authObj.currentUser) authObj.currentUser.emailVerified = verified;
                if (user && user !== authObj.currentUser) user.emailVerified = verified;
                try {
                    if (verified) localStorage.setItem('nxl_email_verified', '1');
                    else localStorage.removeItem('nxl_email_verified');
                } catch (e) {}
                var email = String((sdkUser.email || (authObj.currentUser && authObj.currentUser.email) || '')).toLowerCase();
                if (email) {
                    NXLStore.get('accounts', email).then(function (acc) {
                        if (acc) NXLStore.put('accounts', Object.assign({}, acc, { emailVerified: verified })).catch(function () {});
                    }).catch(function () {});
                }
            });
        }).catch(function (e) {
            if (e && e.code && String(e.code).indexOf('auth/') === 0) throw e;
            throw err('auth/network-request-failed', 'تعذّر التحقق من التفعيل — تأكد من الإنترنت وحاول مجدداً');
        });
    }
    function signOut(auth) {
        try { localStorage.removeItem('nxl_cached_uid'); } catch (e) {}
        fireAuth(null);
        if (sdk && sdk.auth) { try { sdk.authMod.signOut(sdk.auth).catch(function () {}); } catch (e) {} }
        return Promise.resolve();
    }

    /* ---------------- expose globals (same names as the SDK imports) ---------------- */
    window.initializeApp = initializeApp;
    window.getAuth = getAuth;
    window.getDatabase = getDatabase;
    window.ref = ref;
    window.set = set;
    window.update = update;
    window.push = push;
    window.onValue = onValue;
    window.get = get;
    window.child = child;
    window.query = query;
    window.limitToLast = limitToLast;
    window.remove = remove;
    window.onDisconnect = onDisconnect;
    window.runTransaction = runTransaction;
    window.createUserWithEmailAndPassword = createUserWithEmailAndPassword;
    window.signInWithEmailAndPassword = signInWithEmailAndPassword;
    window.sendPasswordResetEmail = sendPasswordResetEmail;
    window.sendEmailVerification = sendEmailVerification;
    window.reload = reload;
    window.onAuthStateChanged = onAuthStateChanged;
    window.signOut = signOut;
    window.setPersistence = setPersistence;
    window.browserLocalPersistence = browserLocalPersistence;

    window.NXL = window.NXL || {};
    window.NXL.syncNow = function () { tryLoadSdkSoon(); flushOutbox(); };
    window.NXL.isSdkLive = function () { return sdkLive; };
    window.NXL.outboxCount = function () { return NXLStore.count('outbox'); };
})();
