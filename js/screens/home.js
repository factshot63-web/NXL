NXL.screens = NXL.screens || {};
NXL.screens.home = () => {
  const {icon,esc,avatar,media} = NXL.ui, st = NXL.state.get();
  const signedIn = !!(NXL.backend && NXL.backend.user);
  const storyAuthors = [...new Map((NXL.stories||[]).map(s=>[s.userId,s])).values()];
  const stories = storyAuthors.map(s=>{
    const u=NXL.userById(s.userId);
    const author={...u,username:s.username||u.username,name:s.nickname||u.name,
      avatarUrl:s.avatarUrl||u.avatarUrl,initial:(s.nickname||s.username||u.initial||"؟")[0]};
    return `<button class="story" data-action="story" data-id="${esc(s.id)}">
      <span class="avatar-ring">${avatar(author,62)}</span><span>${esc(author.username)}</span></button>`;}).join("");
  const posts = (NXL.posts||[]).map(p=>{
    const found=NXL.userById(p.userId);
    const u={...found,username:p.username||found.username,name:p.nickname||found.name,
      avatarUrl:p.avatarUrl||found.avatarUrl,initial:(p.nickname||p.username||found.initial||"؟")[0]};
    const liked=!!p.likedByMe, saved=!!st.saves[p.id];
    return `<article class="post" data-post-type="${p.imageUrl?"media":"text"}">
      <div class="post-head"><span class="avatar-ring">${avatar(u,42)}</span>
        <div style="flex:1"><div class="bold">${esc(u.username)}</div><div class="muted small">${esc(p.time||"")}</div></div>
        <button class="icon-btn" data-action="post-menu" data-id="${esc(p.id)}" aria-label="خيارات">${icon("menu")}</button></div>
      <div data-action="double-like" data-id="${esc(p.id)}">${media(p.imageUrl?"":p.label,p.hue??335,"post-media",p.imageUrl,p.videoUrl)}</div>
      <div class="post-actions">
        <button class="act-btn ${liked?"liked":""}" data-action="like" data-id="${esc(p.id)}" aria-label="إعجاب">${icon("heart",liked)}</button>
        <button class="act-btn" data-action="comments" data-id="${esc(p.id)}" aria-label="تعليقات">${icon("comment")}</button>
        <button class="act-btn" data-action="share" data-id="${esc(p.id)}" aria-label="مشاركة">${icon("share")}</button>
        <div class="spacer"></div>
        <button class="act-btn ${saved?"saved":""}" data-action="save" data-id="${esc(p.id)}" aria-label="حفظ">${icon("save",saved)}</button>
      </div>
      <div class="post-meta"><span class="bold">${Number(p.likes||0).toLocaleString("ar-EG")} إعجاب</span><br>
      <span class="bold">${esc(u.username)}</span> ${esc(p.caption)}<br>
      <button class="muted" data-action="comments" data-id="${esc(p.id)}">عرض التعليقات (${(p.comments||[]).length})</button></div>
    </article>`;}).join("");
  const dq=NXL.realData.dailyQuestion;
  const dqText=typeof dq==="string"?dq:(dq&&(dq.question||dq.text))||"";
  return `<div class="stories">
      <button class="story" data-action="nav" data-route="create"><span class="avatar-ring">${avatar(NXL.me.id?NXL.me:{initial:"+",hue:335},62)}</span><span>قصتك</span></button>
      ${stories}</div>
    <button class="ai-entry" data-action="nav" data-route="aiassistant">
      <span style="font-size:2rem">✨</span><span style="flex:1"><b>مساعد NXL الذكي</b><br>
      <small>اسأله عن رسالة حب، فكرة خروجة، هدية، أو رد مناسب</small></span><span>‹</span></button>
    <div class="home-tiles">
    <button class="couple-banner" data-action="nav" data-route="couple">
      <span style="font-size:1.7rem">❤️</span>
      <span><b>مساحتنا</b><br><small>${esc(dqText||"سؤال اليوم وسلسلة أيامكم مستنياكم")}</small></span></button>
    <button class="couple-banner" data-action="nav" data-route="nxlplus" style="background:linear-gradient(135deg,#7b2ff7,#ff2e7e)">
      <span style="font-size:1.7rem">✨</span>
      <span><b>NXL بلس</b><br><small>صراحة وخزنة ذكريات ومفاجآت أكتر من الباقيين</small></span></button>
    </div>
    <button class="dashboard account-strip" data-action="nav" data-route="login">
      <span style="flex:1"><b>${signedIn?"حسابك على NXL":"سجل دخول بحساب NXL"}</b><br>
      <span class="muted small" id="backend-status">${esc(NXL.backend?NXL.backend.status.reason:"بيتصل بقاعدة NXL…")}</span></span></button>
    ${posts||`<div class="empty"><span class="empty-ico">🌙</span>لسه مفيش منشورات في الفيد<br>
      <button class="btn btn-primary" style="margin-top:14px" data-action="nav" data-route="create">انشر أول لحظة</button></div>`}`;
};
