/* Wiring for all x- actions/forms (WhatsApp/Telegram/Instagram-grade + NXL extras + AI). */
(() => {
  const { esc, toast, sheet, closeSheet, modal, closeModal, avatar } = NXL.ui;
  const st = () => NXL.state.get();
  const M = () => { const s = st(); s.mega = s.mega || {}; return s.mega; };
  const save = () => NXL.state.save();
  const refresh = () => NXL.router.refresh();
  const go = (r, p) => NXL.router.go(r, p);
  const val = id => (document.getElementById(id)?.value || "").trim();
  const toggleBag = (bag, id, onMsg, offMsg) => { const m = M(); m[bag] = m[bag] || {};
    m[bag][id] = !m[bag][id]; save(); toast(m[bag][id] ? onMsg : offMsg); refresh(); };
  function pushChat(chatId, text) {
    const s = st(); (s.chatExtra[chatId] = s.chatExtra[chatId] || []).push({ me: true, text });
    save(); refresh();
    const m = (NXL.messages || []).find(x => x.id === chatId);
    if (NXL.backend && NXL.backend.user && m && m.real) {
      NXL.backend.sendChat(chatId, text).then(ok => { if (ok) toast("اتبعتت على قاعدة NXL الحقيقية ✓"); }).catch(() => toast("ما اتبعتتش، جرب تاني"));
      return;
    }
    setTimeout(() => { s.chatExtra[chatId].push({ me: false, text: "وصلت ❤️ (رد تجريبي)" });
      save(); if (NXL.router.current === "chat") refresh(); }, 1100);
  }
  function msgMenu(msgId, chatId) {
    sheet(`<h3>خيارات الرسالة</h3>
      <div style="display:flex;gap:8px;justify-content:center;font-size:1.7rem;padding:8px 0">
      ${["❤️","😂","😮","😢","🔥","👍"].map(e => `<button data-action="x-react" data-id="${esc(msgId)}" data-v="${e}" aria-label="تفاعل ${e}">${e}</button>`).join("")}</div>
      <button class="list-row" data-action="x-reply" data-id="${esc(msgId)}"><span class="grow bold">↩️ رد</span></button>
      <button class="list-row" data-action="x-forward" data-id="${esc(msgId)}"><span class="grow bold">↗️ تحويل</span></button>
      <button class="list-row" data-action="x-star" data-id="${esc(msgId)}"><span class="grow bold">⭐ نجمة</span></button>
      <button class="list-row" data-action="x-pin-msg" data-id="${esc(msgId)}" data-v="${esc(chatId || "")}"><span class="grow bold">📌 تثبيت</span></button>
      <button class="list-row" data-action="x-edit-msg" data-id="${esc(msgId)}"><span class="grow bold">✏️ تعديل</span></button>
      <button class="list-row" data-action="x-delete-msg" data-id="${esc(msgId)}"><span class="grow bold">🗑️ حذف</span></button>`);
  }
  document.addEventListener("nxl-swipe-reply", e => {
    const b = e.target.closest(".msg-bubble"); if (!b) return;
    M().replyTo = b.dataset.msgId; save(); if (navigator.vibrate) navigator.vibrate(15); refresh();
  });
  document.addEventListener("nxl-longpress", e => {
    const b = e.target.closest(".msg-bubble"); if (!b) return;
    msgMenu(b.dataset.msgId, b.dataset.chatId || "");
  });
  const aiSheet = async (kind, prompt, title) => {
    sheet(`<h3>✨ ${title}</h3><div class="skeleton" style="height:74px"></div><p class="muted small" style="margin-top:10px">الذكاء بيكتب…</p>`);
    const r = await NXL.ai.ask(kind, prompt);
    sheet(`<h3>✨ ${title}</h3><div class="card ai-out">${esc(r.text)}</div>
      <p class="muted small" style="margin:10px 0">${r.ai ? "من ذكاء NXL (Gemini)" : "رد احتياطي محلي — الذكاء مش متاح دلوقتي"}</p>
      <button class="btn btn-primary btn-block" data-action="x-ai-copy" data-v="${esc(r.text)}">نسخ</button>`);
  };

  document.addEventListener("click", async e => {
    const el = e.target.closest("[data-action]"); if (!el) return;
    const a = el.dataset.action; if (!a.startsWith("x-")) return;
    const id = el.dataset.id, v = el.dataset.v, m = M(), s = st();
    const formBtn = ["x-send","x-poll-create","x-schedule-add","x-status-post","x-saved-add","x-broadcast-send","x-broadcast-list-create","x-note-add","x-live-send","x-collab-publish","x-sticker-save","x-highlight-add","x-bc-create","x-cc-post","x-cal-add","x-wallet-add","x-vault-add","x-safe-checkin","x-ai-send"];
    if (formBtn.includes(a) && el.closest("form")) return; // handled by submit
    switch (a) {
      case "x-nav": closeSheet(); go(el.dataset.route); break;
      case "x-hub": go(v); break;
      case "x-back": go(v || "messages"); break;
      case "x-open-chat": go("chat", id); break;
      case "x-folder": m.folder = v; save(); refresh(); break;
      case "x-chat-search-clear": m.chatSearch = ""; save(); refresh(); break;
      case "x-chat-find-clear": m.chatFind = ""; save(); refresh(); break;
      case "x-new-chat": sheet(`<h3>محادثة جديدة</h3>` + NXL.users.map(u =>
        `<button class="list-row" data-action="x-open-chat" data-id="${(NXL.messages.find(x => x.user === u.id) || {}).id || u.id}">${avatar(u, 46)}<span class="grow bold">${esc(u.username)}</span></button>`).join("")); break;
      case "x-chat-menu": sheet(`<h3>خيارات المحادثة</h3>
        <button class="list-row" data-action="x-pin-chat" data-id="${esc(id)}"><span class="grow bold">📌 تثبيت/إلغاء</span></button>
        <button class="list-row" data-action="x-archive-chat" data-id="${esc(id)}"><span class="grow bold">🗄️ أرشفة/إلغاء</span></button>
        <button class="list-row" data-action="x-mute-chat" data-id="${esc(id)}"><span class="grow bold">🔇 كتم/إلغاء</span></button>
        <button class="list-row" data-action="x-block" data-id="${esc(id)}"><span class="grow bold">🚫 حظر وإبلاغ</span></button>`); break;
      case "x-pin-chat": closeSheet(); toggleBag("pinned", id, "اتثبتت 📌", "اتشال التثبيت"); break;
      case "x-archive-chat": closeSheet(); toggleBag("archived", id, "اتأرشفت 🗄️", "رجعت من الأرشيف"); break;
      case "x-mute-chat": closeSheet(); toggleBag("muted", id, "اتكتمت 🔇", "رجع الصوت"); break;
      case "x-block": closeSheet(); toast("اتحظر واتبعت بلاغ للمراجعة (تجريبي)"); break;
      case "x-contact": { const u = NXL.userById((NXL.messages.find(x => x.id === id) || {}).user || id);
        sheet(`<div style="text-align:center;padding:8px 0">${avatar(u, 84)}<h3 style="margin:12px 0 4px">${esc(u.username)}</h3>
        <p class="muted small">${esc(u.name)} · ${NXL.demo ? "بيانات تجريبية" : "حساب NXL حقيقي"}</p></div>
        <button class="list-row" data-action="x-call" data-v="audio"><span class="grow bold">📞 مكالمة صوتية</span></button>
        <button class="list-row" data-action="x-call" data-v="video"><span class="grow bold">🎥 مكالمة فيديو</span></button>
        <button class="list-row" data-action="x-block" data-id="${esc(id)}"><span class="grow bold">🚫 حظر وإبلاغ</span></button>`); break; }
      case "x-call": closeSheet();
        modal(`<div style="text-align:center;padding:10px 0"><div style="font-size:3rem">${v === "video" ? "🎥" : "📞"}</div>
          <h3 style="margin:12px 0 6px">مكالمة ${v === "video" ? "فيديو" : "صوتية"}</h3>
          <p class="muted" style="line-height:1.8">واجهة مكالمات تجريبية — الاتصال الحقيقي مع الباك إند (WebRTC على مسار calls/ في قاعدة NXL).</p>
          <button class="btn btn-primary btn-block" style="margin-top:16px" data-action="close-modal">إنهاء</button></div>`);
        (m.callLog = m.callLog || []).unshift({ kind: v, time: "الآن" }); save(); break;
      case "x-streak": go("streakrewards"); break;
      case "x-mood-share": go("sharing"); break;
      case "x-hearts": NXL.chatFx.hearts(30); break;
      case "x-love-note-chat": { const r = await NXL.ai.ask("love", "اكتب رسالة حب قصيرة لشريكي دلوقتي");
        m.loveNote = r.text; save(); NXL.chatFx.hearts(18); refresh();
        toast(r.ai ? "رسالة من ذكاء NXL 💌" : "رسالة احتياطية 💌"); break; }
      case "x-ai-reply": { const chatId = el.dataset.chat || id;
        const msgs = [...((NXL.messages.find(x => x.id === chatId) || {}).chat || []), ...(s.chatExtra[chatId] || [])];
        const convo = msgs.slice(-6).map(x => (x.me ? "أنا: " : "هو/هي: ") + x.text).join("\n");
        sheet(`<h3>✨ اقتراح رد بالذكاء</h3><div class="skeleton" style="height:64px"></div>`);
        const r = await NXL.ai.ask("reply", `المحادثة:\n${convo}\n\nاقترح 3 ردود قصيرة مناسبة لي الآن:`);
        sheet(`<h3>✨ اقتراحات الرد</h3>` + r.text.split("\n").filter(Boolean).slice(0, 3).map(t =>
          `<button class="list-row" data-action="x-ai-use-reply" data-id="${esc(chatId)}" data-v="${esc(t.replace(/^[-•\d.)\s]+/, ""))}"><span class="grow">${esc(t)}</span></button>`).join("") +
          `<p class="muted small">${r.ai ? "من ذكاء NXL" : "اقتراحات احتياطية محلية"}</p>`); break; }
      case "x-ai-use-reply": closeSheet(); pushChat(id, v); break;
      case "x-ai-copy": if (navigator.clipboard) navigator.clipboard.writeText(v).then(() => toast("اتنسخ ✨")); else toast(v); break;
      case "x-ai-bio": aiSheet("bio", "اكتب بايو قصير وجذاب لحسابي على NXL، مهتم بالحب والمحتوى", "مساعد البايو"); break;
      case "x-ai-caption": aiSheet("caption", "اكتب كابشن لمنشور لحظة حلوة مع شريكي", "مساعد الكابشن"); break;
      case "x-ai-date": aiSheet("date", "اقترح فكرة موعد رومانسية بسيطة في مصر النهاردة", "فكرة موعد بالذكاء"); break;
      case "x-ai-question": aiSheet("question", "سؤال اليوم للشركاء", "سؤال اليوم بالذكاء"); break;
      case "x-ai-gift": aiSheet("gift", "اقترح هدية لشريكي بمناسبة ذكرى، ميزانية متوسطة", "مكتشف الهدايا بالذكاء"); break;
      case "x-ai-compat": aiSheet("compat", "اشرح توافق شخصين بيحبوا الضحك والسفر والقهوة", "شرح التوافق بالذكاء"); break;
      case "x-msg-menu": msgMenu(id, v); break;
      case "x-reply": m.replyTo = id; save(); closeSheet(); refresh(); break;
      case "x-reply-cancel": m.replyTo = null; save(); refresh(); break;
      case "x-forward": m.forwarding = id; save(); closeSheet();
        sheet(`<h3>تحويل إلى…</h3>` + NXL.messages.map(x => { const u = NXL.userById(x.user);
          return `<button class="list-row" data-action="x-forward-to" data-id="${esc(x.id)}">${avatar(u, 44)}<span class="grow bold">${esc(u.username)}</span></button>`; }).join("")); break;
      case "x-forward-to": closeSheet(); pushChat(id, "↗️ رسالة محولة"); m.forwarding = null; save(); toast("اتحولت ↗️"); break;
      case "x-forward-cancel": m.forwarding = null; save(); refresh(); break;
      case "x-star": closeSheet(); toggleBag("starred", id, "اتعلمت بنجمة ⭐", "اتشالت النجمة"); break;
      case "x-pin-msg": closeSheet(); toggleBag("pinned", id, "اتثبتت الرسالة 📌", "اتشال تثبيت الرسالة"); break;
      case "x-pinned-msg": toast("دي الرسالة المثبتة 📌"); break;
      case "x-edit-msg": closeSheet(); m.editing = id; save();
        sheet(`<h3>تعديل الرسالة</h3><form id="x-edit-form" data-id="${esc(id)}">
          <input class="input" id="x-edit-input" placeholder="النص الجديد…" required style="margin-bottom:12px">
          <button class="btn btn-primary btn-block">حفظ التعديل</button></form>`); break;
      case "x-edit-cancel": m.editing = null; save(); refresh(); break;
      case "x-delete-msg": closeSheet(); (m.deleted = m.deleted || {})[id] = true; save(); toast("اتحذفت الرسالة"); refresh(); break;
      case "x-react": (m.reactions = m.reactions || {})[id] = v; save(); closeSheet(); NXL.chatFx.hearts(8); refresh(); break;
      case "x-voice-play": el.closest(".msg-bubble,.mx-voice")?.classList.toggle("playing");
        el.querySelector(".voice-wave,.mx-wave")?.classList.toggle("playing"); toast("تشغيل فويس (محاكاة) 🎙️"); break;
      case "x-voice-speed": toast("سرعة التشغيل: 1.5x (محاكاة)"); break;
      case "x-voice-record": toast("اضغط مطولًا للتسجيل — فويس تجريبي 🎙️"); break;
      case "x-poll-vote": (m.pollVotes = m.pollVotes || {})[id] = isNaN(+v) ? v : +v; save(); refresh(); break;
      case "x-poll": sheet(`<h3>استطلاع جديد</h3><form id="x-poll-form" data-id="${esc(id || "")}">
        <input class="input" id="x-poll-question" placeholder="السؤال…" required style="margin-bottom:10px">
        <input class="input" id="x-poll-a" placeholder="اختيار 1" required style="margin-bottom:10px">
        <input class="input" id="x-poll-b" placeholder="اختيار 2" required style="margin-bottom:12px">
        <button class="btn btn-primary btn-block">إرسال الاستطلاع</button></form>`); break;
      case "x-picker-tab": m.pickerTab = v; m.pickerOpen = true; save(); refresh(); break;
      case "x-stickers": m.pickerOpen = m.pickerOpen === false ? true : false; save(); refresh(); break;
      case "x-sticker-pack": toast("حزمة ملصقات: " + (v || "حب")); break;
      case "x-emoji-send": case "x-sticker-send": case "x-gif-send": pushChat(id, v || "❤️"); break;
      case "x-attach": sheet(`<h3>إرفاق</h3>
        ${[["🖼️ صورة","رفع الصور مع الباك إند"],["🎥 فيديو","رفع الفيديو مع الباك إند"],["📄 ملف كبير","إرسال ملفات كبيرة على طريقة تيليجرام — مع الباك إند"],["📍 موقع","مشاركة الموقع بموافقتك فقط"],["👤 جهة اتصال","مشاركة جهة اتصال"]].map(x =>
          `<button class="list-row" data-action="toast" data-msg="${x[1]}"><span class="grow bold">${x[0]}</span></button>`).join("")}`); break;
      case "x-schedule": sheet(`<h3>رسالة مجدولة</h3><form id="x-schedule-form" data-id="${esc(id || "")}">
        <input class="input" id="x-schedule-input" placeholder="الرسالة…" required style="margin-bottom:10px">
        <input class="input" id="x-schedule-at" type="datetime-local" required style="margin-bottom:12px">
        <button class="btn btn-primary btn-block">جدولة</button></form>`); break;
      case "x-schedule-send": { const it = (m.scheduled || []).find(x => x.id === id);
        if (it) { m.scheduled = m.scheduled.filter(x => x.id !== id); save(); pushChat(it.chatId, it.text); } break; }
      case "x-schedule-cancel": m.scheduled = (m.scheduled || []).filter(x => x.id !== id); save(); refresh(); break;
      case "x-scheduled-list": sheet(`<h3>الرسائل المجدولة</h3>` + ((m.scheduled || []).length
        ? m.scheduled.map(x => `<div class="list-row"><span class="grow">${esc(x.text)}<br><small class="muted">${esc(x.at)}</small></span>
            <button class="btn" data-action="x-schedule-send" data-id="${esc(x.id)}">إرسال الآن</button></div>`).join("")
        : `<p class="muted" style="padding:14px 0">مفيش رسائل مجدولة</p>`)); break;
      case "x-disappearing": toggleBag("disappearing", id || "chat", "رسائل مختفية: مفعلة ⏳", "رسائل مختفية: مقفولة"); break;
      case "x-secret": go("secretchat"); break;
      case "x-secret-start": (m.secret = m.secret || {})[id] = true; save(); toast("بدأت محادثة سرية 🔒 (واجهة تجريبية)"); go("chat", id); break;
      case "x-chat-theme": { const themes = ["وردي","ليلي","قلوب","هادي"];
        m.chatTheme = themes[(themes.indexOf(m.chatTheme || "وردي") + 1) % themes.length];
        save(); toast("ثيم الشات: " + m.chatTheme); refresh(); break; }
      case "x-note": toast("ملحوظة: " + (v || "")); break;
      case "x-signout": NXL.backend.signOut(); toast("تم تسجيل الخروج"); setTimeout(refresh, 600); break;
      /* hubs (deprioritized, kept working) */
      case "x-channel-open": case "x-community-open": case "x-group-open": toast("فتح (تجريبي)"); break;
      case "x-channel-join": toggleBag("joinedChannels", id, "انضميت للقناة", "لغيت الانضمام"); break;
      case "x-community-join": toggleBag("joinedCommunities", id, "انضميت للمجتمع", "لغيت الانضمام"); break;
      case "x-group-join": toggleBag("joinedGroups", id, "انضميت للمجموعة", "لغيت الانضمام"); break;
      case "x-channel-create": case "x-community-create": case "x-group-create": toast("الإنشاء الكامل مع الباك إند"); break;
      case "x-topic": toast("موضوع: " + (v || "")); break;
      case "x-slowmode": { const opts = [0, 10, 30, 60]; m.slowMode = m.slowMode || {};
        m.slowMode[id] = opts[(opts.indexOf(m.slowMode[id] ?? +v ?? 0) + 1) % opts.length];
        save(); toast(m.slowMode[id] ? `الوضع البطيء: ${m.slowMode[id]} ثانية` : "الوضع البطيء مقفول"); refresh(); break; }
      case "x-admin": sheet(`<h3>أدوات الإدارة</h3>
        ${["تثبيت رسالة","كتم عضو","حظر عضو","تعديل الصلاحيات","رابط دعوة"].map(x =>
          `<button class="list-row" data-action="toast" data-msg="${x} — مع الباك إند"><span class="grow bold">${x}</span></button>`).join("")}`); break;
      case "x-bot-open": (m.botUsed = m.botUsed || {})[id] = true; save();
        sheet(`<h3>🤖 بوت / تطبيق مصغر</h3><p class="muted" style="line-height:1.8">واجهة تجريبية — البوتات الحقيقية مع الباك إند.</p>
        <button class="btn btn-primary btn-block" style="margin-top:12px" data-action="close-sheet">تمام</button>`); break;
      case "x-bot-command": toast("أمر: " + (v || "")); break;
      case "x-status-view": toast("حالة (تجريبي)"); break;
      case "x-status-media": toast("رفع حالة بالصور مع الباك إند"); break;
      case "x-close-friend": go("closefriends"); break;
      case "x-saved-open": toast("رسالة محفوظة"); break;
      case "x-saved-remove": m.savedMsgs = (m.savedMsgs || []).filter((_, i) => i !== +el.dataset.i); save(); refresh(); break;
      case "x-broadcast-select": toggleBag("broadcastSel", id, "اتحددت القائمة", "اتشال التحديد"); break;
      /* social-plus */
      case "x-close-toggle": toggleBag("closeFriends", id, "بقى من المقربين 💚", "اتشال من المقربين"); break;
      case "x-note-reply": toast("رد على الملحوظة (تجريبي)"); break;
      case "x-note-delete": m.notes = (m.notes || []).filter((_, i) => i !== +el.dataset.i); save(); refresh(); break;
      case "x-live-start": m.liveOn = !m.liveOn; save(); toast(m.liveOn ? "بدأ البث 🔴 (تجريبي)" : "انتهى البث"); refresh(); break;
      case "x-live-invite": case "x-live-share": toast("دعوة/مشاركة البث (تجريبي)"); break;
      case "x-live-like": NXL.chatFx.hearts(10); break;
      case "x-collab-invite": toggleBag("collab", id, "اتبعتت دعوة مشاركة", "اتلغت الدعوة"); break;
      case "x-collab-media": toast("اختيار ميديا مع الباك إند"); break;
      case "x-remix": case "x-remix-pick": m.remix = { ...(m.remix || {}), picked: id }; save(); refresh(); break;
      case "x-remix-layout": m.remix = { ...(m.remix || {}), layout: el.dataset.layout }; save(); refresh(); break;
      case "x-sticker-add": (m.storyStickers = m.storyStickers || []).push({ type: el.dataset.type, text: el.dataset.label || el.dataset.type, a: "أيوه", b: "لأ" }); save(); refresh(); break;
      case "x-sticker-vote": toast("اتسجل صوتك ✓"); break;
      case "x-sticker-remove": m.storyStickers = (m.storyStickers || []).filter((_, i) => i !== +el.dataset.i); save(); refresh(); break;
      case "x-highlight-cover": toast("غلاف: " + (el.dataset.name || "")); break;
      case "x-highlight-remove": m.highlightsEdit = (m.highlightsEdit || []).filter((_, i) => i !== +el.dataset.i); save(); refresh(); break;
      case "x-insights-range": m.insightsRange = el.dataset.range; save(); refresh(); break;
      case "x-insights-post": toast("تفاصيل المنشور (تجريبي)"); break;
      case "x-insights-export": toast("تصدير الرؤى مع الباك إند"); break;
      case "x-verify-fix": toast("كمّل الشرط ده الأول"); break;
      case "x-verify-manage": toast("إدارة التوثيق مع الباك إند"); break;
      case "x-bc-join": toggleBag("bcJoined", id, "انضميت لقناة البث", "لغيت الانضمام"); break;
      /* nxl-plus */
      case "x-cc-like": NXL.chatFx.hearts(12); break;
      case "x-cal-remind": toast("هيوصلك تذكير ⏰"); break;
      case "x-cal-delete": m.calendar = (m.calendar || []).filter((_, i) => i !== +el.dataset.i); save(); refresh(); break;
      case "x-wallet-deposit": { const g = (m.wallet?.goals || [])[+el.dataset.i];
        if (g) { g.saved = (g.saved || 0) + 100; save(); toast("اتضاف 100 ج.م للهدف 💰"); refresh(); } break; }
      case "x-wallet-delete": if (m.wallet) m.wallet.goals = (m.wallet.goals || []).filter((_, i) => i !== +el.dataset.i); save(); refresh(); break;
      case "x-vault-open": { const it = (m.vault || [])[+el.dataset.i];
        if (it) modal(`<div class="premium-card"><div class="gold bold">🌸 ذكرى من خزنتكم</div>
          <h3 style="margin:12px 0">${esc(it.title || "")}</h3><p style="line-height:1.9">${esc(it.text || "")}</p>
          <p class="rose small" style="margin-top:10px">${esc(it.date || "")}</p></div>
          <button class="btn btn-primary btn-block" style="margin-top:14px" data-action="close-modal">إغلاق</button>`); break; }
      case "x-vault-delete": m.vault = (m.vault || []).filter((_, i) => i !== +el.dataset.i); save(); refresh(); break;
      case "x-vault-share": toast("مشاركة الذكرى مع شريكك ❤️"); break;
      case "x-saraha-reply": { const t = val("x-saraha-input-" + id); if (!t) { toast("اكتب ردك الأول"); break; }
        (m.sarahaReplies = m.sarahaReplies || {})[id] = t; save(); toast("اتبعت الرد من غير ما يعرفك 🤫"); refresh(); break; }
      case "x-saraha-share": toast("انسخ رابط صراحتك وشاركه 🤫"); break;
      case "x-saraha-report": toast("اتبعت بلاغ للمراجعة"); break;
      case "x-saraha-delete": (m.sarahaDeleted = m.sarahaDeleted || {})[id] = true; save(); refresh(); break;
      case "x-disc-like": (m.discoveryLiked = m.discoveryLiked || {})[id] = "like"; save(); NXL.chatFx.hearts(10); refresh(); break;
      case "x-disc-pass": (m.discoveryLiked = m.discoveryLiked || {})[id] = "pass"; save(); refresh(); break;
      case "x-disc-profile": toast("بروفايل (تجريبي)"); break;
      case "x-disc-reset": m.discoveryLiked = {}; save(); refresh(); break;
      case "x-safe-arrived": m.safeCheckin = null; save(); toast("حمد الله على السلامة ❤️"); refresh(); break;
      case "x-safe-stop": m.safeCheckin = null; save(); toast("اتوقف تسجيل الأمان"); refresh(); break;
      case "x-safe-sos": toast("SOS تجريبي — مش بيتصل بحد فعليًا"); break;
      case "x-health-answer": (m.health = m.health || {})[el.dataset.q] = +v; save(); refresh(); break;
      case "x-health-reset": m.health = {}; save(); refresh(); break;
      case "x-ai-prompt": m.aiChat = [...(m.aiChat || []), { me: true, text: el.dataset.text }]; save(); refresh();
        NXL.ai.ask("chat", el.dataset.text).then(r => { m.aiChat.push({ me: false, text: r.text }); save(); refresh(); }); break;
      case "x-ai-clear": m.aiChat = []; save(); refresh(); break;
      case "x-share-toggle": m[el.dataset.key] = !m[el.dataset.key]; save();
        toast(m[el.dataset.key] ? "المشاركة مفعلة بموافقتك ✓" : "المشاركة مقفولة"); refresh(); break;
      case "x-mood-pick": m.mood = el.dataset.mood; save(); toast("مزاجك اتشارك مع شريكك " + el.dataset.mood); refresh(); break;
      case "x-reward-claim": if (el.dataset.claimed) toast("خدتها قبل كده 🎁");
        else if (!el.dataset.unlocked) toast("لسه مقفولة — كمّل السلسلة 🔥");
        else { (m.streakRewards = m.streakRewards || {})[el.dataset.level] = true; save(); NXL.chatFx.hearts(22); toast("مبروك المكافأة 🎉"); refresh(); } break;
      default: toast("قريبًا على NXL ✨");
    }
  });

  document.addEventListener("submit", async e => {
    const f = e.target; if (!f.id || !f.id.startsWith("x-")) return;
    e.preventDefault(); const m = M(), s = st();
    const done = (msg, route) => { save(); if (msg) toast(msg); closeSheet(); route ? go(route) : refresh(); };
    switch (f.id) {
      case "x-login-form": try { await NXL.backend.signIn(val("x-login-id"), document.getElementById("x-login-pass").value);
          toast("أهلًا بيك على NXL ❤️"); setTimeout(() => go("home"), 700); }
        catch (err) { toast("الدخول فشل: اتأكد من البيانات"); } break;
      case "x-chat-form": { const t = val("x-chat-input"); if (!t) break;
        if (m.editing) { (m.edited = m.edited || {})[m.editing] = t; m.editing = null; done("اتعدلت الرسالة"); break; }
        const prefix = m.replyTo ? "↩️ " : ""; m.replyTo = null; save(); pushChat(f.dataset.id, prefix + t); break; }
      case "x-edit-form": (m.edited = m.edited || {})[f.dataset.id] = val("x-edit-input"); m.editing = null; done("اتعدلت الرسالة ✏️"); break;
      case "x-poll-form": pushChat(f.dataset.id || "m1", `📊 ${val("x-poll-question")}\n• ${val("x-poll-a")}\n• ${val("x-poll-b")}`); closeSheet(); break;
      case "x-schedule-form": (m.scheduled = m.scheduled || []).push({ id: "s" + Date.now(), chatId: f.dataset.id || "m1", text: val("x-schedule-input"), at: val("x-schedule-at") }); done("اتجدولت الرسالة ⏰"); break;
      case "x-status-form": m.statusText = val("x-status-input"); done("اتنشرت حالتك ✓"); break;
      case "x-saved-form": (m.savedMsgs = m.savedMsgs || []).unshift(val("x-saved-input")); done("اتحفظت 📌"); break;
      case "x-broadcast-form": (m.broadcastSent = m.broadcastSent || []).unshift(val("x-broadcast-input")); done("اتبعتت لقائمة البث 📣"); break;
      case "x-broadcast-list-form": done("اتعملت قائمة بث جديدة"); break;
      case "x-channel-form": case "x-community-form": case "x-group-form": done("اتعملت (تجريبي)"); break;
      case "x-note-form": (m.notes = m.notes || []).unshift({ text: val("x-note-input"), time: "الآن" }); done("اتنشرت ملحوظتك 🎵"); break;
      case "x-live-form": toast("اتبعت تعليقك في البث"); f.reset(); break;
      case "x-collab-form": done("اتنشر المنشور المشترك 🎉", "home"); break;
      case "x-sticker-form": (m.storyStickers = m.storyStickers || []).push({ type: "poll", text: val("x-sticker-text"), a: val("x-sticker-a") || "أيوه", b: val("x-sticker-b") || "لأ" }); done("اتضاف الملصق ✨"); break;
      case "x-highlight-form": (m.highlightsEdit = m.highlightsEdit || []).push({ name: val("x-highlight-name"), label: "⭐" }); done("اتضافت المميزة"); break;
      case "x-verify-form": m.verified = "pending"; done("اتبعت طلب التوثيق ✓"); break;
      case "x-bc-form": done("اتعملت قناة البث 📣"); break;
      case "x-cc-form": (m.ccPosts = m.ccPosts || []).unshift({ text: val("x-cc-input"), time: "الآن" }); done("اتنشر في قناتكم ❤️"); break;
      case "x-cal-form": (m.calendar = m.calendar || []).unshift({ title: val("x-cal-title"), date: val("x-cal-date"), time: val("x-cal-time"), place: val("x-cal-place") }); done("اتضاف لتقويمكم 📅"); break;
      case "x-wallet-form": m.wallet = m.wallet || { balance: 0, goals: [] };
        m.wallet.goals.unshift({ title: val("x-wallet-title"), target: +val("x-wallet-target") || 0, saved: +val("x-wallet-saved") || 0 }); done("اتضاف الهدف 💰"); break;
      case "x-vault-form": (m.vault = m.vault || []).unshift({ title: val("x-vault-title"), text: val("x-vault-text"), date: val("x-vault-date") }); done("اتخزنت الذكرى 🌸"); break;
      case "x-safe-form": m.safeCheckin = { place: val("x-safe-place"), time: val("x-safe-time"), contact: val("x-safe-contact") }; done("تسجيل الأمان شغال 🛡️"); break;
      case "x-ai-form": { const t = val("x-ai-input"); if (!t) break;
        m.aiChat = [...(m.aiChat || []), { me: true, text: t }]; save(); refresh();
        const r = await NXL.ai.ask("chat", t); m.aiChat.push({ me: false, text: r.text }); save(); refresh(); break; }
    }
  });
  document.addEventListener("input", e => {
    if (e.target.id === "x-chat-search") { M().chatSearch = e.target.value; save();
      clearTimeout(window.__nxlCS); window.__nxlCS = setTimeout(() => { refresh();
        const i = document.getElementById("x-chat-search"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300); }
    if (e.target.id === "x-chat-find") { M().chatFind = e.target.value; save();
      clearTimeout(window.__nxlCF); window.__nxlCF = setTimeout(() => { refresh();
        const i = document.getElementById("x-chat-find"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300); }
  });
  // bind chat FX after each render
  const obs = new MutationObserver(() => NXL.chatFx && NXL.chatFx.bind());
  obs.observe(document.getElementById("screen"), { childList: true });
})();
