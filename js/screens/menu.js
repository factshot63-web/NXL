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
    <div class="menu-head">${avatar({initial:me.initial,hue:335},52)}
      <div style="flex:1"><div class="bold">${esc(me.username)}</div><div class="muted small">${esc(me.name)}</div></div>
      <span class="demo-tag">تجريبي</span></div>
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
  const panels = {
    saved: head("المحفوظة") + (savedItems.length
      ? `<div class="grid">${savedItems.map(p=>`<button data-action="explore-item" data-label="${esc(p.label)}">${media(p.label,p.hue??335)}</button>`).join("")}</div>`
      : `<div class="empty">لسه ما حفظتش حاجة<br>دوس علامة الحفظ على أي منشور وهيظهر هنا</div>`),
    archive: head("الأرشيف") + `<div class="grid">${NXL.explore.slice(0,6).map(e=>`<button data-action="explore-item" data-label="${esc(e.label)}">${media(e.label,e.hue)}</button>`).join("")}</div>
      <p class="muted small" style="padding:14px 4px">قصص ومنشورات مؤرشفة — إنت بس اللي شايفها</p>`,
    activity: head("نشاطك") + `
      <div class="stat-row" style="margin:0 0 16px">
        <div class="stat-card"><b>2.6K</b><span class="muted small">مشاهدة / 30 يوم</span></div>
        <div class="stat-card"><b>${NXL.me.followers}</b><span class="muted small">متابِع</span></div>
        <div class="stat-card"><b>${Object.keys(st.likes).filter(k=>st.likes[k]).length}</b><span class="muted small">إعجاب منك</span></div></div>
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
      `<button class="list-row" data-action="toast" data-msg="قائمة المحظورين فاضية">${icon("eye")}<span class="grow bold">الحسابات المحظورة</span>${icon("back")}</button>`,
    security: head("الأمان") + `
      <button class="list-row" data-action="toast" data-msg="تغيير كلمة السر هيتوصل بحسابك الحقيقي">${icon("lock")}<span class="grow"><b>كلمة السر</b><br><span class="muted small">آخر تغيير: غير معروف (تجريبي)</span></span>${icon("back")}</button>
      <button class="list-row" data-action="toast" data-msg="التحقق بخطوتين هيتفعل مع الباك إند">${icon("shield")}<span class="grow"><b>التحقق بخطوتين</b><br><span class="muted small">غير مفعّل</span></span>${icon("back")}</button>
      <button class="list-row" data-action="toast" data-msg="جهاز واحد مسجل: هذا الجهاز">${icon("eye")}<span class="grow bold">أجهزة تسجيل الدخول</span>${icon("back")}</button>`,
    account: head("الحساب") + `
      <button class="list-row" data-action="edit-profile">${icon("user")}<span class="grow bold">تعديل الملف الشخصي</span>${icon("back")}</button>
      <button class="list-row" data-action="switch-account">${icon("swap")}<span class="grow bold">تبديل الحساب</span>${icon("back")}</button>
      <button class="list-row" data-action="logout" style="color:#ff4d6d">${icon("logout")}<span class="grow bold">تسجيل الخروج</span></button>`,
    appearance: head("المظهر") +
      switchRow("dark","الوضع الليلي","زي شكل إنستجرام الداكن") +
      `<p class="muted small" style="padding:12px 4px;line-height:1.8">الهوية ثابتة: وردي وبرتقالي NXL في الوضعين</p>`,
    help: head("المساعدة") + `
      ${["إزاي أعمل مساحة شركاء؟","إزاي أغيّر اسمي؟","الإبلاغ عن مشكلة","تواصل مع الدعم"].map(q=>
        `<button class="list-row" data-action="toast" data-msg="هنرد عليك هنا قريبًا">${icon("help")}<span class="grow bold">${q}</span>${icon("back")}</button>`).join("")}`,
    about: head("حول NXL") + `
      <div style="text-align:center;padding:18px 8px;line-height:1.9">
        <img src="image.png" alt="NXL" style="width:96px;height:96px;border-radius:28px;object-fit:cover"><div class="logo grad-text" style="font-size:2.4rem">NXL</div>
        <p>مساحة للشركاء واللي بيحبوا بعض والتعارف ❤️</p>
        <p class="muted small">نسخة معاينة متعددة الملفات — بيانات تجريبية<br>الإصدار 2.0-preview</p></div>`
  };
  NXL.ui.sheet(panels[item] || panels.about);
};
