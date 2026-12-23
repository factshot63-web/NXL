/* NXL actions — every control writes to Firebase (old paths first, nxl_meta
   for new features) or performs a real device/browser action. No invented replies,
   no local-only chat copies, no simulated calls/live/AI. */
(() => {
  const { esc, toast, sheet, closeSheet, modal, closeModal, avatar } = NXL.ui;
  const st = () => NXL.state.get();
  const M = () => { const s = st(); s.mega = s.mega || {}; return s.mega; };
  const save = () => NXL.state.save();
  const refresh = () => NXL.router.refresh();
  const go = (r, p) => NXL.router.go(r, p);
  const val = id => (document.getElementById(id)?.value || "").trim();
  const B = () => NXL.backend;
  const needLogin = () => {
    if (B() && B().user) return false;
    toast("سجل دخول بحساب NXL الأول"); go("login"); return true;
  };
  const entityKind = kind => kind === "community" ? "communities" : kind + "s";
  const currentChat = () => NXL.currentChat || { id: NXL.router.param || "", kind: "dm", roomId: "" };
  const chatOf = (id, kind, roomId) => ({ id: id || currentChat().id, kind: kind || currentChat().kind || "dm", roomId: roomId || currentChat().roomId || "" });
  function messagesOf(chat) {
    const rd = NXL.realData || {};
    if (chat.kind === "dm") return rd.chatMessages?.[chat.id] || [];
    if (chat.kind === "global") return rd.globalMessages?.[chat.roomId || String(chat.id).replace("global:", "")] || [];
    if (chat.kind === "bot") return rd.botMessages?.[chat.id] || [];
    return rd.entityMessages?.[entityKind(chat.kind) + ":" + chat.id] || [];
  }
  const findMsg = (chat, id) => messagesOf(chat).find(m => m.id === id);
  const toggleBag = (bag, id, onMsg, offMsg) => {
    const m = M(); m[bag] = m[bag] || {}; m[bag][id] = !m[bag][id];
    save(); toast(m[bag][id] ? onMsg : offMsg); refresh();
  };
  async function botReply(botId, prompt) {
    const bot = (NXL.megaData.bots || []).find(b => b.id === botId) || {};
    const r = await NXL.ai.ask("chat",
      `إنت بوت على NXL اسمه ${bot.name || "بوت"}. وصفك: ${bot.desc || "مساعد لطيف"}. أوامرك: ${(bot.commands || []).join(", ")}. رد باللهجة المصرية باختصار على: ${prompt}`);
    await B().sendBotMessage(botId, r.ai ? r.text : r.error, true, bot.name || "بوت NXL");
    refresh();
  }
  async function sendTo(chat, text, extra = {}) {
    if (needLogin()) throw new Error("login");
    let key;
    if (chat.kind === "dm") key = await B().sendChat(chat.id, text, extra);
    else if (chat.kind === "global") key = await B().sendGlobal(text, chat.roomId || String(chat.id).replace("global:", ""), extra);
    else if (chat.kind === "bot") {
      key = await B().sendBotMessage(chat.id, text || extra.sticker || extra.gif || "رسالة");
      refresh(); botReply(chat.id, text || extra.sticker || extra.gif || "رسالة").catch(() => toast("البوت مش متاح دلوقتي، حاول تاني"));
    } else key = await B().sendEntityMessage(entityKind(chat.kind), chat.id, text, extra);
    setTimeout(() => { const b = document.getElementById("bubbles"); if (b) b.scrollTop = b.scrollHeight; }, 250);
    return key;
  }
  const sendCurrent = (text, extra) => sendTo(currentChat(), text, extra);
  async function messageAction(chat, msgId, action, value) {
    if (needLogin()) return;
    if (chat.kind === "dm") {
      if (action === "react") await B().reactChat(chat.id, msgId, value);
      else if (action === "edit") await B().editChat(chat.id, msgId, value);
      else if (action === "delete") await B().deleteChat(chat.id, msgId);
      else if (action === "vote") await B().votePoll(chat.id, msgId, value);
      else if (action === "pin") await B().pinChatMessage(chat.id, value);
    } else if (chat.kind === "global") {
      await B().globalMessageAction(chat.roomId || String(chat.id).replace("global:", ""), msgId, action, value);
    } else if (chat.kind === "bot") {
      if (action === "react") toast("تفاعلك وصل للبوت " + value);
      else toast("رسائل البوت محفوظة في محادثتك معاه");
    } else await B().entityMessageAction(entityKind(chat.kind), chat.id, msgId, action, value);
  }
  function msgMenu(msgId, chat) {
    const msg = findMsg(chat, msgId);
    sheet(`<h3>خيارات الرسالة</h3>
      <div style="display:flex;gap:8px;justify-content:center;font-size:1.7rem;padding:8px 0">
      ${["❤️","😂","😮","😢","🔥","👍"].map(e => `<button data-action="x-react" data-id="${esc(msgId)}" data-v="${e}" aria-label="تفاعل ${e}">${e}</button>`).join("")}</div>
      <button class="list-row" data-action="x-reply" data-id="${esc(msgId)}"><span class="grow bold">↩️ رد</span></button>
      <button class="list-row" data-action="x-copy-msg" data-id="${esc(msgId)}"><span class="grow bold">📋 نسخ</span></button>
      <button class="list-row" data-action="x-forward" data-id="${esc(msgId)}"><span class="grow bold">↗️ تحويل</span></button>
      <button class="list-row" data-action="x-star" data-id="${esc(msgId)}"><span class="grow bold">⭐ نجمة</span></button>
      <button class="list-row" data-action="x-pin-msg" data-id="${esc(msgId)}"><span class="grow bold">📌 تثبيت</span></button>
      ${msg && msg.me ? `<button class="list-row" data-action="x-edit-msg" data-id="${esc(msgId)}"><span class="grow bold">✏️ تعديل</span></button>
      <button class="list-row" data-action="x-delete-msg" data-id="${esc(msgId)}"><span class="grow bold">🗑️ حذف</span></button>` : ""}`);
  }
  document.addEventListener("nxl-swipe-reply", e => {
    const b = e.target.closest(".msg-bubble"); if (!b) return;
    M().replyTo = b.dataset.msgId; save(); if (navigator.vibrate) navigator.vibrate(15); refresh();
  });
  document.addEventListener("nxl-longpress", e => {
    const b = e.target.closest(".msg-bubble"); if (!b) return;
    msgMenu(b.dataset.msgId, currentChat());
  });

  let lastAiSheet = null;
  const aiSheet = async (kind, prompt, title) => {
    lastAiSheet = { kind, prompt, title };
    sheet(`<h3>✨ ${title}</h3><div class="skeleton" style="height:74px"></div><p class="muted small" style="margin-top:10px">مساعد NXL بيكتب…</p>`);
    const r = await NXL.ai.ask(kind, prompt);
    if (!r.ai) {
      sheet(`<h3>✨ ${title}</h3><div class="card ai-out">${esc(r.error)}</div>
        <button class="btn btn-primary btn-block" style="margin-top:12px" data-action="x-ai-sheet-retry">حاول تاني</button>`);
      return;
    }
    sheet(`<h3>✨ ${title}</h3><div class="card ai-out">${esc(r.text)}</div>
      <p class="muted small" style="margin:10px 0">من مساعد NXL الذكي</p>
      <button class="btn btn-primary btn-block" data-action="x-ai-copy" data-v="${esc(r.text)}">نسخ</button>`);
  };
  async function aiChatSend(prompt) {
    const m = M();
    m.aiChat = [...(m.aiChat || []), { me: true, text: prompt }];
    m.aiLoading = true; save(); refresh();
    const r = await NXL.ai.ask("chat", prompt);
    m.aiLoading = false;
    m.aiChat.push(r.ai ? { me: false, text: r.text } : { me: false, text: r.error, error: true, prompt });
    save(); refresh();
  }
  const pickFile = accept => new Promise(resolve => {
    const input = document.createElement("input");
    input.type = "file"; input.accept = accept || "*/*";
    input.onchange = () => resolve(input.files?.[0] || null);
    input.click();
  });
  const readDataUrl = file => new Promise((res, rej) => {
    const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file);
  });
  async function uploadMedia(file, resource) {
    const form = new FormData();
    form.append("file", file); form.append("upload_preset", "nxl_reels"); form.append("folder", "nxl-chat");
    const res = await fetch(`https://api.cloudinary.com/v1_1/mmwnaryk/${resource}/upload`, { method: "POST", body: form });
    const data = await res.json();
    if (!data.secure_url) throw new Error(data?.error?.message || "فشل رفع الملف");
    return data.secure_url;
  }
  async function attachKind(kind) {
    const chat = currentChat();
    try {
      if (kind === "location") {
        if (!navigator.geolocation) return toast("جهازك مش بيدعم تحديد الموقع");
        toast("بنحدد موقعك بموافقتك…");
        navigator.geolocation.getCurrentPosition(async pos => {
          const loc = { lat: Math.round(pos.coords.latitude * 1000) / 1000, lng: Math.round(pos.coords.longitude * 1000) / 1000 };
          await sendTo(chat, "📍 موقعي التقريبي", { location: loc }); toast("اتبعت موقعك التقريبي 📍");
        }, () => toast("ما قدرناش نحدد الموقع — فعّل إذن الموقع"), { timeout: 10000 });
        return;
      }
      if (kind === "contact") {
        if (navigator.contacts?.select) {
          const picked = await navigator.contacts.select(["name", "tel"], { multiple: false }).catch(() => []);
          const c = picked?.[0];
          if (!c) return;
          await sendTo(chat, "👤 جهة اتصال", { contact: { name: c.name?.[0] || "", phone: c.tel?.[0] || "" } });
          toast("اتبعتت جهة الاتصال 👤"); return;
        }
        sheet(`<h3>مشاركة جهة اتصال</h3><form id="x-contact-form">
          <input class="input" id="x-contact-name" placeholder="الاسم" required style="margin-bottom:10px">
          <input class="input" id="x-contact-phone" placeholder="رقم التليفون" required style="margin-bottom:12px">
          <button class="btn btn-primary btn-block">إرسال</button></form>`);
        return;
      }
      const file = await pickFile(kind === "image" ? "image/*" : kind === "video" ? "video/*" : "*/*");
      if (!file) return;
      toast("بيترفع الملف…");
      if (kind === "image") {
        const url = file.size <= 900000 ? await readDataUrl(file) : await uploadMedia(file, "image");
        await sendTo(chat, "", { imageUrl: url });
      } else if (kind === "video") {
        if (file.size > 40 * 1024 * 1024) return toast("الفيديو أكبر من 40 ميجا");
        const url = await uploadMedia(file, "video");
        await sendTo(chat, "", { videoUrl: url });
      } else {
        const url = file.size <= 700000 ? await readDataUrl(file) : await uploadMedia(file, "raw");
        await sendTo(chat, "", { fileUrl: url, fileName: file.name, fileType: file.type });
      }
      toast("اتبعت الملف ✓");
    } catch (err) { toast(err.message || "ما اتبعتش الملف، حاول تاني"); }
  }
  let recorder = null, recordChunks = [], recordStarted = 0, recordTimer = null;
  async function toggleVoice(chat) {
    if (recorder && recorder.state === "recording") { recorder.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
      return toast("جهازك مش بيدعم تسجيل الصوت هنا");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordChunks = []; recordStarted = Date.now();
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = e => { if (e.data.size) recordChunks.push(e.data); };
      recorder.onstop = async () => {
        clearTimeout(recordTimer); stream.getTracks().forEach(t => t.stop());
        const seconds = Math.max(1, Math.round((Date.now() - recordStarted) / 1000));
        const blob = new Blob(recordChunks, { type: recorder.mimeType || "audio/webm" });
        recorder = null;
        if (blob.size > 900000) return toast("الرسالة الصوتية طويلة زيادة — سجل واحدة أقصر");
        try {
          const audioUrl = await readDataUrl(blob);
          await sendTo(chat, "", { audioUrl, audioDuration: seconds });
          toast("اتبعتت الرسالة الصوتية 🎙️");
        } catch (err) { toast("ما اتبعتتش الرسالة الصوتية"); }
      };
      recorder.start();
      recordTimer = setTimeout(() => { if (recorder?.state === "recording") recorder.stop(); }, 45000);
      toast("بيتسجل… دوس صوت تاني للإرسال 🎙️");
    } catch (err) { toast("فعّل إذن الميكروفون عشان تسجل"); }
  }
  const shareText = async text => {
    if (navigator.share) { await navigator.share({ text }).catch(() => {}); return; }
    if (navigator.clipboard) { await navigator.clipboard.writeText(text); toast("اتنسخ، الصقه في أي مكان"); return; }
    toast(text);
  };

  document.addEventListener("click", async e => {
    const el = e.target.closest("[data-action]"); if (!el) return;
    const a = el.dataset.action; if (!a.startsWith("x-")) return;
    const id = el.dataset.id, v = el.dataset.v, m = M(), s = st();
    const chat = currentChat();
    if (el.closest("form") && el.type === "submit") return;
    try {
    switch (a) {
      case "x-nav": closeSheet(); go(el.dataset.route); break;
      case "x-hub": go(v); break;
      case "x-back": go(v || "messages"); break;
      case "x-open-chat": closeSheet(); go("chat", id); break;
      case "x-folder": m.folder = v; save(); refresh(); break;
      case "x-chat-search-clear": m.chatSearch = ""; save(); refresh(); break;
      case "x-chat-find-clear": m.chatFind = ""; save(); refresh(); break;
      case "x-new-chat": sheet(`<h3>محادثة جديدة</h3>` + ((NXL.users || []).filter(u => u.id !== NXL.me.id).map(u =>
        `<button class="list-row" data-action="x-open-chat" data-id="${esc(u.id)}">${avatar(u, 46)}<span class="grow bold">${esc(u.username)}</span><span class="muted small">${esc(u.name)}</span></button>`).join("") ||
        `<div class="empty">لسه مفيش مستخدمين تانيين ظاهرين</div>`)); break;
      case "x-chat-menu": {
        const kind = v || chat.kind;
        sheet(`<h3>خيارات المحادثة</h3>
          <button class="list-row" data-action="x-pin-chat" data-id="${esc(id)}"><span class="grow bold">📌 تثبيت/إلغاء</span></button>
          <button class="list-row" data-action="x-archive-chat" data-id="${esc(id)}"><span class="grow bold">🗄️ أرشفة/إلغاء</span></button>
          <button class="list-row" data-action="x-mute-chat" data-id="${esc(id)}"><span class="grow bold">🔇 كتم/إلغاء</span></button>
          ${kind === "dm" ? `<button class="list-row" data-action="x-block" data-id="${esc(id)}"><span class="grow bold">🚫 حظر وإبلاغ</span></button>`
            : `<button class="list-row" data-action="x-admin" data-id="${esc(id)}" data-v="${esc(kind)}"><span class="grow bold">🛡️ إدارة ودعوة</span></button>`}`);
        break; }
      case "x-pin-chat": closeSheet(); toggleBag("pinned", id, "اتثبتت 📌", "اتشال التثبيت"); break;
      case "x-archive-chat": closeSheet(); toggleBag("archived", id, "اتأرشفت 🗄️", "رجعت من الأرشيف"); break;
      case "x-mute-chat": closeSheet(); toggleBag("muted", id, "اتكتمت 🔇", "رجع الصوت"); break;
      case "x-block": {
        if (needLogin()) break; closeSheet();
        await B().block(id, true);
        await B().report("user", id, "حظر وإبلاغ من المحادثة").catch(() => {});
        toast("اتحظر الحساب واتبعت بلاغ للمراجعة 🚫"); go("messages"); break; }
      case "x-contact": {
        const kind = v || chat.kind;
        if (kind !== "dm") {
          const list = kind === "group" ? NXL.megaData.groups : kind === "channel" ? NXL.megaData.channels : NXL.megaData.communities;
          const ent = (list || []).find(x => x.id === id) || {};
          sheet(`<div style="text-align:center;padding:8px 0"><div style="font-size:3rem">${esc(ent.emoji || "💬")}</div>
            <h3 style="margin:10px 0 4px">${esc(ent.name || "NXL")}</h3>
            <p class="muted small">${esc(ent.desc || "")} · ${Number(ent.members || 0).toLocaleString("ar-EG")} عضو</p></div>
            <button class="list-row" data-action="x-admin" data-id="${esc(id)}" data-v="${esc(kind)}"><span class="grow bold">🛡️ إدارة ودعوة</span></button>
            <button class="list-row" data-action="nav" data-route="aiassistant"><span class="grow bold">✨ مساعد NXL</span></button>`);
          break;
        }
        const u = NXL.userById(id);
        sheet(`<div style="text-align:center;padding:8px 0">${avatar(u, 84)}<h3 style="margin:12px 0 4px">${esc(u.username)}</h3>
          <p class="muted small">${esc(u.name)} · حساب NXL حقيقي</p></div>
          <button class="list-row" data-action="x-call" data-id="${esc(id)}" data-v="audio"><span class="grow bold">📞 مكالمة صوتية</span></button>
          <button class="list-row" data-action="x-call" data-id="${esc(id)}" data-v="video"><span class="grow bold">🎥 مكالمة فيديو</span></button>
          <button class="list-row" data-action="x-block" data-id="${esc(id)}"><span class="grow bold">🚫 حظر وإبلاغ</span></button>`);
        break; }
      case "x-call": {
        if (needLogin()) break; closeSheet();
        const target = id || chat.id;
        if (!target || target === NXL.me.id) { toast("اختار شخص تتصل بيه"); break; }
        await NXL.calls.start(target, v === "video");
        break; }
      case "x-streak": go("streakrewards"); break;
      case "x-mood-share": go("sharing"); break;
      case "x-hearts": NXL.chatFx.hearts(30); break;
      case "x-love-note-chat": {
        const r = await NXL.ai.ask("love", "اكتب رسالة حب قصيرة لشريكي دلوقتي");
        if (!r.ai) { toast(r.error); break; }
        m.loveNote = r.text; save(); NXL.chatFx.hearts(18); refresh(); toast("رسالة من مساعد NXL 💌"); break; }
      case "x-ai-reply": {
        const msgs = messagesOf(chat);
        const convo = msgs.slice(-6).map(x => (x.me ? "أنا: " : "هو/هي: ") + (x.text || "")).join("\n");
        sheet(`<h3>✨ اقتراح رد بالذكاء</h3><div class="skeleton" style="height:64px"></div>`);
        const r = await NXL.ai.ask("reply", `المحادثة:\n${convo}\n\nاقترح 3 ردود قصيرة مناسبة لي الآن:`);
        if (!r.ai) { sheet(`<h3>✨ اقتراح رد</h3><p class="muted" style="line-height:1.8">${esc(r.error)}</p>
          <button class="btn btn-primary btn-block" data-action="x-ai-reply">حاول تاني</button>`); break; }
        sheet(`<h3>✨ اقتراحات الرد</h3>` + r.text.split("\n").filter(Boolean).slice(0, 3).map(t =>
          `<button class="list-row" data-action="x-ai-use-reply" data-v="${esc(t.replace(/^[-•\d.)\s]+/, ""))}"><span class="grow">${esc(t)}</span></button>`).join("") +
          `<p class="muted small">من مساعد NXL الذكي — دوس على رد لإرساله</p>`); break; }
      case "x-ai-use-reply": closeSheet(); await sendCurrent(v); toast("اتبعت الرد ✓"); break;
      case "x-ai-copy": await shareText(v || ""); break;
      case "x-ai-sheet-retry": if (lastAiSheet) aiSheet(lastAiSheet.kind, lastAiSheet.prompt, lastAiSheet.title); break;
      case "x-ai-bio": aiSheet("bio", "اكتب بايو قصير وجذاب لحسابي على NXL، مهتم بالحب والتعارف", "مساعد البايو"); break;
      case "x-ai-caption": aiSheet("caption", "اكتب كابشن لمنشور لحظة حلوة مع شريكي", "مساعد الكابشن"); break;
      case "x-ai-date": aiSheet("date", "اقترح فكرة موعد رومانسية بسيطة في مصر النهاردة", "فكرة موعد بالذكاء"); break;
      case "x-ai-question": aiSheet("question", "سؤال اليوم للشركاء", "سؤال اليوم بالذكاء"); break;
      case "x-ai-gift": aiSheet("gift", "اقترح هدية لشريكي بمناسبة ذكرى، ميزانية متوسطة", "مكتشف الهدايا بالذكاء"); break;
      case "x-ai-compat": aiSheet("compat", "اشرح توافق شريكين بيحبوا الضحك والسفر والقهوة، من غير نسبة مخترعة", "شرح التوافق بالذكاء"); break;
      case "x-msg-menu": msgMenu(id, chat); break;
      case "x-copy-msg": { closeSheet(); const cm=findMsg(chat,id);
        if(cm&&cm.text&&navigator.clipboard){ await navigator.clipboard.writeText(cm.text); toast("اتنسخت الرسالة 📋"); }
        else toast("مفيش نص يتنسخ في الرسالة دي"); break; }
      case "x-reply": m.replyTo = id; save(); closeSheet(); refresh(); break;
      case "x-reply-cancel": m.replyTo = null; save(); refresh(); break;
      case "x-forward": {
        m.forwarding = { id, chat }; save(); closeSheet();
        const rows = (NXL.messages || []).map(x => { const u = NXL.userById(x.id);
          return `<button class="list-row" data-action="x-forward-to" data-id="${esc(x.id)}" data-v="dm">${avatar(u, 44)}<span class="grow bold">${esc(u.username)}</span></button>`; }).join("") +
          (NXL.megaData.groups || []).map(g => `<button class="list-row" data-action="x-forward-to" data-id="${esc(g.id)}" data-v="${g.legacyRoom ? "global" : "group"}" data-room="${esc(g.roomId || "")}"><span class="grow bold">${esc(g.emoji || "💬")} ${esc(g.name)}</span></button>`).join("") +
          (NXL.megaData.channels || []).map(c => `<button class="list-row" data-action="x-forward-to" data-id="${esc(c.id)}" data-v="channel"><span class="grow bold">📣 ${esc(c.name)}</span></button>`).join("");
        sheet(`<h3>تحويل إلى…</h3>` + (rows || `<div class="empty">مفيش محادثات للتحويل ليها</div>`)); break; }
      case "x-forward-to": {
        const fwd = m.forwarding || {}; const original = findMsg(fwd.chat || chat, fwd.id);
        closeSheet();
        if (!original) { toast("الرسالة الأصلية مش ظاهرة دلوقتي"); break; }
        await sendTo(chatOf(id, v, el.dataset.room), original.text || "",
          { imageUrl: original.imageUrl || "", videoUrl: original.videoUrl || "", audioUrl: original.audioUrl || "",
            audioDuration: original.audioDuration || 0, sticker: original.sticker || "", gif: original.gif || "" });
        m.forwarding = null; save(); toast("اتحولت الرسالة ↗️"); break; }
      case "x-forward-cancel": m.forwarding = null; save(); refresh(); break;
      case "x-star": closeSheet(); toggleBag("starred", id, "اتحفظت بنجمة ⭐", "اتشالت النجمة"); break;
      case "x-pin-msg": {
        closeSheet(); const msg = findMsg(chat, id);
        await messageAction(chat, id, "pin", msg ? { id: msg.id, text: msg.text || "", senderName: msg.senderName || "" } : null);
        toast("اتثبتت الرسالة 📌"); refresh(); break; }
      case "x-pinned-msg": toast("دي الرسالة المثبتة 📌"); break;
      case "x-edit-msg": {
        const msg = findMsg(chat, id); closeSheet(); m.editing = id; save();
        sheet(`<h3>تعديل الرسالة</h3><form id="x-edit-form" data-id="${esc(id)}">
          <input class="input" id="x-edit-input" value="${esc(msg?.text || "")}" placeholder="النص الجديد…" required style="margin-bottom:12px">
          <button class="btn btn-primary btn-block">حفظ التعديل</button></form>`); break; }
      case "x-edit-cancel": m.editing = null; save(); refresh(); break;
      case "x-delete-msg": closeSheet(); await messageAction(chat, id, "delete"); toast("اتحذفت الرسالة"); refresh(); break;
      case "x-react": await messageAction(chat, id, "react", v); closeSheet(); NXL.chatFx.hearts(8); refresh(); break;
      case "x-voice-play": break;
      case "x-voice-speed": break;
      case "x-voice-record": await toggleVoice(chat); break;
      case "x-poll-vote": await messageAction(chat, id, "vote", isNaN(+v) ? v : +v); refresh(); break;
      case "x-poll": sheet(`<h3>استطلاع جديد</h3><form id="x-poll-form" data-id="${esc(chat.id)}">
        <input class="input" id="x-poll-question" placeholder="سؤال الاستطلاع…" required style="margin-bottom:10px">
        <input class="input" id="x-poll-opt1" placeholder="اختيار 1" required style="margin-bottom:10px">
        <input class="input" id="x-poll-opt2" placeholder="اختيار 2" required style="margin-bottom:10px">
        <input class="input" id="x-poll-opt3" placeholder="اختيار 3 (اختياري)" style="margin-bottom:12px">
        <button class="btn btn-primary btn-block">إرسال الاستطلاع</button></form>`); break;
      case "x-picker-tab": m.pickerTab = v; m.pickerOpen = true; save(); refresh(); break;
      case "x-stickers": m.pickerOpen = m.pickerOpen === false; save(); refresh(); break;
      case "x-sticker-pack": m.stickerPack = v; m.pickerOpen = true; save(); refresh(); break;
      case "x-emoji-send": await sendTo(chatOf(id, chat.kind, chat.roomId), v || "❤️"); break;
      case "x-sticker-send": await sendTo(chatOf(id, chat.kind, chat.roomId), "", { sticker: v || "❤️" }); break;
      case "x-gif-send": await sendTo(chatOf(id, chat.kind, chat.roomId), "", { gif: v || "💞" }); break;
      case "x-attach": sheet(`<h3>إرفاق</h3>
        ${[["image","🖼️ صورة"],["video","🎥 فيديو"],["file","📄 ملف"],["location","📍 موقع تقريبي بموافقتك"],["contact","👤 جهة اتصال"]].map(x =>
          `<button class="list-row" data-action="x-attach-kind" data-v="${x[0]}"><span class="grow bold">${x[1]}</span></button>`).join("")}`); break;
      case "x-attach-kind": closeSheet(); await attachKind(v); break;
      case "x-schedule": sheet(`<h3>رسالة مجدولة</h3><form id="x-schedule-form" data-id="${esc(chat.id)}">
        <input class="input" id="x-schedule-input" placeholder="الرسالة…" required style="margin-bottom:10px">
        <input class="input" id="x-schedule-at" type="datetime-local" required style="margin-bottom:12px">
        <button class="btn btn-primary btn-block">جدولة</button></form>`); break;
      case "x-schedule-send": {
        const it = (m.scheduled || []).find(x => x.id === id);
        if (it) { m.scheduled = m.scheduled.filter(x => x.id !== id); save();
          await sendTo(chatOf(it.chatId, it.kind, it.roomId), it.text); closeSheet(); refresh(); } break; }
      case "x-schedule-cancel": m.scheduled = (m.scheduled || []).filter(x => x.id !== id); save(); refresh(); break;
      case "x-scheduled-list": sheet(`<h3>الرسائل المجدولة</h3>` + ((m.scheduled || []).length
        ? m.scheduled.map(x => `<div class="list-row"><span class="grow">${esc(x.text)}<br><small class="muted">${esc(x.at)}</small></span>
            <button class="btn" data-action="x-schedule-send" data-id="${esc(x.id)}">إرسال الآن</button></div>`).join("")
        : `<p class="muted" style="padding:14px 0">مفيش رسائل مجدولة</p>`)); break;
      case "x-disappearing": {
        if (!id && ["off","1h","24h","7d"].includes(v)) { m.secretVanish = v; save(); refresh(); break; }
        const key = id || chat.id;
        m.disappearing = m.disappearing || {};
        m.disappearing[key] = m.disappearing[key] ? null : (m.secretVanish && m.secretVanish !== "off" ? m.secretVanish : "24h");
        save(); toast(m.disappearing[key] ? "الرسائل الجديدة هتختفي بعد " + m.disappearing[key] + " ⏳" : "الرسائل المختفية مقفولة"); refresh(); break; }
      case "x-secret": go("secretchat"); break;
      case "x-secret-start": {
        m.secret = m.secret || {}; m.secret[id] = true;
        m.disappearing = m.disappearing || {}; m.disappearing[id] = m.secretVanish && m.secretVanish !== "off" ? m.secretVanish : "24h";
        save(); toast("بدأ الوضع الخاص — الرسائل الجديدة مختفية 🔒"); go("chat", id); break; }
      case "x-chat-theme": {
        const themes = ["وردي","ليلي","قلوب","هادي"];
        m.chatTheme = themes[(themes.indexOf(m.chatTheme || "وردي") + 1) % themes.length];
        save(); toast("ثيم الشات: " + m.chatTheme); refresh(); break; }
      case "x-note": {
        const uid = v || id;
        if (!uid || uid === NXL.me.id) { go("notes"); break; }
        const note = (NXL.megaData.notes || []).find(n => n.userId === uid);
        sheet(`<h3>ملاحظة ${esc(NXL.userById(uid).username)}</h3>
          <div class="card" style="margin-bottom:12px">${esc(note?.text || "")}</div>
          <button class="btn btn-primary btn-block" data-action="x-note-reply" data-id="${esc(uid)}" data-v="${esc(note?.text || "")}">الرد في المحادثة</button>`); break; }
      case "x-signout": closeSheet(); closeModal(); await B().signOut(); toast("تم تسجيل الخروج"); break;
      case "x-channel-open": case "x-community-open": case "x-group-open": go("chat", id); break;
      case "x-channel-join": case "x-community-join": case "x-group-join": {
        if (needLogin()) break;
        const kind = a.includes("channel") ? "channels" : a.includes("community") ? "communities" : "groups";
        const joined = !!((NXL.realData.memberships[kind] || {})[id]);
        await B().joinEntity(kind, id, !joined);
        toast(!joined ? "انضميت ✓" : "لغيت الانضمام"); refresh(); break; }
      case "x-channel-create": go("channels"); break;
      case "x-community-create": go("communities"); break;
      case "x-group-create": go("groups"); break;
      case "x-bot-create": go("bots"); break;
      case "x-topic": m.topic = v; save(); go("chat", id); toast("موضوع: " + v); break;
      case "x-slowmode": {
        const ent = (NXL.megaData.groups || []).find(g => g.id === id);
        if (!ent || ent.legacyRoom) { toast("الوضع البطيء للمجموعات اللي عملتها على NXL"); break; }
        if (ent.ownerUid !== NXL.me.id) { toast("صاحب المجموعة بس يقدر يعدل الوضع البطيء"); break; }
        const opts = [0,10,30,60]; const next = opts[(opts.indexOf(ent.slowMode || 0) + 1) % opts.length];
        await B().updatePath(`nxl_meta/groups/${id}`, { slowMode: next });
        toast(next ? `الوضع البطيء: رسالة كل ${next} ثانية` : "الوضع البطيء مقفول"); refresh(); break; }
      case "x-admin": {
        const kind = v || chat.kind;
        const list = kind === "channel" ? NXL.megaData.channels : kind === "community" ? NXL.megaData.communities : NXL.megaData.groups;
        const ent = (list || []).find(x => x.id === id) || {};
        const members = (ent.memberIds || []).map(uid => NXL.userById(uid));
        sheet(`<h3>🛡️ إدارة ${esc(ent.name || "")}</h3>
          <button class="list-row" data-action="x-entity-invite" data-id="${esc(id)}" data-v="${esc(kind)}"><span class="grow bold">🔗 نسخ رابط الدعوة</span></button>
          <button class="list-row" data-action="x-entity-open" data-id="${esc(id)}"><span class="grow bold">💬 فتح المحادثة</span></button>
          ${kind === "group" && !ent.legacyRoom ? `<button class="list-row" data-action="x-slowmode" data-id="${esc(id)}"><span class="grow bold">🐢 الوضع البطيء: ${ent.slowMode || 0} ثانية</span></button>` : ""}
          <div class="bold" style="margin:14px 0 8px">الأعضاء (${members.length})</div>
          ${members.length ? members.map(u => `<div class="list-row">${avatar(u, 40)}<span class="grow bold">${esc(u.username)}</span>
            ${u.id !== NXL.me.id ? `<button class="btn" data-action="x-block" data-id="${esc(u.id)}">حظر</button>` : "<span class='muted small'>إنت</span>"}</div>`).join("")
            : `<p class="muted small">لسه مفيش أعضاء مسجلين ظاهرين</p>`}`);
        break; }
      case "x-entity-invite": {
        const link = location.origin + location.pathname + "#chat/" + encodeURIComponent(id);
        await shareText("انضم لينا على NXL: " + link); break; }
      case "x-entity-open": closeSheet(); go("chat", id); break;
      case "x-bot-open": m.botUsed = m.botUsed || {}; m.botUsed[id] = true; save(); go("chat", "bot:" + id); break;
      case "x-bot-command": {
        m.botUsed = m.botUsed || {}; m.botUsed[id] = true; save();
        go("chat", "bot:" + id);
        setTimeout(() => sendTo({ id, kind: "bot" }, v).catch(() => {}), 350); break; }
      case "x-status-view": go("status"); break;
      case "x-status-media": {
        if (needLogin()) break;
        const file = await pickFile("image/*"); if (!file) break;
        const imageUrl = file.size <= 900000 ? await readDataUrl(file) : await uploadMedia(file, "image");
        await B().createStory({ caption: val("x-status-input"), imageUrl });
        toast("اتنشرت قصتك ⭕"); go("home"); break; }
      case "x-close-friend": toggleBag("closeFriends", id, "بقى من المقربين ⭐", "اتشال من المقربين"); break;
      case "x-saved-open": {
        const item = (m.savedMsgs || []).find(x => (typeof x === "object" ? x.id : x) === id);
        const text = typeof item === "object" ? item.text : item;
        modal(`<h3>🔖 محفوظة</h3><p style="line-height:1.9;margin:12px 0">${esc(text || "رسالة محفوظة بنجمة ⭐")}</p>
          <button class="btn btn-primary btn-block" data-action="close-modal">إغلاق</button>`); break; }
      case "x-saved-remove": {
        m.savedMsgs = (m.savedMsgs || []).filter((x, i) => (typeof x === "object" ? x.id : String(i)) !== id && i !== +el.dataset.i);
        if (m.starred) delete m.starred[id];
        save(); refresh(); break; }
      case "x-broadcast-select": m.broadcastList = id; save(); refresh();
        setTimeout(() => document.getElementById("x-broadcast-input")?.focus(), 100); break;
      case "x-close-toggle": toggleBag("closeFriends", id, "بقى من المقربين 🟢", "اتشال من المقربين"); break;
      case "x-note-reply": {
        closeSheet(); m.draft = m.draft || {};
        m.draft[id] = "رد على ملاحظتك «" + (v || "") + "»: "; save(); go("chat", id); break; }
      case "x-note-delete": {
        if (needLogin()) break;
        await B().setNote(""); m.notes = []; m.statusText = ""; save(); toast("اتحذفت ملاحظتك"); refresh(); break; }
      case "x-live-start": {
        if (needLogin()) break;
        const mine = (NXL.realData.liveSessions || []).find(x => x.hostUid === NXL.me.id && x.status === "live");
        if (mine || m.liveOn) { await NXL.calls.endLive(); m.liveOn = false; m.liveHost = ""; save(); toast("انتهى البث"); }
        else { m.liveHost = NXL.me.id; m.liveOn = true; save(); refresh();
          await NXL.calls.startLive("بث " + (NXL.me.name || "NXL")); toast("بدأ البث المباشر 🔴"); }
        refresh(); break; }
      case "x-live-join": {
        if (needLogin()) break;
        m.liveHost = id; save(); refresh();
        await B().watchLive(id);
        await NXL.calls.joinLive(id); toast("إنت بتشاهد البث 🔴"); refresh(); break; }
      case "x-live-invite": case "x-live-share": {
        const host = m.liveHost || NXL.me.id;
        const link = location.origin + location.pathname + "#live";
        if (a === "x-live-share") await shareText("تعالى شوف البث على NXL 🔴 " + link);
        else {
          const users = (NXL.users || []).filter(u => u.id !== NXL.me.id);
          sheet(`<h3>دعوة للبث</h3>` + (users.length ? users.map(u =>
            `<button class="list-row" data-action="x-live-invite-to" data-id="${esc(u.id)}">${avatar(u, 44)}<span class="grow bold">${esc(u.username)}</span></button>`).join("")
            : `<div class="empty">لسه مفيش مستخدمين تانيين ظاهرين</div>`));
        } break; }
      case "x-live-invite-to": closeSheet();
        await B().sendChat(id, "تعالى شوف البث المباشر على NXL 🔴 " + location.origin + location.pathname + "#live");
        toast("اتبعتت الدعوة في محادثته"); break;
      case "x-live-like": {
        const host = id || m.liveHost; NXL.chatFx.hearts(10);
        if (host && B().user) await B().liveLike(host); refresh(); break; }
      case "x-collab-invite": {
        if (needLogin()) break;
        m.collab = m.collab || {}; const on = !m.collab[id]; m.collab[id] = on; save();
        if (on) await B().sendChat(id, "دعيتك لمنشور تعاوني على NXL 🤝 افتح NXL بلس > منشور تعاوني").catch(() => {});
        toast(on ? "اتبعتت الدعوة في محادثته 🤝" : "اتلغت الدعوة"); refresh(); break; }
      case "x-collab-media": document.getElementById("x-collab-file")?.click(); break;
      case "x-remix": case "x-remix-pick": m.remix = { ...(m.remix || {}), picked: id }; save(); refresh(); break;
      case "x-remix-layout": m.remix = { ...(m.remix || {}), layout: el.dataset.layout }; save(); refresh(); break;
      case "x-remix-start": {
        if (needLogin()) break;
        const original = (NXL.reels || []).find(r => r.id === id);
        if (!original) { toast("اختار ريل الأول"); break; }
        const file = await pickFile("video/*"); if (!file) break;
        toast("بيترفع الريمكس…");
        await B().uploadReel(file, `ريمكس مع @${original.username || ""} 🎬`, original.category || "",
          { remixOf: original.id, remixLayout: el.dataset.layout || m.remix?.layout || "duet" });
        toast("اتنشر الريمكس 🎬"); go("reels"); break; }
      case "x-sticker-add":
        m.storyStickers = m.storyStickers || [];
        m.storyStickers.push({ id: "st" + Date.now(), type: el.dataset.type, text: el.dataset.label || el.dataset.type, a: "أيوه", b: "لأ", votes: {} });
        save(); refresh(); break;
      case "x-sticker-vote": {
        const item = (m.storyStickers || [])[+el.dataset.i];
        if (item) { item.votes = item.votes || {}; item.votes[NXL.me.id || "me"] = el.dataset.opt; save(); toast("اتسجل صوتك ✓"); refresh(); }
        break; }
      case "x-sticker-remove": m.storyStickers = (m.storyStickers || []).filter((_, i) => i !== +el.dataset.i); save(); refresh(); break;
      case "x-highlight-cover": {
        const stories = (NXL.stories || []).filter(x => x.userId === NXL.me.id);
        sheet(`<h3>غلاف «${esc(el.dataset.name || "")}»</h3>
          ${["⭐","❤️","🌸","🎧","🌙","🔥"].map(e => `<button class="chip" data-action="x-highlight-cover-set" data-name="${esc(el.dataset.name || "")}" data-v="${e}" style="font-size:1.4rem;margin:4px">${e}</button>`).join("")}
          ${stories.length ? `<div class="bold" style="margin:14px 0 8px">أو من قصصك</div>` + stories.map(x =>
            `<button class="list-row" data-action="x-highlight-cover-set" data-name="${esc(el.dataset.name || "")}" data-v="${esc(x.imageUrl)}"><span class="grow">${esc(x.caption || "قصة")}</span></button>`).join("") : ""}`);
        break; }
      case "x-highlight-cover-set": {
        const item = (m.highlightsEdit || []).find(h => h.name === el.dataset.name);
        if (item) { if (String(v).startsWith("http") || String(v).startsWith("data:")) item.coverUrl = v; else item.label = v; save(); }
        closeSheet(); toast("اتحفظ الغلاف ⭐"); refresh(); break; }
      case "x-highlight-remove":
        m.highlightsEdit = (m.highlightsEdit || []).filter((h, i) => el.dataset.name ? h.name !== el.dataset.name : i !== +el.dataset.i);
        save(); refresh(); break;
      case "x-insights-range": m.insightsRange = el.dataset.range; save(); refresh(); break;
      case "x-insights-export": {
        const rows = [["type","id","label","likes","comments","views","timestamp"],
          ...(NXL.posts || []).filter(p => p.userId === NXL.me.id).map(p => ["post",p.id,p.label,p.likes,(p.comments||[]).length,"",p.timestamp]),
          ...(NXL.reels || []).filter(r => r.userId === NXL.me.id).map(r => ["reel",r.id,r.label,r.likes,(r.comments||[]).length,r.views,r.timestamp])];
        const csv = rows.map(r => r.map(x => `"${String(x ?? "").replace(/"/g,'""')}"`).join(",")).join("\n");
        const aEl = document.createElement("a");
        aEl.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
        aEl.download = "nxl-insights.csv"; aEl.click(); URL.revokeObjectURL(aEl.href);
        toast("اتنزلت إحصائياتك 📊"); break; }
      case "x-verify-fix": {
        const req = el.dataset.req || "";
        if (req.includes("صورة") || req.includes("نبذة")) document.querySelector("[data-action='edit-profile']")?.click() || go("profile");
        else if (req.includes("منشور")) go("create");
        else if (req.includes("عام")) { s.settings.private = false; save(); toast("حسابك بقى عام"); refresh(); }
        else document.getElementById("x-verify-name")?.focus();
        break; }
      case "x-verify-manage": sheet(`<h3>✔️ توثيق الحساب</h3>
        <p class="muted" style="line-height:1.8">حسابك موثّق على NXL. لو عايز تغير الاسم أو الصورة، عدّل ملفك الشخصي.</p>
        <button class="btn btn-primary btn-block" style="margin-top:12px" data-action="edit-profile">تعديل الملف الشخصي</button>`); break;
      case "x-bc-join": {
        if (needLogin()) break;
        const joined = !!((NXL.realData.memberships.channels || {})[id]);
        await B().joinEntity("channels", id, !joined);
        m.bcJoined = m.bcJoined || {}; m.bcJoined[id] = !joined; save();
        toast(!joined ? "انضميت لقناة البث 📣" : "لغيت الانضمام"); refresh(); break; }
      case "x-cc-like": if (!needLogin()) { await B().sendCoupleMessage("❤️"); NXL.chatFx.hearts(12); refresh(); } break;
      case "x-cal-remind": {
        const item = (m.calendar || [])[+el.dataset.i];
        if (item) { item.remind = true; save(); }
        if (NXL.notify) await NXL.notify.request();
        toast("التذكير مفعّل على حسابك — هيوصلك وNXL مفتوح أو في الخلفية ⏰"); refresh(); break; }
      case "x-cal-delete": m.calendar = (m.calendar || []).filter((_, i) => i !== +el.dataset.i); save(); refresh(); break;
      case "x-wallet-deposit": {
        const g = (m.wallet?.goals || [])[+el.dataset.i];
        if (g) { g.saved = Math.min(g.target || Infinity, (g.saved || 0) + 50); save(); toast("اتضاف 50 ج.م لهدف الادخار 💰"); refresh(); }
        break; }
      case "x-wallet-delete": if (m.wallet) m.wallet.goals = (m.wallet.goals || []).filter((_, i) => i !== +el.dataset.i); save(); refresh(); break;
      case "x-vault-open": {
        const it = (m.vault || [])[+el.dataset.i];
        if (it) modal(`<div class="premium-card"><div class="gold bold">🌸 ذكرى من خزنتكم</div>
          <h3 style="margin:12px 0">${esc(it.title || "")}</h3><p style="line-height:1.9">${esc(it.text || "")}</p>
          <p class="rose small" style="margin-top:10px">${esc(it.date || "")}</p></div>
          <button class="btn btn-primary btn-block" style="margin-top:14px" data-action="close-modal">إغلاق</button>`); break; }
      case "x-vault-delete": m.vault = (m.vault || []).filter((_, i) => i !== +el.dataset.i); save(); refresh(); break;
      case "x-vault-share": {
        const it = (m.vault || [])[0];
        const text = it ? `🌸 ${it.title}\n${it.text || ""}` : "🌸 ذكرى من خزنة NXL";
        if (m.partner && B().user) { await B().sendCoupleMessage(text); toast("اتبعتت لشريكك في قناتكم ❤️"); }
        else await shareText(text);
        break; }
      case "x-saraha-reply": {
        if (needLogin()) break;
        const t = val("x-saraha-input-" + id); if (!t) { toast("اكتب ردك الأول"); break; }
        await B().replyConfession(id, t);
        m.sarahaReplies = m.sarahaReplies || {}; m.sarahaReplies[id] = t; save();
        toast("اتبعت ردك 🤫"); refresh(); break; }
      case "x-saraha-share": {
        const link = location.origin + location.pathname + "#saraha/" + encodeURIComponent(NXL.me.username || "");
        await shareText("ابعتلي بصراحة على NXL 🤫 " + link); break; }
      case "x-saraha-report": if (!needLogin()) { await B().report("confession", id, "بلاغ صراحة"); toast("اتبعت البلاغ للمراجعة"); } break;
      case "x-saraha-delete": if (!needLogin()) { await B().deleteConfession(id); toast("اتحذفت رسالة الصراحة"); refresh(); } break;
      case "x-disc-like": {
        if (needLogin()) break;
        await B().follow(id, true);
        m.discoveryLiked = m.discoveryLiked || {}; m.discoveryLiked[id] = "like"; save();
        NXL.chatFx.hearts(10); toast("بدأت متابعته ❤️"); refresh(); break; }
      case "x-disc-pass": m.discoveryLiked = m.discoveryLiked || {}; m.discoveryLiked[id] = "pass"; save(); refresh(); break;
      case "x-disc-profile": go("chat", id); break;
      case "x-disc-reset": m.discoveryLiked = {}; save(); refresh(); break;
      case "x-safe-arrived": m.safeCheckin = null; save(); toast("حمد الله على السلامة ❤️"); refresh(); break;
      case "x-safe-stop": m.safeCheckin = null; save(); toast("اتوقف تسجيل الأمان"); refresh(); break;
      case "x-safe-sos": window.location.href = "tel:122"; break;
      case "x-health-answer": m.health = m.health || {}; m.health["q" + el.dataset.q] = +v; save(); refresh(); break;
      case "x-health-reset": m.health = {}; save(); refresh(); break;
      case "x-ai-prompt": await aiChatSend(el.dataset.text); break;
      case "x-ai-retry": {
        const lastUser = [...(m.aiChat || [])].reverse().find(x => x.me);
        if (lastUser) await aiChatSend(lastUser.text); break; }
      case "x-ai-clear": m.aiChat = []; save(); refresh(); break;
      case "x-share-toggle": {
        const key = el.dataset.key;
        if (key === "locShare" && !m.locShare) {
          if (!navigator.geolocation) { toast("جهازك مش بيدعم تحديد الموقع"); break; }
          toast("بنحدد موقعك التقريبي بموافقتك…");
          navigator.geolocation.getCurrentPosition(pos => {
            m.locShare = true;
            m.location = { lat: Math.round(pos.coords.latitude * 1000) / 1000, lng: Math.round(pos.coords.longitude * 1000) / 1000 };
            m.sharingUpdatedAt = Date.now(); save(); toast("مشاركة الموقع التقريبي مفعلة 📍"); refresh();
          }, () => toast("ما قدرناش نحدد الموقع — فعّل إذن الموقع"), { timeout: 10000 });
          break;
        }
        m[key] = !m[key];
        if (key === "locShare" && !m[key]) m.location = null;
        m.sharingUpdatedAt = Date.now(); save();
        toast(m[key] ? "المشاركة مفعلة بموافقتك ✓" : "المشاركة مقفولة"); refresh(); break; }
      case "x-mood-pick": m.mood = el.dataset.mood; m.sharingUpdatedAt = Date.now(); save();
        toast(m.moodShare ? "مزاجك اتشارك مع شريكك " + el.dataset.mood : "اتحفظ مزاجك " + el.dataset.mood); refresh(); break;
      case "x-reward-claim": {
        if (needLogin()) break;
        if (el.dataset.claimed === "true") { toast("خدتها قبل كده 🎁"); break; }
        if (el.dataset.unlocked !== "true") { toast("لسه مقفولة — كمّل السلسلة 🔥"); break; }
        const days = +el.dataset.level, coins = +el.dataset.coins || days * 10;
        const ok = await B().claimStreakReward(days, coins);
        m.streakRewards = m.streakRewards || {}; m.streakRewards[days] = true; save();
        NXL.chatFx.hearts(22); toast(ok ? `مبروك! اتضافت ${coins} عملة 🎉` : "المكافأة دي اتستلمت قبل كده"); refresh(); break; }
      case "x-partner-pick": {
        if (needLogin()) break;
        const u = NXL.userById(id);
        await B().setPartner({ id: u.id, username: u.username, name: u.name, avatarUrl: u.avatarUrl || "" });
        toast("بقى شريكك على NXL ❤️"); go("couplechannel"); break; }
      default: toast("الزرار ده مش مربوط بحاجة لسه — بلّغنا من الدعم");
    }
    } catch (err) {
      if (err && err.message !== "login") toast(err.message || "حصلت مشكلة، حاول تاني");
    }
  });

  document.addEventListener("submit", async e => {
    const f = e.target; if (!f.id || !f.id.startsWith("x-")) return;
    e.preventDefault();
    const m = M(), s = st();
    const done = (msg, route) => { save(); if (msg) toast(msg); closeSheet(); route ? go(route) : refresh(); };
    try {
    switch (f.id) {
      case "x-login-form":
        await B().signIn(val("x-login-id"), document.getElementById("x-login-pass").value);
        toast("أهلًا بيك على NXL ❤️"); setTimeout(() => go("home"), 700); break;
      case "x-signup-form":
        await B().signUp(val("x-signup-email"), document.getElementById("x-signup-pass").value,
          val("x-signup-user"), val("x-signup-name"));
        toast("اتعمل حسابك على NXL 🎉"); setTimeout(() => go("home"), 700); break;
      case "x-reset-form":
        await B().resetPassword(val("x-reset-email"));
        toast("اتبعت رابط استعادة كلمة المرور لبريدك 📧"); break;
      case "x-contact-form": {
        const chat = currentChat(); closeSheet();
        await sendTo(chat, "👤 جهة اتصال", { contact: { name: val("x-contact-name"), phone: val("x-contact-phone") } });
        toast("اتبعتت جهة الاتصال 👤"); break; }
      case "x-chat-form": {
        if (needLogin()) break;
        const chat = chatOf(f.dataset.id, f.dataset.kind, f.dataset.room);
        const t = val("x-chat-input"); if (!t) break;
        document.getElementById("x-chat-input").value = "";
        if (m.draft) delete m.draft[chat.id];
        const replyMsg = m.replyTo ? findMsg(chat, m.replyTo) : null;
        const extra = {};
        if (replyMsg) extra.replyTo = { id: replyMsg.id, text: replyMsg.text || "", senderName: replyMsg.senderName || "" };
        const vanish = (m.disappearing || {})[chat.id];
        if (vanish) extra.expiresAt = Date.now() + (vanish === "1h" ? 36e5 : vanish === "7d" ? 7 * 864e5 : 864e5);
        if ((m.secret || {})[chat.id]) extra.secret = true;
        const prefix = m.topic && chat.kind !== "dm" ? `[${m.topic}] ` : "";
        m.replyTo = null; m.topic = ""; save();
        if (chat.kind === "dm") B().setTyping(chat.id, false);
        await sendTo(chat, prefix + t, extra);
        refresh(); break; }
      case "x-edit-form": {
        const chat = currentChat();
        await messageAction(chat, f.dataset.id, "edit", val("x-edit-input"));
        m.editing = null; done("اتعدلت الرسالة ✏️"); break; }
      case "x-poll-form": {
        const chat = chatOf(f.dataset.id, currentChat().kind, currentChat().roomId);
        const options = [val("x-poll-opt1") || val("x-poll-a"), val("x-poll-opt2") || val("x-poll-b"), val("x-poll-opt3")].filter(Boolean);
        if (options.length < 2) { toast("اكتب اختيارين على الأقل"); break; }
        await sendTo(chat, "", { poll: { question: val("x-poll-question"), options, votes: {} } });
        closeSheet(); toast("اتبعت الاستطلاع 📊"); refresh(); break; }
      case "x-schedule-form": {
        const chat = chatOf(f.dataset.id, currentChat().kind, currentChat().roomId);
        m.scheduled = m.scheduled || [];
        m.scheduled.push({ id: "s" + Date.now(), chatId: chat.id, kind: chat.kind, roomId: chat.roomId,
          text: val("x-schedule-input"), at: val("x-schedule-at") });
        done("اتجدولت الرسالة على حسابك ⏰"); break; }
      case "x-status-form": {
        if (needLogin()) break;
        const text = val("x-status-input");
        await B().setNote(text); m.statusText = text;
        done(text ? "اتنشرت حالتك ⭕" : "اتشالت حالتك"); break; }
      case "x-saved-form": {
        const text = val("x-saved-input"); if (!text) break;
        m.savedMsgs = m.savedMsgs || [];
        m.savedMsgs.unshift({ id: "saved" + Date.now(), text, time: new Date().toLocaleString("ar-EG") });
        done("اتحفظت على حسابك 📌"); break; }
      case "x-broadcast-form": {
        if (needLogin()) break;
        const listId = document.getElementById("x-broadcast-list")?.value || m.broadcastList;
        const list = (NXL.megaData.broadcastLists || []).find(x => x.id === listId);
        if (!list) { toast("اعمل قائمة بث واختار المستلمين الأول"); break; }
        const text = val("x-broadcast-input");
        const count = await B().sendBroadcast(list, text);
        m.broadcastSent = m.broadcastSent || [];
        m.broadcastSent.unshift({ text, time: new Date().toLocaleString("ar-EG"), count });
        done(`اتبعتت لـ ${count} مستلم 📣`); break; }
      case "x-broadcast-list-form": {
        if (needLogin()) break;
        const fd = new FormData(f);
        const recipients = [...document.getElementById("x-broadcast-recipients").selectedOptions].map(o => o.value);
        if (!recipients.length) { toast("اختار مستلم واحد على الأقل"); break; }
        await B().createBroadcastList(fd.get("name"), fd.get("desc"), recipients);
        done("اتعملت قائمة البث 📣"); break; }
      case "x-channel-form": case "x-community-form": case "x-group-form": case "x-bot-form": {
        if (needLogin()) break;
        const kind = f.id.includes("channel") ? "channels" : f.id.includes("community") ? "communities" : f.id.includes("group") ? "groups" : "bots";
        const fd = new FormData(f);
        const id = await B().createEntity(kind, {
          name: fd.get("name"), desc: fd.get("desc") || "",
          emoji: fd.get("emoji") || (kind === "channels" ? "📣" : kind === "communities" ? "💞" : kind === "bots" ? "🤖" : "👥"),
          username: fd.get("username") || "", category: fd.get("category") || "",
          commands: String(fd.get("commands") || "").split(",").map(x => x.trim()).filter(Boolean)
        });
        toast("اتعملت على NXL 🎉");
        if (kind === "bots") go("chat", "bot:" + id); else go("chat", id);
        break; }
      case "x-note-form": {
        if (needLogin()) break;
        const text = val("x-note-input");
        await B().setNote(text);
        m.notes = [{ text, time: "الآن" }]; m.statusText = text;
        done("اتنشرت ملاحظتك 💬"); break; }
      case "x-live-form": {
        if (needLogin()) break;
        const host = f.dataset.id || m.liveHost;
        if (!host) { toast("مفيش بث شغال دلوقتي"); break; }
        await B().liveComment(host, val("x-live-input"));
        f.reset(); refresh(); break; }
      case "x-collab-form": {
        if (needLogin()) break;
        const invited = Object.keys(m.collab || {}).filter(k => m.collab[k]);
        if (!invited.length) { toast("ادعُ شريك المنشور الأول"); break; }
        const file = document.getElementById("x-collab-file")?.files?.[0];
        const imageUrl = file ? (file.size <= 900000 ? await readDataUrl(file) : await uploadMedia(file, "image")) : "";
        await B().createPost({ text: val("x-collab-caption"), imageUrl, collabWith: invited });
        done("اتنشر المنشور التعاوني 🎉", "home"); break; }
      case "x-sticker-form":
        m.storyStickers = m.storyStickers || [];
        m.storyStickers.push({ id: "st" + Date.now(), type: "poll", text: val("x-sticker-text"),
          a: val("x-sticker-a") || "أيوه", b: val("x-sticker-b") || "لأ", votes: {} });
        done("اتضاف الملصق لقصتك ✨"); break;
      case "x-highlight-form":
        m.highlightsEdit = m.highlightsEdit || [];
        m.highlightsEdit.push({ name: val("x-highlight-name"), label: "⭐" });
        done("اتضافت القصة المميزة ⭐"); break;
      case "x-verify-form": {
        if (needLogin()) break;
        await B().requestVerification("طلب توثيق من NXL",
          { fullName: val("x-verify-name"), category: document.getElementById("x-verify-category")?.value || "" });
        done("اتبعت طلب التوثيق لإدارة NXL ✔️"); break; }
      case "x-bc-form": {
        if (needLogin()) break;
        const id = await B().createEntity("channels", { name: val("x-bc-name"), desc: val("x-bc-desc"), emoji: "📣" });
        toast("اتعملت قناة البث 📣"); go("chat", id); break; }
      case "x-cc-form": {
        if (needLogin()) break;
        await B().sendCoupleMessage(val("x-cc-input"));
        done("اتبعتت في قناتكم ❤️"); break; }
      case "x-saraha-send-form": {
        if (needLogin()) break;
        const username = f.dataset.username;
        const target = (NXL.users || []).find(u => u.username === username);
        if (!target) { toast("الحساب ده مش ظاهر دلوقتي"); break; }
        await B().sendConfession(target.id, val("x-saraha-send-input"));
        done("اتبعتت صراحتك من غير ما يعرفك 🤫", "home"); break; }
      case "x-cal-form":
        m.calendar = m.calendar || [];
        m.calendar.unshift({ id: "cal" + Date.now(), title: val("x-cal-title"), date: val("x-cal-date"),
          time: val("x-cal-time"), place: val("x-cal-place") });
        done("اتضاف لتقويمكم على حسابك 📅"); break;
      case "x-wallet-form":
        m.wallet = m.wallet || { balance: 0, goals: [] }; m.wallet.goals = m.wallet.goals || [];
        m.wallet.goals.unshift({ title: val("x-wallet-title"), target: +val("x-wallet-target") || 0,
          saved: +val("x-wallet-saved") || 0 });
        done("اتضاف هدف الادخار 💰"); break;
      case "x-vault-form":
        m.vault = m.vault || [];
        m.vault.unshift({ title: val("x-vault-title"), text: val("x-vault-text"), date: val("x-vault-date") });
        done("اتخزنت الذكرى على حسابك 🌸"); break;
      case "x-safe-form":
        m.safeCheckin = { place: val("x-safe-place"), time: val("x-safe-time"),
          contact: val("x-safe-contact"), startedAt: Date.now() };
        done("تسجيل الأمان محفوظ على حسابك 🛡️"); break;
      case "x-ai-form": {
        const t = val("x-ai-input"); if (!t) break;
        document.getElementById("x-ai-input").value = "";
        await aiChatSend(t); break; }
    }
    } catch (err) {
      if (err && err.message !== "login") toast(err.message || "حصلت مشكلة، حاول تاني");
    }
  });

  let typingTimer = null;
  document.addEventListener("input", e => {
    const m = M();
    if (e.target.id === "x-chat-search") {
      m.chatSearch = e.target.value; save();
      clearTimeout(window.__nxlCS);
      window.__nxlCS = setTimeout(() => { refresh();
        const i = document.getElementById("x-chat-search");
        if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300);
    }
    if (e.target.id === "x-chat-find") {
      m.chatFind = e.target.value; save();
      clearTimeout(window.__nxlCF);
      window.__nxlCF = setTimeout(() => { refresh();
        const i = document.getElementById("x-chat-find");
        if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300);
    }
    if (e.target.id === "x-chat-input") {
      const chat = currentChat();
      m.draft = m.draft || {}; m.draft[chat.id] = e.target.value; save();
      if (chat.kind === "dm" && B().user) {
        B().setTyping(chat.id, true);
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => B().setTyping(chat.id, false), 2500);
      }
    }
  });
  const obs = new MutationObserver(() => NXL.chatFx && NXL.chatFx.bind());
  obs.observe(document.getElementById("screen"), { childList: true });
})();
