/* NXL js/03-state.js — split from the original single-file Nxl.html
   (JS lines 2885-3079). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 4. حالة الجلسة والمستمعين */
        /* ==================== 4. حالة الجلسة والمستمعين ==================== */
        let activeSessionUid = null;
        let currentUser = null;
        let userData = null;
        let directConfessChecked = false;
        let isSendingPrivate = false;
        let isSendingGlobal = false;
        const sessionUnsubscribers = [];

        /* متغيرات الإشعارات الفورية وتوفير البيانات */
        let chatsAlertInitDone = false;
        let prevChatsTimestampsMap = {};
        let radarAlertInitDone = false;
        let prevRadarTotalVisits = 0;
        let activityAlertInitDone = false;
        let prevLatestActivityTs = 0;
        let confessionsAlertInitDone = false;
        let prevConfessionsCount = 0;
        let usersRefreshIntervalId = null;

        function registerSessionListener(unsub) {
            if (typeof unsub === 'function') sessionUnsubscribers.push(unsub);
        }

        function cleanupAllSessionListeners() {
            while (sessionUnsubscribers.length > 0) {
                const fn = sessionUnsubscribers.pop();
                try { fn(); } catch (_) {}
            }
            if (usersRefreshIntervalId) {
                clearInterval(usersRefreshIntervalId);
                usersRefreshIntervalId = null;
            }
            cleanupPrivateChatListeners();
            if (activeConfessionThreadRef) {
                try { activeConfessionThreadRef(); } catch (_) {}
                activeConfessionThreadRef = null;
            }
            allKnownUsersCache = [];
            cachedPosts = [];
            loveCardRequestsMap = {};
            incomingConfessionsList = [];
            weddingContractsList = [];
            rawPrivateChatsCache = [];
            walletLedgerItems = [];
            profileRadarList = [];
            selectedLovePartner = null;
            selectedWeddingPartner = null;
            aiPendingState = null;
            aiConversationHistory = [];
            initializedForUid = null;
            chatsAlertInitDone = false;
            prevChatsTimestampsMap = {};
            radarAlertInitDone = false;
            prevRadarTotalVisits = 0;
            activityAlertInitDone = false;
            prevLatestActivityTs = 0;
            confessionsAlertInitDone = false;
            prevConfessionsCount = 0;
        }

        let activeChatMessagesUnsub = null;
        let activeChatMetaUnsub = null;
        let activeChatTargetUserUnsub = null;
        let activeChatTypingUnsub = null;
        let activeChatPresenceUnsub = null;
        let typingClearTimer = null;
        let globalTypingTimer = null;
        let maxTypedLenInDraft = 0;
        let targetIsInMyChatNow = false;
        let latestTargetStatusLabel = 'محادثة محفوظة';
        let retractBannerTimer = null;
        let lastSeenRetractTs = 0;
        let latestPrivateMessagesList = [];
        let privateChatSearchTerm = '';

        function cleanupPrivateChatListeners() {
            if (activeChatMessagesUnsub) { try { activeChatMessagesUnsub(); } catch (_) {} activeChatMessagesUnsub = null; }
            if (activeChatMetaUnsub) { try { activeChatMetaUnsub(); } catch (_) {} activeChatMetaUnsub = null; }
            if (activeChatTargetUserUnsub) { try { activeChatTargetUserUnsub(); } catch (_) {} activeChatTargetUserUnsub = null; }
            if (activeChatTypingUnsub) { try { activeChatTypingUnsub(); } catch (_) {} activeChatTypingUnsub = null; }
            if (activeChatPresenceUnsub) { try { activeChatPresenceUnsub(); } catch (_) {} activeChatPresenceUnsub = null; }
            clearTimeout(typingClearTimer);
            clearTimeout(retractBannerTimer);
            if (currentUser && openChatId) {
                remove(ref(db, `chats_typing/${openChatId}/${currentUser.uid}`)).catch(() => {});
                remove(ref(db, `chats_presence/${openChatId}/${currentUser.uid}`)).catch(() => {});
            }
            latestPrivateMessagesList = [];
            privateChatSearchTerm = '';
            replyingPrivateMsg = null;
            maxTypedLenInDraft = 0;
            targetIsInMyChatNow = false;
            document.getElementById('private-reply-preview')?.classList.add('hidden');
            const sInp = document.getElementById('private-chat-search-input');
            if (sInp) sInp.value = '';
            document.getElementById('private-chat-search-bar')?.classList.add('hidden');
            document.getElementById('private-typing-indicator')?.classList.add('hidden');
            document.getElementById('private-pinned-banner')?.classList.add('hidden');
            document.getElementById('private-retract-alert')?.classList.add('hidden');
            document.getElementById('private-scroll-bottom-btn')?.classList.add('hidden');
            const msgBox = document.getElementById('private-messages-box');
            if (msgBox) msgBox.innerHTML = '';
            const avBox = document.getElementById('private-target-avatar');
            if (avBox) avBox.innerHTML = '';
            const vSlot = document.getElementById('private-target-verified-slot');
            if (vSlot) vSlot.innerHTML = '';
            document.getElementById('private-target-online-dot')?.classList.add('hidden');
            const stEl = document.getElementById('private-target-status');
            if (stEl) { stEl.innerText = 'جاري التحميل...'; stEl.className = 'text-[8.5px] text-gray-400 font-bold truncate'; }
        }

        function saveChatMessagesCache(chatId, msgs) {
            if (!chatId || !Array.isArray(msgs)) return;
            try {
                const slim = msgs.slice(-30).map(m => ({
                    ...m,
                    imageUrl: (m.imageUrl && m.imageUrl.length < 45000) ? m.imageUrl : '',
                    audioUrl: ''
                }));
                localStorage.setItem(`nxl_chat_msgs_${chatId}`, JSON.stringify(slim));
            } catch (_) {}
        }

        function loadChatMessagesCache(chatId) {
            if (!chatId) return [];
            try {
                const raw = localStorage.getItem(`nxl_chat_msgs_${chatId}`);
                const arr = raw ? JSON.parse(raw) : [];
                return Array.isArray(arr) ? arr : [];
            } catch (_) { return []; }
        }

        function buildCanonicalChatId(uidA, uidB) {
            return [String(uidA || ''), String(uidB || '')].sort().join('_');
        }

        let globalPostImageBase64 = "";
        let privatePostImageBase64 = "";
        let latestEpicCardData = null;
        let externalLoveQuotesList = [];
        let usedLoveQuotesSet = new Set();
        let activeConfessionThreadRef = null;
        let openChatId = null;
        let openChatTargetUid = null;
        let openChatTargetName = "";
        let currentSoulPulseDays = 1;
        window.activeTabId = 'home';
        let replyingGlobalMsg = null;
        let replyingPrivateMsg = null;
        let dynamicAiKnowledge = {};
        const expandedPostComments = {};
        const postImageRegistry = {};
        let toastTimer = null;
        let soundEnabled = true;
        let pendingDirectConfessTargetUid = null;
        let pollCreatorVisible = false;
        let currentConfessionOwnerUid = null;
        let currentConfessionThreadId = null;
        let allKnownUsersCache = [];
        let selectedLovePartner = null;
        let selectedWeddingPartner = null;
        let loveCardRequestsMap = {};
        let incomingConfessionsList = [];
        let weddingContractsList = [];
        let aiPendingState = null;
        let aiConversationHistory = [];
        let cachedPosts = [];
        let feedSearchTerm = '';
        let savedPostIds = new Set(JSON.parse(localStorage.getItem('nxl_saved_posts') || '[]'));
        let latestPrivateChatsCount = 0;
        let initializedForUid = null;
        let profileRadarList = [];
        let activeViewedProfileUid = null;
        let activeViewedProfileStartTs = 0;

        let rawPrivateChatsCache = [];
        let chatListMode = 'all';
        let chatListSearchQuery = '';

        const DEFAULT_LOVE_QUOTES = [
            "قصة حب تجمع قلبين على صدق المشاعر وتجعل كل يوم جديد أجمل بوجود الطرف الآخر.",
            "أحياناً يرسل الله شخصاً ليختصر مسافات طويلة من الانتظار ويصبح هو الأمان والسكينة.",
            "ليس الجمال في طول الحكاية، بل في بقاء الاهتمام والوفاء مهما تغيرت الظروف.",
            "حين يتفق قلبان على المودة والاحترام، تتحول أبسط التفاصيل إلى ذكريات لا تُنسى.",
            "أجمل ما في الحب الحقيقي أنه يمنحك طمأنينة تجعلك أقوى أمام كل ما يمر بك.",
            "بين كل الوجوه تبقى هناك عينان تفهمانك دون شرح وتمنحانك معنى حقيقي للانتماء."
        ];

        const FALLBACK_DAILY_QUESTIONS = [
            "لو تقدر تغير حاجة واحدة في يومك النهاردة، هتكون إيه؟",
            "أكتر قرار أخدته الفترة دي وفرّق معاك إيه؟",
            "إيه الحاجة البسيطة اللي بتحسن مودك فوراً؟"
        ];

