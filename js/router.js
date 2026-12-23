/* Hash router + topbar/bottomnav chrome per route. */
NXL.router = (() => {
  let current = "home", param = null;
  const navItems = [["home","home"],["reels","reels"],["create","create"],["explore","search"],["profile","user"]];
  function chrome(){
    const {icon,esc} = NXL.ui, st=NXL.state.get();
    const top = document.getElementById("topbar");
    if (current==="profile"){
      top.innerHTML = `<button class="icon-btn" data-action="nav" data-route="create" aria-label="إنشاء">${icon("create")}</button>
        <div class="bold" style="font-size:1.05rem">${esc(NXL.me.username)} ⌄</div><div class="spacer"></div>
        <button class="icon-btn" data-action="nav" data-route="activity" aria-label="الإشعارات">${icon("heart")}${st.readNotifs?"":'<span class="badge">4</span>'}</button>
        <button class="icon-btn" data-action="open-menu" aria-label="القائمة">${icon("menu")}</button>`;
    } else if (current==="home"){
      top.innerHTML = `<img class="top-logo" src="image.png" alt="NXL"><div class="logo grad-text">NXL</div><span class="demo-tag">معاينة</span><div class="spacer"></div>
        <button class="icon-btn" data-action="nav" data-route="activity" aria-label="الإشعارات">${icon("heart")}${st.readNotifs?"":'<span class="badge">4</span>'}</button>
        <button class="icon-btn" data-action="nav" data-route="messages" aria-label="الرسائل">${icon("send")}<span class="badge">2</span></button>`;
    } else {
      const titles={reels:"الريلز",explore:"اكتشف",create:"إنشاء",messages:"الرسائل",activity:"الإشعارات",couple:"مساحتنا ❤️",surprises:"مفاجآت ✨",chat:"محادثة",login:"حساب NXL",channels:"القنوات",communities:"المجتمعات",groups:"المجموعات",bots:"البوتات والتطبيقات المصغرة",calls:"المكالمات",status:"الحالة",saved:"الرسائل المحفوظة",broadcast:"قوائم البث",secretchat:"محادثة سرية",closefriends:"الأصدقاء المقربون",notes:"الملحوظات",live:"بث مباشر",collab:"منشور مشترك",remix:"ريمكس ودويتو",storystickers:"ملصقات القصص",highlightsedit:"تعديل المميزة",insights:"الرؤى",verification:"التوثيق",broadcastchannel:"قناة بث",nxlplus:"NXL بلس ✨",couplechannel:"قناتنا الخاصة",calendar:"تقويمنا",wallet:"محفظة الشركاء",vault:"خزنة الذكريات",saraha:"صراحة",discovery:"اكتشاف التوافق",safedate:"أمان الموعد",health:"صحة العلاقة",aiassistant:"مساعد الحب",sharing:"مشاركة الشريك",streakrewards:"مكافآت السلسلة",oldnxl:"NXL الأصلي 🪙",radio:"راديو مزاج NXL 🎧",legacy:"NXL الأصلي كله 🕰️"};
      top.innerHTML = `<button class="icon-btn" data-action="nav" data-route="home" aria-label="رجوع">${icon("back")}</button>
        <div class="bold" style="font-size:1.05rem">${titles[current]||"NXL"}</div><div class="spacer"></div>
        <button class="icon-btn" data-action="open-menu" aria-label="القائمة">${icon("menu")}</button>`;
    }
    document.getElementById("bottomnav").innerHTML = navItems.map(([r,ic])=>
      `<button class="nav-btn ${current===r?"active":""}" data-action="nav" data-route="${r}" aria-label="${r}">${icon(ic,current===r)}</button>`).join("");
  }
  function go(route,p){
    current=route; param=p||null;
    const fn = NXL.screens[route] || NXL.screens.home;
    document.getElementById("screen").innerHTML = fn(param);
    chrome(); window.scrollTo({top:0});
    try{ history.replaceState(null,"","#"+route); }catch(e){}
  }
  function refresh(){ const y=window.scrollY; go(current,param); window.scrollTo({top:y}); }
  return { go, refresh, get current(){return current;} };
})();
