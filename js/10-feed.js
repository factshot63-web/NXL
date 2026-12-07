/* NXL js/10-feed.js — split from the original single-file Nxl.html
   (JS lines 5759-6313). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 16. المنشورات والبحث وكشف النسخ | 17. الشات العام */
        /* ==================== 16. المنشورات والبحث وكشف النسخ ==================== */
        let currentFeedFilter = 'smart';
        function setFeedFilterUI(mode) {
            currentFeedFilter = mode;
            const buttons = {
                smart: document.getElementById('filter-smart-btn'),
                recent: document.getElementById('filter-recent-btn'),
                saved: document.getElementById('filter-saved-btn')
            };
            Object.entries(buttons).forEach(([k, btn]) => {
                if (!btn) return;
                btn.className = k === mode
                    ? 'px-3.5 py-1.5 rounded-full gradient-bg text-white font-bold'
                    : 'px-3.5 py-1.5 rounded-full lg-pill text-gray-200 font-bold';
            });
            renderPostsFeed(cachedPosts);
        }
        document.getElementById('filter-smart-btn').addEventListener('click', () => setFeedFilterUI('smart'));
        document.getElementById('filter-recent-btn').addEventListener('click', () => setFeedFilterUI('recent'));
        document.getElementById('filter-saved-btn').addEventListener('click', () => setFeedFilterUI('saved'));

        document.getElementById('feed-search-input')?.addEventListener('input', (e) => {
            feedSearchTerm = (e.target.value || '').trim().toLowerCase();
            document.getElementById('clear-feed-search-btn')?.classList.toggle('hidden', !feedSearchTerm);
            renderPostsFeed(cachedPosts);
        });
        window.clearFeedSearch = () => {
            feedSearchTerm = '';
            const inp = document.getElementById('feed-search-input');
            if (inp) inp.value = '';
            document.getElementById('clear-feed-search-btn')?.classList.add('hidden');
            renderPostsFeed(cachedPosts);
        };

        window.toggleSavePost = (postId) => {
            if (!postId) return;
            triggerHaptic(10);
            if (savedPostIds.has(postId)) {
                savedPostIds.delete(postId);
                showToast('تمت إزالة المنشور من المحفوظات');
            } else {
                savedPostIds.add(postId);
                showToast('🔖 تم حفظ المنشور في مفضلتك');
            }
            localStorage.setItem('nxl_saved_posts', JSON.stringify(Array.from(savedPostIds)));
            renderPostsFeed(cachedPosts);
        };

        document.getElementById('post-file').addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file || !file.type.startsWith('image/')) return showToast('⚠️ اختر صورة صحيحة');
            window.showNxlLoader('جاري ضغط وتجهيز الصورة...');
            try {
                const compressed = await compressUploadedImageDataUrl(file, 640, 0.65);
                rawOriginalPostImage = compressed;
                globalPostImageBase64 = compressed;
                document.getElementById('post-filter-bar')?.classList.remove('hidden');
                document.getElementById('post-img-preview').src = compressed;
                document.getElementById('post-preview-container').classList.remove('hidden');
            } catch (_) { showToast('⚠️ تعذر معالجة الصورة'); }
            finally { window.hideNxlLoader(); }
        });
        document.getElementById('cancel-post-img').addEventListener('click', () => {
            rawOriginalPostImage = "";
            globalPostImageBase64 = "";
            document.getElementById('post-filter-bar')?.classList.add('hidden');
            document.getElementById('post-file').value = "";
            document.getElementById('post-preview-container').classList.add('hidden');
        });

        document.getElementById('submit-post-btn').addEventListener('click', async () => {
            if (!currentUser || !userData) return;
            const inputEl = document.getElementById('post-input');
            const text = inputEl.value.trim();
            const moodTag = document.getElementById('post-mood-tag')?.value || "";

            let pollData = null;
            if (pollCreatorVisible) {
                const opt1 = (document.getElementById('poll-opt-1')?.value || '').trim();
                const opt2 = (document.getElementById('poll-opt-2')?.value || '').trim();
                const opt3 = (document.getElementById('poll-opt-3')?.value || '').trim();
                const opts = [opt1, opt2, opt3].filter(Boolean);
                if (opts.length < 2) return showToast('⚠️ أضف خيارين على الأقل للاستفتاء');
                pollData = { question: text || 'استفتاء رأي المجتمع', options: opts, votes: {} };
            }

            if (!text && !globalPostImageBase64 && !pollData) return showToast('⚠️ اكتب منشوراً أو أضف صورة أو استفتاء');

            const btn = document.getElementById('submit-post-btn');
            btn.disabled = true;
            window.showNxlLoader(globalPostImageBase64 ? 'جاري رفع المنشور والصورة...' : 'جاري نشر المنشور...');
            try {
                const authorVerified = isUserVerified(userData);
                const authorAvatar = resolveSafeAvatar(userData.avatarUrl, userData.privateGender, userData.username || userData.nickname || currentUser.uid, userData);
                await push(ref(db, 'posts'), {
                    userId: currentUser.uid,
                    nickname: userData.nickname,
                    username: userData.username || "",
                    privateGender: normalizePrivateGender(userData.privateGender),
                    isVerified: authorVerified,
                    verifiedTitle: userData.verifiedTitle || 'NXL-V',
                    avatarUrl: authorAvatar,
                    text,
                    moodTag,
                    bgStyle: selectedPostBgStyle,
                    poll: pollData,
                    music: selectedPostMusic,
                    imageUrl: globalPostImageBase64,
                    timestamp: Date.now(),
                    likes: {},
                    reactions: {},
                    comments: {}
                });

                inputEl.value = "";
                window.setPostBgStyle('');
                window.clearSelectedMusic('post');
                document.getElementById('post-char-counter').innerText = '0/600';
                if (document.getElementById('post-mood-tag')) document.getElementById('post-mood-tag').value = "";
                globalPostImageBase64 = "";
                document.getElementById('post-file').value = "";
                document.getElementById('post-preview-container').classList.add('hidden');
                window.togglePollCreator(false);
                ['poll-opt-1', 'poll-opt-2', 'poll-opt-3'].forEach(id => {
                    const el = document.getElementById(id);
                    if (el) el.value = '';
                });

                document.getElementById('post-composer-modal')?.classList.add('hidden');
                await completeDailyQuest('post', 10, 'أول منشور اليوم');
                await awardStructuredExp(3, "نشر منشور جديد", 'post_create');
            } catch (err) { showToast(`⚠️ ${firebaseErrorMessage(err)}`); }
            finally {
                btn.disabled = false;
                window.hideNxlLoader();
            }
        });

        function startPostsFeed() {
            const unsub = onValue(query(ref(db, 'posts'), limitToLast(40)), (snapshot) => {
                const postsArr = [];
                const cutoff72h = Date.now() - (72 * 60 * 60 * 1000);
                if (snapshot.exists()) {
                    snapshot.forEach(c => {
                        const d = { id: c.key, ...c.val() };
                        if ((d.timestamp || 0) >= cutoff72h) postsArr.push(d);
                        else remove(ref(db, `posts/${c.key}`)).catch(() => {});
                    });
                }
                cachedPosts = postsArr;
                saveFastOfflineCache('nxl_cached_posts', postsArr.slice(0, 15).map(p => ({ ...p, imageUrl: "" })));
                renderPostsFeed(postsArr);
                renderProfilePostsGrid(postsArr);
                renderBadgesGrid(postsArr);
            });
            registerSessionListener(unsub);
        }

        function spawnPostHeartBurst(articleEl) {
            if (!articleEl) return;
            const h = document.createElement('div');
            h.className = 'nxl-heart-burst';
            h.innerText = '❤️';
            articleEl.appendChild(h);
            setTimeout(() => h.remove(), 700);
        }

        window.reactToPost = async (postId, emoji) => {
            if (!currentUser || !postId || !emoji) return;
            triggerHaptic(10);
            const rRef = ref(db, `posts/${postId}/reactions/${currentUser.uid}`);
            const snap = await get(rRef);
            if (snap.exists() && snap.val() === emoji) {
                await remove(rRef).catch(() => {});
            } else {
                await set(rRef, emoji).catch(() => {});
                await completeDailyQuest('engage', 8, '3 تفاعلات أو أصوات');
                const postSnap = await get(child(ref(db), `posts/${postId}`));
                if (postSnap.exists()) {
                    await pushUserActivity(postSnap.val().userId, `تفاعل بـ ${emoji} على منشورك`, postSnap.val().text || 'منشور على NXL');
                }
            }
        };

        document.getElementById('home-posts-feed')?.addEventListener('dblclick', (e) => {
            const article = e.target.closest('article[data-post-id]');
            if (!article) return;
            const postId = article.dataset.postId;
            spawnPostHeartBurst(article);
            triggerHaptic(14);
            window.togglePostLike(postId, true);
        });

        /* كشف نسخ نص المنشور وإرسال تنبيه لصاحبه */
        document.getElementById('home-posts-feed')?.addEventListener('copy', (e) => {
            const article = e.target.closest('article[data-post-id]');
            if (!article || !currentUser) return;
            const authorUid = article.dataset.authorUid;
            if (authorUid && authorUid !== currentUser.uid) {
                const copiedTxt = window.getSelection()?.toString().trim().slice(0, 50) || 'نص من منشورك';
                pushUserActivity(authorUid, 'نسخ كلام من منشورك 📋', copiedTxt);
            }
        });

        function renderPostsFeed(postsArr) {
            const feedEl = document.getElementById('home-posts-feed');
            if (!feedEl) return;

            const blockedMap = userData?.blockedUsers || {};
            let filtered = postsArr.filter(p => !blockedMap[p.userId]);
            if (currentFeedFilter === 'saved') {
                filtered = filtered.filter(p => savedPostIds.has(p.id));
            }
            if (feedSearchTerm) {
                filtered = filtered.filter(p =>
                    (p.text || '').toLowerCase().includes(feedSearchTerm) ||
                    (p.nickname || '').toLowerCase().includes(feedSearchTerm) ||
                    (p.username || '').toLowerCase().includes(feedSearchTerm) ||
                    (p.moodTag || '').toLowerCase().includes(feedSearchTerm)
                );
            }

            if (!filtered.length) {
                const msg = currentFeedFilter === 'saved'
                    ? 'لا توجد منشورات محفوظة بعد — اضغط 🔖 على أي منشور لحفظه!'
                    : (feedSearchTerm ? 'لا توجد منشورات مطابقة لبحثك 🔍' : 'لا توجد منشورات بعد... ابدأ أول نقاش! 🚀');
                feedEl.innerHTML = `<div class="text-center text-gray-500 py-8 text-xs">${msg}</div>`;
                return;
            }
            const sorted = [...filtered].sort((a, b) => {
                if (currentFeedFilter === 'recent') return (b.timestamp || 0) - (a.timestamp || 0);
                const sA = Object.keys(a.likes || {}).length * 3 + Object.keys(a.reactions || {}).length * 3 + Object.keys(a.comments || {}).length * 5 + Object.keys(a.poll?.votes || {}).length * 2;
                const sB = Object.keys(b.likes || {}).length * 3 + Object.keys(b.reactions || {}).length * 3 + Object.keys(b.comments || {}).length * 5 + Object.keys(b.poll?.votes || {}).length * 2;
                return sB !== sA ? sB - sA : (b.timestamp || 0) - (a.timestamp || 0);
            });

            const reactionChoices = ['🔥', '😂', '😍', '👏'];

            feedEl.innerHTML = sorted.map(p => {
                const likesMap = p.likes || {};
                const isLiked = currentUser && Boolean(likesMap[currentUser.uid]);
                const likeCount = Object.keys(likesMap).length;
                const reactionsMap = p.reactions || {};
                const myReaction = currentUser ? reactionsMap[currentUser.uid] : null;
                const commentsArr = Object.entries(p.comments || {}).map(([k, v]) => ({ id: k, ...v }));
                const isOwner = currentUser && p.userId === currentUser.uid;
                const isSaved = savedPostIds.has(p.id);
                const liveAuthor = allKnownUsersCache.find(u => u.uid === p.userId);
                const postVerified = isUserVerified(liveAuthor || p);
                const postBadge = renderVerifiedBadgeHTML(liveAuthor || p);
                const postAvatar = resolveSafeAvatar(liveAuthor?.avatarUrl || p.avatarUrl, liveAuthor?.privateGender || p.privateGender, liveAuthor?.username || p.username || p.nickname || p.userId, liveAuthor || p);

                const hasMusic = Boolean(p.music && p.music.previewUrl);
                let musicEmbeddedInImage = false;
                let imgHTML = '';
                if (p.imageUrl) {
                    postImageRegistry[p.id] = p.imageUrl;
                    if (ultraDataSaverEnabled) {
                        imgHTML = `<button type="button" onclick="window.openPostLightbox('${escapeHTML(p.id)}')" class="mt-2.5 w-full py-2 lg-pill text-[11px] font-bold text-emerald-200">🖼️ اضغط لعرض الصورة (توفير النت ⚡)</button>`;
                    } else {
                        musicEmbeddedInImage = hasMusic;
                        imgHTML = `<div class="mt-2.5 relative rounded-2xl overflow-hidden border border-white/10"><img src="${escapeHTML(p.imageUrl)}" loading="lazy" decoding="async" class="w-full h-56 object-cover cursor-pointer" onclick="window.openPostLightbox('${escapeHTML(p.id)}')">${hasMusic ? renderPostMusicBarHTML(p.id, p.music, true) : ''}</div>`;
                    }
                }

                let pollHTML = '';
                if (p.poll && Array.isArray(p.poll.options) && p.poll.options.length >= 2) {
                    const votes = p.poll.votes || {};
                    const totalVotes = Object.keys(votes).length;
                    const myVote = currentUser ? votes[currentUser.uid] : undefined;
                    pollHTML = `
                        <div class="mt-2.5 bg-black/35 border border-pink-500/30 rounded-2xl p-2.5 space-y-1.5">
                            <div class="flex items-center justify-between text-[10px] text-pink-300 font-bold">
                                <span>📊 ${escapeHTML(p.poll.question || 'استفتاء')}</span>
                                <span>${totalVotes} صوت</span>
                            </div>
                            ${p.poll.options.map((opt, idx) => {
                                const cnt = Object.values(votes).filter(v => Number(v) === idx).length;
                                const pct = totalVotes > 0 ? Math.round((cnt / totalVotes) * 100) : 0;
                                const picked = Number(myVote) === idx;
                                return `
                                    <button type="button" onclick="window.votePollOption('${escapeHTML(p.id)}', ${idx})" class="w-full text-right rounded-full px-3 py-2 border transition relative overflow-hidden ${picked ? 'border-pink-400 bg-pink-500/20' : 'border-white/10 bg-black/30 hover:border-white/25'}">
                                        <div class="flex items-center justify-between text-[11px] font-bold text-white relative z-10">
                                            <span>${escapeHTML(opt)} ${picked ? '✓' : ''}</span>
                                            <span class="text-pink-300 text-[10px]">${pct}% (${cnt})</span>
                                        </div>
                                    </button>
                                `;
                            }).join('')}
                        </div>
                    `;
                }

                const reactionsBarHTML = `
                    <div class="flex items-center gap-1 mt-2 flex-wrap">
                        ${reactionChoices.map(emo => {
                            const cnt = Object.values(reactionsMap).filter(v => v === emo).length;
                            const active = myReaction === emo;
                            return `<button type="button" onclick="window.reactToPost('${escapeHTML(p.id)}', '${emo}')" class="lg-pill text-[10px] px-2.5 py-0.5 ${active ? 'border-pink-400 bg-pink-500/30 text-white' : 'text-gray-200'}">${emo}${cnt > 0 ? ` ${cnt}` : ''}</button>`;
                        }).join('')}
                    </div>
                `;

                const isCommentsExpanded = Boolean(expandedPostComments[p.id]);
                return `
                    <article data-post-id="${escapeHTML(p.id)}" data-author-uid="${escapeHTML(p.userId)}" class="liquid-glass p-3.5 rounded-3xl nxl-card-enter relative overflow-hidden">
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2.5 cursor-pointer min-w-0" onclick="openUserProfileModal('${escapeHTML(p.userId)}')">
                                <div class="w-9 h-9 rounded-full overflow-hidden bg-gray-800 border border-[#ff2a85]/50 shrink-0 ${postVerified ? 'nxl-verified-avatar-ring' : ''}">
                                    ${renderAvatarImgHTML(postAvatar, p.privateGender, p.username || p.nickname || p.userId)}
                                </div>
                                <div class="min-w-0">
                                    <div class="flex items-center gap-1 flex-wrap">
                                        <h4 class="font-bold text-xs text-white truncate">${escapeHTML(p.nickname || 'مستخدم')}</h4>
                                        ${postBadge}
                                        ${p.moodTag ? `<span class="text-[9px] bg-pink-500/15 text-pink-200 border border-pink-500/30 px-2 py-0.5 rounded-full font-bold">${escapeHTML(p.moodTag)}</span>` : ''}
                                    </div>
                                    <p class="text-[10px] text-gray-400">@${escapeHTML(p.username || '')} • ${escapeHTML(formatRelativeTime(p.timestamp))}</p>
                                </div>
                            </div>
                            <div class="flex items-center gap-1 shrink-0">
                                <button type="button" onclick="window.toggleSavePost('${escapeHTML(p.id)}')" class="lg-circle w-7 h-7 text-xs ${isSaved ? 'text-amber-300 border-amber-400/50' : 'text-gray-300'}" title="حفظ">🔖</button>
                                ${isOwner ? `<button type="button" onclick="window.deletePost('${escapeHTML(p.id)}')" class="lg-pill text-[10px] text-red-300 font-bold px-2.5 py-1">حذف</button>` : ''}
                            </div>
                        </div>
                        ${p.text ? (p.bgStyle ? `<div style="background:${escapeHTML(p.bgStyle)}" class="mt-2.5 p-5 rounded-2xl text-center font-black text-white text-sm leading-relaxed whitespace-pre-line break-words select-text shadow-lg">${formatTextWithMentions(p.text)}</div>` : `<p class="mt-2.5 nxl-scalable-text text-gray-100 leading-relaxed whitespace-pre-line break-words select-text">${formatTextWithMentions(p.text)}</p>`) : ''}
                        ${imgHTML}
                        ${pollHTML}
                        ${(hasMusic && !musicEmbeddedInImage) ? renderPostMusicBarHTML(p.id, p.music, false) : ''}
                        ${reactionsBarHTML}
                        <div class="flex items-center justify-between mt-2.5 pt-2.5 border-t border-white/10 text-xs">
                            <button type="button" onclick="window.togglePostLike('${escapeHTML(p.id)}')" class="lg-pill px-3 py-1 flex items-center gap-1.5 font-bold ${isLiked ? 'text-[#ff2a85] border-pink-400/50' : 'text-gray-200'}">
                                <span>${isLiked ? '❤️' : '🤍'}</span>
                                <span>${likeCount}</span>
                            </button>
                            <button type="button" onclick="window.togglePostComments('${escapeHTML(p.id)}')" class="lg-pill px-3 py-1 flex items-center gap-1.5 text-gray-200 font-bold">
                                <span>💬</span>
                                <span>تعليقات (${commentsArr.length})</span>
                            </button>
                            <button type="button" onclick="window.sharePostText('${escapeHTML(p.id)}')" class="lg-pill px-3 py-1 flex items-center gap-1 text-gray-200 font-bold">
                                <span>↗️</span>
                                <span>مشاركة</span>
                            </button>
                        </div>
                        <div id="comments-box-${escapeHTML(p.id)}" class="${isCommentsExpanded ? '' : 'hidden'} mt-2.5 pt-2.5 border-t border-white/10 space-y-2">
                            <div class="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar">
                                ${commentsArr.map(c => `
                                    <div class="bg-black/35 p-2 rounded-2xl text-[11px] border border-white/5">
                                        <span class="font-bold text-[#ff7300]">${escapeHTML(c.nickname || 'مستخدم')}:</span>
                                        <span class="text-gray-200 mr-1">${escapeHTML(c.text || '')}</span>
                                    </div>
                                `).join('') || '<p class="text-[10px] text-gray-500">لا توجد تعليقات بعد.</p>'}
                            </div>
                            <div class="flex gap-1.5">
                                <input type="text" id="comment-input-${escapeHTML(p.id)}" placeholder="اكتب تعليقاً..." class="flex-1 bg-black/35 text-xs rounded-full px-3.5 py-2 text-white border border-white/10 focus:outline-none">
                                <button type="button" onclick="window.addPostComment('${escapeHTML(p.id)}')" class="gradient-bg text-white text-xs font-bold px-3.5 rounded-full">إرسال</button>
                            </div>
                        </div>
                    </article>
                `;
            }).join('');
            observePostMusicVisibility();
        }

        window.togglePostComments = (postId) => {
            expandedPostComments[postId] = !expandedPostComments[postId];
            document.getElementById(`comments-box-${postId}`)?.classList.toggle('hidden', !expandedPostComments[postId]);
        };

        window.togglePostLike = async (postId, onlyAdd = false) => {
            if (!currentUser || !postId) return;
            const likeRef = ref(db, `posts/${postId}/likes/${currentUser.uid}`);
            const snap = await get(likeRef);
            if (snap.exists()) {
                if (!onlyAdd) await remove(likeRef);
            } else {
                triggerHaptic(10);
                await set(likeRef, true);
                await completeDailyQuest('engage', 8, '3 تفاعلات أو أصوات');
                const postSnap = await get(child(ref(db), `posts/${postId}`));
                if (postSnap.exists()) {
                    await pushUserActivity(postSnap.val().userId, 'أعجب بمنشورك ❤️', postSnap.val().text || 'منشور على NXL');
                }
            }
        };

        window.addPostComment = async (postId) => {
            if (!currentUser || !userData || !postId) return;
            const inp = document.getElementById(`comment-input-${postId}`);
            const text = inp?.value.trim();
            if (!text) return;
            expandedPostComments[postId] = true;
            await push(ref(db, `posts/${postId}/comments`), {
                userId: currentUser.uid,
                nickname: userData.nickname,
                text,
                timestamp: Date.now()
            });
            inp.value = '';
            await completeDailyQuest('engage', 8, '3 تفاعلات أو أصوات');
            const postSnap = await get(child(ref(db), `posts/${postId}`));
            if (postSnap.exists()) {
                await pushUserActivity(postSnap.val().userId, 'علّق على منشورك 💬', text);
            }
        };

        window.deletePost = async (postId) => {
            if (!currentUser || !postId) return;
            await remove(ref(db, `posts/${postId}`)).catch(() => {});
            showToast('🗑️ تم حذف المنشور');
        };

        window.sharePostText = async (postId) => {
            const p = cachedPosts.find(item => item.id === postId);
            if (!p) return;
            const shareText = `منشور من ${p.nickname} (@${p.username || 'nxl'}) على NXL:\n${p.text || ''}\n${APP_BASE_URL}`;
            navigator.clipboard?.writeText(shareText).catch(() => {});
            if (navigator.share) {
                try { await navigator.share({ title: 'منشور NXL', text: shareText }); return; } catch (_) {}
            }
            showToast('📋 تم نسخ رابط ونص المنشور');
        };

        function renderProfilePostsGrid(postsArr) {
            const gridEl = document.getElementById('profile-posts-grid');
            if (!gridEl || !currentUser) return;
            const myImgPosts = postsArr.filter(p => p.userId === currentUser.uid && p.imageUrl);
            const myAllPosts = postsArr.filter(p => p.userId === currentUser.uid);
            const stPosts = document.getElementById('profile-stat-posts');
            if (stPosts) stPosts.innerText = String(myAllPosts.length);

            if (!myImgPosts.length) {
                gridEl.innerHTML = `<div class="col-span-3 text-center text-gray-500 text-xs py-4">لا توجد صور منشورة بعد.</div>`;
                return;
            }
            gridEl.innerHTML = myImgPosts.map(p => {
                postImageRegistry[p.id] = p.imageUrl;
                return `<div class="aspect-square rounded-2xl overflow-hidden bg-black/40 border border-white/10 cursor-pointer" onclick="window.openPostLightbox('${escapeHTML(p.id)}')"><img src="${escapeHTML(p.imageUrl)}" loading="lazy" decoding="async" class="w-full h-full object-cover"></div>`;
            }).join('');
        }

        /* ==================== 17. الشات العام ==================== */
        window.scrollChatToBottom = (boxId) => {
            const box = document.getElementById(boxId);
            if (!box) return;
            box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
        };

        function bindScrollBottomVisibility(boxId, btnId) {
            const box = document.getElementById(boxId);
            const btn = document.getElementById(btnId);
            if (!box || !btn) return;
            box.addEventListener('scroll', () => {
                const distanceFromBottom = box.scrollHeight - box.scrollTop - box.clientHeight;
                btn.classList.toggle('hidden', distanceFromBottom < 140);
            }, { passive: true });
        }
        bindScrollBottomVisibility('global-messages-box', 'global-scroll-bottom-btn');
        bindScrollBottomVisibility('private-messages-box', 'private-scroll-bottom-btn');

        document.getElementById('global-msg-input')?.addEventListener('input', () => {
            if (!currentUser || !userData) return;
            set(ref(db, `global_typing/${currentUser.uid}`), userData.nickname || 'عضو').catch(() => {});
            clearTimeout(globalTypingTimer);
            globalTypingTimer = setTimeout(() => {
                remove(ref(db, `global_typing/${currentUser.uid}`)).catch(() => {});
            }, 2000);
        });

        document.getElementById('send-global-btn').addEventListener('click', sendGlobalMessage);
        document.getElementById('global-msg-input').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); sendGlobalMessage(); }
        });

        window.cancelGlobalReply = () => {
            replyingGlobalMsg = null;
            document.getElementById('global-reply-preview').classList.add('hidden');
        };

        document.getElementById('global-messages-box')?.addEventListener('click', (e) => {
            const replyBtn = e.target.closest('.global-reply-trigger');
            if (replyBtn) {
                replyingGlobalMsg = {
                    id: replyBtn.dataset.msgId,
                    nickname: replyBtn.dataset.msgNick || 'مستخدم',
                    text: replyBtn.dataset.msgText || ''
                };
                document.getElementById('global-reply-text').innerText = `رد على ${replyingGlobalMsg.nickname}: ${replyingGlobalMsg.text}`;
                document.getElementById('global-reply-preview').classList.remove('hidden');
                document.getElementById('global-msg-input').focus();
                return;
            }
            const profTrigger = e.target.closest('.open-user-trigger');
            if (profTrigger?.dataset.uid) openUserProfileModal(profTrigger.dataset.uid);
        });

        async function sendGlobalMessage() {
            if (!currentUser || !userData || isSendingGlobal) return;
            const inp = document.getElementById('global-msg-input');
            const text = inp.value.trim();
            if (!text) return;

            isSendingGlobal = true;
            const btn = document.getElementById('send-global-btn');
            if (btn) btn.disabled = true;
            inp.value = "";
            remove(ref(db, `global_typing/${currentUser.uid}`)).catch(() => {});

            try {
                const payload = {
                    userId: currentUser.uid,
                    nickname: userData.nickname,
                    username: userData.username || "",
                    privateGender: normalizePrivateGender(userData.privateGender),
                    isVerified: isUserVerified(userData),
                    verifiedTitle: userData.verifiedTitle || 'NXL-V',
                    avatarUrl: resolveSafeAvatar(userData.avatarUrl, userData.privateGender, userData.username || userData.nickname || currentUser.uid, userData),
                    text,
                    timestamp: Date.now()
                };
                if (replyingGlobalMsg) payload.replyTo = replyingGlobalMsg;
                await push(ref(db, getGlobalRoomDbPath()), payload);
                window.cancelGlobalReply();
                await awardStructuredExp(1, "", 'global_msg');
            } catch (err) {
                inp.value = text;
                showToast(`⚠️ تعذر إرسال الرسالة: ${firebaseErrorMessage(err)}`);
            } finally {
                isSendingGlobal = false;
                if (btn) btn.disabled = false;
            }
        }

        function startGlobalChat() {
            const unsubTyping = onValue(ref(db, 'global_typing'), (snap) => {
                const ind = document.getElementById('global-typing-indicator');
                if (!ind) return;
                const names = [];
                if (snap.exists()) {
                    snap.forEach(c => {
                        if (c.key !== currentUser?.uid && c.val()) names.push(String(c.val()));
                    });
                }
                if (names.length) {
                    ind.innerText = `✍️ ${names.slice(0, 2).join(' و ')} يكتب الآن...`;
                    ind.classList.remove('hidden');
                } else {
                    ind.classList.add('hidden');
                }
            });
            registerSessionListener(unsubTyping);

            subscribeToActiveGlobalRoom();
        }

