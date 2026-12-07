/* NXL js/17-finish.js — split from the original single-file Nxl.html
   (JS lines 10909-11600). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 60. نظام الحفاظ على الأداء وتنظيف الذاكرة | 61. حاسبة العمر والبرج الفلكي | 62. إغلاق النوافذ السريع بزر Escape | 63. محرك البحث الذكي عن الأغاني (iTunes + Deezer JSONP) */
        /* ==================== 60. نظام الحفاظ على الأداء وتنظيف الذاكرة ==================== */
        (function initNxlPerformanceGuard() {
            document.addEventListener('visibilitychange', () => {
                if (document.hidden) {
                    stopGlobalNxlMusicPlayer();
                    isRadioPlaying = false;
                } else if (currentUser && navigator.onLine) {
                    refreshNotifyPromptBar();
                    updateCuriosityAndMysteryUI();
                }
            });
            window.addEventListener('pagehide', () => {
                stopGlobalNxlMusicPlayer();
                isRadioPlaying = false;
            });
            window.addEventListener('beforeunload', () => {
                flushProfileViewDuration();
                window.stopAmbientMood();
            });
        })();


        /* ==================== 61. حاسبة العمر والبرج الفلكي ==================== */
        let latestZodiacInfo = null;

        function getZodiacSign(day, month) {
            if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return { sign: '♈ برج الحمل', vibe: 'قيادي، شجاع، وطاقتك عالية 🔥' };
            if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return { sign: '♉ برج الثور', vibe: 'عملي، مخلص، وبتحب الاستقرار 🌿' };
            if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return { sign: '♊ برج الجوزاء', vibe: 'ذكي، اجتماعي، ودمك خفيف ⚡' };
            if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return { sign: '♋ برج السرطان', vibe: 'حنون، حساس، وأصيل مع أصحابك 🌙' };
            if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return { sign: '♌ برج الأسد', vibe: 'كاريزما عالية، كريم، ومحبوب 👑' };
            if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return { sign: '♍ برج العذراء', vibe: 'دقيق، مرتب، وبتفهم التفاصيل 💎' };
            if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return { sign: '♎ برج الميزان', vibe: 'دبلوماسي، أنيق، وبتحب العدل ⚖️' };
            if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return { sign: '♏ برج العقرب', vibe: 'غامض، قوي، ومشاعرك عميقة 🕵️' };
            if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return { sign: '♐ برج القوس', vibe: 'متفائل، مغامر، وبتحب الحرية 🚀' };
            if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return { sign: '♑ برج الجدي', vibe: 'طموح، صبور، وقد المسؤولية 🏆' };
            if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return { sign: '♒ برج الدلو', vibe: 'مبدع، مستقل، وأفكارك سابقة عصرك 💡' };
            return { sign: '♓ برج الحوت', vibe: 'حالم، رومانسي، وقلبك طيب 🌊' };
        }

        window.calculateAgeAndZodiac = () => {
            const val = document.getElementById('zodiac-dob-input')?.value;
            if (!val) return showToast('⚠️ اختر تاريخ ميلادك أولاً');
            const dob = new Date(val);
            const now = new Date();
            if (dob >= now) return showToast('⚠️ اختر تاريخاً صحيحاً في الماضي');

            let years = now.getFullYear() - dob.getFullYear();
            let months = now.getMonth() - dob.getMonth();
            let days = now.getDate() - dob.getDate();
            if (days < 0) {
                months--;
                days += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
            }
            if (months < 0) {
                years--;
                months += 12;
            }
            const z = getZodiacSign(dob.getDate(), dob.getMonth() + 1);
            const ageStr = `عمرك: ${years} سنة و ${months} شهر و ${days} يوم`;
            latestZodiacInfo = { ...z, ageStr };

            document.getElementById('zodiac-sign-label').innerText = z.sign;
            document.getElementById('zodiac-age-label').innerText = ageStr;
            document.getElementById('zodiac-vibe-label').innerText = z.vibe;
            document.getElementById('zodiac-result-box')?.classList.remove('hidden');
        };

        window.shareZodiacStoryCard = async () => {
            if (!latestZodiacInfo) return;
            const canvas = document.createElement('canvas');
            canvas.width = 720;
            canvas.height = 1280;
            const ctx = canvas.getContext('2d');
            const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            grad.addColorStop(0, '#180828');
            grad.addColorStop(0.5, '#090912');
            grad.addColorStop(1, '#260a1e');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = '#a855f7';
            ctx.lineWidth = 8;
            ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
            ctx.textAlign = 'center';
            ctx.fillStyle = '#e879f9';
            ctx.font = '900 44px Cairo, sans-serif';
            ctx.fillText(latestZodiacInfo.sign, canvas.width / 2, 260);
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 32px Cairo, sans-serif';
            ctx.fillText(userData?.nickname || 'بطل NXL', canvas.width / 2, 360);
            ctx.fillStyle = '#fbbf24';
            ctx.font = 'bold 28px Cairo, sans-serif';
            ctx.fillText(latestZodiacInfo.ageStr, canvas.width / 2, 480);
            ctx.fillStyle = '#f9a8d4';
            ctx.font = 'bold 28px Cairo, sans-serif';
            wrapCanvasText(ctx, latestZodiacInfo.vibe, canvas.width / 2, 600, canvas.width - 110, 42);
            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 22px Cairo, sans-serif';
            ctx.fillText(APP_BASE_URL, canvas.width / 2, 1130);
            await shareOrSaveCanvasImage(canvas, `NXL-Zodiac-${Date.now()}.png`, latestZodiacInfo.sign, `${latestZodiacInfo.sign}
${latestZodiacInfo.vibe}
${APP_BASE_URL}`);
        };


        /* ==================== 62. إغلاق النوافذ السريع بزر Escape ==================== */
        (function initEscapeModalCloser() {
            const modalIds = [
                'settings-drawer-backdrop',
                'profile-radar-modal',
                'quick-actions-sheet',
                'wallet-modal',
                'activity-modal',
                'soul-pulse-modal',
                'reflex-game-modal',
                'confessions-modal',
                'direct-confess-modal',
                'post-lightbox-modal',
                'user-modal',
                'nxl-ai-panel',
                'story-creator-modal',
                'spin-wheel-modal',
                'fortune-aura-modal',
                'cosmetics-shop-modal',
                'ambient-radio-modal',
                'secret-vault-modal',
                'friend-quiz-play-modal',
                'chat-quotes-modal',
                'nxl-music-picker-modal',
                'note-bubble-modal'
            ];
            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                modalIds.forEach(id => {
                    const el = document.getElementById(id);
                    if (el && !el.classList.contains('hidden')) {
                        el.classList.add('hidden');
                    }
                });
                window.closeStoryViewer();
                window.closeConfessionThreadModal();
            });
        })();

        /* ==================== 63. محرك البحث الذكي عن الأغاني (iTunes + Deezer JSONP) ==================== */
        let selectedPostMusic = null;
        let selectedStoryMusic = null;
        let selectedNoteMusic = null;
        let activeMusicPickerTarget = 'post';
        let musicSearchResultsCache = [];
        let musicSearchDebounceTimer = null;
        let activePlayingMusicKey = null;
        const nxlMusicRegistry = {};
        const globalMusicAudioEl = document.getElementById('nxl-global-music-player');

        function nxlJsonpRequest(url, timeoutMs = 8000) {
            return new Promise((resolve, reject) => {
                const cbName = 'nxlMusicCb_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
                const script = document.createElement('script');
                let done = false;
                const cleanup = () => {
                    if (script.parentNode) script.parentNode.removeChild(script);
                    try { delete window[cbName]; } catch (_) { window[cbName] = undefined; }
                };
                const timer = setTimeout(() => {
                    if (done) return;
                    done = true; cleanup(); reject(new Error('timeout'));
                }, timeoutMs);
                window[cbName] = (data) => {
                    if (done) return;
                    done = true; clearTimeout(timer); cleanup(); resolve(data);
                };
                script.onerror = () => {
                    if (done) return;
                    done = true; clearTimeout(timer); cleanup(); reject(new Error('error'));
                };
                script.src = `${url}${url.includes('?') ? '&' : '?'}callback=${cbName}`;
                document.head.appendChild(script);
            });
        }

        function stopGlobalNxlMusicPlayer() {
            if (!globalMusicAudioEl) return;
            try { globalMusicAudioEl.pause(); globalMusicAudioEl.currentTime = 0; } catch (_) {}
            if (activePlayingMusicKey) {
                const oldIcon = document.getElementById(`music-play-icon-${activePlayingMusicKey}`);
                if (oldIcon) oldIcon.innerText = '🔇';
            }
            activePlayingMusicKey = null;
            const mBtn = document.getElementById('sv-music-mute-btn');
            if (mBtn) mBtn.innerText = '🔇';
        }

        globalMusicAudioEl?.addEventListener('ended', () => {
            if (isRadioPlaying && activePlayingMusicKey === 'nxl_radio') {
                window.nextRadioTrack();
            } else {
                stopGlobalNxlMusicPlayer();
            }
        });

        let postAudioVisibilityObserver = null;
        function observePostMusicVisibility() {
            const feed = document.getElementById('home-posts-feed');
            if (!feed || !('IntersectionObserver' in window)) return;
            if (postAudioVisibilityObserver) postAudioVisibilityObserver.disconnect();
            postAudioVisibilityObserver = new IntersectionObserver((entries) => {
                if (!activePlayingMusicKey || !String(activePlayingMusicKey).startsWith('post_')) return;
                const activePostId = String(activePlayingMusicKey).slice(5);
                for (const entry of entries) {
                    if (entry.target?.dataset?.postId === activePostId && (!entry.isIntersecting || entry.intersectionRatio < 0.25)) {
                        stopGlobalNxlMusicPlayer();
                        break;
                    }
                }
            }, { root: document.getElementById('nxl-main-container'), threshold: [0, 0.25] });
            feed.querySelectorAll('article[data-post-id]').forEach(el => postAudioVisibilityObserver.observe(el));
        }

        window.toggleInlineMusicPlay = (key, silentOnBlock = false) => {
            const track = nxlMusicRegistry[key];
            if (!track || !track.previewUrl || !globalMusicAudioEl) return;
            unlockNxlAudio();
            if (activePlayingMusicKey === key && !globalMusicAudioEl.paused) {
                stopGlobalNxlMusicPlayer();
                return;
            }
            stopGlobalNxlMusicPlayer();
            activePlayingMusicKey = key;
            const iconEl = document.getElementById(`music-play-icon-${key}`);
            if (iconEl) iconEl.innerText = '⏳';
            globalMusicAudioEl.src = track.previewUrl;
            globalMusicAudioEl.play().then(() => {
                if (activePlayingMusicKey === key && iconEl) iconEl.innerText = '🔊';
            }).catch((err) => {
                if (err?.name === 'AbortError') return;
                if (!globalMusicAudioEl.paused) {
                    if (activePlayingMusicKey === key && iconEl) iconEl.innerText = '🔊';
                    return;
                }
                if (iconEl) iconEl.innerText = '🔇';
                if (!silentOnBlock) showToast('اضغط مرة أخرى لتشغيل الصوت');
            });
        };

        function renderPostMusicBarHTML(postId, music, overlayOnImage = false) {
            const key = `post_${postId}`;
            nxlMusicRegistry[key] = music;
            if (overlayOnImage) {
                return `
                    <button type="button" onclick="event.stopPropagation(); window.toggleInlineMusicPlay('${escapeHTML(key)}')" title="${escapeHTML(music.title || 'تشغيل الأغنية')}" class="absolute bottom-2.5 left-2.5 w-8 h-8 rounded-full bg-black/65 backdrop-blur-md border border-white/30 text-white text-xs flex items-center justify-center shadow-lg z-10">
                        <span id="music-play-icon-${escapeHTML(key)}">🔇</span>
                    </button>
                `;
            }
            return `
                <div onclick="event.stopPropagation()" class="mt-2 inline-flex items-center gap-2 bg-black/40 border border-white/15 rounded-full pl-3 pr-1.5 py-1">
                    <button type="button" onclick="event.stopPropagation(); window.toggleInlineMusicPlay('${escapeHTML(key)}')" class="w-6 h-6 rounded-full gradient-bg text-white text-[10px] flex items-center justify-center shrink-0">
                        <span id="music-play-icon-${escapeHTML(key)}">🔇</span>
                    </button>
                    <span class="text-[10px] font-bold text-gray-200 truncate max-w-[180px]">🎵 ${escapeHTML(music.title || '')}</span>
                </div>
            `;
        }

        function setupStoryViewerMusic(music) {
            const muteBtn = document.getElementById('sv-music-mute-btn');
            stopGlobalNxlMusicPlayer();
            if (!music || !music.previewUrl) {
                muteBtn?.classList.add('hidden');
                return;
            }
            muteBtn?.classList.remove('hidden');
            if (globalMusicAudioEl) {
                activePlayingMusicKey = 'story_active';
                globalMusicAudioEl.src = music.previewUrl;
                globalMusicAudioEl.play().then(() => {
                    if (muteBtn) muteBtn.innerText = '🔊';
                }).catch(() => {
                    if (muteBtn) muteBtn.innerText = '🔇';
                });
            }
        }

        window.toggleStoryMusicMute = () => {
            if (!globalMusicAudioEl) return;
            const muteBtn = document.getElementById('sv-music-mute-btn');
            if (globalMusicAudioEl.paused) {
                globalMusicAudioEl.play().then(() => {
                    if (muteBtn) muteBtn.innerText = '🔊';
                }).catch(() => {});
            } else {
                globalMusicAudioEl.pause();
                if (muteBtn) muteBtn.innerText = '🔇';
            }
        };

        function getRecentNxlTracks() {
            try {
                const raw = localStorage.getItem('nxl_recent_music');
                const arr = raw ? JSON.parse(raw) : [];
                return Array.isArray(arr) ? arr : [];
            } catch (_) { return []; }
        }

        function saveRecentNxlTrack(track) {
            const list = getRecentNxlTracks().filter(t => t.id !== track.id);
            list.unshift(track);
            try { localStorage.setItem('nxl_recent_music', JSON.stringify(list.slice(0, 6))); } catch (_) {}
        }

        function renderRecentMusicChips() {
            const box = document.getElementById('nxl-music-recent-box');
            const chips = document.getElementById('nxl-music-recent-chips');
            if (!box || !chips) return;
            const recents = getRecentNxlTracks();
            if (!recents.length) {
                box.classList.add('hidden');
                return;
            }
            box.classList.remove('hidden');
            chips.innerHTML = recents.map((t, i) => `
                <button type="button" onclick="window.pickRecentNxlTrack(${i})" class="lg-pill px-2.5 py-1 flex items-center gap-1.5 text-[10px] text-white shrink-0">
                    <img src="${escapeHTML(t.cover || '')}" class="w-4 h-4 rounded-full object-cover">
                    <span class="max-w-[90px] truncate font-bold">${escapeHTML(t.title)}</span>
                </button>
            `).join('');
        }

        window.pickRecentNxlTrack = (idx) => {
            const recents = getRecentNxlTracks();
            if (recents[idx]) applyPickedNxlMusic(recents[idx]);
        };

        window.openNxlMusicPicker = (target = 'post') => {
            activeMusicPickerTarget = target;
            renderRecentMusicChips();
            const inp = document.getElementById('nxl-music-search-input');
            if (inp) inp.value = '';
            document.getElementById('nxl-music-picker-modal')?.classList.remove('hidden');
            if (!musicSearchResultsCache.length) {
                performSmartMusicSearch('أغاني مصرية جديدة');
            }
        };

        window.closeNxlMusicPicker = () => {
            stopGlobalNxlMusicPlayer();
            document.getElementById('nxl-music-picker-modal')?.classList.add('hidden');
        };

        window.clearSelectedMusic = (target) => {
            if (target === 'post') {
                selectedPostMusic = null;
                document.getElementById('post-music-preview')?.classList.add('hidden');
            } else if (target === 'story') {
                selectedStoryMusic = null;
                document.getElementById('story-music-preview')?.classList.add('hidden');
            } else if (target === 'note') {
                selectedNoteMusic = null;
                document.getElementById('note-music-preview')?.classList.add('hidden');
            }
        };

        function applyPickedNxlMusic(track) {
            saveRecentNxlTrack(track);
            if (activeMusicPickerTarget === 'post') {
                selectedPostMusic = track;
                document.getElementById('post-music-cover').src = track.cover || '';
                document.getElementById('post-music-title').innerText = track.title || '';
                document.getElementById('post-music-artist').innerText = track.artist || '';
                document.getElementById('post-music-preview')?.classList.remove('hidden');
            } else if (activeMusicPickerTarget === 'story') {
                selectedStoryMusic = track;
                document.getElementById('story-music-cover').src = track.cover || '';
                document.getElementById('story-music-title').innerText = track.title || '';
                document.getElementById('story-music-artist').innerText = track.artist || '';
                document.getElementById('story-music-preview')?.classList.remove('hidden');
            } else if (activeMusicPickerTarget === 'note') {
                selectedNoteMusic = track;
                document.getElementById('note-music-label').innerText = `🎵 ${track.title} — ${track.artist}`;
                document.getElementById('note-music-preview')?.classList.remove('hidden');
            }
            window.closeNxlMusicPicker();
            showToast(`🎵 تم اختيار: ${track.title}`);
        }

        window.selectNxlMusicResult = (idx) => {
            const track = musicSearchResultsCache[idx];
            if (track) applyPickedNxlMusic(track);
        };

        window.previewNxlMusicResult = (idx) => {
            const track = musicSearchResultsCache[idx];
            if (!track) return;
            const key = `picker_${idx}`;
            nxlMusicRegistry[key] = track;
            window.toggleInlineMusicPlay(key);
        };

        window.quickNxlMusicSearch = (term) => {
            const inp = document.getElementById('nxl-music-search-input');
            if (inp) inp.value = term;
            performSmartMusicSearch(term);
        };

        let musicSearchSortMode = 'popular';
        let lastMusicSearchTerm = '';

        window.setMusicSearchSort = (mode) => {
            musicSearchSortMode = mode === 'newest' ? 'newest' : 'popular';
            const popBtn = document.getElementById('music-sort-popular');
            const newBtn = document.getElementById('music-sort-newest');
            if (popBtn) popBtn.className = musicSearchSortMode === 'popular' ? 'py-1 rounded-full gradient-bg text-white' : 'py-1 rounded-full text-gray-300';
            if (newBtn) newBtn.className = musicSearchSortMode === 'newest' ? 'py-1 rounded-full gradient-bg text-white' : 'py-1 rounded-full text-gray-300';
            renderSortedMusicResults();
        };

        function renderSortedMusicResults() {
            const listEl = document.getElementById('nxl-music-results-list');
            if (!listEl) return;
            let list = [...(musicSearchResultsCache || [])];
            if (musicSearchSortMode === 'newest') {
                list.sort((a, b) => (b.releaseTs || 0) - (a.releaseTs || 0));
            } else {
                list.sort((a, b) => (a.origRank || 0) - (b.origRank || 0));
            }
            musicSearchResultsCache = list;
            if (!list.length) {
                listEl.innerHTML = `<div class="text-center py-10 text-gray-400 text-xs">مفيش نتايج بالاسم ده، جرب تكتب كلمة تانية أو اسم المطرب</div>`;
                return;
            }
            listEl.innerHTML = list.map((t, idx) => `
                <div class="bg-black/35 border border-white/10 rounded-2xl p-2 flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0 flex-1">
                        <img src="${escapeHTML(t.cover)}" loading="lazy" decoding="async" class="w-10 h-10 rounded-xl object-cover shrink-0 border border-white/15">
                        <div class="min-w-0">
                            <div class="text-xs font-black text-white truncate">${escapeHTML(t.title)}</div>
                            <div class="text-[10px] text-gray-400 truncate">${escapeHTML(t.artist)}${t.year ? ` • ${t.year}` : ''}</div>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button" onclick="window.previewNxlMusicResult(${idx})" class="lg-circle w-8 h-8 text-xs text-white">
                            <span id="music-play-icon-picker_${idx}">🔇</span>
                        </button>
                        <button type="button" onclick="window.selectNxlMusicResult(${idx})" class="gradient-bg px-3 py-1.5 rounded-full text-[10px] font-black text-white">اختيار</button>
                    </div>
                </div>
            `).join('');
        }

        async function performSmartMusicSearch(term) {
            const listEl = document.getElementById('nxl-music-results-list');
            if (!listEl) return;
            const cleanTerm = String(term || '').trim();
            if (!cleanTerm) return;
            lastMusicSearchTerm = cleanTerm;
            const country = document.getElementById('nxl-music-country')?.value || 'EG';
            const cacheKey = `nxl_ms_${country}_${cleanTerm.toLowerCase()}`;

            try {
                const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
                if (cached && Array.isArray(cached.tracks) && (Date.now() - cached.ts) < 1800000) {
                    musicSearchResultsCache = cached.tracks;
                    renderSortedMusicResults();
                    return;
                }
            } catch (_) {}

            listEl.innerHTML = `<div class="text-center py-10 text-pink-300 text-xs font-bold">⏳ جاري البحث عن «${escapeHTML(cleanTerm)}»...</div>`;

            let tracks = [];
            try {
                const itunesUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(cleanTerm)}&media=music&entity=song&limit=25&country=${encodeURIComponent(country)}`;
                const data = await nxlJsonpRequest(itunesUrl);
                tracks = (data.results || []).filter(t => t.previewUrl).map((t, i) => {
                    const rTs = Date.parse(t.releaseDate || '') || 0;
                    const yr = t.releaseDate ? String(t.releaseDate).slice(0, 4) : '';
                    return {
                        id: String(t.trackId),
                        title: t.trackName,
                        artist: t.artistName,
                        cover: (t.artworkUrl100 || t.artworkUrl60 || '').replace('100x100', '300x300'),
                        previewUrl: t.previewUrl,
                        releaseTs: rTs,
                        year: yr,
                        origRank: i
                    };
                });
            } catch (_) {
                try {
                    const deezerUrl = `https://api.deezer.com/search?q=${encodeURIComponent(cleanTerm)}&limit=25&output=jsonp`;
                    const dData = await nxlJsonpRequest(deezerUrl);
                    tracks = (dData.data || []).filter(t => t.preview).map((t, i) => ({
                        id: String(t.id),
                        title: t.title,
                        artist: t.artist?.name || '',
                        cover: t.album?.cover_medium || t.album?.cover || '',
                        previewUrl: t.preview,
                        releaseTs: Number(t.rank) || 0,
                        year: '',
                        origRank: i
                    }));
                } catch (__) {
                    try {
                        const res = await fetch(itunesUrl);
                        const fData = await res.json();
                        tracks = (fData.results || []).filter(t => t.previewUrl).map((t, i) => {
                            const rTs = Date.parse(t.releaseDate || '') || 0;
                            const yr = t.releaseDate ? String(t.releaseDate).slice(0, 4) : '';
                            return {
                                id: String(t.trackId),
                                title: t.trackName,
                                artist: t.artistName,
                                cover: (t.artworkUrl100 || t.artworkUrl60 || '').replace('100x100', '300x300'),
                                previewUrl: t.previewUrl,
                                releaseTs: rTs,
                                year: yr,
                                origRank: i
                            };
                        });
                    } catch (___) {
                        listEl.innerHTML = `<div class="text-center py-10 text-rose-400 text-xs">تعذر الاتصال بمكتبة الأغاني — تأكد من الإنترنت وجرب تاني</div>`;
                        return;
                    }
                }
            }

            try {
                if (tracks.length) localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), tracks }));
            } catch (_) {}

            musicSearchResultsCache = tracks;
            renderSortedMusicResults();
        }

        document.getElementById('nxl-music-search-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            clearTimeout(musicSearchDebounceTimer);
            const q = document.getElementById('nxl-music-search-input')?.value.trim();
            if (q) performSmartMusicSearch(q);
        });

        document.getElementById('nxl-music-search-input')?.addEventListener('input', (e) => {
            const q = (e.target.value || '').trim();
            clearTimeout(musicSearchDebounceTimer);
            if (q.length >= 2) {
                musicSearchDebounceTimer = setTimeout(() => performSmartMusicSearch(q), 550);
            }
        });

        window.openHomeCreateSheet = () => {
            document.getElementById('home-create-sheet')?.classList.remove('hidden');
        };
        window.openPostComposerModal = () => {
            document.getElementById('post-composer-modal')?.classList.remove('hidden');
            setTimeout(() => document.getElementById('post-input')?.focus(), 80);
        };
        window.toggleHomeSearchBar = () => {
            const wrap = document.getElementById('home-search-wrap');
            if (!wrap) return;
            wrap.classList.toggle('hidden');
            if (!wrap.classList.contains('hidden')) document.getElementById('feed-search-input')?.focus();
        };
        window.openExploreDailyHubModal = () => {
            document.getElementById('explore-daily-hub-modal')?.classList.remove('hidden');
        };
        window.openExploreSuggestedModal = () => {
            if (typeof window.refreshSuggestedFriends === 'function') window.refreshSuggestedFriends();
            document.getElementById('explore-suggested-modal')?.classList.remove('hidden');
        };
        window.toggleChatsPanel = (panel) => {
            const map = {
                note: 'chats-note-composer-box',
                search: 'chats-search-user-box',
                filter: 'chats-filter-box'
            };
            Object.entries(map).forEach(([k, id]) => {
                const el = document.getElementById(id);
                if (!el) return;
                if (k === panel) el.classList.toggle('hidden');
                else el.classList.add('hidden');
            });
            if (panel === 'note') setTimeout(() => document.getElementById('my-note-input')?.focus(), 60);
            if (panel === 'search') setTimeout(() => document.getElementById('search-username-input')?.focus(), 60);
        };
        window.toggleProfileSubPanel = (key) => {
            const target = document.getElementById(`profile-sub-${key}`);
            if (target) target.classList.toggle('hidden');
        };

        // ميزة جديدة 1: صانع بطاقة الاقتباس
        let selectedQuoteCardBg = 'linear-gradient(135deg,#ff2a85,#ff7300)';
        const QUOTE_PRESETS = [
            "اللي جاي أحلى بكتير من اللي فات ✨",
            "خليك دايماً النسخة اللي تفتخر بيها 🔥",
            "الهدوء قوة، واللي فاهمك هيفهم سكوتك 🌙",
            "ابدأ باللي معاك دلوقتي، الباقي هييجي في الطريق 🚀",
            "وجود الناس الصح بيخلي اليوم كله يفرق 💛"
        ];
        window.openQuoteCardModal = () => {
            const authEl = document.getElementById('quote-card-preview-author');
            if (authEl) authEl.innerText = userData?.username ? `@${userData.username}` : '@NXL';
            window.updateQuoteCardPreview();
            document.getElementById('quote-card-modal')?.classList.remove('hidden');
        };
        window.updateQuoteCardPreview = () => {
            const txt = (document.getElementById('quote-card-input')?.value || '').trim();
            const prev = document.getElementById('quote-card-preview-text');
            if (prev) prev.innerText = txt || 'اكتب جملتك أو اختر اقتباس جاهز...';
        };
        window.setQuoteCardBg = (bg) => {
            selectedQuoteCardBg = bg;
            const box = document.getElementById('quote-card-preview');
            if (box) box.style.background = bg;
        };
        window.randomQuotePreset = () => {
            const q = QUOTE_PRESETS[Math.floor(Math.random() * QUOTE_PRESETS.length)];
            const inp = document.getElementById('quote-card-input');
            if (inp) inp.value = q;
            window.updateQuoteCardPreview();
        };
        window.publishQuoteCardToFeed = () => {
            const txt = (document.getElementById('quote-card-input')?.value || '').trim();
            if (!txt) return showToast('⚠️ اكتب مقولة أو اختر اقتباس أولاً');
            document.getElementById('quote-card-modal')?.classList.add('hidden');
            window.openPostComposerModal();
            const postInp = document.getElementById('post-input');
            if (postInp) postInp.value = `❝ ${txt} ❞`;
            window.setPostBgStyle(selectedQuoteCardBg);
        };

        // ميزة جديدة 2: روليت الأسئلة السريعة
        const ROULETTE_QUESTIONS = [
            "لو معاك تذكرة سفر مجانية دلوقتي هتروح فين؟ ✈️",
            "إيه أكتر أغنية بتسمعها اليومين دول؟ 🎧",
            "أكتر موقف مضحك حصلك ومش قادر تنساه؟ 😂",
            "لو تقدر ترجع ليوم واحد في حياتك، هتختار أنهي يوم؟ ⏳",
            "قهوة الصبح ولا سهر بالليل؟ ☕🌙",
            "إيه الحاجة اللي بتغير مودك في ثانيتين؟ ✨"
        ];
        window.openRouletteQuestionModal = () => {
            document.getElementById('roulette-question-modal')?.classList.remove('hidden');
            window.spinQuestionRoulette();
        };
        window.spinQuestionRoulette = () => {
            const q = ROULETTE_QUESTIONS[Math.floor(Math.random() * ROULETTE_QUESTIONS.length)];
            const el = document.getElementById('roulette-q-text');
            if (el) el.innerText = q;
        };
        window.postRouletteToFeed = () => {
            const q = document.getElementById('roulette-q-text')?.innerText || '';
            if (!q) return;
            document.getElementById('roulette-question-modal')?.classList.add('hidden');
            window.openPostComposerModal();
            const postInp = document.getElementById('post-input');
            if (postInp) postInp.value = `🎲 سؤال الروليت: ${q}
شاركوني رأيكم!`;
        };

        (function hydrateInstantCacheOnBoot() {
            const cachedUid = localStorage.getItem('nxl_cached_uid');
            const cachedVerified = localStorage.getItem('nxl_email_verified') === '1';
            const cachedUser = loadFastOfflineCache('nxl_cached_user');
            if (cachedUid && cachedVerified && cachedUser && cachedUser.username) {
                currentUser = { uid: cachedUid, email: cachedUser.email || '' };
                userData = cachedUser;
                const cUsers = loadFastOfflineCache('nxl_cached_users');
                if (Array.isArray(cUsers)) allKnownUsersCache = cUsers;
                const cPosts = loadFastOfflineCache('nxl_cached_posts');
                if (Array.isArray(cPosts)) cachedPosts = cPosts;
                const cChats = loadFastOfflineCache('nxl_cached_chats');
                if (Array.isArray(cChats)) rawPrivateChatsCache = cChats;
                const cStories = loadFastOfflineCache('nxl_cached_stories');
                if (Array.isArray(cStories)) activeStoriesList = cStories;
                document.getElementById('auth-screen')?.classList.add('hidden');
                try {
                    initAppUI();
                    if (cachedPosts.length) renderPostsFeed(cachedPosts);
                    if (rawPrivateChatsCache.length) renderFilteredPrivateChats();
                    if (allKnownUsersCache.length) renderStoriesFromUsers(allKnownUsersCache);
                } catch (_) {}
                setTimeout(hideNxlSplash, 120);
            } else {
                setTimeout(hideNxlSplash, 1400);
            }
        })();

