/* NXL js/09-app-init.js — split from the original single-file Nxl.html
   (JS lines 5483-5758). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 15. تهيئة واجهة المستخدم | ميزات الفضول والأدرينالين والتشجيع والشير */
        /* ==================== 15. تهيئة واجهة المستخدم ==================== */
        function initAppUI() {
            if (!userData) return;

            const myAvatar = resolveSafeAvatar(userData.avatarUrl, userData.privateGender, userData.username || userData.nickname || currentUser?.uid, userData);
            const verified = isUserVerified(userData);
            const verifiedBadge = renderVerifiedBadgeHTML(userData);
            const levelInfo = getLevelInfo(userData.points);
            const streakCount = Number(userData.streakCount) || 1;

            document.getElementById('header-exp-text').innerText = `${levelInfo.coins} عملة • LVL ${levelInfo.level}`;
            document.getElementById('header-streak-badge').innerText = `🔥 ${streakCount}d`;
            document.getElementById('drawer-exp-pill').innerText = `${levelInfo.coins} عملة`;
            document.getElementById('wallet-balance-badge').innerText = `${levelInfo.coins} عملة`;
            document.getElementById('drawer-account-summary').innerText = `${userData.nickname || 'مستخدم'} (@${userData.username || ''}) • LVL ${levelInfo.level}`;

            const hdrAv = document.getElementById('user-header-avatar');
            if (hdrAv) {
                hdrAv.innerHTML = renderAvatarImgHTML(myAvatar, userData.privateGender, userData.username || currentUser?.uid);
                hdrAv.classList.toggle('nxl-verified-avatar-ring', verified);
            }

            const navAv = document.getElementById('nav-profile-avatar');
            if (navAv) {
                navAv.innerHTML = renderAvatarImgHTML(myAvatar, userData.privateGender, userData.username || currentUser?.uid);
            }

            const showOnline = userData.showOnline !== false;
            soundEnabled = userData.soundFx !== false;
            document.getElementById('header-online-indicator').classList.toggle('hidden', !showOnline);

            document.getElementById('profile-nickname').innerText = userData.nickname || 'مستخدم';
            document.getElementById('profile-verified-badge-slot').innerHTML = verifiedBadge;
            document.getElementById('profile-username-display').innerText = `@${userData.username || ''}`;
            document.getElementById('profile-bio-display').innerText = userData.bio || "عضو في مجتمع NXL ✨";
            document.getElementById('profile-status-pill').innerText = userData.statusMood || "🟢 متاح الآن";
            document.getElementById('profile-points').innerText = `${levelInfo.coins} عملة`;
            document.getElementById('profile-rank-title').innerText = `${levelInfo.title} • Level ${levelInfo.level}`;
            document.getElementById('profile-level-bar').style.width = `${levelInfo.progressPct}%`;
            document.getElementById('profile-next-level-hint').innerText = `متبقي ${levelInfo.remaining} عملة للمستوى التالي`;
            document.getElementById('profile-streak-text').innerText = `🔥 سلسلة ${streakCount} يوم`;

            const pVerifyStatus = document.getElementById('profile-verify-status-label');
            const dVerifyStatus = document.getElementById('drawer-verified-status-pill');
            const pReqBox = document.getElementById('profile-verification-request-box');
            const dReqBox = document.getElementById('drawer-verification-request-box');
            const pPhotoBox = document.getElementById('verified-photo-controls');
            const dPhotoBox = document.getElementById('drawer-verified-media-box');

            if (verified) {
                if (pVerifyStatus) { pVerifyStatus.innerText = 'موثق ✓'; pVerifyStatus.className = 'text-[9px] px-2 py-0.5 rounded-full font-black bg-teal-500/20 text-teal-200 border border-teal-400/40'; }
                if (dVerifyStatus) { dVerifyStatus.innerText = 'موثق ✓'; dVerifyStatus.className = 'text-[9px] px-2 py-0.5 rounded-full font-black bg-teal-500/20 text-teal-200 border border-teal-400/40'; }
                pReqBox?.classList.add('hidden');
                dReqBox?.classList.add('hidden');
                pPhotoBox?.classList.remove('hidden'); pPhotoBox?.classList.add('grid');
                dPhotoBox?.classList.remove('hidden'); dPhotoBox?.classList.add('grid');
            } else {
                const pendingLabel = userData.verificationRequestStatus === 'pending' ? 'قيد المراجعة ⏳' : 'غير موثق';
                if (pVerifyStatus) { pVerifyStatus.innerText = pendingLabel; pVerifyStatus.className = 'text-[9px] px-2 py-0.5 rounded-full font-black bg-gray-800 text-amber-300'; }
                if (dVerifyStatus) { dVerifyStatus.innerText = pendingLabel; dVerifyStatus.className = 'text-[9px] px-2 py-0.5 rounded-full font-black bg-gray-800 text-amber-300'; }
                pReqBox?.classList.remove('hidden');
                dReqBox?.classList.remove('hidden');
                pPhotoBox?.classList.add('hidden'); pPhotoBox?.classList.remove('grid');
                dPhotoBox?.classList.add('hidden'); dPhotoBox?.classList.remove('grid');
            }

            const pAv = document.getElementById('profile-avatar-container');
            if (pAv) {
                pAv.innerHTML = renderAvatarImgHTML(myAvatar, userData.privateGender, userData.username || currentUser?.uid);
                pAv.classList.toggle('nxl-verified-avatar-ring', verified);
                ['nxl-frame-fire', 'nxl-frame-diamond', 'nxl-frame-royal', 'nxl-frame-cyber'].forEach(fc => pAv.classList.remove(fc));
                if (userData.activeFrame) pAv.classList.add(userData.activeFrame);
            }
            document.getElementById('my-note-avatar').innerHTML = renderAvatarImgHTML(myAvatar, userData.privateGender, userData.username || currentUser?.uid);

            const loveMyAv = document.getElementById('love-req-my-avatar');
            if (loveMyAv) loveMyAv.src = myAvatar;
            const loveMyNm = document.getElementById('love-req-my-name');
            if (loveMyNm) loveMyNm.innerText = userData.nickname || 'أنت';
            const loveMyHd = document.getElementById('love-req-my-handle');
            if (loveMyHd) loveMyHd.innerText = `@${userData.username || ''}`;

            document.getElementById('settings-nickname').value = userData.nickname || "";
            document.getElementById('settings-bio').value = userData.bio || "";
            document.getElementById('settings-gender').value = normalizePrivateGender(userData.privateGender);
            document.getElementById('settings-status-mood').value = userData.statusMood || "🟢 متاح الآن";
            document.getElementById('settings-show-online').checked = showOnline;
            document.getElementById('settings-sound-fx').checked = soundEnabled;
            document.getElementById('settings-allow-confessions').checked = userData.allowConfessions !== false;

            const savedC1 = userData.themeKey === 'hearts' ? '#ff2a85' : (userData.themeAccent1 || '#ff2a85');
            const savedC2 = userData.themeKey === 'hearts' ? '#f43f5e' : (userData.themeAccent2 || '#ff7300');
            window.applyAccentTheme(savedC1, savedC2, null);

            if (userData.fontScale) {
                const clsMap = { sm: 'text-[11px]', md: 'text-xs', lg: 'text-sm' };
                const chosen = clsMap[userData.fontScale] || 'text-xs';
                document.querySelectorAll('.nxl-scalable-text').forEach(el => {
                    el.classList.remove('text-[11px]', 'text-xs', 'text-sm');
                    el.classList.add(chosen);
                });
            }

            populateMyWeddingFields();
            setupWeddingPartnerAutocomplete();
            setupLovePartnerSearch();
            renderDailyQuestsUI();
            renderBadgesGrid(cachedPosts);
            evaluateCoupleHeartsTheme();

            updateCuriosityAndMysteryUI();
            updateWeeklyWrappedUI();
            renderMajorMilestones();
            updateDataSaverMeterUI();
            loadUserVibesIntoElement(currentUser?.uid, 'profile-vibes-badges');
            updateGhostModeBadge();
            renderBlockedUsersList();
            if (initializedForUid !== currentUser.uid) {
                initializedForUid = currentUser.uid;
                startPostsFeed();
                startGlobalChat();
                startUnifiedUsersListener();
                startPrivateChatsList();
                startConfessionsListener();
                startActivityFeedListener();
                startProfileRadarListener();
                startLoveCardRequestsListener();
                startWeddingContractsListener();
                startWalletLedgerListener();
                startPhotoStoriesListener();
                startPollBattlesListener();
                startFriendQuizLeaderboardListener();
                startTimeCapsulesListener();
                checkFriendQuizUrlQuery();
            }
        }


        /* ==================== ميزات الفضول والأدرينالين والتشجيع والشير ==================== */
        function updateCuriosityAndMysteryUI() {
            const hookEl = document.getElementById('curiosity-hook-text');
            const fomoEl = document.getElementById('fomo-streak-warning');
            const boxBtn = document.getElementById('daily-mystery-box-btn');
            const today = getTodayDateKey();

            if (hookEl) {
                const radarCount = profileRadarList.length;
                const confCount = incomingConfessionsList.length;
                if (confCount > 0) {
                    hookEl.innerText = `🎭 عندك ${confCount} رسالة صراحة سرية — مين بعتهملك؟`;
                } else if (radarCount > 0) {
                    hookEl.innerText = `👁️ ${radarCount} أشخاص دخلوا ملفك الشخصي — شوفهم في الرادار!`;
                } else {
                    hookEl.innerText = `⚡ انشر استفتاء أو شارك رابطك وخلي صحابك يبعتولك صراحة!`;
                }
            }
            const streak = Number(userData?.streakCount) || 1;
            const alreadyOpened = (userData?.lastMysteryBoxDate === today) || (localStorage.getItem('nxl_mystery_date') === today);
            if (fomoEl) {
                fomoEl.innerText = alreadyOpened
                    ? `🔥 سلسلتك ${streak} يوم — ادخل بكرة عشان السلسلة متتصفرش وصندوق الحظ يفتح!`
                    : `🎁 صندوق الحظ اليومي جاهز! افتحه دلوقتي واكسب لحد +50 عملة`;
            }
            if (boxBtn) {
                boxBtn.disabled = alreadyOpened;
                boxBtn.innerText = alreadyOpened ? 'تم الفتح ✓' : 'افتح 🎁';
                boxBtn.classList.toggle('opacity-50', alreadyOpened);
            }
        }

        window.openDailyMysteryBox = async () => {
            if (!currentUser || !userData) return;
            const today = getTodayDateKey();
            if (userData.lastMysteryBoxDate === today || localStorage.getItem('nxl_mystery_date') === today) {
                return showToast('⏳ فتحت صندوق النهاردة — ارجع بكرة لهدية جديدة!');
            }
            const iconEl = document.getElementById('daily-gift-icon');
            const btn = document.getElementById('daily-mystery-box-btn');
            if (btn) btn.disabled = true;
            iconEl?.classList.add('gift-shaking');
            playNxlNotifySound();
            triggerHaptic(25);

            setTimeout(async () => {
                iconEl?.classList.remove('gift-shaking');
                const rewards = [10, 15, 20, 25, 35, 50];
                const won = rewards[Math.floor(Math.random() * rewards.length)];
                localStorage.setItem('nxl_mystery_date', today);
                await update(ref(db, `users/${currentUser.uid}`), { lastMysteryBoxDate: today }).catch(() => {});
                userData.lastMysteryBoxDate = today;
                launchCelebrationSparkles();
                await awardStructuredExp(won, `🎁 مبروك! كسبت من صندوق الحظ`, 'mystery_box');
                updateCuriosityAndMysteryUI();
            }, 900);
        };

        window.shareReferralInvite = async () => {
            if (!userData?.username) return showToast('⚠️ أكمل اسم المستخدم أولاً');
            const refUrl = `${APP_BASE_URL}?ref=${encodeURIComponent(userData.username)}`;
            const msg = `🔥 تعال جرب منصة NXL — اعرف مين دخل ملفك، صراحة مجهولة، وشات بنبض الوفاء!
سجل من رابطي وهتكسب +25 عملة فورية:
${refUrl}`;
            navigator.clipboard?.writeText(refUrl).catch(() => {});
            if (navigator.share) {
                try { await navigator.share({ title: 'دعوة NXL (+25 عملة)', text: msg, url: refUrl }); return; } catch (_) {}
            }
            showToast('🔗 تم نسخ رابط الدعوة (+25 عملة لكل صديق يسجل)!');
        };

        window.shareReflexChallenge = async () => {
            const myScore = Math.max(reflexBest, Number(userData?.bestReflexScore) || 0, 10);
            const myName = userData?.nickname || 'بطل NXL';
            const chUrl = `${APP_BASE_URL}?challenge=${encodeURIComponent(myName)}&score=${myScore}`;
            const msg = `⚔️ تحدي السرعة على NXL!
أنا جبت ${myScore} نقطة في 10 ثواني — تقدر تكسر رقمي؟ 🔥
${chUrl}`;
            navigator.clipboard?.writeText(chUrl).catch(() => {});
            if (navigator.share) {
                try { await navigator.share({ title: 'تحدي سرعة NXL ⚔️', text: msg, url: chUrl }); return; } catch (_) {}
            }
            showToast('⚔️ تم نسخ رابط التحدي — ابعته لصاحبك!');
        };

        function renderBadgesGrid(postsArr) {
            const grid = document.getElementById('profile-badges-grid');
            const countLbl = document.getElementById('badges-count-label');
            if (!grid || !userData) return;
            const list = computeBadges(userData, postsArr || []);
            const unlockedCount = list.filter(b => b.unlocked).length;
            if (countLbl) countLbl.innerText = `${unlockedCount}/${list.length}`;
            grid.innerHTML = list.map(b => `
                <div class="p-2 rounded-2xl border ${b.unlocked ? 'bg-amber-500/15 border-amber-400/45 text-white' : 'bg-black/30 border-white/10 text-gray-500'} flex items-center justify-between gap-1">
                    <span class="font-bold truncate">${escapeHTML(b.name)}</span>
                    <span class="text-[8px] shrink-0">${b.unlocked ? '✓' : escapeHTML(b.desc)}</span>
                </div>
            `).join('');
        }

        window.switchTab = (tabId, btnEl) => {
            triggerHaptic(8);
            window.activeTabId = tabId;
            document.querySelectorAll('.tab-content').forEach(s => {
                s.classList.add('hidden');
                s.classList.remove('tab-liquid-enter');
            });
            const targetSec = document.getElementById(`tab-${tabId}`);
            if (targetSec) {
                targetSec.classList.remove('hidden');
                targetSec.classList.add('tab-liquid-enter');
                const mainEl = document.getElementById('nxl-main-container');
                if (mainEl) mainEl.scrollTop = 0;
            }
            const targetBtn = btnEl || document.querySelector(`.nav-btn[data-tab="${tabId}"]`);
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('is-active'));
            if (targetBtn) {
                targetBtn.classList.add('is-active');
                positionNavLens(targetBtn, false);
            }
            if (tabId !== 'home' && activePlayingMusicKey && String(activePlayingMusicKey).startsWith('post_')) {
                stopGlobalNxlMusicPlayer();
            }
            document.getElementById('nxl-ai-btn')?.classList.toggle('hidden', tabId === 'global' || tabId === 'chats');

            if (tabId === 'global') {
                document.getElementById('global-unread-dot')?.classList.add('hidden');
                const box = document.getElementById('global-messages-box');
                if (box) requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
            }
            if (tabId === 'games') populateMyWeddingFields();
        };

        function escapeHTML(str) {
            if (!str) return '';
            return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        }

