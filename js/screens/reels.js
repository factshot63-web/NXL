NXL.screens.reels = () => {
  const {icon,esc,avatar} = NXL.ui, st = NXL.state.get();
  return `<div class="reels-wrap">` + NXL.reels.map(r=>{
    const u = NXL.userById(r.user), liked = !!st.likes[r.id], saved = !!st.saves[r.id];
    return `<section class="reel" style="background:linear-gradient(160deg,hsl(${r.hue} 85% 45%),hsl(${(r.hue+60)%360} 85% 30%))">
      <div class="media-label" style="font-size:1.7rem;font-weight:900;text-align:center;padding:30px;line-height:1.6;text-shadow:0 6px 30px rgba(0,0,0,.5)">${esc(r.label)}</div>
      <div class="reel-side">
        <button data-action="like" data-id="${r.id}" style="color:${liked?"#ff5e8a":"#fff"}">${icon("heart",liked)}${(r.likes+(liked?1:0)).toLocaleString("ar-EG")}</button>
        <button data-action="comments" data-id="${r.id}">${icon("comment")}تعليق</button>
        <button data-action="share" data-id="${r.id}">${icon("share")}مشاركة</button>
        <button data-action="save" data-id="${r.id}" style="color:${saved?"#ffb03a":"#fff"}">${icon("save",saved)}حفظ</button>
      </div>
      <div class="reel-info"><div style="display:flex;align-items:center;gap:10px">${avatar(u,38)}<b>${esc(u.username)}</b>
        <button class="chip ${st.follows[u.id]?"active":""}" data-action="follow" data-id="${u.id}">${st.follows[u.id]?"بتتابعه":"متابعة"}</button></div>
        <div>${esc(r.caption)}</div><div class="small">🎧 صوت أصلي — ${esc(u.username)}</div></div>
    </section>`;
  }).join("") + `</div>`;
};
