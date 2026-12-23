NXL.screens.messages = () => {
  const {esc,avatar} = NXL.ui;
  return `<div class="section" style="padding-bottom:4px"><div class="section-title">الرسائل <span class="demo-tag">تجريبي</span></div></div>` +
    NXL.messages.map(m=>{ const u=NXL.userById(m.user); return `
    <button class="list-row" data-action="open-chat" data-id="${m.id}">
      <span class="avatar-ring">${avatar(u,52)}</span>
      <span class="grow"><span class="bold" style="display:block">${esc(u.username)}</span>
      <span class="muted small">${esc(m.preview)} · ${esc(m.time)}</span></span>
      ${m.unread?`<span class="badge" style="position:static">${m.unread}</span>`:""}
    </button>`;}).join("");
};
NXL.screens.chat = (id) => {
  const {icon,esc,avatar} = NXL.ui, st=NXL.state.get();
  const m = NXL.messages.find(x=>x.id===id) || NXL.messages[0], u=NXL.userById(m.user);
  const msgs = [...m.chat, ...(st.chatExtra[m.id]||[])];
  return `<div class="chat-head">
      <button class="icon-btn" data-action="nav" data-route="messages" aria-label="رجوع">${icon("back")}</button>
      ${avatar(u,42)}<div style="flex:1"><div class="bold">${esc(u.username)}</div><div class="muted small">نشط الآن</div></div>
      <button class="icon-btn" data-action="toast" data-msg="المكالمات هتتوصل بالباك إند قريبًا" aria-label="اتصال">${icon("bell")}</button></div>
    <div class="bubbles" id="bubbles">${msgs.map(x=>`<div class="bubble ${x.me?"me":"them"}">${esc(x.text)}</div>`).join("")}</div>
    <form class="composer" id="chat-form" data-id="${m.id}">
      <input class="input" id="chat-input" placeholder="اكتب رسالة…" autocomplete="off" style="flex:1">
      <button class="btn btn-primary" type="submit" aria-label="إرسال">${icon("send")}</button></form>`;
};
