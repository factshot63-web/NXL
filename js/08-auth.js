/* NXL js/08-auth.js — split from the original single-file Nxl.html
   (JS lines 4863-5482). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 13. الصراحة المجهولة | 14. المصادقة وحساب المستخدم | شاشة البداية (HOMOS) + الكاش الفوري للنت البطيء */
        /* ==================== 13. الصراحة المجهولة ==================== */
        async function checkDirectConfessQuery() {
            if (directConfessChecked) return;
            directConfessChecked = true;
            const params = new URLSearchParams(window.location.search);
            const targetUsername = params.get('confess')?.trim().toLowerCase().replace(/^@/, '');
            if (!targetUsername) return;
            try {
                const uidSnap = await get(child(ref(db), `usernames/${targetUsername}`));
                if (!uidSnap.exists()) return;
                const targetUid = uidSnap.val();
                const uSnap = await get(child(ref(db), `users/${targetUid}`));
                if (!uSnap.exists()) return;
                const targetUser = uSnap.val();
                if (targetUser.allowConfessions === false) return showToast('🔒 هذا المستخدم قفل رسائل الصراحة');
                pendingDirectConfessTargetUid = targetUid;
                document.getElementById('direct-confess-target-name').innerText = `${targetUser.nickname || targetUsername} (@${targetUsername})`;
                document.getElementById('direct-confess-modal').classList.remove('hidden');
            } catch (_) {}
        }

        window.applyConfessTemplate = (tpl) => {
            const ta = document.getElementById('direct-confess-textarea');
            if (ta) { ta.value = tpl + ' '; ta.focus(); }
        };

        async function createAnonymousConfessionThread(targetUid, text) {
            const nowTs = Date.now();
            const newConfRef = await push(ref(db, `confessions/${targetUid}`), {
                ownerUid: targetUid,
                text,
                senderUid: currentUser?.uid || null,
                senderNickname: userData?.nickname || null,
                senderUsername: userData?.username || null,
                senderAvatar: resolveSafeAvatar(userData?.avatarUrl, userData?.privateGender, userData?.username, userData),
                revealStatus: 'hidden',
                ownerReply: '',
                timestamp: nowTs,
                lastActivity: nowTs
            });
            return newConfRef.key;
        }

        document.getElementById('send-direct-confess-btn')?.addEventListener('click', async () => {
            const ta = document.getElementById('direct-confess-textarea');
            const text = ta?.value.trim();
            if (!text) return showToast('⚠️ اكتب رسالتك المجهولة أولاً');
            if (!pendingDirectConfessTargetUid) return;
            window.showNxlLoader('جاري إرسال الصراحة...');
            try {
                await createAnonymousConfessionThread(pendingDirectConfessTargetUid, text);
                ta.value = '';
                document.getElementById('direct-confess-modal').classList.add('hidden');
                showToast('🎭 تم إرسال صراحتك المجهولة بنجاح!');
            } catch (err) { showToast(`⚠️ ${firebaseErrorMessage(err)}`); }
            finally { window.hideNxlLoader(); }
        });

        /* ==================== 14. المصادقة وحساب المستخدم ==================== */
        const modeLoginTab = document.getElementById('mode-login-tab');
        const modeSignupTab = document.getElementById('mode-signup-tab');
        const loginBtn = document.getElementById('login-btn');
        const signupBtn = document.getElementById('signup-btn');
        const authPassInput = document.getElementById('auth-password');
        const authSignupUsernameInput = document.getElementById('auth-signup-username');

        function setAuthMode(mode) {
            const isLogin = mode === 'login';
            modeLoginTab.className = `py-2 rounded-full text-xs font-bold transition ${isLogin ? 'gradient-bg text-white' : 'text-gray-300 hover:text-white'}`;
            modeSignupTab.className = `py-2 rounded-full text-xs font-bold transition ${!isLogin ? 'gradient-bg text-white' : 'text-gray-300 hover:text-white'}`;
            loginBtn.classList.toggle('hidden', !isLogin);
            signupBtn.classList.toggle('hidden', isLogin);
            authSignupUsernameInput?.classList.toggle('hidden', isLogin);
            document.getElementById('auth-email').placeholder = isLogin ? 'البريد الإلكتروني أو @username' : 'البريد الإلكتروني';
            authPassInput.autocomplete = isLogin ? 'current-password' : 'new-password';
        }
        modeLoginTab.addEventListener('click', () => setAuthMode('login'));
        modeSignupTab.addEventListener('click', () => setAuthMode('signup'));

        function updateSetupAvatarPreview() {
            const previewEl = document.getElementById('setup-avatar-preview');
            if (!previewEl) return;
            const g = normalizePrivateGender(document.getElementById('setup-private-gender')?.value);
            const seed = document.getElementById('setup-username')?.value.trim() || document.getElementById('setup-nickname')?.value.trim() || 'NXL';
            previewEl.innerHTML = renderAvatarImgHTML(null, g, seed);
        }

        document.getElementById('setup-private-gender')?.addEventListener('change', updateSetupAvatarPreview);
        document.getElementById('setup-username')?.addEventListener('input', updateSetupAvatarPreview);
        document.getElementById('setup-nickname')?.addEventListener('input', updateSetupAvatarPreview);
        updateSetupAvatarPreview();

        function formatRelativeTime(ts) {
            const num = Number(ts);
            if (!Number.isFinite(num) || num <= 0) return '';
            const diffSec = Math.max(0, Math.floor((Date.now() - num) / 1000));
            if (diffSec < 60) return 'الآن';
            const diffMin = Math.floor(diffSec / 60);
            if (diffMin < 60) return `${diffMin} د`;
            const diffHr = Math.floor(diffMin / 60);
            if (diffHr < 24) return `${diffHr} س`;
            return `${Math.floor(diffHr / 24)} ي`;
        }

        window.openPostLightbox = (postId) => {
            const src = postImageRegistry[postId];
            if (!src) return;
            document.getElementById('post-lightbox-img').src = src;
            document.getElementById('post-lightbox-modal').classList.remove('hidden');
        };

        window.closePostLightbox = () => {
            document.getElementById('post-lightbox-modal').classList.add('hidden');
            document.getElementById('post-lightbox-img').src = '';
        };

        get(ref(db, 'ai_knowledge_base')).then((snapshot) => {
            if (snapshot.exists()) dynamicAiKnowledge = snapshot.val();
        }).catch(() => {});

        get(ref(db, 'love_card_quotes')).then((snapshot) => {
            const list = [];
            if (snapshot.exists()) {
                snapshot.forEach((childSnap) => {
                    const val = childSnap.val();
                    const text = typeof val === 'string' ? val.trim() : String(val?.text || '').trim();
                    if (text) list.push(text);
                });
            }
            externalLoveQuotesList = list;
        }).catch(() => {});

        function pickNextLoveQuote() {
            const pool = externalLoveQuotesList.length > 0 ? externalLoveQuotesList : DEFAULT_LOVE_QUOTES;
            const unused = pool.filter((q) => !usedLoveQuotesSet.has(q));
            const candidates = unused.length > 0 ? unused : pool;
            const chosen = candidates[Math.floor(Math.random() * candidates.length)];
            usedLoveQuotesSet.add(chosen);
            return chosen;
        }

        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        let audioCtx = null;
        function playAppSound(type) {
            if (!soundEnabled) return;
            try {
                if (!audioCtx && AudioContextClass) audioCtx = new AudioContextClass();
                if (!audioCtx) return;
                if (audioCtx.state === 'suspended') audioCtx.resume();
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.connect(gain); gain.connect(audioCtx.destination);
                osc.frequency.setValueAtTime(type === 'click' ? 420 : 620, audioCtx.currentTime);
                osc.frequency.exponentialRampToValueAtTime(210, audioCtx.currentTime + 0.03);
                gain.gain.setValueAtTime(0.03, audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.03);
                osc.start(); osc.stop(audioCtx.currentTime + 0.03);
            } catch(e) {}
        }
        document.addEventListener('click', (e) => {
            if (e.target.closest('button') || e.target.closest('.interactive-press')) playAppSound('click');
        });

        const BLOCKED_EMAIL_DOMAINS = new Set([
            'test.com', 'example.com', 'example.org', 'example.net', 'fake.com', 'fakemail.com',
            'tempmail.com', 'temp-mail.org', 'temp-mail.io', '10minutemail.com', '10minutemail.net',
            'guerrillamail.com', 'guerrillamail.org', 'guerrillamail.net', 'sharklasers.com',
            'mailinator.com', 'yopmail.com', 'yopmail.fr', 'trashmail.com', 'trashmail.net',
            'getnada.com', 'dispostable.com', 'maildrop.cc', 'mohmal.com', 'throwawaymail.com',
            'mintemail.com', 'emailondeck.com', 'fakeinbox.com', 'burnermail.io', 'tempail.com',
            'moakt.com', 'mytemp.email', 'mailnesia.com', 'spamgourmet.com', 'asdf.com', 'aaa.com'
        ]);
        function isDisposableOrFakeEmail(email) {
            const clean = String(email || '').trim().toLowerCase();
            if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(clean)) return true;
            const parts = clean.split('@');
            const local = parts[0] || '';
            const domain = parts[1] || '';
            if (local.length < 2 || BLOCKED_EMAIL_DOMAINS.has(domain)) return true;
            const domainLabel = domain.split('.')[0] || '';
            if (/^\d+$/.test(domainLabel) || domainLabel.length < 2) return true;
            if (local === domainLabel && ['test', 'fake', 'demo', 'admin', 'asdf', 'user'].includes(local)) return true;
            return false;
        }

        let verifyEmailPollTimer = null;
        function stopVerifyEmailPolling() {
            if (verifyEmailPollTimer) { clearInterval(verifyEmailPollTimer); verifyEmailPollTimer = null; }
        }
        function startVerifyEmailPolling() {
            stopVerifyEmailPolling();
            verifyEmailPollTimer = setInterval(async () => {
                if (!auth.currentUser) return stopVerifyEmailPolling();
                try {
                    await reload(auth.currentUser);
                    if (auth.currentUser.emailVerified) {
                        stopVerifyEmailPolling();
                        localStorage.setItem('nxl_email_verified', '1');
                        document.getElementById('verify-email-screen')?.classList.add('hidden');
                        location.reload();
                    }
                } catch (_) {}
            }, 5000);
        }

        window.checkEmailVerificationNow = async () => {
            if (!auth.currentUser) return;
            window.showNxlLoader('جاري التحقق من التفعيل...');
            try {
                await reload(auth.currentUser);
                if (auth.currentUser.emailVerified) {
                    stopVerifyEmailPolling();
                    localStorage.setItem('nxl_email_verified', '1');
                    document.getElementById('verify-email-screen')?.classList.add('hidden');
                    showToast('✅ تم تأكيد بريدك الإلكتروني بنجاح!');
                    location.reload();
                } else {
                    showToast('⏳ البريد لم يُفعّل بعد — اضغط على الرابط في بريدك أو Spam');
                }
            } catch (e) {
                showToast(`⚠️ ${firebaseErrorMessage(e)}`);
            } finally {
                window.hideNxlLoader();
            }
        };

        window.resendVerificationEmailNow = async () => {
            if (!auth.currentUser) return;
            window.showNxlLoader('جاري إعادة إرسال الرابط...');
            try {
                await sendEmailVerification(auth.currentUser);
                showToast('📧 تم إرسال رابط التفعيل من جديد — راجع بريدك والـ Spam');
            } catch (e) {
                showToast(`⚠️ ${firebaseErrorMessage(e)}`);
            } finally {
                window.hideNxlLoader();
            }
        };

        window.logoutFromVerifyScreen = async () => {
            stopVerifyEmailPolling();
            localStorage.removeItem('nxl_email_verified');
            localStorage.removeItem('nxl_cached_uid');
            document.getElementById('verify-email-screen')?.classList.add('hidden');
            await signOut(auth).catch(() => {});
            location.reload();
        };

        signupBtn.addEventListener('click', async () => {
            const email = document.getElementById('auth-email').value.trim();
            const pass = document.getElementById('auth-password').value;
            const rawUname = (authSignupUsernameInput?.value || '').trim().toLowerCase().replace(/^@/, '');
            if (!email || pass.length < 6) return showToast("⚠️ بريد غير صحيح أو كلمة مرور أقل من 6 أحرف");
            if (isDisposableOrFakeEmail(email)) return showToast("⚠️ استخدم بريد إلكتروني حقيقي (الإيميلات الوهمية والمؤقتة غير مسموحة)");
            if (rawUname && !/^[a-z0-9_]{3,20}$/.test(rawUname)) return showToast("⚠️ اليوزرنيم إنجليزي وأرقام فقط (3-20)");

            signupBtn.disabled = true;
            window.showNxlLoader('جاري إنشاء حسابك وإرسال رابط التفعيل...');
            try {
                const cred = await createUserWithEmailAndPassword(auth, email, pass);
                if (cred?.user) {
                    // Surface real send failures instead of swallowing
                    // them: the old .catch(()=>{}) let the UI imply a
                    // link was sent when nothing was ever sent.
                    await sendEmailVerification(cred.user).catch((e) => { showToast(`⚠️ ${firebaseErrorMessage(e)}`); });
                }
                if (rawUname && cred?.user?.uid) {
                    const existingSnap = await get(child(ref(db), `usernames/${rawUname}`)).catch(() => null);
                    if (!existingSnap || !existingSnap.exists()) {
                        await set(ref(db, `usernames/${rawUname}`), cred.user.uid).catch(() => {});
                        await set(ref(db, `user_auth_lookup/${rawUname}`), email).catch(() => {});
                        document.getElementById('setup-username').value = rawUname;
                    } else {
                        showToast('ℹ️ تم إنشاء الحساب، اختر اسم مستخدم آخر غير محجوز');
                    }
                }
            } catch (err) {
                showToast(`⚠️ ${firebaseErrorMessage(err)}`);
            } finally {
                signupBtn.disabled = false;
                window.hideNxlLoader();
            }
        });

        loginBtn.addEventListener('click', async () => {
            let identifier = document.getElementById('auth-email').value.trim();
            const pass = document.getElementById('auth-password').value;
            if (!identifier || !pass) return showToast("⚠️ أدخل البريد أو اليوزرنيم وكلمة المرور");
            loginBtn.disabled = true;
            window.showNxlLoader('جاري تسجيل الدخول...');
            try {
                let emailToSignIn = identifier;
                if (!identifier.includes('@')) {
                    const cleanU = identifier.toLowerCase().replace(/^@/, '');
                    const lookupSnap = await get(child(ref(db), `user_auth_lookup/${cleanU}`));
                    if (lookupSnap.exists() && lookupSnap.val()) {
                        emailToSignIn = String(lookupSnap.val());
                    } else {
                        const uidSnap = await get(child(ref(db), `usernames/${cleanU}`));
                        if (uidSnap.exists() && uidSnap.val()) {
                            const uSnap = await get(child(ref(db), `users/${uidSnap.val()}/email`));
                            if (uSnap.exists() && uSnap.val()) emailToSignIn = String(uSnap.val());
                        }
                    }
                }
                await signInWithEmailAndPassword(auth, emailToSignIn, pass);
            } catch (err) { showToast(`⚠️ ${firebaseErrorMessage(err)}`); }
            finally {
                loginBtn.disabled = false;
                window.hideNxlLoader();
            }
        });

        document.getElementById('auth-password').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                if (!loginBtn.classList.contains('hidden')) loginBtn.click();
                else signupBtn.click();
            }
        });

        document.getElementById('forgot-pass-btn').addEventListener('click', () => {
            const email = document.getElementById('auth-email').value.trim();
            if (!email) return showToast("⚠️ اكتب بريدك الإلكتروني أولاً");
            sendPasswordResetEmail(auth, email)
                .then(() => showToast("📧 تم إرسال رابط الاستعادة لبريدك"))
                .catch(err => showToast(`⚠️ ${firebaseErrorMessage(err)}`));
        });

        document.getElementById('drawer-logout-btn').addEventListener('click', async () => {
            cleanupAllSessionListeners();
            activeSessionUid = null;
            await signOut(auth).catch(() => {});
            location.reload();
        });

        /* ==================== شاشة البداية (HOMOS) + الكاش الفوري للنت البطيء ==================== */
        let splashDismissed = false;
        function hideNxlSplash() {
            if (splashDismissed) return;
            splashDismissed = true;
            const sp = document.getElementById('nxl-splash-screen');
            if (!sp) return;
            sp.classList.add('nxl-splash-hide');
            setTimeout(() => sp.classList.add('hidden'), 430);
        }

        function saveFastOfflineCache(key, val) {
            try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
        }
        function loadFastOfflineCache(key) {
            try {
                const raw = localStorage.getItem(key);
                return raw ? JSON.parse(raw) : null;
            } catch (_) { return null; }
        }

        // تم نقل hydrateInstantCacheOnBoot لنهاية السكربت لتفادي TDZ وضمان فتح فوري من الكاش

        const pendingUrlParams = new URLSearchParams(window.location.search);
        const pendingRefCode = (pendingUrlParams.get('ref') || '').trim().toLowerCase().replace(/^@/, '');
        if (pendingRefCode) localStorage.setItem('nxl_pending_ref', pendingRefCode);
        const pendingChallengeBy = (pendingUrlParams.get('challenge') || '').trim();
        const pendingChallengeScore = Number(pendingUrlParams.get('score')) || 0;

        onAuthStateChanged(auth, async (user) => {
            checkDirectConfessQuery().catch(() => {});
            if (user && !user.emailVerified) {
                localStorage.removeItem('nxl_email_verified');
                localStorage.removeItem('nxl_cached_uid');
                document.getElementById('auth-screen')?.classList.add('hidden');
                document.getElementById('setup-profile-screen')?.classList.add('hidden');
                hideNxlSplash();
                const veAddr = document.getElementById('verify-email-address');
                if (veAddr) veAddr.innerText = user.email || '';
                document.getElementById('verify-email-screen')?.classList.remove('hidden');
                startVerifyEmailPolling();
                return;
            }
            stopVerifyEmailPolling();
            document.getElementById('verify-email-screen')?.classList.add('hidden');
            if (user) {
                localStorage.setItem('nxl_email_verified', '1');
                localStorage.setItem('nxl_cached_uid', user.uid);
                document.getElementById('auth-screen')?.classList.add('hidden');
                hideNxlSplash();
                if (pendingChallengeBy && pendingChallengeScore > 0) {
                    setTimeout(() => {
                        showToast(`⚔️ ${pendingChallengeBy} تحداك تكسر رقمه (${pendingChallengeScore} نقطة)!`);
                        window.openReflexGameModal();
                    }, 900);
                }
                if (activeSessionUid !== user.uid) {
                    cleanupAllSessionListeners();
                    activeSessionUid = user.uid;
                }
                currentUser = user;
                document.getElementById('auth-screen').classList.add('hidden');

                const myOnlineRef = ref(db, `users/${user.uid}/isOnline`);
                const connUnsub = onValue(ref(db, '.info/connected'), (snap) => {
                    if (snap.val() === true) {
                        onDisconnect(myOnlineRef).set(false);
                        set(myOnlineRef, userData?.showOnline !== false);
                    }
                });
                registerSessionListener(connUnsub);

                const userUnsub = onValue(ref(db, `users/${user.uid}`), async (snapshot) => {
                    if (snapshot.exists()) {
                        userData = snapshot.val();
                        saveFastOfflineCache('nxl_cached_user', userData);
                        const fixedAvatar = resolveSafeAvatar(userData.avatarUrl, userData.privateGender, userData.username || userData.nickname || user.uid, userData);
                        if (userData.avatarUrl !== fixedAvatar) {
                            userData.avatarUrl = fixedAvatar;
                            update(ref(db, `users/${user.uid}`), { avatarUrl: fixedAvatar }).catch(() => {});
                        }
                        if (userData.username && userData.lastActiveDate !== getTodayDateKey()) {
                            await syncDailyStreak(user.uid, userData);
                        }
                        initAppUI();
                        if (!userData.username) {
                            document.getElementById('setup-profile-screen').classList.remove('hidden');
                            updateSetupAvatarPreview();
                        }
                    } else {
                        document.getElementById('setup-profile-screen').classList.remove('hidden');
                        updateSetupAvatarPreview();
                    }
                });
                registerSessionListener(userUnsub);
            } else {
                localStorage.removeItem('nxl_cached_uid');
                localStorage.removeItem('nxl_cached_user');
                cleanupAllSessionListeners();
                activeSessionUid = null;
                currentUser = null;
                userData = null;
                setHeartsThemeActive(false);
                document.getElementById('auth-screen').classList.remove('hidden');
                hideNxlSplash();
            }
        });

        document.getElementById('save-profile-btn').addEventListener('click', async () => {
            if (!currentUser) return;
            const nickname = document.getElementById('setup-nickname').value.trim();
            const username = document.getElementById('setup-username').value.trim().toLowerCase().replace(/^@/, '');
            const privateGender = normalizePrivateGender(document.getElementById('setup-private-gender').value);
            const bio = document.getElementById('setup-bio').value.trim() || "عضو في مجتمع NXL ✨";
            if (nickname.length < 2 || nickname.length > 24) return showToast("⚠️ اللقب من 2 إلى 24 حرفاً");
            if (!/^[a-z0-9_]{3,20}$/.test(username)) return showToast("⚠️ اليوزرنيم إنجليزي وأرقام فقط (3-20)");

            const saveBtn = document.getElementById('save-profile-btn');
            saveBtn.disabled = true;
            window.showNxlLoader('جاري حفظ هويتك...');
            try {
                const existingSnap = await get(child(ref(db), `usernames/${username}`));
                if (existingSnap.exists() && existingSnap.val() !== currentUser.uid) {
                    throw new Error('USERNAME_TAKEN');
                }
                await set(ref(db, `usernames/${username}`), currentUser.uid);

                const avatarUrl = getDiceBearAvatar(privateGender, username);
                const today = getTodayDateKey();
                const nextUser = {
                    ...(userData || {}),
                    uid: currentUser.uid,
                    nickname, username, privateGender, bio, avatarUrl,
                    email: currentUser.email,
                    joinedAt: Date.now(),
                    lastActiveDate: today,
                    streakCount: 1,
                    dailyQuests: { date: today, postDone: false, engageCount: 0, confessShared: false },
                    points: 10,
                    isVerified: false,
                    verified: false,
                    isOnline: true,
                    showOnline: true,
                    soundFx: true,
                    allowConfessions: true,
                    heartsCoupleThemeEnabled: false,
                    statusMood: "🟢 متاح الآن",
                    themeAccent1: "#ff2a85",
                    themeAccent2: "#ff7300",
                    themeKey: "neon"
                };
                await set(ref(db, `users/${currentUser.uid}`), nextUser);
                await recordCoinLedger(currentUser.uid, 'welcome_bonus', 10, { note: 'رصيد ترحيبي' });
                const refHandle = (localStorage.getItem('nxl_pending_ref') || '').trim().toLowerCase();
                if (refHandle && refHandle !== username) {
                    try {
                        const refUidSnap = await get(child(ref(db), `usernames/${refHandle}`));
                        if (refUidSnap.exists() && refUidSnap.val() !== currentUser.uid) {
                            const refUid = refUidSnap.val();
                            await runTransaction(ref(db, `users/${currentUser.uid}/points`), (c) => (Number(c) || 0) + 25);
                            await runTransaction(ref(db, `users/${refUid}/points`), (c) => (Number(c) || 0) + 25);
                            await recordCoinLedger(currentUser.uid, 'referral_bonus', 25, { note: `مكافأة دعوة من @${refHandle}` });
                            await recordCoinLedger(refUid, 'referral_reward', 25, { note: `دعوة صديق جديد @${username}` });
                            await push(ref(db, `activities/${refUid}`), {
                                actorUid: currentUser.uid,
                                actorName: nickname,
                                actorUsername: username,
                                actorAvatar: avatarUrl,
                                actionType: 'دعوة ناجحة 🚀',
                                detail: `سجل @${username} عبر رابطك وكسبت +25 عملة!`,
                                revealed: true,
                                timestamp: Date.now()
                            });
                            localStorage.removeItem('nxl_pending_ref');
                        }
                    } catch (_) {}
                }
                if (currentUser.email) await set(ref(db, `user_auth_lookup/${username}`), currentUser.email).catch(() => {});
                userData = nextUser;
                document.getElementById('setup-profile-screen').classList.add('hidden');
                initAppUI();
            } catch (err) {
                showToast(err.message === 'USERNAME_TAKEN' ? '⚠️ اسم المستخدم محجوز' : `⚠️ ${firebaseErrorMessage(err)}`);
            } finally {
                saveBtn.disabled = false;
                window.hideNxlLoader();
            }
        });

        function firebaseErrorMessage(err) {
            const code = err?.code || '';
            const messages = {
                'auth/email-already-in-use': 'البريد الإلكتروني مستخدم بالفعل',
                'auth/invalid-email': 'صيغة البريد الإلكتروني غير صحيحة',
                'auth/weak-password': 'كلمة المرور ضعيفة (6 أحرف على الأقل)',
                'auth/user-not-found': 'لا يوجد حساب بهذا البريد',
                'auth/wrong-password': 'كلمة المرور غير صحيحة',
                'auth/invalid-credential': 'البيانات أو كلمة المرور غير صحيحة',
                'auth/network-request-failed': 'مشكلة في الاتصال بالإنترنت',
                'auth/no-current-user': 'لا توجد جلسة تحقق حقيقية — سجّل خروجك ثم سجّل دخولك بالإيميل وأنت متصل بالإنترنت',
                'auth/too-many-requests': 'طلبات كثيرة — انتظر دقيقة وحاول مجدداً'
            };
            return messages[code] || err?.message || 'حدث خطأ غير متوقع';
        }

        window.applyAccentTheme = (c1, c2, saveKey = null) => {
            document.documentElement.style.setProperty('--accent-1', c1);
            document.documentElement.style.setProperty('--accent-2', c2);
            if (saveKey && currentUser) {
                const isHearts = saveKey === 'hearts';
                const payload = {
                    themeAccent1: c1,
                    themeAccent2: c2,
                    themeKey: saveKey,
                    heartsCoupleThemeEnabled: isHearts ? true : (userData?.heartsCoupleThemeEnabled === true)
                };
                if (userData) {
                    userData.themeKey = saveKey;
                    if (isHearts) userData.heartsCoupleThemeEnabled = true;
                }
                update(ref(db, `users/${currentUser.uid}`), payload).catch(() => {});
                evaluateCoupleHeartsTheme();
                showToast(isHearts ? '💘 تم تفعيل ثيم القلوب' : '🎨 تم تطبيق لون الثيم');
            }
        };

        window.regenerateMyAvatar = async () => {
            if (!currentUser || !userData) return;
            const randomSeed = `${userData.username}_${Math.floor(Math.random() * 99999)}`;
            const newAvatar = getDiceBearAvatar(userData.privateGender, randomSeed);
            await update(ref(db, `users/${currentUser.uid}`), {
                avatarUrl: newAvatar,
                useCustomVerifiedPhoto: false
            });
            showToast('🎲 تم تحديث شكل الأفاتار بنجاح');
        };

        document.getElementById('save-all-settings-btn').addEventListener('click', async () => {
            if (!currentUser || !userData) return;
            const nickname = document.getElementById('settings-nickname').value.trim();
            const bio = document.getElementById('settings-bio').value.trim();
            const privateGender = normalizePrivateGender(document.getElementById('settings-gender').value);
            const statusMood = document.getElementById('settings-status-mood').value;
            const showOnline = document.getElementById('settings-show-online').checked;
            const soundFx = document.getElementById('settings-sound-fx').checked;
            const allowConfessions = document.getElementById('settings-allow-confessions').checked;
            const heartsCoupleThemeEnabled = Boolean(document.getElementById('settings-hearts-couple-toggle')?.checked);

            if (nickname.length < 2 || nickname.length > 24) return showToast('⚠️ اللقب من 2 إلى 24 حرفاً');

            try {
                await update(ref(db, `users/${currentUser.uid}`), {
                    nickname,
                    bio: bio || "عضو في مجتمع NXL ✨",
                    privateGender,
                    statusMood,
                    showOnline,
                    isOnline: showOnline,
                    soundFx,
                    allowConfessions,
                    heartsCoupleThemeEnabled,
                    themeKey: heartsCoupleThemeEnabled ? 'hearts' : (userData.themeKey === 'hearts' ? 'neon' : (userData.themeKey || 'neon'))
                });
                soundEnabled = soundFx;
                userData = {
                    ...userData,
                    nickname,
                    bio: bio || "عضو في مجتمع NXL ✨",
                    privateGender,
                    statusMood,
                    showOnline,
                    isOnline: showOnline,
                    soundFx,
                    allowConfessions,
                    heartsCoupleThemeEnabled
                };
                evaluateCoupleHeartsTheme();
                window.closeSettingsDrawer();
                showToast('💾 تم حفظ جميع إعداداتك بنجاح');
            } catch (err) { showToast(`⚠️ ${firebaseErrorMessage(err)}`); }
        });

        document.getElementById('settings-reset-pass-btn').addEventListener('click', () => {
            const email = currentUser?.email || document.getElementById('auth-email').value.trim();
            if (!email) return showToast('⚠️ لا يوجد بريد إلكتروني مرتبط بالحساب');
            sendPasswordResetEmail(auth, email)
                .then(() => showToast('📧 تم إرسال رابط تغيير كلمة المرور لبريدك'))
                .catch(err => showToast(`⚠️ ${firebaseErrorMessage(err)}`));
        });

