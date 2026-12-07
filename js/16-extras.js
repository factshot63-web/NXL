/* NXL js/16-extras.js — split from the original single-file Nxl.html
   (JS lines 9936-10908). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 39. عداد توفير النت والملصقات | 40. اقتراح الأصدقاء النشطين | 41. لعبة XO النيون | 42. لعبة الذاكرة 4×4 | 43. إرسال اقتراحات المستخدمين للإدارة | 44. قوالب الاستفتاء السريعة وتقييم الانطباع (Vibes) | 45. خلفيات الشات الخاص (WhatsApp Wallpapers) | 46. مولد النبذة التعريفية (Bio Generator) | 47. عداد المناسبات التنازلي | 48. بطاقة الهوية الرقمية (NXL Digital ID Card) | 49. مكتبة الردود والقفشات الجاهزة | 50. تحدي الرقم السري | 51. مؤقت التركيز والمذاكرة | 52. خلفيات المنشورات الملونة | 53. لعبة لو خيروك التفاعلية | 54. زخرفة الأسماء وجلسة اسألني (AMA) | 55. تحسينات استجابة الواجهة ولوحة المفاتيح | 56. متابع العادات اليومية (Daily Habit Tracker) | 57. رسائل التشجيع اليومية (Daily Affirmations) | 58. تحدي ترتيب الكلمة المبعثرة | 59. الإشارات القابلة للضغط (@username) والعودة للأعلى */
        /* ==================== 39. عداد توفير النت والملصقات ==================== */
        let ultraDataSaverEnabled = localStorage.getItem('nxl_ultra_datasaver') === '1';

        function updateDataSaverMeterUI() {
            const mbEl = document.getElementById('data-saver-mb-badge');
            const chk = document.getElementById('settings-ultra-datasaver');
            if (chk) chk.checked = ultraDataSaverEnabled;
            const savedKb = Number(localStorage.getItem('nxl_saved_kb') || '420');
            if (mbEl) mbEl.innerText = `${(savedKb / 1024).toFixed(1)} MB موفرة`;
        }

        document.getElementById('settings-ultra-datasaver')?.addEventListener('change', (e) => {
            ultraDataSaverEnabled = Boolean(e.target.checked);
            localStorage.setItem('nxl_ultra_datasaver', ultraDataSaverEnabled ? '1' : '0');
            renderPostsFeed(cachedPosts);
            showToast(ultraDataSaverEnabled ? '⚡ تم تفعيل التوفير الفائق للنت' : 'تم عرض صور المنشورات بشكل طبيعي');
        });

        window.switchGamesCategory = (cat) => {
            ['play', 'love', 'tools'].forEach(k => {
                document.getElementById(`gcat-grid-${k}`)?.classList.toggle('hidden', k !== cat);
                const btn = document.getElementById(`gcat-btn-${k}`);
                if (btn) {
                    btn.className = k === cat
                        ? 'py-1.5 rounded-full text-[10px] font-black gradient-bg text-white'
                        : 'py-1.5 rounded-full text-[10px] font-bold text-gray-300';
                }
            });
            window.closeAllGameZones();
        };

        function getMyStickersKey() {
            return `nxl_my_stickers_${currentUser?.uid || 'guest'}`;
        }

        function loadMyCustomStickers() {
            try {
                const raw = localStorage.getItem(getMyStickersKey());
                const arr = raw ? JSON.parse(raw) : [];
                return Array.isArray(arr) ? arr : [];
            } catch (_) { return []; }
        }

        function renderUserCustomStickersGrid() {
            const grid = document.getElementById('user-custom-stickers-grid');
            if (!grid) return;
            const list = loadMyCustomStickers();
            if (!list.length) {
                grid.innerHTML = '<span class="text-[10px] text-gray-400">اضغط «➕ أضف استيكر» لاختيار أي صورة من موبايلك وإرسالها كاستيكر!</span>';
                return;
            }
            grid.innerHTML = list.map((src, idx) => `
                <div class="relative shrink-0 group">
                    <img src="${escapeHTML(src)}" onclick="window.sendUserCustomSticker(${idx})" class="w-12 h-12 object-contain rounded-xl bg-black/40 border border-white/15 cursor-pointer hover:scale-105 transition">
                    <button type="button" onclick="event.stopPropagation(); window.deleteUserCustomSticker(${idx})" class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center">×</button>
                </div>
            `).join('');
        }

        document.getElementById('user-custom-sticker-input')?.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
                const stickerData = await compressUploadedImageDataUrl(file, 220, 0.72);
                const list = loadMyCustomStickers();
                list.unshift(stickerData);
                localStorage.setItem(getMyStickersKey(), JSON.stringify(list.slice(0, 24)));
                renderUserCustomStickersGrid();
                showToast('🎨 تم إضافة الاستيكر إلى مجموعتك!');
            } catch (_) {
                showToast('⚠️ تعذر إضافة الاستيكر');
            }
            e.target.value = '';
        });

        window.deleteUserCustomSticker = (idx) => {
            const list = loadMyCustomStickers();
            list.splice(idx, 1);
            localStorage.setItem(getMyStickersKey(), JSON.stringify(list));
            renderUserCustomStickersGrid();
        };

        window.togglePrivateStickersDrawer = () => {
            renderUserCustomStickersGrid();
            document.getElementById('private-stickers-drawer')?.classList.toggle('hidden');
        };

        window.sendUserCustomSticker = async (idx) => {
            if (!openChatId || !openChatTargetUid || !currentUser || !userData || isSendingPrivate) return;
            const list = loadMyCustomStickers();
            const stickerUrl = list[idx];
            if (!stickerUrl) return;
            document.getElementById('private-stickers-drawer')?.classList.add('hidden');
            isSendingPrivate = true;
            try {
                const chatId = openChatId;
                const targetUid = openChatTargetUid;
                const nowTs = Date.now();
                await push(ref(db, `private_chats/${chatId}`), {
                    senderId: currentUser.uid,
                    senderName: userData.nickname || 'مستخدم',
                    text: '',
                    stickerUrl,
                    delivered: Boolean(targetIsInMyChatNow),
                    readBy: { [currentUser.uid]: true },
                    timestamp: nowTs
                });
                await update(ref(db, `users/${currentUser.uid}/chats/${targetUid}`), {
                    lastMessage: '🎨 استيكر',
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
                        lastMessage: '🎨 استيكر',
                        lastSenderUid: currentUser.uid,
                        unreadCount: (Number(prev.unreadCount) || 0) + 1,
                        timestamp: nowTs
                    };
                }).catch(() => {});
                triggerHaptic(10);
            } finally {
                isSendingPrivate = false;
            }
        };


        /* ==================== 40. اقتراح الأصدقاء النشطين ==================== */
        window.refreshSuggestedFriends = () => {
            const box = document.getElementById('suggested-friends-box');
            const strip = document.getElementById('suggested-friends-strip');
            if (!box || !strip) return;
            const blocked = userData?.blockedUsers || {};
            const candidates = allKnownUsersCache
                .filter(u => u.uid && u.uid !== currentUser?.uid && !blocked[u.uid])
                .sort(() => Math.random() - 0.5)
                .slice(0, 8);
            if (!candidates.length) {
                box.classList.add('hidden');
                return;
            }
            box.classList.remove('hidden');
            strip.innerHTML = candidates.map(u => {
                const av = resolveSafeAvatar(u.avatarUrl, u.privateGender, u.username || u.uid, u);
                return `
                    <div class="bg-black/35 border border-white/10 rounded-2xl p-2 w-24 shrink-0 flex flex-col items-center text-center gap-1">
                        <div onclick="openUserProfileModal('${escapeHTML(u.uid)}')" class="w-10 h-10 rounded-full overflow-hidden bg-gray-800 border border-pink-500/40 cursor-pointer">
                            ${renderAvatarImgHTML(av, u.privateGender, u.username || u.uid)}
                        </div>
                        <span class="text-[10px] font-bold text-white truncate w-full">${escapeHTML(u.nickname || 'عضو')}</span>
                        <button type="button" onclick="openPrivateChat('${escapeHTML(u.uid)}', '${escapeHTML(u.nickname || 'عضو')}')" class="w-full py-1 rounded-full gradient-bg text-[9px] font-black text-white">دردشة 💬</button>
                    </div>
                `;
            }).join('');
        };

        /* ==================== 41. لعبة XO النيون ==================== */
        let xoBoard = Array(9).fill('');
        let xoFinished = false;

        window.resetXoGame = () => {
            xoBoard = Array(9).fill('');
            xoFinished = false;
            const lbl = document.getElementById('xo-status-label');
            if (lbl) lbl.innerText = 'دورك الآن (❌)';
            renderXoBoard();
        };

        function checkXoWinner(b) {
            const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
            for (const [a, c, d] of lines) {
                if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
            }
            return b.every(Boolean) ? 'DRAW' : null;
        }

        function renderXoBoard() {
            const grid = document.getElementById('xo-board-grid');
            if (!grid) return;
            grid.innerHTML = xoBoard.map((cell, idx) => `
                <button type="button" onclick="window.playXoCell(${idx})" class="h-16 rounded-2xl liquid-glass text-2xl font-black flex items-center justify-center ${cell === 'X' ? 'text-pink-400' : 'text-cyan-300'}">
                    ${cell === 'X' ? '❌' : (cell === 'O' ? '⭕' : '')}
                </button>
            `).join('');
        }

        window.playXoCell = async (idx) => {
            if (xoFinished || xoBoard[idx]) return;
            triggerHaptic(8);
            xoBoard[idx] = 'X';
            renderXoBoard();
            let res = checkXoWinner(xoBoard);
            const lbl = document.getElementById('xo-status-label');
            if (res === 'X') {
                xoFinished = true;
                if (lbl) lbl.innerText = '🎉 كسبت الجولة! (+5 عملات)';
                launchCelebrationSparkles();
                await awardStructuredExp(5, '⭕ فوز في XO النيون', 'xo_win');
                return;
            }
            if (res === 'DRAW') {
                xoFinished = true;
                if (lbl) lbl.innerText = '🤝 تعادل!';
                return;
            }
            const emptyIndices = xoBoard.map((v, i) => v === '' ? i : -1).filter(i => i !== -1);
            if (emptyIndices.length) {
                const aiPick = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
                xoBoard[aiPick] = 'O';
                renderXoBoard();
                res = checkXoWinner(xoBoard);
                if (res === 'O') {
                    xoFinished = true;
                    if (lbl) lbl.innerText = '🤖 الذكاء الاصطناعي كسب الجولة!';
                } else if (res === 'DRAW') {
                    xoFinished = true;
                    if (lbl) lbl.innerText = '🤝 تعادل!';
                }
            }
        };

        /* ==================== 42. لعبة الذاكرة 4×4 ==================== */
        const MEM_EMOJIS = ['🔥','💘','💎','👑','⚡','🎭','🚀','🎧'];
        let memDeck = [];
        let memFlipped = [];
        let memMatched = new Set();
        let memMoves = 0;
        let memLock = false;

        window.resetMemoryGame = () => {
            memDeck = [...MEM_EMOJIS, ...MEM_EMOJIS].sort(() => Math.random() - 0.5);
            memFlipped = [];
            memMatched = new Set();
            memMoves = 0;
            memLock = false;
            document.getElementById('mem-moves-count').innerText = '0';
            document.getElementById('mem-matched-count').innerText = '0/8';
            renderMemoryBoard();
        };

        function renderMemoryBoard() {
            const grid = document.getElementById('memory-board-grid');
            if (!grid) return;
            grid.innerHTML = memDeck.map((emo, idx) => {
                const isOpen = memFlipped.includes(idx) || memMatched.has(idx);
                return `
                    <button type="button" onclick="window.flipMemoryCard(${idx})" class="h-14 rounded-2xl border ${isOpen ? 'border-emerald-400 bg-emerald-500/20' : 'border-white/15 liquid-glass'} text-xl flex items-center justify-center">
                        ${isOpen ? emo : '❓'}
                    </button>
                `;
            }).join('');
        }

        window.flipMemoryCard = async (idx) => {
            if (memLock || memFlipped.includes(idx) || memMatched.has(idx)) return;
            triggerHaptic(6);
            memFlipped.push(idx);
            renderMemoryBoard();
            if (memFlipped.length === 2) {
                memMoves++;
                document.getElementById('mem-moves-count').innerText = String(memMoves);
                const [a, b] = memFlipped;
                if (memDeck[a] === memDeck[b]) {
                    memMatched.add(a);
                    memMatched.add(b);
                    memFlipped = [];
                    document.getElementById('mem-matched-count').innerText = `${memMatched.size / 2}/8`;
                    renderMemoryBoard();
                    if (memMatched.size === 16) {
                        launchCelebrationSparkles();
                        await awardStructuredExp(8, `🃏 أنهيت تحدي الذاكرة في ${memMoves} حركة!`, 'memory_win');
                    }
                } else {
                    memLock = true;
                    setTimeout(() => {
                        memFlipped = [];
                        memLock = false;
                        renderMemoryBoard();
                    }, 650);
                }
            }
        };

        /* ==================== 43. إرسال اقتراحات المستخدمين للإدارة ==================== */
        window.submitAppFeedback = async () => {
            if (!currentUser || !userData) return;
            const inp = document.getElementById('feedback-report-input');
            const text = (inp?.value || '').trim();
            if (text.length < 4) return showToast('⚠️ اكتب اقتراحك أو الملاحظة أولاً');
            await push(ref(db, 'app_feedback'), {
                uid: currentUser.uid,
                username: userData.username || '',
                text,
                ts: Date.now()
            }).catch(() => {});
            inp.value = '';
            showToast('📩 تم إرسال اقتراحك لإدارة NXL بنجاح!');
        };


        /* ==================== 44. قوالب الاستفتاء السريعة وتقييم الانطباع (Vibes) ==================== */
        window.fillQuickPoll = (question, opt1, opt2) => {
            const pInp = document.getElementById('post-input');
            const o1 = document.getElementById('poll-opt-1');
            const o2 = document.getElementById('poll-opt-2');
            if (pInp) pInp.value = question;
            if (o1) o1.value = opt1;
            if (o2) o2.value = opt2;
            showToast('📊 تم تجهيز الاستفتاء — اضغط نشر!');
        };

        let activeModalTargetUid = null;

        window.sendUserVibeTag = async (tagText) => {
            if (!currentUser || !activeModalTargetUid || activeModalTargetUid === currentUser.uid) return;
            triggerHaptic(10);
            await set(ref(db, `user_vibes/${activeModalTargetUid}/${currentUser.uid}`), tagText).catch(() => {});
            await pushUserActivity(activeModalTargetUid, 'قيّم شخصيتك بانطباع جديد ✨', tagText);
            showToast(`✨ تم إرسال انطباعك: ${tagText}`);
            loadUserVibesIntoElement(activeModalTargetUid, 'modal-vibes-display');
        };

        async function loadUserVibesIntoElement(uid, elId) {
            const box = document.getElementById(elId);
            if (!box || !uid) return;
            try {
                const snap = await get(ref(db, `user_vibes/${uid}`));
                if (!snap.exists()) {
                    box.innerHTML = '';
                    return;
                }
                const counts = {};
                snap.forEach(c => {
                    const v = String(c.val() || '');
                    if (v) counts[v] = (counts[v] || 0) + 1;
                });
                const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4);
                box.innerHTML = top.map(([tag, cnt]) =>
                    `<span class="lg-pill px-2 py-0.5 text-[9px] font-bold text-pink-200">${escapeHTML(tag)} (${cnt})</span>`
                ).join('');
            } catch (_) {}
        }


        /* ==================== 45. خلفيات الشات الخاص (WhatsApp Wallpapers) ==================== */
        const WA_WALLPAPERS = [
            { name: 'داكن كلاسيك', bg: '#07090e' },
            { name: 'ليلي عميق', bg: '#050b18' },
            { name: 'وردي رومانسي', bg: '#180714' },
            { name: 'زمردي هادئ', bg: '#061612' },
            { name: 'بنفسجي سحري', bg: '#11081d' }
        ];
        let currentWpIdx = Number(localStorage.getItem('nxl_wa_wp_idx') || '0') % WA_WALLPAPERS.length;

        function applyWaWallpaper() {
            const box = document.getElementById('private-messages-box');
            if (!box) return;
            const wp = WA_WALLPAPERS[currentWpIdx] || WA_WALLPAPERS[0];
            box.style.backgroundColor = wp.bg;
        }

        window.cyclePrivateChatWallpaper = () => {
            currentWpIdx = (currentWpIdx + 1) % WA_WALLPAPERS.length;
            localStorage.setItem('nxl_wa_wp_idx', String(currentWpIdx));
            applyWaWallpaper();
            showToast(`🎨 خلفية الشات: ${WA_WALLPAPERS[currentWpIdx].name}`);
        };
        applyWaWallpaper();

        /* ==================== 46. مولد النبذة التعريفية (Bio Generator) ==================== */
        const COOL_BIOS = [
            "عايش اللحظة وبصنع ذكريات متتنسيش ✨",
            "هدوء بره، وعاصفة أفكار جوه ⚡",
            "اللي ييجي على سكتي يلاقي كل خير 🤍",
            "شغوف بالتفاصيل الصغيرة والناس الحقيقية 🎧",
            "على NXL عشان أسيب بصمة مختلفة 🔥",
            "ابتسم، الدنيا أبسط مما تتخيل 🌸",
            "طموح بلا حدود، وخطوة بخطوة للأعلى 🚀"
        ];

        window.generateCoolBioIntoSettings = () => {
            const ta = document.getElementById('settings-bio');
            if (!ta) return;
            ta.value = COOL_BIOS[Math.floor(Math.random() * COOL_BIOS.length)];
            showToast('✨ تم اقتراح Bio جديد — اضغط حفظ الإعدادات');
        };

        /* ==================== 47. عداد المناسبات التنازلي ==================== */
        let cdIntervalId = null;

        window.savePersonalCountdown = () => {
            const title = (document.getElementById('cd-event-title')?.value || '').trim();
            const dateStr = document.getElementById('cd-event-date')?.value || '';
            if (!title || !dateStr) return showToast('⚠️ اكتب اسم المناسبة والتاريخ');
            const targetTs = new Date(dateStr).getTime();
            if (!Number.isFinite(targetTs) || targetTs <= Date.now()) {
                return showToast('⚠️ اختار تاريخاً في المستقبل');
            }
            localStorage.setItem('nxl_cd_event', JSON.stringify({ title, targetTs }));
            renderPersonalCountdown();
            showToast('⏱️ تم تفعيل العداد التنازلي!');
        };

        function renderPersonalCountdown() {
            const box = document.getElementById('cd-active-box');
            const titleEl = document.getElementById('cd-active-title');
            const timerEl = document.getElementById('cd-active-timer');
            if (!box || !titleEl || !timerEl) return;
            let data = null;
            try { data = JSON.parse(localStorage.getItem('nxl_cd_event') || 'null'); } catch (_) {}
            if (!data || !data.targetTs) {
                box.classList.add('hidden');
                return;
            }
            box.classList.remove('hidden');
            titleEl.innerText = `🎉 ${data.title}`;
            clearInterval(cdIntervalId);
            const tick = () => {
                const diff = data.targetTs - Date.now();
                if (diff <= 0) {
                    timerEl.innerText = '🎊 حان وقت المناسبة الآن!';
                    clearInterval(cdIntervalId);
                    return;
                }
                const days = Math.floor(diff / 86400000);
                const hrs = Math.floor((diff % 86400000) / 3600000);
                const mins = Math.floor((diff % 3600000) / 60000);
                const secs = Math.floor((diff % 60000) / 1000);
                timerEl.innerText = `${days}ي : ${hrs}س : ${mins}د : ${secs}ث`;
            };
            tick();
            cdIntervalId = setInterval(tick, 1000);
        }
        renderPersonalCountdown();


        /* ==================== 48. بطاقة الهوية الرقمية (NXL Digital ID Card) ==================== */
        window.generateDigitalIdCard = async () => {
            if (!currentUser || !userData) return;
            const canvas = document.createElement('canvas');
            canvas.width = 760;
            canvas.height = 1280;
            const ctx = canvas.getContext('2d');

            const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            grad.addColorStop(0, '#090b16');
            grad.addColorStop(0.5, '#190822');
            grad.addColorStop(1, '#220b06');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.strokeStyle = '#00f5d4';
            ctx.lineWidth = 8;
            ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
            ctx.strokeStyle = 'rgba(255, 42, 133, 0.65)';
            ctx.lineWidth = 3;
            ctx.strokeRect(46, 46, canvas.width - 92, canvas.height - 92);

            ctx.textAlign = 'center';
            ctx.fillStyle = '#00f5d4';
            ctx.font = '900 42px Cairo, sans-serif';
            ctx.fillText('🪪 NXL DIGITAL ID', canvas.width / 2, 145);

            const lvl = getLevelInfo(userData.points);
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 44px Cairo, sans-serif';
            ctx.fillText(userData.nickname || 'بطل NXL', canvas.width / 2, 310);

            ctx.fillStyle = '#ff7300';
            ctx.font = 'bold 30px Cairo, sans-serif';
            ctx.fillText(`@${userData.username || 'nxl'}`, canvas.width / 2, 365);

            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.fillRect(72, 430, canvas.width - 144, 340);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.lineWidth = 2;
            ctx.strokeRect(72, 430, canvas.width - 144, 340);

            ctx.fillStyle = '#f9a8d4';
            ctx.font = 'bold 26px Cairo, sans-serif';
            ctx.fillText(`الرتبة: ${lvl.title} (LVL ${lvl.level})`, canvas.width / 2, 505);

            ctx.fillStyle = '#fbbf24';
            ctx.font = 'bold 26px Cairo, sans-serif';
            ctx.fillText(`الرصيد: ${lvl.coins} عملة  •  السلسلة: ${userData.streakCount || 1} يوم`, canvas.width / 2, 565);

            ctx.fillStyle = '#e2e8f0';
            ctx.font = '24px Cairo, sans-serif';
            wrapCanvasText(ctx, `«${userData.bio || 'عضو في مجتمع NXL'}»`, canvas.width / 2, 645, canvas.width - 180, 38);

            const profileLink = `${APP_BASE_URL}?confess=${encodeURIComponent(userData.username || '')}`;
            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 20px Cairo, sans-serif';
            ctx.fillText(profileLink, canvas.width / 2, 1110);

            await shareOrSaveCanvasImage(
                canvas,
                `NXL-ID-${userData.username || 'user'}.png`,
                `🪪 بطاقة ${userData.nickname || 'NXL'}`,
                `🪪 تواصل معي على NXL أو ابعتلي صراحة مجهولة:
${profileLink}`
            );
        };

        /* ==================== 49. مكتبة الردود والقفشات الجاهزة ==================== */
        const CHAT_QUOTES_DB = {
            morning: [
                "صباح الفل والروقان عليك ☀️",
                "يومك سعيد ومليان أخبار حلوة ✨",
                "صباح الخير! عامل إيه النهاردة؟ ☕",
                "بداية يوم جميلة ليك ولكل اللي بتحبهم 🌸"
            ],
            funny: [
                "يا عم خلاص اقتنعت 😂",
                "الموضوع طلع أكبر من إمكانياتي 😅",
                "ثانية واحدة أستوعب اللي قولته ده 👀",
                "أنت جاي تهزر ولا بتتكلم جد؟ 🤣"
            ],
            boost: [
                "عاش والله، فخور بيك جداً 🔥",
                "كمّل يا بطل، إنت قدها ونص 💪",
                "الخطوة الجاية بتاعتك هتبقى أقوى 🚀",
                "ربنا يوفقك ويكتبلك الخير دايماً 🤲"
            ],
            love: [
                "وجودك بيفرق في اليوم والله 🤍",
                "متغيبش كتير، المكان ناقصك 💘",
                "أحلى رسالة وصلتني النهاردة ✨",
                "شكراً إنك دايماً سند وأصل ❤️"
            ]
        };

        window.openChatQuotesLibrary = () => {
            window.renderQuotesCategory('morning');
            document.getElementById('chat-quotes-modal')?.classList.remove('hidden');
        };

        window.renderQuotesCategory = (cat) => {
            const box = document.getElementById('chat-quotes-list');
            if (!box) return;
            const list = CHAT_QUOTES_DB[cat] || CHAT_QUOTES_DB.morning;
            box.innerHTML = list.map(txt => `
                <button type="button" data-qtxt="${escapeHTML(txt)}" class="quote-pick-btn w-full text-right bg-black/35 hover:bg-pink-500/20 border border-white/10 rounded-2xl p-2.5 text-white font-bold transition">
                    ${escapeHTML(txt)}
                </button>
            `).join('');
            box.querySelectorAll('.quote-pick-btn').forEach(b => {
                b.addEventListener('click', () => {
                    const inp = document.getElementById('private-msg-input');
                    if (inp) {
                        inp.value = b.dataset.qtxt || '';
                        inp.focus();
                    }
                    document.getElementById('chat-quotes-modal')?.classList.add('hidden');
                });
            });
        };


        /* ==================== 50. تحدي الرقم السري ==================== */
        let secretTargetNum = Math.floor(Math.random() * 100) + 1;
        let guessAttemptsLeft = 6;
        let guessFinished = false;
        let guessLog = [];

        window.resetGuessGame = () => {
            secretTargetNum = Math.floor(Math.random() * 100) + 1;
            guessAttemptsLeft = 6;
            guessFinished = false;
            guessLog = [];
            const lbl = document.getElementById('guess-hint-label');
            if (lbl) lbl.innerText = 'اختر رقماً من 1 إلى 100 — لديك 6 محاولات';
            const hist = document.getElementById('guess-attempts-history');
            if (hist) hist.innerHTML = '';
            const inp = document.getElementById('guess-number-input');
            if (inp) inp.value = '';
        };

        window.submitGuessNumber = async () => {
            if (guessFinished) return showToast('🔄 اضغط "رقم جديد" للعب مرة أخرى');
            const inp = document.getElementById('guess-number-input');
            const num = Math.floor(Number(inp?.value) || 0);
            if (num < 1 || num > 100) return showToast('⚠️ أدخل رقماً بين 1 و 100');
            inp.value = '';
            guessAttemptsLeft--;
            const lbl = document.getElementById('guess-hint-label');
            const hist = document.getElementById('guess-attempts-history');

            if (num === secretTargetNum) {
                guessFinished = true;
                guessLog.push(`🎯 ${num}`);
                if (lbl) lbl.innerText = `🎉 برافو! الرقم السري هو ${secretTargetNum} (+15 عملة)`;
                if (hist) hist.innerHTML = guessLog.map(x => `<span class="lg-pill px-2.5 py-0.5 text-emerald-200 font-bold">${x}</span>`).join('');
                launchCelebrationSparkles();
                await awardStructuredExp(15, '🔢 فوز في تحدي الرقم السري', 'guess_win');
                return;
            }

            const hint = num < secretTargetNum ? '⬆️ أكبر من كده' : '⬇️ أصغر من كده';
            guessLog.push(`${num} (${num < secretTargetNum ? '⬆️' : '⬇️'})`);
            if (hist) hist.innerHTML = guessLog.map(x => `<span class="lg-pill px-2.5 py-0.5 text-gray-200 font-bold">${x}</span>`).join('');

            if (guessAttemptsLeft <= 0) {
                guessFinished = true;
                if (lbl) lbl.innerText = `😅 خلصت المحاولات! الرقم كان ${secretTargetNum}`;
            } else {
                if (lbl) lbl.innerText = `${hint} • متبقي ${guessAttemptsLeft} محاولات`;
            }
        };

        /* ==================== 51. مؤقت التركيز والمذاكرة ==================== */
        let focusTotalSeconds = 15 * 60;
        let focusIntervalId = null;

        function updateFocusDisplay() {
            const el = document.getElementById('focus-timer-display');
            if (!el) return;
            const mins = String(Math.floor(focusTotalSeconds / 60)).padStart(2, '0');
            const secs = String(focusTotalSeconds % 60).padStart(2, '0');
            el.innerText = `${mins}:${secs}`;
        }

        window.setFocusMinutes = (mins) => {
            clearInterval(focusIntervalId);
            focusIntervalId = null;
            focusTotalSeconds = Math.max(1, Number(mins) || 15) * 60;
            updateFocusDisplay();
        };

        window.startFocusTimer = () => {
            if (focusIntervalId) return;
            showToast('⏱️ بدأت جلسة التركيز — بالتوفيق!');
            focusIntervalId = setInterval(async () => {
                focusTotalSeconds--;
                updateFocusDisplay();
                if (focusTotalSeconds <= 0) {
                    clearInterval(focusIntervalId);
                    focusIntervalId = null;
                    playNxlNotifySound();
                    launchCelebrationSparkles();
                    await awardStructuredExp(10, '⏱️ أتممت جلسة التركيز بنجاح!', 'focus_session');
                    window.setFocusMinutes(15);
                }
            }, 1000);
        };

        window.stopFocusTimer = () => {
            clearInterval(focusIntervalId);
            focusIntervalId = null;
            showToast('⏹️ تم إيقاف مؤقت التركيز');
        };


        /* ==================== 52. خلفيات المنشورات الملونة ==================== */
        let selectedPostBgStyle = '';

        window.setPostBgStyle = (styleStr) => {
            selectedPostBgStyle = styleStr || '';
            const ta = document.getElementById('post-input');
            if (ta) {
                ta.style.background = selectedPostBgStyle || 'rgba(0, 0, 0, 0.35)';
                ta.classList.toggle('font-black', Boolean(selectedPostBgStyle));
                ta.classList.toggle('text-center', Boolean(selectedPostBgStyle));
            }
        };

        /* ==================== 53. لعبة لو خيروك التفاعلية ==================== */
        const WYR_BANK = [
            { q: "لو خيروك تعيش يوم كامل من غير...", a: "موبايل ونت 📵", b: "كلام مع أي حد 🤐" },
            { q: "لو خيروك تاخد مكافأة فورية...", a: "مليون جنيه دلوقتي 💰", b: "سفر مجاني مدى الحياة ✈️" },
            { q: "لو خيروك تعرف حاجة واحدة...", a: "مين بيحبك في السر 💘", b: "مستقبلك بعد 5 سنين 🔮" },
            { q: "لو خيروك ترجع بالزمن...", a: "تصلح غلطة قديمة ⏳", b: "تعيش أجمل يوم تاني ✨" },
            { q: "لو خيروك تختار قوة خارقة...", a: "قراءة الأفكار 🧠", b: "الاختفاء في أي وقت 👻" },
            { q: "لو خيروك في السفر...", a: "شتاء وتلج في أوروبا ❄️", b: "بحر وشمس في جزيرة 🏝️" },
            { q: "لو خيروك بين...", a: "شغل بتحبه بمرتب عادي 💼", b: "شغل ممل بمرتب ضخم 💵" }
        ];
        let currentWyrIdx = 0;

        window.nextWyrQuestion = () => {
            currentWyrIdx = (currentWyrIdx + 1) % WYR_BANK.length;
            const item = WYR_BANK[currentWyrIdx];
            const qEl = document.getElementById('wyr-question-label');
            const aEl = document.getElementById('wyr-opt-a-btn');
            const bEl = document.getElementById('wyr-opt-b-btn');
            if (qEl) qEl.innerText = item.q;
            if (aEl) aEl.innerText = item.a;
            if (bEl) bEl.innerText = item.b;
        };

        window.pickWyrOption = async (side) => {
            const item = WYR_BANK[currentWyrIdx];
            triggerHaptic(10);
            showToast(`⚖️ اختيارك: ${side === 'A' ? item.a : item.b}`);
            await awardStructuredExp(1, '', 'wyr_play');
            window.nextWyrQuestion();
        };

        window.shareWyrToFeed = () => {
            const item = WYR_BANK[currentWyrIdx];
            window.switchTab('home');
            window.togglePollCreator(true);
            window.fillQuickPoll(item.q, item.a, item.b);
        };
        window.nextWyrQuestion();


        /* ==================== 54. زخرفة الأسماء وجلسة اسألني (AMA) ==================== */
        window.stylizeNickname = (styleKey) => {
            const inp = document.getElementById('settings-nickname');
            if (!inp) return;
            const raw = inp.value.replace(/[👑✨🔥💎꧁꧂]/g, '').trim();
            if (!raw) return showToast('⚠️ اكتب اسمك أولاً');
            const map = {
                crown: `👑 ${raw} 👑`,
                spark: `✨ ${raw} ✨`,
                fire: `🔥 ${raw} 🔥`,
                diamond: `💎 ${raw} 💎`
            };
            inp.value = (map[styleKey] || raw).slice(0, 24);
            showToast('✨ تم تطبيق الزخرفة — اضغط حفظ الإعدادات');
        };

        window.launchAmaPost = () => {
            window.switchTab('home');
            const inp = document.getElementById('post-input');
            if (inp) {
                window.setPostBgStyle('linear-gradient(135deg,#6366f1,#ec4899)');
                inp.value = `🎙️ جلسة اسألني أي سؤال (AMA) مفتوحة دلوقتي!
اسألني أي حاجة في التعليقات وهجاوب بصراحة 👇`;
                inp.focus();
            }
        };

        /* ==================== 55. تحسينات استجابة الواجهة ولوحة المفاتيح ==================== */
        (function initNxlKeyboardAndViewportHelpers() {
            const authEmail = document.getElementById('auth-email');
            const authPass = document.getElementById('auth-password');
            if (authEmail && authPass) {
                authEmail.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        authPass.focus();
                    }
                });
            }

            const guessInp = document.getElementById('guess-number-input');
            if (guessInp) {
                guessInp.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        window.submitGuessNumber();
                    }
                });
            }

            const vaultPinInp = document.getElementById('vault-pin-input');
            if (vaultPinInp) {
                vaultPinInp.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        window.unlockSecretVault();
                    }
                });
            }

            const vaultNoteInp = document.getElementById('vault-new-note-input');
            if (vaultNoteInp) {
                vaultNoteInp.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        window.saveVaultSecretNote();
                    }
                });
            }
        })();


        /* ==================== 56. متابع العادات اليومية (Daily Habit Tracker) ==================== */
        const DEFAULT_HABITS = [
            { id: 'h1', title: '💧 شرب 2 لتر مياه', doneDate: '' },
            { id: 'h2', title: '📖 قراءة 10 صفحات', doneDate: '' },
            { id: 'h3', title: '🏃 تمرين 20 دقيقة', doneDate: '' },
            { id: 'h4', title: '🕌 أذكار الصباح والمساء', doneDate: '' }
        ];

        function loadDailyHabits() {
            try {
                const raw = localStorage.getItem('nxl_daily_habits');
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed) && parsed.length) return parsed;
                }
            } catch (_) {}
            return DEFAULT_HABITS;
        }

        function saveDailyHabits(list) {
            try { localStorage.setItem('nxl_daily_habits', JSON.stringify(list)); } catch (_) {}
        }

        function renderDailyHabitsList() {
            const box = document.getElementById('habits-list-box');
            if (!box) return;
            const today = getTodayDateKey();
            const list = loadDailyHabits();
            box.innerHTML = list.map((h, idx) => {
                const isDone = h.doneDate === today;
                return `
                    <div class="bg-black/35 border ${isDone ? 'border-emerald-400/50 bg-emerald-500/10' : 'border-white/10'} rounded-2xl p-2.5 flex items-center justify-between gap-2">
                        <button type="button" onclick="window.toggleDailyHabit(${idx})" class="flex items-center gap-2 flex-1 text-right">
                            <span class="w-5 h-5 rounded-full border ${isDone ? 'bg-emerald-500 border-emerald-400 text-white' : 'border-white/30 text-transparent'} flex items-center justify-center text-[10px] font-black">✓</span>
                            <span class="font-bold ${isDone ? 'line-through text-emerald-200' : 'text-white'}">${escapeHTML(h.title)}</span>
                        </button>
                        <button type="button" onclick="window.deleteDailyHabit(${idx})" class="text-rose-300 text-[10px] font-bold px-1.5">✕</button>
                    </div>
                `;
            }).join('');
        }

        window.toggleDailyHabit = async (idx) => {
            const list = loadDailyHabits();
            if (!list[idx]) return;
            const today = getTodayDateKey();
            const wasDone = list[idx].doneDate === today;
            list[idx].doneDate = wasDone ? '' : today;
            saveDailyHabits(list);
            renderDailyHabitsList();
            triggerHaptic(10);
            if (!wasDone) {
                showToast(`✅ عاش! أتممت: ${list[idx].title}`);
            }
        };

        window.addDailyHabit = () => {
            const inp = document.getElementById('habit-new-input');
            const title = (inp?.value || '').trim();
            if (!title) return showToast('⚠️ اكتب اسم العادة أولاً');
            const list = loadDailyHabits();
            list.unshift({ id: `h_${Date.now()}`, title, doneDate: '' });
            saveDailyHabits(list.slice(0, 20));
            inp.value = '';
            renderDailyHabitsList();
            showToast('📅 تم إضافة العادة بنجاح');
        };

        window.deleteDailyHabit = (idx) => {
            const list = loadDailyHabits();
            list.splice(idx, 1);
            saveDailyHabits(list);
            renderDailyHabitsList();
        };

        renderDailyHabitsList();


        /* ==================== 57. رسائل التشجيع اليومية (Daily Affirmations) ==================== */
        const DAILY_AFFIRMATIONS = [
            "خطوة صغيرة كل يوم بتصنع فرق ضخم مع الوقت ✨",
            "أنت أقوى بكتير مما تتخيل — كمّل طريقك 💪",
            "اللي جاي أجمل بكتير، خليك متفائل 🌟",
            "نجاحك الحقيقي هو استمرارك رغم أي صعوبة 🚀",
            "ابتسم النهاردة، طاقتك الحلوة بتوصل للناس 🤍"
        ];

        window.showRandomAffirmation = () => {
            const msg = DAILY_AFFIRMATIONS[Math.floor(Math.random() * DAILY_AFFIRMATIONS.length)];
            showToast(msg);
        };
    

        /* ==================== 58. تحدي ترتيب الكلمة المبعثرة ==================== */
        const SCRAMBLE_WORDS = [
            { word: 'صداقة', hint: 'علاقة قريبة بين اتنين' },
            { word: 'سعادة', hint: 'شعور بالبهجة والفرح' },
            { word: 'مغامرة', hint: 'تجربة جديدة ومثيرة' },
            { word: 'نجاح', hint: 'الهدف بعد التعب والمجهود' },
            { word: 'ابتسامة', hint: 'بتنور الوش ومجانية' },
            { word: 'ذكريات', hint: 'لحظات حلوة من الماضي' },
            { word: 'تفاؤل', hint: 'نظرة إيجابية للمستقبل' },
            { word: 'شجاعة', hint: 'عدم الخوف قدام التحديات' },
            { word: 'احترام', hint: 'أساس أي علاقة محترمة' },
            { word: 'وفاء', hint: 'الإخلاص مهما طال الوقت' },
            { word: 'حماس', hint: 'طاقة عالية للبدء' },
            { word: 'أحلام', hint: 'حاجات نفسك تحققها' }
        ];
        let activeScrambleItem = SCRAMBLE_WORDS[0];

        function shuffleWordChars(w) {
            const chars = w.split('');
            for (let i = chars.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [chars[i], chars[j]] = [chars[j], chars[i]];
            }
            const joined = chars.join(' ');
            return joined === w.split('').join(' ') ? chars.reverse().join(' ') : joined;
        }

        window.nextScrambleWord = () => {
            activeScrambleItem = SCRAMBLE_WORDS[Math.floor(Math.random() * SCRAMBLE_WORDS.length)];
            const box = document.getElementById('scramble-word-box');
            const hintEl = document.getElementById('scramble-hint-text');
            const inp = document.getElementById('scramble-answer-input');
            if (box) box.innerText = shuffleWordChars(activeScrambleItem.word);
            if (hintEl) hintEl.innerText = `💡 تلميح: ${activeScrambleItem.hint}`;
            if (inp) inp.value = '';
        };

        window.checkScrambleAnswer = async () => {
            const inp = document.getElementById('scramble-answer-input');
            const ans = (inp?.value || '').trim();
            if (!ans) return showToast('⚠️ اكتب إجابتك أولاً');
            if (ans === activeScrambleItem.word) {
                launchCelebrationSparkles();
                await awardStructuredExp(10, `🔤 إجابة صحيحة: ${activeScrambleItem.word}`, 'scramble_win');
                window.nextScrambleWord();
            } else {
                showToast('❌ جرب تاني — ركز في التلميح!');
            }
        };

        document.getElementById('scramble-answer-input')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                window.checkScrambleAnswer();
            }
        });

        window.nextScrambleWord();


        /* ==================== 59. الإشارات القابلة للضغط (@username) والعودة للأعلى ==================== */
        window.openUserProfileByUsername = async (rawHandle) => {
            const clean = String(rawHandle || '').trim().toLowerCase().replace(/^@/, '');
            if (!clean) return;
            const cached = allKnownUsersCache.find(u => (u.username || '').toLowerCase() === clean);
            if (cached?.uid) {
                openUserProfileModal(cached.uid);
                return;
            }
            try {
                const snap = await get(child(ref(db), `usernames/${clean}`));
                if (snap.exists() && snap.val()) {
                    openUserProfileModal(snap.val());
                } else {
                    showToast(`⚠️ المستخدم @${clean} غير موجود`);
                }
            } catch (_) {}
        };

        function formatTextWithMentions(rawText) {
            const safe = escapeHTML(rawText || '');
            return safe.replace(/@([a-zA-Z0-9_]{3,20})/g, (full, uname) => {
                return `<button type="button" onclick="event.stopPropagation(); window.openUserProfileByUsername('${uname}')" class="text-cyan-300 font-black underline">${full}</button>`;
            });
        }

        (function initHomeScrollTopFab() {
            const mainEl = document.getElementById('nxl-main-container');
            const topBtn = document.getElementById('home-scroll-top-btn');
            if (!mainEl || !topBtn) return;
            mainEl.addEventListener('scroll', () => {
                const show = window.activeTabId === 'home' && mainEl.scrollTop > 380;
                topBtn.classList.toggle('hidden', !show);
            }, { passive: true });
        })();

