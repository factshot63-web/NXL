/* Hamburger menu — Instagram-grade settings, every item opens a real panel. */
NXL.menuItems = [
  ["saved","save","المحفوظة"],["archive","archive","الأرشيف"],
  ["activity","chart","نشاطك"],["notifications","bell","الإشعارات"],
  ["time","clock","إدارة الوقت"],["privacy","lock","الخصوصية"],
  ["security","shield","الأمان"],["account","user","الحساب"],
  ["appearance","moon","المظهر"],["help","help","المساعدة"],
  ["about","info","حول NXL"]
];
NXL.openMenu = () => {
  const {icon,esc,avatar} = NXL.ui, me=NXL.me;
  NXL.ui.sheet(`
    <div class="menu-head">${avatar(me,52)}
      <div style="flex:1"><div class="bold">${esc(me.username)}</div><div class="muted small">${esc(me.name)}</div></div>
      <button class="chip" data-action="nav" data-route="aiassistant">✨ مساعد NXL</button></div>
    ${NXL.menuItems.map(([k,ic,t])=>`
      <button class="list-row" data-action="menu-item" data-item="${k}">${icon(ic)}
        <span class="grow bold">${t}</span>${icon("back")}</button>`).join("")}
    <div class="menu-group">الحساب</div>
    <button class="list-row" data-action="nav" data-route="oldnxl"><span class="grow bold">🪙 عملاتي والألعاب والأدمن</span></button>
    <button class="list-row" data-action="nav" data-route="radio"><span class="grow bold">🎧 راديو مزاج NXL والإشعارات</span></button>
    <button class="list-row" data-action="nav" data-route="legacy"><span class="grow bold">🕰️ كل مميزات NXL الأصلي</span></button>
    <button class="list-row" data-action="switch-account">${icon("swap")}<span class="grow bold">تبديل الحساب</span></button>
    <button class="list-row" data-action="logout" style="color:#ff4d6d">${icon("logout")}<span class="grow bold">تسجيل الخروج</span></button>`);
};
NXL.menuPanel = (item) => {
  const {icon,esc,media,switchRow} = NXL.ui, st=NXL.state.get();
  const head = t => `<div class="sub-head"><button class="icon-btn" data-action="open-menu" aria-label="رجوع">${icon("back")}</button><h3>${t}</h3></div>`;
  const savedItems = [...NXL.posts,...NXL.reels].filter(p=>st.saves[p.id]);
  const myPosts=NXL.posts.filter(p=>p.userId===NXL.me.id);
  const profileViews=Object.values(NXL.realData.profileViews||{}).reduce((a,v)=>a+(Number(v&&v.count)||1),0);
  const panels = {
    saved: head("المحفوظة") + (savedItems.length
      ? `<div class="grid">${savedItems.map(p=>`<button data-action="explore-item" data-id="${esc(p.id)}" data-kind="${p.videoUrl?"reel":"post"}">${media(p.label,p.hue??335,"",p.imageUrl,p.videoUrl)}</button>`).join("")}</div>`
      : `<div class="empty">لسه ما حفظتش حاجة<br>دوس علامة الحفظ على أي منشور وهيظهر هنا</div>`),
    archive: head("الأرشيف") + (myPosts.length
      ? `<div class="grid">${myPosts.map(p=>`<button data-action="explore-item" data-id="${esc(p.id)}" data-kind="post">${media(p.label,p.hue??335,"",p.imageUrl,p.videoUrl)}</button>`).join("")}</div>`
      : `<div class="empty">لسه مفيش منشورات في أرشيفك</div>`)
      + `<p class="muted small" style="padding:14px 4px">منشوراتك الحقيقية على NXL</p>`,
    activity: head("نشاطك") + `
      <div class="stat-row" style="margin:0 0 16px">
        <div class="stat-card"><b>${profileViews.toLocaleString("ar-EG")}</b><span class="muted small">مشاهدة بروفايل</span></div>
        <div class="stat-card"><b>${NXL.me.followers}</b><span class="muted small">متابِع</span></div>
        <div class="stat-card"><b>${myPosts.reduce((a,p)=>a+(p.likes||0),0).toLocaleString("ar-EG")}</b><span class="muted small">إعجاب على منشوراتك</span></div></div>
      <button class="list-row" data-action="nav" data-route="activity">${icon("heart")}<span class="grow bold">تفاعلاتك الأخيرة</span>${icon("back")}</button>
      <button class="list-row" data-action="menu-item" data-item="time">${icon("clock")}<span class="grow bold">الوقت على NXL</span>${icon("back")}</button>`,
    notifications: head("الإشعارات") +
      switchRow("notif","إشعارات فورية","إعجاب وتعليقات ومتابعات جديدة") +
      switchRow("mentions","الإشارات","لما حد يذكرك في تعليق أو قصة") +
      `<button class="btn btn-block" style="margin-top:14px" data-action="nav" data-route="activity">فتح الإشعارات</button>`,
    time: head("إدارة الوقت") + `
      <p class="muted" style="line-height:1.8;padding:0 4px 14px">حدد تذكير يومي عشان تاخد استراحة. الحد الحالي: <b style="color:var(--text)">${esc(st.timeLimit)}</b></p>
      ${["30 دقيقة","ساعة","ساعتين","من غير حد"].map(t=>`<button class="list-row" data-action="time-limit" data-t="${t}">${icon("clock")}<span class="grow bold">${t}</span>${st.timeLimit===t?"✓":""}</button>`).join("")}`,
    privacy: head("الخصوصية") +
      switchRow("private","حساب خاص","اللي توافق عليهم بس يشوفوا منشوراتك") +
      switchRow("online","حالة النشاط","إظهار إنك نشط الآن للآخرين") +
      `<button class="list-row" data-action="blocked-list">${icon("eye")}<span class="grow bold">الحسابات المحظورة (${Object.keys(NXL.realData.blockedUsers||{}).length})</span>${icon("back")}</button>`,
    security: head("الأمان") + `
      <button class="list-row" data-action="nav" data-route="login">${icon("lock")}<span class="grow"><b>كلمة السر</b><br><span class="muted small">استعادة كلمة المرور بالبريد</span></span>${icon("back")}</button>
      <button class="list-row" data-action="nav" data-route="verification">${icon("shield")}<span class="grow"><b>توثيق الحساب</b><br><span class="muted small">${NXL.me.verified?"حسابك موثّق ✔️":"اطلب شارة التوثيق"}</span></span>${icon("back")}</button>
      <button class="list-row" data-action="blocked-list">${icon("eye")}<span class="grow bold">الحسابات المحظورة</span>${icon("back")}</button>`,
    account: head("الحساب") + `
      <button class="list-row" data-action="edit-profile">${icon("user")}<span class="grow bold">تعديل الملف الشخصي</span>${icon("back")}</button>
      <button class="list-row" data-action="switch-account">${icon("swap")}<span class="grow bold">تبديل الحساب</span>${icon("back")}</button>
      <button class="list-row" data-action="logout" style="color:#ff4d6d">${icon("logout")}<span class="grow bold">تسجيل الخروج</span></button>`,
    appearance: head("المظهر") +
      switchRow("dark","الوضع الليلي","زي شكل إنستجرام الداكن") +
      `<p class="muted small" style="padding:12px 4px;line-height:1.8">الهوية ثابتة: وردي وبرتقالي NXL في الوضعين</p>`,
    help: head("المساعدة") + `
      <button class="list-row" data-action="nav" data-route="aiassistant">${icon("help")}<span class="grow bold">اسأل مساعد NXL الذكي</span>${icon("back")}</button>
      <button class="list-row" data-action="edit-profile">${icon("user")}<span class="grow bold">تغيير الاسم والنبذة</span>${icon("back")}</button>
      <form id="support-form" style="margin-top:12px"><textarea class="input" id="support-text" placeholder="اكتب المشكلة أو طلب الدعم…" required></textarea>
      <button class="btn btn-primary btn-block" style="margin-top:10px">إرسال للدعم</button></form>`,
    about: head("حول NXL") + `
      <div style="text-align:center;padding:18px 8px;line-height:1.9">
        <img src="image.png" alt="NXL" style="width:96px;height:96px;border-radius:28px;object-fit:cover"><div class="logo grad-text" style="font-size:2.4rem">NXL</div>
        <p>مساحة للشركاء واللي بيحبوا بعض والتعارف ❤️</p>
        <p class="muted small">مشروع NXL متعدد الملفات على قاعدة البيانات الحقيقية<br>الإصدار 2.0</p></div>`
  };
  NXL.ui.sheet(panels[item] || panels.about);
};
