/* GitHub-main parity layer: everything the old app (factshot63-web/NXL,
   cache v55) had that this project lacked, added on top — nothing removed.
   Old ideas win: same logo, same Firebase paths, same AI route (js/ai.js). */
NXL.githubPaths = [
  "activities","ai_knowledge_base","app_feedback","calls","chats_meta",
  "chats_presence","chats_typing","coin_ledger","coin_withdraw_requests",
  "confessions","daily_question","friend_quiz_scores","friend_quizzes",
  "global_typing","love_card_quotes","love_card_requests","note_likes",
  "poll_battles","posts","private_chats","profile_follows","profile_views",
  "reels","stories","time_capsules","user_auth_lookup","user_vibes",
  "usernames","users","verification_requests","wedding_contracts"
];
NXL.screens = NXL.screens || {};
/* Old-app economy/identity screen: coins, level, VIP, games, admin —
   same ideas as main (عملات/مستوى/VIP/صالة ألعاب/مركز القيادة). */
NXL.screens.oldnxl = () => {
  const coins = NXL.me.points||0, level = NXL.me.level||1;
  return `<div class="gh-wrap">
    <div class="gh-hero"><img src="image.png" alt="NXL" class="gh-logo">
      <div><b>NXL Ultimate Network</b><div class="muted small">المنصة الاجتماعية التفاعلية المتكاملة — صراحة سرية ونبض الوفاء</div></div></div>
    <div class="stat-row">
      <div class="stat-card"><b>🪙 ${coins}</b><span class="muted small">عملاتي</span></div>
      <div class="stat-card"><b>⭐ ${level}</b><span class="muted small">المستوى</span></div>
      <div class="stat-card"><b>👑 ${NXL.me.vip ? "VIP" : "—"}</b><span class="muted small">العضوية</span></div>
    </div>
    <a class="list-row" href="game.html"><span class="grow bold">🎮 صالة ألعاب NXL</span><span>›</span></a>
    ${(NXL.me.raw&&(NXL.me.raw.isAdmin||NXL.me.raw.admin||NXL.me.raw.role==="admin"))?`<a class="list-row" href="admin.html"><span class="grow bold">🛡️ مركز القيادة والتحكم (أدمن)</span><span>›</span></a>`:""}
    <button class="list-row" data-action="nav" data-route="saraha"><span class="grow bold">🤫 صراحة سرية</span><span>›</span></button>
    <div class="card" style="margin:12px 0"><div class="bold" style="margin-bottom:10px">🎁 إرسال عملات</div>
      <form id="coin-gift-form" style="display:grid;gap:8px">
        <select class="input" id="coin-gift-user" required><option value="">اختار المستلم…</option>
        ${NXL.users.filter(u=>u.id!==NXL.me.id).map(u=>`<option value="${u.id}">@${u.username} — ${u.name}</option>`).join("")}</select>
        <input class="input" id="coin-gift-amount" type="number" min="20" max="5000" placeholder="المبلغ من 20 إلى 5000 عملة" required>
        <button class="btn btn-primary">إرسال الهدية</button></form>
      <div class="muted small" style="margin-top:10px">آخر حركات العملات: ${(NXL.realData.coinLedger||[]).slice(0,5).map(x=>`${x.deltaCoins>0?"+":""}${x.deltaCoins} ${x.note||x.type||""}`).join(" · ")||"لسه مفيش حركات"}</div></div>
    <button class="list-row" data-action="gh-ultra"><span class="grow bold">🔋 وضع التوفير الفائق للبطارية والباقة</span><span>${(localStorage.getItem("nxl_ultra_datasaver")||localStorage.getItem("nxl_ultra_saver"))==="1"?"✓":""}</span></button>
    <button class="list-row" data-action="gh-autonext"><span class="grow bold">⏭️ تمرير الريلز التلقائي</span><span>${localStorage.getItem("nxl_reels_autonext")==="1"?"✓":""}</span></button>
    <p class="muted small" style="padding:12px 4px;line-height:1.9">مسارات قاعدة البيانات الأصلية محفوظة كلها (${NXL.githubPaths.length} مسار) على نفس مشروع Firebase، والذكاء بنفس مساره من الملف الرئيسي.</p>
  </div>`;
};
(() => {
  const toast = (m) => NXL.ui && NXL.ui.toast && NXL.ui.toast(m);
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-action='gh-ultra'],[data-action='gh-autonext']");
    if (!b) return;
    if (b.dataset.action === "gh-ultra") {
      const on = (localStorage.getItem("nxl_ultra_datasaver")||localStorage.getItem("nxl_ultra_saver")) === "1";
      localStorage.setItem("nxl_ultra_datasaver", on ? "0" : "1");
      document.body.classList.toggle("nxl-focus-mode", !on);
      toast(!on ? "تم تفعيل وضع التوفير الفائق للبطارية والباقة" : "تم إيقاف وضع التوفير الفائق");
    } else {
      const on = localStorage.getItem("nxl_reels_autonext") === "1";
      localStorage.setItem("nxl_reels_autonext", on ? "0" : "1");
      toast(!on ? "تمرير الريلز التلقائي: شغال" : "تمرير الريلز التلقائي: واقف");
    }
    NXL.router && NXL.router.refresh();
  });
  /* Reels: hold-to-2x + double-tap heart (main initNxlExtraNativeFeatures) */
  let hold = null, lastTap = 0;
  document.addEventListener("pointerdown", (e) => {
    const v = e.target.closest && e.target.closest("video"); if (!v) return;
    clearTimeout(hold);
    hold = setTimeout(() => { v.playbackRate = 2.0; toast("2x سرعة التشغيل"); }, 320);
  });
  const reset = () => { clearTimeout(hold);
    document.querySelectorAll("video").forEach(v => { if (v.playbackRate !== 1) v.playbackRate = 1; }); };
  document.addEventListener("pointerup", reset);
  document.addEventListener("pointercancel", reset);
  document.addEventListener("click", (e) => {
    const v = e.target.closest && e.target.closest("video"); if (!v) return;
    const now = Date.now();
    if (now - lastTap < 280){const id=v.dataset.reelId;const r=(NXL.reels||[]).find(x=>x.id===id);
      if(id&&r&&!r.likedByMe&&NXL.backend.user)NXL.backend.likeReel(id,true).then(()=>toast("❤️ عجبك الريل")).catch(()=>toast("حاول تاني"));
      else toast("❤️");}
    lastTap = now;
  });
  document.addEventListener("submit",async e=>{if(e.target.id!=="coin-gift-form")return;e.preventDefault();
    const uid=document.getElementById("coin-gift-user")?.value,amt=+document.getElementById("coin-gift-amount")?.value;
    if(!NXL.backend.user)return toast("سجل دخول الأول");
    try{const net=await NXL.backend.sendCoinGift(uid,amt);toast(`اتبعتت الهدية — هيستلم ${net} عملة 🎁`);e.target.reset();}
    catch(err){toast(err.message||"ما اتبعتتش الهدية");}});
  /* Reels auto-advance on end (main) */
  document.addEventListener("ended", (e) => {
    if (localStorage.getItem("nxl_reels_autonext") !== "1") return;
    const card = e.target.closest && e.target.closest(".reel-card,.snap-start,article,section");
    card && card.nextElementSibling && card.nextElementSibling.scrollIntoView({behavior:"smooth"});
  }, true);
  /* Voice speed toggle on real audio elements (main: 1x/1.5x/2x) */
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("audio"); if (!a || a.dataset.speedBound) return;
    a.dataset.speedBound = "1";
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "gh-speed-btn"; btn.textContent = "السرعة: 1x";
    btn.onclick = (ev) => { ev.stopPropagation();
      const speeds = [1, 1.5, 2];
      const next = speeds[(speeds.indexOf(a.playbackRate) + 1) % speeds.length] || 1;
      a.playbackRate = next; btn.textContent = `السرعة: ${next}x`; };
    a.parentElement && a.parentElement.appendChild(btn);
  });
  /* Draft recovery: chat + post composer (main localStorage keys kept) */
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "x-chat-input" || t.id === "private-msg-input" || t.dataset.draft === "chat"){
      localStorage.setItem("nxl_draft_chat_current", t.value || "");
      const cur=NXL.currentChat;if(cur){const s=NXL.state.get();s.mega.draft=s.mega.draft||{};s.mega.draft[cur.id]=t.value||"";NXL.state.save();}}
    if (t.id === "create-caption" || t.id === "post-text-input" || t.dataset.draft === "post")
      t.value.trim() ? localStorage.setItem("nxl_draft_post", t.value)
                     : localStorage.removeItem("nxl_draft_post");
  });
  /* Pause off-screen videos (main IntersectionObserver) */
  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver((es) => es.forEach(en => {
      if (!en.isIntersecting && !en.target.paused) { try { en.target.pause(); } catch(_){} }
    }), {threshold: 0.25});
    new MutationObserver(() => document.querySelectorAll("video").forEach(v => obs.observe(v)))
      .observe(document.body, {childList: true, subtree: true});
  }
  /* Home type filter chips (main setNxlHomeTypeFilter: all/media/text/saved) */
  window.nxlHomeTypeFilter = "all";
  window.setNxlHomeTypeFilter = (mode) => {
    window.nxlHomeTypeFilter = mode || "all";
    document.querySelectorAll("[data-post-type]").forEach(el => {
      const t = el.dataset.postType;
      el.style.display = (mode === "all" || mode === "saved" || t === mode) ? "" : "none";
    });
  };
})();
