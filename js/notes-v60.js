/* v60: Instagram-style notes with songs, restored exactly from old Nxl.html.
   Paths: users/{uid}/note {text,timestamp,music?}, note_likes/{owner}/{uid}.
   Note visible 7 hours. Music via iTunes JSONP -> Deezer (old picker route). */
NXL.screens = NXL.screens || {};
(() => {
  const { esc, toast, avatar, modal, closeModal } = NXL.ui;
  const B = () => NXL.backend;
  const H7 = 7 * 60 * 60 * 1000;
  let selectedMusic = null, composerOpen = false, pickerResults = [], previewAudio = null, activeOwner = null, composerDraft = "";

  const fresh = n => n && (n.text || n.music) && (Number(n.timestamp) || 0) >= Date.now() - H7;
  const myUid = () => (B() && B().user && B().user.uid) || NXL.me.id || "";
  const rel = ts => { const d = Date.now() - Number(ts || 0);
    if (d < 6e4) return "الآن"; if (d < 36e5) return "قبل " + Math.max(1, Math.round(d / 6e4)) + " دقيقة";
    return "قبل " + Math.round(d / 36e5) + " ساعة"; };

  function noteCard(u, isMe) {
    const n = u.note, hasSong = !!(n && n.music && n.music.previewUrl);
    const bubble = fresh(n)
      ? `${hasSong ? "🎵 " : ""}${esc(n.text || n.music.title || "")}${hasSong && n.music.artist ? `<span class="nv60-artist">${esc(n.music.artist)}</span>` : ""}`
      : "نوتك +";
    return `<button class="nv60-card" data-nv60="${isMe && !fresh(n) ? "compose" : "open"}" data-id="${esc(u.id)}">
      <span class="nv60-bubble ${fresh(n) ? "active" : ""} ${hasSong ? "song" : ""}">${bubble}<i></i></span>
      <span class="nv60-av ${hasSong ? "song" : ""}">${avatar(u, 56)}${isMe ? '<b class="nv60-plus">+</b>' : ""}</span>
      <span class="nv60-name">${isMe ? "ملاحظتك" : esc(u.name || u.username || "مستخدم")}</span></button>`;
  }

  function strip() {
    const me = { ...NXL.me, id: myUid() || NXL.me.id };
    const contactIds = new Set((NXL.messages || []).map(m => m.id));
    const others = (NXL.users || [])
      .filter(u => u.id !== me.id && contactIds.has(u.id) && fresh(u.note))
      .sort((a, b) => (b.note.timestamp || 0) - (a.note.timestamp || 0));
    return `<div class="nv60-wrap">
      <div class="nv60-head"><b>💭 النوت</b><span class="muted small">تختفي بعد 7 ساعات</span>
        <span style="flex:1"></span>
        <button class="chip" data-nv60="compose">+ نوت</button></div>
      <div class="nv60-strip">${noteCard(me, true)}${others.map(u => noteCard(u, false)).join("")}</div>
      ${composerOpen ? `<div class="nv60-composer">
        <input id="nv60-input" maxlength="120" placeholder="نوت سريعة (تختفي بعد 7 ساعات)…" autocomplete="off" value="${esc(composerDraft)}">
        <button class="icon-btn" data-nv60="pick" title="أضف أغنية للنوت">🎵</button>
        <button class="btn btn-primary" data-nv60="publish">نشر</button></div>
        ${selectedMusic ? `<div class="nv60-selected">${selectedMusic.cover ? `<img src="${esc(selectedMusic.cover)}">` : ""}
          <span style="flex:1;min-width:0"><b>${esc(selectedMusic.title)}</b>
          <span class="muted small" style="display:block">${esc(selectedMusic.artist)}</span></span>
          <button class="chip" data-nv60="clear-music">إزالة</button></div>` : ""}` : ""}
    </div>`;
  }

  const _messages = NXL.screens.messages;
  NXL.screens.messages = () => {
    const html = _messages();
    const marker = '<div class="v59-global">';
    return html.includes(marker) ? html.replace(marker, strip() + marker) : strip() + html;
  };

  /* ---------- music picker: old iTunes JSONP -> Deezer ---------- */
  const jsonp = (url, ms = 6000) => new Promise((res, rej) => {
    const cb = "nxlcb" + Math.random().toString(36).slice(2);
    const s = document.createElement("script");
    const t = setTimeout(() => { clean(); rej(new Error("timeout")); }, ms);
    function clean() { clearTimeout(t); delete window[cb]; s.remove(); }
    window[cb] = d => { clean(); res(d); };
    s.onerror = () => { clean(); rej(new Error("load")); };
    s.src = url + (url.includes("?") ? "&" : "?") + "callback=" + cb;
    document.head.appendChild(s);
  });
  async function fetchTracks(term) {
    const itunes = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=25&country=EG`;
    try { const d = await jsonp(itunes);
      const list = (d.results || []).filter(t => t.previewUrl).map(t => ({
        id: String(t.trackId), title: t.trackName, artist: t.artistName,
        cover: (t.artworkUrl100 || t.artworkUrl60 || "").replace("100x100", "300x300"),
        previewUrl: t.previewUrl }));
      if (list.length) return list; } catch (e) {}
    try { const r = await fetch(itunes); if (r.ok) { const d = await r.json();
      const list = (d.results || []).filter(t => t.previewUrl).map(t => ({
        id: String(t.trackId), title: t.trackName, artist: t.artistName,
        cover: (t.artworkUrl100 || "").replace("100x100", "300x300"), previewUrl: t.previewUrl }));
      if (list.length) return list; } } catch (e) {}
    try { const d = await jsonp(`https://api.deezer.com/search?q=${encodeURIComponent(term)}&limit=25&output=jsonp`);
      return (d.data || []).filter(t => t.preview).map(t => ({
        id: String(t.id), title: t.title, artist: t.artist?.name || "",
        cover: t.album?.cover_medium || t.album?.cover || "", previewUrl: t.preview })); } catch (e) { return []; }
  }
  function playPreview(url) {
    if (!previewAudio) previewAudio = new Audio();
    if (previewAudio.src === url && !previewAudio.paused) { previewAudio.pause(); return; }
    previewAudio.src = url; previewAudio.play().catch(() => toast("اضغط ▶️ لتشغيل الأغنية"));
  }
  function openPicker() {
    modal(`<h3>🎵 أضف أغنية للنوت</h3>
      <div class="nv60-composer" style="margin:12px 0">
        <input id="nv60-song-q" type="search" placeholder="ابحث عن أغنية أو مطرب…" autocomplete="off">
        <button class="btn btn-primary" data-nv60="song-search">ابحث</button></div>
      <div class="v61-rooms" style="padding:0 0 8px">${["أغاني مصرية جديدة","عمرو دياب","ويجز","تامر عاشور","شيرين","فيروز"].map(q=>
        `<button class="chip" data-nv60="quick" data-v="${q}">${q}</button>`).join("")}</div>
      <div id="nv60-results"><div class="empty">بندور على أغاني مصرية جديدة…</div></div>`);
    searchSongs("أغاني مصرية جديدة");
  }
  async function searchSongs(term) {
    const box = document.getElementById("nv60-results"); if (!box) return;
    box.innerHTML = `<div class="empty">🔍 بندور في iTunes…</div>`;
    pickerResults = await fetchTracks(term);
    box.innerHTML = pickerResults.length ? pickerResults.map((t, i) => `
      <div class="nv60-track">${t.cover ? `<img src="${esc(t.cover)}">` : ""}
        <span style="flex:1;min-width:0"><b style="display:block">${esc(t.title)}</b>
        <span class="muted small">${esc(t.artist)}</span></span>
        <button class="chip" data-nv60="preview" data-i="${i}">▶️</button>
        <button class="btn btn-primary" data-nv60="select" data-i="${i}">اختيار</button></div>`).join("")
      : `<div class="empty">مفيش نتايج بالاسم ده، جرب كلمة تانية أو اسم المطرب</div>`;
  }

  /* ---------- publish / delete: old paths exactly ---------- */
  async function publishNote(text) {
    if (!B() || !B().user) { toast("سجل دخول الأول"); return false; }
    const clean = String(text || "").trim().slice(0, 120);
    if (!clean && !selectedMusic) { toast("اكتب نوت أو اختر أغنية أولاً"); return false; }
    const payload = { text: clean || `🎵 ${selectedMusic.title}`, timestamp: Date.now() };
    if (selectedMusic) payload.music = selectedMusic;
    try { await B().updatePath(`users/${myUid()}`, { note: payload }); }
    catch (e) { toast("ما اتنشرتش النوت — اتأكد من النت وحاول تاني"); return false; }
    B().setPath(`note_likes/${myUid()}`, null).catch(() => {});
    NXL.me.note = payload; selectedMusic = null; composerOpen = false; composerDraft = "";
    toast("تم نشر النوت لمدة 7 ساعات 💭");
    if (NXL.router) NXL.router.refresh();
    return true;
  }

  /* ---------- bubble modal: love / reply / lovers / delete ---------- */
  async function openBubble(uid) {
    const isMe = uid === myUid();
    const u = isMe ? { ...NXL.me, id: uid } : (NXL.userById ? NXL.userById(uid) : null);
    if (!u || !fresh(u.note)) return;
    activeOwner = u;
    const n = u.note, hasSong = !!(n.music && n.music.previewUrl);
    modal(`<div class="nv60-modal">
      <div class="nv60-big-bubble">${hasSong ? "🎵 " : ""}${esc(n.text || n.music.title || "")}<i></i></div>
      <div class="nv60-owner">${avatar(u, 52)}
        <span><b style="display:block">${esc(u.name || "مستخدم")}</b>
        <span class="muted small">@${esc(u.username || "")} · ${rel(n.timestamp)}</span></span></div>
      ${hasSong ? `<button class="nv60-songrow" data-nv60="play-note">
        ${n.music.cover ? `<img src="${esc(n.music.cover)}">` : ""}
        <span style="flex:1;min-width:0;text-align:start"><b style="display:block">${esc(n.music.title)}</b>
        <span class="muted small">${esc(n.music.artist || "")}</span></span><span>▶️</span></button>` : ""}
      ${isMe ? `<div class="nv60-sec">❤️ اللي عملوا لاف على نوتك</div>
        <div id="nv60-lovers"><div class="empty">جاري التحميل…</div></div>
        <button class="btn btn-block" style="margin-top:12px;color:#fb7185" data-nv60="delete">حذف النوت</button>`
      : `<div class="nv60-actions">
          <button class="btn" id="nv60-love" data-nv60="love">🤍 لاف</button>
          <input id="nv60-reply" placeholder="رد على النوت برسالة سريعة…" autocomplete="off">
          <button class="btn btn-primary" data-nv60="reply">إرسال</button></div>`}
    </div>`);
    if (hasSong) playPreview(n.music.previewUrl);
    if (isMe) {
      const box = document.getElementById("nv60-lovers");
      try {
        const likes = await B().readPath(`note_likes/${uid}`) || {};
        const arr = Object.values(likes).filter(l => l && (Number(l.ts) || 0) >= (Number(n.timestamp) || 0))
          .sort((a, b) => (b.ts || 0) - (a.ts || 0));
        box.innerHTML = arr.length ? arr.map(l => `<div class="nv60-lover">
          <span>❤️ ${esc(l.nickname || "مستخدم")} (@${esc(l.username || "")})</span>
          <span class="muted small">${rel(l.ts)}</span></div>`).join("")
          : `<div class="empty">محدش عمل لاف على نوتك لسه</div>`;
      } catch (e) { box.innerHTML = `<div class="empty">لا توجد تفاعلات بعد</div>`; }
    } else if (B() && B().user) {
      const mine = await B().readPath(`note_likes/${uid}/${myUid()}`).catch(() => null);
      const btn = document.getElementById("nv60-love");
      if (btn && mine) btn.textContent = "❤️ لاف";
    }
  }

  document.addEventListener("click", async e => {
    const el = e.target.closest("[data-nv60]"); if (!el) return;
    const a = el.dataset.nv60;
    try {
      if (a === "compose") {
        if (!B() || !B().user) return toast("سجل دخول الأول");
        composerOpen = !composerOpen; NXL.router.refresh();
        setTimeout(() => document.getElementById("nv60-input")?.focus(), 60);
      }
      if (a === "pick") { composerDraft = document.getElementById("nv60-input")?.value || composerDraft; openPicker(); }
      if (a === "quick") { const inp=document.getElementById("nv60-song-q"); if(inp)inp.value=el.dataset.v; searchSongs(el.dataset.v); }
      if (a === "song-search") {
        const q = (document.getElementById("nv60-song-q")?.value || "").trim();
        if (!q) return toast("اكتب اسم أغنية أو مطرب"); searchSongs(q);
      }
      if (a === "preview") playPreview(pickerResults[+el.dataset.i].previewUrl);
      if (a === "select") {
        selectedMusic = pickerResults[+el.dataset.i];
        try { const recent = JSON.parse(localStorage.getItem("nxl_recent_music") || "[]");
          localStorage.setItem("nxl_recent_music",
            JSON.stringify([selectedMusic, ...recent.filter(x => x.id !== selectedMusic.id)].slice(0, 15))); } catch (err) {}
        closeModal(); composerOpen = true; NXL.router.refresh();
        toast(`🎵 اتضافت للنوت: ${selectedMusic.title} — دوس نشر`);
      }
      if (a === "clear-music") { selectedMusic = null; NXL.router.refresh(); }
      if (a === "publish") publishNote(document.getElementById("nv60-input")?.value || "");
      if (a === "open") openBubble(el.dataset.id);
      if (a === "play-note" && activeOwner?.note?.music) playPreview(activeOwner.note.music.previewUrl);
      if (a === "love") {
        if (!B() || !B().user) return toast("سجل دخول الأول");
        const owner = activeOwner.id, path = `note_likes/${owner}/${myUid()}`;
        const mine = await B().readPath(path).catch(() => null);
        if (mine) { await B().setPath(path, null); el.textContent = "🤍 لاف"; }
        else {
          await B().setPath(path, { uid: myUid(), nickname: NXL.me.name || "مستخدم",
            username: NXL.me.username || "", ts: Date.now() });
          el.textContent = "❤️ لاف";
          await B().pushPath(`activities/${owner}`, { actorUid: myUid(),
            actorName: NXL.me.name || "مستخدم NXL", actorUsername: NXL.me.username || "",
            actorAvatar: NXL.me.avatarUrl || "", actionType: "عمل لاف ❤️ على النوت بتاعتك",
            detail: activeOwner.note.text || "نوت NXL", revealed: true, timestamp: Date.now() }).catch(() => {});
          toast("تم إرسال اللاف على النوت ❤️");
        }
      }
      if (a === "reply") {
        const text = (document.getElementById("nv60-reply")?.value || "").trim();
        if (!text) return toast("اكتب ردك على النوت أولاً");
        const snippet = (activeOwner.note.text || "نوت موسيقية").slice(0, 40);
        await B().sendChat(activeOwner.id, `رداً على نوتك «${snippet}»: ${text}`);
        closeModal(); toast(`تم إرسال ردك على نوت ${activeOwner.name || "المستخدم"} 💬`);
      }
      if (a === "delete") {
        await Promise.allSettled([
          B().updatePath(`users/${myUid()}`, { note: null }),
          B().setPath(`note_likes/${myUid()}`, null)]);
        NXL.me.note = null; closeModal(); toast("تم حذف النوت");
        NXL.router.refresh();
      }
    } catch (err) { toast(err.message || "حصلت مشكلة، حاول تاني"); }
  });
  document.addEventListener("keydown", e => {
    if (e.target.id === "nv60-input" && e.key === "Enter") { e.preventDefault(); publishNote(e.target.value); }
    if (e.target.id === "nv60-song-q" && e.key === "Enter") { e.preventDefault(); searchSongs(e.target.value.trim()); }
  });

  /* ---------- AI assistant can publish a note (old command flow) ---------- */
  let pendingAiNote = null;
  const _ai = NXL.screens.aiassistant;
  if (_ai) NXL.screens.aiassistant = () => _ai().replace(
    '<div class="bubbles"',
    `<div class="chips-row" style="padding-inline:0"><button class="chip" data-nv60="ai-note">💭 انشر نوت</button></div><div class="bubbles"`);
  document.addEventListener("click", e => {
    if (e.target.closest('[data-nv60="ai-note"]')) {
      const input = document.getElementById("x-ai-input");
      if (input) { input.value = "انشر نوت "; input.focus(); }
    }
  });
  document.addEventListener("submit", async e => {
    if (e.target.id !== "x-ai-form") return;
    const input = document.getElementById("x-ai-input");
    const raw = (input?.value || "").trim();
    const isCmd = /^(انشر نوت|اعمل نوت|نشر نوت|حط نوت)(\s+.+)?$/i.test(raw);
    const isConfirm = pendingAiNote && /^(نعم|تأكيد|ايوه|أيوه|تمام)$/i.test(raw);
    const isCancel = pendingAiNote && /^(إلغاء|الغاء|لا)$/i.test(raw);
    if (!isCmd && !isConfirm && !isCancel) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (input) input.value = "";
    const st = NXL.state.get(); st.mega = st.mega || {}; st.mega.aiChat = st.mega.aiChat || [];
    const say = (me, text) => st.mega.aiChat.push({ me, text });
    say(true, raw);
    if (isCancel) { pendingAiNote = null; say(false, "تم إلغاء نشر النوت."); }
    else if (isConfirm) {
      const ok = await publishNote(pendingAiNote); pendingAiNote = null;
      say(false, ok ? "تم نشر النوت على حسابك بنجاح وستظهر لمدة 7 ساعات! 💭" : "سجل دخول الأول عشان أنشر النوت.");
    } else {
      const m = raw.match(/^(?:انشر نوت|اعمل نوت|نشر نوت|حط نوت)\s+(.+)$/i);
      if (!m) say(false, "اكتب نص النوت التي تريد نشرها (حتى 120 حرفاً) بصيغة: انشر نوت + النص");
      else { pendingAiNote = m[1].trim().slice(0, 120);
        say(false, `هل أؤكد نشر النوت التالية لمدة 7 ساعات؟\n«${pendingAiNote}»\nاكتب «نعم» للتأكيد أو «إلغاء».`); }
    }
    NXL.state.save(); NXL.router.refresh();
  }, true);
})();
