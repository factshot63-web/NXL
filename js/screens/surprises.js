/* Surprise features hub — delightful couples extras, all working offline. */
NXL.surpriseData = {
  quotes:["الحب مش إننا نبص لبعض، الحب إننا نبص في نفس الاتجاه ❤️","أحلى مكان في الدنيا هو جنبك","كل يوم معاك بداية جديدة","ضحكتك هي بيتي"],
  compliments:["إنت أحلى صدفة حصلتلي ❤️","وجودك بيخلي الأيام العادية عيد","عينيك فيها راحة الدنيا كلها","إنت مش بس حبيبي، إنت صاحبي وأماني"],
  dateIdeas:["قهوة على الكورنيش وقت الغروب ☕","فيلم قديم وبوب كورن في البيت 🎬","تمشية من غير وجهة وتصوير كل حاجة حلوة 📸","طبخوا أكلة جديدة مع بعض 🍝","بيكنيك بسيط في أقرب جنينة 🌸","زوروا مكان أول مرة اتقابلتوا فيه ❤️"],
  wouldYou:["تسافروا سنة كاملة ولا تعيشوا في بيت أحلامكم؟","عشا فخم ولا خروجة بسيطة بضحك كتير؟","تعرفوا أفكار بعض ولا تحسوا بمشاعر بعض؟","شهر من غير موبايل ولا شهر من غير خروجات؟"],
  gifts:{"عيد ميلاد|بسيط":"وردة وكارت مكتوب بخط إيدك 🌹","عيد ميلاد|متوسط":"عطر بيحبه + عشا هادي 🎁","عيد ميلاد|كبير":"ويك إند مفاجأة في مكان بيحبه ✈️","ذكرى|بسيط":"ألبوم صور صغير لذكرياتكم 📸","ذكرى|متوسط":"ساعة أو إكسسوار بمعنى بينكم ⌚","ذكرى|كبير":"تجربة جديدة مع بعض: رحلة أو نشاط مجنون 🎈","من غير مناسبة|بسيط":"رسالة حب في جيبه يلاقيها فجأة 💌","من غير مناسبة|متوسط":"أكلته المفضلة جاهزة لما يرجع 🍰","من غير مناسبة|كبير":"يوم كامل مفاجآت صغيرة من الصبح لليل ✨"},
  quiz:[
    {q:"أكتر حاجة بتفرحك من شريكك؟",opts:[["كلمة حلوة","words"],["وقت مع بعض","time"],["هدية مفاجأة","gifts"],["مساعدة من غير ما أطلب","acts"]]},
    {q:"يومك المثالي معاه؟",opts:[["كلام وضحك لآخر الليل","words"],["خروجة طويلة لوحدنا","time"],["مفاجأة صغيرة","gifts"],["يعمل حاجة كنت محتاجها","acts"]]},
    {q:"لما تزعل، محتاج إيه؟",opts:[["يسمعني ويطمني","words"],["يقعد جنبي بس","time"],["حاجة صغيرة تفرحني","gifts"],["يحل المشكلة معايا","acts"]]}],
  quizResults:{words:"لغة حبك: كلمات التقدير 💬 — الكلمة الحلوة عندك بالدنيا",time:"لغة حبك: الوقت الجيد ⏰ — وجوده جنبك أهم من أي حاجة",gifts:"لغة حبك: الهدايا 🎁 — المفاجآت الصغيرة بتوصلك حبه",acts:"لغة حبك: أفعال الخدمة 🤝 — اللي بيعمله أهم من اللي بيقوله"}
};
NXL.screens.surprises = () => {
  const {esc} = NXL.ui, st=NXL.state.get(), s=st.surprises||{};
  const card=(title,inner)=>`<div class="card" style="margin-bottom:14px"><div class="bold" style="margin-bottom:10px">${title}</div>${inner}</div>`;
  const day=Math.floor(Date.now()/864e5);
  const quote=NXL.surpriseData.quotes[day%NXL.surpriseData.quotes.length];
  const start=st.couple.startDate?new Date(st.couple.startDate):null;
  let anniv="حدد بداية قصتكم في مساحتنا عشان نحسب العد التنازلي";
  if(start){ const next=new Date(start); next.setFullYear(new Date().getFullYear());
    if(next<Date.now()) next.setFullYear(next.getFullYear()+1);
    anniv=`باقي ${Math.ceil((next-Date.now())/864e5)} يوم على ذكراكم السنوية 🎉`; }
  const badges=[["🌱 أول خطوة",st.couple.streak>=1],["🔥 أسبوع حب",st.couple.streak>=7],
    ["📸 صانع ذكريات",st.couple.memories.length>=3],["💌 رومانسي",!!s.letter],
    ["🎯 ملتزم",(s.wishlist||[]).some(w=>w.done)],["🧠 فاهم نفسه",!!s.quizResult]];
  return `<div class="couple-hero"><div style="font-size:2.2rem">✨</div><h2>مفاجآت مساحتنا</h2>
    <p style="opacity:.92">${esc(quote)}</p></div>
  <div class="section" style="padding-top:0">
  ${card("💘 مقياس التوافق",`<form id="compat-form" style="display:flex;gap:9px">
    <input class="input" id="compat-a" placeholder="اسمك" required style="flex:1">
    <input class="input" id="compat-b" placeholder="اسم شريكك" required style="flex:1">
    <button class="btn btn-primary">احسب</button></form>
    <div id="compat-out" style="text-align:center;font-size:1.15rem;font-weight:800;padding-top:12px">${s.compat?esc(s.compat):""}</div>`)}
  ${card("🧠 اختبار لغة الحب", s.quizResult
    ? `<p style="line-height:1.8">${esc(s.quizResult)}</p><button class="btn btn-block" style="margin-top:12px" data-action="quiz-reset">إعادة الاختبار</button>`
    : `<form id="quiz-form">${NXL.surpriseData.quiz.map((q,i)=>`<p class="bold" style="margin:12px 0 8px">${esc(q.q)}</p>
        ${q.opts.map(([t,v])=>`<label class="list-row" style="padding:10px 12px"><input type="radio" name="q${i}" value="${v}" required> <span>${esc(t)}</span></label>`).join("")}`).join("")}
        <button class="btn btn-primary btn-block" style="margin-top:14px">اعرف لغة حبك</button></form>`)}
  ${card("🎲 فكرة خروجة",`<p id="date-out" style="line-height:1.8;margin-bottom:12px">${esc(s.dateIdea||"دوس الزر وسيب المفاجأة علينا")}</p>
    <button class="btn btn-primary btn-block" data-action="date-idea">فاجئنا بفكرة</button>`)}
  ${card("🤔 تختار إيه؟",`<p style="line-height:1.8;margin-bottom:12px">${esc(NXL.surpriseData.wouldYou[day%NXL.surpriseData.wouldYou.length])}</p>
    <div style="display:flex;gap:9px"><button class="btn" style="flex:1" data-action="wyr" data-v="الأول">الاختيار الأول</button>
    <button class="btn" style="flex:1" data-action="wyr" data-v="التاني">الاختيار التاني</button></div>
    ${s.wyr?`<p class="muted small" style="margin-top:10px">اخترت: ${esc(s.wyr)} — شوف شريكك هيختار إيه لما تتزامنوا</p>`:""}`)}
  ${card("🌡️ مزاجي النهاردة",`<div style="display:flex;gap:8px;flex-wrap:wrap">
    ${["😍 مبسوط","😌 هادي","🥱 تعبان","😔 زعلان","🤗 محتاج حضن"].map(m=>
      `<button class="chip ${s.mood===m?"active":""}" data-action="mood" data-m="${m}">${m}</button>`).join("")}</div>
    ${s.mood?`<p class="muted small" style="margin-top:10px">مزاجك محفوظ — هيوصل لشريكك مع المزامنة</p>`:""}`)}
  ${card("🫙 برطمان الامتنان",`<form id="gratitude-form" style="display:flex;gap:9px;margin-bottom:8px">
    <input class="input" id="gratitude-input" placeholder="أنا ممتن عشان…" maxlength="100" required style="flex:1">
    <button class="btn btn-primary">حط في البرطمان</button></form>
    ${(s.gratitude||[]).map(g=>`<div class="memory"><span>🙏</span><div>${esc(g)}</div></div>`).join("")||'<p class="muted small">البرطمان فاضي — أول امتنان مستني</p>'}`)}
  ${card("💌 رسالة للمستقبل", s.letter
    ? `<p style="line-height:1.8">رسالتك مقفولة ومحفوظة 🔒<br><span class="muted small">تتفتح: ${esc(s.letterDate||"")}</span></p>
       <button class="btn btn-block" style="margin-top:12px" data-action="letter-reveal">افتحها دلوقتي (تجريبي)</button>
       <div id="letter-out"></div>`
    : `<form id="letter-form"><textarea class="input" id="letter-input" placeholder="اكتب رسالة لنفسك وشريكك في المستقبل…" required></textarea>
       <input class="input" type="date" id="letter-date" style="margin-top:10px" required>
       <button class="btn btn-primary btn-block" style="margin-top:12px">اقفل الرسالة 🔒</button></form>`)}
  ${card("🎯 أمنياتنا وأهدافنا",`<form id="wish-form" style="display:flex;gap:9px;margin-bottom:8px">
    <input class="input" id="wish-input" placeholder="هدف نفسنا نحققه…" maxlength="90" required style="flex:1">
    <button class="btn btn-primary">إضافة</button></form>
    ${(s.wishlist||[]).map((w,i)=>`<div class="list-row" style="padding:11px 8px">
      <button class="chip ${w.done?"active":""}" data-action="wish-toggle" data-i="${i}">${w.done?"✓ تم":"لسه"}</button>
      <span class="grow" style="${w.done?"text-decoration:line-through;opacity:.6":""}">${esc(w.text)}</span></div>`).join("")||'<p class="muted small">لسه مفيش أهداف — حطوا أول حلم</p>'}`)}
  ${card("🎉 العد التنازلي لذكراكم",`<p style="line-height:1.8">${esc(anniv)}</p>
    <button class="btn btn-block" style="margin-top:12px" data-action="toast" data-msg="هنفكرك قبلها بأسبوع لما الإشعارات تتوصل">فعّل تذكير الذكرى</button>`)}
  ${card("💐 مجاملة على الطاير",`<p id="compliment-out" style="line-height:1.8;margin-bottom:12px">${esc(s.compliment||"دوس وخد مجاملة تبعتها لشريكك")}</p>
    <button class="btn btn-primary btn-block" data-action="compliment">مجاملة جديدة</button>`)}
  ${card("🎁 مكتشف الهدايا",`<form id="gift-form">
    <div style="display:flex;gap:9px;margin-bottom:10px">
    <select class="input" id="gift-occ" style="flex:1"><option>عيد ميلاد</option><option>ذكرى</option><option>من غير مناسبة</option></select>
    <select class="input" id="gift-budget" style="flex:1"><option>بسيط</option><option>متوسط</option><option>كبير</option></select></div>
    <button class="btn btn-primary btn-block">اقترح هدية</button></form>
    <div id="gift-out" style="line-height:1.8;padding-top:12px">${s.gift?esc(s.gift):""}</div>`)}
  ${card("🤫 ملحوظة سرية",`<form id="secret-form"><textarea class="input" id="secret-input" placeholder="اكتب سر صغير لشريكك…" maxlength="160" required></textarea>
    <button class="btn btn-primary btn-block" style="margin-top:12px">اخفيها</button></form>
    ${s.secret?`<button class="btn btn-block" style="margin-top:12px" data-action="secret-reveal">👆 دوس عشان تكشف السر</button><div id="secret-out" style="text-align:center;padding-top:12px;font-weight:800"></div>`:""}`)}
  ${card("🏅 شارات علاقتكم",`<div style="display:flex;gap:9px;flex-wrap:wrap">
    ${badges.map(([t,on])=>`<span class="chip ${on?"active":""}" style="${on?"":"opacity:.45"}">${t}</span>`).join("")}</div>
    <p class="muted small" style="margin-top:12px">الشارات بتتفتح مع السلسلة والذكريات والأهداف</p>`)}
  ${card("🧘 ركن الهدوء",`<p class="muted" style="line-height:1.8;margin-bottom:12px">دقيقة تنفس مع بعض: شهيق 4 ثواني… زفير 4 ثواني</p>
    <div id="breath-circle" style="width:92px;height:92px;margin:0 auto 14px;border-radius:50%;background:var(--grad);display:grid;place-items:center;color:#fff;font-weight:900;transition:transform 4s ease">تنفس</div>
    <button class="btn btn-primary btn-block" data-action="breath">ابدأ دقيقة الهدوء</button>`)}
  ${card("🎧 مزاج أغانيكم",`<div style="display:flex;gap:8px;flex-wrap:wrap">
    ${["رومانسي 🌹","حماسي 🔥","هادي 🌙","ذكريات 📼"].map(m=>`<button class="chip ${s.playlist===m?"active":""}" data-action="playlist" data-m="${m}">${m}</button>`).join("")}</div>
    ${s.playlist?`<p class="muted small" style="margin-top:10px">مزاج بلاي ليستكم: ${esc(s.playlist)} — ربط سبوتيفاي مع الباك إند</p>`:""}`)}
  </div>`;
};
