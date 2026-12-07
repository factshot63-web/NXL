/* NXL js/12-chat.js — split from the original single-file Nxl.html
   (JS lines 7005-7750). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: الشات الخاص + عين الشات المباشرة + كتب وتراجع + كشف النسخ | حماية صور العرض الواحد (اضغط مطولاً + علامة مائية + كشف الخروج) | بطاقة "نبض الوفاء" */
        /* ==================== الشات الخاص + عين الشات المباشرة + كتب وتراجع + كشف النسخ ==================== */
        window.pinPrivateMessage = async (msgId) => {
            if (!openChatId || !msgId) return;
            const found = latestPrivateMessagesList.find(m => m.id === msgId);
            if (!found) return;
            const pinText = (found.text || (found.imageUrl ? '📷 صورة' : '')).slice(0, 90);
            await update(ref(db, `chats_meta/${openChatId}`), {
                pinnedMessage: { id: msgId, text: pinText, senderName: found.senderName || '', pinnedAt: Date.now() }
            }).catch(() => {});
            showToast('📌 تم تثبيت الرسالة أعلى المحادثة');
        };

        window.unpinPrivateMessage = async () => {
            if (!openChatId) return;
            await remove(ref(db, `chats_meta/${openChatId}/pinnedMessage`)).catch(() => {});
            document.getElementById('private-pinned-banner')?.classList.add('hidden');
            showToast('تم إلغاء تثبيت الرسالة');
        };

        function updatePrivateTargetStatusUI() {
            const statusEl = document.getElementById('private-target-status');
            if (!statusEl) return;
            if (targetIsInMyChatNow) {
                statusEl.innerText = '👀 داخل محادثتكما الآن';
                statusEl.className = 'text-[8.5px] text-cyan-300 font-black truncate';
            } else {
                statusEl.innerText = latestTargetStatusLabel;
                statusEl.className = 'text-[8.5px] text-gray-300 font-bold truncate';
            }
        }

        window.openPrivateChat = async (targetUid, targetName) => {
            if (!currentUser || !targetUid || targetUid === currentUser.uid) return;
            cleanupPrivateChatListeners();

            openChatTargetUid = targetUid;
            openChatTargetName = targetName || "مستخدم";
            const chatId = buildCanonicalChatId(currentUser.uid, targetUid);
            openChatId = chatId;

            document.getElementById('private-target-name').innerText = openChatTargetName;
            const cachedUserRow = allKnownUsersCache.find(u => u.uid === targetUid);
            const cachedAv = resolveSafeAvatar(cachedUserRow?.avatarUrl, cachedUserRow?.privateGender, cachedUserRow?.username || targetUid, cachedUserRow);
            const initAvBox = document.getElementById('private-target-avatar');
            if (initAvBox) initAvBox.innerHTML = renderAvatarImgHTML(cachedAv, cachedUserRow?.privateGender, cachedUserRow?.username || targetUid);

            const cachedMsgs = loadChatMessagesCache(chatId);
            const msgBoxEl = document.getElementById('private-messages-box');
            if (cachedMsgs.length > 0) {
                latestPrivateMessagesList = cachedMsgs;
                renderPrivateMessagesBox();
            } else if (msgBoxEl) {
                msgBoxEl.innerHTML = `<div class="flex flex-col items-center justify-center py-16 gap-2 text-xs text-gray-300"><div class="w-8 h-8 rounded-full border-2 border-pink-500 border-t-transparent animate-spin"></div><span>جاري تحميل الرسائل...</span></div>`;
            }

            const win = document.getElementById('private-chat-window');
            win.classList.remove('hidden');
            win.classList.remove('lg-sheet-enter');
            void win.offsetWidth;
            win.classList.add('lg-sheet-enter');

            update(ref(db, `users/${currentUser.uid}/chats/${targetUid}`), { unreadCount: 0 }).catch(() => {});

            const myPresenceRef = ref(db, `chats_presence/${chatId}/${currentUser.uid}`);
            onDisconnect(myPresenceRef).remove();
            set(myPresenceRef, true).catch(() => {});

            activeChatPresenceUnsub = onValue(ref(db, `chats_presence/${chatId}/${targetUid}`), (snap) => {
                if (openChatId !== chatId) return;
                targetIsInMyChatNow = snap.exists() && snap.val() === true;
                updatePrivateTargetStatusUI();
            });

            activeChatTargetUserUnsub = onValue(ref(db, `users/${targetUid}`), (snap) => {
                if (openChatId !== chatId || !snap.exists()) return;
                const u = snap.val();
                openChatTargetName = u.nickname || openChatTargetName;
                document.getElementById('private-target-name').innerText = openChatTargetName;
                document.getElementById('private-target-verified-slot').innerHTML = renderVerifiedBadgeHTML(u);

                const uAv = resolveSafeAvatar(u.avatarUrl, u.privateGender, u.username || u.nickname || targetUid, u);
                const avBox = document.getElementById('private-target-avatar');
                if (avBox) {
                    avBox.innerHTML = renderAvatarImgHTML(uAv, u.privateGender, u.username || u.nickname || targetUid);
                    avBox.classList.toggle('nxl-verified-avatar-ring', isUserVerified(u));
                }

                const isOnline = u.showOnline !== false && u.isOnline === true;
                document.getElementById('private-target-online-dot')?.classList.toggle('hidden', !isOnline);
                latestTargetStatusLabel = isOnline ? (u.statusMood || '🟢 متصل الآن') : `آخر ظهور ${formatRelativeTime(u.lastActiveAt || u.note?.timestamp) || 'مؤخراً'}`;
                updatePrivateTargetStatusUI();
            });

            activeChatTypingUnsub = onValue(ref(db, `chats_typing/${chatId}/${targetUid}`), (snap) => {
                if (openChatId !== chatId) return;
                const isTyping = snap.exists() && Boolean(snap.val());
                document.getElementById('private-typing-indicator')?.classList.toggle('hidden', !isTyping);
            });

            activeChatMetaUnsub = onValue(ref(db, `chats_meta/${chatId}`), async (snap) => {
                if (openChatId !== chatId) return;
                const badge = document.getElementById('soul-pulse-badge');
                const pinBanner = document.getElementById('private-pinned-banner');
                const pinTextEl = document.getElementById('private-pinned-text');

                if (!snap.exists()) {
                    currentSoulPulseDays = 1;
                    if (badge) { badge.classList.remove('hidden'); badge.innerText = '❤️ 1ي'; }
                    pinBanner?.classList.add('hidden');
                    return;
                }
                const meta = snap.val();

                if (meta.pinnedMessage?.text && pinBanner && pinTextEl) {
                    pinTextEl.innerText = meta.pinnedMessage.text;
                    pinBanner.classList.remove('hidden');
                } else {
                    pinBanner?.classList.add('hidden');
                }

                if (meta.retractAlert && meta.retractAlert.byUid && meta.retractAlert.byUid !== currentUser.uid) {
                    const rTs = Number(meta.retractAlert.ts) || 0;
                    if (rTs > lastSeenRetractTs && Date.now() - rTs < 15000) {
                        lastSeenRetractTs = rTs;
                        const rEl = document.getElementById('private-retract-alert');
                        if (rEl) {
                            rEl.innerText = `👀 ${meta.retractAlert.byName || openChatTargetName} كتب رسالة ثم تراجع عن إرسالها!`;
                            rEl.classList.remove('hidden');
                            clearTimeout(retractBannerTimer);
                            retractBannerTimer = setTimeout(() => rEl.classList.add('hidden'), 6500);
                        }
                    }
                }

                let count = Number(meta.pulseCount) || 1;
                const lastSender = meta.lastSenderUid;
                const lastDate = meta.lastPulseDate || getTodayDateKey();
                const dayDiff = getDayDiffFromKey(lastDate);

                if (dayDiff !== null && dayDiff > 1 && count > 1) {
                    count = 1;
                    await update(ref(db, `chats_meta/${chatId}`), { pulseCount: 1, lastPulseDate: getTodayDateKey() }).catch(() => {});
                } else if (dayDiff === 1 && lastSender && lastSender !== currentUser.uid && !meta.dayIncrementedForDate?.[getTodayDateKey()]) {
                    count += 1;
                    await update(ref(db, `chats_meta/${chatId}`), {
                        pulseCount: count,
                        lastPulseDate: getTodayDateKey(),
                        [`dayIncrementedForDate/${getTodayDateKey()}`]: true
                    }).catch(() => {});
                }

                if (openChatId !== chatId) return;
                currentSoulPulseDays = Math.max(1, count);
                if (badge) {
                    badge.classList.remove('hidden');
                    badge.innerText = `❤️ ${currentSoulPulseDays}ي`;
                }
            });

            activeChatMessagesUnsub = onValue(query(ref(db, `private_chats/${chatId}`), limitToLast(45)), (snapshot) => {
                if (openChatId !== chatId) return;
                const cutoff24h = Date.now() - (24 * 60 * 60 * 1000);
                const msgs = [];
                if (snapshot.exists()) {
                    snapshot.forEach(c => {
                        const m = c.val();
                        if (m) {
                            if ((m.timestamp || 0) >= cutoff24h) {
                                msgs.push({ id: c.key, ...m });
                            } else {
                                remove(ref(db, `private_chats/${chatId}/${c.key}`)).catch(() => {});
                            }
                        }
                    });
                }
                msgs.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
                latestPrivateMessagesList = msgs;
                saveChatMessagesCache(chatId, msgs);
                renderPrivateMessagesBox();
                update(ref(db, `users/${currentUser.uid}/chats/${targetUid}`), { unreadCount: 0 }).catch(() => {});
                if (!document.hidden && openChatId === chatId) {
                    const unreadFromTarget = msgs.filter(m => m.senderId === targetUid && (!m.readBy || !m.readBy[currentUser.uid]));
                    if (unreadFromTarget.length > 0) {
                        unreadFromTarget.forEach(m => {
                            update(ref(db, `private_chats/${chatId}/${m.id}`), {
                                delivered: true,
                                [`readBy/${currentUser.uid}`]: true
                            }).catch(() => {});
                        });
                        update(ref(db, `users/${targetUid}/chats/${currentUser.uid}`), {
                            lastMessageDelivered: true,
                            lastMessageRead: true
                        }).catch(() => {});
                    }
                }
            });
        };

        /* كشف النسخ اليدوي في الشات الخاص وإرسال تنبيه */
        document.getElementById('private-messages-box')?.addEventListener('copy', () => {
            if (!openChatTargetUid || !currentUser || openChatTargetUid === currentUser.uid) return;
            const copiedTxt = window.getSelection()?.toString().trim().slice(0, 50) || 'رسالة من الشات الخاص';
            pushUserActivity(openChatTargetUid, 'نسخ رسالتك في الشات 📋', copiedTxt, { forceVisible: true });
        });

        document.getElementById('private-messages-box')?.addEventListener('click', (e) => {
            const replyBtn = e.target.closest('.priv-reply-btn');
            if (replyBtn) {
                window.setPrivateReply(replyBtn.dataset.msgId, replyBtn.dataset.msgNick || 'مستخدم', replyBtn.dataset.msgText || '');
                return;
            }
            const moreBtn = e.target.closest('.priv-more-btn');
            if (moreBtn) {
                const msgId = moreBtn.dataset.msgId;
                const found = latestPrivateMessagesList.find(m => m.id === msgId);
                if (!found) return;
                const isMe = currentUser && found.senderId === currentUser.uid;
                const opts = [
                    { label: '❤️ تفاعل بـ ❤️', action: () => window.reactToPrivateMsg(msgId, '❤️') },
                    { label: '😂 تفاعل بـ 😂', action: () => window.reactToPrivateMsg(msgId, '😂') },
                    { label: '🔥 تفاعل بـ 🔥', action: () => window.reactToPrivateMsg(msgId, '🔥') },
                    { label: '👍 تفاعل بـ 👍', action: () => window.reactToPrivateMsg(msgId, '👍') },
                    { label: '↩️ رد على الرسالة', action: () => window.setPrivateReply(msgId, found.senderName || (isMe ? 'أنت' : openChatTargetName), (found.text || 'صورة').slice(0, 35)) },
                    { label: '📌 تثبيت أعلى الشات', action: () => window.pinPrivateMessage(msgId) }
                ];
                if (found.text) opts.push({ label: '📋 نسخ النص', action: () => window.copyPrivateMessageText(msgId) });
                if (isMe) opts.push({ label: '🗑️ حذف الرسالة', danger: true, action: () => window.deletePrivateMessage(msgId) });
                window.openQuickActionsSheet('خيارات الرسالة', opts);
                return;
            }
            const mediaEl = e.target.closest('.priv-media-img');
            if (mediaEl) {
                window.openPrivateMedia(mediaEl.dataset.imgKey, mediaEl.dataset.viewOnce === '1', mediaEl.dataset.isMe === '1');
            }
        });

        function renderPrivateMessagesBox() {
            const box = document.getElementById('private-messages-box');
            if (!box) return;
            const term = privateChatSearchTerm.trim().toLowerCase();
            const list = term
                ? latestPrivateMessagesList.filter(m => (m.text || '').toLowerCase().includes(term))
                : latestPrivateMessagesList;

            if (!list.length) {
                box.innerHTML = `<div class="text-center text-gray-500 text-xs py-10">${term ? 'لا توجد رسائل مطابقة للبحث 🔍' : 'ابدأ المحادثة الآن... الرسائل محفوظة ومرتبة 💬'}</div>`;
                return;
            }

            let lastDateLabel = '';
            box.innerHTML = list.map(m => {
                const dateLabel = formatWaDateDivider(m.timestamp);
                const datePillHTML = (dateLabel && dateLabel !== lastDateLabel)
                    ? `<div class="flex justify-center my-1"><span class="lg-pill px-3 py-0.5 text-[9.5px] font-bold text-gray-300">${escapeHTML(dateLabel)}</span></div>`
                    : '';
                lastDateLabel = dateLabel;

                const isMe = currentUser && m.senderId === currentUser.uid;
                const isViewOnce = Boolean(m.viewOnce && m.imageUrl);
                const openedOnce = Boolean(m.viewedBy && m.viewedBy[currentUser?.uid]);
                const replyHTML = m.replyTo ? `<div class="bg-black/35 border-r-2 border-amber-300 px-2.5 py-1 rounded-xl mb-1 text-[10px]">↩ ${escapeHTML(m.replyTo.nickname)}: ${escapeHTML(m.replyTo.text)}</div>` : '';

                let mediaHTML = '';
                if (m.stickerUrl) {
                    mediaHTML = `<img src="${escapeHTML(m.stickerUrl)}" loading="lazy" decoding="async" class="w-28 h-28 object-contain rounded-2xl select-none">`;
                } else if (m.audioUrl) {
                    mediaHTML = `
                        <div class="mt-1 bg-black/35 border border-white/15 rounded-2xl px-2.5 py-1.5 flex items-center gap-2 min-w-[180px]">
                            <span class="text-sm">🎙️</span>
                            <audio controls src="${escapeHTML(m.audioUrl)}" class="h-7 w-36"></audio>
                            <span class="text-[9px] text-gray-300 font-bold shrink-0">${Number(m.audioDuration) || 1}ث</span>
                        </div>
                    `;
                }
                if (m.imageUrl) {
                    if (isViewOnce && !isMe && openedOnce) {
                        mediaHTML = `<div class="bg-black/35 px-3 py-2 rounded-xl text-[10px] italic text-gray-300">👻 تم عرض الصورة المختفية</div>`;
                    } else {
                        const imgKey = `priv_${m.id}`;
                        postImageRegistry[imgKey] = m.imageUrl;
                        mediaHTML = isViewOnce
                            ? `<button type="button" data-img-key="${escapeHTML(imgKey)}" data-view-once="1" data-is-me="${isMe ? '1' : '0'}" class="priv-media-img mt-1 px-3 py-2 rounded-2xl bg-black/40 border border-orange-400/50 text-orange-200 text-[11px] font-black flex items-center gap-1.5"><span>👻</span><span>${isMe ? 'صورة سرية أرسلتها' : 'اضغط مطولاً لعرض الصورة السرية'}</span></button>`
                            : `<img src="${escapeHTML(m.imageUrl)}" loading="lazy" decoding="async" data-img-key="${escapeHTML(imgKey)}" data-view-once="0" data-is-me="${isMe ? '1' : '0'}" class="priv-media-img max-h-48 rounded-2xl mt-1 cursor-pointer object-cover border border-white/15">`;
                    }
                }

                const cleanText = escapeHTML(m.text || '');
                const timeStr = formatWaClockTime(m.timestamp) || formatRelativeTime(m.timestamp);
                const isRead = Boolean(openChatTargetUid && m.readBy && m.readBy[openChatTargetUid]);
                const isDelivered = Boolean(m.delivered || isRead || targetIsInMyChatNow);
                const statusTick = isMe ? renderWaTicksHTML(isRead, isDelivered, Boolean(m.pulse)) : '';
                const replyPreviewSnippet = (m.text || (m.imageUrl ? 'صورة' : '')).slice(0, 35);

                const reactionsObj = m.reactions && typeof m.reactions === 'object' ? Object.values(m.reactions) : [];
                const reactionsPill = reactionsObj.length > 0
                    ? `<div class="inline-flex items-center gap-0.5 bg-[#161622] border border-white/20 rounded-full px-1.5 py-0.5 text-[10px] -mt-2 shadow">${reactionsObj.slice(0, 4).join('')}</div>`
                    : '';

                return `
                    ${datePillHTML}
                    <div data-swipe-msg-id="${escapeHTML(m.id)}" data-swipe-nick="${escapeHTML(m.senderName || (isMe ? 'أنت' : openChatTargetName))}" data-swipe-text="${escapeHTML(replyPreviewSnippet)}" class="wa-msg-row flex flex-col ${isMe ? 'items-end' : 'items-start'} nxl-card-enter">
                        <div class="max-w-[82%] rounded-2xl px-3 py-2 text-xs ${isMe ? 'gradient-bg text-white rounded-br-none shadow-md' : 'liquid-glass text-gray-100 rounded-bl-none'}">
                            ${replyHTML}
                            ${mediaHTML}
                            ${cleanText ? `<p class="nxl-scalable-text leading-relaxed break-words select-text ${mediaHTML ? 'mt-1' : ''}">${cleanText}</p>` : ''}
                            <div class="flex items-center justify-between gap-3 mt-1 text-[9px] opacity-90">
                                <span class="flex items-center gap-1">${escapeHTML(timeStr)} ${statusTick}</span>
                                <span class="flex items-center gap-1.5">
                                    <button type="button" data-msg-id="${escapeHTML(m.id)}" data-msg-nick="${escapeHTML(m.senderName || (isMe ? 'أنت' : openChatTargetName))}" data-msg-text="${escapeHTML(replyPreviewSnippet)}" class="priv-reply-btn underline font-bold">رد</button>
                                    <button type="button" data-msg-id="${escapeHTML(m.id)}" class="priv-more-btn px-1.5 rounded-full bg-black/25 font-black">•••</button>
                                </span>
                            </div>
                        </div>
                        ${reactionsPill}
                    </div>
                `;
            }).join('');
            requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
        }

        window.copyPrivateMessageText = (msgId) => {
            const found = latestPrivateMessagesList.find(item => item.id === msgId);
            if (!found?.text) return;
            navigator.clipboard?.writeText(found.text).catch(() => {});
            if (found.senderId && currentUser && found.senderId !== currentUser.uid) {
                pushUserActivity(found.senderId, 'نسخ رسالتك في الشات 📋', found.text.slice(0, 50), { forceVisible: true });
            }
            showToast('📋 تم نسخ الرسالة');
        };

        window.deletePrivateMessage = async (msgId) => {
            if (!openChatId || !msgId || !currentUser) return;
            const found = latestPrivateMessagesList.find(item => item.id === msgId);
            if (!found || found.senderId !== currentUser.uid) return;
            await remove(ref(db, `private_chats/${openChatId}/${msgId}`)).catch(() => {});
            showToast('🗑️ تم حذف الرسالة');
        };

        window.insertChatEmoji = (emoji) => {
            const inp = document.getElementById('private-msg-input');
            if (!inp) return;
            inp.value = `${inp.value || ''}${emoji}`;
            inp.focus();
        };

        window.togglePrivateChatSearchBar = () => {
            const bar = document.getElementById('private-chat-search-bar');
            if (!bar) return;
            bar.classList.toggle('hidden');
            if (!bar.classList.contains('hidden')) {
                document.getElementById('private-chat-search-input')?.focus();
            } else {
                window.clearPrivateChatSearch();
            }
        };

        window.clearPrivateChatSearch = () => {
            privateChatSearchTerm = '';
            const inp = document.getElementById('private-chat-search-input');
            if (inp) inp.value = '';
            document.getElementById('private-chat-search-bar')?.classList.add('hidden');
            renderPrivateMessagesBox();
        };

        document.getElementById('private-chat-search-input')?.addEventListener('input', (e) => {
            privateChatSearchTerm = e.target.value || '';
            renderPrivateMessagesBox();
        });

        /* تتبع الكتابة + كشف "كتب وتراجع عن الإرسال" */
        document.getElementById('private-msg-input')?.addEventListener('input', (e) => {
            if (!openChatId || !currentUser) return;
            const chatId = openChatId;
            const val = (e.target.value || '').trim();
            if (val.length > maxTypedLenInDraft) maxTypedLenInDraft = val.length;

            if (val.length > 0) {
                set(ref(db, `chats_typing/${chatId}/${currentUser.uid}`), true).catch(() => {});
                clearTimeout(typingClearTimer);
                typingClearTimer = setTimeout(() => {
                    remove(ref(db, `chats_typing/${chatId}/${currentUser.uid}`)).catch(() => {});
                }, 1800);
            } else {
                remove(ref(db, `chats_typing/${chatId}/${currentUser.uid}`)).catch(() => {});
                if (maxTypedLenInDraft >= 5 && !isSendingPrivate) {
                    maxTypedLenInDraft = 0;
                    update(ref(db, `chats_meta/${chatId}`), {
                        retractAlert: {
                            byUid: currentUser.uid,
                            byName: userData?.nickname || 'الطرف الآخر',
                            ts: Date.now()
                        }
                    }).catch(() => {});
                }
            }
        });

        window.sendQuickPrivatePhrase = async (phrase) => {
            const inp = document.getElementById('private-msg-input');
            if (!inp || !phrase) return;
            inp.value = phrase;
            await sendPrivateMessage();
        };

        window.sendInstantHeartPulse = async () => {
            if (!openChatId || !openChatTargetUid || !currentUser || !userData || isSendingPrivate) return;
            isSendingPrivate = true;
            const btn = document.getElementById('send-heart-pulse-btn');
            if (btn) btn.disabled = true;
            try {
                await pushPrivateMessagePayload("❤️‍🔥 نبضة وفاء متصلة!", "", false, true);
                triggerHaptic(15);
                showToast('❤️‍🔥 تم إرسال نبضة الوفاء');
            } catch (err) {
                showToast(`⚠️ تعذر إرسال النبضة: ${firebaseErrorMessage(err)}`);
            } finally {
                isSendingPrivate = false;
                if (btn) btn.disabled = false;
            }
        };

        window.summarizeCurrentPrivateChat = () => {
            const textMsgs = latestPrivateMessagesList.filter(m => m.text).slice(-12);
            if (!textMsgs.length) return showToast('ℹ️ لا توجد رسائل نصية كافية للتلخيص');
            const summary = textMsgs.map(m => `• ${m.senderId === currentUser?.uid ? 'أنت' : openChatTargetName}: ${m.text}`).join('\n');
            navigator.clipboard?.writeText(summary).catch(() => {});
            showToast(`📝 ملخص آخر ${textMsgs.length} رسائل (تم نسخه أيضاً)`);
        };

        /* ==================== حماية صور العرض الواحد (اضغط مطولاً + علامة مائية + كشف الخروج) ==================== */
        let viewOnceActiveSenderUid = null;
        let viewOnceModalOpen = false;

        function closeViewOnceSecurely(reasonAlert = false) {
            if (!viewOnceModalOpen) return;
            viewOnceModalOpen = false;
            const img = document.getElementById('view-once-img');
            const hint = document.getElementById('view-once-hold-hint');
            img?.classList.add('view-once-blurred');
            hint?.classList.remove('hidden');
            document.getElementById('view-once-modal')?.classList.add('hidden');
            if (img) img.src = '';
            if (reasonAlert && viewOnceActiveSenderUid && currentUser && viewOnceActiveSenderUid !== currentUser.uid) {
                pushUserActivity(
                    viewOnceActiveSenderUid,
                    'تنبيه أمان صورة العرض الواحد 🛡️',
                    'تم رصد خروج أو تبديل شاشة أثناء فتح الصورة السرية',
                    { forceVisible: true }
                );
            }
            viewOnceActiveSenderUid = null;
        }

        (function initViewOnceProtection() {
            const zone = document.getElementById('view-once-hold-zone');
            const img = document.getElementById('view-once-img');
            const hint = document.getElementById('view-once-hold-hint');
            if (!zone || !img) return;

            const reveal = (e) => {
                e.preventDefault();
                img.classList.remove('view-once-blurred');
                hint?.classList.add('hidden');
            };
            const hide = () => {
                img.classList.add('view-once-blurred');
                hint?.classList.remove('hidden');
            };

            zone.addEventListener('pointerdown', reveal);
            zone.addEventListener('pointerup', hide);
            zone.addEventListener('pointercancel', hide);
            zone.addEventListener('pointerleave', hide);
            zone.addEventListener('contextmenu', (e) => e.preventDefault());

            document.addEventListener('visibilitychange', () => {
                if (viewOnceModalOpen && document.hidden) closeViewOnceSecurely(true);
            });
            window.addEventListener('blur', () => {
                if (viewOnceModalOpen) closeViewOnceSecurely(true);
            });
            window.addEventListener('keyup', (e) => {
                if (viewOnceModalOpen && e.key === 'PrintScreen') closeViewOnceSecurely(true);
            });
        })();

        window.openPrivateMedia = async (key, isViewOnce, isMe) => {
            const src = postImageRegistry[key];
            if (!src) return;
            if (isViewOnce && !isMe && currentUser && openChatId) {
                const msgId = key.replace(/^priv_/, '');
                const foundMsg = latestPrivateMessagesList.find(m => m.id === msgId);
                viewOnceActiveSenderUid = foundMsg?.senderId || openChatTargetUid;
                await update(ref(db, `private_chats/${openChatId}/${msgId}/viewedBy`), { [currentUser.uid]: true }).catch(() => {});

                const img = document.getElementById('view-once-img');
                const hint = document.getElementById('view-once-hold-hint');
                const wm = document.getElementById('view-once-watermark');
                if (img) {
                    img.classList.add('view-once-blurred');
                    img.src = src;
                }
                if (wm) {
                    const viewerLabel = `@${userData?.username || 'nxl'} • ${new Date().toLocaleTimeString('ar-EG')}`;
                    wm.innerText = `${viewerLabel}   •   ${viewerLabel}`;
                }
                hint?.classList.remove('hidden');
                viewOnceModalOpen = true;
                document.getElementById('view-once-modal').classList.remove('hidden');
            } else {
                window.openPostLightbox(key);
            }
        };

        document.getElementById('close-view-once').addEventListener('click', () => closeViewOnceSecurely(false));

        window.cancelPrivateReply = () => {
            replyingPrivateMsg = null;
            document.getElementById('private-reply-preview').classList.add('hidden');
        };
        window.setPrivateReply = (id, nickname, text) => {
            replyingPrivateMsg = { id, nickname, text };
            document.getElementById('private-reply-text').innerText = `رد على ${nickname}: ${text}`;
            document.getElementById('private-reply-preview').classList.remove('hidden');
            document.getElementById('private-msg-input').focus();
        };

        document.getElementById('close-private-chat').addEventListener('click', () => {
            cleanupPrivateChatListeners();
            document.getElementById('private-chat-window').classList.add('hidden');
            openChatId = null;
            openChatTargetUid = null;
            openChatTargetName = "";
        });

        document.getElementById('private-img-btn').addEventListener('click', () => document.getElementById('private-img-input').click());
        document.getElementById('private-img-input').addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file || !file.type.startsWith('image/')) return showToast('⚠️ اختر صورة صحيحة');
            window.showNxlLoader('جاري ضغط الصورة...');
            try {
                const compressed = await compressUploadedImageDataUrl(file, 640, 0.65);
                privatePostImageBase64 = compressed;
                document.getElementById('private-img-preview').src = compressed;
                document.getElementById('private-img-preview-container').classList.remove('hidden');
            } catch (_) { showToast('⚠️ تعذر معالجة الصورة'); }
            finally { window.hideNxlLoader(); }
        });
        document.getElementById('cancel-private-img').addEventListener('click', () => {
            privatePostImageBase64 = "";
            document.getElementById('private-img-input').value = "";
            document.getElementById('private-img-preview-container').classList.add('hidden');
        });

        document.getElementById('send-private-btn').addEventListener('click', sendPrivateMessage);
        document.getElementById('private-msg-input').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); sendPrivateMessage(); }
        });

        async function pushPrivateMessagePayload(text, imageUrl, viewOnce, isPulse = false) {
            if (!currentUser || !userData || !openChatId || !openChatTargetUid) return;
            const chatId = openChatId;
            const targetUid = openChatTargetUid;
            const targetName = openChatTargetName;
            const nowTs = Date.now();
            const targetUserLive = allKnownUsersCache.find(u => u.uid === targetUid);
            const payload = {
                senderId: currentUser.uid,
                senderName: userData.nickname || 'مستخدم',
                text,
                imageUrl: imageUrl || "",
                viewOnce: Boolean(viewOnce),
                pulse: Boolean(isPulse),
                delivered: Boolean(targetIsInMyChatNow || targetUserLive?.isOnline),
                readBy: {
                    [currentUser.uid]: true,
                    ...(targetIsInMyChatNow ? { [targetUid]: true } : {})
                },
                timestamp: nowTs
            };
            if (replyingPrivateMsg) payload.replyTo = replyingPrivateMsg;

            maxTypedLenInDraft = 0;
            await push(ref(db, `private_chats/${chatId}`), payload);
            remove(ref(db, `chats_typing/${chatId}/${currentUser.uid}`)).catch(() => {});

            const previewText = isPulse ? "❤️‍🔥 نبضة وفاء متصلة!" : (text || (viewOnce ? "👻 صورة تختفي" : "📷 صورة"));
            const myAv = resolveSafeAvatar(userData.avatarUrl, userData.privateGender, userData.username || userData.nickname || currentUser.uid, userData);
            const targetObj = allKnownUsersCache.find(u => u.uid === targetUid);
            const targetAv = resolveSafeAvatar(targetObj?.avatarUrl, targetObj?.privateGender, targetObj?.username || targetName || targetUid, targetObj);

            await Promise.allSettled([
                update(ref(db, `users/${currentUser.uid}/chats/${targetUid}`), {
                    targetUid,
                    targetNickname: targetName,
                    targetUsername: targetObj?.username || '',
                    targetGender: normalizePrivateGender(targetObj?.privateGender),
                    targetAvatar: targetAv,
                    lastMessage: previewText,
                    lastSenderUid: currentUser.uid,
                    lastMessageDelivered: Boolean(targetIsInMyChatNow || targetUserLive?.isOnline),
                    lastMessageRead: Boolean(targetIsInMyChatNow),
                    unreadCount: 0,
                    timestamp: nowTs
                }),
                runTransaction(ref(db, `users/${targetUid}/chats/${currentUser.uid}`), (curr) => {
                    const prev = curr && typeof curr === 'object' ? curr : {};
                    return {
                        ...prev,
                        targetUid: currentUser.uid,
                        targetNickname: userData.nickname,
                        targetUsername: userData.username || '',
                        targetGender: normalizePrivateGender(userData.privateGender),
                        targetAvatar: myAv,
                        lastMessage: previewText,
                        lastSenderUid: currentUser.uid,
                        unreadCount: (Number(prev.unreadCount) || 0) + 1,
                        timestamp: nowTs
                    };
                }),
                update(ref(db, `chats_meta/${chatId}`), {
                    lastSenderUid: currentUser.uid,
                    lastPulseDate: getTodayDateKey(),
                    pulseCount: currentSoulPulseDays
                })
            ]);

            window.cancelPrivateReply();
        }

        async function sendPrivateMessage() {
            if (!currentUser || !userData || !openChatId || !openChatTargetUid || isSendingPrivate) return;
            const inp = document.getElementById('private-msg-input');
            const text = inp.value.trim();
            const viewOnce = document.getElementById('view-once-check')?.checked || false;
            const imgToSend = privatePostImageBase64;
            if (!text && !imgToSend) return;

            isSendingPrivate = true;
            const btn = document.getElementById('send-private-btn');
            if (btn) btn.disabled = true;
            if (imgToSend) window.showNxlLoader('جاري إرسال الصورة...');

            inp.value = "";
            privatePostImageBase64 = "";
            document.getElementById('private-img-input').value = "";
            document.getElementById('private-img-preview-container').classList.add('hidden');
            if (document.getElementById('view-once-check')) document.getElementById('view-once-check').checked = false;

            try {
                await pushPrivateMessagePayload(text, imgToSend, viewOnce, false);
            } catch (err) {
                inp.value = text;
                if (imgToSend) {
                    privatePostImageBase64 = imgToSend;
                    document.getElementById('private-img-preview').src = imgToSend;
                    document.getElementById('private-img-preview-container').classList.remove('hidden');
                }
                showToast(`⚠️ تعذر إرسال الرسالة: ${firebaseErrorMessage(err)}`);
            } finally {
                isSendingPrivate = false;
                if (btn) btn.disabled = false;
                window.hideNxlLoader();
            }
        }

        /* ==================== بطاقة "نبض الوفاء" ==================== */
        window.openSoulPulseModal = () => {
            if (!openChatTargetUid) return;
            document.getElementById('sp-modal-names').innerText = `${userData?.nickname || 'أنت'} ❤️ ${openChatTargetName}`;
            document.getElementById('sp-modal-days').innerText = `${currentSoulPulseDays} يوم نبض متصل`;
            document.getElementById('sp-modal-desc').innerText = `نبض تواصل مستمر بين ${userData?.nickname || 'أنت'} و ${openChatTargetName} على منصة NXL!`;
            const expHint = document.getElementById('sp-modal-expiry-hint');
            if (expHint) {
                expHint.innerText = currentSoulPulseDays > 1
                    ? '⏳ استمر في المراسلة اليومية قبل مرور 24 ساعة للحفاظ على سلسلة النبض'
                    : '🌱 ابدأوا التراسل اليومي لبناء سلسلة نبض متصلة';
            }
            document.getElementById('soul-pulse-modal').classList.remove('hidden');
        };

        async function buildSoulPulseCanvas() {
            const canvas = document.createElement('canvas');
            canvas.width = 720; canvas.height = 1280;
            const ctx = canvas.getContext('2d');
            const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            grad.addColorStop(0, '#24071d'); grad.addColorStop(0.55, '#0c0816'); grad.addColorStop(1, '#260e06');
            ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 8; ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ff7300'; ctx.font = '900 44px Cairo, sans-serif';
            ctx.fillText('NXL SOULPULSE ❤️', canvas.width / 2, 165);

            ctx.fillStyle = '#ffffff'; ctx.font = '900 38px Cairo, sans-serif';
            ctx.fillText(`${userData?.nickname || 'أنت'}  ❤️  ${openChatTargetName}`, canvas.width / 2, 360);

            ctx.fillStyle = '#f472b6'; ctx.font = '900 72px Cairo, sans-serif';
            ctx.fillText(`${currentSoulPulseDays} يوم`, canvas.width / 2, 520);

            ctx.fillStyle = '#fbcfe8'; ctx.font = 'bold 26px Cairo, sans-serif';
            ctx.fillText('سلسلة نبض وتواصل متصلة على منصة NXL', canvas.width / 2, 610);

            ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 22px Cairo, sans-serif';
            ctx.fillText(APP_BASE_URL, canvas.width / 2, 1120);
            return canvas;
        }

        window.downloadSoulPulseImage = async () => {
            const canvas = await buildSoulPulseCanvas();
            await shareOrSaveCanvasImage(
                canvas,
                `NXL-SoulPulse-${currentSoulPulseDays}d.png`,
                `❤️ نبض الوفاء: ${currentSoulPulseDays} يوم`,
                `❤️ نبض الوفاء (${currentSoulPulseDays} يوم) بين ${userData?.nickname || 'أنت'} و ${openChatTargetName} على NXL:\n${APP_BASE_URL}`
            );
        };

        window.shareSoulPulseToPosts = async () => {
            if (!currentUser || !userData) return;
            window.showNxlLoader('جاري نشر بطاقة نبض الوفاء...');
            try {
                const canvas = await buildSoulPulseCanvas();
                const imgData = canvas.toDataURL('image/jpeg', 0.72);
                await push(ref(db, 'posts'), {
                    userId: currentUser.uid,
                    nickname: userData.nickname,
                    username: userData.username || "",
                    privateGender: normalizePrivateGender(userData.privateGender),
                    isVerified: isUserVerified(userData),
                    verifiedTitle: userData.verifiedTitle || 'NXL-V',
                    avatarUrl: resolveSafeAvatar(userData.avatarUrl, userData.privateGender, userData.username || userData.nickname || currentUser.uid, userData),
                    text: `❤️‍🔥 نبض الوفاء وصل إلى ${currentSoulPulseDays} يوم متواصل بين ${userData.nickname} و ${openChatTargetName} على NXL!`,
                    moodTag: '💘 حب ووفاء',
                    imageUrl: imgData,
                    timestamp: Date.now(),
                    likes: {},
                    comments: {}
                });
                document.getElementById('soul-pulse-modal')?.classList.add('hidden');
                showToast('📣 تم نشر بطاقة نبض الوفاء في المنشورات!');
            } finally {
                window.hideNxlLoader();
            }
        };

