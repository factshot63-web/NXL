NXL.screens.activity = () => {
  const {esc,avatar} = NXL.ui, st=NXL.state.get();
  return `<div class="section" style="padding-bottom:4px"><div class="section-title">الإشعارات</div>
    <button class="chip" data-action="read-notifs">تعليم الكل كمقروء</button></div>` +
    NXL.notifications.map(n=>{ const u=NXL.userById(n.user); return `
    <div class="notif" style="opacity:${st.readNotifs?.65:1}">${avatar(u,46)}
      <div style="flex:1"><b>${esc(u.username)}</b> ${esc(n.text)}<div class="muted small">${esc(n.time)}</div></div>
      ${n.kind==="follow"
        ? `<button class="btn ${st.follows[u.id]?"":"btn-primary"}" data-action="follow" data-id="${u.id}">${st.follows[u.id]?"بتتابعه":"متابعة بالمثل"}</button>`
        : `<span style="font-size:1.3rem">${n.kind==="like"?"❤️":n.kind==="comment"?"💬":"@"}</span>`}
    </div>`;}).join("");
};
