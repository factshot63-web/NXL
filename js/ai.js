/* ============================================================================
   NXL js/ai.js — المساعد الذكي: Gemini الحقيقي + مساعد محلي أذكى (NEW)
   ----------------------------------------------------------------------------
   الطريقة المختارة: Gemini المباشر عبر REST (Google AI Studio) — وليس
   Firebase AI Logic. لماذا بصدق؟
   • التطبيق Offline-first وclassic scripts (مش modules) ويشتغل عبر
     firebase-adapter.js محلي؛ Firebase AI Logic يحتاج استيراد ESM من
     gstatic + تفعيل في الكونسول + App Check غالباً، ويفشل أوفلاين ويكسر
     نمط التحميل الحالي. الـ REST يعمل بـ fetch عادي من أي classic script.
   • أسرع وأوثق هنا: لا SDK جديد، لا خطوة كونسول إضافية، وأي خطأ يقع في
     fallback محلي نظيف (انظر أدناه).
   • المقابل الصادق: المفتاح يبقى في جهاز المستخدم نفسه (localStorage أو
     ملف محلي) ويمكن لأي شخص يفتح DevTools على نفس الجهاز رؤيته؛ هذا
     مقبول لتطبيق شخصي بمفتاح مجاني، لكنه ليس حل إنتاج لمستخدمين كُثر —
     للإنتاج انقل المفتاح لسيرفر/Cloud Function أو Firebase AI Logic.

   التفعيل (دقيقتان، بدون أي مفتاح في الريبو):
   1. افتح https://aistudio.google.com/apikey وسجّل دخول بحساب Google
      واضغط "Create API key" — مجاني، بدون بطاقة بنكية للـ Free Tier.
   2. داخل التطبيق: افتح المساعد واكتب «فعّل Gemini» والصق المفتاح في
      النافذة التي تظهر. يُحفظ في localStorage على جهازك فقط.
      — أو بديل المطوّرين: انسخ js/nxl-config.example.js إلى
      js/nxl-config.local.js (هذا الملف مذكور في .gitignore ولن يُرفع
      أبداً) وضع المفتاح فيه.
   3. جرّب: اسأل المساعد أي سؤال عام (مثلاً «اشرح لي الذكاء الاصطناعي»).
      لإلغاء المفتاح اكتب «امسح مفتاح Gemini» أو نفّذ NXLAI.clearApiKey().

   الحدود: يحتاج إنترنت. الـ Free Tier مجاني بحدود معدل طلبات (طلبات/
   دقيقة ويوم محدودة من Google)؛ عند تجاوزها يرجع المساعد تلقائياً
   للوضع المحلي. النموذج الافتراضي gemini-2.5-flash (سريع ورخيص).
   لا يُرسَل للتطبيق أي مفتاح، ولا يُسجَّل المفتاح في أي log أو فقاعة شات.

   كيف يعمل (بدون تعديل 13-games.js إطلاقاً — تغليف فقط، مثلما تفعل
   features.js مع openPostComposerModal):
   • يغلّف searchAndSummarizeWeb: الأسئلة العامة التي لم تجب عنها
     قاعدة NXL المحلية تذهب لـ Gemini أولاً، وعند غياب المفتاح أو
     انقطاع النت أو فشل الـ API يعود تلقائياً لبحث Wikipedia ثم
     DuckDuckGo الحاليين، مع سطر صغير صادق «📵 وضع محلي».
   • يغلّف handleAiMessage: يعترض أوامر التطبيق والأسئلة الذكية
     المحلية فقط (افتح الشات، اكتب منشور، شغّل لعبة...)، ويمرّر كل
     شيء آخر (النوت، كارت الحب، قاعدة المعرفة، المتابعات) للأصل كما هو.
     لا يتدخل أبداً أثناء aiPendingState (تدفقات النوت/كارت الحب).
   ========================================================================== */
