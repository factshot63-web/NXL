/* App bootstrap + global action delegation. Every button does something. */
(() => {
  const {esc,avatar,toast,sheet,closeSheet,modal,closeModal} = NXL.ui;
  const st = () => NXL.state.get();
  document.documentElement.dataset.theme = st().settings.dark ? "dark" : "light";

  function findItem(id){ return [...NXL.posts,...NXL.reels].find(p=>p.id===id); }
  const needLogin=()=>{ if(NXL.backend&&NXL.backend.user)return false; toast("سجل دخول بحساب NXL الأول"); NXL.router.go("login"); return true; };
  function commentsSheet(id,kind){
    const p=findItem(id); if(!p) return;
    const list=(p.comments||[]).map(c=>{const u=NXL.userById(c.userId);return `<div class="memory">${avatar({...u,username:c.user||u.username},36)}
      <div><b>${esc(c.user||u.username)}</b><div>${esc(c.text)}</div></div></div>`;}).join("");
    sheet(`<h3>التعليقات</h3>${list||'<p class="muted" style="padding:12px 0">أول تعليق مستنيك</p>'}
      <form id="comment-form" data-id="${id}" data-kind="${kind||(p.videoUrl?"reel":"post")}" style="display:flex;gap:9px;margin-top:14px">
      <input class="input" id="comment-input" placeholder="اكتب تعليق…" required style="flex:1">
      <button class="btn btn-primary">نشر</button></form>`);
  }
  function peopleSheet(title,kind){
    const map=(NXL.realData.profileFollows||{})[kind]||{};
    const ids=Object.keys(map);
    sheet(`<h3>${title}</h3>`+(ids.length?ids.map(id=>{const u=NXL.userById(id);
      const meta=map[id]||{};const f=NXL.isFollowing(id);
      return `<div class="list-row">${avatar(u,46)}<div class="grow"><div class="bold">${esc(meta.username||u.username)}</div>
      <div class="muted small">${esc(meta.name||u.name)}</div></div>
      ${id!==NXL.me.id?`<button class="btn ${f?"":"btn-primary"}" data-action="follow" data-id="${esc(id)}">${f?"بتتابعه":"متابعة"}</button>`:""}</div>`;}).join("")
      :`<div class="empty">لسه مفيش حد هنا</div>`));
  }
  function editProfile(){
    sheet(`<h3>تعديل الملف الشخصي</h3>
      <form id="edit-form"><label class="bold">الاسم</label>
      <input class="input" id="name-input" value="${esc(NXL.me.name)}" style="margin:8px 0 14px">
      <label class="bold">النبذة</label>
      <textarea class="input" id="bio-input" style="margin:8px 0 14px">${esc(NXL.me.bio||"")}</textarea>
      <label class="bold">رابط صورة البروفايل</label>
      <input class="input" id="avatar-input" value="${esc(NXL.me.avatarUrl||"")}" style="margin:8px 0 14px" placeholder="https://…">
      <button class="btn btn-primary btn-block">حفظ</button></form>`);
  }
  const pick = arr => arr[Math.floor(Math.random()*arr.length)];

  document.addEventListener("click", async e => {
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
      case "like": case "like-reel": { if(needLogin())break; const item=findItem(id); const on=!(item&&item.likedByMe);
        try{ if(a==="like-reel")await NXL.backend.likeReel(id,on); else await NXL.backend.likePost(id,on);
          if(on&&navigator.vibrate)navigator.vibrate(15); }catch(err){toast("ما اتسجلش الإعجاب، حاول تاني");} break; }
      case "double-like": { if(needLogin())break; const item=findItem(id);
        if(item&&!item.likedByMe){try{await NXL.backend.likePost(id,true);toast("❤️ عجبك المنشور");}catch(err){toast("حاول تاني");}} break; }
      case "save": toast(NXL.state.toggle("saves",id)?"اتحفظ في المحفوظة":"اتشال من المحفوظة"); NXL.router.refresh(); break;
      case "follow": { if(needLogin())break; const on=!NXL.isFollowing(id);
        try{await NXL.backend.follow(id,on);toast(on?"بدأت المتابعة":"لغيت المتابعة");}catch(err){toast("ما اتسجلتش المتابعة");} break; }
      case "comments": commentsSheet(id,"post"); break;
      case "comments-reel": commentsSheet(id,"reel"); break;
      case "claim-gift": { if(needLogin())break;
        try{const add=await NXL.backend.claimGift(id,el.dataset.gift,+el.dataset.amount);
          toast(add?`اتضافت ${add} عملة لرصيدك 🪙`:"الهدية دي اتستلمت قبل كده");}catch(err){toast("ما اتستلمتش الهدية");} break; }
      case "blocked-list": { const ids=Object.keys(NXL.realData.blockedUsers||{});
        sheet("<h3>الحسابات المحظورة</h3>"+(ids.length?ids.map(uid=>{const u=NXL.userById(uid);
          return `<div class="list-row">${avatar(u,44)}<div class="grow"><b>${esc(u.username)}</b></div>
          <button class="btn" data-action="unblock" data-id="${esc(uid)}">فك الحظر</button></div>`;}).join("")
          :'<div class="empty">مفيش حسابات محظورة</div>')); break; }
      case "unblock": try{await NXL.backend.block(id,false);toast("اتفك الحظر");closeSheet();}catch(err){toast("حاول تاني");} break;
      case "share": case "share-profile": {
        const text = a==="share-profile" ? `تابعني على NXL: @${NXL.me.username}` : "شوف اللحظة دي على NXL ❤️";
        if(navigator.share) navigator.share({text}).catch(()=>{});
        else if(navigator.clipboard) navigator.clipboard.writeText(text).then(()=>toast("اتنسخ، الصقه في أي مكان"));
        else toast(text); break; }
      case "post-menu": sheet(`<h3>خيارات المنشور</h3>
        <button class="list-row" data-action="save" data-id="${id}"><span class="grow bold">حفظ</span></button>
        <button class="list-row" data-action="share" data-id="${id}"><span class="grow bold">مشاركة</span></button>
        <button class="list-row" data-action="report-post" data-id="${id}"><span class="grow bold">إبلاغ</span></button>`); break;
      case "report-post": if(needLogin())break;
        try{await NXL.backend.report("post",id,"بلاغ من الفيد");closeSheet();toast("وصل البلاغ للمراجعة");}catch(err){toast("ما اتبعتش البلاغ");} break;
      case "story": { const s=(NXL.stories||[]).find(x=>x.id===id); if(!s)break;
        const u={...NXL.userById(s.userId),username:s.username||NXL.userById(s.userId).username,
          avatarUrl:s.avatarUrl||NXL.userById(s.userId).avatarUrl};
        if(NXL.backend&&NXL.backend.user)NXL.backend.viewStory(s.id);
        modal(`<div style="text-align:center"><img src="${esc(s.imageUrl)}" alt="" style="width:100%;max-height:62dvh;object-fit:cover;border-radius:20px">
          <div style="display:flex;gap:10px;align-items:center;margin-top:12px;text-align:right">${avatar(u,44)}
          <div style="flex:1"><b>${esc(u.username)}</b><div class="muted small">${esc(s.time||"")} · ${Object.keys(s.views||{}).length} مشاهدة</div></div>
          <button class="btn" data-action="like-story" data-id="${esc(s.id)}">❤️</button></div>
          ${s.caption?`<p style="line-height:1.8;margin-top:10px">${esc(s.caption)}</p>`:""}
          <button class="btn btn-primary btn-block" style="margin-top:16px" data-action="close-modal">إغلاق</button></div>`); break; }
      case "like-story": if(needLogin())break;
        try{await NXL.backend.likeStory(id,true);toast("❤️");}catch(err){toast("حاول تاني");} break;
      case "explore-cat": NXL.router.go("explore",el.dataset.cat==="الكل"?"":el.dataset.cat); break;
      case "explore-item": { const item=findItem(id); if(!item)break;
        const u=NXL.userById(item.userId);
        modal(`<div>${item.videoUrl?`<video src="${esc(item.videoUrl)}" controls playsinline style="width:100%;max-height:62dvh;border-radius:18px;background:#000"></video>`
          :item.imageUrl?`<img src="${esc(item.imageUrl)}" alt="" style="width:100%;max-height:62dvh;object-fit:cover;border-radius:18px">`
          :`<div class="media" style="aspect-ratio:1;border-radius:18px;background:var(--grad)"><div class="media-label">${esc(item.label)}</div></div>`}
        <p style="line-height:1.8;margin-top:12px"><b>${esc(item.username||u.username)}</b> ${esc(item.caption||"")}</p>
        <button class="btn btn-primary btn-block" style="margin-top:14px" data-action="close-modal">إغلاق</button></div>`); break; }
      case "open-chat": NXL.router.go("chat",id); break;
      case "read-notifs": S.readNotifs=true; S.notifReadAt=Date.now(); NXL.state.save(); toast("اتعلمت كلها كمقروءة"); NXL.router.refresh(); break;
      case "profile-tab": S.profileTab=el.dataset.tab; NXL.state.save(); NXL.router.refresh(); break;
      case "followers": peopleSheet("المتابِعون","followers"); break;
      case "following": peopleSheet("اللي بتابعهم","following"); break;
      case "edit-profile": editProfile(); break;
      case "highlight": NXL.router.go("highlightsedit"); break;
      case "toggle-setting": {
        const k=el.dataset.key; S.settings[k]=!S.settings[k]; NXL.state.save();
        if(k==="dark") document.documentElement.dataset.theme=S.settings.dark?"dark":"light";
        el.classList.toggle("on",S.settings[k]); toast(S.settings[k]?"اتفعّل":"اتقفل"); break; }
      case "time-limit": S.timeLimit=el.dataset.t; NXL.state.save(); toast("اتحفظ حد الوقت"); NXL.menuPanel("time"); break;
      case "switch-account": sheet(`<h3>تبديل الحساب</h3>
        <div class="list-row">${avatar(NXL.me,48)}<div class="grow"><b>${esc(NXL.me.username||"مش مسجل دخول")}</b><div class="muted small">الحساب الحالي</div></div>✓</div>
        <button class="btn btn-block" data-action="logout">تسجيل الخروج والدخول بحساب تاني</button>`); break;
      case "logout": modal(`<h3 style="margin-bottom:10px">تسجيل الخروج؟</h3>
        <p class="muted" style="line-height:1.8">بياناتك محفوظة على حسابك في قاعدة NXL.</p>
        <button class="btn btn-primary btn-block" style="margin-top:16px" data-action="x-signout">تسجيل الخروج</button>
        <button class="btn btn-block" style="margin-top:10px" data-action="close-modal">خليك</button>`); break;
      case "create-kind": S.createKind=el.dataset.kind; NXL.state.save(); NXL.router.refresh(); break;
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
      case "letter-reveal": { const d=S.surprises.letterDate?new Date(S.surprises.letterDate+"T00:00:00"):null;
        if(d&&Date.now()<d.getTime()){toast("لسه مقفولة لحد "+S.surprises.letterDate+" 🔒");break;}
        document.getElementById("letter-out").innerHTML=`<div class="bubble me burst" style="max-width:100%;margin-top:12px">${esc(S.surprises.letter)}</div>`; break; }
      case "secret-reveal": document.getElementById("secret-out").textContent="🤫 "+S.surprises.secret; break;
      case "anniv-remind": { if(needLogin())break;
        S.surprises.annivRemind=true;NXL.state.save();
        if(NXL.notify)NXL.notify.request();
        toast("اتفعّل تذكير الذكرى على حسابك 🎉");break; }
      case "breath": { const c=document.getElementById("breath-circle"); let n=0;
        c.textContent="شهيق"; c.style.transform="scale(1.35)";
        const iv=setInterval(()=>{ n++; c.textContent=n%2?"زفير":"شهيق";
          c.style.transform=n%2?"scale(1)":"scale(1.35)";
          if(n>=14){clearInterval(iv);c.textContent="❤️";toast("خلصت دقيقة الهدوء");} },4000); break; }
    }
  });

  document.addEventListener("submit", async e => {
    e.preventDefault(); const f=e.target, S=st();
    const val=id=>document.getElementById(id)?.value.trim();
    if(f.id==="support-form"){ if(needLogin())return;
      try{await NXL.backend.report("support","",val("support-text"));closeSheet();toast("وصل طلب الدعم ✓");}
      catch(err){toast("ما اتبعتش الطلب، حاول تاني");} }
    else if(f.id==="comment-form"){ if(needLogin())return; const text=val("comment-input"); if(!text)return;
      try{ if(f.dataset.kind==="reel")await NXL.backend.commentReel(f.dataset.id,text);
        else await NXL.backend.commentPost(f.dataset.id,text);
        closeSheet(); toast("اتنشر تعليقك"); }catch(err){toast("ما اتنشرش التعليق");} }
    else if(f.id==="create-form"){ if(needLogin())return;
      const kind=f.dataset.kind||S.createKind||"post",caption=val("create-caption")||"";
      const file=document.getElementById("create-file")?.files?.[0];
      const readData=()=>new Promise((res,rej)=>{if(!file)return res("");
        const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(file);});
      try{ toast("بيتنشر على NXL…");
        if(kind==="reel"){ if(!file)throw new Error("اختر فيديو الأول");
          await NXL.backend.uploadReel(file,caption,val("create-category")||"",{music:window.__nxlCreateMusic||null}); NXL.router.go("reels"); }
        else if(kind==="story"){ const imageUrl=await readData(); if(!imageUrl&&!window.__nxlCreateMusic)throw new Error("اختر صورة أو أغنية الأول");
          await NXL.backend.createStory({caption,imageUrl,music:window.__nxlCreateMusic||null}); NXL.router.go("home"); }
        else { const imageUrl=file?await readData():"";
          await NXL.backend.createPost({text:caption,imageUrl,music:window.__nxlCreateMusic||null,bgStyle:S.surprises.bgStyle||""}); NXL.router.go("home"); }
        window.__nxlCreateMusic=null; toast("اتنشر على NXL 🎉");
      }catch(err){toast(err.message||"ما اتنشرش، حاول تاني");} }
    else if(f.id==="edit-form"){ if(needLogin())return;
      try{await NXL.backend.updateProfile({name:val("name-input"),bio:val("bio-input"),avatarUrl:val("avatar-input")});
        closeSheet();toast("اتحفظ ملفك");}catch(err){toast("ما اتحفظش الملف");} }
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
      S.surprises.compat="مساعد NXL بيحلل توافقكم… ✨";NXL.state.save();NXL.router.refresh();
      const r=await NXL.ai.ask("compat",`اشرح توافق ${a} و${b} في سطرين لطاف باللهجة المصرية، من غير نسبة مئوية مخترعة.`);
      S.surprises.compat=r.ai?r.text:r.error;NXL.state.save();NXL.router.refresh(); }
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

  const parts=(location.hash||"#home").slice(1).split("/");
  const start=parts[0], startParam=parts[1]?decodeURIComponent(parts[1]):null;
  NXL.router.go(NXL.screens[start]?start:"home",startParam);
  if(NXL.backend) NXL.backend.init();
})();
