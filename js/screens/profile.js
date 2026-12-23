NXL.screens.profile = () => {
  const {icon,esc,avatar,media} = NXL.ui, st=NXL.state.get(), me=NXL.me;
  const bio = st.bio || me.bio;
  const myCount = me.posts + st.myPosts.length;
  const tabs = [["posts","grid"],["reels","reels"],["reposts","repost"],["tagged","tag"]];
  let grid = "";
  if (st.profileTab==="posts")
    grid = [...st.myPosts, ...NXL.posts].map(p=>`<button data-action="explore-item" data-label="${esc(p.label)}">${media(p.label,p.hue??335)}</button>`).join("");
  else if (st.profileTab==="reels")
    grid = NXL.reels.map(r=>`<button data-action="nav" data-route="reels">${media(r.label,r.hue)}</button>`).join("");
  else if (st.profileTab==="reposts")
    grid = NXL.posts.slice(0,2).map(p=>`<button data-action="explore-item" data-label="${esc(p.label)}">${media(p.label,p.hue)}</button>`).join("");
  else
    grid = NXL.explore.slice(0,6).map(e=>`<button data-action="explore-item" data-label="${esc(e.label)}">${media(e.label,e.hue)}</button>`).join("");
  return `
  <div class="profile-top">
    <span class="avatar-ring">${avatar({initial:me.initial,hue:335},88)}</span>
    <div class="stats">
      <div><b>${myCount}</b><span>منشور</span></div>
      <button data-action="followers"><b>${me.followers}</b><span>متابِع</span></button>
      <button data-action="following"><b>${me.following}</b><span>بتابع</span></button>
    </div>
  </div>
  <div class="profile-bio"><b>${esc(me.name)}</b> <span class="demo-tag">بيانات تجريبية</span><br>
    <span class="muted">صانع محتوى</span><br>${esc(bio).replace(/\n/g,"<br>")}</div>
  <button class="dashboard" data-action="menu-item" data-item="activity">
    <span style="color:var(--pink)">${icon("chart")}</span>
    <span style="flex:1"><b>لوحة معلوماتك</b><br><span class="muted small">2.6 ألف مشاهدة في آخر 30 يوم</span></span>
    ${icon("back")}</button>
  <div class="profile-actions">
    <button class="btn" data-action="edit-profile">تعديل الملف الشخصي</button>
    <button class="btn" data-action="share-profile">مشاركة الملف</button>
    <button class="btn icon-square" data-action="x-ai-bio" aria-label="مساعد البايو بالذكاء">✨</button>
    <button class="btn icon-square" data-action="nav" data-route="couple" aria-label="مساحتنا">❤️</button>
  </div>
  <div class="highlights">
    <button class="highlight" data-action="toast" data-msg="إضافة قصة مميزة هتتوصل بالباك إند"><span class="avatar">+</span>جديد</button>
    ${NXL.highlights.map(h=>`<button class="highlight" data-action="highlight" data-label="${esc(h.name)}"><span class="avatar">${h.label}</span>${esc(h.name)}</button>`).join("")}
  </div>
  <div class="tabs">${tabs.map(([k,ic])=>`<button class="tab ${st.profileTab===k?"active":""}" data-action="profile-tab" data-tab="${k}" aria-label="${k}">${icon(ic)}</button>`).join("")}</div>
  <div class="grid">${grid}</div>`;
};
