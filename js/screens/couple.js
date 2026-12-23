NXL.screens.couple = () => {
  const {esc} = NXL.ui, st=NXL.state.get(), c=st.couple;
  const day = Math.floor(Date.now()/864e5);
  const dq=NXL.realData.dailyQuestion;
  const q = (typeof dq==="string"?dq:(dq&&(dq.question||dq.text))) || NXL.coupleQuestions[day % NXL.coupleQuestions.length];
  const ch = NXL.coupleChallenges[day % NXL.coupleChallenges.length];
  const today = new Date().toISOString().slice(0,10);
  const answered = c.answers[today], chDone = c.challengeDone[today];
  const days = c.startDate ? Math.max(0,Math.floor((Date.now()-new Date(c.startDate))/864e5)) : "—";
  return `
  <div class="couple-hero"><div style="font-size:2.2rem">❤️</div>
    <h2>مساحتنا</h2><p style="opacity:.92">مكانكم الخاص على NXL</p></div>
  <div class="stat-row">
    <div class="stat-card"><b>${c.streak}</b><span class="muted small">🔥 سلسلة أيام</span></div>
    <div class="stat-card"><b>${days}</b><span class="muted small">يوم مع بعض</span></div>
    <div class="stat-card"><b>${c.memories.length}</b><span class="muted small">ذكرى</span></div>
  </div>
  <button class="couple-banner" data-action="nav" data-route="surprises" style="margin-top:0">
    <span style="font-size:1.9rem">✨</span>
    <span style="flex:1"><b>مفاجآت مساحتنا</b><br><small>توافق، لغة حب، أفكار خروجات، هدايا وأكتر</small></span></button>
  <div class="section" style="padding-top:0">
    <div class="card" style="margin-bottom:14px">
      <div class="bold" style="margin-bottom:8px">💬 سؤال اليوم</div>
      <p style="line-height:1.8;margin-bottom:12px">${esc(q)}</p>
      ${answered ? `<div class="bubble me" style="max-width:100%">${esc(answered)}</div>
        <p class="muted small" style="margin-top:10px">إجابتك محفوظة على حسابك في قاعدة NXL</p>`
      : `<form id="couple-answer"><textarea class="input" id="couple-input" placeholder="اكتب إجابتك من قلبك…" required></textarea>
        <button class="btn btn-primary btn-block" style="margin-top:12px">حفظ الإجابة</button></form>`}
    </div>
    <div class="card" style="margin-bottom:14px">
      <div class="bold" style="margin-bottom:8px">🎯 تحدي اليوم</div>
      <p style="line-height:1.8;margin-bottom:12px">${esc(ch)}</p>
      <button class="btn ${chDone?"":"btn-primary"} btn-block" data-action="challenge" ${chDone?"disabled":""}>${chDone?"تم التحدي ✓":"خلصنا التحدي"}</button>
    </div>
    <div class="card" style="margin-bottom:14px">
      <div class="bold" style="margin-bottom:10px">📅 بداية قصتنا</div>
      <form id="couple-start" style="display:flex;gap:9px">
        <input class="input" type="date" id="start-date" value="${esc(c.startDate)}" style="flex:1">
        <button class="btn btn-primary">حفظ</button></form>
    </div>
    <div class="card">
      <div class="bold" style="margin-bottom:10px">🌸 ذكرياتنا</div>
      <form id="memory-form" style="display:flex;gap:9px;margin-bottom:8px">
        <input class="input" id="memory-input" placeholder="أضف ذكرى…" maxlength="120" required style="flex:1">
        <button class="btn btn-primary">إضافة</button></form>
      ${c.memories.length ? c.memories.map(m=>`<div class="memory"><span>❤️</span>
        <div><div>${esc(m.text)}</div><div class="muted small">${esc(m.date)}</div></div></div>`).join("")
        : `<p class="muted small">لسه مفيش ذكريات — أول ذكرى مستنياكم</p>`}
      <button class="btn btn-block" style="margin-top:14px" data-action="love-note">💌 رسالة حب جاهزة للمشاركة</button>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
        <button class="ai-chip" data-action="x-ai-date">✨ فكرة موعد بمساعد NXL</button>
        <button class="ai-chip" data-action="x-ai-question">✨ سؤال اليوم بمساعد NXL</button>
        <button class="ai-chip" data-action="x-ai-gift">✨ هدية بمساعد NXL</button>
        <button class="ai-chip" data-action="x-ai-compat">✨ شرح توافقنا</button>
      </div>
    </div>
  </div>`;
};
