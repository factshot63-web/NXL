/* App bootstrap + global action delegation. Every button does something. */
(() => {
  const {esc,avatar,toast,sheet,closeSheet,modal,closeModal} = NXL.ui;
  const st = () => NXL.state.get();
  document.documentElement.dataset.theme = st().settings.dark ? "dark" : "light";

  function findItem(id){ return [...st().myPosts,...NXL.posts,...NXL.reels].find(p=>p.id===id); }
  function commentsSheet(id){
    const p=findItem(id); if(!p) return;
    const list=(p.comments||[]).map(c=>`<div class="memory">${avatar({initial:c.user[0].toUpperCase(),hue:335},36)}
      <div><b>${esc(c.user)}</b><div>${esc(c.text)}</div></div></div>`).join("");
    sheet(`<h3>التعليقات</h3>${list||'<p class="muted" style="padding:12px 0">أول تعليق مستنيك</p>'}
      <form id="comment-form" data-id="${id}" style="display:flex;gap:9px;margin-top:14px">
      <input class="input" id="comment-input" placeholder="اكتب تعليق…" required style="flex:1">
      <button class="btn btn-primary">نشر</button></form>`);
  }
  function peopleSheet(title){
    sheet(`<h3>${title}</h3>` + NXL.users.map(u=>`<div class="list-row">${avatar(u,46)}
      <div class="grow"><div class="bold">${esc(u.username)}</div><div class="muted small">${esc(u.name)}</div></div>
      <button class="btn ${st().follows[u.id]?"":"btn-primary"}" data-action="follow" data-id="${u.id}">${st().follows[u.id]?"بتتابعه":"متابعة"}</button></div>`).join(""));
  }
  function editProfile(){
    sheet(`<h3>تعديل الملف الشخصي</h3>
      <form id="edit-form"><label class="bold">الاسم</label>
      <input class="input" value="${esc(NXL.me.name)}" style="margin:8px 0 14px">
      <label class="bold">النبذة</label>
      <textarea class="input" id="bio-input" style="margin:8px 0 14px">${esc(st().bio||NXL.me.bio)}</textarea>
      <button class="btn btn-primary btn-block">حفظ</button></form>`);
  }
  const pick = arr => arr[Math.floor(Math.random()*arr.length)];

  document.addEventListener("click", e => {
    const el = e.target.closest("[data-action]"); if(!el) return;
    const a=el.dataset.action, id=el.dataset.id;
    const S=st();
    switch(a){
      case "nav": closeSheet(); NXL.router.go(el.dataset.route); break;
      case "open-menu": NXL.openMenu(); break;
      case "menu-item": NXL.menuPanel(el.dataset.item); break;
      case "close-sheet": closeSheet(); break;
      case "close-modal": closeModal(); break;
      case "toast": toast(el.dataset.msg); break;
      case "like": { const on=NXL.state.toggle("likes",id); if(on&&navigator.vibrate)navigator.vibrate(15); NXL.router.refresh(); break; }
      case "double-like": if(!S.likes[id]){ NXL.state.toggle("likes",id); toast("❤️ عجبك المنشور"); NXL.router.refresh(); } break;
      case "save": toast(NXL.state.toggle("saves",id)?"اتحفظ في المحفوظة":"اتشال من المحفوظة"); NXL.router.refresh(); break;
      case "follow": toast(NXL.state.toggle("follows",id)?"بدأت المتابعة":"لغيت المتابعة"); NXL.router.refresh(); break;
      case "comments": commentsSheet(id); break;
      case "share": case "share-profile": {
        const text = a==="share-profile" ? `تابعني على NXL: @${NXL.me.username}` : "شوف اللحظة دي على NXL ❤️";
        if(navigator.share) navigator.share({text}).catch(()=>{});
        else if(navigator.clipboard) navigator.clipboard.writeText(text).then(()=>toast("اتنسخ، الصقه في أي مكان"));
        else toast(text); break; }
      case "post-menu": sheet(`<h3>خيارات المنشور</h3>
        <button class="list-row" data-action="save" data-id="${id}"><span class="grow bold">حفظ</span></button>
        <button class="list-row" data-action="share" data-id="${id}"><span class="grow bold">مشاركة</span></button>
        <button class="list-row" data-action="toast" data-msg="شكرًا، هنراجع المنشور"><span class="grow bold">إبلاغ</span></button>`); break;
      case "story": { const u=NXL.userById(id);
        modal(`<div style="text-align:center"><span class="avatar-ring" style="display:inline-block">${avatar(u,92)}</span>
          <h3 style="margin:14px 0 6px">${esc(u.username)}</h3><p class="muted">قصة تجريبية — القصص الحقيقية مع الباك إند</p>
          <button class="btn btn-primary btn-block" style="margin-top:16px" data-action="close-modal">إغلاق</button></div>`); break; }
      case "explore-cat": document.querySelectorAll(".chips-row .chip").forEach(c=>c.classList.toggle("active",c===el));
        if(el.dataset.cat!=="الكل") NXL.router.go("explore",el.dataset.cat==="حب"?"حب":""); break;
      case "explore-item": modal(`<div class="media" style="aspect-ratio:1;border-radius:18px;background:var(--grad)">
        <div class="media-label">${esc(el.dataset.label)}</div></div>
        <button class="btn btn-primary btn-block" style="margin-top:16px" data-action="close-modal">إغلاق</button>`); break;
      case "open-chat": NXL.router.go("chat",id); break;
      case "read-notifs": S.readNotifs=true; NXL.state.save(); toast("اتعلمت كلها كمقروءة"); NXL.router.refresh(); break;
      case "profile-tab": S.profileTab=el.dataset.tab; NXL.state.save(); NXL.router.refresh(); break;
      case "followers": peopleSheet("المتابِعون"); break;
      case "following": peopleSheet("اللي بتابعهم"); break;
      case "edit-profile": editProfile(); break;
      case "highlight": toast(`قصة مميزة: ${el.dataset.label}`); break;
      case "toggle-setting": {
        const k=el.dataset.key; S.settings[k]=!S.settings[k]; NXL.state.save();
        if(k==="dark") document.documentElement.dataset.theme=S.settings.dark?"dark":"light";
        el.classList.toggle("on",S.settings[k]); toast(S.settings[k]?"اتفعّل":"اتقفل"); break; }
      case "time-limit": S.timeLimit=el.dataset.t; NXL.state.save(); toast("اتحفظ حد الوقت"); NXL.menuPanel("time"); break;
      case "switch-account": sheet(`<h3>تبديل الحساب</h3>
        <div class="list-row">${avatar({initial:"M",hue:335},48)}<div class="grow"><b>${esc(NXL.me.username)}</b><div class="muted small">الحساب الحالي</div></div>✓</div>
        <button class="btn btn-block" data-action="toast" data-msg="إضافة حساب هتتوصل بالتسجيل الحقيقي">إضافة حساب</button>`); break;
      case "logout": modal(`<h3 style="margin-bottom:10px">تسجيل الخروج؟</h3>
        <p class="muted" style="line-height:1.8">دي نسخة معاينة، الخروج الحقيقي هيتوصل بحسابك.</p>
        <button class="btn btn-primary btn-block" style="margin-top:16px" data-action="close-modal">تمام، خليك</button>`); break;
      case "create-kind": toast(`اخترت: ${el.dataset.kind} — اكتب العنوان وانشر`); break;
      case "challenge": { const t=new Date().toISOString().slice(0,10);
        S.couple.challengeDone[t]=true; NXL.state.save(); toast("🎉 برافو عليكم"); NXL.router.refresh(); break; }
      case "love-note": { const note=pick(NXL.surpriseData.compliments);
        if(navigator.share) navigator.share({text:note}).catch(()=>{});
        else if(navigator.clipboard) navigator.clipboard.writeText(note).then(()=>toast("اتنسخت رسالة الحب 💌"));
        else toast(note); break; }
      /* surprises */
      case "date-idea": S.surprises.dateIdea=pick(NXL.surpriseData.dateIdeas); NXL.state.save(); NXL.router.refresh(); break;
      case "compliment": S.surprises.compliment=pick(NXL.surpriseData.compliments); NXL.state.save(); NXL.router.refresh(); break;
      case "wyr": S.surprises.wyr=el.dataset.v; NXL.state.save(); NXL.router.refresh(); break;
      case "mood": S.surprises.mood=el.dataset.m; NXL.state.save(); toast("اتحفظ مزاجك"); NXL.router.refresh(); break;
      case "playlist": S.surprises.playlist=el.dataset.m; NXL.state.save(); NXL.router.refresh(); break;
      case "quiz-reset": S.surprises.quizResult=""; NXL.state.save(); NXL.router.refresh(); break;
      case "wish-toggle": { const w=S.surprises.wishlist[+el.dataset.i]; w.done=!w.done; NXL.state.save(); NXL.router.refresh(); break; }
      case "letter-reveal": document.getElementById("letter-out").innerHTML=
        `<div class="bubble me burst" style="max-width:100%;margin-top:12px">${esc(S.surprises.letter)}</div>`; break;
      case "secret-reveal": document.getElementById("secret-out").textContent="🤫 "+S.surprises.secret; break;
      case "breath": { const c=document.getElementById("breath-circle"); let n=0;
        c.textContent="شهيق"; c.style.transform="scale(1.35)";
        const iv=setInterval(()=>{ n++; c.textContent=n%2?"زفير":"شهيق";
          c.style.transform=n%2?"scale(1)":"scale(1.35)";
          if(n>=14){clearInterval(iv);c.textContent="❤️";toast("خلصت دقيقة الهدوء");} },4000); break; }
    }
  });

  document.addEventListener("submit", e => {
    e.preventDefault(); const f=e.target, S=st();
    const val=id=>document.getElementById(id)?.value.trim();
    if(f.id==="chat-form"){ const t=val("chat-input"); if(!t)return;
      (S.chatExtra[f.dataset.id]=S.chatExtra[f.dataset.id]||[]).push({me:true,text:t});
      NXL.state.save(); NXL.router.refresh();
      setTimeout(()=>{ S.chatExtra[f.dataset.id].push({me:false,text:"وصلت ❤️ (رد تجريبي)"});
        NXL.state.save(); if(NXL.router.current==="chat") NXL.router.refresh(); },900); }
    else if(f.id==="comment-form"){ const p=findItem(f.dataset.id); if(!p)return;
      p.comments=p.comments||[]; p.comments.push({user:NXL.me.username,text:val("comment-input")});
      closeSheet(); toast("اتنشر تعليقك"); NXL.router.refresh(); }
    else if(f.id==="create-form"){ S.myPosts.unshift({id:"my"+Date.now(),label:val("create-title"),
      caption:val("create-caption")||"",likes:0,comments:[],time:"الآن",hue:335});
      NXL.state.save(); toast("اتنشر على NXL 🎉"); NXL.router.go("home"); }
    else if(f.id==="edit-form"){ S.bio=val("bio-input"); NXL.state.save(); closeSheet(); toast("اتحفظ ملفك"); NXL.router.refresh(); }
    else if(f.id==="couple-answer"){ const t=new Date().toISOString().slice(0,10);
      const y=new Date(Date.now()-864e5).toISOString().slice(0,10);
      S.couple.answers[t]=val("couple-input");
      S.couple.streak = S.couple.lastDay===y ? S.couple.streak+1 : (S.couple.lastDay===t?S.couple.streak:1);
      S.couple.lastDay=t; NXL.state.save(); toast("🔥 سلسلتكم بتكبر"); NXL.router.refresh(); }
    else if(f.id==="couple-start"){ S.couple.startDate=document.getElementById("start-date").value;
      NXL.state.save(); toast("اتحفظت بداية قصتكم ❤️"); NXL.router.refresh(); }
    else if(f.id==="memory-form"){ S.couple.memories.unshift({text:val("memory-input"),
      date:new Date().toLocaleDateString("ar-EG")}); NXL.state.save(); NXL.router.refresh(); }
    else if(f.id==="compat-form"){ const a=val("compat-a"),b=val("compat-b");
      let h=0; for(const ch of (a+b)) h=(h*31+ch.charCodeAt(0))%100;
      S.surprises.compat=`${a} ❤️ ${b}: ${70+(h%31)}% توافق`; NXL.state.save(); NXL.router.refresh(); }
    else if(f.id==="quiz-form"){ const counts={};
      new FormData(f).forEach(v=>counts[v]=(counts[v]||0)+1);
      const best=Object.keys(counts).sort((x,y)=>counts[y]-counts[x])[0];
      S.surprises.quizResult=NXL.surpriseData.quizResults[best]; NXL.state.save(); NXL.router.refresh(); }
    else if(f.id==="gratitude-form"){ S.surprises.gratitude.unshift(val("gratitude-input")); NXL.state.save(); NXL.router.refresh(); }
    else if(f.id==="letter-form"){ S.surprises.letter=val("letter-input");
      S.surprises.letterDate=document.getElementById("letter-date").value; NXL.state.save(); toast("اتقفلت رسالتك 🔒"); NXL.router.refresh(); }
    else if(f.id==="wish-form"){ S.surprises.wishlist.unshift({text:val("wish-input"),done:false}); NXL.state.save(); NXL.router.refresh(); }
    else if(f.id==="secret-form"){ S.surprises.secret=val("secret-input"); NXL.state.save(); toast("اتخفت 🤫"); NXL.router.refresh(); }
    else if(f.id==="gift-form"){ const k=document.getElementById("gift-occ").value+"|"+document.getElementById("gift-budget").value;
      S.surprises.gift=NXL.surpriseData.gifts[k]; NXL.state.save(); NXL.router.refresh(); }
  });

  document.addEventListener("input", e => {
    if(e.target.id==="explore-q"){ const q=e.target.value;
      clearTimeout(window.__nxlQ);
      window.__nxlQ=setTimeout(()=>{ NXL.router.go("explore",q);
        const inp=document.getElementById("explore-q");
        if(inp){ inp.focus(); inp.setSelectionRange(inp.value.length,inp.value.length); } },350); }
  });

  const start=(location.hash||"#home").slice(1);
  NXL.router.go(NXL.screens[start]?start:"home");
  if(NXL.backend) NXL.backend.init();
})();
