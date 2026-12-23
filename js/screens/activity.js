NXL.screens.activity = () => {
  const {esc,avatar} = NXL.ui, st=NXL.state.get();
  const items=NXL.notifications||[];
  return `<div class="section" style="padding-bottom:4px"><div class="section-title">الإشعارات</div>
    <button class="chip" data-action="read-notifs">تعليم الكل كمقروء</button></div>` +
    (items.length?items.map(n=>{
      const raw=n.raw||{}, anon=raw.revealed===false&&!n.giftId;
      const u=anon?{username:"زائر مجهول",name:"زائر مجهول",initial:"؟",hue:265}
        :{...NXL.userById(n.user),username:n.actorUsername||NXL.userById(n.user).username,
          name:n.actorName||NXL.userById(n.user).name,avatarUrl:n.actorAvatar||NXL.userById(n.user).avatarUrl};
      const following=NXL.isFollowing(n.user);
      return `<div class="notif" style="opacity:${(n.timestamp||0)<=(st.notifReadAt||0)?.65:1}">${avatar(u,46)}
      <div style="flex:1"><b>${esc(u.username)}</b> ${esc(n.text)}<div class="muted small">${esc(n.time)}</div></div>
      ${n.giftId&&!n.claimed?`<button class="btn btn-primary" data-action="claim-gift" data-id="${esc(n.id)}" data-gift="${esc(n.giftId)}" data-amount="${Number(n.giftAmount)||0}">استلام 🪙 ${Number(n.giftAmount)||0}</button>`
        :n.kind==="follow"&&n.user?`<button class="btn ${following?"":"btn-primary"}" data-action="follow" data-id="${esc(n.user)}">${following?"بتتابعه":"متابعة بالمثل"}</button>`
        :`<span style="font-size:1.3rem">${n.kind==="like"?"❤️":n.kind==="comment"?"💬":n.giftId?"🎁":"@"}</span>`}
    </div>`;}).join(""):`<div class="empty"><span class="empty-ico">🔔</span>لسه مفيش إشعارات</div>`);
};
