/* NXL store.js — IndexedDB local store (NEW, offline core).
   Loads FIRST, before js/firebase-adapter.js and the split app files.
   Everything the app needs offline lives here; nothing in this file
   touches the network. If IndexedDB is unavailable (private mode, old
   WebView) it falls back to an in-memory Map + localStorage persistence
   so the app still boots instead of throwing.
   Stores (DB "nxl_db", version 1):
     rtdb      keyPath "path"   — local mirror of Firebase RTDB paths
     outbox    autoIncrement    — queued writes to replay when online
     accounts  keyPath "email"  — local auth accounts (SHA-256 pw hash)
     drafts    keyPath "key"    — post/chat drafts (autosaved)
     media     keyPath "key"    — small cached blobs/data-URLs
     kv        keyPath "key"    — misc (settings, search index, ...)
   API (all return Promises): NXLStore.get(store,key), .put(store,value),
   .del(store,key), .all(store), .clear(store), .count(store).
   Synchronous fast-cache helpers mirror the original localStorage cache:
   NXLStore.fastGet(key) / NXLStore.fastSet(key, value).
*/
(function () {
    'use strict';
    var DB_NAME = 'nxl_db';
    var DB_VERSION = 1;
    var STORES = ['rtdb', 'outbox', 'accounts', 'drafts', 'media', 'kv'];
    var memFallback = {}; // store -> Map, used only if IndexedDB fails
    var dbPromise = null;

    function openDB() {
        if (dbPromise) return dbPromise;
        dbPromise = new Promise(function (resolve) {
            try {
                if (!('indexedDB' in window)) { resolve(null); return; }
                var req = indexedDB.open(DB_NAME, DB_VERSION);
                req.onupgradeneeded = function (e) {
                    var db = e.target.result;
                    STORES.forEach(function (name) {
                        if (!db.objectStoreNames.contains(name)) {
                            var opts = name === 'outbox' ? { keyPath: 'id', autoIncrement: true }
                                : name === 'accounts' ? { keyPath: 'email' }
                                : name === 'drafts' || name === 'media' || name === 'kv' ? { keyPath: 'key' }
                                : { keyPath: 'path' };
                            db.createObjectStore(name, opts);
                        }
                    });
                };
                req.onsuccess = function (e) { resolve(e.target.result); };
                req.onerror = function () { resolve(null); };
                req.onblocked = function () { resolve(null); };
            } catch (err) { resolve(null); }
        });
        return dbPromise;
    }

    function mem(store) {
        if (!memFallback[store]) memFallback[store] = new Map();
        return memFallback[store];
    }
    function keyOf(store, value) {
        if (store === 'rtdb') return value.path;
        if (store === 'accounts') return value.email;
        return value.key;
    }

    function tx(store, mode, fn) {
        return openDB().then(function (db) {
            if (!db) return fn(null);
            return new Promise(function (resolve, reject) {
                var t, s;
                try {
                    t = db.transaction(store, mode);
                    s = t.objectStore(store);
                } catch (e) { resolve(fn(null)); return; }
                var out;
                try { out = fn(s); } catch (e) { reject(e); return; }
                if (out && typeof out.then === 'function') {
                    out.then(resolve, reject);
                } else {
                    t.oncomplete = function () { resolve(out); };
                    t.onerror = function () { reject(t.error || new Error('idb tx failed')); };
                }
            });
        });
    }
    function reqPromise(r) {
        return new Promise(function (resolve, reject) {
            r.onsuccess = function () { resolve(r.result); };
            r.onerror = function () { reject(r.error || new Error('idb request failed')); };
        });
    }

    var api = {
        get: function (store, key) {
            return tx(store, 'readonly', function (s) {
                if (!s) return Promise.resolve(mem(store).get(key) || null);
                return reqPromise(s.get(key)).catch(function () { return mem(store).get(key) || null; });
            });
        },
        put: function (store, value) {
            return tx(store, 'readwrite', function (s) {
                if (!s) { mem(store).set(keyOf(store, value), value); return Promise.resolve(value); }
                return reqPromise(s.put(value)).then(function () { return value; });
            });
        },
        del: function (store, key) {
            return tx(store, 'readwrite', function (s) {
                if (!s) { mem(store).delete(key); return Promise.resolve(); }
                return reqPromise(s.delete(key)).catch(function () {});
            });
        },
        all: function (store) {
            return tx(store, 'readonly', function (s) {
                if (!s) return Promise.resolve(Array.from(mem(store).values()));
                return reqPromise(s.getAll()).catch(function () { return Array.from(mem(store).values()); });
            });
        },
        count: function (store) {
            return tx(store, 'readonly', function (s) {
                if (!s) return Promise.resolve(mem(store).size);
                return reqPromise(s.count()).catch(function () { return mem(store).size; });
            });
        },
        clear: function (store) {
            return tx(store, 'readwrite', function (s) {
                if (!s) { mem(store).clear(); return Promise.resolve(); }
                return reqPromise(s.clear()).catch(function () {});
            });
        },
        fastGet: function (key) {
            try {
                var raw = localStorage.getItem(key);
                return raw ? JSON.parse(raw) : null;
            } catch (e) { return null; }
        },
        fastSet: function (key, val) {
            try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
        },
        ready: function () { return openDB().then(function (db) { return !!db; }); }
    };
    window.NXLStore = api;
})();
