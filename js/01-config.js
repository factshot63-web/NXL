/* NXL js/01-config.js — split from the original single-file Nxl.html
   (JS lines 2733-2758). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 1. الإعدادات والثوابت */
        /* ==================== 1. الإعدادات والثوابت ==================== */
        const firebaseConfig = {
            apiKey: "AIzaSyDQ8pJMhye-kp5-FjXzVPPw2MDFm9_0A8c",
            authDomain: "mohamed-fc163.firebaseapp.com",
            databaseURL: "https://mohamed-fc163-default-rtdb.firebaseio.com",
            projectId: "mohamed-fc163",
            storageBucket: "mohamed-fc163.firebasestorage.app",
            messagingSenderId: "53405639840",
            appId: "1:53405639840:web:c8ff7cce9d39ade5d555c5",
            measurementId: "G-Z264D8R3LV"
        };

        const APP_BASE_URL = "https://factshot63-web.github.io/NXL/Nxl";
        const INSTAGRAM_BADGE_HANDLE = "@nxl.official";
        const REVEAL_ACTOR_COST_COINS = 15;
        const TRANSFER_FEE_RATE = 0.10;
        const MIN_TRANSFER_COINS = 20;
        const MAX_TRANSFER_COINS = 5000;
        const MIN_WITHDRAW_COINS = 200;
        const COINS_PER_5_EGP = 200;

        const app = initializeApp(firebaseConfig);
        const auth = getAuth(app);
        const db = getDatabase(app);
        setPersistence(auth, browserLocalPersistence).catch(() => {});

