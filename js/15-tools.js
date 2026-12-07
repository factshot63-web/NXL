/* NXL js/15-tools.js — split from the original single-file Nxl.html
   (JS lines 9057-9935). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 28. متجر الإطارات والألقاب + ملخص الأسبوع | 29. وضع الشبح ونظام الحظر | 30. غرف الدردشة الموضوعية في الشات العام | 31. استوديو البطاقات الجاهزة (Postcards Studio) | 32. راديو مزاج NXL (أغاني iTunes حقيقية حسب المزاج + كاش) | 33. خزنة الأسرار والمذكرات المحمية بـ PIN | 34. فلاتر صور المنشورات قبل النشر | 35. اختبار مين عارفني أكثر (Friend Trivia Quiz) | 36. كبسولة الزمن (Time Capsules) | 37. لعبة صراحة أو جرأة | 38. تحديات الإنجاز الكبرى */
        /* ==================== 28. متجر الإطارات والألقاب + ملخص الأسبوع ==================== */
        const COSMETICS_ITEMS = [
            { id: 'nxl-frame-fire', type: 'frame', name: '🔥 إطار اللهب المضيء', price: 40 },
            { id: 'nxl-frame-diamond', type: 'frame', name: '💎 إطار الماس الأزرق', price: 60 },
            { id: 'nxl-frame-royal', type: 'frame', name: '👑 الإطار الملكي الذهبي', price: 80 },
            { id: 'nxl-frame-cyber', type: 'frame', name: '⚡ إطار السايبر النيون', price: 50 },
            { id: 'title_legend', type: 'title', label: '👑 أسطورة NXL', name: 'لقب: 👑 أسطورة NXL', price: 35 },
            { id: 'title_mystery', type: 'title', label: '🕵️ الغامض', name: 'لقب: 🕵️ الغامض', price: 30 },
            { id: 'title_heart', type: 'title', label: '💘 صائد القلوب', name: 'لقب: 💘 صائد القلوب', price: 35 }
        ];

        window.openCosmeticsShopModal = () => {
            renderCosmeticsShopList();
            document.getElementById('cosmetics-shop-modal')?.classList.remove('hidden');
        };

        function renderCosmeticsShopList() {
            const box = document.getElementById('cosmetics-shop-list');
            if (!box || !userData) return;
            const owned = userData.ownedCosmetics || {};
            box.innerHTML = COSMETICS_ITEMS.map(it => {
                const isOwned = Boolean(owned[it.id]);
                const isActive = (it.type === 'frame' && userData.activeFrame === it.id) || (it.type === 'title' && userData.activeTitle === it.label);
                return `
                    <div class="bg-black/35 border border-white/10 rounded-2xl p-2.5 flex items-center justify-between gap-2">
                        <div>
                            <div class="text-xs font-black text-white">${escapeHTML(it.name)}</div>
                            <div class="text-[10px] text-amber-300 font-bold">${isOwned ? 'مملوك ✓' : `${it.price} عملة`}</div>
                        </div>
                        <button type="button" onclick="window.buyOrEquipCosmetic('${escapeHTML(it.id)}')" class="px-3 py-1.5 rounded-full text-[10px] font-black ${isActive ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50' : 'gradient-bg text-white'}">
                            ${isActive ? 'مُفعّل ✓' : (isOwned ? 'تفعيل' : 'شراء')}
                        </button>
                    </div>
                `;
            }).join('');
        }

        window.buyOrEquipCosmetic = async (itemId) => {
            if (!currentUser || !userData) return;
            const item = COSMETICS_ITEMS.find(x => x.id === itemId);
            if (!item) return;
            const owned = userData.ownedCosmetics || {};
            if (!owned[itemId]) {
                const paid = await spendExpPoints(item.price, 'cosmetic_buy', `شراء ${item.name}`);
                if (!paid) return showToast(`⚠️ تحتاج ${item.price} عملة لشراء ${item.name}`);
                await update(ref(db, `users/${currentUser.uid}/ownedCosmetics`), { [itemId]: true });
                userData.ownedCosmetics = { ...owned, [itemId]: true };
            }
            const patch = item.type === 'frame' ? { activeFrame: item.id } : { activeTitle: item.label };
            await update(ref(db, `users/${currentUser.uid}`), patch);
            Object.assign(userData, patch);
            renderCosmeticsShopList();
            initAppUI();
            showToast(`✨ تم تفعيل ${item.name}!`);
        };

        function updateWeeklyWrappedUI() {
            const sumEl = document.getElementById('weekly-wrapped-summary');
            const pctEl = document.getElementById('weekly-percentile-badge');
            if (!sumEl || !userData) return;
            const myPosts = cachedPosts.filter(p => p.userId === currentUser?.uid).length;
            const radarViews = profileRadarList.reduce((acc, v) => acc + (Number(v.count) || 1), 0);
            const chatsCnt = rawPrivateChatsCache.length;
            const coins = Number(userData.points) || 0;
            const rankPct = coins >= 200 ? 'ضمن أنشط 3% 👑' : (coins >= 80 ? 'ضمن أنشط 15% 🔥' : 'صاعد بقوة ⚡');
            if (pctEl) pctEl.innerText = rankPct;
            sumEl.innerText = `نشرك: ${myPosts} منشور • زوار ملفك: ${radarViews} • شاتاتك: ${chatsCnt} • سلسلتك: ${userData.streakCount || 1} يوم`;
        }

        window.shareWeeklyWrappedCard = async () => {
            const sumText = document.getElementById('weekly-wrapped-summary')?.innerText || '';
            const badgeText = document.getElementById('weekly-percentile-badge')?.innerText || '';
            const canvas = document.createElement('canvas');
            canvas.width = 720; canvas.height = 1280;
            const ctx = canvas.getContext('2d');
            const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            grad.addColorStop(0, '#101828'); grad.addColorStop(0.5, '#090910'); grad.addColorStop(1, '#2a081d');
            ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 8; ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
            ctx.textAlign = 'center';
            ctx.fillStyle = '#00f5d4'; ctx.font = '900 44px Cairo, sans-serif';
            ctx.fillText('📊 ملخصي على NXL', canvas.width / 2, 160);
            ctx.fillStyle = '#ffffff'; ctx.font = '900 36px Cairo, sans-serif';
            ctx.fillText(`${userData?.nickname || 'بطل NXL'} (@${userData?.username || 'nxl'})`, canvas.width / 2, 260);
            ctx.fillStyle = '#fbbf24'; ctx.font = '900 40px Cairo, sans-serif';
            ctx.fillText(badgeText, canvas.width / 2, 410);
            ctx.fillStyle = '#f9a8d4'; ctx.font = 'bold 28px Cairo, sans-serif';
            wrapCanvasText(ctx, sumText, canvas.width / 2, 540, canvas.width - 110, 44);
            ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 22px Cairo, sans-serif';
            ctx.fillText(APP_BASE_URL, canvas.width / 2, 1130);
            await shareOrSaveCanvasImage(canvas, `NXL-Weekly-${Date.now()}.png`, '📊 ملخصي على NXL', `📊 شوف ملخص نشاطي على NXL!
${APP_BASE_URL}`);
        };

        /* ==================== 29. وضع الشبح ونظام الحظر ==================== */
        window.activateGhostMode = async () => {
            if (!currentUser || !userData) return;
            if ((Number(userData.ghostModeUntil) || 0) > Date.now()) {
                return showToast('👻 وضع الشبح مفعّل لديك بالفعل!');
            }
            const paid = await spendExpPoints(20, 'ghost_mode', 'تفعيل وضع الشبح 24 ساعة');
            if (!paid) return showToast('⚠️ تحتاج 20 عملة لتفعيل وضع الشبح');
            const untilTs = Date.now() + 24 * 60 * 60 * 1000;
            await update(ref(db, `users/${currentUser.uid}`), { ghostModeUntil: untilTs });
            userData.ghostModeUntil = untilTs;
            updateGhostModeBadge();
            showToast('👻 تم تفعيل وضع الشبح لمدة 24 ساعة!');
        };

        function updateGhostModeBadge() {
            const b = document.getElementById('ghost-mode-status-badge');
            if (!b) return;
            const active = (Number(userData?.ghostModeUntil) || 0) > Date.now();
            b.innerText = active ? 'مفعّل 👻' : 'مغلق';
            b.className = active ? 'text-[9px] px-2 py-0.5 rounded-full bg-purple-500/25 text-purple-200 font-black' : 'text-[9px] px-2 py-0.5 rounded-full bg-gray-800 text-gray-300 font-bold';
        }

        window.toggleBlockUser = async (targetUid, targetNick = '') => {
            if (!currentUser || !targetUid || targetUid === currentUser.uid) return;
            const blockedMap = userData?.blockedUsers || {};
            const isBlocked = Boolean(blockedMap[targetUid]);
            if (isBlocked) {
                await remove(ref(db, `users/${currentUser.uid}/blockedUsers/${targetUid}`)).catch(() => {});
                if (userData?.blockedUsers) delete userData.blockedUsers[targetUid];
                showToast(`✅ تم فك الحظر عن ${targetNick || 'المستخدم'}`);
            } else {
                await update(ref(db, `users/${currentUser.uid}/blockedUsers`), { [targetUid]: targetNick || 'مستخدم' }).catch(() => {});
                if (!userData.blockedUsers) userData.blockedUsers = {};
                userData.blockedUsers[targetUid] = targetNick || 'مستخدم';
                showToast(`🚫 تم حظر ${targetNick || 'المستخدم'}`);
                document.getElementById('user-modal')?.classList.add('hidden');
            }
            renderBlockedUsersList();
            renderPostsFeed(cachedPosts);
        };

        function renderBlockedUsersList() {
            const box = document.getElementById('blocked-users-list');
            const cnt = document.getElementById('blocked-users-count');
            const map = userData?.blockedUsers || {};
            const entries = Object.entries(map);
            if (cnt) cnt.innerText = String(entries.length);
            if (!box) return;
            if (!entries.length) {
                box.innerHTML = '<p class="text-gray-500">لا يوجد مستخدمون محظورون</p>';
                return;
            }
            box.innerHTML = entries.map(([uid, name]) => `
                <div class="flex items-center justify-between bg-black/40 px-2.5 py-1.5 rounded-xl">
                    <span class="text-gray-200 truncate">${escapeHTML(String(name))}</span>
                    <button type="button" onclick="window.toggleBlockUser('${escapeHTML(uid)}', '${escapeHTML(String(name))}')" class="text-emerald-300 font-black">فك الحظر</button>
                </div>
            `).join('');
        }


        /* ==================== 30. غرف الدردشة الموضوعية في الشات العام ==================== */
        let activeGlobalRoomId = 'general';
        let activeGlobalRoomUnsub = null;

        window.switchGlobalRoom = (roomId, btnEl) => {
            activeGlobalRoomId = roomId || 'general';
            document.querySelectorAll('.groom-btn').forEach(b => {
                const active = b.dataset.groom === activeGlobalRoomId;
                b.className = active
                    ? 'groom-btn px-3 py-1 rounded-full text-[10px] font-black gradient-bg text-white shrink-0'
                    : 'groom-btn px-3 py-1 rounded-full text-[10px] font-bold lg-pill text-gray-200 shrink-0';
            });
            subscribeToActiveGlobalRoom();
        };

        function getGlobalRoomDbPath() {
            return activeGlobalRoomId === 'general' ? 'global_chat' : `global_rooms/${activeGlobalRoomId}`;
        }

        function subscribeToActiveGlobalRoom() {
            if (activeGlobalRoomUnsub) {
                try { activeGlobalRoomUnsub(); } catch (_) {}
                activeGlobalRoomUnsub = null;
            }
            const pathStr = getGlobalRoomDbPath();
            activeGlobalRoomUnsub = onValue(query(ref(db, pathStr), limitToLast(35)), (snapshot) => {
                const box = document.getElementById('global-messages-box');
                if (!box) return;
                const cutoff24h = Date.now() - (24 * 60 * 60 * 1000);
                const msgs = [];
                if (snapshot.exists()) {
                    snapshot.forEach(c => {
                        const m = { id: c.key, ...c.val() };
                        if ((m.timestamp || 0) >= cutoff24h) msgs.push(m);
                        else remove(ref(db, `${pathStr}/${c.key}`)).catch(() => {});
                    });
                }
                if (window.activeTabId !== 'global' && msgs.length > 0) {
                    document.getElementById('global-unread-dot')?.classList.remove('hidden');
                }
                box.innerHTML = msgs.map(m => {
                    const isMe = currentUser && m.userId === currentUser.uid;
                    const liveSender = allKnownUsersCache.find(u => u.uid === m.userId);
                    const senderVerified = isUserVerified(liveSender || m);
                    const senderBadge = renderVerifiedBadgeHTML(liveSender || m);
                    const senderAvatar = resolveSafeAvatar(liveSender?.avatarUrl || m.avatarUrl, liveSender?.privateGender || m.privateGender, liveSender?.username || m.username || m.nickname || m.userId, liveSender || m);
                    const replyBox = m.replyTo ? `<div class="bg-black/30 border-r-2 border-[#ff7300] px-2 py-1 rounded-xl mb-1 text-[10px] text-gray-300">↩ ${escapeHTML(m.replyTo.nickname)}: ${escapeHTML(m.replyTo.text)}</div>` : '';
                    return `
                        <div class="flex gap-2 ${isMe ? 'justify-end' : 'justify-start'} nxl-card-enter">
                            ${!isMe ? `<div onclick="event.stopPropagation(); window.handleUserAvatarClick('${escapeHTML(m.userId)}');" class="w-9 h-9 rounded-full shrink-0 cursor-pointer ${getActiveStoryForUser(m.userId) ? 'nxl-story-ring' : (senderVerified ? 'nxl-verified-avatar-ring border border-white/15' : 'border border-white/15')}"><div class="w-full h-full rounded-full overflow-hidden bg-gray-800">${renderAvatarImgHTML(senderAvatar, m.privateGender, m.username || m.nickname || m.userId)}</div></div>` : ''}
                            <div class="max-w-[78%] rounded-2xl px-3 py-2 text-xs ${isMe ? 'gradient-bg text-white rounded-br-none shadow-md' : 'liquid-glass text-gray-100 rounded-bl-none'}">
                                ${!isMe ? `<div data-uid="${escapeHTML(m.userId)}" class="open-user-trigger flex items-center gap-1 text-[10px] font-bold text-[#ff7300] mb-0.5 cursor-pointer flex-wrap"><span>${escapeHTML(m.nickname || 'مستخدم')}</span>${senderBadge}</div>` : ''}
                                ${replyBox}
                                <p class="nxl-scalable-text leading-relaxed break-words">${escapeHTML(m.text || '')}</p>
                                <div class="flex items-center justify-between gap-2 mt-1 text-[9px] opacity-75">
                                    <span>${escapeHTML(formatWaClockTime(m.timestamp) || formatRelativeTime(m.timestamp))}</span>
                                    <button type="button" data-msg-id="${escapeHTML(m.id)}" data-msg-nick="${escapeHTML(m.nickname || '')}" data-msg-text="${escapeHTML((m.text || '').slice(0, 35))}" class="global-reply-trigger underline font-bold">رد</button>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('') || '<div class="text-center text-gray-500 text-xs py-10">ابدأ أول رسالة في هذه الغرفة 💬</div>';
                requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
            });
            registerSessionListener(activeGlobalRoomUnsub);
        }

        /* ==================== 31. استوديو البطاقات الجاهزة (Postcards Studio) ==================== */
        let selectedPostcardThemeKey = 'boost';
        const POSTCARD_THEMES = {
            birthday: { title: '🎂 كل سنة وأنت طيب!', c1: '#2d0a2e', c2: '#ff2a85', accent: '#fbbf24' },
            morning: { title: '☀️ صباح الخير والتفاؤل', c1: '#2b1605', c2: '#ff7300', accent: '#fde68a' },
            sorry: { title: '🕊️ رسالة صلح وتقدير', c1: '#071b2e', c2: '#38bdf8', accent: '#bae6fd' },
            boost: { title: '🔥 رسالة دعم وتشجيع', c1: '#072419', c2: '#10b981', accent: '#6ee7b7' }
        };

        window.selectPostcardTheme = (key) => {
            selectedPostcardThemeKey = POSTCARD_THEMES[key] ? key : 'boost';
            showToast(`تم اختيار قالب: ${POSTCARD_THEMES[selectedPostcardThemeKey].title}`);
        };

        function buildPostcardCanvas(toName, msgText) {
            const theme = POSTCARD_THEMES[selectedPostcardThemeKey] || POSTCARD_THEMES.boost;
            const canvas = document.createElement('canvas');
            canvas.width = 720; canvas.height = 1280;
            const ctx = canvas.getContext('2d');
            const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            grad.addColorStop(0, theme.c1);
            grad.addColorStop(0.55, '#09090f');
            grad.addColorStop(1, theme.c1);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.strokeStyle = theme.c2;
            ctx.lineWidth = 8;
            ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
            ctx.textAlign = 'center';

            ctx.fillStyle = theme.accent;
            ctx.font = '900 44px Cairo, sans-serif';
            ctx.fillText(theme.title, canvas.width / 2, 180);

            if (toName) {
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 30px Cairo, sans-serif';
                ctx.fillText(`إلى: ${toName}`, canvas.width / 2, 290);
            }

            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 32px Cairo, sans-serif';
            wrapCanvasText(ctx, `«${msgText}»`, canvas.width / 2, 460, canvas.width - 120, 48);

            ctx.fillStyle = theme.accent;
            ctx.font = 'bold 24px Cairo, sans-serif';
            ctx.fillText(`من: ${userData?.nickname || 'صديقك'} (@${userData?.username || 'nxl'})`, canvas.width / 2, 920);

            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 22px Cairo, sans-serif';
            ctx.fillText(APP_BASE_URL, canvas.width / 2, 1130);
            return canvas;
        }

        window.generateAndSharePostcard = async () => {
            const toName = (document.getElementById('postcard-to-input')?.value || '').trim();
            const msgText = (document.getElementById('postcard-msg-input')?.value || '').trim();
            if (!msgText) return showToast('⚠️ اكتب رسالة البطاقة أولاً');
            const canvas = buildPostcardCanvas(toName, msgText);
            await shareOrSaveCanvasImage(canvas, `NXL-Postcard-${Date.now()}.png`, '💌 بطاقة من NXL', `💌 بطاقة لك على NXL:
${APP_BASE_URL}`);
        };

        window.postPostcardToFeed = async () => {
            if (!currentUser || !userData) return;
            const toName = (document.getElementById('postcard-to-input')?.value || '').trim();
            const msgText = (document.getElementById('postcard-msg-input')?.value || '').trim();
            if (!msgText) return showToast('⚠️ اكتب رسالة البطاقة أولاً');
            window.showNxlLoader('جاري نشر البطاقة...');
            try {
                const canvas = buildPostcardCanvas(toName, msgText);
                const imgUrl = canvas.toDataURL('image/jpeg', 0.72);
                await push(ref(db, 'posts'), {
                    userId: currentUser.uid,
                    nickname: userData.nickname,
                    username: userData.username || '',
                    privateGender: normalizePrivateGender(userData.privateGender),
                    isVerified: isUserVerified(userData),
                    avatarUrl: resolveSafeAvatar(userData.avatarUrl, userData.privateGender, userData.username, userData),
                    text: `${POSTCARD_THEMES[selectedPostcardThemeKey].title}${toName ? ` إلى ${toName}` : ''}
${msgText}`,
                    imageUrl: imgUrl,
                    timestamp: Date.now(),
                    likes: {},
                    comments: {}
                });
                showToast('📣 تم نشر البطاقة في الرئيسية!');
                window.switchTab('home');
            } finally {
                window.hideNxlLoader();
            }
        };

        /* ==================== 32. راديو مزاج NXL (أغاني iTunes حقيقية حسب المزاج + كاش) ==================== */
        let radioPlaylist = [];
        let radioTrackIdx = 0;
        let isRadioPlaying = false;

        window.openAmbientRadioModal = () => {
            document.getElementById('ambient-radio-modal')?.classList.remove('hidden');
        };

        window.stopAmbientMood = () => {
            isRadioPlaying = false;
            stopGlobalNxlMusicPlayer();
            document.getElementById('radio-now-playing-box')?.classList.add('hidden');
            showToast('⏹️ تم إيقاف راديو NXL');
        };

        function playCurrentRadioTrack() {
            if (!radioPlaylist.length || !globalMusicAudioEl) return;
            const tr = radioPlaylist[radioTrackIdx % radioPlaylist.length];
            stopGlobalNxlMusicPlayer();
            isRadioPlaying = true;
            activePlayingMusicKey = 'nxl_radio';
            document.getElementById('radio-now-cover').src = tr.cover || '';
            document.getElementById('radio-now-title').innerText = tr.title || '';
            document.getElementById('radio-now-artist').innerText = tr.artist || '';
            document.getElementById('radio-now-playing-box')?.classList.remove('hidden');
            document.getElementById('radio-now-playing-box')?.classList.add('flex');
            globalMusicAudioEl.src = tr.previewUrl;
            globalMusicAudioEl.play().catch(() => showToast('اضغط ⏭️ لتشغيل الأغنية'));
        }

        window.nextRadioTrack = () => {
            if (!radioPlaylist.length) return;
            radioTrackIdx = (radioTrackIdx + 1) % radioPlaylist.length;
            playCurrentRadioTrack();
        };

        async function fetchRadioTracksWithFallback(term) {
            const itunesUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=15&country=EG`;
            const deezerUrl = `https://api.deezer.com/search?q=${encodeURIComponent(term)}&limit=15&output=jsonp`;

            // 1. iTunes JSONP
            try {
                const data = await nxlJsonpRequest(itunesUrl, 6000);
                const list = (data.results || []).filter(t => t.previewUrl).map(t => ({
                    id: String(t.trackId),
                    title: t.trackName,
                    artist: t.artistName,
                    cover: (t.artworkUrl100 || t.artworkUrl60 || '').replace('100x100', '300x300'),
                    previewUrl: t.previewUrl
                }));
                if (list.length) return list;
            } catch (_) {}

            // 2. Deezer JSONP Fallback
            try {
                const dData = await nxlJsonpRequest(deezerUrl, 6000);
                const list = (dData.data || []).filter(t => t.preview).map(t => ({
                    id: String(t.id),
                    title: t.title,
                    artist: t.artist?.name || '',
                    cover: t.album?.cover_medium || t.album?.cover || '',
                    previewUrl: t.preview
                }));
                if (list.length) return list;
            } catch (_) {}

            // 3. Direct fetch Fallback (iTunes)
            try {
                const res = await fetch(itunesUrl);
                if (res.ok) {
                    const data = await res.json();
                    const list = (data.results || []).filter(t => t.previewUrl).map(t => ({
                        id: String(t.trackId),
                        title: t.trackName,
                        artist: t.artistName,
                        cover: (t.artworkUrl100 || t.artworkUrl60 || '').replace('100x100', '300x300'),
                        previewUrl: t.previewUrl
                    }));
                    if (list.length) return list;
                }
            } catch (_) {}

            return [];
        }

        window.startAmbientMood = async (mode) => {
            unlockNxlAudio();
            const moodQueries = {
                chill: 'فيروز',
                focus: 'lofi chill',
                dream: 'تامر عاشور'
            };
            const term = moodQueries[mode] || 'عمرو دياب';
            const cacheKey = `nxl_radio_cache_${mode}`;
            let tracks = null;
            try {
                const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
                if (cached && Array.isArray(cached.tracks) && cached.tracks.length && (Date.now() - cached.ts) < 3600000) {
                    tracks = cached.tracks;
                }
            } catch (_) {}

            if (!tracks) {
                showToast('🎧 جاري تحضير قائمة أغاني المزاج...');
                tracks = await fetchRadioTracksWithFallback(term);
                if (tracks.length) {
                    try { localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), tracks })); } catch (_) {}
                }
            }

            if (!tracks || !tracks.length) {
                return showToast('⚠️ تعذر تحميل أغاني الراديو الآن، جرب مرة أخرى');
            }
            radioPlaylist = tracks;
            radioTrackIdx = 0;
            playCurrentRadioTrack();
            showToast(`🎧 شغال دلوقتي: ${tracks[0].title}`);
        };

        /* ==================== 33. خزنة الأسرار والمذكرات المحمية بـ PIN ==================== */
        window.openSecretVaultModal = () => {
            const savedPin = localStorage.getItem(`nxl_vault_pin_${currentUser?.uid || 'guest'}`);
            const hint = document.getElementById('vault-pin-hint');
            if (hint) {
                hint.innerText = savedPin
                    ? 'أدخل رمز PIN المكون من 4 أرقام لفتح الخزنة:'
                    : 'أنشئ رمز PIN جديد من 4 أرقام لحماية مذكراتك:';
            }
            document.getElementById('vault-pin-input').value = '';
            document.getElementById('vault-lock-screen')?.classList.remove('hidden');
            document.getElementById('vault-unlocked-screen')?.classList.add('hidden');
            document.getElementById('secret-vault-modal')?.classList.remove('hidden');
        };

        window.unlockSecretVault = () => {
            const inp = (document.getElementById('vault-pin-input')?.value || '').trim();
            if (!/^\d{4}$/.test(inp)) return showToast('⚠️ أدخل 4 أرقام صحيحة');
            const key = `nxl_vault_pin_${currentUser?.uid || 'guest'}`;
            const savedPin = localStorage.getItem(key);
            if (!savedPin) {
                localStorage.setItem(key, inp);
                showToast('🔐 تم تعيين رمز PIN وفتح الخزنة');
            } else if (savedPin !== inp) {
                return showToast('❌ رمز PIN غير صحيح');
            }
            document.getElementById('vault-lock-screen')?.classList.add('hidden');
            document.getElementById('vault-unlocked-screen')?.classList.remove('hidden');
            renderVaultNotesList();
        };

        function getVaultNotesStorageKey() {
            return `nxl_vault_notes_${currentUser?.uid || 'guest'}`;
        }

        function renderVaultNotesList() {
            const box = document.getElementById('vault-notes-list');
            if (!box) return;
            let notes = [];
            try { notes = JSON.parse(localStorage.getItem(getVaultNotesStorageKey()) || '[]'); } catch (_) {}
            if (!notes.length) {
                box.innerHTML = '<p class="text-center text-gray-500 py-4">خزنتك فارغة — اكتب أول سر أو مذكرة لك!</p>';
                return;
            }
            box.innerHTML = notes.map((n, idx) => `
                <div class="bg-black/40 border border-indigo-400/25 rounded-2xl p-2.5 flex items-start justify-between gap-2">
                    <div>
                        <p class="text-white leading-relaxed">${escapeHTML(n.text)}</p>
                        <span class="text-[9px] text-gray-400">${escapeHTML(formatRelativeTime(n.ts))}</span>
                    </div>
                    <button type="button" onclick="window.deleteVaultSecretNote(${idx})" class="text-rose-300 font-bold text-[10px]">حذف</button>
                </div>
            `).join('');
        }

        window.saveVaultSecretNote = () => {
            const inp = document.getElementById('vault-new-note-input');
            const text = (inp?.value || '').trim();
            if (!text) return;
            let notes = [];
            try { notes = JSON.parse(localStorage.getItem(getVaultNotesStorageKey()) || '[]'); } catch (_) {}
            notes.unshift({ text, ts: Date.now() });
            localStorage.setItem(getVaultNotesStorageKey(), JSON.stringify(notes.slice(0, 50)));
            inp.value = '';
            renderVaultNotesList();
            showToast('🔒 تم حفظ المذكرة في الخزنة');
        };

        window.deleteVaultSecretNote = (idx) => {
            let notes = [];
            try { notes = JSON.parse(localStorage.getItem(getVaultNotesStorageKey()) || '[]'); } catch (_) {}
            notes.splice(idx, 1);
            localStorage.setItem(getVaultNotesStorageKey(), JSON.stringify(notes));
            renderVaultNotesList();
        };


        /* ==================== 34. فلاتر صور المنشورات قبل النشر ==================== */
        let rawOriginalPostImage = '';

        window.applyPostPhotoFilter = (cssFilter) => {
            if (!rawOriginalPostImage && !globalPostImageBase64) return;
            if (!rawOriginalPostImage) rawOriginalPostImage = globalPostImageBase64;
            if (cssFilter === 'none') {
                globalPostImageBase64 = rawOriginalPostImage;
                const prev = document.getElementById('post-img-preview');
                if (prev) prev.src = globalPostImageBase64;
                return showToast('🎨 تم استرجاع الصورة الأصلية');
            }
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                ctx.filter = cssFilter;
                ctx.drawImage(img, 0, 0);
                globalPostImageBase64 = canvas.toDataURL('image/jpeg', 0.72);
                const prev = document.getElementById('post-img-preview');
                if (prev) prev.src = globalPostImageBase64;
                showToast('🎨 تم تطبيق الفلتر بنجاح');
            };
            img.src = rawOriginalPostImage;
        };

        /* ==================== 35. اختبار مين عارفني أكثر (Friend Trivia Quiz) ==================== */
        let activePlayingQuizData = null;

        const fqSelectedCorrect = { 1: 0, 2: 0, 3: 0 };
        const fqPlayAnswers = {};

        window.selectFqCorrectOpt = (qNum, optIdx) => {
            fqSelectedCorrect[qNum] = optIdx;
            document.querySelectorAll(`.fq-correct-btn-${qNum}`).forEach((btn, idx) => {
                btn.classList.toggle('fq-opt-correct-active', idx === optIdx);
            });
        };

        window.selectFqPlayOption = (qIdx, optIdx) => {
            fqPlayAnswers[qIdx] = optIdx;
            document.querySelectorAll(`.fq-play-opt-btn-${qIdx}`).forEach((btn, idx) => {
                btn.classList.toggle('fq-play-choice-selected', idx === optIdx);
            });
        };

        window.saveAndShareFriendQuiz = async () => {
            if (!currentUser || !userData) return;
            const questions = [];
            for (let n = 1; n <= 3; n++) {
                const qText = (document.getElementById(`fq-q${n}`)?.value || '').trim();
                const opts = [0, 1, 2].map(oi => (document.getElementById(`fq-q${n}-opt${oi}`)?.value || '').trim());
                if (!qText || opts.some(o => !o)) {
                    return showToast(`⚠️ أكمل السؤال ${n} واختياراته الـ 3 بالكامل`);
                }
                const correctIndex = Number(fqSelectedCorrect[n] ?? 0);
                questions.push({ q: qText, options: opts, correctIndex });
            }
            window.showNxlLoader('جاري حفظ اختبارك...');
            try {
                await set(ref(db, `friend_quizzes/${currentUser.uid}`), {
                    ownerUid: currentUser.uid,
                    ownerName: userData.nickname || 'صديقك',
                    ownerUsername: userData.username || '',
                    questions,
                    updatedAt: Date.now()
                });
                const qUrl = `${APP_BASE_URL}?quiz=${encodeURIComponent(userData.username)}`;
                navigator.clipboard?.writeText(qUrl).catch(() => {});
                if (navigator.share) {
                    try {
                        await navigator.share({
                            title: `اختبار مين عارف ${userData.nickname}؟`,
                            text: `🧠 اختبر معرفتك بيا في 3 أسئلة على NXL:`,
                            url: qUrl
                        });
                        return;
                    } catch (_) {}
                }
                showToast('🔗 تم حفظ الاختبار ونسخ الرابط لمشاركته مع أصحابك!');
            } finally {
                window.hideNxlLoader();
            }
        };

        function startFriendQuizLeaderboardListener() {
            if (!currentUser) return;
            const unsub = onValue(ref(db, `friend_quiz_scores/${currentUser.uid}`), (snap) => {
                const box = document.getElementById('fq-leaderboard-box');
                if (!box) return;
                const rows = [];
                if (snap.exists()) snap.forEach(c => rows.push(c.val()));
                rows.sort((a, b) => (b.score || 0) - (a.score || 0));
                if (!rows.length) {
                    box.innerHTML = '<p class="text-center text-gray-500 text-[10px] py-2">لسه محدش حل اختبارك — شارك الرابط!</p>';
                    return;
                }
                box.innerHTML = '<div class="text-[10px] font-black text-fuchsia-200 mb-1">🏆 نتائج أصحابك:</div>' + rows.map(r => `
                    <div class="bg-black/35 px-3 py-2 rounded-2xl border border-white/10 flex items-center justify-between">
                        <span class="font-bold text-white">${escapeHTML(r.playerName || 'صديق')}</span>
                        <span class="font-black text-emerald-300">${Number(r.score) || 0} / 3</span>
                    </div>
                `).join('');
            });
            registerSessionListener(unsub);
        }

        async function checkFriendQuizUrlQuery() {
            const qUser = new URLSearchParams(window.location.search).get('quiz')?.trim().toLowerCase().replace(/^@/, '');
            if (!qUser) return;
            try {
                const uidSnap = await get(child(ref(db), `usernames/${qUser}`));
                if (!uidSnap.exists()) return;
                const ownerUid = uidSnap.val();
                const quizSnap = await get(child(ref(db), `friend_quizzes/${ownerUid}`));
                if (!quizSnap.exists()) return;
                activePlayingQuizData = quizSnap.val();
                document.getElementById('fq-play-owner-name').innerText = activePlayingQuizData.ownerName || `@${qUser}`;
                Object.keys(fqPlayAnswers).forEach(k => delete fqPlayAnswers[k]);
                const qBox = document.getElementById('fq-play-questions');
                const resBox = document.getElementById('fq-play-result-box');
                const subBtn = document.getElementById('fq-play-submit-btn');
                qBox?.classList.remove('hidden');
                subBtn?.classList.remove('hidden');
                if (resBox) { resBox.classList.add('hidden'); resBox.innerHTML = ''; }
                if (qBox) {
                    qBox.innerHTML = (activePlayingQuizData.questions || []).map((item, idx) => {
                        if (Array.isArray(item.options) && item.options.length) {
                            return `
                                <div class="bg-black/35 p-3 rounded-2xl border border-white/10 space-y-2">
                                    <p class="font-bold text-white">${idx + 1}. ${escapeHTML(item.q)}</p>
                                    <div class="space-y-1.5">
                                        ${item.options.map((optText, oIdx) => `
                                            <button type="button" onclick="window.selectFqPlayOption(${idx}, ${oIdx})" class="fq-play-opt-btn-${idx} w-full text-right bg-black/45 border border-white/15 rounded-full px-3.5 py-2 text-[11px] font-bold text-gray-200 transition interactive-press">
                                                ${escapeHTML(optText)}
                                            </button>
                                        `).join('')}
                                    </div>
                                </div>
                            `;
                        }
                        return `
                            <div class="bg-black/35 p-2.5 rounded-2xl border border-white/10 space-y-1">
                                <p class="font-bold text-white">${idx + 1}. ${escapeHTML(item.q)}</p>
                                <input type="text" id="fq-play-ans-${idx}" placeholder="اكتب تخمينك..." class="w-full bg-black/45 border border-white/15 rounded-full px-3 py-1.5 text-white text-[11px]">
                            </div>
                        `;
                    }).join('');
                }
                document.getElementById('friend-quiz-play-modal')?.classList.remove('hidden');
            } catch (_) {}
        }

        window.submitFriendQuizAnswers = async () => {
            if (!activePlayingQuizData) return;
            const qs = activePlayingQuizData.questions || [];
            for (let i = 0; i < qs.length; i++) {
                if (Array.isArray(qs[i].options) && qs[i].options.length && fqPlayAnswers[i] === undefined) {
                    return showToast(`⚠️ اختار إجابة للسؤال رقم ${i + 1}`);
                }
            }
            let score = 0;
            const breakdownHtml = qs.map((item, idx) => {
                let isRight = false;
                let correctLabel = '';
                if (Array.isArray(item.options) && item.options.length) {
                    const chosen = fqPlayAnswers[idx];
                    const correctIdx = Number(item.correctIndex ?? 0);
                    isRight = chosen === correctIdx;
                    correctLabel = item.options[correctIdx] || '';
                } else {
                    const val = (document.getElementById(`fq-play-ans-${idx}`)?.value || '').trim().toLowerCase();
                    const expected = String(item.a || '').trim().toLowerCase();
                    isRight = !!(val && expected && (val === expected || expected.includes(val) || val.includes(expected)));
                    correctLabel = item.a || '';
                }
                if (isRight) score++;
                return `
                    <div class="bg-black/40 border ${isRight ? 'border-emerald-500/45' : 'border-rose-500/40'} rounded-2xl p-2.5 text-right space-y-0.5">
                        <div class="flex items-center justify-between text-[11px] font-bold">
                            <span class="text-white">${idx + 1}. ${escapeHTML(item.q)}</span>
                            <span>${isRight ? '✅' : '❌'}</span>
                        </div>
                        <p class="text-[10px] ${isRight ? 'text-emerald-300' : 'text-amber-300'} font-bold">الإجابة الصح: ${escapeHTML(correctLabel)}</p>
                    </div>
                `;
            }).join('');

            const total = qs.length || 3;
            const pct = Math.round((score / total) * 100);
            const rankTitle = pct === 100 ? '🏆 توأم روحي! عارفه 100%'
                : pct >= 66 ? '🔥 صاحب جدع وعارفه كويس'
                : pct >= 33 ? '😅 نص نص، محتاجين قعدة'
                : '👀 غريب عني خالص!';

            if (activePlayingQuizData.ownerUid) {
                await push(ref(db, `friend_quiz_scores/${activePlayingQuizData.ownerUid}`), {
                    playerName: userData?.nickname || 'زائر NXL',
                    score,
                    total,
                    ts: Date.now()
                }).catch(() => {});
            }
            document.getElementById('fq-play-questions')?.classList.add('hidden');
            document.getElementById('fq-play-submit-btn')?.classList.add('hidden');
            const resBox = document.getElementById('fq-play-result-box');
            if (resBox) {
                resBox.innerHTML = `
                    <div class="bg-black/45 border border-fuchsia-400/50 rounded-3xl p-4 space-y-1.5">
                        <div class="text-3xl font-black gradient-text">${score} / ${total}</div>
                        <div class="text-xs font-black text-white">${rankTitle}</div>
                        <div class="text-[10px] text-fuchsia-300 font-bold">نسبة معرفتك بـ ${escapeHTML(activePlayingQuizData.ownerName || 'صاحبك')}: ${pct}%</div>
                    </div>
                    <div class="space-y-1.5">${breakdownHtml}</div>
                    <button type="button" onclick="document.getElementById('friend-quiz-play-modal').classList.add('hidden')" class="w-full py-2.5 gradient-bg rounded-full text-xs font-black text-white">تمام 👌</button>
                `;
                resBox.classList.remove('hidden');
            }
            launchCelebrationSparkles();
        };

        /* ==================== 36. كبسولة الزمن (Time Capsules) ==================== */
        window.createTimeCapsule = async () => {
            if (!currentUser || !userData) return;
            const msg = (document.getElementById('capsule-msg-input')?.value || '').trim();
            const hours = Number(document.getElementById('capsule-duration-select')?.value) || 24;
            if (!msg) return showToast('⚠️ اكتب رسالة الكبسولة أولاً');
            const unlockAt = Date.now() + hours * 60 * 60 * 1000;
            await push(ref(db, `time_capsules/${currentUser.uid}`), {
                text: msg,
                unlockAt,
                createdAt: Date.now()
            });
            document.getElementById('capsule-msg-input').value = '';
            showToast(`⏳ تم إغلاق الكبسولة — ستفتح بعد ${hours} ساعة!`);
        };

        function startTimeCapsulesListener() {
            if (!currentUser) return;
            const unsub = onValue(ref(db, `time_capsules/${currentUser.uid}`), (snap) => {
                const box = document.getElementById('capsule-list-box');
                if (!box) return;
                const items = [];
                if (snap.exists()) snap.forEach(c => items.push({ id: c.key, ...(c.val() || {}) }));
                items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
                if (!items.length) {
                    box.innerHTML = '<p class="text-center text-gray-500 text-[10px] py-3">لا توجد كبسولات زمن حالياً</p>';
                    return;
                }
                const now = Date.now();
                box.innerHTML = items.map(c => {
                    const unlocked = now >= (c.unlockAt || 0);
                    const remHrs = Math.max(1, Math.ceil(((c.unlockAt || 0) - now) / 3600000));
                    return `
                        <div class="bg-black/35 border ${unlocked ? 'border-emerald-400/50' : 'border-sky-500/35'} rounded-2xl p-3 space-y-1">
                            <div class="flex items-center justify-between text-[10px]">
                                <span class="font-black ${unlocked ? 'text-emerald-300' : 'text-sky-300'}">${unlocked ? '🔓 كبسولة مفتوحة!' : `🔒 تفتح بعد ${remHrs} ساعة`}</span>
                                <span class="text-gray-500">${escapeHTML(formatRelativeTime(c.createdAt))}</span>
                            </div>
                            <p class="text-xs text-white leading-relaxed">${unlocked ? escapeHTML(c.text) : '•••••••••••••• (مشفرة حتى موعد الفتح)'}</p>
                        </div>
                    `;
                }).join('');
            });
            registerSessionListener(unsub);
        }


        /* ==================== 37. لعبة صراحة أو جرأة ==================== */
        const TRUTH_PROMPTS = [
            "مين أكتر شخص بتفكر فيه قبل ما تنام؟",
            "إيه أكتر سر عمرك ما قلته لحد قريب منك؟",
            "لو رجع بيك الزمن 3 سنين، إيه القرار اللي هتغيره؟",
            "مين الشخص اللي وجوده في NXL بيغير مودك للأحسن؟",
            "هل عمرك عملت نفسك مش واخد بالك من رسالة معينة؟ ومين كان صاحبها؟",
            "إيه أكتر صفة بتجذبك في اللي قدامك من أول لحظة؟",
            "لو قدرت تقرأ أفكار شخص واحد لمدة دقيقة، هتختار مين؟",
            "إيه أكتر موقف محرج حصلك ومبتحبش تفتكره؟"
        ];
        const DARE_PROMPTS = [
            "ابعت رسالة صراحة مجهولة لحد دلوقتي وقوله رأيك فيه بكل صدق!",
            "غير مودك في الرئيسية لـ '🔥 في قمة الحماس' واكتب منشور تحدي!",
            "افتح شات أول شخص في قايمتك وابعتله '❤️‍🔥 نبضة وفاء' دلوقتي!",
            "اعمل منشور فيه سؤال جريء وخلي الناس تصوّت في استفتاء!",
            "شارك رابط الصراحة بتاعك في استوري واتس أو إنستا لمدة ساعة!",
            "اتحدى صاحبك في لعبة السرعة وشوف مين أسرع!"
        ];
        let lastTodText = '';

        window.drawTruthOrDare = (kind) => {
            const pool = kind === 'dare' ? DARE_PROMPTS : TRUTH_PROMPTS;
            const chosen = pool[Math.floor(Math.random() * pool.length)];
            lastTodText = chosen;
            document.getElementById('tod-type-badge').innerText = kind === 'dare' ? '🔥 تحدي جرأة' : '🎭 سؤال صراحة';
            document.getElementById('tod-prompt-text').innerText = chosen;
            document.getElementById('tod-card-result')?.classList.remove('hidden');
            triggerHaptic(12);
        };

        window.shareTodChallengeToFeed = () => {
            if (!lastTodText) return;
            window.switchTab('home');
            const inp = document.getElementById('post-input');
            if (inp) {
                inp.value = `🎲 تحدي صراحة أو جرأة:
«${lastTodText}»
إجابتي: `;
                inp.focus();
            }
        };

        /* ==================== 38. تحديات الإنجاز الكبرى ==================== */
        const MAJOR_MILESTONES = [
            { id: 'm_posts', title: '✍️ ناشر محترف (5 منشورات)', target: 5, reward: 30, getVal: () => cachedPosts.filter(p => p.userId === currentUser?.uid).length },
            { id: 'm_chats', title: '💬 اجتماعي (5 شاتات خاصة)', target: 5, reward: 25, getVal: () => rawPrivateChatsCache.length },
            { id: 'm_radar', title: '👁️ نجم الرادار (5 زوار لملفك)', target: 5, reward: 20, getVal: () => profileRadarList.length },
            { id: 'm_streak', title: '🔥 التزام أسبوعي (سلسلة 7 أيام)', target: 7, reward: 50, getVal: () => Number(userData?.streakCount) || 1 }
        ];

        function renderMajorMilestones() {
            const box = document.getElementById('weekly-milestones-list');
            if (!box || !userData) return;
            const claimed = userData.claimedMilestones || {};
            box.innerHTML = MAJOR_MILESTONES.map(m => {
                const cur = Math.min(m.target, m.getVal());
                const pct = Math.round((cur / m.target) * 100);
                const done = cur >= m.target;
                const isClaimed = Boolean(claimed[m.id]);
                return `
                    <div class="bg-black/35 border border-white/10 rounded-2xl p-2.5 space-y-1.5">
                        <div class="flex items-center justify-between">
                            <span class="font-bold text-white">${escapeHTML(m.title)}</span>
                            <span class="text-amber-300 font-black">+${m.reward} عملة</span>
                        </div>
                        <div class="w-full h-1.5 bg-gray-800 rounded-full overflow-hidden">
                            <div class="h-full gradient-bg" style="width:${pct}%"></div>
                        </div>
                        <div class="flex items-center justify-between text-[9px]">
                            <span class="text-gray-400">${cur} / ${m.target}</span>
                            ${isClaimed
                                ? '<span class="text-emerald-400 font-black">تم الاستلام ✓</span>'
                                : (done
                                    ? `<button type="button" onclick="window.claimMajorMilestone('${escapeHTML(m.id)}')" class="px-2.5 py-0.5 rounded-full gradient-bg text-white font-black">استلام 🎁</button>`
                                    : '<span class="text-gray-500">قيد التقدم...</span>')}
                        </div>
                    </div>
                `;
            }).join('');
        }

        window.claimMajorMilestone = async (mId) => {
            if (!currentUser || !userData) return;
            const m = MAJOR_MILESTONES.find(x => x.id === mId);
            if (!m || m.getVal() < m.target) return;
            if (userData.claimedMilestones?.[mId]) return;
            await update(ref(db, `users/${currentUser.uid}/claimedMilestones`), { [mId]: true });
            if (!userData.claimedMilestones) userData.claimedMilestones = {};
            userData.claimedMilestones[mId] = true;
            launchCelebrationSparkles();
            await awardStructuredExp(m.reward, `🏆 إنجاز: ${m.title}`, 'milestone_reward');
            renderMajorMilestones();
        };

