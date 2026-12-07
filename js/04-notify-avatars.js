/* NXL js/04-notify-avatars.js — split from the original single-file Nxl.html
   (JS lines 3080-3242). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: نظام الإشعارات الفورية والنغمة (متوافق مع الآيفون والأندرويد) | 5. مكتبة الأفاتارات | 6. قائمة الإجراءات السريعة Liquid Glass */
        /* ==================== نظام الإشعارات الفورية والنغمة (متوافق مع الآيفون والأندرويد) ==================== */
        let nxlNotifyAudioCtx = null;
        function unlockNxlAudio() {
            try {
                const Ctx = window.AudioContext || window.webkitAudioContext;
                if (!Ctx) return null;
                if (!nxlNotifyAudioCtx) nxlNotifyAudioCtx = new Ctx();
                if (nxlNotifyAudioCtx.state === 'suspended') nxlNotifyAudioCtx.resume();
                const buf = nxlNotifyAudioCtx.createBuffer(1, 1, 22050);
                const src = nxlNotifyAudioCtx.createBufferSource();
                src.buffer = buf;
                src.connect(nxlNotifyAudioCtx.destination);
                src.start(0);
                return nxlNotifyAudioCtx;
            } catch (_) { return null; }
        }

        function playNxlNotifySound() {
            if (!soundEnabled) return;
            try {
                const ctx = unlockNxlAudio();
                if (!ctx) return;
                const now = ctx.currentTime;
                [880, 1174.66].forEach((freq, i) => {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(freq, now + i * 0.1);
                    gain.gain.setValueAtTime(0.001, now + i * 0.1);
                    gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.1 + 0.02);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.25);
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start(now + i * 0.1);
                    osc.stop(now + i * 0.1 + 0.27);
                });
            } catch (_) {}
        }

        function refreshNotifyPromptBar() {
            const bar = document.getElementById('ios-notify-prompt-bar');
            if (!bar) return;
            const supported = ('Notification' in window);
            bar.classList.toggle('hidden', !supported || Notification.permission !== 'default');
        }

        window.requestNxlPushAndSound = async () => {
            unlockNxlAudio();
            if (!('Notification' in window)) {
                playNxlNotifySound();
                return showToast('🔊 تم تفعيل الصوت (لإشعارات الآيفون افتح من أيقونة الشاشة الرئيسية)');
            }
            try {
                const perm = await Notification.requestPermission();
                refreshNotifyPromptBar();
                if (perm === 'granted') {
                    playNxlNotifySound();
                    triggerNxlAlert('🔔 NXL', 'تم تفعيل الإشعارات والصوت بنجاح!', 'nxl-test');
                } else {
                    showToast('⚠️ تم رفض الإذن — فعّله من إعدادات المتصفح/الآيفون');
                }
            } catch (_) {
                playNxlNotifySound();
                showToast('🔊 تم تفعيل الصوت');
            }
        };

        window.testNxlNotificationNow = () => {
            unlockNxlAudio();
            triggerNxlAlert('🔔 تجربة NXL', 'النغمة والإشعار شغالين تمام!', 'nxl-test');
        };

        ['click', 'touchend'].forEach(ev => {
            window.addEventListener(ev, () => unlockNxlAudio(), { once: true, passive: true });
        });
        window.addEventListener('load', refreshNotifyPromptBar);

        let lastNxlNotifyTime = 0;
        async function triggerNxlAlert(title = 'NXL', body = 'عندك نشاط جديد على NXL 💬', tag = 'nxl-ping') {
            const nowMs = Date.now();
            if (nowMs - lastNxlNotifyTime < 900) return;
            lastNxlNotifyTime = nowMs;

            playNxlNotifySound();
            triggerHaptic(18);
            if (!document.hidden) showToast(`${title}: ${body}`);

            if (!('Notification' in window) || Notification.permission !== 'granted') return;
            try {
                const reg = await navigator.serviceWorker?.getRegistration();
                if (reg) {
                    await reg.showNotification(title, {
                        body,
                        icon: 'image.png',
                        badge: 'image.png',
                        tag,
                        renotify: true,
                        vibrate: [120, 60, 120]
                    });
                } else {
                    new Notification(title, { body, icon: 'image.png' });
                }
            } catch (_) {}
        }

        /* ==================== 5. مكتبة الأفاتارات ==================== */
        function fallbackAvatarDataUri(gender = 'male', seed = 'NXL') {
            const g = normalizePrivateGender(gender);
            const clean = String(seed || 'NXL').trim().replace(/^@/, '') || 'NXL';
            const letter = (clean[0] || 'N').toUpperCase();
            const bg = g === 'female' ? '#db2777' : '#2563eb';
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="${bg}"/><text x="48" y="61" text-anchor="middle" fill="#fff" font-family="Cairo,sans-serif" font-size="36" font-weight="900">${letter}</text></svg>`;
            return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
        }

        function getDiceBearAvatar(gender = 'male', seed = 'NXL') {
            const g = normalizePrivateGender(gender);
            const cleanSeed = encodeURIComponent((String(seed || 'NXL').trim().replace(/^@/, '') || 'NXL').toLowerCase());
            const style = g === 'female' ? 'adventurer' : 'avataaars';
            const bg = g === 'female' ? 'fce7f3,fbcfe8' : 'dbeafe,e0e7ff';
            return `https://api.dicebear.com/9.x/${style}/svg?seed=${cleanSeed}&backgroundColor=${bg}`;
        }

        function resolveSafeAvatar(avatarUrl, gender, seed, userObj = null) {
            if (userObj && isUserVerified(userObj) && userObj.useCustomVerifiedPhoto !== false && userObj.verifiedCustomPhoto) {
                return userObj.verifiedCustomPhoto;
            }
            const raw = String(avatarUrl || '').trim();
            if (raw.startsWith('data:image/') || (raw.startsWith('https://') && !raw.includes('dicebear.com/7.x') && !raw.includes('dicebear.com/6.x'))) {
                return raw;
            }
            return getDiceBearAvatar(gender, seed);
        }

        function renderAvatarImgHTML(src, gender, seed, extraClasses = '') {
            const safeSrc = resolveSafeAvatar(src, gender, seed);
            const fbSrc = fallbackAvatarDataUri(gender, seed);
            return `<img src="${escapeHTML(safeSrc)}" data-fb="${escapeHTML(fbSrc)}" onerror="if(this.src!==this.dataset.fb){this.src=this.dataset.fb;}" class="w-full h-full object-cover ${extraClasses}" loading="lazy" decoding="async">`;
        }

        /* ==================== 6. قائمة الإجراءات السريعة Liquid Glass ==================== */
        window.openQuickActionsSheet = (title, buttonsConfig = []) => {
            const sheet = document.getElementById('quick-actions-sheet');
            const titleEl = document.getElementById('quick-actions-title');
            const box = document.getElementById('quick-actions-buttons');
            if (!sheet || !box) return;
            if (titleEl) titleEl.innerText = title || 'خيارات سريعة';
            box.innerHTML = '';
            buttonsConfig.forEach(cfg => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = `w-full py-2.5 lg-pill text-xs font-bold ${cfg.danger ? 'text-rose-300 border-rose-500/40' : 'text-white'}`;
                b.innerText = cfg.label;
                b.onclick = () => {
                    window.closeQuickActionsSheet();
                    if (typeof cfg.action === 'function') cfg.action();
                };
                box.appendChild(b);
            });
            sheet.classList.remove('hidden');
        };
        window.closeQuickActionsSheet = () => document.getElementById('quick-actions-sheet')?.classList.add('hidden');

