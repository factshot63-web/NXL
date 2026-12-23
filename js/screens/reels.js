NXL.screens.reels = () => {
  const {icon,esc,avatar} = NXL.ui, st=NXL.state.get();
  if(!(NXL.reels||[]).length) return `<div class="empty"><span class="empty-ico">🎬</span>لسه مفيش ريلز<br>
    <button class="btn btn-primary" style="margin-top:14px" data-action="nav" data-route="create">ارفع أول ريل</button></div>`;
  return `<div class="reels-wrap">`+NXL.reels.map(r=>{
    const found=NXL.userById(r.userId);
    const u={...found,username:r.username||found.username,name:r.nickname||found.name,
      avatarUrl:r.avatarUrl||found.avatarUrl,initial:(r.nickname||r.username||found.initial||"؟")[0]};
    const liked=!!r.likedByMe,saved=!!st.saves[r.id],following=NXL.isFollowing(r.userId);
    return `<section class="reel reel-card" data-reel-id="${esc(r.id)}">
      <video class="reel-video" src="${esc(r.videoUrl)}" playsinline loop preload="metadata" data-reel-id="${esc(r.id)}"></video>
      <div class="reel-side">
        <button data-action="like-reel" data-id="${esc(r.id)}" style="color:${liked?"#ff5e8a":"#fff"}">${icon("heart",liked)}${Number(r.likes||0).toLocaleString("ar-EG")}</button>
        <button data-action="comments-reel" data-id="${esc(r.id)}">${icon("comment")}${(r.comments||[]).length}</button>
        <button data-action="share" data-id="${esc(r.id)}">${icon("share")}مشاركة</button>
        <button data-action="save" data-id="${esc(r.id)}" style="color:${saved?"#ffb03a":"#fff"}">${icon("save",saved)}حفظ</button>
      </div>
      <div class="reel-info"><div style="display:flex;align-items:center;gap:10px">${avatar(u,38)}<b>${esc(u.username)}</b>
        ${r.userId!==NXL.me.id?`<button class="chip ${following?"active":""}" data-action="follow" data-id="${esc(r.userId)}">${following?"بتتابعه":"متابعة"}</button>`:""}</div>
        <div>${esc(r.caption)}</div><div class="small">👁️ ${Number(r.views||0).toLocaleString("ar-EG")}${r.category?" · "+esc(r.category):""} · ${esc(r.time||"")}</div></div>
    </section>`;}).join("")+`</div>`;
};
