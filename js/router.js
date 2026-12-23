/* Hash router + topbar/bottomnav chrome per route. */
NXL.router = (() => {
  let current = "home", param = null;
  const navItems = [["home","home","الرئيسية"],["reels","reels","ريلز"],["global","comment","عام"],["explore","search","استكشف"],["messages","send","شاتاتي"],["profile","user","ملفي"]];
  function chrome(){
    const {icon,esc} = NXL.ui, st=NXL.state.get();
    const unreadMsgs=(NXL.messages||[]).reduce((a,m)=>a+(Number(m.unread)||0),0);
    const unreadNotifs=(NXL.notifications||[]).filter(n=>(n.timestamp||0)>(st.notifReadAt||0)).length;
    const badge=n=>n?`<span class="badge">${n>99?"99+":n}</span>`:"";
    const top = document.getElementById("topbar");
    if (current==="profile"){
      top.innerHTML = `<button class="icon-btn" data-action="nav" data-route="create" aria-label="إنشاء">${icon("create")}</button>
        <div class="bold" style="font-size:1.05rem">${esc(NXL.me.username)} ⌄</div><div class="spacer"></div>
        <button class="icon-btn" data-action="nav" data-route="activity" aria-label="الإشعارات">${icon("heart")}${badge(unreadNotifs)}</button>
        <button class="icon-btn" data-action="open-menu" aria-label="القائمة">${icon("menu")}</button>`;
    } else if (current==="home"){
      top.innerHTML = `<img class="top-logo" src="image.png" alt="NXL"><div class="logo grad-text">NXL</div><button class="chip" data-action="nav" data-route="aiassistant">✨ مساعد NXL</button><div class="spacer"></div>
        <button class="icon-btn" data-action="nav" data-route="create" aria-label="إنشاء منشور أو قصة">${icon("create")}</button>
        <button class="icon-btn" data-action="nav" data-route="activity" aria-label="الإشعارات">${icon("heart")}${badge(unreadNotifs)}</button>
        <button class="icon-btn" data-action="nav" data-route="messages" aria-label="شاتاتي">${icon("send")}${badge(unreadMsgs)}</button>`;
    } else {
      const titles={reels:"الريلز",explore:"اكتشف",create:"إنشاء",messages:"شاتاتي",global:"الشات العام 🌐",activity:"الإشعارات",couple:"مساحتنا ❤️",surprises:"مفاجآت ✨",chat:"محادثة",login:"حساب NXL",channels:"القنوات",communities:"المجتمعات",groups:"المجموعات",bots:"البوتات والتطبيقات المصغرة",calls:"المكالمات",status:"الحالة",saved:"الرسائل المحفوظة",broadcast:"قوائم البث",secretchat:"محادثة سرية",closefriends:"الأصدقاء المقربون",notes:"الملحوظات",live:"بث مباشر",collab:"منشور مشترك",remix:"ريمكس ودويتو",storystickers:"ملصقات القصص",highlightsedit:"تعديل المميزة",insights:"الرؤى",verification:"التوثيق",broadcastchannel:"قناة بث",nxlplus:"NXL بلس ✨",couplechannel:"قناتنا الخاصة",calendar:"تقويمنا",wallet:"محفظة الشركاء",vault:"خزنة الذكريات",saraha:"صراحة",discovery:"اكتشاف التوافق",safedate:"أمان الموعد",health:"صحة العلاقة",aiassistant:"مساعد NXL الذكي",sharing:"مشاركة الشريك",streakrewards:"مكافآت السلسلة",oldnxl:"NXL الأصلي 🪙",radio:"راديو مزاج NXL 🎧",legacy:"NXL الأصلي كله 🕰️"};
      top.innerHTML = `<button class="icon-btn" data-action="nav" data-route="home" aria-label="رجوع">${icon("back")}</button>
        <div class="bold" style="font-size:1.05rem">${titles[current]||"NXL"}</div><div class="spacer"></div>
        <button class="icon-btn" data-action="open-menu" aria-label="القائمة">${icon("menu")}</button>`;
    }
    document.body.dataset.route=current; const inChat=current==="chat"; top.style.display=inChat?"none":""; document.getElementById("bottomnav").style.display=inChat?"none":""; document.getElementById("bottomnav").innerHTML = navItems.map(([r,ic,label])=>
      `<button class="nav-btn ${current===r||(r==="messages"&&current==="chat")?"active":""}" data-action="nav" data-route="${r}" aria-label="${label}">${icon(ic,current===r)}<span class="nav-label">${label}</span>${r==="messages"?badge(unreadMsgs):""}</button>`).join("");
  }
  function go(route,p){
    current=route; param=p||null;
    const fn = NXL.screens[route] || NXL.screens.home;
    document.getElementById("screen").innerHTML = fn(param);
    chrome(); window.scrollTo({top:0});
    try{ history.replaceState(null,"","#"+route+(p?"/"+encodeURIComponent(p):"")); }catch(e){}
  }
  function refresh(){ const y=window.scrollY; const ae=document.activeElement;
    const fid=ae&&ae.id, fval=fid?ae.value:null, fsel=fid&&ae.selectionStart;
    const vids=[...document.querySelectorAll("video")].map(v=>({t:v.currentTime,p:v.paused}));
    go(current,param); window.scrollTo({top:y});
    document.querySelectorAll("video").forEach((v,i)=>{if(vids[i]){try{v.currentTime=vids[i].t;}catch(e){}
      if(!vids[i].p)v.play().catch(()=>{});}});
    if(fid){const n=document.getElementById(fid);if(n){n.value=fval;n.focus();
      try{n.setSelectionRange(fsel,fsel);}catch(e){}}} }
  return { go, refresh, get current(){return current;}, get param(){return param;} };
})();
