/* v61 clean-up (Mohamed 2026-12-23 20:10): old-app order, reasonable sizes.
   Global chat is a main bottom tab; chat extras live behind + beside the
   composer (Instagram-style sheet); mic when empty, send when typing;
   create flow gets the old iTunes->Deezer music picker. Real paths only. */
NXL.screens = NXL.screens || {};
(() => {
  const { esc, toast, sheet, closeSheet } = NXL.ui;
  const ROOMS = [["general","🌐 العام"],["night","🌙 سهر"],["music","🎵 مزيكا"],["gaming","🎮 ألعاب"],["confess","🤫 نقاشات"]];
  let room = "general";
  try { const st = NXL.state.get(); st.mega = st.mega || {}; st.mega.pickerOpen = false; NXL.state.save(); } catch(e){}

  /* ---- global chat: main tab, rooms as small chips on top ---- */
  NXL.screens.global = () => `
    <div class="v61-rooms">${ROOMS.map(([id,label]) =>
      `<button class="chip ${room===id?"active":""}" data-v61="room" data-v="${id}">${label}</button>`).join("")}</div>
    ${NXL.screens.chat("global:" + room)}`;

  /* ---- + sheet: every chat extra, Instagram-style rows ---- */
  function plusSheet(chatId, kind) {
    const row = (action, icon, label, v) =>
      `<button class="list-row" data-action="${action}" data-id="${esc(chatId)}"${v!==undefined?` data-v="${esc(v)}"`:""}>
         <span class="v61-plus-ico">${icon}</span><span class="grow bold">${label}</span></button>`;
    sheet(`<h3>المزيد</h3>
      ${row("x-attach","📎","إرفاق صورة / فيديو / ملف")}
      ${row("x-attach-kind","📍","الموقع","location")}
      ${row("x-stickers","💞","ملصقات وإيموجي ومتحرك")}
      ${row("x-voice-record","🎙️","رسالة صوتية")}
      ${row("x-poll","📊","استطلاع جديد")}
      ${row("x-schedule","🕐","جدولة رسالة")}
      ${row("x-ai-reply","✨","اقتراح رد بالذكاء")}
      <button class="list-row" data-action="nav" data-route="aiassistant"><span class="v61-plus-ico">🤖</span><span class="grow bold">مساعد NXL</span></button>
      ${row("x-streak","🔥","سلسلة أيامكم")}
      <button class="list-row" data-v61="chat-search"><span class="v61-plus-ico">🔍</span><span class="grow bold">بحث في المحادثة</span></button>
      ${row("x-mood-share","🌡️","شارك مزاجك")}
      ${row("x-chat-theme","🎨","ثيم المحادثة")}
      ${row("x-disappearing","⏳","رسائل مختفية")}
      ${row("x-secret","🔒","محادثة سرية")}
      ${row("x-hearts","💗","قلوب")}
      ${row("x-love-note-chat","💌","رسالة حب بالذكاء")}
      <button class="list-row" data-action="nav" data-route="saved"><span class="v61-plus-ico">🔖</span><span class="grow bold">المحفوظة</span></button>
      ${row("x-contact","ℹ️","معلومات المحادثة",kind||"dm")}`);
  }

  /* ---- create music picker: old iTunes JSONP -> Deezer ---- */
  const jsonp = (url, ms = 6000) => new Promise((res, rej) => {
    const cb = "nxlcb" + Math.random().toString(36).slice(2);
    const s = document.createElement("script");
    const t = setTimeout(() => { clean(); rej(new Error("timeout")); }, ms);
    function clean(){ clearTimeout(t); delete window[cb]; s.remove(); }
    window[cb] = d => { clean(); res(d); };
    s.onerror = () => { clean(); rej(new Error("load")); };
    s.src = url + (url.includes("?") ? "&" : "?") + "callback=" + cb;
    document.head.appendChild(s);
  });
  async function searchTracks(term) {
    const itunes = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=25&country=EG`;
    try { const d = await jsonp(itunes);
      const list = (d.results||[]).filter(t=>t.previewUrl).map(t=>({id:String(t.trackId),
        title:t.trackName, artist:t.artistName, previewUrl:t.previewUrl,
        cover:(t.artworkUrl100||t.artworkUrl60||"").replace("100x100","300x300")}));
      if (list.length) return list; } catch(e){}
    try { const r = await fetch(itunes); if (r.ok) { const d = await r.json();
      const list = (d.results||[]).filter(t=>t.previewUrl).map(t=>({id:String(t.trackId),
        title:t.trackName, artist:t.artistName, previewUrl:t.previewUrl,
        cover:(t.artworkUrl100||"").replace("100x100","300x300")}));
      if (list.length) return list; } } catch(e){}
    try { const d = await jsonp(`https://api.deezer.com/search?q=${encodeURIComponent(term)}&limit=25&output=jsonp`);
      return (d.data||[]).filter(t=>t.preview).map(t=>({id:String(t.id), title:t.title,
        artist:t.artist?.name||"", previewUrl:t.preview,
        cover:t.album?.cover_medium||t.album?.cover||""})); } catch(e){ return []; }
  }
  let pickerTracks = [], preview = null;
  function musicSheet() {
    sheet(`<h3>🎵 أغنية من iTunes</h3>
      <div class="v61-music-search"><input id="v61-music-q" class="input" placeholder="ابحث عن أغنية أو مطرب…" autocomplete="off">
      <button class="btn btn-primary" data-v61="music-search">ابحث</button></div>
      <div id="v61-music-results"><p class="muted small" style="padding:10px 2px">اكتب اسم أغنية ودوس ابحث، واختارها للمنشور أو القصة أو الريل.</p></div>`);
    setTimeout(()=>document.getElementById("v61-music-q")?.focus(), 60);
  }
  function renderSelected() {
    const box = document.getElementById("v61-create-music"); if (!box) return;
    const m = window.__nxlCreateMusic;
    box.innerHTML = m ? `<div class="v61-selected">${m.cover?`<img src="${esc(m.cover)}">`:""}
      <span style="flex:1;min-width:0"><b style="display:block">🎵 ${esc(m.title)}</b>
      <span class="muted small">${esc(m.artist)}</span></span>
      <button class="chip" type="button" data-v61="music-clear">إزالة</button></div>` : "";
  }

  /* ---- mic <-> send toggle ---- */
  function syncComposer() {
    const input = document.getElementById("x-chat-input"); if (!input) return;
    const has = !!input.value.trim();
    const mic = document.querySelector(".v61-mic"), send = document.querySelector(".v61-send");
    if (mic) mic.hidden = has;
    if (send) send.hidden = !has;
  }
  document.addEventListener("input", e => { if (e.target.id === "x-chat-input") syncComposer(); });
  new MutationObserver(syncComposer).observe(document.getElementById("screen"), { childList:true });

  document.addEventListener("click", async e => {
    const el = e.target.closest("[data-v61]"); if (!el) return;
    const a = el.dataset.v61;
    if (a === "room") { room = el.dataset.v; NXL.router.refresh(); }
    if (a === "plus") plusSheet(el.dataset.id, el.dataset.v);
    if (a === "chat-search") { const q = prompt("ابحث جوه المحادثة… (سيبه فاضي للمسح)"); if (q !== null) { try { const st=NXL.state.get(); st.mega=st.mega||{}; st.mega.chatFind=q.trim(); NXL.state.save(); } catch(e){} closeSheet(); NXL.router.refresh(); } }
    if (a === "create-music") musicSheet();
    if (a === "music-clear") { window.__nxlCreateMusic = null; renderSelected(); }
    if (a === "music-search") {
      const q = (document.getElementById("v61-music-q")?.value || "").trim();
      if (!q) return toast("اكتب اسم أغنية أو مطرب");
      const box = document.getElementById("v61-music-results");
      if (box) box.innerHTML = `<p class="muted small" style="padding:10px 2px">بندور في iTunes…</p>`;
      pickerTracks = await searchTracks(q);
      if (box) box.innerHTML = pickerTracks.length ? pickerTracks.map((t,i) =>
        `<div class="v61-track">${t.cover?`<img src="${esc(t.cover)}">`:""}
          <span style="flex:1;min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(t.title)}</b>
          <span class="muted small">${esc(t.artist)}</span></span>
          <button class="chip" data-v61="music-play" data-i="${i}">▶️</button>
          <button class="btn btn-primary" data-v61="music-pick" data-i="${i}">اختيار</button></div>`).join("")
        : `<p class="muted small" style="padding:10px 2px">ملقيناش نتائج — جرب اسم تاني.</p>`;
    }
    if (a === "music-play") {
      const t = pickerTracks[+el.dataset.i]; if (!t) return;
      if (preview) preview.pause();
      preview = new Audio(t.previewUrl); preview.play().catch(()=>toast("اضغط ▶️ تاني للتشغيل"));
    }
    if (a === "music-pick") {
      const t = pickerTracks[+el.dataset.i]; if (!t) return;
      window.__nxlCreateMusic = t;
      if (preview) preview.pause();
      closeSheet(); renderSelected();
      toast(`🎵 اتضافت: ${t.title}`);
    }
  });
  document.addEventListener("keydown", e => {
    if (e.target.id === "v61-music-q" && e.key === "Enter") {
      e.preventDefault();
      document.querySelector('[data-v61="music-search"]')?.click();
    }
  });
})();
