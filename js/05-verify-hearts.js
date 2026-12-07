/* NXL js/05-verify-hearts.js — split from the original single-file Nxl.html
   (JS lines 3243-3587). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 7. التوثيق والصورة الخاصة | 8. النوع وثيم القلوب */
        /* ==================== 7. التوثيق والصورة الخاصة ==================== */
        function isUserVerified(u) {
            return Boolean(u && (u.isVerified === true || u.verified === true));
        }

        function renderVerifiedBadgeHTML(u) {
            if (!isUserVerified(u)) return '';
            const label = escapeHTML(u.verifiedTitle || 'NXL-V');
            return `
                <span class="nxl-verified-crest" title="حساب موثق على NXL">
                    <svg class="nxl-crest-icon" viewBox="0 0 24 24" fill="none">
                        <polygon points="12,2 21,9 17.5,21 6.5,21 3,9" fill="url(#nxlCrestGrad)" stroke="#ffffff" stroke-width="1.5"/>
                        <path d="M8.5 12.2L11 14.7L15.8 9.8" stroke="#060609" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
                        <defs>
                            <linearGradient id="nxlCrestGrad" x1="3" y1="2" x2="21" y2="21">
                                <stop offset="0%" stop-color="#00f5d4"/>
                                <stop offset="55%" stop-color="#ff2a85"/>
                                <stop offset="100%" stop-color="#ffb703"/>
                            </linearGradient>
                        </defs>
                    </svg>
                    <span>${label}</span>
                </span>
            `;
        }

        window.submitVerificationRequest = async (source = 'profile') => {
            if (!currentUser || !userData) return showToast('⚠️ سجل الدخول أولاً');
            if (isUserVerified(userData)) return showToast('💠 حسابك موثق بالفعل');

            const inputId = source === 'drawer' ? 'drawer-verify-reason-input' : 'profile-verify-reason-input';
            const reason = (document.getElementById(inputId)?.value || '').trim();
            if (reason.length < 4) return showToast('⚠️ اكتب سبباً واضحاً لطلب التوثيق (4 أحرف على الأقل)');

            window.showNxlLoader('جاري إرسال طلب التوثيق...');
            try {
                const existingSnap = await get(child(ref(db), `verification_requests/${currentUser.uid}`)).catch(() => null);
                if (existingSnap && existingSnap.exists() && existingSnap.val().status === 'pending') {
                    return showToast('⏳ لديك طلب توثيق قيد المراجعة بالفعل');
                }

                await set(ref(db, `verification_requests/${currentUser.uid}`), {
                    uid: currentUser.uid,
                    nickname: userData.nickname || '',
                    username: userData.username || '',
                    reason,
                    status: 'pending',
                    submittedAt: Date.now()
                });
                await update(ref(db, `users/${currentUser.uid}`), { verificationRequestStatus: 'pending' }).catch(() => {});
                if (document.getElementById(inputId)) document.getElementById(inputId).value = '';
                showToast('📩 تم إرسال طلب التوثيق للمراجعة بنجاح');
            } finally {
                window.hideNxlLoader();
            }
        };

        /* ضغط الصور لتوفير باقة الإنترنت */
        function compressUploadedImageDataUrl(file, maxDim = 640, quality = 0.65) {
            return new Promise((resolve, reject) => {
                if (!file || !file.type.startsWith('image/')) return reject(new Error('INVALID_IMAGE'));
                const reader = new FileReader();
                reader.onload = (ev) => {
                    const img = new Image();
                    img.onload = () => {
                        const canvas = document.createElement('canvas');
                        let w = img.width, h = img.height;
                        if (w > maxDim || h > maxDim) {
                            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
                            else { w = Math.round((w * maxDim) / h); h = maxDim; }
                        }
                        canvas.width = w;
                        canvas.height = h;
                        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                        resolve(canvas.toDataURL('image/jpeg', quality));
                    };
                    img.onerror = reject;
                    img.src = ev.target.result;
                };
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
        }

        async function handleVerifiedCustomPhotoFile(file) {
            if (!currentUser || !userData) return;
            if (!isUserVerified(userData)) return showToast('⚠️ هذه الميزة متاحة للحسابات الموثقة فقط');
            window.showNxlLoader('جاري رفع وتعيين صورتك الخاصة...');
            try {
                const compressed = await compressUploadedImageDataUrl(file, 512, 0.70);
                await update(ref(db, `users/${currentUser.uid}`), {
                    verifiedCustomPhoto: compressed,
                    useCustomVerifiedPhoto: true,
                    avatarUrl: compressed
                });
                showToast('🖼️ تم تعيين صورتك الخاصة للموثق بدل الأفاتار بنجاح!');
            } catch (_) {
                showToast('⚠️ تعذر رفع الصورة، جرب صورة أخرى');
            } finally {
                window.hideNxlLoader();
            }
        }

        document.getElementById('profile-verified-photo-input')?.addEventListener('change', (e) => {
            const f = e.target.files?.[0];
            if (f) handleVerifiedCustomPhotoFile(f);
            e.target.value = '';
        });

        document.getElementById('verified-custom-photo-input')?.addEventListener('change', (e) => {
            const f = e.target.files?.[0];
            if (f) handleVerifiedCustomPhotoFile(f);
            e.target.value = '';
        });

        window.toggleUseCustomVerifiedPhoto = async () => {
            if (!currentUser || !userData || !isUserVerified(userData)) return;
            if (!userData.verifiedCustomPhoto) return showToast('🖼️ ارفع صورة خاصة أولاً من زر "رفع صورة بدل الأفاتار"');
            const nextUseCustom = userData.useCustomVerifiedPhoto === false;
            const nextAvatar = nextUseCustom
                ? userData.verifiedCustomPhoto
                : getDiceBearAvatar(userData.privateGender, userData.username || currentUser.uid);
            await update(ref(db, `users/${currentUser.uid}`), {
                useCustomVerifiedPhoto: nextUseCustom,
                avatarUrl: nextAvatar
            });
            showToast(nextUseCustom ? '🖼️ تم إظهار صورتك الخاصة بدل الأفاتار' : '🎲 تم التبديل إلى الأفاتار');
        };

        document.getElementById('post-input')?.addEventListener('input', (e) => {
            const counter = document.getElementById('post-char-counter');
            if (counter) counter.innerText = `${(e.target.value || '').length}/600`;
        });

        /* ==================== 8. النوع وثيم القلوب ==================== */
        function normalizePrivateGender(val) {
            const g = String(val || "").trim().toLowerCase();
            if (g === "female" || g === "f" || g === "أنثى" || g === "انثي" || g === "بنت") return "female";
            return "male";
        }

        function isMaleFemalePair(g1, g2) {
            const a = normalizePrivateGender(g1);
            const b = normalizePrivateGender(g2);
            return (a === 'male' && b === 'female') || (a === 'female' && b === 'male');
        }

        function setHeartsThemeActive(active, coupleLabel = "") {
            document.body.classList.toggle('hearts-bond-theme', Boolean(active));
            document.getElementById('header-hearts-badge')?.classList.toggle('hidden', !active);
            const banner = document.getElementById('couple-hearts-banner');
            if (banner) {
                banner.classList.toggle('hidden', !active);
                if (active && coupleLabel) {
                    const nmEl = document.getElementById('couple-hearts-names');
                    if (nmEl) nmEl.innerText = coupleLabel;
                }
            }
            const tBtn = document.getElementById('toggle-hearts-theme-btn');
            if (tBtn) tBtn.innerText = active ? 'الثيم مفعل 💘' : 'تفعيل الثيم';
            const toggleChk = document.getElementById('settings-hearts-couple-toggle');
            if (toggleChk) toggleChk.checked = Boolean(active);
        }

        function evaluateCoupleHeartsTheme() {
            if (!currentUser || !userData) return;
            const myG = normalizePrivateGender(userData.privateGender);

            const approvedLove = Object.values(loveCardRequestsMap).find(r =>
                r.status === 'approved' && (r.requesterUid === currentUser.uid || r.partnerUid === currentUser.uid)
            );
            const matchedContract = weddingContractsList.find(c =>
                (c.firstUid === currentUser.uid || c.secondUid === currentUser.uid) &&
                c.firstGender && c.secondGender && isMaleFemalePair(c.firstGender, c.secondGender)
            );

            let pairCoupleLabel = "";
            if (approvedLove) {
                const otherUid = approvedLove.requesterUid === currentUser.uid ? approvedLove.partnerUid : approvedLove.requesterUid;
                const otherObj = allKnownUsersCache.find(u => u.uid === otherUid);
                const otherG = otherObj ? normalizePrivateGender(otherObj.privateGender) : (myG === 'male' ? 'female' : 'male');
                if (isMaleFemalePair(myG, otherG)) {
                    pairCoupleLabel = `${approvedLove.requesterName} 💘 ${approvedLove.partnerName}`;
                }
            } else if (matchedContract) {
                pairCoupleLabel = `${matchedContract.firstName} 💘 ${matchedContract.secondName}`;
            }

            const manualOptIn = userData.heartsCoupleThemeEnabled === true || userData.themeKey === 'hearts';

            if (pairCoupleLabel && userData.heartsCoupleThemeEnabled !== false) {
                document.documentElement.style.setProperty('--accent-1', '#ff2a85');
                document.documentElement.style.setProperty('--accent-2', '#f43f5e');
                setHeartsThemeActive(true, pairCoupleLabel);
            } else if (manualOptIn) {
                document.documentElement.style.setProperty('--accent-1', '#ff2a85');
                document.documentElement.style.setProperty('--accent-2', '#f43f5e');
                setHeartsThemeActive(true, `${userData.nickname || 'أنت'} 💘 ثيم القلوب (بنت وولد)`);
            } else {
                setHeartsThemeActive(false);
            }
        }

        window.toggleManualHeartsTheme = async () => {
            if (!currentUser || !userData) return;
            const currentlyOn = document.body.classList.contains('hearts-bond-theme');
            const nextState = !currentlyOn;
            await update(ref(db, `users/${currentUser.uid}`), {
                heartsCoupleThemeEnabled: nextState,
                themeKey: nextState ? 'hearts' : 'neon',
                themeAccent1: '#ff2a85',
                themeAccent2: nextState ? '#f43f5e' : '#ff7300'
            }).catch(() => {});
            userData.heartsCoupleThemeEnabled = nextState;
            userData.themeKey = nextState ? 'hearts' : 'neon';
            window.applyAccentTheme('#ff2a85', nextState ? '#f43f5e' : '#ff7300', null);
            evaluateCoupleHeartsTheme();
            showToast(nextState ? '💘 تم تفعيل ثيم القلوب بين البنت والولد' : '🎨 تم إيقاف ثيم القلوب');
        };

        document.getElementById('settings-hearts-couple-toggle')?.addEventListener('change', async (e) => {
            if (!currentUser || !userData) return;
            const checked = Boolean(e.target.checked);
            await update(ref(db, `users/${currentUser.uid}`), {
                heartsCoupleThemeEnabled: checked,
                themeKey: checked ? 'hearts' : 'neon',
                themeAccent1: '#ff2a85',
                themeAccent2: checked ? '#f43f5e' : '#ff7300'
            }).catch(() => {});
            userData.heartsCoupleThemeEnabled = checked;
            userData.themeKey = checked ? 'hearts' : 'neon';
            window.applyAccentTheme('#ff2a85', checked ? '#f43f5e' : '#ff7300', null);
            evaluateCoupleHeartsTheme();
            showToast(checked ? '💘 تم تفعيل ثيم القلوب' : 'تم إلغاء ثيم القلوب');
        });

        window.openWalletModal = () => {
            renderWalletLedgerHistory();
            document.getElementById('wallet-modal')?.classList.remove('hidden');
        };
        window.closeWalletModal = () => document.getElementById('wallet-modal')?.classList.add('hidden');

        window.closeAllGameZones = () => {
            document.querySelectorAll('.game-zone-panel').forEach(p => p.classList.add('hidden'));
        };

        window.openGameZone = (zoneKey) => {
            const target = document.getElementById(`game-zone-${zoneKey}`);
            if (!target) return;
            const isAlreadyOpen = !target.classList.contains('hidden');
            window.closeAllGameZones();
            if (!isAlreadyOpen) {
                target.classList.remove('hidden');
                if (zoneKey === 'wedding') populateMyWeddingFields();
                if (zoneKey === 'xo' && xoBoard.every(v => v === '')) window.resetXoGame();
                if (zoneKey === 'memory' && !memDeck.length) window.resetMemoryGame();
                target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        };

        function populateMyWeddingFields() {
            if (!userData) return;
            const fName = document.getElementById('wedding-first-name');
            const fUser = document.getElementById('wedding-first-user');
            if (fName && !fName.value.trim()) fName.value = userData.nickname || '';
            if (fUser) fUser.value = userData.username ? `@${userData.username}` : '';
        }

        function startDeveloperDailyQuestionListener() {
            const promptEl = document.getElementById('daily-community-prompt-text');
            if (!promptEl) return;
            get(ref(db, 'daily_question')).then((snap) => {
                if (snap.exists()) {
                    const val = snap.val();
                    const qText = typeof val === 'string' ? val.trim() : String(val?.question || val?.text || '').trim();
                    if (qText) { promptEl.innerText = qText; return; }
                }
                const dayIdx = Math.floor(Date.now() / 86400000) % FALLBACK_DAILY_QUESTIONS.length;
                promptEl.innerText = FALLBACK_DAILY_QUESTIONS[dayIdx];
            }).catch(() => {
                const dayIdx = Math.floor(Date.now() / 86400000) % FALLBACK_DAILY_QUESTIONS.length;
                promptEl.innerText = FALLBACK_DAILY_QUESTIONS[dayIdx];
            });
        }
        startDeveloperDailyQuestionListener();

        function setOfflineBanner(isOffline) {
            let b = document.getElementById('nxl-offline-banner');
            if (!b) {
                b = document.createElement('div');
                b.id = 'nxl-offline-banner';
                b.style.top = 'calc(4rem + var(--safe-top))';
                b.className = 'fixed left-1/2 -translate-x-1/2 z-[90] bg-amber-500/95 text-black text-[10px] font-black px-3.5 py-1 rounded-full shadow-lg hidden pointer-events-none';
                b.innerText = '📡 وضع بدون إنترنت — عرض آخر بيانات محفوظة';
                document.body.appendChild(b);
            }
            b.classList.toggle('hidden', !isOffline);
        }

        setOfflineBanner(!navigator.onLine);
        window.addEventListener('offline', () => {
            setOfflineBanner(true);
            showToast('📡 أنت الآن بدون إنترنت');
        });
        window.addEventListener('online', () => setOfflineBanner(false));

        window.setQuickMood = async (moodText) => {
            if (!currentUser || !moodText) return;
            await update(ref(db, `users/${currentUser.uid}`), { statusMood: moodText }).catch(() => {});
            showToast(`تم تحديث مودك إلى: ${moodText}`);
        };

        window.answerDailyPromptInFeed = () => {
            const q = document.getElementById('daily-community-prompt-text')?.innerText || '';
            window.openPostComposerModal();
            const inp = document.getElementById('post-input');
            if (inp) {
                inp.value = `💬 سؤال اليوم: ${q}\nإجابتي: `;
                inp.focus();
            }
        };

        window.switchSettingsSection = (sec) => {
            ['account', 'appearance', 'privacy'].forEach(k => {
                document.getElementById(`ssec-${k}`)?.classList.toggle('hidden', k !== sec);
                const btn = document.getElementById(`stab-${k}`);
                if (btn) {
                    btn.className = k === sec
                        ? 'py-1.5 rounded-full text-[10px] font-black gradient-bg text-white'
                        : 'py-1.5 rounded-full text-[10px] font-bold text-gray-300';
                }
            });
        };

        window.setFontScale = (scale) => {
            const clsMap = { sm: 'text-[11px]', md: 'text-xs', lg: 'text-sm' };
            const chosen = clsMap[scale] || 'text-xs';
            document.querySelectorAll('.nxl-scalable-text').forEach(el => {
                el.classList.remove('text-[11px]', 'text-xs', 'text-sm');
                el.classList.add(chosen);
            });
            if (currentUser) update(ref(db, `users/${currentUser.uid}`), { fontScale: scale }).catch(() => {});
            showToast('✍️ تم تحديث حجم الخط');
        };

