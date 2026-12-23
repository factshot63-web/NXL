NXL.screens = NXL.screens || {};
NXL.screens.home = () => {
  const {icon,esc,avatar,media} = NXL.ui, st = NXL.state.get();
  const stories = NXL.users.map(u=>`
    <button class="story" data-action="story" data-id="${u.id}">
      <span class="avatar-ring">${avatar(u,62)}</span><span>${esc(u.username)}</span></button>`).join("");
  const myPosts = st.myPosts.map(p=>({...p,user:null,me:true}));
  const posts = [...myPosts, ...NXL.posts].map(p=>{
    const u = p.me ? {username:NXL.me.username,initial:"M",hue:335} : NXL.userById(p.user);
    const liked = !!st.likes[p.id], saved = !!st.saves[p.id];
    return `<article class="post">
      <div class="post-head"><span class="avatar-ring">${avatar(u,42)}</span>
        <div style="flex:1"><div class="bold">${esc(u.username)}</div><div class="muted small">${esc(p.time||"الآن")}</div></div>
        <button class="icon-btn" data-action="post-menu" data-id="${p.id}" aria-label="خيارات">${icon("menu")}</button></div>
      <div data-action="double-like" data-id="${p.id}">${media(p.label,p.hue??335,"post-media")}</div>
      <div class="post-actions">
        <button class="act-btn ${liked?"liked":""}" data-action="like" data-id="${p.id}" aria-label="إعجاب">${icon("heart",liked)}</button>
        <button class="act-btn" data-action="comments" data-id="${p.id}" aria-label="تعليقات">${icon("comment")}</button>
        <button class="act-btn" data-action="share" data-id="${p.id}" aria-label="مشاركة">${icon("share")}</button>
        <div class="spacer"></div>
        <button class="act-btn ${saved?"saved":""}" data-action="save" data-id="${p.id}" aria-label="حفظ">${icon("save",saved)}</button>
      </div>
      <div class="post-meta"><span class="bold">${(p.likes+(liked?1:0)).toLocaleString("ar-EG")} إعجاب</span><br>
      <span class="bold">${esc(u.username)}</span> ${esc(p.caption)}<br>
      <button class="muted" data-action="comments" data-id="${p.id}">عرض التعليقات (${(p.comments||[]).length})</button></div>
    </article>`;
  }).join("");
  return `<div class="stories">
      <button class="story" data-action="nav" data-route="create"><span class="avatar-ring">${avatar({initial:"+",hue:335},62)}</span><span>قصتك</span></button>
      ${stories}</div>
    <div class="home-tiles">
    <button class="couple-banner" data-action="nav" data-route="couple">
      <span style="font-size:1.7rem">❤️</span>
      <span><b>مساحتنا</b><br><small>سؤال اليوم وسلسلة أيامكم مستنياكم</small></span>
      <span class="demo-tag" style="color:#fff;border-color:rgba(255,255,255,.6)">بيانات تجريبية</span></button>
    <button class="couple-banner" data-action="nav" data-route="nxlplus" style="background:linear-gradient(135deg,#7b2ff7,#ff2e7e)">
      <span style="font-size:1.7rem">✨</span>
      <span><b>NXL بلس</b><br><small>صراحة وخزنة ذكريات ومفاجآت أكتر من الباقيين</small></span></button>
    </div>
    <button class="dashboard account-strip" data-action="nav" data-route="login">
      <span style="flex:1"><b>حساب NXL الحقيقي</b><br><span class="muted small" id="backend-status">بيتصل بقاعدة البيانات…</span></span></button>
    ${posts}`;
};
