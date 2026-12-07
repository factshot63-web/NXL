/* NXL js/11-social.js — split from the original single-file Nxl.html
   (JS lines 6314-7004). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 18. النوت والستوري ولوحة الشرف وشريط المتصلين (وضع توفير البيانات) | 19. الشاتات الخاصة والصراحة والنبض | أدوات نظام واتساب الكامل (الوقت، علامات الصح، التاريخ، التفاعلات) */
        /* ==================== 18. النوت والستوري ولوحة الشرف وشريط المتصلين (وضع توفير البيانات) ==================== */
        document.getElementById('save-note-btn').addEventListener('click', saveMyNote);
        document.getElementById('my-note-input')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); saveMyNote(); }
        });

        async function saveMyNote() {
            if (!currentUser || !userData) return;
            const inp = document.getElementById('my-note-input');
            const btn = document.getElementById('save-note-btn');
            const text = inp.value.trim();
            if (!text && !selectedNoteMusic) return showToast('⚠️ اكتب نوت أو اختر أغنية أولاً');
            if (btn) { btn.disabled = true; btn.innerText = '⏳'; }
            try {
                await publishNoteText(text);
                inp.value = "";
                showToast('📌 تم نشر النوت لمدة 7 ساعات');
            } catch (err) {
                showToast(`⚠️ ${firebaseErrorMessage(err)}`);
            } finally {
                if (btn) { btn.disabled = false; btn.innerText = 'نشر'; }
            }
        }

        async function publishNoteText(text) {
            if (!currentUser || !userData) return;
            const cleanText = String(text || '').trim().slice(0, 120);
            if (!cleanText && !selectedNoteMusic) return;
            const notePayload = { text: cleanText || (selectedNoteMusic ? `🎵 ${selectedNoteMusic.title}` : ''), timestamp: Date.now() };
            if (selectedNoteMusic) notePayload.music = selectedNoteMusic;

            // تحديث فوري محلياً عشان النوت يظهر فوراً في الشريط بدون أي انتظار
            userData.note = notePayload;
            saveFastOfflineCache('nxl_cached_user', userData);
            window.clearSelectedMusic('note');
            renderStoriesFromUsers(allKnownUsersCache);

            // مسح لافات النوت القديمة عشان ما تظهرش على النوت الجديد
            await Promise.allSettled([
                remove(ref(db, `note_likes/${currentUser.uid}`)),
                update(ref(db, `users/${currentUser.uid}`), { note: notePayload })
            ]);
            awardStructuredExp(2, "", 'note_publish').catch(() => {});
        }

        function renderOnlinePresenceStrips(usersArr) {
            const onlineUsers = usersArr.filter(u => u.uid !== currentUser?.uid && u.showOnline !== false && u.isOnline === true).slice(0, 15);
            const html = onlineUsers.length
                ? `<span class="text-[9px] font-black text-emerald-300 shrink-0">🟢 متصلون (${onlineUsers.length}):</span>` +
                  onlineUsers.map(u => {
                      const av = resolveSafeAvatar(u.avatarUrl, u.privateGender, u.username || u.nickname || u.uid, u);
                      return `
                          <button type="button" onclick="openUserProfileModal('${escapeHTML(u.uid)}')" class="lg-pill flex items-center gap-1 pl-2 pr-1 py-0.5 shrink-0">
                              <span class="w-5 h-5 rounded-full overflow-hidden bg-gray-800 relative">${renderAvatarImgHTML(av, u.privateGender, u.username || u.uid)}</span>
                              <span class="text-[10px] font-bold text-white max-w-[64px] truncate">${escapeHTML(u.nickname)}</span>
                          </button>
                      `;
                  }).join('')
                : '';

            ['global-online-strip', 'chats-online-strip'].forEach(stripId => {
                const el = document.getElementById(stripId);
                if (!el) return;
                el.classList.toggle('hidden', !onlineUsers.length);
                if (onlineUsers.length) el.innerHTML = html;
            });
        }

        function getMyChatContactUidsSet() {
            const set = new Set();
            if (currentUser?.uid) set.add(currentUser.uid);
            (rawPrivateChatsCache || []).forEach(c => {
                if (c?.targetUid) set.add(c.targetUid);
            });
            return set;
        }

        function getActiveStoryForUser(uid) {
            if (!uid) return null;
            return (activeStoriesList || []).find(s => s.userId === uid) || null;
        }

        window.handleUserAvatarClick = (uid) => {
            if (!uid) return;
            const st = getActiveStoryForUser(uid);
            if (st) {
                window.openPhotoStoryViewer(st.id);
            } else {
                openUserProfileModal(uid);
            }
        };

        function renderStoriesFromUsers(usersArr) {
            const container = document.getElementById('stories-container');
            const notesTray = document.getElementById('chats-notes-tray');
            const cutoff7h = Date.now() - (7 * 60 * 60 * 1000);
            const contactUids = getMyChatContactUidsSet();

            const visibleStories = (activeStoriesList || []).filter(st => contactUids.has(st.userId));
            const notesUsers = (usersArr || [])
                .filter(u => contactUids.has(u.uid) && u.note && (u.note.text || u.note.music) && (u.note.timestamp || 0) >= cutoff7h)
                .sort((a, b) => (b.note?.timestamp || 0) - (a.note?.timestamp || 0));

            if (container) {
                const photoStoriesHtml = visibleStories.map(st => {
                    const seen = Boolean(currentUser && st.views && st.views[currentUser.uid]);
                    const av = resolveSafeAvatar(st.avatarUrl, 'male', st.username || st.userId);
                    return `
                        <div onclick="window.openPhotoStoryViewer('${escapeHTML(st.id)}')" class="flex flex-col items-center shrink-0 cursor-pointer w-16 interactive-press">
                            <div class="text-[9px] font-black text-pink-200 bg-pink-500/20 border border-pink-400/40 px-2 py-0.5 rounded-full mb-1">📸 استوري</div>
                            <div class="w-12 h-12 rounded-full ${seen ? 'story-ring-seen' : 'story-ring-unseen'}">
                                <div class="w-full h-full rounded-full overflow-hidden bg-gray-900">${renderAvatarImgHTML(av, 'male', st.username || st.userId)}</div>
                            </div>
                            <span class="text-[10px] text-white mt-1 truncate w-full text-center font-bold">${escapeHTML(st.nickname || '')}</span>
                        </div>
                    `;
                }).join('');
                if (!visibleStories.length) {
                    container.classList.add('hidden');
                } else {
                    container.classList.remove('hidden');
                    container.innerHTML = photoStoriesHtml;
                }
            }

            if (notesTray) {
                const myNoteActive = userData?.note && (userData.note.text || userData.note.music) && (userData.note.timestamp || 0) >= cutoff7h;
                const myAv = resolveSafeAvatar(userData?.avatarUrl, userData?.privateGender, userData?.username || currentUser?.uid, userData);
                const myBubbleText = myNoteActive
                    ? `${userData.note.music ? '🎵 ' : ''}${escapeHTML(userData.note.text || userData.note.music?.title || '')}`
                    : 'نوتك +';

                const myNoteCard = `
                    <div onclick="${myNoteActive ? `window.openNoteBubbleModal('${escapeHTML(currentUser?.uid || '')}')` : `document.getElementById('my-note-input')?.focus()`}" class="flex flex-col items-center shrink-0 cursor-pointer w-[74px] interactive-press relative">
                        <div class="relative bg-[#1b1b2b] border ${myNoteActive ? 'border-pink-400/60 text-white' : 'border-white/20 text-gray-300'} text-[9.5px] font-bold px-2.5 py-1.5 rounded-2xl mb-1.5 max-w-[78px] text-center shadow-lg note-bubble">
                            <div class="truncate">${myBubbleText}</div>
                            ${myNoteActive && userData.note.music ? `<div class="text-[8px] text-pink-300 truncate">${escapeHTML(userData.note.music.artist || '')}</div>` : ''}
                            <span class="absolute -bottom-1 right-3 w-2 h-2 rounded-full bg-[#1b1b2b] border-b border-r border-white/20"></span>
                        </div>
                        <div class="relative w-14 h-14 rounded-full p-0.5 ${myNoteActive ? 'gradient-bg' : 'bg-white/15'}">
                            <div class="w-full h-full rounded-full overflow-hidden bg-gray-900">${renderAvatarImgHTML(myAv, userData?.privateGender, userData?.username || currentUser?.uid)}</div>
                            <span class="absolute -bottom-0.5 -left-0.5 w-5 h-5 rounded-full gradient-bg text-white text-[11px] font-black flex items-center justify-center border-2 border-[#060609]">+</span>
                        </div>
                        <span class="text-[10px] text-gray-300 mt-1 truncate w-full text-center font-bold">ملاحظتك</span>
                    </div>
                `;

                const othersHtml = notesUsers
                    .filter(u => u.uid !== currentUser?.uid)
                    .map(u => {
                        const uVerified = isUserVerified(u);
                        const uAv = resolveSafeAvatar(u.avatarUrl, u.privateGender, u.username || u.nickname || u.uid, u);
                        const hasSong = Boolean(u.note.music && u.note.music.previewUrl);
                        return `
                            <div onclick="window.openNoteBubbleModal('${escapeHTML(u.uid)}')" class="flex flex-col items-center shrink-0 cursor-pointer w-[74px] interactive-press relative">
                                <div class="relative bg-[#1a1a28] border ${hasSong ? 'border-pink-500/55' : 'border-white/20'} text-white text-[9.5px] font-bold px-2.5 py-1.5 rounded-2xl mb-1.5 max-w-[78px] text-center shadow-lg note-bubble">
                                    <div class="truncate">${hasSong ? '🎵 ' : ''}${escapeHTML(u.note.text || u.note.music?.title || '')}</div>
                                    ${hasSong ? `<div class="text-[8px] text-pink-300 truncate">${escapeHTML(u.note.music.artist || '')}</div>` : ''}
                                    <span class="absolute -bottom-1 right-3 w-2 h-2 rounded-full bg-[#1a1a28] border-b border-r border-white/20"></span>
                                </div>
                                <div class="w-14 h-14 rounded-full p-0.5 ${hasSong ? 'gradient-bg' : 'bg-white/25'} ${uVerified ? 'nxl-verified-avatar-ring' : ''}">
                                    <div class="w-full h-full rounded-full overflow-hidden bg-gray-900">${renderAvatarImgHTML(uAv, u.privateGender, u.username || u.nickname || u.uid)}</div>
                                </div>
                                <span class="text-[10px] text-white mt-1 truncate w-full text-center font-bold">${escapeHTML(u.nickname || '')}</span>
                            </div>
                        `;
                    }).join('');

                notesTray.innerHTML = myNoteCard + othersHtml;
            }
        }

        function renderLeaderboardFromUsers(usersArr) {
            const listEl = document.getElementById('leaderboard-list');
            if (!listEl) return;
            const top10 = [...usersArr]
                .filter(u => u.username)
                .sort((a, b) => (Number(b.points) || 0) - (Number(a.points) || 0))
                .slice(0, 10);
            const medals = ['🥇', '🥈', '🥉'];
            listEl.innerHTML = top10.map((u, idx) => {
                const rankBadge = medals[idx] || `<span class="text-gray-400 font-bold">#${idx + 1}</span>`;
                const uVerified = isUserVerified(u);
                const uAv = resolveSafeAvatar(u.avatarUrl, u.privateGender, u.username || u.nickname || u.uid, u);
                return `
                    <div onclick="openUserProfileModal('${escapeHTML(u.uid)}')" class="bg-black/35 p-2 rounded-2xl border border-white/10 flex items-center justify-between cursor-pointer hover:border-pink-500/40 transition">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="w-5 text-center">${rankBadge}</span>
                            <div class="w-7 h-7 rounded-full overflow-hidden bg-gray-800 shrink-0 ${uVerified ? 'nxl-verified-avatar-ring' : ''}">${renderAvatarImgHTML(uAv, u.privateGender, u.username || u.nickname || u.uid)}</div>
                            <div class="truncate"><span class="font-bold text-white flex items-center gap-1"><span>${escapeHTML(u.nickname)}</span>${renderVerifiedBadgeHTML(u)}</span> <span class="text-[9px] text-gray-500">@${escapeHTML(u.username)}</span></div>
                        </div>
                        <span class="font-extrabold text-[#ff7300] shrink-0">${Number(u.points) || 0} عملة</span>
                    </div>
                `;
            }).join('') || `<div class="text-center text-gray-500 py-3">لا يوجد أبطال بعد</div>`;
        }

        /* توفير باقة الإنترنت: جلب قائمة المستخدمين بـ get وتحديثها كل 90 ثانية فقط لما التطبيق مفتوح بدل onValue المستمر */
        async function fetchUnifiedUsersSnapshot() {
            if (!navigator.onLine) return;
            try {
                const snapshot = await get(query(ref(db, 'users'), limitToLast(100)));
                const arr = [];
                if (snapshot.exists()) {
                    snapshot.forEach(c => {
                        const val = c.val();
                        if (val) arr.push({ uid: c.key, ...val });
                    });
                }
                allKnownUsersCache = arr.filter(u => u.username);
                saveFastOfflineCache('nxl_cached_users', allKnownUsersCache.slice(0, 40));
                renderStoriesFromUsers(arr);
                renderOnlinePresenceStrips(allKnownUsersCache);
                renderLeaderboardFromUsers(allKnownUsersCache);
                window.refreshSuggestedFriends();
                evaluateCoupleHeartsTheme();
                if (rawPrivateChatsCache.length > 0) renderFilteredPrivateChats();
            } catch (_) {}
        }

        function startUnifiedUsersListener() {
            fetchUnifiedUsersSnapshot();
            if (usersRefreshIntervalId) clearInterval(usersRefreshIntervalId);
            usersRefreshIntervalId = setInterval(() => {
                if (!document.hidden && navigator.onLine) fetchUnifiedUsersSnapshot();
            }, 90000);
        }

        /* ==================== 19. الشاتات الخاصة والصراحة والنبض ==================== */
        const searchInp = document.getElementById('search-username-input');
        const searchDrop = document.getElementById('search-dropdown');
        searchInp.addEventListener('input', () => {
            const q = searchInp.value.trim().toLowerCase().replace(/^@/, '');
            if (!q) { searchDrop.classList.add('hidden'); return; }
            const matches = allKnownUsersCache
                .filter(u => u.uid !== currentUser?.uid && ((u.username || '').toLowerCase().includes(q) || (u.nickname || '').toLowerCase().includes(q)))
                .slice(0, 8);
            if (!matches.length) {
                searchDrop.innerHTML = `<div class="p-3 text-xs text-gray-400 text-center">لا توجد نتائج مطابقة</div>`;
                searchDrop.classList.remove('hidden');
                return;
            }
            searchDrop.innerHTML = matches.map(u => {
                const uVerified = isUserVerified(u);
                const hasStory = Boolean(getActiveStoryForUser(u.uid));
                const uAv = resolveSafeAvatar(u.avatarUrl, u.privateGender, u.username || u.nickname || u.uid, u);
                return `
                    <div onclick="openUserProfileModal('${escapeHTML(u.uid)}'); document.getElementById('search-dropdown').classList.add('hidden');" class="p-2.5 hover:bg-white/5 flex items-center justify-between cursor-pointer border-b border-white/10 last:border-b-0">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <div onclick="event.stopPropagation(); document.getElementById('search-dropdown').classList.add('hidden'); window.handleUserAvatarClick('${escapeHTML(u.uid)}');" class="w-10 h-10 rounded-full shrink-0 ${hasStory ? 'nxl-story-ring' : (uVerified ? 'nxl-verified-avatar-ring' : '')}"><div class="w-full h-full rounded-full overflow-hidden bg-gray-800">${renderAvatarImgHTML(uAv, u.privateGender, u.username || u.nickname || u.uid)}</div></div>
                            <div class="truncate">
                                <div class="text-xs font-bold text-white truncate flex items-center gap-1">${escapeHTML(u.nickname)} ${renderVerifiedBadgeHTML(u)}</div>
                                <div class="text-[10px] text-[#ff7300]">@${escapeHTML(u.username)}</div>
                            </div>
                        </div>
                        <span class="lg-pill text-[10px] text-pink-200 px-2.5 py-0.5 font-bold">فتح</span>
                    </div>
                `;
            }).join('');
            searchDrop.classList.remove('hidden');
        });

        window.setChatListMode = (mode) => {
            chatListMode = mode || 'all';
            ['all', 'pinned', 'archived'].forEach(k => {
                const btn = document.getElementById(`cfilter-${k}`);
                if (!btn) return;
                btn.className = k === chatListMode
                    ? 'py-1.5 rounded-full gradient-bg text-white'
                    : 'py-1.5 rounded-full lg-pill text-gray-200';
            });
            renderFilteredPrivateChats();
        };

        document.getElementById('chat-list-filter-input')?.addEventListener('input', (e) => {
            chatListSearchQuery = (e.target.value || '').trim().toLowerCase();
            renderFilteredPrivateChats();
        });

        document.getElementById('private-chats-list')?.addEventListener('click', async (e) => {
            const pinBtn = e.target.closest('.chat-pin-btn');
            if (pinBtn) {
                e.stopPropagation();
                if (!currentUser) return;
                const uid = pinBtn.dataset.uid;
                const pinned = pinBtn.dataset.pinned === '1';
                await update(ref(db, `users/${currentUser.uid}/chats/${uid}`), { pinned: !pinned }).catch(() => {});
                showToast(!pinned ? '📌 تم تثبيت المحادثة في الأعلى' : 'تم إلغاء تثبيت المحادثة');
                return;
            }
            const archBtn = e.target.closest('.chat-archive-btn');
            if (archBtn) {
                e.stopPropagation();
                if (!currentUser) return;
                const uid = archBtn.dataset.uid;
                const archived = archBtn.dataset.archived === '1';
                await update(ref(db, `users/${currentUser.uid}/chats/${uid}`), { archived: !archived, pinned: false }).catch(() => {});
                showToast(!archived ? '🗄️ تم نقل المحادثة إلى الأرشيف' : '📤 تمت استعادة المحادثة إلى الكل');
                return;
            }
            const delBtn = e.target.closest('.chat-delete-btn');
            if (delBtn) {
                e.stopPropagation();
                if (!currentUser) return;
                const uid = delBtn.dataset.uid;
                const chatId = buildCanonicalChatId(currentUser.uid, uid);
                await Promise.allSettled([
                    remove(ref(db, `users/${currentUser.uid}/chats/${uid}`)),
                    remove(ref(db, `private_chats/${chatId}`))
                ]);
                if (openChatTargetUid === uid) document.getElementById('close-private-chat')?.click();
                showToast('🗑️ تم حذف المحادثة بنجاح');
                return;
            }
            const row = e.target.closest('.chat-thread-row');
            if (row?.dataset.uid) {
                openPrivateChat(row.dataset.uid, row.dataset.nick || 'مستخدم');
            }
        });


        /* ==================== أدوات نظام واتساب الكامل (الوقت، علامات الصح، التاريخ، التفاعلات) ==================== */
        function formatWaClockTime(ts) {
            const num = Number(ts);
            if (!Number.isFinite(num) || num <= 0) return '';
            return new Date(num).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
        }

        function formatWaDateDivider(ts) {
            const num = Number(ts);
            if (!Number.isFinite(num) || num <= 0) return '';
            const d = new Date(num);
            const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
            if (key === getTodayDateKey()) return 'اليوم';
            if (key === getYesterdayDateKey()) return 'أمس';
            return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
        }

        function renderWaTicksHTML(isRead, isDelivered, isPulse = false) {
            if (isPulse) return '<span class="text-[10px] font-black">❤️‍🔥</span>';
            if (isRead) return '<span class="text-[11px] font-black text-[#38bdf8] tracking-tighter" title="تمت القراءة">✓✓</span>';
            if (isDelivered) return '<span class="text-[11px] font-bold text-white/70 tracking-tighter" title="تم التسليم">✓✓</span>';
            return '<span class="text-[11px] font-bold text-white/55" title="تم الإرسال">✓</span>';
        }

        window.reactToPrivateMsg = async (msgId, emoji) => {
            if (!openChatId || !msgId || !currentUser || !emoji) return;
            triggerHaptic(10);
            const rRef = ref(db, `private_chats/${openChatId}/${msgId}/reactions/${currentUser.uid}`);
            const snap = await get(rRef).catch(() => null);
            if (snap && snap.exists() && snap.val() === emoji) {
                await remove(rRef).catch(() => {});
            } else {
                await set(rRef, emoji).catch(() => {});
            }
        };

        function renderFilteredPrivateChats() {
            const listEl = document.getElementById('private-chats-list');
            if (!listEl) return;

            const activeChats = rawPrivateChatsCache.filter(c => {
                const isArchived = Boolean(c.archived);
                if (chatListMode === 'archived' && !isArchived) return false;
                if (chatListMode !== 'archived' && isArchived) return false;
                if (chatListMode === 'pinned' && !c.pinned) return false;

                if (chatListSearchQuery) {
                    const liveU = allKnownUsersCache.find(u => u.uid === c.targetUid);
                    const name = (liveU?.nickname || c.targetNickname || '').toLowerCase();
                    const uname = (liveU?.username || c.targetUsername || '').toLowerCase();
                    const lastMsg = (c.lastMessage || '').toLowerCase();
                    return name.includes(chatListSearchQuery) || uname.includes(chatListSearchQuery) || lastMsg.includes(chatListSearchQuery);
                }
                return true;
            });

            if (!activeChats.length) {
                const emptyLabel = chatListMode === 'archived'
                    ? 'لا توجد محادثات في الأرشيف 🗄️'
                    : (chatListMode === 'pinned' ? 'لا توجد محادثات مثبتة 📌' : 'لا توجد محادثات خاصة بعد — ابحث عن صديق لبدء شات 💬');
                listEl.innerHTML = `<div class="text-center text-gray-500 py-6">${emptyLabel}</div>`;
                return;
            }

            listEl.innerHTML = activeChats.map(c => {
                const liveU = allKnownUsersCache.find(u => u.uid === c.targetUid);
                const tNick = liveU?.nickname || c.targetNickname || 'مستخدم';
                const tUname = liveU?.username || c.targetUsername || '';
                const tVerified = isUserVerified(liveU || c);
                const tBadge = renderVerifiedBadgeHTML(liveU || c);
                const tAv = resolveSafeAvatar(liveU?.avatarUrl || c.targetAvatar, liveU?.privateGender || c.targetGender, tUname || tNick || c.targetUid, liveU || c);
                const unread = Number(c.unreadCount) || 0;
                const isPinned = Boolean(c.pinned);
                const isArchived = Boolean(c.archived);
                const isOnline = liveU?.showOnline !== false && liveU?.isOnline === true;
                const isLastMine = c.lastSenderUid === currentUser?.uid;

                return `
                    <div data-uid="${escapeHTML(c.targetUid)}" data-nick="${escapeHTML(tNick)}" class="chat-thread-row liquid-glass p-2.5 rounded-3xl ${isPinned ? 'border-amber-400/45 bg-amber-950/15' : ''} flex items-center justify-between gap-2 cursor-pointer hover:border-pink-500/40 transition interactive-press">
                        <div class="flex items-center gap-2.5 min-w-0 flex-1">
                            <div class="relative w-10 h-10 rounded-full bg-gray-800 shrink-0 ${tVerified ? 'nxl-verified-avatar-ring' : ''}">
                                <div class="w-full h-full rounded-full overflow-hidden">${renderAvatarImgHTML(tAv, liveU?.privateGender || c.targetGender, tUname || tNick || c.targetUid)}</div>
                                ${isOnline ? `<span class="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 border-2 border-[#060609] rounded-full"></span>` : ''}
                            </div>
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center justify-between gap-1">
                                    <h4 class="font-bold text-white text-xs truncate flex items-center gap-1">${isPinned ? '📌 ' : ''}<span>${escapeHTML(tNick)}</span>${tBadge}</h4>
                                    <span class="text-[9px] ${unread > 0 ? 'text-emerald-400 font-black' : 'text-gray-400'} shrink-0">${escapeHTML(formatWaClockTime(c.timestamp) || formatRelativeTime(c.timestamp))}</span>
                                </div>
                                <p class="text-[10px] text-gray-400 truncate flex items-center gap-1">${isLastMine ? renderWaTicksHTML(Boolean(c.lastMessageRead), Boolean(c.lastMessageDelivered || isOnline)) : ''}<span class="truncate">${escapeHTML(c.lastMessage || 'بدء محادثة')}</span></p>
                            </div>
                        </div>
                        <div class="lg-capsule-group shrink-0">
                            ${unread > 0 ? `<span class="min-w-[18px] h-[18px] px-1 rounded-full gradient-bg text-white text-[9px] font-black flex items-center justify-center">${unread}</span>` : ''}
                            <button type="button" data-uid="${escapeHTML(c.targetUid)}" data-pinned="${isPinned ? '1' : '0'}" class="chat-pin-btn w-7 h-7 rounded-full flex items-center justify-center text-[10px] hover:bg-white/10 text-amber-300" title="${isPinned ? 'إلغاء التثبيت' : 'تثبيت'}">${isPinned ? '📍' : '📌'}</button>
                            <button type="button" data-uid="${escapeHTML(c.targetUid)}" data-archived="${isArchived ? '1' : '0'}" class="chat-archive-btn w-7 h-7 rounded-full flex items-center justify-center text-[10px] hover:bg-white/10 text-cyan-300" title="${isArchived ? 'استعادة' : 'أرشفة'}">${isArchived ? '📤' : '🗄️'}</button>
                            <button type="button" data-uid="${escapeHTML(c.targetUid)}" class="chat-delete-btn w-7 h-7 rounded-full flex items-center justify-center text-[10px] hover:bg-rose-500/20 text-rose-300" title="حذف المحادثة">🗑️</button>
                        </div>
                    </div>
                `;
            }).join('');
        }

        function startPrivateChatsList() {
            if (!currentUser) return;
            const unsub = onValue(ref(db, `users/${currentUser.uid}/chats`), (snapshot) => {
                const listEl = document.getElementById('private-chats-list');
                if (!listEl) return;
                const chatsArr = [];
                let totalUnread = 0;
                if (snapshot.exists()) {
                    snapshot.forEach(c => {
                        const val = c.val();
                        if (val && c.key) {
                            chatsArr.push({ targetUid: c.key, ...val });
                            totalUnread += Number(val.unreadCount) || 0;
                        }
                    });
                }

                /* إشعار فوري بتفاصيل الرسالة عند وصول رسالة خاصة جديدة */
                if (!chatsAlertInitDone) {
                    chatsAlertInitDone = true;
                    chatsArr.forEach(c => { prevChatsTimestampsMap[c.targetUid] = Number(c.timestamp) || 0; });
                } else {
                    chatsArr.forEach(c => {
                        const ts = Number(c.timestamp) || 0;
                        const prevTs = prevChatsTimestampsMap[c.targetUid] || 0;
                        if (ts > prevTs && c.lastSenderUid && c.lastSenderUid !== currentUser.uid) {
                            const viewingThisChatRightNow = (!document.hidden && openChatTargetUid === c.targetUid);
                            if (!viewingThisChatRightNow) {
                                const liveU = allKnownUsersCache.find(u => u.uid === c.targetUid);
                                const senderName = liveU?.nickname || c.targetNickname || 'رسالة جديدة';
                                triggerNxlAlert(`💬 ${senderName}`, c.lastMessage || 'أرسل لك رسالة على NXL', `nxl-chat-${c.targetUid}`);
                            }
                        }
                        prevChatsTimestampsMap[c.targetUid] = ts;
                    });
                }

                latestPrivateChatsCount = chatsArr.length;
                const stChats = document.getElementById('profile-stat-chats');
                if (stChats) stChats.innerText = String(chatsArr.length);

                const navBadge = document.getElementById('nav-chats-unread-badge');
                if (navBadge) {
                    navBadge.innerText = totalUnread > 99 ? '99+' : String(totalUnread);
                    navBadge.classList.toggle('hidden', totalUnread <= 0);
                }

                if (!chatsArr.length) {
                    rawPrivateChatsCache = [];
                    listEl.innerHTML = `<div class="text-center text-gray-500 py-6">لا توجد محادثات خاصة بعد — ابحث عن صديق لبدء شات 💬</div>`;
                    return;
                }
                chatsArr.sort((a, b) => {
                    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
                    if (pinDiff !== 0) return pinDiff;
                    return (b.timestamp || 0) - (a.timestamp || 0);
                });
                rawPrivateChatsCache = chatsArr;
                saveFastOfflineCache('nxl_cached_chats', chatsArr.slice(0, 25));
                chatsArr.forEach(c => {
                    if (c.lastSenderUid && c.lastSenderUid !== currentUser.uid && !c.lastMessageDelivered) {
                        update(ref(db, `users/${c.targetUid}/chats/${currentUser.uid}`), { lastMessageDelivered: true }).catch(() => {});
                    }
                });
                renderFilteredPrivateChats();
                renderStoriesFromUsers(allKnownUsersCache);
            });
            registerSessionListener(unsub);
        }

        function startConfessionsListener() {
            if (!currentUser) return;
            const unsub = onValue(ref(db, `confessions/${currentUser.uid}`), (snapshot) => {
                const listEl = document.getElementById('confessions-list');
                const threadsBox = document.getElementById('confession-chat-threads-list');
                const badge = document.getElementById('confession-badge');
                const countBtn = document.getElementById('confessions-count-btn');
                const items = [];
                if (snapshot.exists()) {
                    snapshot.forEach(c => {
                        const val = c.val();
                        if (val) items.push({ id: c.key, ...val });
                    });
                }
                items.sort((a, b) => (b.lastActivity || b.timestamp || 0) - (a.lastActivity || a.timestamp || 0));

                if (!confessionsAlertInitDone) {
                    confessionsAlertInitDone = true;
                    prevConfessionsCount = items.length;
                } else if (items.length > prevConfessionsCount) {
                    prevConfessionsCount = items.length;
                    const newest = items[0];
                    triggerNxlAlert('🎭 رسالة صراحة جديدة', (newest?.text || 'وصلك اعتراف سري جديد!').slice(0, 70), 'nxl-confess');
                }

                incomingConfessionsList = items;
                const stConf = document.getElementById('profile-stat-confessions');
                if (stConf) stConf.innerText = String(items.length);

                if (countBtn) countBtn.innerText = String(items.length);
                if (badge) badge.classList.toggle('hidden', items.length === 0);

                if (threadsBox) {
                    const activeThreads = items.filter(it => it.revealStatus === 'revealed' && it.senderUid);
                    threadsBox.innerHTML = activeThreads.map(it => {
                        const senderObj = allKnownUsersCache.find(u => u.uid === it.senderUid);
                        const sVerified = isUserVerified(senderObj);
                        const sBadge = renderVerifiedBadgeHTML(senderObj);
                        const sAv = resolveSafeAvatar(senderObj?.avatarUrl || it.senderAvatar, senderObj?.privateGender, it.senderUsername || it.senderNickname || it.senderUid, senderObj);
                        return `
                            <div onclick="window.openConfessionThreadModal('${escapeHTML(currentUser.uid)}', '${escapeHTML(it.id)}')" class="liquid-glass p-2.5 rounded-3xl border-purple-500/45 flex items-center justify-between cursor-pointer hover:border-purple-400 transition interactive-press">
                                <div class="flex items-center gap-2.5 min-w-0">
                                    <div class="w-9 h-9 rounded-full overflow-hidden bg-gray-800 shrink-0 ${sVerified ? 'nxl-verified-avatar-ring' : ''}">${renderAvatarImgHTML(sAv, senderObj?.privateGender, it.senderUsername || it.senderNickname || it.senderUid)}</div>
                                    <div class="min-w-0">
                                        <div class="font-bold text-white text-xs truncate flex items-center gap-1"><span>🎭 ${escapeHTML(it.senderNickname || 'مستخدم')}</span>${sBadge}</div>
                                        <p class="text-[9px] text-purple-300 truncate">@${escapeHTML(it.senderUsername || '')} • ${escapeHTML(it.text || '')}</p>
                                    </div>
                                </div>
                                <span class="lg-pill text-[10px] text-purple-200 px-2.5 py-1 font-bold shrink-0">فتح الصراحة</span>
                            </div>
                        `;
                    }).join('');
                }

                if (!listEl) return;
                if (!items.length) {
                    listEl.innerHTML = `<p class="text-center text-xs text-gray-500 py-6">لا توجد رسائل صراحة بعد.</p>`;
                    return;
                }

                listEl.innerHTML = items.map(it => {
                    const isRevealed = it.revealStatus === 'revealed';
                    const senderLabel = isRevealed
                        ? `${it.senderNickname || 'مستخدم'} (@${it.senderUsername || ''})`
                        : '🎭 مجهول الهوية';
                    return `
                        <div class="bg-black/35 p-3 rounded-2xl border border-purple-500/25 space-y-2">
                            <div class="flex justify-between items-center text-[10px]">
                                <span class="font-bold ${isRevealed ? 'text-emerald-300' : 'text-purple-300'}">${escapeHTML(senderLabel)}</span>
                                <span class="text-gray-500">${escapeHTML(formatRelativeTime(it.lastActivity || it.timestamp))}</span>
                            </div>
                            <p class="text-xs text-white leading-relaxed">${escapeHTML(it.text || '')}</p>
                            <div class="flex items-center justify-between gap-2 pt-1">
                                <span class="text-[9px] text-gray-400">${it.ownerReply ? '✅ تم الرد' : '⏳ بانتظار ردك'}</span>
                                <button type="button" onclick="window.openConfessionThreadModal('${escapeHTML(currentUser.uid)}', '${escapeHTML(it.id)}')" class="px-3 py-1 rounded-full gradient-bg text-white text-[10px] font-black">
                                    ${isRevealed ? 'رد / فتح الشات 💬' : 'رد أو كشف هوية 🕵️'}
                                </button>
                            </div>
                        </div>
                    `;
                }).join('');
            });
            registerSessionListener(unsub);
        }

        window.openConfessionThreadModal = (ownerUid, threadId) => {
            currentConfessionOwnerUid = ownerUid;
            currentConfessionThreadId = threadId;
            document.getElementById('confessions-modal')?.classList.add('hidden');
            document.getElementById('confession-thread-modal')?.classList.remove('hidden');

            if (activeConfessionThreadRef) {
                try { activeConfessionThreadRef(); } catch (_) {}
                activeConfessionThreadRef = null;
            }

            const threadRef = ref(db, `confessions/${ownerUid}/${threadId}`);
            activeConfessionThreadRef = onValue(threadRef, (snap) => {
                if (!snap.exists()) return;
                const d = snap.val();
                const isOwner = currentUser?.uid === ownerUid;
                const isRevealed = d.revealStatus === 'revealed';
                const statusEl = document.getElementById('cthread-reveal-status');
                const bannerEl = document.getElementById('cthread-reveal-banner');
                const msgsEl = document.getElementById('cthread-messages');

                if (statusEl) {
                    statusEl.innerText = isRevealed
                        ? `الهوية مكشوفة: ${d.senderNickname || 'مستخدم'} (@${d.senderUsername || ''})`
                        : 'الهوية مخفية حالياً';
                }

                if (bannerEl) {
                    if (isRevealed) {
                        bannerEl.innerHTML = `
                            <p class="text-[11px] font-bold text-emerald-300">✅ تم كشف الهوية: ${escapeHTML(d.senderNickname || 'مستخدم')} (@${escapeHTML(d.senderUsername || '')})</p>
                            ${d.senderUid && d.senderUid !== currentUser?.uid ? `<button type="button" data-uid="${escapeHTML(d.senderUid)}" data-nick="${escapeHTML(d.senderNickname || 'مستخدم')}" class="confess-open-chat-btn mt-1 px-3 py-1.5 rounded-full gradient-bg text-white text-[10px] font-black">💬 فتح شات عادي مع ${escapeHTML(d.senderNickname || 'المرسل')}</button>` : ''}
                        `;
                        bannerEl.querySelector('.confess-open-chat-btn')?.addEventListener('click', (ev) => {
                            const b = ev.currentTarget;
                            window.openConfessionDirectChat(b.dataset.uid, b.dataset.nick);
                        });
                    } else if (isOwner && d.senderUid) {
                        bannerEl.innerHTML = `
                            <p class="text-[10px] text-gray-300">يمكنك كشف هوية المرسل لإظهار اسمه ويوزره وفتح شات عادي بينكم.</p>
                            <button type="button" onclick="window.revealConfessionIdentity()" class="mt-1 px-3 py-1.5 lg-pill text-amber-200 text-[10px] font-black">🕵️ كشف هوية المرسل</button>
                        `;
                    } else {
                        bannerEl.innerHTML = `<p class="text-[10px] text-purple-200">رسالة صراحة مجهولة — هويتك مخفية حتى يتم كشفها.</p>`;
                    }
                }

                if (msgsEl) {
                    const rows = [
                        `<div class="bg-black/40 border border-purple-500/30 rounded-2xl p-2.5 text-white"><div class="text-[9px] text-purple-300 font-bold mb-0.5">${isRevealed ? escapeHTML(`${d.senderNickname || 'مستخدم'} (@${d.senderUsername || ''})`) : '🎭 مجهول'}</div><p class="leading-relaxed">${escapeHTML(d.text || '')}</p></div>`
                    ];
                    if (d.ownerReply) {
                        rows.push(`<div class="gradient-bg rounded-2xl p-2.5 text-white mr-6"><div class="text-[9px] text-white/80 font-bold mb-0.5">رد صاحب الصندوق</div><p class="leading-relaxed">${escapeHTML(d.ownerReply)}</p></div>`);
                    }
                    msgsEl.innerHTML = rows.join('');
                    msgsEl.scrollTop = msgsEl.scrollHeight;
                }
            });
        };

        window.closeConfessionThreadModal = () => {
            document.getElementById('confession-thread-modal')?.classList.add('hidden');
            if (activeConfessionThreadRef) {
                try { activeConfessionThreadRef(); } catch (_) {}
                activeConfessionThreadRef = null;
            }
            currentConfessionOwnerUid = null;
            currentConfessionThreadId = null;
        };

        window.revealConfessionIdentity = async () => {
            if (!currentConfessionOwnerUid || !currentConfessionThreadId) return;
            await update(ref(db, `confessions/${currentConfessionOwnerUid}/${currentConfessionThreadId}`), {
                revealStatus: 'revealed',
                revealedAt: Date.now()
            });
            showToast('🕵️ تم كشف هوية المرسل وإتاحة الشات العادي');
        };

        window.openConfessionDirectChat = (targetUid, targetName) => {
            window.closeConfessionThreadModal();
            openPrivateChat(targetUid, targetName);
        };

        document.getElementById('cthread-send-btn')?.addEventListener('click', async () => {
            if (!currentConfessionOwnerUid || !currentConfessionThreadId) return;
            const inp = document.getElementById('cthread-reply-input');
            const replyText = inp?.value.trim();
            if (!replyText) return;
            await update(ref(db, `confessions/${currentConfessionOwnerUid}/${currentConfessionThreadId}`), {
                ownerReply: replyText,
                lastActivity: Date.now()
            });
            inp.value = '';
            showToast('💬 تم إرسال ردك على الصراحة');
        });

        window.openConfessionsInbox = () => {
            document.getElementById('confessions-modal').classList.remove('hidden');
        };

        window.shareMyConfessionLink = async () => {
            if (!userData?.username) return showToast('⚠️ أكمل إعداد اسم المستخدم أولاً');
            const url = `${APP_BASE_URL}?confess=${encodeURIComponent(userData.username)}`;
            navigator.clipboard?.writeText(url).catch(() => {});
            await completeDailyQuest('confess', 7, 'مشاركة رابط الصراحة');
            if (navigator.share) {
                try { await navigator.share({ title: 'صندوق الصراحة NXL', text: 'ابعتلي صراحة مجهولة على NXL:', url }); return; } catch (_) {}
            }
            showToast('🔗 تم نسخ رابط الصراحة الخاص بك!');
        };

