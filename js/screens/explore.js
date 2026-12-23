NXL.screens.explore = (q="") => {
  const {icon,esc,media,avatar} = NXL.ui;
  const query=String(q||"").trim().toLowerCase();
  const cats=["الكل","حب","شركاء","ذكريات","سفر","أغاني","ضحك"];
  const items=(NXL.explore||[]).filter(e=>!query||String(e.label||"").toLowerCase().includes(query)||String(e.category||"").toLowerCase().includes(query));
  const people=(NXL.users||[]).filter(u=>u.id!==NXL.me.id&&(!query||String(u.username||"").toLowerCase().includes(query)||String(u.name||"").toLowerCase().includes(query)));
  return `<div class="search-bar">${icon("search")}
      <input id="explore-q" placeholder="ابحث عن أشخاص أو لحظات…" value="${esc(q)}" autocomplete="off"></div>
    <div class="chips-row">${cats.map(c=>`<button class="chip ${(!query&&c==="الكل")||query===c?"active":""}" data-action="explore-cat" data-cat="${c}">${c}</button>`).join("")}</div>
    ${people.length?`<div class="section"><div class="section-title">${query?"أشخاص":"ناس على NXL"}</div>`+
      people.slice(0,20).map(u=>{const f=NXL.isFollowing(u.id);return `<div class="list-row">${avatar(u,46)}
        <div class="grow"><div class="bold">${esc(u.username)} ${u.verified?"✔️":""}</div><div class="muted small">${esc(u.name)}${u.isOnline&&u.showOnline?" · نشط الآن":""}</div></div>
        <button class="btn" data-action="open-chat" data-id="${esc(u.id)}">رسالة</button>
        <button class="btn ${f?"":"btn-primary"}" data-action="follow" data-id="${esc(u.id)}">${f?"بتتابعه":"متابعة"}</button></div>`;}).join("")+`</div>`:""}
    ${items.length?`<div class="grid">${items.map(e=>`<button data-action="explore-item" data-id="${esc(e.postId)}" data-kind="${esc(e.kind)}">${media(e.label,e.hue,"",e.imageUrl,e.videoUrl)}</button>`).join("")}</div>`
      :`<div class="empty">مفيش منشورات أو ريلز مطابقة${query?` لـ «${esc(q)}»`:" لسه"}</div>`}`;
};
