/* NXL js/13-games.js — split from the original single-file Nxl.html
   (JS lines 7751-8434). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 20. مودال معلومات المستخدم + تسجيل زيارات رادار البروفايل | 21. الألعاب | 22. المساعد الذكي والدعم الفني الشامل لـ NXL | 23. الرسائل الصوتية الحقيقية (WhatsApp Voice Notes) */
        /* ==================== 20. مودال معلومات المستخدم + تسجيل زيارات رادار البروفايل ==================== */
        function flushProfileViewDuration() {
            if (!activeViewedProfileUid || !currentUser || activeViewedProfileUid === currentUser.uid || !activeViewedProfileStartTs) return;
            const durSec = Math.max(1, Math.round((Date.now() - activeViewedProfileStartTs) / 1000));
            update(ref(db, `profile_views/${activeViewedProfileUid}/${currentUser.uid}`), {
                lastDurationSec: durSec
            }).catch(() => {});
            activeViewedProfileUid = null;
            activeViewedProfileStartTs = 0;
        }

        window.openUserProfileModal = async (uid) => {
            if (!uid) return;
            const snap = await get(child(ref(db), `users/${uid}`));
            if (!snap.exists()) return showToast('⚠️ الحساب غير متاح');
            const u = snap.val();
            activeModalTargetUid = uid;
            const isSelf = currentUser && currentUser.uid === uid;
            loadUserVibesIntoElement(uid, 'modal-vibes-display');
            document.getElementById('modal-vibe-rater')?.classList.toggle('hidden', Boolean(isSelf));
            const uVerified = isUserVerified(u);
            const uAv = resolveSafeAvatar(u.avatarUrl, u.privateGender, u.username || u.nickname || uid, u);
            const levelInfo = getLevelInfo(u.points);

            const isGhostActive = (Number(userData?.ghostModeUntil) || 0) > Date.now();
            if (!isSelf && currentUser && userData && !isGhostActive) {
                activeViewedProfileUid = uid;
                activeViewedProfileStartTs = Date.now();
                const myAv = resolveSafeAvatar(userData.avatarUrl, userData.privateGender, userData.username || currentUser.uid, userData);
                runTransaction(ref(db, `profile_views/${uid}/${currentUser.uid}`), (curr) => {
                    const prev = curr && typeof curr === 'object' ? curr : {};
                    return {
                        ...prev,
                        count: (Number(prev.count) || 0) + 1,
                        lastVisit: Date.now(),
                        lastDurationSec: Number(prev.lastDurationSec) || 2,
                        visitorName: userData.nickname || 'مستخدم',
                        visitorUsername: userData.username || '',
                        visitorAvatar: myAv,
                        revealed: Boolean(prev.revealed)
                    };
                }).catch(() => {});
            }

            document.getElementById('modal-nickname').innerText = u.nickname || "مستخدم";
            document.getElementById('modal-verified-badge-slot').innerHTML = renderVerifiedBadgeHTML(u);
            document.getElementById('modal-username-txt').innerText = `@${u.username || ""}`;
            document.getElementById('modal-mood-txt').innerText = u.statusMood || "🟢 متاح الآن";
            document.getElementById('modal-bio').innerText = u.bio || "لا توجد نبذة شخصية.";
            document.getElementById('modal-points').innerText = `${levelInfo.coins} عملة • LVL ${levelInfo.level}`;

            const mAv = document.getElementById('modal-avatar');
            if (mAv) {
                mAv.innerHTML = renderAvatarImgHTML(uAv, u.privateGender, u.username || u.nickname || uid);
                mAv.classList.toggle('nxl-verified-avatar-ring', uVerified);
            }

            const isOnline = u.showOnline !== false && u.isOnline === true;
            document.getElementById('modal-online-dot')?.classList.toggle('hidden', !isOnline);

            const noteArea = document.getElementById('modal-note-area');
            const cutoff7h = Date.now() - (7 * 60 * 60 * 1000);
            if (u.note && (u.note.text || u.note.music) && (u.note.timestamp || 0) >= cutoff7h) {
                if (u.note.music && u.note.music.previewUrl) {
                    const mKey = `note_${uid}`;
                    nxlMusicRegistry[mKey] = u.note.music;
                    noteArea.innerHTML = `<div class="space-y-1.5"><div>📌 ${escapeHTML(u.note.text || '')}</div><button type="button" onclick="window.toggleInlineMusicPlay('${escapeHTML(mKey)}')" class="w-full py-1.5 px-2.5 rounded-xl bg-black/90 text-white text-[10px] font-black flex items-center justify-between gap-2"><span class="truncate">🎵 ${escapeHTML(u.note.music.title)} • ${escapeHTML(u.note.music.artist)}</span><span id="music-play-icon-${escapeHTML(mKey)}">🔇</span></button></div>`;
                } else {
                    noteArea.innerText = `📌 ${u.note.text}`;
                }
                noteArea.classList.remove('hidden');
            } else { noteArea.classList.add('hidden'); }

            const chatBtn = document.getElementById('modal-chat-btn');
            const loveReqBtn = document.getElementById('modal-love-req-btn');
            const confessBox = document.getElementById('modal-confess-box');

            if (isSelf) {
                chatBtn.classList.add('hidden');
                document.getElementById('modal-block-user-btn')?.classList.add('hidden');
                loveReqBtn?.classList.add('hidden');
                confessBox.classList.add('hidden');
            } else {
                chatBtn.classList.remove('hidden');
                const blkBtn = document.getElementById('modal-block-user-btn');
                if (blkBtn) {
                    blkBtn.classList.remove('hidden');
                    const isBlk = Boolean(userData?.blockedUsers && userData.blockedUsers[uid]);
                    blkBtn.innerText = isBlk ? '✅ فك الحظر' : '🚫 حظر هذا المستخدم';
                    blkBtn.onclick = () => window.toggleBlockUser(uid, u.nickname || u.username);
                }
                chatBtn.onclick = () => {
                    flushProfileViewDuration();
                    document.getElementById('user-modal').classList.add('hidden');
                    openPrivateChat(uid, u.nickname || u.username);
                };

                if (loveReqBtn) {
                    loveReqBtn.classList.remove('hidden');
                    loveReqBtn.onclick = () => {
                        flushProfileViewDuration();
                        document.getElementById('user-modal').classList.add('hidden');
                        window.switchTab('games');
                        window.openGameZone('lovecard');
                        window.selectLovePartner(uid);
                    };
                }

                if (u.allowConfessions === false) {
                    confessBox.classList.add('hidden');
                } else {
                    confessBox.classList.remove('hidden');
                    document.getElementById('modal-send-confess-btn').onclick = async () => {
                        const cInp = document.getElementById('modal-confess-input');
                        const cText = cInp.value.trim();
                        if (!cText) return showToast('⚠️ اكتب رسالة صراحة أولاً');
                        await createAnonymousConfessionThread(uid, cText);
                        cInp.value = '';
                        showToast('🎭 تم إرسال الصراحة المجهولة بنجاح!');
                    };
                }
            }
            document.getElementById('user-modal').classList.remove('hidden');
        };
        document.getElementById('close-modal-btn').addEventListener('click', () => {
            flushProfileViewDuration();
            document.getElementById('user-modal').classList.add('hidden');
        });

        /* ==================== 21. الألعاب ==================== */
        let reflexScore = 0, reflexBest = 0, reflexTimeLeft = 10, reflexTimerId = null, reflexActive = false;
        window.openReflexGameModal = () => {
            reflexBest = Math.max(reflexBest, Number(userData?.bestReflexScore) || 0);
            document.getElementById('reflex-best').innerText = reflexBest;
            document.getElementById('reflex-score').innerText = '0';
            document.getElementById('reflex-timer').innerText = '10';
            document.getElementById('reflex-game-modal').classList.remove('hidden');
        };
        window.startReflexRound = () => {
            if (reflexActive) return;
            reflexActive = true; reflexScore = 0; reflexTimeLeft = 10;
            document.getElementById('reflex-score').innerText = '0';
            document.getElementById('reflex-timer').innerText = '10';
            document.getElementById('reflex-start-btn').disabled = true;
            reflexTimerId = setInterval(async () => {
                reflexTimeLeft--;
                document.getElementById('reflex-timer').innerText = reflexTimeLeft;
                if (reflexTimeLeft <= 0) {
                    clearInterval(reflexTimerId); reflexActive = false;
                    document.getElementById('reflex-start-btn').disabled = false;
                    const earnedCoins = Math.min(25, Math.max(2, Math.floor(reflexScore / 3)));
                    const isNewBest = reflexScore > reflexBest;
                    if (isNewBest) {
                        reflexBest = reflexScore;
                        document.getElementById('reflex-best').innerText = reflexBest;
                        launchCelebrationSparkles();
                        if (currentUser) await update(ref(db, `users/${currentUser.uid}`), { bestReflexScore: reflexBest }).catch(() => {});
                    }
                    await awardStructuredExp(earnedCoins, `⚡ تحدي السرعة (${reflexScore} نقطة${isNewBest ? ' - رقم جديد!' : ''})`, 'reflex_game');
                }
            }, 1000);
        };
        window.tapReflexTarget = () => {
            if (!reflexActive) return showToast('💡 اضغط "ابدأ الجولة" أولاً');
            triggerHaptic(6);
            reflexScore++;
            document.getElementById('reflex-score').innerText = reflexScore;
        };

        let currentLoveMode = 'compatibility';
        let latestLoveCardResult = null;
        window.startLoveQuizCard = (mode) => {
            currentLoveMode = mode;
            document.getElementById('love-game-title').innerText = mode === 'secrets' ? '💌 صندوق الأسرار والصراحة' : '💖 اختبار التوافق الموزون';
            document.getElementById('q-title').innerText = mode === 'secrets' ? 'السؤال: ما هو أكثر سر تحب مشاركته مع أقرب الناس؟' : 'السؤال: ما هي أكثر قيمة تجمعكما؟';
            document.getElementById('love-result-card').classList.add('hidden');
            document.getElementById('game-questions-stage').classList.remove('hidden');
            if (userData && !document.getElementById('love-name1').value) document.getElementById('love-name1').value = userData.nickname;
        };

        window.proceedToCanvaCard = async () => {
            const n1 = document.getElementById('love-name1').value.trim() || userData?.nickname || "الطرف الأول";
            const n2 = document.getElementById('love-name2').value.trim() || "الطرف الثاني";
            const ans = document.getElementById('q-answer-input').value.trim();
            if (!ans) return showToast('⚠️ اكتب إجابتك أولاً لتحليل التوافق');

            const seedStr = `${n1.toLowerCase()}|${n2.toLowerCase()}|${ans.toLowerCase()}|${currentLoveMode}`;
            let hash = 0;
            for (let i = 0; i < seedStr.length; i++) hash = ((hash << 5) - hash + seedStr.charCodeAt(i)) | 0;
            const percent = 52 + (Math.abs(hash) % 46);

            let msg = percent >= 85 ? "انسجام عالٍ وتفاهم واضح بين الطرفين!" : (percent >= 68 ? "توافق جيد جداً قابل للنمو مع التواصل المستمر." : "بداية لطيفة وبعض الفروق البسيطة التي يثريها الحوار.");
            if (currentLoveMode === 'secrets') msg = `«${ans}» — صراحة تعكس شفافية ووضوحاً.`;

            const av1 = getDiceBearAvatar('male', n1);
            const av2 = getDiceBearAvatar('female', n2);
            document.getElementById('c-avatar1').innerHTML = renderAvatarImgHTML(av1, 'male', n1);
            document.getElementById('c-avatar2').innerHTML = renderAvatarImgHTML(av2, 'female', n2);
            document.getElementById('c-names').innerText = `${n1} ❤️ ${n2}`;
            document.getElementById('c-percent').innerText = `${percent}%`;
            document.getElementById('c-msg').innerText = msg;
            document.getElementById('love-result-card').classList.remove('hidden');
            latestLoveCardResult = { n1, n2, percent, msg };
            await awardStructuredExp(3, "إكمال اختبار التوافق", 'compatibility_quiz');
        };

        window.downloadCanvaCardImage = async () => {
            if (!latestLoveCardResult) return showToast('⚠️ أكمل التحليل أولاً');
            const { n1, n2, percent, msg } = latestLoveCardResult;
            const canvas = document.createElement('canvas');
            canvas.width = 720; canvas.height = 1280;
            const ctx = canvas.getContext('2d');
            const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            grad.addColorStop(0, '#2a081d'); grad.addColorStop(0.55, '#09090f'); grad.addColorStop(1, '#261005');
            ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 8; ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ff7300'; ctx.font = '900 48px Cairo, sans-serif';
            ctx.fillText('NXL COMPATIBILITY', canvas.width / 2, 160);
            ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px Cairo, sans-serif';
            ctx.fillText(`${n1}  ❤️  ${n2}`, canvas.width / 2, 340);
            ctx.fillStyle = '#ff2a85'; ctx.font = '900 105px Cairo, sans-serif';
            ctx.fillText(`${percent}%`, canvas.width / 2, 510);
            ctx.fillStyle = '#fbcfe8'; ctx.font = 'bold 26px Cairo, sans-serif';
            wrapCanvasText(ctx, msg, canvas.width / 2, 620, canvas.width - 120, 40);
            ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 20px Cairo, sans-serif';
            ctx.fillText(APP_BASE_URL, canvas.width / 2, 1140);
            await shareOrSaveCanvasImage(
                canvas,
                `NXL-Compatibility-${n1}-${n2}.png`,
                `💖 توافق ${n1} و ${n2} (${percent}%)`,
                `💖 نسبة التوافق بين ${n1} و ${n2}: ${percent}%\n${APP_BASE_URL}`
            );
        };

        function buildEpicLoveCopy(boyName, girlName, note = '') {
            const q1 = pickNextLoveQuote();
            const q2 = pickNextLoveQuote();
            const noteLine = note ? ` «${note}»` : '';
            return {
                mainQuote: `«${q1}»${noteLine}`,
                deepQuote: `«${q2}»`,
                tags: `بين ${boyName} و ${girlName} • ميثاق مودة وتقدير متبادل على منصة NXL`
            };
        }

        function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
            const words = String(text || '').split(' ');
            let line = '';
            let currY = y;
            for (let n = 0; n < words.length; n++) {
                const testLine = line + words[n] + ' ';
                if (ctx.measureText(testLine).width > maxWidth && n > 0) {
                    ctx.fillText(line.trim(), x, currY);
                    line = words[n] + ' ';
                    currY += lineHeight;
                } else { line = testLine; }
            }
            ctx.fillText(line.trim(), x, currY);
        }

        document.getElementById('download-nxl-love-card-btn')?.addEventListener('click', async () => {
            if (!latestEpicCardData) return showToast('⚠️ اختر طلباً معتمداً أو جهّز كارت الحب أولاً');
            const d = latestEpicCardData;
            const canvas = document.createElement('canvas');
            canvas.width = 720; canvas.height = 1280;
            const ctx = canvas.getContext('2d');
            const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            grad.addColorStop(0, '#2a071c'); grad.addColorStop(0.5, '#120718'); grad.addColorStop(1, '#281006');
            ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 8; ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ff7300'; ctx.font = '900 58px Cairo, sans-serif';
            ctx.fillText('NXL LOVE CARD', canvas.width / 2, 130);
            ctx.fillStyle = '#f9a8d4'; ctx.font = 'bold 24px Cairo, sans-serif';
            ctx.fillText(`${d.boyName}  ♥  ${d.girlName}`, canvas.width / 2, 195);
            ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px Cairo, sans-serif';
            wrapCanvasText(ctx, d.mainQuote, canvas.width / 2, 340, canvas.width - 110, 38);
            ctx.fillStyle = '#fbcfe8'; ctx.font = '23px Cairo, sans-serif';
            wrapCanvasText(ctx, d.deepQuote, canvas.width / 2, 520, canvas.width - 110, 35);
            ctx.fillStyle = '#fde68a'; ctx.font = 'bold 20px Cairo, sans-serif';
            wrapCanvasText(ctx, d.tags, canvas.width / 2, 700, canvas.width - 110, 32);
            ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 20px Cairo, sans-serif';
            ctx.fillText(d.cardLink || APP_BASE_URL, canvas.width / 2, 1140);
            await shareOrSaveCanvasImage(
                canvas,
                `NXL-Love-Card-${Date.now()}.png`,
                `💘 كارت حب ${d.boyName} و ${d.girlName}`,
                `💘 كارت حب مشترك على NXL:\n${d.cardLink || APP_BASE_URL}`
            );
        });

        window.shareEpicCardToGlobal = async () => {
            if (!latestEpicCardData || !currentUser || !userData) return showToast('⚠️ جهّز كارت الحب أولاً');
            const d = latestEpicCardData;
            await push(ref(db, 'posts'), {
                userId: currentUser.uid,
                nickname: userData.nickname,
                username: userData.username || "",
                privateGender: normalizePrivateGender(userData.privateGender),
                isVerified: isUserVerified(userData),
                verifiedTitle: userData.verifiedTitle || 'NXL-V',
                avatarUrl: resolveSafeAvatar(userData.avatarUrl, userData.privateGender, userData.username || userData.nickname || currentUser.uid, userData),
                text: `💘 كارت حب مشترك بين ${d.boyName} و ${d.girlName} على NXL!\n${d.mainQuote}\n${d.tags}\n${d.cardLink || APP_BASE_URL}`,
                moodTag: '💘 حب ووفاء',
                timestamp: Date.now(),
                likes: {},
                comments: {}
            });
            showToast('📣 تم نشر كارت الحب في المنشورات!');
        };

        /* ==================== 22. المساعد الذكي والدعم الفني الشامل لـ NXL ==================== */
        document.getElementById('nxl-ai-btn').addEventListener('click', () => document.getElementById('nxl-ai-panel').classList.remove('hidden'));
        document.getElementById('close-ai-btn').addEventListener('click', () => document.getElementById('nxl-ai-panel').classList.add('hidden'));
        document.getElementById('send-ai-btn').addEventListener('click', () => handleAiMessage());
        document.getElementById('ai-msg-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') handleAiMessage(); });

        window.clearAiContext = () => {
            aiConversationHistory = [];
            aiPendingState = null;
            const box = document.getElementById('ai-messages-box');
            if (box) {
                box.innerHTML = `
                    <div class="flex gap-2 w-full justify-start">
                        <div class="w-7 h-7 rounded-full overflow-hidden border border-white/25 bg-[#0a0a12] shrink-0">
                            <img src="image.png" alt="NXL" class="w-full h-full object-cover">
                        </div>
                        <div class="p-2.5 text-xs rounded-2xl liquid-glass text-white rounded-tl-none max-w-[85%] leading-relaxed">
                            تم مسح سياق المحادثة وبدء سياق جديد. اسألني عن أي ميزة في NXL أو اطلب بحث! ⚡
                        </div>
                    </div>
                `;
            }
            showToast('🧹 تم مسح سياق المساعد الذكي');
        };

        window.sendQuickAiPrompt = (promptText) => {
            document.getElementById('nxl-ai-panel').classList.remove('hidden');
            document.getElementById('ai-msg-input').value = promptText;
            handleAiMessage();
        };

        function appendAiBubble(text, sender) {
            const box = document.getElementById('ai-messages-box');
            if (!box) return;
            const isUser = sender === 'user';
            const div = document.createElement('div');
            div.className = `flex gap-2 w-full ${isUser ? 'justify-end' : 'justify-start'} nxl-card-enter`;
            if (!isUser) {
                const av = document.createElement('div');
                av.className = 'w-7 h-7 rounded-full overflow-hidden border border-white/25 bg-[#0a0a12] shrink-0';
                av.innerHTML = '<img src="image.png" alt="NXL" class="w-full h-full object-cover">';
                div.appendChild(av);
            }
            const bubble = document.createElement('div');
            bubble.className = `p-2.5 text-xs rounded-2xl max-w-[85%] leading-relaxed whitespace-pre-line ${isUser ? 'gradient-bg text-white rounded-br-none' : 'liquid-glass text-white rounded-tl-none'}`;
            bubble.innerText = text;
            div.appendChild(bubble);
            box.appendChild(div);
            box.scrollTop = box.scrollHeight;
        }

        function matchNxlSupportKnowledge(queryText) {
            const q = String(queryText || '').toLowerCase();
            if (/توثيق|موثق|nxl-v|صورة خاصة|بدل الأفاتار/.test(q)) {
                return `💠 **توثيق حسابك في NXL:**\n1. افتح تبويب **ملفي** أو **القائمة الجانبية (☰)**.\n2. في صندوق "توثيق NXL الماسي"، اكتب سبب طلب التوثيق واضغط **تقديم طلب توثيق**.\n3. بعد الموافقة بتظهرلك شارة NXL الماسية، وبيفتحلك زر **رفع صورة خاصة بدل الأفاتار**.`;
            }
            if (/محفظة|عملات|كوينز|سحب|تحويل|عمولة|بادج|فلوس/.test(q)) {
                return `🪙 **محفظة عملات NXL:**\n• كل 200 عملة = 5 ج.م (قيمة رمزية).\n• **التحويل:** من 20 إلى 5000 عملة لأي مستخدم بعمولة 10% (توصله كهدية يضغط عليها استلام).\n• **السحب:** الحد الأدنى 200 عملة؛ اكتب الكمية وحسابك إنستجرام واضغط إصدار طلب وتواصل مع بادج إنستجرام (${INSTAGRAM_BADGE_HANDLE}).\n• **كسب العملات:** مهام اليوم (25 عملة)، السلسلة اليومية، النشر، ولعبة تحدي السرعة.`;
            }
            if (/رادار|زوار|معجب|زار بروفايلي|تحديق/.test(q)) {
                return `👁️ **رادار البروفايل والمعجب السري:**\n• أي شخص يفتح ملفك الشخصي بيتسجل عدد زياراته ومدة مشاهدته لملفك.\n• اضغط أيقونة العين **👁️** فوق أو ادخل **ملفي** لرؤية إجمالي الزيارات و"المعجب السري".\n• تقدر تكشف هوية أي زائر بـ **${REVEAL_ACTOR_COST_COINS} عملة**.`;
            }
            if (/كتب وتراجع|نسخ|اسكرين|وان سي|view once|صورة تختفي|صورة سرية/.test(q)) {
                return `🛡️ **ميزات الخصوصية وكشف المستخبي في الشات:**\n• **كتب وتراجع:** لو الطرف التاني كتب رسالة ومسحها قبل ما يبعت، يظهرلك تنبيه فوراً.\n• **عين الشات:** يظهرلك "👀 داخل محادثتكما الآن" لما يفتح شاتك.\n• **تنبيه النسخ:** لو حد عمل Copy لرسالتك أو منشورك يوصلك إشعار.\n• **صور العرض الواحد (View Once):** محمية بالضغط المطول، وعلامة مائية بيوزر المشاهد، وإشعار أمان لو خرج من الشاشة.`;
            }
            if (/صراحة|مجهول|كشف هوية|استوري/.test(q)) {
                return `🎭 **صندوق الصراحة المجهولة:**\n• من **ملفي** انسخ رابط الصراحة أو انشر صورة استوري جاهزة فيها الرابط.\n• أي رسالة بتوصلك بتبقى مجهولة الهوية، وتقدر ترد عليها أو تضغط **كشف هوية المرسل** فيظهر اسمه ويوزره وتفتح معاه شات عادي.`;
            }
            if (/نبض|وفاء|soulpulse|استريك/.test(q)) {
                return `❤️‍🔥 **نبض الوفاء (SoulPulse):**\n• شغال زي الاستريك في الشات الخاص؛ كل يوم تتراسلوا فيه العداد بيزيد (+1 يوم) وتقدر تضغط على شارة القلب فوق الشات لتحميل كارت النبض أو نشره.`;
            }
            if (/جواز|عقد|كارت حب|ثيم القلوب/.test(q)) {
                return `💍💘 **عقد الجواز وكارت الحب:**\n• ادخل تبويب **ألعاب** واختر **عقد الجواز الإلكتروني** (بين ذكر وأنثى فقط مع إمضاء وبصمة الطرفين).\n• أو اختر **كارت الحب المشترك** وابعت طلب لصديقك وبعد موافقته بيتفعل **ثيم القلوب** وتقدر تحمل الكارت للاستوري.`;
            }
            if (/تثبيت|pwa|تطبيق|ايفون|اندرويد|متجر/.test(q)) {
                return `📲 **تثبيت NXL على موبايلك:**\n• **أندرويد (Chrome):** اضغط الثلاث نقط فوق ← اختر **"إضافة إلى الشاشة الرئيسية / تثبيت التطبيق"**.\n• **آيفون (Safari):** اضغط زر المشاركة (السهم لفوق) تحت ← اختر **"إضافة إلى الشاشة الرئيسية (Add to Home Screen)"**.`;
            }
            if (/nxl|المنصة|مميزات|الدعم|مساعدة/.test(q)) {
                return `✨ **منصة NXL Ultimate Network:**\nمنصة تواصل اجتماعي بتصميم Liquid Glass تجمع:\n1. المنشورات والاستفتاءات + الحفظ والبحث.\n2. الشات العام والخاص مع نبض الوفاء، كشف "كتب وتراجع"، وعين التواجد.\n3. رادار زوار البروفايل والمعجب السري + تنبيه النسخ.\n4. الصراحة المجهولة وكشف الهوية.\n5. عقد الجواز، كارت الحب، تحدي السرعة، ومحفظة العملات.`;
            }
            return null;
        }

        async function searchAndSummarizeWeb(queryText) {
            const cleanedQuery = String(queryText || '')
                .replace(/^(ابحث لي عن|ابحث عن|بحث|لخص لي|تلخيص|ما هو|ما هي|من هو|مين هو|معلومات عن)\s*/i, '')
                .trim() || queryText.trim();

            try {
                const wikiRes = await fetch(`https://ar.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanedQuery)}`);
                if (wikiRes.ok) {
                    const data = await wikiRes.json();
                    if (data && data.extract) {
                        const sentences = String(data.extract).split(/(?<=[.؟!])\s+/).filter(Boolean);
                        const summary = sentences.slice(0, 3).join(' ').slice(0, 420);
                        return `🌐 بحث وتلخيص عن «${data.title || cleanedQuery}»:\n\n${summary}${data.content_urls?.desktop?.page ? `\n\n🔗 المصدر: ${data.content_urls.desktop.page}` : ''}`;
                    }
                }
            } catch (_) {}

            try {
                const ddgRes = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(cleanedQuery)}&format=json&no_html=1&skip_disambig=1`);
                if (ddgRes.ok) {
                    const ddg = await ddgRes.json();
                    if (ddg.AbstractText) {
                        const summary = String(ddg.AbstractText).slice(0, 420);
                        return `🌐 بحث وتلخيص عن «${ddg.Heading || cleanedQuery}»:\n\n${summary}${ddg.AbstractURL ? `\n\n🔗 المصدر: ${ddg.AbstractURL}` : ''}`;
                    }
                }
            } catch (_) {}

            return `🌐 بحثت عن «${cleanedQuery}»، لكن لم أجد ملخصاً مباشراً من المصدر حالياً. تقدر تسألني عن أي ميزة في NXL أو تعيد صياغة سؤالك بكلمات أوضح.`;
        }

        function resolveContextualPrompt(rawText) {
            const t = rawText.trim();
            const isFollowUp = /^(طيب|و|طيب و|ليه|ازاي|كيف|وضح أكثر|كمل|لخصه|لخصها|اعمل ده|نفذه)\b/i.test(t) && t.length <= 28;
            if (isFollowUp && aiConversationHistory.length > 0) {
                const lastUserTurn = [...aiConversationHistory].reverse().find(item => item.role === 'user' && item.text.length > 6);
                if (lastUserTurn) return `${lastUserTurn.text} — ${t}`;
            }
            return t;
        }

        async function handleAiMessage() {
            const inp = document.getElementById('ai-msg-input');
            const rawText = inp.value.trim();
            if (!rawText) return;
            inp.value = "";
            appendAiBubble(rawText, 'user');
            aiConversationHistory.push({ role: 'user', text: rawText });

            if (aiPendingState?.type === 'awaiting_note_text') {
                const noteText = rawText.slice(0, 120);
                aiPendingState = { type: 'awaiting_note_confirm', noteText };
                const reply = `هل أؤكد نشر النوت التالية لمدة 7 ساعات؟\n📌 «${noteText}»\nاكتب «نعم» أو «تأكيد» للنشر، أو «إلغاء» للتراجع.`;
                appendAiBubble(reply, 'ai');
                aiConversationHistory.push({ role: 'ai', text: reply });
                return;
            }

            if (aiPendingState?.type === 'awaiting_note_confirm') {
                const savedNoteText = aiPendingState.noteText || rawText;
                aiPendingState = null;
                if (/^(نعم|اه|ايوة|أيوة|اكد|أكد|تأكيد|انشر|موافق|yes|ok)$/i.test(rawText)) {
                    await publishNoteText(savedNoteText);
                    const reply = '✅ تم نشر النوت على حسابك بنجاح وستظهر لمدة 7 ساعات!';
                    appendAiBubble(reply, 'ai');
                    aiConversationHistory.push({ role: 'ai', text: reply });
                } else {
                    const reply = 'تم إلغاء نشر النوت.';
                    appendAiBubble(reply, 'ai');
                    aiConversationHistory.push({ role: 'ai', text: reply });
                }
                return;
            }

            if (aiPendingState?.type === 'awaiting_love_card_parties') {
                aiPendingState = null;
                const parts = rawText.split(/\s*(?:و|مع|&|\+|\/|,|-)\s*/).map(s => s.trim()).filter(Boolean);
                const p1 = parts[0] || userData?.nickname || 'الطرف الأول';
                const p2 = parts[1] || 'الطرف الثاني';
                createLoveCardPayload(p1, '', p2, '', '');
                window.switchTab('games');
                window.openGameZone('lovecard');
                const reply = `💘 تم تجهيز كارت الحب بين ${p1} و ${p2} داخل قسم كارت الحب وفتحه لك!`;
                appendAiBubble(reply, 'ai');
                aiConversationHistory.push({ role: 'ai', text: reply });
                return;
            }

            if (/^(انشر نوت|اعمل نوت|نشر نوت|حط نوت)$/i.test(rawText)) {
                aiPendingState = { type: 'awaiting_note_text' };
                const reply = '📝 اكتب نص النوت التي تريد نشرها (حتى 120 حرفاً):';
                appendAiBubble(reply, 'ai');
                aiConversationHistory.push({ role: 'ai', text: reply });
                return;
            }

            if (/^(انشر نوت|اعمل نوت)\s+(.+)/i.test(rawText)) {
                const match = rawText.match(/^(?:انشر نوت|اعمل نوت)\s+(.+)/i);
                const noteText = (match?.[1] || '').trim().slice(0, 120);
                aiPendingState = { type: 'awaiting_note_confirm', noteText };
                const reply = `هل أؤكد نشر النوت التالية لمدة 7 ساعات؟\n📌 «${noteText}»\nاكتب «نعم» للتأكيد أو «إلغاء».`;
                appendAiBubble(reply, 'ai');
                aiConversationHistory.push({ role: 'ai', text: reply });
                return;
            }

            if (/كارت حب|بطاقة حب/i.test(rawText)) {
                const parts = rawText.replace(/.*?(?:كارت حب|بطاقة حب)/i, '').split(/\s*(?:بين|مع|و|&|\+|\/)\s*/).map(s => s.trim()).filter(Boolean);
                if (parts.length >= 2) {
                    createLoveCardPayload(parts[0], '', parts[1], '', '');
                    window.switchTab('games');
                    window.openGameZone('lovecard');
                    const reply = `💘 تم إنشاء كارت الحب بين ${parts[0]} و ${parts[1]} وعرضه في تبويب الألعاب!`;
                    appendAiBubble(reply, 'ai');
                    aiConversationHistory.push({ role: 'ai', text: reply });
                    return;
                }
                aiPendingState = { type: 'awaiting_love_card_parties' };
                const reply = '💘 اكتب اسم الطرف الأول والطرف الثاني لكارت الحب (مثال: أحمد و سارة):';
                appendAiBubble(reply, 'ai');
                aiConversationHistory.push({ role: 'ai', text: reply });
                return;
            }

            const contextualQuery = resolveContextualPrompt(rawText);
            const normalized = contextualQuery.toLowerCase();

            let matchedLocalReply = null;
            for (const [k, v] of Object.entries(dynamicAiKnowledge)) {
                if (normalized.includes(k.toLowerCase())) {
                    matchedLocalReply = typeof v === 'string' ? v : (v.reply || v.text || '');
                    break;
                }
            }

            if (!matchedLocalReply) {
                matchedLocalReply = matchNxlSupportKnowledge(contextualQuery);
            }

            if (!matchedLocalReply && /اهلا|أهلا|مرحبا|مرحباً|ازيك|عامل ايه|سلام/i.test(rawText) && rawText.length < 25) {
                matchedLocalReply = `أهلاً بك يا ${userData?.nickname || 'صديقي'}! اسألني عن أي ميزة في NXL (التوثيق، الرادار، المحفظة، الصراحة، الحماية)، أو اطلب بحث في الويب أو نشر نوت.`;
            }

            if (matchedLocalReply) {
                appendAiBubble(matchedLocalReply, 'ai');
                aiConversationHistory.push({ role: 'ai', text: matchedLocalReply });
                return;
            }

            appendAiBubble('🔎 جاري البحث في الويب وتلخيص المعلومة...', 'ai');
            const webSummary = await searchAndSummarizeWeb(contextualQuery);
            const box = document.getElementById('ai-messages-box');
            if (box && box.lastElementChild) box.lastElementChild.remove();
            appendAiBubble(webSummary, 'ai');
            aiConversationHistory.push({ role: 'ai', text: webSummary });
        }


        /* السحب للرد على رسالة الشات (Swipe to Reply مثل واتساب) */
        (function initWaSwipeToReply() {
            const box = document.getElementById('private-messages-box');
            if (!box) return;
            let startX = 0, activeRow = null;
            box.addEventListener('touchstart', (e) => {
                const row = e.target.closest('.wa-msg-row');
                if (!row) return;
                activeRow = row;
                startX = e.touches[0].clientX;
            }, { passive: true });
            box.addEventListener('touchend', (e) => {
                if (!activeRow) return;
                const diffX = Math.abs((e.changedTouches[0]?.clientX || startX) - startX);
                if (diffX > 60) {
                    triggerHaptic(12);
                    window.setPrivateReply(activeRow.dataset.swipeMsgId, activeRow.dataset.swipeNick || 'مستخدم', activeRow.dataset.swipeText || '');
                }
                activeRow = null;
            }, { passive: true });
        })();


        /* ==================== 23. الرسائل الصوتية الحقيقية (WhatsApp Voice Notes) ==================== */
        let voiceRecorder = null;
        let voiceChunks = [];
        let voiceTimerInterval = null;
        let voiceSeconds = 0;

        document.getElementById('private-voice-btn')?.addEventListener('click', async () => {
            if (!openChatId || !currentUser) return;
            if (voiceRecorder && voiceRecorder.state === 'recording') {
                window.stopAndSendVoiceNote();
                return;
            }
            if (!navigator.mediaDevices?.getUserMedia) {
                return showToast('⚠️ متصفحك لا يدعم تسجيل الصوت');
            }
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                voiceChunks = [];
                voiceRecorder = new MediaRecorder(stream);
                voiceRecorder.ondataavailable = (ev) => {
                    if (ev.data && ev.data.size > 0) voiceChunks.push(ev.data);
                };
                voiceRecorder.start();
                voiceSeconds = 0;
                const timerEl = document.getElementById('voice-rec-timer');
                if (timerEl) timerEl.innerText = '00:00';
                document.getElementById('private-voice-recording-bar')?.classList.remove('hidden');
                clearInterval(voiceTimerInterval);
                voiceTimerInterval = setInterval(() => {
                    voiceSeconds++;
                    const m = String(Math.floor(voiceSeconds / 60)).padStart(2, '0');
                    const s = String(voiceSeconds % 60).padStart(2, '0');
                    if (timerEl) timerEl.innerText = `${m}:${s}`;
                    if (voiceSeconds >= 45) window.stopAndSendVoiceNote();
                }, 1000);
            } catch (_) {
                showToast('⚠️ اسمح بصلاحية الميكروفون لتسجيل رسالة صوتية');
            }
        });

        window.cancelVoiceRecording = () => {
            clearInterval(voiceTimerInterval);
            document.getElementById('private-voice-recording-bar')?.classList.add('hidden');
            try {
                if (voiceRecorder) {
                    voiceRecorder.onstop = null;
                    voiceRecorder.stream?.getTracks().forEach(t => t.stop());
                    if (voiceRecorder.state !== 'inactive') voiceRecorder.stop();
                }
            } catch (_) {}
            voiceRecorder = null;
            voiceChunks = [];
        };

        window.stopAndSendVoiceNote = () => {
            if (!voiceRecorder || voiceRecorder.state === 'inactive') return;
            clearInterval(voiceTimerInterval);
            document.getElementById('private-voice-recording-bar')?.classList.add('hidden');
            const recDuration = Math.max(1, voiceSeconds);
            voiceRecorder.onstop = async () => {
                try {
                    const blob = new Blob(voiceChunks, { type: voiceRecorder?.mimeType || 'audio/webm' });
                    voiceRecorder?.stream?.getTracks().forEach(t => t.stop());
                    voiceRecorder = null;
                    if (blob.size > 900000) return showToast('⚠️ الرسالة الصوتية طويلة جداً');
                    const reader = new FileReader();
                    reader.onloadend = async () => {
                        const audioBase64 = reader.result;
                        if (!audioBase64 || !openChatId || !openChatTargetUid || !currentUser || !userData) return;
                        const chatId = openChatId;
                        const targetUid = openChatTargetUid;
                        const nowTs = Date.now();
                        await push(ref(db, `private_chats/${chatId}`), {
                            senderId: currentUser.uid,
                            senderName: userData.nickname || 'مستخدم',
                            text: '',
                            audioUrl: audioBase64,
                            audioDuration: recDuration,
                            delivered: Boolean(targetIsInMyChatNow),
                            readBy: { [currentUser.uid]: true },
                            timestamp: nowTs
                        });
                        await update(ref(db, `users/${currentUser.uid}/chats/${targetUid}`), {
                            lastMessage: `🎙️ رسالة صوتية (${recDuration}ث)`,
                            lastSenderUid: currentUser.uid,
                            lastMessageDelivered: Boolean(targetIsInMyChatNow),
                            lastMessageRead: Boolean(targetIsInMyChatNow),
                            timestamp: nowTs
                        }).catch(() => {});
                        await runTransaction(ref(db, `users/${targetUid}/chats/${currentUser.uid}`), (curr) => {
                            const prev = curr && typeof curr === 'object' ? curr : {};
                            return {
                                ...prev,
                                targetUid: currentUser.uid,
                                targetNickname: userData.nickname,
                                lastMessage: `🎙️ رسالة صوتية (${recDuration}ث)`,
                                lastSenderUid: currentUser.uid,
                                unreadCount: (Number(prev.unreadCount) || 0) + 1,
                                timestamp: nowTs
                            };
                        }).catch(() => {});
                    };
                    reader.readAsDataURL(blob);
                } catch (_) {}
            };
            voiceRecorder.stop();
        };

