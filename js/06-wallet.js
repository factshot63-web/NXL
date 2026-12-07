/* NXL js/06-wallet.js — split from the original single-file Nxl.html
   (JS lines 3588-4115). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 9. السلسلة والمهام والمحفظة | 10. الإشعارات + رادار البروفايل والمعجب السري */
        /* ==================== 9. السلسلة والمهام والمحفظة ==================== */
        let walletLedgerItems = [];

        function getTodayDateKey() {
            const d = new Date();
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        }

        function getYesterdayDateKey() {
            const d = new Date(Date.now() - 86400000);
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        }

        function getDayDiffFromKey(dateKey) {
            if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateKey))) return null;
            const [y, m, d] = String(dateKey).split('-').map(Number);
            const targetUtc = Date.UTC(y, m - 1, d);
            const now = new Date();
            const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
            return Math.round((todayUtc - targetUtc) / 86400000);
        }

        async function recordCoinLedger(uid, type, deltaCoins, meta = {}) {
            if (!uid) return;
            await push(ref(db, `coin_ledger/${uid}`), {
                type,
                deltaCoins: Number(deltaCoins) || 0,
                timestamp: Date.now(),
                ...meta
            }).catch(() => {});
        }

        window.clearWalletLedgerHistory = async () => {
            if (!currentUser) return;
            await remove(ref(db, `coin_ledger/${currentUser.uid}`)).catch(() => {});
            walletLedgerItems = [];
            renderWalletLedgerHistory();
            showToast('🧹 تم مسح سجل عمليات المحفظة');
        };

        function renderWalletLedgerHistory() {
            const box = document.getElementById('wallet-ledger-history');
            if (!box) return;
            if (!walletLedgerItems.length) {
                box.innerHTML = '<p class="text-gray-500 text-center py-2">لا توجد حركات مسجلة بعد</p>';
                return;
            }
            box.innerHTML = walletLedgerItems.slice(0, 12).map(item => {
                const delta = Number(item.deltaCoins) || 0;
                const sign = delta > 0 ? `+${delta}` : `${delta}`;
                const colorCls = delta >= 0 ? 'text-emerald-300' : 'text-rose-300';
                return `
                    <div class="flex items-center justify-between bg-black/40 px-2.5 py-1.5 rounded-xl border border-white/10">
                        <span class="text-gray-200 truncate">${escapeHTML(item.note || item.type || 'عملية')}</span>
                        <span class="font-black ${colorCls} shrink-0 mr-2">${sign} عملة</span>
                    </div>
                `;
            }).join('');
        }

        function startWalletLedgerListener() {
            if (!currentUser) return;
            const unsub = onValue(query(ref(db, `coin_ledger/${currentUser.uid}`), limitToLast(20)), (snap) => {
                const arr = [];
                if (snap.exists()) {
                    snap.forEach(c => {
                        const v = c.val();
                        if (v) arr.push({ id: c.key, ...v });
                    });
                }
                arr.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
                walletLedgerItems = arr;
                renderWalletLedgerHistory();
            });
            registerSessionListener(unsub);
        }

        async function syncDailyStreak(uid, existingData) {
            const today = getTodayDateKey();
            const yesterday = getYesterdayDateKey();
            const lastActive = existingData?.lastActiveDate || "";
            if (lastActive === today) return;

            let nextStreak = 1;
            if (lastActive === yesterday) nextStreak = (Number(existingData?.streakCount) || 1) + 1;
            const streakBonus = Math.min(15, 4 + nextStreak);
            await update(ref(db, `users/${uid}`), {
                lastActiveDate: today,
                streakCount: nextStreak,
                dailyQuests: { date: today, postDone: false, engageCount: 0, confessShared: false }
            });
            await awardStructuredExp(streakBonus, `🔥 سلسلة ${nextStreak} يوم متواصل`, 'streak_bonus');
        }

        async function awardStructuredExp(amount, reasonLabel = "", ledgerType = 'reward') {
            if (!currentUser || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return;
            const addVal = Math.min(50, Math.round(Number(amount)));
            const oldLevel = getLevelInfo(userData?.points).level;
            await runTransaction(ref(db, `users/${currentUser.uid}/points`), (curr) => (Number(curr) || 0) + addVal).catch(() => {});
            await recordCoinLedger(currentUser.uid, ledgerType, addVal, { note: reasonLabel || 'مكافأة نشاط' });
            if (reasonLabel) showToast(`${reasonLabel} (+${addVal} عملة)`);
            const newLevel = getLevelInfo((Number(userData?.points) || 0) + addVal).level;
            if (newLevel > oldLevel) {
                launchCelebrationSparkles();
                showToast(`🎉 مبروك! وصلت إلى المستوى ${newLevel}`);
            }
        }

        async function spendExpPoints(cost, ledgerType = 'spend', note = '') {
            if (!currentUser) return false;
            const need = Math.max(0, Math.round(Number(cost) || 0));
            if (need <= 0) return true;
            let ok = false;
            await runTransaction(ref(db, `users/${currentUser.uid}/points`), (curr) => {
                const bal = Number(curr) || 0;
                if (bal < need) return;
                ok = true;
                return bal - need;
            });
            if (ok) await recordCoinLedger(currentUser.uid, ledgerType, -need, { note: note || 'خصم عملات' });
            return ok;
        }

        const transferAmountInput = document.getElementById('transfer-amount-input');
        transferAmountInput?.addEventListener('input', () => {
            const raw = Math.floor(Number(transferAmountInput.value) || 0);
            const feePreview = document.getElementById('transfer-fee-preview');
            if (!feePreview) return;
            if (raw <= 0) {
                feePreview.innerText = 'أدخل المبلغ لحساب العمولة الصافية والوصول للمستلم.';
                return;
            }
            const fee = Math.max(1, Math.round(raw * TRANSFER_FEE_RATE));
            const net = Math.max(0, raw - fee);
            feePreview.innerText = `المخصوم: ${raw} عملة • العمولة (10%): ${fee} عملة • يصل للمستلم: ${net} عملة`;
        });

        document.getElementById('send-coins-transfer-btn')?.addEventListener('click', async () => {
            if (!currentUser || !userData) return;
            const cleanTarget = (document.getElementById('transfer-target-username')?.value || '').trim().toLowerCase().replace(/^@/, '');
            const amount = Math.floor(Number(document.getElementById('transfer-amount-input')?.value) || 0);

            if (!cleanTarget) return showToast('⚠️ اكتب يوزرنيم المستلم');
            if (amount < MIN_TRANSFER_COINS || amount > MAX_TRANSFER_COINS) {
                return showToast(`⚠️ التحويل مسموح من ${MIN_TRANSFER_COINS} إلى ${MAX_TRANSFER_COINS} عملة`);
            }
            if (cleanTarget === (userData.username || '').toLowerCase()) {
                return showToast('⚠️ لا يمكنك التحويل لنفسك');
            }

            window.showNxlLoader('جاري تحويل العملات...');
            try {
                const uidSnap = await get(child(ref(db), `usernames/${cleanTarget}`));
                if (!uidSnap.exists()) return showToast('⚠️ هذا اليوزرنيم غير موجود');
                const targetUid = uidSnap.val();
                if (!targetUid || targetUid === currentUser.uid) return showToast('⚠️ مستلم غير صالح');

                const fee = Math.max(1, Math.round(amount * TRANSFER_FEE_RATE));
                const netToRecipient = Math.max(1, amount - fee);

                const deducted = await spendExpPoints(amount, 'transfer_out', `إرسال إلى @${cleanTarget}`);
                if (!deducted) return showToast('⚠️ رصيد العملات غير كافٍ لإتمام التحويل');

                const giftRef = await push(ref(db, `coin_ledger/${targetUid}`), {
                    type: 'transfer_gift_pending',
                    deltaCoins: netToRecipient,
                    note: `هدية من @${userData.username}`,
                    fromUid: currentUser.uid,
                    fromUsername: userData.username,
                    fromNickname: userData.nickname,
                    claimed: false,
                    timestamp: Date.now()
                });

                await pushUserActivity(
                    targetUid,
                    'هدية عملات قابلة للاستلام 🪙',
                    `أرسل لك ${userData.nickname} (@${userData.username}) عدد ${netToRecipient} عملة — اضغط استلام لإضافتها لرصيدك!`,
                    { forceVisible: true, kind: 'coin_gift', giftId: giftRef.key, giftAmount: netToRecipient }
                );

                document.getElementById('transfer-target-username').value = '';
                document.getElementById('transfer-amount-input').value = '';
                document.getElementById('transfer-fee-preview').innerText = 'أدخل المبلغ لحساب العمولة الصافية والوصول للمستلم.';
                showToast(`✅ تم إرسال ${netToRecipient} عملة لـ @${cleanTarget} (عمولة ${fee} عملة)`);
            } finally {
                window.hideNxlLoader();
            }
        });

        window.claimCoinGift = async (actId, giftId, amount) => {
            if (!currentUser || !actId || !giftId) return;
            const giftRef = ref(db, `coin_ledger/${currentUser.uid}/${giftId}`);
            const snap = await get(giftRef);
            if (!snap.exists() || snap.val().claimed === true) {
                await update(ref(db, `activities/${currentUser.uid}/${actId}`), { claimed: true }).catch(() => {});
                return showToast('ℹ️ تم استلام هذه العملات مسبقاً');
            }
            const coinsToAdd = Math.max(1, Number(snap.val().deltaCoins || amount) || 0);
            await update(giftRef, { claimed: true, claimedAt: Date.now() });
            await runTransaction(ref(db, `users/${currentUser.uid}/points`), (curr) => (Number(curr) || 0) + coinsToAdd);
            await update(ref(db, `activities/${currentUser.uid}/${actId}`), { claimed: true });
            launchCelebrationSparkles();
            showToast(`🎉 تم إضافة +${coinsToAdd} عملة إلى محفظتك!`);
        };

        document.getElementById('request-coins-withdraw-btn')?.addEventListener('click', async () => {
            if (!currentUser || !userData) return;
            const amount = Math.floor(Number(document.getElementById('withdraw-amount-input')?.value) || 0);
            const igHandle = (document.getElementById('withdraw-ig-handle')?.value || '').trim().replace(/^@/, '');

            if (amount < MIN_WITHDRAW_COINS) return showToast(`⚠️ الحد الأدنى للسحب ${MIN_WITHDRAW_COINS} عملة`);
            if (!igHandle || igHandle.length < 2) return showToast('⚠️ اكتب حسابك على إنستجرام لاستلام السحب');

            window.showNxlLoader('جاري تسجيل طلب السحب...');
            try {
                const locked = await spendExpPoints(amount, 'withdraw_hold', `طلب سحب إلى @${igHandle}`);
                if (!locked) return showToast('⚠️ رصيد العملات غير كافٍ لطلب السحب');

                const approxEgp = ((amount / COINS_PER_5_EGP) * 5).toFixed(2);
                const reqRef = await push(ref(db, 'coin_withdraw_requests'), {
                    uid: currentUser.uid,
                    nickname: userData.nickname,
                    username: userData.username,
                    instagram: `@${igHandle}`,
                    coinsAmount: amount,
                    symbolicEgp: approxEgp,
                    status: 'pending_badge_review',
                    timestamp: Date.now()
                });

                const ticketId = reqRef.key.slice(-6).toUpperCase();
                const badgeMsg = `طلب سحب عملات NXL #${ticketId}\nالحساب: ${userData.nickname} (@${userData.username})\nالكمية: ${amount} عملة (قيمة رمزية: ${approxEgp} ج.م)\nإنستجرام المستلم: @${igHandle}`;

                navigator.clipboard?.writeText(badgeMsg).catch(() => {});
                const box = document.getElementById('withdraw-receipt-box');
                if (box) {
                    box.classList.remove('hidden');
                    box.innerHTML = `
                        <div class="font-black text-emerald-300">✅ تم تسجيل طلب السحب #${escapeHTML(ticketId)} (القيمة الرمزية: ${escapeHTML(approxEgp)} ج.م)</div>
                        <p class="text-gray-300">تم نسخ تفاصيل الطلب تلقائياً. تواصل مع بادج إنستجرام (${escapeHTML(INSTAGRAM_BADGE_HANDLE)}) لإتمام السحب:</p>
                        <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" class="inline-block mt-1 px-3 py-1.5 rounded-full bg-pink-600 text-white font-black">فتح إنستجرام للتواصل مع البادج 📲</a>
                    `;
                }

                document.getElementById('withdraw-amount-input').value = '';
                document.getElementById('withdraw-ig-handle').value = '';
                showToast(`📲 تم تسجيل طلب السحب #${ticketId} ونسخ الرسالة للبادج`);
            } finally {
                window.hideNxlLoader();
            }
        });

        async function completeDailyQuest(questKey, coinReward, label) {
            if (!currentUser || !userData) return;
            const today = getTodayDateKey();
            const q = userData.dailyQuests?.date === today ? userData.dailyQuests : { date: today, postDone: false, engageCount: 0, confessShared: false };

            if (questKey === 'post' && !q.postDone) {
                await update(ref(db, `users/${currentUser.uid}/dailyQuests`), { date: today, postDone: true });
                launchCelebrationSparkles();
                await awardStructuredExp(coinReward, `🎯 مهمة اليوم: ${label}`, 'quest_post');
            } else if (questKey === 'confess' && !q.confessShared) {
                await update(ref(db, `users/${currentUser.uid}/dailyQuests`), { date: today, confessShared: true });
                launchCelebrationSparkles();
                await awardStructuredExp(coinReward, `🎯 مهمة اليوم: ${label}`, 'quest_confess');
            } else if (questKey === 'engage' && (q.engageCount || 0) < 3) {
                const nextCount = (q.engageCount || 0) + 1;
                await update(ref(db, `users/${currentUser.uid}/dailyQuests`), { date: today, engageCount: nextCount });
                if (nextCount === 3) {
                    launchCelebrationSparkles();
                    await awardStructuredExp(coinReward, `🎯 مهمة مكتملة: ${label}`, 'quest_engage');
                }
            }
        }

        /* ==================== 10. الإشعارات + رادار البروفايل والمعجب السري ==================== */
        async function pushUserActivity(targetUid, actionType, detail, extraPayload = {}) {
            if (!targetUid || !currentUser || targetUid === currentUser.uid) return;
            try {
                await push(ref(db, `activities/${targetUid}`), {
                    actorUid: currentUser.uid,
                    actorName: userData?.nickname || "مستخدم NXL",
                    actorUsername: userData?.username || "",
                    actorAvatar: resolveSafeAvatar(userData?.avatarUrl, userData?.privateGender, userData?.username, userData),
                    actionType,
                    detail,
                    revealed: Boolean(extraPayload.forceVisible),
                    timestamp: Date.now(),
                    ...extraPayload
                });
            } catch (_) {}
        }

        window.openProfileRadarModal = () => {
            document.getElementById('radar-unread-dot')?.classList.add('hidden');
            document.getElementById('profile-radar-modal')?.classList.remove('hidden');
        };

        window.revealProfileVisitor = async (visitorUid) => {
            if (!currentUser || !visitorUid) return;
            const paid = await spendExpPoints(REVEAL_ACTOR_COST_COINS, 'reveal_visitor', 'كشف هوية زائر البروفايل');
            if (!paid) return showToast(`⚠️ تحتاج ${REVEAL_ACTOR_COST_COINS} عملة لكشف هوية الزائر`);
            await update(ref(db, `profile_views/${currentUser.uid}/${visitorUid}`), { revealed: true }).catch(() => {});
            showToast(`🕵️ تم كشف هوية الزائر (-${REVEAL_ACTOR_COST_COINS} عملة)`);
        };

        function startProfileRadarListener() {
            if (!currentUser) return;
            const unsub = onValue(ref(db, `profile_views/${currentUser.uid}`), (snap) => {
                const arr = [];
                let totalVisits = 0;
                if (snap.exists()) {
                    snap.forEach(c => {
                        const val = c.val();
                        if (val) {
                            arr.push({ visitorUid: c.key, ...val });
                            totalVisits += Number(val.count) || 1;
                        }
                    });
                }
                arr.sort((a, b) => (b.lastVisit || 0) - (a.lastVisit || 0));
                profileRadarList = arr;

                if (!radarAlertInitDone) {
                    radarAlertInitDone = true;
                    prevRadarTotalVisits = totalVisits;
                } else if (totalVisits > prevRadarTotalVisits) {
                    prevRadarTotalVisits = totalVisits;
                    const newest = arr[0];
                    const bodyMsg = newest?.revealed
                        ? `${newest.visitorName || 'صديق'} (@${newest.visitorUsername || ''}) زار ملفك الشخصي الآن!`
                        : 'شخص ما زار ملفك الشخصي الآن! افتح الرادار لمعرفة التفاصيل';
                    triggerNxlAlert('👁️ رادار البروفايل', bodyMsg, 'nxl-radar');
                }

                arr.sort((a, b) => (b.count || 1) - (a.count || 1) || (b.lastVisit || 0) - (a.lastVisit || 0));

                const badgeEl = document.getElementById('profile-radar-count-badge');
                if (badgeEl) badgeEl.innerText = `${totalVisits} زيارة`;

                const summaryEl = document.getElementById('secret-admirer-summary');
                if (summaryEl) {
                    if (arr.length === 0) {
                        summaryEl.innerText = 'لم يزر أحد ملفك بعد — شارك منشوراً أو رابط الصراحة لجذب الزوار!';
                    } else {
                        const top = arr[0];
                        const topName = top.revealed ? `${top.visitorName} (@${top.visitorUsername})` : 'معجب سري';
                        summaryEl.innerText = `🔥 ${arr.length} أشخاص شاهدوا ملفك (${totalVisits} زيارة) • الأكثر تكراراً: ${topName} (${top.count || 1} مرات)`;
                        document.getElementById('radar-unread-dot')?.classList.remove('hidden');
                    }
                }

                const listEl = document.getElementById('profile-radar-list');
                if (!listEl) return;
                if (arr.length === 0) {
                    listEl.innerHTML = '<p class="text-center text-xs text-gray-500 py-6">لا توجد زيارات مسجلة بعد.</p>';
                    return;
                }

                listEl.innerHTML = arr.map((v, idx) => {
                    const isRev = Boolean(v.revealed);
                    const liveV = allKnownUsersCache.find(u => u.uid === v.visitorUid);
                    const vName = isRev ? `${liveV?.nickname || v.visitorName || 'مستخدم'} (@${liveV?.username || v.visitorUsername || ''})` : `🕵️ زائر سري #${idx + 1}`;
                    const vAv = isRev
                        ? resolveSafeAvatar(liveV?.avatarUrl || v.visitorAvatar, liveV?.privateGender, v.visitorUsername || v.visitorUid, liveV)
                        : fallbackAvatarDataUri('male', `rad${idx}`);
                    const durSec = Math.max(1, Number(v.lastDurationSec) || 3);

                    return `
                        <div class="bg-black/35 p-2.5 rounded-2xl border border-pink-500/25 flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2 min-w-0 flex-1">
                                <img src="${escapeHTML(vAv)}" class="w-9 h-9 rounded-full bg-gray-800 object-cover shrink-0">
                                <div class="min-w-0">
                                    <p class="text-xs font-bold text-white truncate">${escapeHTML(vName)}</p>
                                    <p class="text-[9.5px] text-pink-200">زار ملفك <b>${Number(v.count) || 1}</b> مرة • شاهد ${durSec} ثانية • ${escapeHTML(formatRelativeTime(v.lastVisit))}</p>
                                </div>
                            </div>
                            ${isRev
                                ? `<button type="button" onclick="document.getElementById('profile-radar-modal').classList.add('hidden'); openUserProfileModal('${escapeHTML(v.visitorUid)}')" class="lg-pill text-[9px] text-emerald-200 px-2.5 py-1 font-bold shrink-0">فتح</button>`
                                : `<button type="button" data-rad-uid="${escapeHTML(v.visitorUid)}" class="rad-reveal-btn lg-pill text-[9px] text-amber-200 px-2.5 py-1 font-black shrink-0">كشف (${REVEAL_ACTOR_COST_COINS})</button>`}
                        </div>
                    `;
                }).join('');

                listEl.querySelectorAll('.rad-reveal-btn').forEach(b => {
                    b.addEventListener('click', () => window.revealProfileVisitor(b.dataset.radUid));
                });
            });
            registerSessionListener(unsub);
        }

        window.openActivityModal = () => {
            document.getElementById('activity-unread-dot')?.classList.add('hidden');
            document.getElementById('activity-modal').classList.remove('hidden');
        };

        window.clearAllActivities = async () => {
            if (!currentUser) return;
            await remove(ref(db, `activities/${currentUser.uid}`)).catch(() => {});
            document.getElementById('activity-unread-dot')?.classList.add('hidden');
            showToast('🧹 تم تنظيف كل الإشعارات والطلبات');
        };

        window.deleteSingleActivity = async (actId) => {
            if (!currentUser || !actId) return;
            await remove(ref(db, `activities/${currentUser.uid}/${actId}`)).catch(() => {});
        };

        window.revealActivityActor = async (actId) => {
            if (!currentUser || !actId) return;
            const paid = await spendExpPoints(REVEAL_ACTOR_COST_COINS, 'reveal_actor', 'كشف هوية متفاعل');
            if (!paid) return showToast(`⚠️ تحتاج ${REVEAL_ACTOR_COST_COINS} عملة لكشف الهوية`);
            await update(ref(db, `activities/${currentUser.uid}/${actId}`), { revealed: true });
            showToast(`🕵️ تم كشف الهوية (-${REVEAL_ACTOR_COST_COINS} عملة)`);
        };

        function startActivityFeedListener() {
            if (!currentUser) return;
            const unsub = onValue(query(ref(db, `activities/${currentUser.uid}`), limitToLast(30)), (snap) => {
                const listEl = document.getElementById('activity-feed-list');
                const items = [];
                if (snap.exists()) {
                    snap.forEach(c => {
                        const val = c.val();
                        if (val) items.push({ id: c.key, ...val });
                    });
                }
                items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

                const latestTs = Number(items[0]?.timestamp) || 0;
                if (!activityAlertInitDone) {
                    activityAlertInitDone = true;
                    prevLatestActivityTs = latestTs;
                } else if (latestTs > prevLatestActivityTs && items[0]) {
                    prevLatestActivityTs = latestTs;
                    const newest = items[0];
                    const who = newest.revealed ? `${newest.actorName || 'مستخدم'}: ` : '';
                    triggerNxlAlert(`🔔 ${newest.actionType || 'تنبيه NXL'}`, `${who}${newest.detail || 'لديك تنبيه جديد'}`, 'nxl-activity');
                }

                if (items.length > 0) document.getElementById('activity-unread-dot')?.classList.remove('hidden');

                if (!listEl) return;
                if (items.length === 0) {
                    listEl.innerHTML = '<p class="text-center text-xs text-gray-500 py-6">لا توجد طلبات أو تنبيهات حديثة.</p>';
                    return;
                }

                listEl.innerHTML = items.map(it => {
                    const isRevealed = Boolean(it.revealed);
                    const displayActor = isRevealed
                        ? `${it.actorName || 'مستخدم'}${it.actorUsername ? ` (@${it.actorUsername})` : ''}`
                        : '🕵️ شخص مجهول';
                    const avatarSrc = isRevealed
                        ? resolveSafeAvatar(it.actorAvatar, 'male', it.actorName || it.actorUid)
                        : fallbackAvatarDataUri('male', 'mystery');

                    let actionBtnHtml = '';
                    if (it.kind === 'coin_gift' && it.giftId) {
                        if (it.claimed) {
                            actionBtnHtml = `<span class="text-[9px] text-emerald-400 font-bold shrink-0">تم الاستلام ✓</span>`;
                        } else {
                            actionBtnHtml = `<button type="button" data-act-claim="${escapeHTML(it.id)}" data-gift-id="${escapeHTML(it.giftId)}" data-gift-amt="${Number(it.giftAmount) || 0}" class="act-claim-btn text-[9px] gradient-bg text-white px-2.5 py-1 rounded-full font-black shrink-0">استلام 🪙</button>`;
                        }
                    } else if (it.kind === 'love_request' && it.requestId) {
                        const reqObj = loveCardRequestsMap[it.requestId];
                        if (reqObj?.status === 'pending') {
                            actionBtnHtml = `
                                <div class="flex gap-1 shrink-0">
                                    <button type="button" data-love-req="${escapeHTML(it.requestId)}" data-love-accept="1" class="act-love-btn lg-pill text-[9px] text-emerald-200 px-2 py-1 font-black">موافقة</button>
                                    <button type="button" data-love-req="${escapeHTML(it.requestId)}" data-love-accept="0" class="act-love-btn lg-pill text-[9px] text-red-200 px-2 py-1 font-bold">رفض</button>
                                </div>`;
                        } else if (reqObj?.status === 'approved') {
                            actionBtnHtml = `<button type="button" data-love-build="${escapeHTML(it.requestId)}" class="act-love-build-btn text-[9px] gradient-bg text-white px-2.5 py-1 rounded-full font-black shrink-0">صنع الكارت 💘</button>`;
                        }
                    } else if (it.kind === 'love_approved' && it.requestId) {
                        actionBtnHtml = `<button type="button" data-love-build="${escapeHTML(it.requestId)}" class="act-love-build-btn text-[9px] gradient-bg text-white px-2.5 py-1 rounded-full font-black shrink-0">صنع الكارت 💘</button>`;
                    } else if (it.kind === 'wedding_contract' && it.contractId) {
                        actionBtnHtml = `<button type="button" onclick="document.getElementById('activity-modal').classList.add('hidden'); window.switchTab('games'); window.openGameZone('wedding');" class="lg-pill text-[9px] text-amber-200 px-2.5 py-1 font-black shrink-0">عرض العقد 💍</button>`;
                    } else if (!isRevealed) {
                        actionBtnHtml = `<button type="button" data-act-reveal="${escapeHTML(it.id)}" class="act-reveal-btn lg-pill text-[9px] text-amber-200 px-2 py-1 font-black shrink-0">كشف (${REVEAL_ACTOR_COST_COINS})</button>`;
                    } else {
                        actionBtnHtml = `<button type="button" data-act-del="${escapeHTML(it.id)}" class="act-del-btn lg-circle w-6 h-6 text-[10px] text-gray-300" title="حذف">✕</button>`;
                    }

                    return `
                        <div class="bg-black/35 p-2.5 rounded-2xl border border-white/10 flex items-center justify-between gap-2 nxl-card-enter">
                            <div class="flex items-center gap-2 min-w-0 flex-1">
                                <img src="${escapeHTML(avatarSrc)}" class="w-8 h-8 rounded-full bg-gray-800 object-cover shrink-0">
                                <div class="min-w-0 flex-1">
                                    <div class="flex items-center justify-between gap-1">
                                        <p class="text-xs font-bold text-white truncate">${escapeHTML(displayActor)} • <span class="text-cyan-300">${escapeHTML(it.actionType || 'تنبيه')}</span></p>
                                        <span class="text-[9px] text-gray-500 shrink-0">${escapeHTML(formatRelativeTime(it.timestamp))}</span>
                                    </div>
                                    <p class="text-[10px] text-gray-400 truncate">${escapeHTML(it.detail || '')}</p>
                                </div>
                            </div>
                            ${actionBtnHtml}
                        </div>
                    `;
                }).join('');

                listEl.querySelectorAll('.act-claim-btn').forEach(btn => {
                    btn.addEventListener('click', () => window.claimCoinGift(btn.dataset.actClaim, btn.dataset.giftId, Number(btn.dataset.giftAmt) || 0));
                });
                listEl.querySelectorAll('.act-love-btn').forEach(btn => {
                    btn.addEventListener('click', () => window.respondToLoveCardRequest(btn.dataset.loveReq, btn.dataset.loveAccept === '1'));
                });
                listEl.querySelectorAll('.act-love-build-btn').forEach(btn => {
                    btn.addEventListener('click', () => window.buildApprovedLoveCard(btn.dataset.loveBuild));
                });
                listEl.querySelectorAll('.act-reveal-btn').forEach(btn => {
                    btn.addEventListener('click', () => window.revealActivityActor(btn.dataset.actReveal));
                });
                listEl.querySelectorAll('.act-del-btn').forEach(btn => {
                    btn.addEventListener('click', () => window.deleteSingleActivity(btn.dataset.actDel));
                });
            });
            registerSessionListener(unsub);
        }

