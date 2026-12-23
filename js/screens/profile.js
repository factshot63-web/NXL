NXL.screens.profile = () => {
  const {icon,esc,avatar,media} = NXL.ui, st=NXL.state.get(), me=NXL.me;
  if(!me.id) return `<div class="empty"><span class="empty-ico">👤</span>سجل دخول عشان تشوف بروفايلك الحقيقي<br>
    <button class="btn btn-primary" style="margin-top:14px" data-action="nav" data-route="login">تسجيل الدخول</button></div>`;
  const myPosts=(NXL.posts||[]).filter(p=>p.userId===me.id);
  const myReels=(NXL.reels||[]).filter(r=>r.userId===me.id);
  const views=Object.values(NXL.realData.profileViews||{}).reduce((a,v)=>a+(Number(v&&v.count)||1),0);
  const tabs=[["posts","grid"],["reels","reels"],["saved","save"],["tagged","tag"]];
  let grid="";
  if(st.profileTab==="reels") grid=myReels.map(r=>`<button data-action="nav" data-route="reels">${media(r.label,r.hue,"","",r.videoUrl)}</button>`).join("");
  else if(st.profileTab==="saved") grid=[...NXL.posts,...NXL.reels].filter(p=>st.saves[p.id])
    .map(p=>`<button data-action="explore-item" data-id="${esc(p.id)}" data-kind="${p.videoUrl?"reel":"post"}">${media(p.label,p.hue??335,"",p.imageUrl,p.videoUrl)}</button>`).join("");
  else if(st.profileTab==="tagged") grid=(NXL.posts||[]).filter(p=>p.userId!==me.id&&String(p.caption||"").includes("@"+me.username))
    .map(p=>`<button data-action="explore-item" data-id="${esc(p.id)}" data-kind="post">${media(p.label,p.hue??335,"",p.imageUrl,p.videoUrl)}</button>`).join("");
  else grid=myPosts.map(p=>`<button data-action="explore-item" data-id="${esc(p.id)}" data-kind="post">${media(p.label,p.hue??335,"",p.imageUrl,p.videoUrl)}</button>`).join("");
  return `
  <div class="profile-top"><span class="avatar-ring">${avatar(me,88)}</span>
    <div class="stats"><div><b>${myPosts.length}</b><span>منشور</span></div>
      <button data-action="followers"><b>${me.followers||0}</b><span>متابِع</span></button>
      <button data-action="following"><b>${me.following||0}</b><span>بتابع</span></button></div></div>
  <div class="profile-bio"><b>${esc(me.name)}</b> ${me.verified?"✔️":""} ${me.vip?"👑 VIP":""}<br>
    <span class="muted">@${esc(me.username)} · مستوى ${me.level||1} · 🪙 ${Number(me.points||0).toLocaleString("ar-EG")}</span><br>
    ${esc(me.bio||"").replace(/\n/g,"<br>")}</div>
  <button class="dashboard" data-action="nav" data-route="insights">
    <span style="color:var(--pink)">${icon("chart")}</span>
    <span style="flex:1"><b>لوحة معلوماتك</b><br><span class="muted small">${views.toLocaleString("ar-EG")} مشاهدة بروفايل · ${myReels.reduce((a,r)=>a+(r.views||0),0).toLocaleString("ar-EG")} مشاهدة ريلز</span></span>${icon("back")}</button>
  <div class="profile-actions">
    <button class="btn" data-action="edit-profile">تعديل الملف الشخصي</button>
    <button class="btn" data-action="share-profile">مشاركة الملف</button>
    <button class="btn icon-square" data-action="nav" data-route="aiassistant" aria-label="مساعد NXL الذكي">✨</button>
    <button class="btn icon-square" data-action="nav" data-route="couple" aria-label="مساحتنا">❤️</button></div>
  <div class="highlights">
    <button class="highlight" data-action="nav" data-route="highlightsedit"><span class="avatar">+</span>جديد</button>
    ${(NXL.highlights||[]).map(h=>`<button class="highlight" data-action="highlight" data-label="${esc(h.name)}"><span class="avatar">${esc(h.label||"⭐")}</span>${esc(h.name)}</button>`).join("")}</div>
  <div class="tabs">${tabs.map(([k,ic])=>`<button class="tab ${st.profileTab===k?"active":""}" data-action="profile-tab" data-tab="${k}" aria-label="${k}">${icon(ic)}</button>`).join("")}</div>
  ${grid?`<div class="grid">${grid}</div>`:`<div class="empty">لسه مفيش حاجة هنا</div>`}`;
};
