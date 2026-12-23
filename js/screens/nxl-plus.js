/* NXL-plus screens: hub + couple-first extras (couple channel/chat, shared
   calendar, couple wallet, memory vault, saraha, compatibility discovery,
   safe-date check-in, relationship health, AI love assistant, partner
   sharing, streak rewards). Demo preview only, consent-labelled where
   relevant; the integrator wires every data-action="x-..." button and x-
   form. Defensive against missing NXL.megaData and missing st.mega fields.
   Hub order per Mohamed (2026-12-23): couple-chat-linked extras first and
   prominent; channels/communities/bots extras deprioritized. */
NXL.screens = NXL.screens || {};
(() => {
  const {icon, esc, avatar, media} = NXL.ui;

  /* ---------- defensive state / data helpers ---------- */
  function M(st){
    const d = { closeFriends:{}, notes:[], sarahaReplies:{}, calendar:[],
      wallet:{goals:[],balance:0}, vault:[], moodShare:false, locShare:false,
      safeCheckin:null, health:{}, aiChat:[], liveOn:false, insightsRange:30,
      verified:false, storyStickers:[], highlightsEdit:[], collab:{}, remix:{},
      streakRewards:{}, discoveryLiked:{} };
    st.mega = Object.assign({}, d, st.mega || {});
    st.mega.wallet = Object.assign({}, d.wallet, st.mega.wallet || {});
    if (!Array.isArray(st.mega.wallet.goals)) st.mega.wallet.goals = [];
    ["notes","calendar","vault","aiChat","storyStickers","highlightsEdit"]
      .forEach(k => { if (!Array.isArray(st.mega[k])) st.mega[k] = []; });
    ["closeFriends","sarahaReplies","health","collab","remix","streakRewards","discoveryLiked"]
      .forEach(k => { if (!st.mega[k] || typeof st.mega[k] !== "object") st.mega[k] = {}; });
    return st.mega;
  }
  const D = () => NXL.megaData || {};
  const A = v => Array.isArray(v) ? v : [];
  const num = v => (Number(v) || 0).toLocaleString("ar-EG");
  const money = v => num(v) + " ج.م";
  const users = () => A(NXL.users).length ? NXL.users
    : [{id:"u1",username:"sara.love",name:"سارة",initial:"س",hue:330},
       {id:"u3",username:"nour.x",name:"نور",initial:"ن",hue:265},
       {id:"u5",username:"layla.m",name:"ليلى",initial:"ل",hue:350}];
  const person = (it, i) => {
    if (typeof it === "string") return {id:it, username:it, name:it, initial:it[0] || "?", hue:335};
    it = it || {};
    const u = users().find(x => x.id === (it.user || it.userId || it.id)) || {};
    const nm = it.name || u.name || it.username || u.username || "مستخدم NXL";
    return { id:String(it.id || it.user || it.userId || ("p" + i)),
      username:it.username || u.username || nm, name:nm,
      initial:it.initial || u.initial || nm[0] || "?", hue:it.hue ?? u.hue ?? 335 };
  };
  const head = (emoji, title, sub) => `
    <div class="section" style="padding-bottom:4px">
      <div style="display:flex;align-items:center;gap:9px;margin-bottom:12px">
        <button class="chip" data-action="x-nav" data-route="nxlplus">${icon("back")} NXL بلس</button>
        <span class="demo-tag">بيانات تجريبية</span><div class="spacer" style="flex:1"></div>
      </div>
      <h2 style="font-size:1.35rem;margin-bottom:5px">${emoji} ${esc(title)}</h2>
      <p class="muted small" style="line-height:1.8">${esc(sub)}</p>
    </div>`;
  const card = (title, inner) =>
    `<div class="card" style="margin-bottom:14px">${title ? `<div class="bold" style="margin-bottom:10px">${title}</div>` : ""}${inner}</div>`;
  const bar = pct => `<div style="height:9px;border-radius:99px;background:var(--chip);overflow:hidden">
      <div style="height:100%;width:${Math.max(0, Math.min(100, pct))}%;border-radius:99px;background:var(--grad)"></div></div>`;
  const consent = txt => `<p class="muted small" style="line-height:1.8;margin-top:10px">🔒 ${esc(txt)}</p>`;

  /* ---------- 1) مركز NXL بلس ---------- */
  NXL.screens.nxlplus = () => {
    const st = NXL.state.get(), m = M(st);
    const streak = (st.couple && st.couple.streak) || 0;
    /* Couple-chat-linked extras first + prominent (Mohamed's priority). */
    const hero = [
      ["couplechannel","💬","محادثة الشريكين","قناتكم الخاصة: رسائل وذكريات بينكم بس",335],
      ["streakrewards","🔥","مكافآت السلسلة", streak ? "سلسلتكم " + num(streak) + " يوم — كمّلوا واكسبوا" : "كل يوم مع بعض بيقرّبكم من مكافأة",20],
      ["sharing","🌡️","مزاجنا المشترك","شارك مزاجك وموقعك بموافقتك بس",280]];
    const couple = [
      ["saraha","🤫","صراحة","رسائل مجهولة وردودك عليها"],
      ["vault","🗄️","خزنة الذكريات","ذكريات ترجعلكم في ذكراها"],
      ["calendar","📅","تقويمنا","مواعيد وخروجات مخططة مع بعض"],
      ["wallet","👛","محفظتنا","أهداف ادخار مشتركة"],
      ["safedate","🛡️","خروجة آمنة","تسجيل وصول للي تختاره"],
      ["health","💗","صحة علاقتنا","اختبار قصير ونتيجة لطيفة"],
      ["aiassistant","🤖","مساعد الحب","أفكار رسائل وخروجات (تجريبي)"],
      ["discovery","💘","اكتشاف التوافق","ناس شبهك في الاهتمامات"]];
    const social = [
      ["closefriends","🟢","المقربون"],["notes","💬","الملاحظات"],["live","🔴","لايف"],
      ["collab","🤝","منشور تعاوني"],["remix","🎬","ريمكس"],["storystickers","✨","ملصقات القصة"],
      ["highlightsedit","⭐","المميزة"],["insights","📊","إحصائيات"],["verification","✔️","التوثيق"],
      ["broadcastchannel","📣","قنوات البث"]];
    return `
    <div class="couple-hero"><div style="font-size:2.2rem">✨</div>
      <h2>NXL بلس</h2><p style="opacity:.92">كل اللي يقرّبكم من بعض، في مكان واحد</p>
      <span class="demo-tag" style="color:#fff;border-color:rgba(255,255,255,.6)">معاينة — بيانات تجريبية</span></div>
    <div class="section" style="padding-top:0">
      <div class="section-title">💬 متصل بمحادثة الشريكين</div>
      ${hero.map(([r, e, t, s, hue]) => `
        <button class="couple-banner" data-action="x-nav" data-route="${r}"
          style="margin:0 0 12px;width:100%;background:linear-gradient(135deg,hsl(${hue} 85% 52%),hsl(${(hue + 55) % 360} 88% 45%))">
          <span style="font-size:1.9rem">${e}</span>
          <span style="flex:1"><b>${t}</b><br><small>${esc(s)}</small></span>${icon("back")}</button>`).join("")}
      <div class="section-title" style="margin-top:8px">❤️ مساحتنا الخاصة</div>
      <div class="create-options" style="padding:0;grid-template-columns:repeat(2,1fr);margin-bottom:16px">
        ${couple.map(([r, e, t, s]) => `<button class="create-opt" data-action="x-nav" data-route="${r}"
          style="aspect-ratio:auto;padding:16px 10px">
          <span style="font-size:1.7rem">${e}</span>${t}
          <small class="muted" style="font-weight:400;line-height:1.6">${esc(s)}</small></button>`).join("")}
      </div>
      <div class="section-title">🌟 اجتماعي بلس</div>
      <div class="create-options" style="padding:0;grid-template-columns:repeat(3,1fr)">
        ${social.map(([r, e, t]) => `<button class="create-opt" data-action="x-nav" data-route="${r}">
          <span style="font-size:1.5rem">${e}</span>${t}</button>`).join("")}
      </div>
      ${consent("كل اللي هنا معاينة تجريبية على جهازك. أي مشاركة مع الشريك بتحصل بموافقة الطرفين بس، وتقدر توقفها في أي وقت.")}
    </div>`;
  };

  /* ---------- 2) محادثة / قناة الشريكين الخاصة ---------- */
  NXL.screens.couplechannel = () => {
    const st = NXL.state.get(), m = M(st);
    const partner = person(users()[0], 0);
    const seed = [
      {id:"cc1", me:false, text:"فاكر أول قهوة لينا؟ ☕", time:"أمس"},
      {id:"cc2", me:true, text:"طبعًا، دي بداية كل حاجة ❤️", time:"أمس"}];
    const mine = A(m.ccPosts).map((p, i) =>
      ({id:(p && p.id) || "ccm" + i, me:!(p && p.me === false),
        text:(p && p.text) || String(p || ""), time:(p && p.time) || "الآن"})).filter(p => p.text);
    const posts = [...seed, ...mine];
    return head("💬", "محادثة الشريكين",
      "قناتكم الخاصة المتصلة بمحادثتكم: لحظات ورسائل بينكم إنتوا الاتنين بس، محدش تالت بيشوفها.") + `
    <div class="section" style="padding-top:8px">
      ${card("", `<div style="display:flex;align-items:center;gap:12px">
          <span class="avatar-ring">${avatar(partner, 52)}</span>
          <div style="flex:1"><div class="bold">إنت و${esc(partner.name)} ❤️</div>
          <div class="muted small">قناة خاصة · عضوان بس · تجريبي</div></div>
          <button class="chip" data-action="x-nav" data-route="sharing">🌡️ مزاجنا</button></div>`)}
      <div class="bubbles" style="padding:4px 0 14px">
        ${posts.map(p => `<div class="bubble ${p.me ? "me" : "them"}">${esc(p.text)}
          <div class="small" style="opacity:.75;margin-top:4px">${esc(p.time)}</div></div>`).join("")}
      </div>
      <form id="x-cc-form" style="display:flex;gap:9px">
        <input class="input" id="x-cc-input" maxlength="300" required style="flex:1"
          placeholder="اكتب لحظة أو رسالة لقناتكم…">
        <button class="btn btn-primary" type="submit" data-action="x-cc-post">نشر</button>
      </form>
      <div style="display:flex;gap:9px;margin-top:12px">
        <button class="btn" style="flex:1" data-action="x-cc-like">❤️ تفاعل</button>
        <button class="btn" style="flex:1" data-action="x-nav" data-route="vault">🗄️ احفظ في الخزنة</button>
        <button class="btn" style="flex:1" data-action="x-nav" data-route="streakrewards">🔥 السلسلة</button>
      </div>
      ${consent("القناة دي بين الشريكين بس وبموافقة الطرفين. في المعاينة الرسائل بتتحفظ على جهازك، والمزامنة الحقيقية مع الباك إند.")}
    </div>`;
  };

  /* ---------- 3) التقويم المشترك ---------- */
  NXL.screens.calendar = () => {
    const st = NXL.state.get(), m = M(st);
    const norm = (e, i, mine) => (typeof e === "string")
      ? {title:e, date:"", time:"", place:"", i, mine}
      : {title:(e && (e.title || e.name)) || "موعد", date:(e && e.date) || "",
         time:(e && e.time) || "", place:(e && (e.place || e.location)) || "", i, mine};
    const demo = A(D().calendar).length ? A(D().calendar).map((e, i) => norm(e, i, false))
      : [norm({title:"قهوة على الكورنيش ☕", date:"الجمعة الجاية", time:"٧ بالليل", place:"الكورنيش"}, 0, false),
         norm({title:"ذكرى أول مقابلة ❤️", date:"الشهر الجاي", time:"", place:"نفس المكان"}, 1, false)];
    const mine = m.calendar.map((e, i) => norm(e, i, true));
    const all = [...mine, ...demo];
    return head("📅", "تقويمنا المشترك",
      "خططوا خروجاتكم ومواعيدكم مع بعض، وافتكروا المناسبات قبل ما تيجي.") + `
    <div class="section" style="padding-top:8px">
      ${card("➕ موعد جديد", `
        <form id="x-cal-form">
          <input class="input" id="x-cal-title" maxlength="80" required placeholder="عنوان الموعد… مثال: عشا مع بعض 🍝">
          <div style="display:flex;gap:9px;margin-top:9px">
            <input class="input" id="x-cal-date" type="date" required style="flex:1" aria-label="تاريخ الموعد">
            <input class="input" id="x-cal-time" type="time" style="flex:1" aria-label="وقت الموعد">
          </div>
          <input class="input" id="x-cal-place" maxlength="80" style="margin-top:9px" placeholder="المكان (اختياري)">
          <button class="btn btn-primary btn-block" type="submit" style="margin-top:12px" data-action="x-cal-add">
            إضافة للتقويم المشترك</button>
        </form>`)}
      ${card("🗓️ مواعيدكم", all.length ? all.map(e => `
        <div class="memory"><span>📅</span><div style="flex:1">
          <div class="bold">${esc(e.title)}</div>
          <div class="muted small">${esc([e.date, e.time, e.place].filter(Boolean).join(" · ") || "من غير تفاصيل")}
            ${e.mine ? "" : " · تجريبي"}</div></div>
          <button class="chip" data-action="x-cal-remind" data-i="${e.i}" data-mine="${e.mine ? 1 : 0}">تذكير</button>
          ${e.mine ? `<button class="chip" data-action="x-cal-delete" data-i="${e.i}">حذف</button>` : ""}
        </div>`).join("") : `<p class="muted small">لسه مفيش مواعيد — أول خروجة مستنياكم</p>`)}
      ${consent("التقويم بيتشارك مع شريكك بس وبموافقته، والتذكيرات بتوصلك إنت وهو بس.")}
    </div>`;
  };

  /* ---------- 4) محفظة الشريكين ---------- */
  NXL.screens.wallet = () => {
    const st = NXL.state.get(), m = M(st);
    const dataGoals = A(D().wallet && D().wallet.goals).length ? A(D().wallet.goals)
      : (Array.isArray(D().wallet) ? D().wallet : []);
    const norm = (g, i, mine) => (typeof g === "string")
      ? {title:g, target:0, saved:0, i, mine}
      : {title:(g && (g.title || g.name)) || "هدف ادخار", target:Number(g && (g.target || g.goal)) || 0,
         saved:Number(g && (g.saved || g.current)) || 0, i, mine};
    const goals = [...m.wallet.goals.map((g, i) => norm(g, i, true)),
      ...(m.wallet.goals.length ? [] : dataGoals.length ? dataGoals.map((g, i) => norm(g, i, false))
        : [norm({title:"رحلة مع بعض ✈️", target:10000, saved:3500}, 0, false),
           norm({title:"هدية ذكرى جوازنا 🎁", target:2000, saved:1400}, 1, false)])];
    const balance = Number(m.wallet.balance) || goals.reduce((s, g) => s + g.saved, 0);
    return head("👛", "محفظتنا المشتركة",
      "أهداف ادخار بتحققوها مع بعض خطوة خطوة. أرقام تجريبية — مفيش فلوس حقيقية أو دفع هنا.") + `
    <div class="section" style="padding-top:8px">
      <div class="couple-hero" style="margin:0 0 14px">
        <div class="small" style="opacity:.9">ادخرتوا مع بعض (تجريبي)</div>
        <div style="font-size:2rem;font-weight:900">${money(balance)}</div>
        <span class="demo-tag" style="color:#fff;border-color:rgba(255,255,255,.6)">مش محفظة دفع حقيقية</span>
      </div>
      ${goals.map(g => { const pct = g.target ? Math.round(g.saved / g.target * 100) : 0; return card("", `
        <div style="display:flex;justify-content:space-between;gap:10px;margin-bottom:8px">
          <b>${esc(g.title)}</b><span class="muted small">${num(pct)}٪</span></div>
        ${bar(pct)}
        <div style="display:flex;align-items:center;gap:9px;margin-top:11px">
          <span class="muted small" style="flex:1">${money(g.saved)} من ${money(g.target)}${g.mine ? "" : " · تجريبي"}</span>
          <button class="chip" data-action="x-wallet-deposit" data-i="${g.i}" data-mine="${g.mine ? 1 : 0}">+٥٠ ج.م</button>
          ${g.mine ? `<button class="chip" data-action="x-wallet-delete" data-i="${g.i}">حذف</button>` : ""}
        </div>`); }).join("")}
      ${card("🎯 هدف ادخار جديد", `
        <form id="x-wallet-form">
          <input class="input" id="x-wallet-title" maxlength="60" required placeholder="اسم الهدف… مثال: ويك إند على البحر">
          <div style="display:flex;gap:9px;margin-top:9px">
            <input class="input" id="x-wallet-target" type="number" min="1" required style="flex:1" placeholder="المبلغ المستهدف">
            <input class="input" id="x-wallet-saved" type="number" min="0" style="flex:1" placeholder="ادخرتوا كام لحد دلوقتي">
          </div>
          <button class="btn btn-primary btn-block" type="submit" style="margin-top:12px" data-action="x-wallet-add">
            إضافة الهدف</button>
        </form>
        ${consent("الأهداف والأرقام دي بينك وبين شريكك بس، ومش مربوطة بأي حساب بنكي أو وسيلة دفع.")}`)}
    </div>`;
  };

  /* ---------- 5) خزنة الذكريات ---------- */
  NXL.screens.vault = () => {
    const st = NXL.state.get(), m = M(st);
    const norm = (v, i) => (typeof v === "string")
      ? {title:v, text:"", date:"", i}
      : {title:(v && (v.title || v.name)) || "ذكرى", text:(v && v.text) || "",
         date:(v && v.date) || "", i};
    const items = m.vault.map(norm);
    const coupleMem = A(st.couple && st.couple.memories);
    const resurface = items[0] || (coupleMem[0]
      ? {title:"من ذكريات مساحتنا", text:coupleMem[0].text || "", date:coupleMem[0].date || ""}
      : {title:"أول قهوة مع بعض ☕", text:"اللحظة اللي بدأ منها كل حاجة", date:"من سنة (تجريبي)"});
    const start = st.couple && st.couple.startDate ? new Date(st.couple.startDate) : null;
    let anniv = "حدد بداية قصتكم في مساحتنا عشان نحسب ذكراكم الجاية";
    if (start && !isNaN(start)) { const next = new Date(start);
      next.setFullYear(new Date().getFullYear());
      if (next < Date.now()) next.setFullYear(next.getFullYear() + 1);
      anniv = "باقي " + num(Math.ceil((next - Date.now()) / 864e5)) + " يوم على ذكراكم السنوية 🎉"; }
    return head("🗄️", "خزنة الذكريات",
      "احفظوا لحظاتكم الحلوة هنا، وهنرجّعهالكم في ذكراها كل سنة.") + `
    <div class="section" style="padding-top:8px">
      <div style="border-radius:var(--radius-lg);overflow:hidden;margin-bottom:14px">
        ${media("🕰️ في مثل هذا اليوم: " + resurface.title, 350, "post-media")}</div>
      ${card("", `<p style="line-height:1.8">${esc(resurface.text || resurface.title)}</p>
        <p class="muted small" style="margin-top:6px">${esc(resurface.date)} · ${esc(anniv)}</p>
        <button class="btn btn-primary btn-block" style="margin-top:12px" data-action="x-vault-share">
          💌 ابعتها لشريكك في المحادثة</button>`)}
      ${card("➕ احفظ ذكرى جديدة", `
        <form id="x-vault-form">
          <input class="input" id="x-vault-title" maxlength="60" required placeholder="عنوان الذكرى… مثال: أول سفرية">
          <textarea class="input" id="x-vault-text" maxlength="300" style="margin-top:9px"
            placeholder="احكي اللحظة دي كانت عاملة إزاي…"></textarea>
          <input class="input" id="x-vault-date" type="date" style="margin-top:9px" aria-label="تاريخ الذكرى">
          <button class="btn btn-primary btn-block" type="submit" style="margin-top:12px" data-action="x-vault-add">
            حفظ في الخزنة</button>
        </form>`)}
      ${card("🌸 ذكرياتكم المحفوظة", items.length ? items.map(v => `
        <div class="memory"><span>❤️</span><div style="flex:1">
          <div class="bold">${esc(v.title)}</div>
          ${v.text ? `<div>${esc(v.text)}</div>` : ""}
          <div class="muted small">${esc(v.date || "من غير تاريخ")}</div></div>
          <button class="chip" data-action="x-vault-open" data-i="${v.i}">فتح</button>
          <button class="chip" data-action="x-vault-delete" data-i="${v.i}">حذف</button>
        </div>`).join("") : `<p class="muted small">لسه الخزنة فاضية — أول ذكرى مستنياكم</p>`)}
      ${consent("الخزنة خاصة بيك وبشريكك بس، ومحدش تاني يقدر يفتحها أو يشوف اللي فيها.")}
    </div>`;
  };

  /* ---------- 6) صراحة ---------- */
  NXL.screens.saraha = () => {
    const st = NXL.state.get(), m = M(st);
    const seed = A(D().saraha).length ? A(D().saraha) : [
      {id:"s1", text:"ضحكتك بتغيّر يومي كله 😊", time:"قبل ساعة"},
      {id:"s2", text:"نفسي أعرف إيه أكتر حاجة بتفرحك؟", time:"قبل ٣ ساعات"},
      {id:"s3", text:"إنت وشريكك مثال حلو أوي ❤️", time:"أمس"}];
    const items = seed.map((s, i) => (typeof s === "string")
      ? {id:"s" + i, text:s, time:""}
      : {id:String(s.id || "s" + i), text:s.text || s.message || "", time:s.time || ""}).filter(s => s.text);
    return head("🤫", "صراحة",
      "رسائل مجهولة بتوصلك من غير ما تعرف مين بعتها. رد عليها لو حابب، أو تجاهلها — إنت حر.") + `
    <div class="section" style="padding-top:8px">
      ${card("", `<div style="display:flex;align-items:center;gap:10px">
          <span style="font-size:1.6rem">🔗</span>
          <div style="flex:1"><b>رابط صراحتك</b>
          <div class="muted small">شاركه وخلي الناس تبعتلك بصراحة (تجريبي)</div></div>
          <button class="btn btn-primary" data-action="x-saraha-share">مشاركة الرابط</button></div>`)}
      ${items.map(s => { const reply = m.sarahaReplies[s.id]; return card("", `
        <div style="display:flex;gap:11px">${avatar({initial:"؟", hue:265}, 46)}
          <div style="flex:1"><div class="bold">مجهول</div>
          <p style="line-height:1.8;margin-top:3px">${esc(s.text)}</p>
          <div class="muted small">${esc(s.time)} · هوية الباعث مخفية</div></div></div>
        ${reply ? `<div class="bubble me" style="max-width:100%;margin-top:12px">ردك: ${esc(reply)}</div>` : `
        <div style="display:flex;gap:9px;margin-top:12px">
          <input class="input" id="x-saraha-input-${esc(s.id)}" maxlength="200" style="flex:1"
            placeholder="اكتب ردك (اختياري)…">
          <button class="btn btn-primary" data-action="x-saraha-reply" data-id="${esc(s.id)}">رد</button>
        </div>`}
        <div style="display:flex;gap:9px;margin-top:10px">
          <button class="chip" data-action="x-saraha-report" data-id="${esc(s.id)}">🚩 إبلاغ</button>
          <button class="chip" data-action="x-saraha-delete" data-id="${esc(s.id)}">حذف الرسالة</button>
        </div>`); }).join("")}
      ${consent("الرسائل المسيئة تقدر تبلّغ عنها وتحذفها فورًا، وردك بيظهر من غير ما يكشف أي بيانات عنك.")}
    </div>`;
  };

  /* ---------- 7) اكتشاف التوافق ---------- */
  NXL.screens.discovery = () => {
    const st = NXL.state.get(), m = M(st);
    const seed = A(D().discovery).length ? A(D().discovery)
      : users().map((u, i) => ({...u, bio:["بحب القهوة والسفر ☕✈️","أغاني وضحك وذكريات 🎧","هدوء وطبيعة وغروب 🌇"][i % 3],
          tags:["قهوة","سفر","أغاني"].slice(0, 2 + (i % 2)), compat:92 - i * 7}));
    const cards = seed.map((d, i) => { const u = person(d, i); return {
      ...u, bio:(d && d.bio) || "", tags:A(d && d.tags).map(String),
      compat:Number(d && (d.compat ?? d.score)) || 80 }; })
      .filter(c => !m.discoveryLiked[c.id]);
    const liked = Object.keys(m.discoveryLiked).filter(k => m.discoveryLiked[k] === "like" || m.discoveryLiked[k] === true).length;
    return head("💘", "اكتشاف التوافق",
      "ناس شبهك في الاهتمامات ولغة الحب. الإعجاب متبادل بس — محدش هيعرف إنك عجبته غير لو عجبته إنت كمان.") + `
    <div class="section" style="padding-top:8px">
      <p class="muted small" style="margin-bottom:12px">عجبتك ${num(liked)} بطاقة لحد دلوقتي · كل البطاقات تجريبية</p>
      ${cards.length ? cards.map(c => card("", `
        <div style="display:flex;align-items:center;gap:13px">
          <span class="avatar-ring">${avatar(c, 66)}</span>
          <div style="flex:1"><div class="bold" style="font-size:1.05rem">${esc(c.name)}</div>
            <div class="muted small">@${esc(c.username)}</div>
            ${c.bio ? `<div style="line-height:1.7;margin-top:3px">${esc(c.bio)}</div>` : ""}</div>
          <div style="text-align:center"><b class="grad-text" style="font-size:1.4rem">${num(c.compat)}٪</b>
            <div class="muted small">توافق</div></div></div>
        ${c.tags.length ? `<div class="chips-row" style="padding:12px 0 0;flex-wrap:wrap">
          ${c.tags.map(t => `<span class="chip">${esc(t)}</span>`).join("")}</div>` : ""}
        <div style="margin-top:12px">${bar(c.compat)}</div>
        <div style="display:flex;gap:9px;margin-top:14px">
          <button class="btn" style="flex:1" data-action="x-disc-pass" data-id="${esc(c.id)}">تخطي</button>
          <button class="btn" style="flex:1" data-action="x-disc-profile" data-id="${esc(c.id)}">البروفايل</button>
          <button class="btn btn-primary" style="flex:1" data-action="x-disc-like" data-id="${esc(c.id)}">❤️ إعجاب</button>
        </div>`)).join("")
        : card("", `<div class="empty" style="padding:26px 10px">خلصت بطاقات النهارده 🌸<br>
            ارجع بكرة لبطاقات جديدة، أو شوف مين عجبته.</div>
          <button class="btn btn-primary btn-block" data-action="x-disc-reset">إعادة عرض البطاقات</button>`)}
      ${consent("ظهورك في الاكتشاف اختياري وتقدر تقفله من الإعدادات. قابل أي حد جديد في مكان عام وبلّغ حد تثق فيه.")}
    </div>`;
  };

  /* ---------- 8) خروجة آمنة ---------- */
  NXL.screens.safedate = () => {
    const st = NXL.state.get(), m = M(st);
    const sc = (m.safeCheckin && typeof m.safeCheckin === "object") ? m.safeCheckin : null;
    const active = !!m.safeCheckin;
    return head("🛡️", "خروجة آمنة",
      "قبل ما تخرج مع حد جديد، سجّل مكانك وميعاد رجوعك واختار شخص تثق فيه يوصله تنبيه لو اتأخرت.") + `
    <div class="section" style="padding-top:8px">
      ${active ? card("", `<div class="bold" style="margin-bottom:8px">✅ تسجيل الوصول شغال (تجريبي)</div>
          <p style="line-height:1.9">${sc ? esc([sc.place, sc.time, sc.contact].filter(Boolean).join(" · ") || "خروجة مسجلة") : "خروجة مسجلة"}</p>
          <div style="display:flex;gap:9px;margin-top:12px">
            <button class="btn btn-primary" style="flex:1" data-action="x-safe-arrived">وصلت بخير ❤️</button>
            <button class="btn" style="flex:1" data-action="x-safe-stop">إيقاف التسجيل</button>
          </div>`)
        : card("📍 سجّل خروجة", `
          <form id="x-safe-form">
            <input class="input" id="x-safe-place" maxlength="80" required placeholder="هتقابلوا فين؟ (مكان عام)">
            <div style="display:flex;gap:9px;margin-top:9px">
              <input class="input" id="x-safe-time" type="time" required style="flex:1" aria-label="ميعاد الرجوع المتوقع">
              <input class="input" id="x-safe-contact" maxlength="60" required style="flex:1"
                placeholder="شخص تثق فيه للتنبيه">
            </div>
            <button class="btn btn-primary btn-block" type="submit" style="margin-top:12px" data-action="x-safe-checkin">
              بدء تسجيل الوصول الآمن</button>
          </form>`)}
      ${card("🧭 نصايح أمان", `
        ${["قابل في مكان عام ومزدحم أول مرة", "بلّغ صاحب أو قريب بمكانك وميعادك",
           "خلي موبايلك مشحون وشارك موقعك باختيارك بس", "لو حسيت بعدم ارتياح، امشِ فورًا — سلامتك أولًا"]
          .map(t => `<div class="memory"><span>🛡️</span><div>${esc(t)}</div></div>`).join("")}
        <button class="btn btn-block" style="margin-top:12px" data-action="x-safe-sos">
          🚨 زر الطوارئ (تجريبي — مش بيتصل بحد)</button>
        ${consent("معلومات الخروجة بتتشارك مع الشخص اللي اخترته بس وبموافقتك، وتقدر توقفها أو تحذفها في أي وقت. في خطر حقيقي اتصل برقم الطوارئ في بلدك فورًا — الزر ده معاينة بس.")}`)}
    </div>`;
  };

  /* ---------- 9) صحة العلاقة ---------- */
  NXL.screens.health = () => {
    const st = NXL.state.get(), m = M(st);
    const qs = [
      "بتتكلموا بصراحة لما حاجة تضايقكم؟",
      "بتقضوا وقت حلو مع بعض كل أسبوع؟",
      "بتحس إن شريكك بيسمعك ويفهمك؟",
      "بتحلوا الخلافات بهدوء واحترام؟",
      "لسه بتفاجئوا بعض بحاجات صغيرة؟"];
    const opts = [["دايمًا", 3], ["غالبًا", 2], ["أحيانًا", 1], ["نادرًا", 0]];
    const answered = qs.filter((_, i) => m.health["q" + i] != null).length;
    const score = answered === qs.length
      ? Math.round(qs.reduce((s, _, i) => s + (Number(m.health["q" + i]) || 0), 0) / (qs.length * 3) * 100) : null;
    const verdict = score == null ? "" : score >= 80 ? "علاقة قوية ومزدهرة 🌸 كمّلوا كده"
      : score >= 55 ? "علاقة حلوة وفيها مساحة تكبر أكتر 🌱"
      : "في حاجات محتاجة اهتمام وحوار هادي 💬 ابدأوا بخطوة صغيرة";
    return head("💗", "صحة علاقتنا",
      "اختبار قصير ولطيف عن تواصلكم ووقتكم مع بعض. دي مش تشخيص طبي أو نفسي — مجرد مراية خفيفة لعلاقتكم.") + `
    <div class="section" style="padding-top:8px">
      ${score != null ? card("", `<div style="text-align:center">
          <div class="grad-text" style="font-size:2.6rem;font-weight:900">${num(score)}٪</div>
          <p style="line-height:1.8">${esc(verdict)}</p>
          <div style="margin:12px 0">${bar(score)}</div>
          <button class="btn btn-block" data-action="x-health-reset">إعادة الاختبار</button></div>`)
        : `<p class="muted small" style="margin-bottom:12px">جاوبت على ${num(answered)} من ${num(qs.length)} أسئلة</p>`}
      ${qs.map((q, i) => card("", `
        <div class="bold" style="margin-bottom:11px">${num(i + 1)}. ${esc(q)}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${opts.map(([t, v]) => `<button class="chip ${Number(m.health["q" + i]) === v && m.health["q" + i] != null ? "active" : ""}"
            data-action="x-health-answer" data-q="${i}" data-v="${v}">${t}</button>`).join("")}
        </div>`)).join("")}
      ${consent("إجاباتك خاصة ومش بتتشارك مع شريكك أو أي حد من غير إذنك. لو العلاقة فيها أذى أو خوف، اطلب دعم من شخص تثق فيه أو مختص.")}
    </div>`;
  };

  /* ---------- 10) مساعد الحب ---------- */
  NXL.screens.aiassistant = () => {
    const st = NXL.state.get(), m = M(st);
    const chat = m.aiChat.map(c => (typeof c === "string")
      ? {me:false, text:c}
      : {me:!!(c && (c.me || c.role === "user")), text:(c && c.text) || ""}).filter(c => c.text);
    const prompts = ["اكتبلي رسالة حب قصيرة 💌", "فكرة خروجة رومانسية 🌇", "إزاي أعتذر بطريقة حلوة؟ 🙏"];
    return head("🤖", "مساعد الحب",
      "مساعد تجريبي بردود جاهزة محليًا على جهازك — مش ذكاء اصطناعي حقيقي، ومفيش كلامك بيتبعت لأي مكان.") + `
    <div class="section" style="padding-top:8px">
      <div class="chips-row" style="padding-inline:0;flex-wrap:wrap">
        ${prompts.map(p => `<button class="chip" data-action="x-ai-prompt" data-text="${esc(p)}">${esc(p)}</button>`).join("")}
      </div>
      <div class="bubbles" style="padding:4px 0 14px">
        <div class="bubble them">أهلًا بيك ❤️ أنا مساعد الحب التجريبي. اسألني عن رسالة حب، فكرة خروجة، أو هدية لشريكك.</div>
        ${chat.map(c => `<div class="bubble ${c.me ? "me" : "them"}">${esc(c.text)}</div>`).join("")}
      </div>
      <form id="x-ai-form" style="display:flex;gap:9px">
        <input class="input" id="x-ai-input" maxlength="300" required style="flex:1"
          placeholder="اسأل مساعد الحب… (ردود جاهزة تجريبية)">
        <button class="btn btn-primary" type="submit" data-action="x-ai-send">إرسال</button>
      </form>
      ${chat.length ? `<button class="btn btn-block" style="margin-top:12px" data-action="x-ai-clear">مسح المحادثة</button>` : ""}
      ${consent("الردود جاهزة ومحلية للتجربة بس، ومش نصيحة مهنية. كلامك مش بيتحفظ بره جهازك في المعاينة دي.")}
    </div>`;
  };

  /* ---------- 11) مشاركة المزاج والموقع ---------- */
  NXL.screens.sharing = () => {
    const st = NXL.state.get(), m = M(st);
    const partner = person(users()[0], 0);
    const mood = m.mood || (st.surprises && st.surprises.mood) || "";
    const moods = [["😊","مبسوط"],["😍","في حب"],["😌","هادي"],["😴","تعبان"],["🥺","محتاج حضن"]];
    const toggle = (key, emoji, title, desc) => `
      <div class="list-row" style="padding-inline:4px"><span style="font-size:1.4rem">${emoji}</span>
        <div class="grow"><div class="bold">${title}</div><div class="muted small">${desc}</div></div>
        <button class="switch ${m[key] ? "on" : ""}" data-action="x-share-toggle" data-key="${key}"
          aria-label="${title}" aria-pressed="${!!m[key]}"></button></div>`;
    return head("🌡️", "مزاجنا وموقعنا",
      "شارك مزاجك وموقعك مع شريكك بس، وبموافقتك الصريحة. تقدر توقف أي مشاركة في أي لحظة.") + `
    <div class="section" style="padding-top:8px">
      ${card("", `<div style="display:flex;align-items:center;gap:12px">
          <span class="avatar-ring">${avatar(partner, 52)}</span>
          <div style="flex:1"><div class="bold">${esc(partner.name)} ${m.moodShare ? "· مزاجه: 😊 مبسوط (تجريبي)" : ""}</div>
          <div class="muted small">${m.locShare ? "📍 قريب من الكورنيش (موقع تجريبي)" : "الموقع مش بيتشارك دلوقتي"}</div></div>
          <button class="chip" data-action="x-nav" data-route="couplechannel">💬 المحادثة</button></div>`)}
      ${card("😊 مزاجك دلوقتي", `
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${moods.map(([e, t]) => `<button class="chip ${mood === t ? "active" : ""}"
            data-action="x-mood-pick" data-mood="${esc(t)}">${e} ${t}</button>`).join("")}
        </div>
        ${mood ? `<p class="muted small" style="margin-top:10px">مزاجك: ${esc(mood)}${m.moodShare ? " · بيتشارك مع شريكك" : " · مش بيتشارك مع حد"}</p>` : ""}`)}
      ${card("🔐 موافقتك على المشاركة",
        toggle("moodShare", "🌡️", "مشاركة المزاج", "شريكك يشوف مزاجك اللي اخترته بس") +
        toggle("locShare", "📍", "مشاركة الموقع", "شريكك يشوف موقعك التقريبي (تجريبي)") +
        consent("المشاركة بموافقة الطرفين بس، وبتتوقف فورًا لما تقفل المفتاح. الموقع الدقيق مش بيتشارك أبدًا من غير إذن صريح منك."))}
      <div style="border-radius:var(--radius-lg);overflow:hidden">
        ${media(m.locShare ? "📍 موقعكم التقريبي (تجريبي)" : "فعّل مشاركة الموقع عشان تشوف الخريطة", 200, "post-media")}</div>
    </div>`;
  };

  /* ---------- 12) مكافآت سلسلة الحب ---------- */
  NXL.screens.streakrewards = () => {
    const st = NXL.state.get(), m = M(st);
    const streak = (st.couple && st.couple.streak) || 0;
    const levels = [
      [1, "🌱", "أول خطوة", "شارة أول يوم مع بعض"],
      [3, "💬", "٣ أيام تواصل", "ملصقات حب خاصة في المحادثة"],
      [7, "🔥", "أسبوع حب", "إطار بروفايل ناري للشريكين"],
      [14, "🌸", "أسبوعين قرب", "فكرة خروجة مفاجأة من NXL"],
      [30, "👑", "شهر كامل", "شارة ملك وملكة NXL"]];
    const next = levels.find(([d]) => streak < d);
    return head("🔥", "مكافآت سلسلة الحب",
      "كل يوم تتكلموا وتقربوا فيه بيكبّر سلسلتكم ويفتح مكافآت جديدة ليكم إنتوا الاتنين.") + `
    <div class="section" style="padding-top:8px">
      <div class="couple-hero" style="margin:0 0 14px">
        <div style="font-size:2.4rem">🔥</div>
        <div style="font-size:1.8rem;font-weight:900">${num(streak)} يوم</div>
        <p style="opacity:.92">${next
          ? "باقي " + num(next[0] - streak) + " يوم على مكافأة: " + esc(next[2])
          : "فتحتوا كل المكافآت، برافو عليكم 🎉"}</p>
        <button class="btn" style="margin-top:12px;background:rgba(255,255,255,.22);color:#fff"
          data-action="x-nav" data-route="couplechannel">💬 كمّلوا السلسلة في المحادثة</button>
      </div>
      ${levels.map(([days, e, t, desc]) => {
        const unlocked = streak >= days, claimed = !!m.streakRewards[days];
        return card("", `<div style="display:flex;align-items:center;gap:13px">
          <span style="font-size:1.9rem;${unlocked ? "" : "filter:grayscale(1);opacity:.55"}">${e}</span>
          <div style="flex:1"><div class="bold">${esc(t)}</div>
            <div class="muted small">${esc(desc)}</div>
            <div style="margin-top:8px">${bar(Math.min(100, streak / days * 100))}</div>
            <div class="muted small" style="margin-top:6px">${num(Math.min(streak, days))} من ${num(days)} يوم</div></div>
          <button class="btn ${unlocked && !claimed ? "btn-primary" : ""}" data-action="x-reward-claim"
            data-level="${days}" data-unlocked="${unlocked}" data-claimed="${claimed}">
            ${claimed ? "اتستلمت ✓" : unlocked ? "استلم المكافأة" : "🔒 مقفولة"}</button>
        </div>`); }).join("")}
      ${consent("المكافآت رمزية وتجريبية في المعاينة دي، وبتتفتح بسلسلتكم الحقيقية مع بعض — من غير أي دفع.")}
    </div>`;
  };
})();