(function () {
    'use strict';

    var GEMINI_MODEL = 'gemini-2.5-flash';
    var GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/' + GEMINI_MODEL + ':generateContent';
    var LS_KEY = 'nxl_gemini_api_key';
    var LOCAL_NOTE = '\n\n(📵 وضع محلي — بدون Gemini)';
    var LOCAL_NOTE_ON_FAIL = '\n\n(📵 Gemini مش متاح دلوقتي — ده رد الوضع المحلي.)';
    var MAX_REPLY_CHARS = 1800;

    /* ملف المفتاح المحلي (اختياري، للمطورين): يُحمَّل إن وُجد فقط،
       وغيابه طبيعي تماماً ولا يسبب أي خطأ. انظر nxl-config.example.js */
    try {
        var cfgScript = document.createElement('script');
        cfgScript.src = 'js/nxl-config.local.js';
        cfgScript.async = true;
        cfgScript.onerror = function () { /* لا يوجد ملف محلي — وضع عادي */ };
        document.head.appendChild(cfgScript);
    } catch (_) {}

    /* ---------------- المفتاح: من أين يأتي؟ (لا مفتاح حقيقي هنا أبداً) -------- */
    function getApiKey() {
        var fromFile = (typeof window.NXL_GEMINI_API_KEY === 'string') ? window.NXL_GEMINI_API_KEY.trim() : '';
        if (fromFile && fromFile !== 'PASTE_YOUR_GEMINI_API_KEY_HERE' && /^AIza[0-9A-Za-z\-_]{10,}$/.test(fromFile)) return fromFile;
        try {
            var fromStore = (localStorage.getItem(LS_KEY) || '').trim();
            if (fromStore && /^AIza[0-9A-Za-z\-_]{10,}$/.test(fromStore)) return fromStore;
        } catch (_) {}
        return '';
    }
    function keySource() {
        var fromFile = (typeof window.NXL_GEMINI_API_KEY === 'string') ? window.NXL_GEMINI_API_KEY.trim() : '';
        if (fromFile && fromFile !== 'PASTE_YOUR_GEMINI_API_KEY_HERE' && /^AIza[0-9A-Za-z\-_]{10,}$/.test(fromFile)) return 'local-file';
        try { if ((localStorage.getItem(LS_KEY) || '').trim()) return 'settings'; } catch (_) {}
        return 'none';
    }
    function status() {
        return { configured: Boolean(getApiKey()), source: keySource(), online: (typeof navigator === 'undefined' ? true : navigator.onLine) };
    }

    /* حفظ المفتاح من نافذة prompt (لا يظهر المفتاح أبداً في فقاعات الشات). */
    function setGeminiApiKey() {
        try {
            var v = window.prompt('الصق مفتاح Gemini المجاني من Google AI Studio:\nhttps://aistudio.google.com/apikey\n(يُحفظ على جهازك فقط، ولا يُرفع مع التطبيق)');
            if (v === null) return false;
            v = String(v).trim();
            if (!v) return false;
            if (!/^AIza[0-9A-Za-z\-_]{10,}$/.test(v)) {
                if (typeof window.showToast === 'function') window.showToast('⚠️ المفتاح مش صحيح — مفاتيح Gemini بتبدأ بـ AIza');
                return false;
            }
            localStorage.setItem(LS_KEY, v);
            updateAiStatusBadge();
            if (typeof window.showToast === 'function') window.showToast('✅ تم تفعيل Gemini — اسألني أي سؤال!');
            return true;
        } catch (_) { return false; }
    }
    function clearApiKey() {
        try { localStorage.removeItem(LS_KEY); } catch (_) {}
        try { window.NXL_GEMINI_API_KEY = ''; } catch (_) {}
        updateAiStatusBadge();
        if (typeof window.showToast === 'function') window.showToast('🧹 تم مسح مفتاح Gemini — المساعد رجع للوضع المحلي');
        return true;
    }

    /* مؤشر حالة صغير في رأس لوحة المساعد (نفس التصميم، بدون تغيير HTML). */
    function updateAiStatusBadge() {
        try {
            var panel = document.getElementById('nxl-ai-panel');
            if (!panel) return;
            var sub = panel.querySelector('header p');
            if (!sub) return;
            var base = 'عارف كل تفاصيل التطبيق + بحث ويب + نوت وكروت ⚡';
            sub.textContent = base + (getApiKey() ? ' • 🤖 Gemini مفعّل' : ' • 📵 وضع محلي');
        } catch (_) {}
    }

    /* ---------------- استدعاء Gemini المباشر ---------------- */
    function historyContents() {
        var out = [];
        try {
            var h = (typeof aiConversationHistory !== 'undefined' && Array.isArray(aiConversationHistory)) ? aiConversationHistory : [];
            h.slice(-6).forEach(function (t) {
                if (!t || !t.text) return;
                out.push({ role: t.role === 'ai' ? 'model' : 'user', parts: [{ text: String(t.text).slice(0, 600) }] });
            });
        } catch (_) {}
        return out;
    }
    async function askGemini(promptText) {
        var key = getApiKey();
        if (!key) throw new Error('no-key');
        if (typeof navigator !== 'undefined' && !navigator.onLine) throw new Error('offline');
        var ctrl = new AbortController();
        var timer = setTimeout(function () { try { ctrl.abort(); } catch (_) {} }, 20000);
        try {
            var contents = historyContents();
            contents.push({ role: 'user', parts: [{ text: String(promptText).slice(0, 2000) }] });
            var res = await fetch(GEMINI_URL + '?key=' + encodeURIComponent(key), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: 'أنت مساعد NXL الذكي داخل تطبيق تواصل اجتماعي مصري. أجب بالعربية (مصرية مبسطة عند الحاجة)، باختصار ووضوح، بدون مقدمات طويلة. لو السؤال عن ميزة في تطبيق NXL قل إنك لا تعرف تفاصيلها الدقيقة واقترح سؤال المساعد عنها بكلمات التطبيق. لا تخترع روابط أو أرقام.' }] },
                    contents: contents,
                    generationConfig: { temperature: 0.7, maxOutputTokens: 768 }
                }),
                signal: ctrl.signal
            });
            if (!res.ok) {
                var err = new Error('gemini-http-' + res.status);
                err.status = res.status;
                throw err;
            }
            var data = await res.json();
            var text = '';
            try { text = (data.candidates[0].content.parts || []).map(function (p) { return p.text || ''; }).join('').trim(); } catch (_) {}
            if (!text) throw new Error('empty-reply');
            return text.slice(0, MAX_REPLY_CHARS);
        } finally { clearTimeout(timer); }
    }

    /* ---------------- تغليف بحث الويب: Gemini أولاً ثم المحلي ---------------- */
    if (typeof searchAndSummarizeWeb === 'function') {
        var origSearch = searchAndSummarizeWeb;
        window.searchAndSummarizeWeb = async function (queryText) {
            var key = getApiKey();
            if (!key || (typeof navigator !== 'undefined' && !navigator.onLine)) {
                var localRes = await origSearch(queryText);
                return String(localRes || '') + LOCAL_NOTE;
            }
            try {
                return await askGemini(queryText);
            } catch (_) {
                // أي فشل (مفتاح خاطئ، تجاوز الحد المجاني، timeout) → محلي نظيف.
                var fb = await origSearch(queryText);
                return String(fb || '') + LOCAL_NOTE_ON_FAIL;
            }
        };
    }

    /* ---------------- المساعد المحلي الأذكى: أوامر + ردود ---------------- */
    function replyPair(rawText, replyText, afterFn) {
        var inp = document.getElementById('ai-msg-input');
        if (inp) inp.value = '';
        try { appendAiBubble(rawText, 'user'); } catch (_) {}
        try { if (typeof aiConversationHistory !== 'undefined') aiConversationHistory.push({ role: 'user', text: rawText }); } catch (_) {}
        try { appendAiBubble(replyText, 'ai'); } catch (_) {}
        try { if (typeof aiConversationHistory !== 'undefined') aiConversationHistory.push({ role: 'ai', text: replyText }); } catch (_) {}
        if (typeof afterFn === 'function') { try { afterFn(); } catch (_) {} }
    }
    function appendAiOnly(replyText) {
        try { appendAiBubble(replyText, 'ai'); } catch (_) {}
        try { if (typeof aiConversationHistory !== 'undefined') aiConversationHistory.push({ role: 'ai', text: replyText }); } catch (_) {}
    }
    function closeAiPanel() { try { document.getElementById('nxl-ai-panel')?.classList.add('hidden'); } catch (_) {} }
    function goTab(tab) { try { if (typeof window.switchTab === 'function') window.switchTab(tab); } catch (_) {} }
    function nick() { try { return (typeof userData !== 'undefined' && userData && userData.nickname) || 'صديقي'; } catch (_) { return 'صديقي'; } }

    function smartLocalReply(rawText) {
        var t = String(rawText || '').trim();
        var q = t.toLowerCase();

        /* --- إعداد Gemini نفسه (من الشات، بدون كتابة المفتاح في الشات) --- */
        if (/فعّل|فعل|تفعيل|حط مفتاح|أضف مفتاح|اضف مفتاح|مفتاح (gemini|جيميني)/i.test(t)) {
            return { setup: true };
        }
        if (/امسح مفتاح|احذف مفتاح|عطّل جيميني|عطل جيميني|الغي جيميني|ألغي جيميني/i.test(t)) {
            return { text: 'تم مسح مفتاح Gemini، والمساعد شغال دلوقتي في الوضع المحلي (قاعدة NXL + بحث الويب). لو حبيت تفعّله تاني اكتب «فعّل Gemini».', action: function () { clearApiKey(); } };
        }
        if (/حالة (المساعد|جيميني)|هل جيميني شغال|جيميني (مفعّل|مفعل|شغال)/i.test(t)) {
            var s = status();
            return { text: s.configured
                ? '✅ Gemini مفعّل عندك ومتصل (المفتاح محفوظ على جهازك فقط). اسألني أي سؤال عام وهجاوبك بذكاء.'
                : '📵 Gemini مش مفعّل حالياً — المساعد شغال في الوضع المحلي (عارف كل ميزات NXL + بحث Wikipedia). عشان تفعّله اكتب «فعّل Gemini» وهات مفتاح مجاني من Google AI Studio في دقيقتين.' };
        }

        /* --- أوامر التطبيق: تنفذ فعلاً --- */
        if (/افتح الشات|افتح المحادثات|روح (للشات|للمحادثات)|المحادثات|الشات الخاص/i.test(t)) {
            return { text: '💬 فتحت لك تبويب الشات — اختار أي محادثة وكمّل.', action: function () { closeAiPanel(); goTab('chats'); } };
        }
        if (/افتح (الشات العام|العام)|روح للعام/i.test(t)) {
            return { text: '🌍 فتحت الشات العام.', action: function () { closeAiPanel(); goTab('global'); } };
        }
        if (/افتح (ملفي|البروفايل|صفحتي)|روح (لملفي|للبروفايل)/i.test(t)) {
            return { text: '👤 فتحت ملفك الشخصي.', action: function () { closeAiPanel(); goTab('profile'); } };
        }
        if (/افتح (الرئيسية|المنشورات|الهوم)|روح للرئيسية/i.test(t)) {
            return { text: '🏠 رجعتك للرئيسية والمنشورات.', action: function () { closeAiPanel(); goTab('home'); } };
        }
        if (/افتح (الألعاب|الالعاب)|روح للألعاب|العب|شغّل لعبة|شغل لعبة/i.test(t) && !/كارت حب/.test(t)) {
            if (/سرعة|ريفلكس|تحدي السرعة/i.test(t)) return { text: '⚡ فتحت تحدي السرعة — اضغط «ابدأ الجولة» والعب!', action: function () { closeAiPanel(); goTab('games'); if (typeof window.openReflexGameModal === 'function') window.openReflexGameModal(); } };
            if (/اكس او|xo|إكس أو/i.test(t)) return { text: '⭕ فتحت لعبة XO.', action: function () { closeAiPanel(); goTab('games'); window.openGameZone('xo'); } };
            if (/ذاكرة|ميموري/i.test(t)) return { text: '🧠 فتحت لعبة الذاكرة.', action: function () { closeAiPanel(); goTab('games'); window.openGameZone('memory'); } };
            if (/جواز|عقد الجواز/i.test(t)) return { text: '💍 فتحت عقد الجواز الإلكتروني.', action: function () { closeAiPanel(); goTab('games'); window.openGameZone('wedding'); } };
            return { text: '🎮 فتحت تبويب الألعاب — اختار اللعبة اللي تعجبك.', action: function () { closeAiPanel(); goTab('games'); } };
        }
        if (/اكتب منشور|انشر (بوست|منشور)|اعمل (بوست|منشور)|منشور جديد|اكتب بوست/i.test(t)) {
            return { text: '✍️ فتحت لك كتابة منشور جديد — اكتب اللي في بالك وانشره.', action: function () { closeAiPanel(); if (typeof window.openPostComposerModal === 'function') window.openPostComposerModal(); } };
        }
        if (/اعمل استوري|انشر استوري|استوري جديد/i.test(t)) {
            return { text: '📸 فتحت إنشاء استوري — اختار صورة أو موسيقى.', action: function () { closeAiPanel(); if (typeof window.openStoryCreatorModal === 'function') window.openStoryCreatorModal(); } };
        }
        if (/افتح (المحفظة|محفظتي)|عملاتي|رصيدي|كام عملة (معايا|عندي)/i.test(t)) {
            return { text: '🪙 فتحت محفظة عملاتك — شوف رصيدك وعملياتك من هناك.', action: function () { closeAiPanel(); if (typeof window.openWalletModal === 'function') window.openWalletModal(); } };
        }
        if (/افتح (الإعدادات|الاعدادات)|روح للإعدادات/i.test(t)) {
            return { text: '⚙️ فتحت الإعدادات.', action: function () { closeAiPanel(); if (typeof window.openSettingsDrawer === 'function') window.openSettingsDrawer(); } };
        }
        if (/مين زار بروفايلي|افتح الرادار|رادار البروفايل/i.test(t)) {
            return { text: '👁️ فتحت رادار البروفايل — شوف مين زارك.', action: function () { closeAiPanel(); if (typeof window.openProfileRadarModal === 'function') window.openProfileRadarModal(); } };
        }
        var userMatch = t.match(/(?:افتح بروفايل|بروفايل)\s*@?([A-Za-z0-9_.-]{3,})/i);
        if (userMatch && typeof window.openUserProfileByUsername === 'function') {
            var uname = userMatch[1];
            return { text: '🔍 بدوّر على @' + uname + ' وبفتح بروفايله.', action: function () { closeAiPanel(); window.openUserProfileByUsername(uname); } };
        }

        /* --- ردود ذكية محلية (من غير ويب ولا Gemini) --- */
        if (/^(صباح الخير|مساء الخير|صباح النور|مساء النور)/i.test(t)) {
            return { text: (/صباح/i.test(t) ? '☀️ صباح الخير يا ' : '🌙 مساء الخير يا ') + nick() + '! يومك جميل إن شاء الله — تحب أشرحلك ميزة في NXL ولا أبحثلك عن حاجة؟' };
        }
        if (/^(شكرا|شكراً|تسلم|ميرسي|متشكر)/i.test(t)) {
            return { text: 'العفو يا ' + nick() + '! 🌸 أي وقت تحتاجني اسألني — أنا هنا عشان أساعدك في NXL أو أبحثلك عن أي معلومة.' };
        }
        if (/انت مين|مين انت|عرف نفسك|انت ايه|ما أنت|انت روبوت/i.test(t)) {
            return { text: 'أنا مساعد NXL الذكي ⚡ — عارف كل ميزات التطبيق (التوثيق، الرادار، المحفظة، الصراحة، الألعاب)، وبقدر أنشر نوت وأجهز كارت حب، وأبحث في الويب. ولو فعّلت Gemini من عندي هقدر أجاوب على أي سؤال عام بذكاء أكبر.' };
        }
        if (/بتقدر تعمل ايه|ماذا تستطيع|تقدر تعمل ايه|ايه اللي تقدر تعمله|ساعدني|مساعدة|ايه امكانياتك/i.test(t)) {
            return { text: 'أقدر أساعدك في:\n• شرح أي ميزة في NXL خطوة بخطوة (التوثيق، المحفظة، الرادار، الصراحة...)\n• تنفيذ أوامر: «افتح الشات»، «اكتب منشور»، «شغّل لعبة»، «افتح المحفظة»\n• نشر نوت («انشر نوت...») وتجهيز كارت حب\n• البحث والتلخيص من الويب\n• ولو فعّلت Gemini (اكتب «فعّل Gemini») هجاوب على أي سؤال عام.' };
        }
        if (/الساعة كام|كم الساعة|الوقت (ايه|كم)|التاريخ (ايه|النهاردة)|انهاردة ايه/i.test(t)) {
            var now = new Date();
            return { text: '🕐 دلوقتي ' + now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) + ' — ' + now.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.' };
        }
        if (/قول(ي| لي)? نكتة|نكتة|اضحكني|ضحكني/i.test(t)) {
            var jokes = [
                'مرة واحد راح يوثّق حسابه في NXL، قالوله: انت موثّق من غير ورق... كفاية إنك موجود! 😄',
                'ليه المبرمج بيحب الشاي؟ عشان كل مشاكله بتتحل بـ "جافا"! ☕😄',
                'مرة عملة NXL وقعت... قامت لمت نفسها وقالت: أنا أصلاً محفظة! 🪙😄'
            ];
            return { text: jokes[Math.floor(Math.random() * jokes.length)] };
        }
        if (/بحبك|بحب التطبيق|التطبيق (حلو|جميل|رائع)/i.test(t)) {
            return { text: 'وأنا كمان بحبك يا ' + nick() + '! 💖 NXL بيك أحلى — لو في ميزة نفسك فيها قولي وأنا أوصل اقتراحك.' };
        }
        return null;
    }

    /* تغليف handleAiMessage: اعتراض الأوامر/الردود الذكية فقط، وتمرير الباقي. */
    if (typeof handleAiMessage === 'function') {
        var origHandle = handleAiMessage;
        window.handleAiMessage = async function () {
            var inp = document.getElementById('ai-msg-input');
            var raw = inp ? inp.value.trim() : '';
            if (!raw) return origHandle();
            try { if (typeof aiPendingState !== 'undefined' && aiPendingState) return origHandle(); } catch (_) { return origHandle(); }

            var hit = null;
            try { hit = smartLocalReply(raw); } catch (_) { hit = null; }
            if (!hit) return origHandle();

            if (hit.setup) {
                // لا نكتب المفتاح في الشات أبداً: prompt منفصل، ثم رد تأكيد فقط.
                // setTimeout حتى ترسم الفقاعة أولاً قبل أن يحجب prompt الشاشة.
                replyPair(raw, '🔑 هتظهر لك نافذة دلوقتي — الصق فيها مفتاح Gemini المجاني من Google AI Studio.', null);
                await new Promise(function (res) { setTimeout(res, 80); });
                var ok = setGeminiApiKey();
                appendAiOnly(ok
                    ? '✅ تم تفعيل Gemini بنجاح! المفتاح محفوظ على جهازك فقط. اسألني أي سؤال عام وهجاوبك.'
                    : 'لم يتم حفظ مفتاح. تقدر تجيب مفتاح مجاني من https://aistudio.google.com/apikey ثم تكتب «فعّل Gemini» تاني — والمساعد المحلي شغال عادي لحد ما تفعّله.');
                return;
            }
            replyPair(raw, hit.text, hit.action || null);
        };
    }

    window.NXLAI = {
        askGemini: askGemini,
        getApiKey: getApiKey,
        setGeminiApiKey: setGeminiApiKey,
        clearApiKey: clearApiKey,
        status: status,
        model: GEMINI_MODEL
    };
    window.setGeminiApiKey = setGeminiApiKey;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', updateAiStatusBadge);
    } else { updateAiStatusBadge(); }
})();
