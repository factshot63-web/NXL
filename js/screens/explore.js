NXL.screens.explore = (q="") => {
  const {icon,esc,media,avatar} = NXL.ui, st = NXL.state.get();
  const cats = ["الكل","حب","شركاء","ذكريات","سفر","أغاني","ضحك"];
  const items = NXL.explore.filter(e=>!q || e.label.includes(q));
  const people = NXL.users.filter(u=>!q || u.username.includes(q) || u.name.includes(q));
  return `<div class="search-bar">${icon("search")}
      <input id="explore-q" placeholder="ابحث عن أشخاص أو لحظات…" value="${esc(q)}" autocomplete="off"></div>
    <div class="chips-row">${cats.map((c,i)=>`<button class="chip ${i===0?"active":""}" data-action="explore-cat" data-cat="${c}">${c}</button>`).join("")}</div>
    ${q && people.length ? `<div class="section"><div class="section-title">أشخاص</div>` +
      people.map(u=>`<div class="list-row">${avatar(u,46)}<div class="grow"><div class="bold">${esc(u.username)}</div><div class="muted small">${esc(u.name)}</div></div>
        <button class="btn ${st.follows[u.id]?"":"btn-primary"}" data-action="follow" data-id="${u.id}">${st.follows[u.id]?"بتتابعه":"متابعة"}</button></div>`).join("") + `</div>` : ""}
    <div class="grid">${items.map(e=>`<button data-action="explore-item" data-label="${esc(e.label)}">${media(e.label,e.hue)}</button>`).join("")}</div>
    ${!items.length && !people.length ? `<div class="empty">مفيش نتائج لـ «${esc(q)}»<br>جرّب كلمة تانية</div>`:""}`;
};
