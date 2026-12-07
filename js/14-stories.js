/* NXL js/14-stories.js — split from the original single-file Nxl.html
   (JS lines 8435-9056). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 24. الاستوري المصورة 24 ساعة + قائمة المشاهدين | مودال النوت الفقاعي (لاف + رد + قائمة المعجبين) | 25. عجلة الحظ اليومية (Canvas Spin Wheel) | 26. حظك اليوم وكارما NXL | 27. مواجهات وتصويت الثنائيات (Battles) */
        /* ==================== 24. الاستوري المصورة 24 ساعة + قائمة المشاهدين ==================== */
        let pendingStoryBase64 = '';
        let activeStoriesList = [];
        let activeStoryViewingObj = null;
        let storyProgressTimer = null;

        window.openStoryCreatorModal = () => {
            pendingStoryBase64 = '';
            document.getElementById('story-preview-img')?.classList.add('hidden');
            document.getElementById('story-caption-input').value = '';
            document.getElementById('story-creator-modal')?.classList.remove('hidden');
        };

        document.getElementById('story-image-input')?.addEventListener('change', async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            window.showNxlLoader('جاري تجهيز صورة الاستوري...');
            try {
                pendingStoryBase64 = await compressUploadedImageDataUrl(f, 640, 0.65);
                const img = document.getElementById('story-preview-img');
                if (img) { img.src = pendingStoryBase64; img.classList.remove('hidden'); }
            } catch (_) {
                showToast('⚠️ تعذر قراءة الصورة');
            } finally {
                window.hideNxlLoader();
            }
        });

        window.publishPhotoStory = async () => {
            if (!currentUser || !userData) return;
            if (!pendingStoryBase64) return showToast('⚠️ اختر صورة للاستوري أولاً');
            window.showNxlLoader('جاري نشر الاستوري...');
            try {
                await push(ref(db, 'stories'), {
                    userId: currentUser.uid,
                    nickname: userData.nickname || 'مستخدم',
                    username: userData.username || '',
                    avatarUrl: resolveSafeAvatar(userData.avatarUrl, userData.privateGender, userData.username, userData),
                    imageUrl: pendingStoryBase64,
                    caption: (document.getElementById('story-caption-input')?.value || '').trim(),
                    music: selectedStoryMusic,
                    views: {},
                    reactions: {},
                    timestamp: Date.now()
                });
                window.clearSelectedMusic('story');
                document.getElementById('story-creator-modal')?.classList.add('hidden');
                await awardStructuredExp(4, '📸 تم نشر الاستوري لمدة 24 ساعة', 'story_post');
            } finally {
                window.hideNxlLoader();
            }
        };

        function startPhotoStoriesListener() {
            const unsub = onValue(query(ref(db, 'stories'), limitToLast(25)), (snap) => {
                const cutoff24h = Date.now() - (24 * 60 * 60 * 1000);
                const arr = [];
                if (snap.exists()) {
                    snap.forEach(c => {
                        const d = { id: c.key, ...c.val() };
                        if ((d.timestamp || 0) >= cutoff24h) arr.push(d);
                        else remove(ref(db, `stories/${c.key}`)).catch(() => {});
                    });
                }
                arr.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
                activeStoriesList = arr;
                saveFastOfflineCache('nxl_cached_stories', arr.slice(0, 12));
                renderStoriesFromUsers(allKnownUsersCache);
            });
            registerSessionListener(unsub);
        }

        let activeStoryIndex = 0;
        let currentViewerStories = [];

        function getVisibleStoriesList(includeStoryId = null) {
            const contactUids = getMyChatContactUidsSet();
            const scoped = activeStoriesList.filter(s => contactUids.has(s.userId));
            if (includeStoryId && !scoped.some(s => s.id === includeStoryId)) {
                const target = activeStoriesList.find(s => s.id === includeStoryId);
                return target ? [target] : scoped;
            }
            return scoped;
        }

        window.openPhotoStoryViewer = (storyId) => {
            currentViewerStories = getVisibleStoriesList(storyId);
            const idx = currentViewerStories.findIndex(s => s.id === storyId);
            if (idx === -1) return;
            activeStoryIndex = idx;
            const st = currentViewerStories[idx];
            activeStoryViewingObj = st;

            const barsBox = document.getElementById('story-progress-bars');
            if (barsBox) {
                barsBox.innerHTML = currentViewerStories.map((_, i) => `
                    <div class="flex-1 h-1 bg-white/25 rounded-full overflow-hidden">
                        <div id="sv-bar-fill-${i}" class="h-full gradient-bg transition-all duration-100" style="width: ${i < idx ? '100%' : '0%'};"></div>
                    </div>
                `).join('');
            }

            document.getElementById('sv-author-avatar').src = resolveSafeAvatar(st.avatarUrl, 'male', st.username || st.userId);
            document.getElementById('sv-author-name').innerText = st.nickname || 'مستخدم';
            document.getElementById('sv-time').innerText = formatRelativeTime(st.timestamp);
            document.getElementById('sv-main-img').src = st.imageUrl;

            const capEl = document.getElementById('sv-caption-overlay');
            if (capEl) {
                capEl.innerText = st.caption || '';
                capEl.classList.toggle('hidden', !st.caption);
            }

            const isOwner = currentUser && st.userId === currentUser.uid;
            const viewsMap = st.views || {};
            const likesMap = st.likes || {};
            const viewsList = Object.values(viewsMap);
            const likesList = Object.values(likesMap);

            const likeBtn = document.getElementById('sv-like-btn');
            if (likeBtn) {
                const iLiked = Boolean(currentUser && likesMap[currentUser.uid]);
                likeBtn.innerText = iLiked ? '❤️' : '🤍';
            }

            const viewsPill = document.getElementById('sv-views-pill');
            const swipeHint = document.getElementById('sv-swipe-up-hint');
            const reactBar = document.getElementById('sv-reactions-bar');
            if (viewsPill) {
                viewsPill.classList.toggle('hidden', !isOwner);
                viewsPill.innerText = `👁️ ${viewsList.length} • ❤️ ${likesList.length}`;
            }
            swipeHint?.classList.toggle('hidden', !isOwner);
            reactBar?.classList.toggle('hidden', isOwner);

            if (isOwner) {
                const vBox = document.getElementById('sv-viewers-list');
                if (vBox) {
                    const likesHtml = likesList.length
                        ? `<div class="text-[10px] font-black text-rose-300 mb-1">❤️ اللي عملوا لاف (${likesList.length}):</div>` +
                          likesList.map(l => `<div class="flex items-center justify-between bg-rose-500/15 border border-rose-400/30 p-2 rounded-xl mb-1"><span>❤️ ${escapeHTML(l.nickname || 'مستخدم')} (@${escapeHTML(l.username || '')})</span><span class="text-[10px] text-gray-300">${escapeHTML(formatRelativeTime(l.ts))}</span></div>`).join('')
                        : '';
                    const viewsHtml = `<div class="text-[10px] font-black text-pink-200 mt-2 mb-1">👁️ المشاهدات (${viewsList.length}):</div>` + (
                        viewsList.length
                            ? viewsList.map(v => `<div class="flex items-center justify-between bg-black/35 p-2 rounded-xl"><span>${escapeHTML(v.nickname || 'مستخدم')} (@${escapeHTML(v.username || '')})</span><span class="text-[10px] text-gray-400">${escapeHTML(formatRelativeTime(v.ts))}</span></div>`).join('')
                            : '<p class="text-gray-500 text-center py-2">لم يشاهد أحد الاستوري بعد</p>'
                    );
                    vBox.innerHTML = likesHtml + viewsHtml;
                }
            } else if (currentUser && userData && !viewsMap[currentUser.uid]) {
                set(ref(db, `stories/${st.id}/views/${currentUser.uid}`), {
                    uid: currentUser.uid,
                    nickname: userData.nickname || 'مستخدم',
                    username: userData.username || '',
                    ts: Date.now()
                }).catch(() => {});
            }

            setupStoryViewerMusic(st.music);
            document.getElementById('story-viewer-modal')?.classList.remove('hidden');
            clearInterval(storyProgressTimer);
            let pct = 0;
            storyProgressTimer = setInterval(() => {
                pct += 2;
                const fill = document.getElementById(`sv-bar-fill-${activeStoryIndex}`);
                if (fill) fill.style.width = `${pct}%`;
                if (pct >= 100) window.nextPhotoStory();
            }, 120);
        };

        window.nextPhotoStory = () => {
            if (activeStoryIndex + 1 < currentViewerStories.length) {
                window.openPhotoStoryViewer(currentViewerStories[activeStoryIndex + 1].id);
            } else {
                window.closeStoryViewer();
            }
        };

        window.prevPhotoStory = () => {
            if (activeStoryIndex > 0) {
                window.openPhotoStoryViewer(currentViewerStories[activeStoryIndex - 1].id);
            } else if (currentViewerStories[0]) {
                window.openPhotoStoryViewer(currentViewerStories[0].id);
            }
        };

        window.toggleStoryLike = async () => {
            if (!activeStoryViewingObj || !currentUser || !userData) return;
            const stId = activeStoryViewingObj.id;
            const likeRef = ref(db, `stories/${stId}/likes/${currentUser.uid}`);
            const snap = await get(likeRef).catch(() => null);
            const btn = document.getElementById('sv-like-btn');
            if (snap && snap.exists()) {
                await remove(likeRef).catch(() => {});
                if (btn) btn.innerText = '🤍';
            } else {
                triggerHaptic(12);
                await set(likeRef, {
                    uid: currentUser.uid,
                    nickname: userData.nickname || 'مستخدم',
                    username: userData.username || '',
                    ts: Date.now()
                }).catch(() => {});
                if (btn) btn.innerText = '❤️';
                await pushUserActivity(activeStoryViewingObj.userId, 'عمل لاف ❤️ على الاستوري بتاعتك', activeStoryViewingObj.caption || 'استوري 24 ساعة', { forceVisible: true });
                showToast('❤️ تم إرسال اللاف');
            }
        };

        (function initStorySwipeGestures() {
            const modal = document.getElementById('story-viewer-modal');
            if (!modal) return;
            let sy = 0, sx = 0;
            modal.addEventListener('touchstart', (e) => {
                sy = e.touches[0].clientY;
                sx = e.touches[0].clientX;
            }, { passive: true });
            modal.addEventListener('touchend', (e) => {
                const ey = e.changedTouches[0]?.clientY || sy;
                const ex = e.changedTouches[0]?.clientX || sx;
                const dy = ey - sy;
                const dx = ex - sx;
                if (Math.abs(dy) > 65 && Math.abs(dy) > Math.abs(dx)) {
                    if (dy > 0) {
                        window.closeStoryViewer();
                    } else if (currentUser && activeStoryViewingObj?.userId === currentUser.uid) {
                        window.toggleStoryViewersDrawer(true);
                    }
                }
            }, { passive: true });
        })();

        window.closeStoryViewer = () => {
            clearInterval(storyProgressTimer);
            stopGlobalNxlMusicPlayer();
            document.getElementById('sv-music-mute-btn')?.classList.add('hidden');
            document.getElementById('sv-viewers-drawer')?.classList.add('hidden');
            document.getElementById('story-viewer-modal')?.classList.add('hidden');
            activeStoryViewingObj = null;
        };

        /* ==================== مودال النوت الفقاعي (لاف + رد + قائمة المعجبين) ==================== */
        let activeNoteOwnerUid = null;
        let activeNoteOwnerObj = null;

        window.openNoteBubbleModal = async (uid) => {
            if (!uid) return;
            const u = (uid === currentUser?.uid) ? userData : allKnownUsersCache.find(x => x.uid === uid);
            if (!u || !u.note) return;
            activeNoteOwnerUid = uid;
            activeNoteOwnerObj = u;
            const isSelf = currentUser && uid === currentUser.uid;

            document.getElementById('nb-text').innerText = u.note.text || (u.note.music ? `🎵 ${u.note.music.title}` : '');
            document.getElementById('nb-nickname').innerText = u.nickname || 'مستخدم';
            document.getElementById('nb-username').innerText = `@${u.username || ''}`;
            const uAv = resolveSafeAvatar(u.avatarUrl, u.privateGender, u.username || uid, u);
            document.getElementById('nb-avatar').innerHTML = renderAvatarImgHTML(uAv, u.privateGender, u.username || uid);

            const musicRow = document.getElementById('nb-music-row');
            const mBtn = document.getElementById('nb-music-play-btn');
            if (u.note.music && u.note.music.previewUrl && musicRow && mBtn) {
                const mKey = `nb_${uid}`;
                nxlMusicRegistry[mKey] = u.note.music;
                document.getElementById('nb-music-label').innerText = `🎵 ${u.note.music.title} • ${u.note.music.artist}`;
                mBtn.innerHTML = `<span id="music-play-icon-${escapeHTML(mKey)}">🔇</span>`;
                mBtn.onclick = () => window.toggleInlineMusicPlay(mKey);
                musicRow.classList.remove('hidden');
                musicRow.classList.add('flex');
                window.toggleInlineMusicPlay(mKey, true);
            } else {
                musicRow?.classList.add('hidden');
                musicRow?.classList.remove('flex');
            }

            document.getElementById('nb-visitor-actions')?.classList.toggle('hidden', Boolean(isSelf));
            document.getElementById('nb-owner-likes-box')?.classList.toggle('hidden', !isSelf);
            document.getElementById('nb-reply-input').value = '';

            if (isSelf) {
                const likesBox = document.getElementById('nb-likes-list');
                if (likesBox) {
                    likesBox.innerHTML = '<p class="text-gray-400 text-center py-2">جاري التحميل...</p>';
                    try {
                        const snap = await get(ref(db, `note_likes/${uid}`));
                        const noteCreatedAt = Number(u.note?.timestamp) || 0;
                        const arr = [];
                        if (snap.exists()) snap.forEach(c => {
                            const lv = c.val();
                            if (lv && (!noteCreatedAt || (Number(lv.ts) || 0) >= noteCreatedAt)) arr.push(lv);
                        });
                        arr.sort((a, b) => (b.ts || 0) - (a.ts || 0));
                        likesBox.innerHTML = arr.length
                            ? arr.map(l => `<div class="flex items-center justify-between bg-black/35 p-2 rounded-xl"><span>❤️ ${escapeHTML(l.nickname || 'مستخدم')} (@${escapeHTML(l.username || '')})</span><span class="text-[10px] text-gray-400">${escapeHTML(formatRelativeTime(l.ts))}</span></div>`).join('')
                            : '<p class="text-gray-500 text-center py-2">محدش عمل لاف على نوتك لسه</p>';
                    } catch (_) {
                        likesBox.innerHTML = '<p class="text-gray-500 text-center py-2">لا توجد تفاعلات بعد</p>';
                    }
                }
            } else if (currentUser) {
                const likeBtn = document.getElementById('nb-like-btn');
                if (likeBtn) likeBtn.innerText = '🤍';
                get(ref(db, `note_likes/${uid}/${currentUser.uid}`)).then(s => {
                    if (s.exists() && likeBtn) likeBtn.innerText = '❤️';
                }).catch(() => {});
            }

            document.getElementById('note-bubble-modal')?.classList.remove('hidden');
        };

        window.closeNoteBubbleModal = () => {
            stopGlobalNxlMusicPlayer();
            document.getElementById('note-bubble-modal')?.classList.add('hidden');
            activeNoteOwnerUid = null;
            activeNoteOwnerObj = null;
        };

        window.toggleNoteLike = async () => {
            if (!currentUser || !userData || !activeNoteOwnerUid) return;
            const likeRef = ref(db, `note_likes/${activeNoteOwnerUid}/${currentUser.uid}`);
            const btn = document.getElementById('nb-like-btn');
            const snap = await get(likeRef).catch(() => null);
            if (snap && snap.exists()) {
                await remove(likeRef).catch(() => {});
                if (btn) btn.innerText = '🤍';
            } else {
                triggerHaptic(12);
                await set(likeRef, {
                    uid: currentUser.uid,
                    nickname: userData.nickname || 'مستخدم',
                    username: userData.username || '',
                    ts: Date.now()
                }).catch(() => {});
                if (btn) btn.innerText = '❤️';
                await pushUserActivity(activeNoteOwnerUid, 'عمل لاف ❤️ على النوت بتاعتك', activeNoteOwnerObj?.note?.text || 'نوت NXL', { forceVisible: true });
                showToast('❤️ تم إرسال اللاف على النوت');
            }
        };

        window.sendNoteQuickReply = async () => {
            if (!currentUser || !userData || !activeNoteOwnerUid || !activeNoteOwnerObj) return;
            const inp = document.getElementById('nb-reply-input');
            const replyText = (inp?.value || '').trim();
            if (!replyText) return showToast('⚠️ اكتب ردك على النوت أولاً');

            const targetUid = activeNoteOwnerUid;
            const targetNick = activeNoteOwnerObj.nickname || activeNoteOwnerObj.username || 'مستخدم';
            const noteSnippet = (activeNoteOwnerObj.note?.text || 'نوت موسيقية').slice(0, 40);
            const fullMsg = `رداً على نوتك «${noteSnippet}»: ${replyText}`;
            const chatId = buildCanonicalChatId(currentUser.uid, targetUid);
            const nowTs = Date.now();

            await push(ref(db, `private_chats/${chatId}`), {
                senderId: currentUser.uid,
                senderName: userData.nickname || 'مستخدم',
                text: fullMsg,
                delivered: false,
                readBy: { [currentUser.uid]: true },
                timestamp: nowTs
            });
            await update(ref(db, `users/${currentUser.uid}/chats/${targetUid}`), {
                targetUid,
                targetNickname: targetNick,
                targetUsername: activeNoteOwnerObj.username || '',
                lastMessage: fullMsg,
                lastSenderUid: currentUser.uid,
                timestamp: nowTs
            }).catch(() => {});
            await runTransaction(ref(db, `users/${targetUid}/chats/${currentUser.uid}`), (curr) => {
                const prev = curr && typeof curr === 'object' ? curr : {};
                return {
                    ...prev,
                    targetUid: currentUser.uid,
                    targetNickname: userData.nickname,
                    lastMessage: fullMsg,
                    lastSenderUid: currentUser.uid,
                    unreadCount: (Number(prev.unreadCount) || 0) + 1,
                    timestamp: nowTs
                };
            }).catch(() => {});

            window.closeNoteBubbleModal();
            showToast(`💬 تم إرسال ردك على نوت ${targetNick}`);
        };

        window.deleteMyActiveNote = async () => {
            if (!currentUser) return;
            await remove(ref(db, `users/${currentUser.uid}/note`)).catch(() => {});
            await remove(ref(db, `note_likes/${currentUser.uid}`)).catch(() => {});
            window.closeNoteBubbleModal();
            showToast('🗑️ تم حذف النوت');
        };

        window.toggleStoryViewersDrawer = (force = null) => {
            const dr = document.getElementById('sv-viewers-drawer');
            if (!dr) return;
            if (force === false) dr.classList.add('hidden');
            else dr.classList.toggle('hidden');
        };

        window.reactToActiveStory = async (emoji) => {
            if (!activeStoryViewingObj || !currentUser || !userData) return;
            triggerHaptic(12);
            await pushUserActivity(activeStoryViewingObj.userId, `تفاعل ${emoji} على الاستوري بتاعتك`, activeStoryViewingObj.caption || 'استوري 24 ساعة', { forceVisible: true });
            showToast(`تم إرسال تفاعلك ${emoji}`);
        };

        /* ==================== 25. عجلة الحظ اليومية (Canvas Spin Wheel) ==================== */
        const WHEEL_SLICES = [
            { label: '+10 عملات', coins: 10, color: '#ff2a85' },
            { label: '+5 عملات', coins: 5, color: '#3b82f6' },
            { label: '+25 عملة', coins: 25, color: '#ff7300' },
            { label: '+15 عملة', coins: 15, color: '#a855f7' },
            { label: '+50 عملة!', coins: 50, color: '#10b981' },
            { label: '+8 عملات', coins: 8, color: '#06b6d4' },
            { label: '+20 عملة', coins: 20, color: '#f59e0b' },
            { label: '+30 عملة', coins: 30, color: '#ec4899' }
        ];
        let wheelAngle = 0;
        let wheelSpinning = false;

        function drawSpinWheel(angleRad = 0) {
            const canvas = document.getElementById('spin-wheel-canvas');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            const cx = canvas.width / 2, cy = canvas.height / 2, r = cx - 4;
            const sliceArc = (Math.PI * 2) / WHEEL_SLICES.length;
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            WHEEL_SLICES.forEach((sl, i) => {
                const start = angleRad + i * sliceArc;
                const end = start + sliceArc;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.arc(cx, cy, r, start, end);
                ctx.closePath();
                ctx.fillStyle = sl.color;
                ctx.fill();
                ctx.strokeStyle = '#060609';
                ctx.lineWidth = 2;
                ctx.stroke();

                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(start + sliceArc / 2);
                ctx.textAlign = 'right';
                ctx.fillStyle = '#ffffff';
                ctx.font = '900 12px Cairo, sans-serif';
                ctx.fillText(sl.label, r - 12, 4);
                ctx.restore();
            });
        }

        window.openSpinWheelModal = () => {
            drawSpinWheel(wheelAngle);
            document.getElementById('spin-wheel-modal')?.classList.remove('hidden');
        };

        window.spinNxlWheel = async () => {
            if (wheelSpinning || !currentUser || !userData) return;
            const today = getTodayDateKey();
            if (userData.lastSpinWheelDate === today || localStorage.getItem('nxl_spin_date') === today) {
                return showToast('⏳ لفيت العجلة النهاردة — ارجع بكرة للفّة جديدة!');
            }
            wheelSpinning = true;
            const btn = document.getElementById('spin-wheel-go-btn');
            if (btn) btn.disabled = true;

            const targetIndex = Math.floor(Math.random() * WHEEL_SLICES.length);
            const sliceArc = (Math.PI * 2) / WHEEL_SLICES.length;
            const stopAngle = (Math.PI * 1.5) - (targetIndex * sliceArc + sliceArc / 2);
            const totalRotation = (Math.PI * 2 * 6) + stopAngle - (wheelAngle % (Math.PI * 2));
            const startAngle = wheelAngle;
            const duration = 3200;
            const startTime = performance.now();

            function animFrame(now) {
                const elapsed = now - startTime;
                const t = Math.min(1, elapsed / duration);
                const ease = 1 - Math.pow(1 - t, 3);
                wheelAngle = startAngle + totalRotation * ease;
                drawSpinWheel(wheelAngle);
                if (t < 1) {
                    requestAnimationFrame(animFrame);
                } else {
                    wheelSpinning = false;
                    if (btn) btn.disabled = false;
                    const prize = WHEEL_SLICES[targetIndex];
                    localStorage.setItem('nxl_spin_date', today);
                    userData.lastSpinWheelDate = today;
                    update(ref(db, `users/${currentUser.uid}`), { lastSpinWheelDate: today }).catch(() => {});
                    launchCelebrationSparkles();
                    playNxlNotifySound();
                    awardStructuredExp(prize.coins, `🎰 عجلة الحظ: فزت بـ ${prize.label}`, 'spin_wheel');
                }
            }
            requestAnimationFrame(animFrame);
        };

        /* ==================== 26. حظك اليوم وكارما NXL ==================== */
        const FORTUNE_POOL = [
            "طاقتك اليوم عالية جداً! رسالة غير متوقعة هتفرحك قريب.",
            "الفضول حوالين ملفك النهاردة في أعلى مستوياته — حد بيفكر فيك!",
            "يوم مثالي للمصارحة أو كسب صداقة جديدة على NXL.",
            "حظك اليوم ذهبي: أي تحدي هتدخله فرصة فوزك فيه كبيرة!"
        ];

        window.openFortuneAuraModal = () => {
            const seedStr = `${userData?.username || 'nxl'}-${getTodayDateKey()}`;
            let h = 0;
            for (let i = 0; i < seedStr.length; i++) h = ((h << 5) - h + seedStr.charCodeAt(i)) | 0;
            const absH = Math.abs(h);
            const msg = FORTUNE_POOL[absH % FORTUNE_POOL.length];
            const loveP = 72 + (absH % 28);
            const luckP = 70 + ((absH >> 2) % 30);
            const vibeP = 75 + ((absH >> 4) % 25);

            document.getElementById('fortune-main-msg').innerText = msg;
            document.getElementById('fortune-love-pct').innerText = `${loveP}%`;
            document.getElementById('fortune-luck-pct').innerText = `${luckP}%`;
            document.getElementById('fortune-vibe-pct').innerText = `${vibeP}%`;
            document.getElementById('fortune-aura-modal')?.classList.remove('hidden');
        };

        window.shareFortuneStoryCard = async () => {
            const msg = document.getElementById('fortune-main-msg')?.innerText || '';
            const loveP = document.getElementById('fortune-love-pct')?.innerText || '90%';
            const luckP = document.getElementById('fortune-luck-pct')?.innerText || '85%';
            const vibeP = document.getElementById('fortune-vibe-pct')?.innerText || '95%';

            const canvas = document.createElement('canvas');
            canvas.width = 720; canvas.height = 1280;
            const ctx = canvas.getContext('2d');
            const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            grad.addColorStop(0, '#0c1228'); grad.addColorStop(0.5, '#190824'); grad.addColorStop(1, '#260b14');
            ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = '#00f5d4'; ctx.lineWidth = 8; ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
            ctx.textAlign = 'center';
            ctx.fillStyle = '#00f5d4'; ctx.font = '900 44px Cairo, sans-serif';
            ctx.fillText('🔮 طاقتي النهاردة على NXL', canvas.width / 2, 160);
            ctx.fillStyle = '#ffffff'; ctx.font = '900 34px Cairo, sans-serif';
            ctx.fillText(`${userData?.nickname || 'بطل NXL'} (@${userData?.username || 'nxl'})`, canvas.width / 2, 260);
            ctx.fillStyle = '#f9a8d4'; ctx.font = 'bold 28px Cairo, sans-serif';
            wrapCanvasText(ctx, msg, canvas.width / 2, 410, canvas.width - 110, 42);
            ctx.fillStyle = '#fbbf24'; ctx.font = '900 36px Cairo, sans-serif';
            ctx.fillText(`💘 الحب: ${loveP}  •  🍀 الحظ: ${luckP}  •  ⚡ الكاريزما: ${vibeP}`, canvas.width / 2, 720);
            ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 22px Cairo, sans-serif';
            ctx.fillText(APP_BASE_URL, canvas.width / 2, 1130);

            await shareOrSaveCanvasImage(canvas, `NXL-Fortune-${Date.now()}.png`, '🔮 طاقتي اليوم على NXL', `🔮 شوف طاقتي النهاردة على NXL:
${APP_BASE_URL}`);
        };

        /* ==================== 27. مواجهات وتصويت الثنائيات (Battles) ==================== */
        window.createNewBattle = async () => {
            if (!currentUser || !userData) return;
            const title = (document.getElementById('battle-title-input')?.value || '').trim();
            const optA = (document.getElementById('battle-opt-a')?.value || '').trim();
            const optB = (document.getElementById('battle-opt-b')?.value || '').trim();
            if (!title || !optA || !optB) return showToast('⚠️ اكتب عنوان المواجهة والاختيارين');
            await push(ref(db, 'poll_battles'), {
                authorUid: currentUser.uid,
                authorName: userData.nickname || 'مستخدم',
                title, optA, optB,
                votes: {},
                timestamp: Date.now()
            });
            document.getElementById('battle-title-input').value = '';
            document.getElementById('battle-opt-a').value = '';
            document.getElementById('battle-opt-b').value = '';
            showToast('⚔️ تم إطلاق المواجهة!');
        };

        window.voteBattleOption = async (battleId, side) => {
            if (!currentUser || !battleId) return;
            triggerHaptic(10);
            await set(ref(db, `poll_battles/${battleId}/votes/${currentUser.uid}`), side).catch(() => {});
        };

        function startPollBattlesListener() {
            const unsub = onValue(query(ref(db, 'poll_battles'), limitToLast(15)), (snap) => {
                const box = document.getElementById('battles-feed-list');
                if (!box) return;
                const arr = [];
                if (snap.exists()) snap.forEach(c => arr.push({ id: c.key, ...(c.val() || {}) }));
                arr.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
                if (!arr.length) {
                    box.innerHTML = '<p class="text-center text-xs text-gray-500 py-4">لا توجد مواجهات حالياً — ابدأ أول مواجهة!</p>';
                    return;
                }
                box.innerHTML = arr.map(b => {
                    const votes = b.votes || {};
                    const allVals = Object.values(votes);
                    const total = allVals.length;
                    const cntA = allVals.filter(v => v === 'A').length;
                    const cntB = allVals.filter(v => v === 'B').length;
                    const pctA = total ? Math.round((cntA / total) * 100) : 50;
                    const pctB = total ? 100 - pctA : 50;
                    const myVote = currentUser ? votes[currentUser.uid] : null;
                    return `
                        <div class="bg-black/35 border border-orange-500/30 rounded-2xl p-3 space-y-2">
                            <div class="flex items-center justify-between text-[10px]">
                                <span class="font-black text-white">⚔️ ${escapeHTML(b.title)}</span>
                                <span class="text-gray-400">${total} صوت</span>
                            </div>
                            <div class="grid grid-cols-2 gap-2 text-[11px]">
                                <button type="button" onclick="window.voteBattleOption('${escapeHTML(b.id)}', 'A')" class="p-2 rounded-2xl border ${myVote === 'A' ? 'border-pink-400 bg-pink-500/25 text-white' : 'border-white/15 bg-black/40 text-gray-200'} font-bold text-center">
                                    <div>${escapeHTML(b.optA)}</div>
                                    <div class="text-[10px] text-pink-300 font-black mt-0.5">${pctA}% (${cntA})</div>
                                </button>
                                <button type="button" onclick="window.voteBattleOption('${escapeHTML(b.id)}', 'B')" class="p-2 rounded-2xl border ${myVote === 'B' ? 'border-cyan-400 bg-cyan-500/25 text-white' : 'border-white/15 bg-black/40 text-gray-200'} font-bold text-center">
                                    <div>${escapeHTML(b.optB)}</div>
                                    <div class="text-[10px] text-cyan-300 font-black mt-0.5">${pctB}% (${cntB})</div>
                                </button>
                            </div>
                        </div>
                    `;
                }).join('');
            });
            registerSessionListener(unsub);
        }

