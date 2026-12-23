/* Social-plus screens: close friends, notes, live, collab, remix, story
   stickers, highlights editor, insights, verification, broadcast channels.
   Demo preview only — all data is labelled demo; the integrator wires every
   data-action="x-..." button and x- form. Defensive against missing
   NXL.megaData (js/data-mega.js) and missing st.mega fields. */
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
  const users = () => A(NXL.users).length ? NXL.users
    : [{id:"u1",username:"sara.love",name:"سارة",initial:"س",hue:330},
       {id:"u2",username:"omar.heart",name:"عمر",initial:"ع",hue:20},
       {id:"u3",username:"nour.x",name:"نور",initial:"ن",hue:265}];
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

  /* ---------- 1) الأصدقاء المقربون ---------- */
  NXL.screens.closefriends = () => {
    const st = NXL.state.get(), m = M(st);
    const seed = A(D().closeFriends).length ? A(D().closeFriends) : users();
    const list = seed.map(person);
    const count = list.filter(u => m.closeFriends[u.id]).length;
    return head("🟢", "الأصدقاء المقربون",
      "اختار مين يشوف قصصك ومنشوراتك الخاصة. القائمة دي ليك إنت بس، ومحدش بيعرف إنه فيها أو اتشال منها.") + `
    <div class="section" style="padding-top:8px">
      <div class="stat-row" style="margin:0 0 14px">
        <div class="stat-card"><b>${num(count)}</b><span class="muted small">في قائمتك</span></div>
        <div class="stat-card"><b>${num(list.length)}</b><span class="muted small">أشخاص مقترحين</span></div>
        <div class="stat-card"><b>خاص</b><span class="muted small">محدش بيشوفها</span></div>
      </div>
      ${card("", list.map(u => { const on = !!m.closeFriends[u.id]; return `
        <div class="list-row" style="padding-inline:4px">${avatar(u, 48)}
          <div class="grow"><div class="bold">${esc(u.username)}</div>
          <div class="muted small">${esc(u.name)}${on ? " · 🟢 مقرب" : ""}</div></div>
          <button class="switch ${on ? "on" : ""}" data-action="x-close-toggle" data-id="${esc(u.id)}"
            aria-label="تبديل ${esc(u.username)} في الأصدقاء المقربين" aria-pressed="${on}"></button>
        </div>`; }).join("") +
        consent("التغيير بيتحفظ على جهازك في المعاينة دي. المزامنة الحقيقية والإشعارات مع الباك إند، وبموافقتك بس."))}
      <button class="btn btn-primary btn-block" data-action="x-nav" data-route="notes">شوف ملاحظات المقربين 💬</button>
    </div>`;
  };

  /* ---------- 2) الملاحظات ---------- */
  NXL.screens.notes = () => {
    const st = NXL.state.get(), m = M(st);
    const seed = A(D().notes).length ? A(D().notes) : [
      {id:"dn1", user:"u1", text:"أغنيتنا اشتغلت 🎧", time:"قبل ساعة"},
      {id:"dn2", user:"u3", text:"مين جاي قهوة؟ ☕", time:"قبل ساعتين"},
      {id:"dn3", user:"u5", text:"يوم حلو أوي 🌸", time:"أمس"}];
    const mine = m.notes.map((n, i) => ({text:(n && n.text) || String(n || ""), time:(n && n.time) || "الآن", i}))
      .filter(n => n.text);
    const row = seed.map((n, i) => { const u = person(n, i);
      const text = (n && (n.text || n.note)) || String(n || ""); if (!text) return "";
      return `<div style="flex:none;width:104px;text-align:center">
        <button data-action="x-note-reply" data-id="${esc((n && n.id) || u.id)}" style="width:100%"
          aria-label="الرد على ملاحظة ${esc(u.username)}">
          <span class="bubble them" style="display:block;max-width:100%;margin-bottom:8px;font-size:.8rem">${esc(text)}</span>
          <span class="avatar-ring" style="display:inline-block">${avatar(u, 52)}</span>
          <span class="small muted" style="display:block;margin-top:5px">${esc(u.username)}</span>
        </button></div>`; }).join("");
    return head("💬", "الملاحظات",
      "ملاحظة قصيرة فوق صورتك لمدة ٢٤ ساعة — أغنية، مزاج، أو سؤال لصحابك. دوس على أي ملاحظة للرد عليها.") + `
    <div class="section" style="padding-top:8px">
      <div style="display:flex;gap:14px;overflow-x:auto;padding:4px 2px 14px;scrollbar-width:none">${row ||
        `<p class="muted small">لسه مفيش ملاحظات من صحابك</p>`}</div>
      ${card("✍️ ملاحظتك", `
        <form id="x-note-form" style="display:flex;gap:9px">
          <input class="input" id="x-note-input" maxlength="60" required style="flex:1"
            placeholder="اكتب ملاحظة قصيرة… (٦٠ حرف)">
          <button class="btn btn-primary" type="submit" data-action="x-note-add">نشر</button>
        </form>
        ${mine.length ? mine.map(n => `
          <div class="memory"><span>💬</span><div style="flex:1">
            <div>${esc(n.text)}</div><div class="muted small">${esc(n.time)} · بتختفي بعد ٢٤ ساعة</div></div>
            <button class="chip" data-action="x-note-delete" data-i="${n.i}">حذف</button></div>`).join("")
          : `<p class="muted small" style="margin-top:10px">لسه ما كتبتش ملاحظة — أول واحدة مستنياك</p>`}
        ${consent("إنت اللي بتختار مين يشوف ملاحظتك: كل المتابعين أو المقربين بس.")}`)}
    </div>`;
  };

  /* ---------- 3) البث المباشر ---------- */
  NXL.screens.live = () => {
    const st = NXL.state.get(), m = M(st), on = !!m.liveOn;
    const viewers = users().slice(0, 5);
    const comments = [["sara.love","منورين 🔥"],["nour.x","الصوت واضح؟"],["omar.heart","أحلى لايف ❤️"]];
    return head("🔴", "البث المباشر",
      on ? "إنت لايف دلوقتي (تجريبي) — المشاهدين والتعليقات دي بيانات عرض."
         : "ابدأ لايف مع صحابك أو شريكك. دي معاينة تجريبية: مفيش كاميرا أو بث حقيقي بيشتغل هنا.") + `
    <div class="section" style="padding-top:8px">
      <div style="position:relative;border-radius:var(--radius-lg);overflow:hidden;margin-bottom:14px">
        ${media(on ? "🔴 لايف دلوقتي" : "جاهز تطلع لايف؟ 📹", 335, "post-media")}
        <span class="demo-tag" style="position:absolute;top:14px;inset-inline-start:14px;background:rgba(0,0,0,.45);color:#fff">
          ${on ? "LIVE · " + num(128) + " مشاهد (تجريبي)" : "معاينة تجريبية"}</span>
      </div>
      <button class="btn ${on ? "" : "btn-primary"} btn-block" data-action="x-live-start" data-on="${on}">
        ${on ? "إنهاء البث" : "🔴 ابدأ البث المباشر"}</button>
      <div style="display:flex;gap:9px;margin:12px 0 14px">
        <button class="btn" style="flex:1" data-action="x-live-invite">دعوة ضيف</button>
        <button class="btn" style="flex:1" data-action="x-live-share">مشاركة اللايف</button>
        <button class="btn" style="flex:1" data-action="x-live-like">❤️ ${num(342)}</button>
      </div>
      ${card("👀 المشاهدين (تجريبي)", viewers.map(u => `
        <div class="list-row" style="padding-inline:4px">${avatar(u, 42)}
          <div class="grow"><div class="bold">${esc(u.username)}</div>
          <div class="muted small">${esc(u.name)}</div></div><span aria-hidden="true">👀</span></div>`).join(""))}
      ${card("💬 تعليقات اللايف (تجريبي)", comments.map(([u, t]) => `
        <div class="memory"><span>💬</span><div><b>${esc(u)}</b><div>${esc(t)}</div></div></div>`).join("") + `
        <form id="x-live-form" style="display:flex;gap:9px;margin-top:12px">
          <input class="input" id="x-live-input" maxlength="120" required style="flex:1" placeholder="اكتب تعليق في اللايف…">
          <button class="btn btn-primary" type="submit" data-action="x-live-send">إرسال</button>
        </form>
        ${consent("الضيف بيطلع معاك بموافقته بس، وتقدر تنهي البث أو تحذف أي تعليق في أي وقت.")}`)}
    </div>`;
  };

  /* ---------- 4) منشور تعاوني ---------- */
  NXL.screens.collab = () => {
    const st = NXL.state.get(), m = M(st);
    const invited = users().filter(u => m.collab[u.id]);
    return head("🤝", "منشور تعاوني",
      "انشر منشور واحد يظهر عندك وعند شريكك أو صاحبك في نفس الوقت — بعد ما يقبل الدعوة.") + `
    <div class="section" style="padding-top:8px">
      <div style="border-radius:var(--radius-lg);overflow:hidden;margin-bottom:14px">
        ${media(invited.length ? "منشورنا مع بعض ❤️" : "اختار شريك المنشور", 20, "post-media")}</div>
      ${card("👥 ادعُ شريك المنشور", users().map(u => { const on = !!m.collab[u.id]; return `
        <div class="list-row" style="padding-inline:4px">${avatar(u, 46)}
          <div class="grow"><div class="bold">${esc(u.username)}</div>
          <div class="muted small">${on ? "الدعوة اتبعتت — مستني قبوله (تجريبي)" : esc(u.name)}</div></div>
          <button class="btn ${on ? "" : "btn-primary"}" data-action="x-collab-invite" data-id="${esc(u.id)}">
            ${on ? "إلغاء الدعوة" : "دعوة"}</button></div>`; }).join("") +
        consent("المنشور مش بيظهر عند الشريك غير لما يقبل بنفسه، ويقدر ينسحب منه في أي وقت."))}
      ${card("✍️ اكتب المنشور", `
        <form id="x-collab-form">
          <textarea class="input" id="x-collab-caption" maxlength="300" required
            placeholder="اكتب وصف المنشور التعاوني…"></textarea>
          <div style="display:flex;gap:9px;margin-top:12px">
            <button class="btn" type="button" style="flex:1" data-action="x-collab-media">📸 اختيار صورة</button>
            <button class="btn btn-primary" type="submit" style="flex:1" data-action="x-collab-publish">نشر تعاوني</button>
          </div>
        </form>
        <p class="muted small" style="margin-top:10px">${invited.length
          ? "هيتنشر مع: " + invited.map(u => "@" + esc(u.username)).join("، ") + " (بعد قبولهم)"
          : "لسه ما اخترتش شريك — ادعُ حد من فوق الأول"}</p>`)}
    </div>`;
  };

  /* ---------- 5) ريمكس / دويتو ---------- */
  NXL.screens.remix = () => {
    const st = NXL.state.get(), m = M(st);
    const reels = A(NXL.reels).length ? NXL.reels
      : [{id:"r1", user:"u5", label:"ثانية واحدة بتغيّر كل حاجة ⏱️", hue:340}];
    const picked = reels.find(r => m.remix.picked === r.id) || reels[0];
    const layout = m.remix.layout || "duet";
    const layouts = [["duet","دويتو جنب بعض"],["split","شاشة مقسومة"],["green","خلفية خضرا"]];
    return head("🎬", "ريمكس ودويتو",
      "رد على ريل بصورتك وصوتك جنبه. صاحب الريل الأصلي لازم يكون مفعّل الريمكس لعمله.") + `
    <div class="section" style="padding-top:8px">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:3px;border-radius:var(--radius-lg);overflow:hidden;margin-bottom:14px">
        ${media(picked.label || "الريل الأصلي", picked.hue ?? 340)}
        ${media("إنت هنا 🎤", 20)}
      </div>
      <div class="chips-row" style="padding-inline:0">${layouts.map(([k, t]) =>
        `<button class="chip ${layout === k ? "active" : ""}" data-action="x-remix-layout" data-layout="${k}">${t}</button>`).join("")}</div>
      ${card("🎞️ اختار ريل للريمكس (تجريبي)", reels.map(r => { const u = person({user:r.user}, 0); return `
        <div class="list-row" style="padding-inline:4px">${avatar(u, 44)}
          <div class="grow"><div class="bold">${esc(r.label || "ريل")}</div>
          <div class="muted small">@${esc(u.username)} · الريمكس مفعّل</div></div>
          <button class="btn ${picked.id === r.id ? "" : "btn-primary"}" data-action="x-remix-pick" data-id="${esc(r.id)}">
            ${picked.id === r.id ? "مختار ✓" : "اختيار"}</button></div>`; }).join(""))}
      <button class="btn btn-primary btn-block" data-action="x-remix" data-id="${esc(picked.id)}" data-layout="${esc(layout)}">
        🎬 ابدأ الريمكس</button>
      ${consent("الريمكس بيحتفظ باسم صاحب العمل الأصلي، وصاحبه يقدر يقفل الريمكس على أعماله في أي وقت.")}
    </div>`;
  };

  /* ---------- 6) ملصقات القصة ---------- */
  NXL.screens.storystickers = () => {
    const st = NXL.state.get(), m = M(st);
    const types = [["poll","📊","استطلاع"],["question","❓","سؤال"],["countdown","⏳","عد تنازلي"],["music","🎵","موسيقى"]];
    const seed = A(D().stickers);
    const labelOf = t => (types.find(x => x[0] === t) || [t, "✨", t])[2];
    const emojiOf = t => (types.find(x => x[0] === t) || [t, "✨", t])[1];
    return head("✨", "ملصقات القصة",
      "زوّد قصتك باستطلاع أو سؤال أو عد تنازلي أو أغنية، وشوف شكلها قبل ما تنشر.") + `
    <div class="section" style="padding-top:8px">
      <div style="position:relative;border-radius:var(--radius-lg);overflow:hidden;margin-bottom:14px">
        ${media("قصتك هنا 🌇", 280, "post-media")}
        ${m.storyStickers.slice(0, 3).map((s, i) => `
          <span class="chip" style="position:absolute;inset-inline-start:14px;top:${52 + i * 46}px;background:rgba(0,0,0,.5);color:#fff">
            ${emojiOf(s.type)} ${esc(s.text || labelOf(s.type))}</span>`).join("")}
      </div>
      <div class="create-options" style="padding:0;grid-template-columns:repeat(4,1fr);margin-bottom:14px">
        ${types.map(([k, e, t]) => `<button class="create-opt" data-action="x-sticker-add" data-type="${k}">
          <span style="font-size:1.6rem">${e}</span>${t}</button>`).join("")}
      </div>
      ${seed.length ? card("🎁 ملصقات جاهزة (تجريبي)", `<div class="chips-row" style="padding:0;flex-wrap:wrap">
        ${seed.slice(0, 8).map((s, i) => { const t = (s && (s.label || s.name || s.text)) || String(s);
          return `<button class="chip" data-action="x-sticker-add" data-type="${esc((s && s.type) || "poll")}"
            data-label="${esc(t)}">${esc((s && s.emoji) || "✨")} ${esc(t)}</button>`; }).join("")}</div>`) : ""}
      ${card("✍️ خصّص الملصق", `
        <form id="x-sticker-form">
          <input class="input" id="x-sticker-text" maxlength="80" required placeholder="نص الملصق… مثال: نتقابل فين؟">
          <div style="display:flex;gap:9px;margin-top:9px">
            <input class="input" id="x-sticker-a" maxlength="30" placeholder="اختيار أول (للاستطلاع)" style="flex:1">
            <input class="input" id="x-sticker-b" maxlength="30" placeholder="اختيار تاني" style="flex:1">
          </div>
          <button class="btn btn-primary btn-block" type="submit" style="margin-top:12px" data-action="x-sticker-save">
            إضافة الملصق للقصة</button>
        </form>`)}
      ${card("📌 ملصقات قصتك", m.storyStickers.length ? m.storyStickers.map((s, i) => `
        <div class="memory"><span>${emojiOf(s.type)}</span><div style="flex:1">
          <div><b>${esc(labelOf(s.type))}</b> — ${esc(s.text || "")}</div>
          ${s.type === "poll" ? `<div style="display:flex;gap:8px;margin-top:8px">
            <button class="chip" data-action="x-sticker-vote" data-i="${i}" data-opt="a">${esc(s.a || "أيوه")} · ٦٢٪</button>
            <button class="chip" data-action="x-sticker-vote" data-i="${i}" data-opt="b">${esc(s.b || "لأ")} · ٣٨٪</button></div>` : ""}
        </div><button class="chip" data-action="x-sticker-remove" data-i="${i}">حذف</button></div>`).join("")
        : `<p class="muted small">لسه مفيش ملصقات — اختار نوع من فوق أو اكتب واحد بنفسك</p>`)}
    </div>`;
  };

  /* ---------- 7) تعديل القصص المميزة ---------- */
  NXL.screens.highlightsedit = () => {
    const st = NXL.state.get(), m = M(st);
    const base = A(NXL.highlights).length ? NXL.highlights
      : [{label:"❤️", name:"حب"}, {label:"🎧", name:"أغاني"}];
    const mine = m.highlightsEdit.map((h, i) =>
      ({name:(h && h.name) || String(h || ""), label:(h && h.label) || "⭐", i, mine:true})).filter(h => h.name);
    const all = [...base.map(h => ({name:h.name, label:h.label || "⭐"})), ...mine];
    return head("⭐", "تعديل القصص المميزة",
      "رتّب أجمل قصصك في دوائر على بروفايلك: حب، سفر، أغاني… وسمّي كل واحدة على ذوقك.") + `
    <div class="section" style="padding-top:8px">
      <div class="highlights" style="padding-inline:0">${all.map(h =>
        `<span class="highlight"><span class="avatar">${esc(h.label)}</span>${esc(h.name)}</span>`).join("")}</div>
      ${card("➕ قصة مميزة جديدة", `
        <form id="x-highlight-form" style="display:flex;gap:9px">
          <input class="input" id="x-highlight-name" maxlength="24" required style="flex:1" placeholder="اسم القصة المميزة… مثال: ذكرياتنا">
          <button class="btn btn-primary" type="submit" data-action="x-highlight-add">إضافة</button>
        </form>`)}
      ${card("🗂️ قصصك المميزة", all.map((h, idx) => `
        <div class="list-row" style="padding-inline:4px">
          <span class="avatar" style="width:48px;height:48px;background:var(--surface2);color:var(--text);border:1px solid var(--border)">${esc(h.label)}</span>
          <div class="grow"><div class="bold">${esc(h.name)}</div>
          <div class="muted small">${h.mine ? "أضفتها إنت" : "من قصصك (تجريبي)"}</div></div>
          <button class="chip" data-action="x-highlight-cover" data-name="${esc(h.name)}">الغلاف</button>
          ${h.mine ? `<button class="chip" data-action="x-highlight-remove" data-i="${h.i}">حذف</button>`
                   : `<button class="chip" data-action="x-highlight-remove" data-name="${esc(h.name)}" data-base="1">إخفاء</button>`}
        </div>`).join("") +
        consent("حذف قصة مميزة بيشيل الدائرة من بروفايلك بس، والقصص نفسها بتفضل في أرشيفك."))}
    </div>`;
  };

  /* ---------- 8) إحصائيات أعمق ---------- */
  NXL.screens.insights = () => {
    const st = NXL.state.get(), m = M(st);
    const range = [7, 30, 90].includes(Number(m.insightsRange)) ? Number(m.insightsRange) : 30;
    const f = range / 30;
    const bars = [42, 58, 47, 71, 64, 88, 76, 95, 69, 82, 91, 100]
      .map(v => Math.round(v * (0.55 + f * 0.45)));
    const top = (A(NXL.posts).length ? NXL.posts : [{id:"p1", label:"أول قهوة مع بعض ☕", likes:248, hue:330}]).slice(0, 3);
    return head("📊", "إحصائيات حسابك",
      "مشاهدات وتفاعل ونمو متابعينك في آخر فترة — أرقام تجريبية للعرض لحد ما يتوصل الباك إند.") + `
    <div class="section" style="padding-top:8px">
      <div class="chips-row" style="padding-inline:0">
        ${[7, 30, 90].map(r => `<button class="chip ${range === r ? "active" : ""}"
          data-action="x-insights-range" data-range="${r}">آخر ${num(r)} يوم</button>`).join("")}
      </div>
      <div class="stat-row" style="margin:0 0 14px">
        <div class="stat-card"><b>${num(Math.round(2600 * f))}</b><span class="muted small">مشاهدة</span></div>
        <div class="stat-card"><b>${num(Math.round(412 * f))}</b><span class="muted small">تفاعل</span></div>
        <div class="stat-card"><b>+${num(Math.round(38 * f))}</b><span class="muted small">متابع جديد</span></div>
      </div>
      ${card("📈 المشاهدات اليومية (تجريبي)", `
        <div style="display:flex;align-items:flex-end;gap:6px;height:130px" role="img"
          aria-label="رسم أعمدة لمشاهدات آخر ${range} يوم">
          ${bars.map(v => `<div style="flex:1;height:${v}%;border-radius:8px 8px 3px 3px;background:var(--grad)"
            title="${num(v * 10)} مشاهدة"></div>`).join("")}
        </div>
        <div style="display:flex;justify-content:space-between;margin-top:8px" class="muted small">
          <span>من ${num(range)} يوم</span><span>النهارده</span></div>`)}
      ${card("🏆 أنجح منشوراتك", top.map(p => `
        <div class="list-row" style="padding-inline:4px">
          <span style="width:52px;height:52px;border-radius:14px;overflow:hidden;flex:none">${media("❤️", p.hue ?? 335)}</span>
          <div class="grow"><div class="bold">${esc(p.label || "منشور")}</div>
          <div class="muted small">${num(p.likes || 0)} إعجاب · وصول ${num((p.likes || 0) * 4)}</div></div>
          <button class="chip" data-action="x-insights-post" data-id="${esc(p.id || "")}">التفاصيل</button>
        </div>`).join(""))}
      ${card("👥 جمهورك (تجريبي)", `
        ${[["أكتر وقت نشاط", "٩–١١ بالليل", 86], ["متابعين من مصر", "٧٤٪", 74], ["بيتابعوك من الريلز", "٥٨٪", 58]]
          .map(([t, v, p]) => `<div style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px">
              <span class="bold small">${t}</span><span class="muted small">${v}</span></div>${bar(p)}</div>`).join("")}
        <button class="btn btn-block" data-action="x-insights-export" data-range="${range}">تصدير تقرير الفترة</button>
        ${consent("الإحصائيات دي عن حسابك إنت بس، ومش بتتشارك مع أي حد من غير إذنك.")}`)}
    </div>`;
  };

  /* ---------- 9) التوثيق ---------- */
  NXL.screens.verification = () => {
    const st = NXL.state.get(), m = M(st);
    const me = NXL.me || {username:"mohamed.nxl", name:"Mohamed", followers:0, posts:0, initial:"M"};
    const status = m.verified === true ? "done" : (m.verified === "pending" ? "pending" : "none");
    const reqs = [
      ["صورة بروفايل واضحة", true],
      ["نبذة مكتملة في البروفايل", !!(st.bio || me.bio)],
      ["منشور واحد على الأقل", (me.posts || 0) + A(st.myPosts).length > 0],
      ["حساب عام (مش خاص)", !(st.settings && st.settings.private)],
      ["تأكيد الهوية ببطاقة رسمية", status === "done"]];
    const done = reqs.filter(r => r[1]).length;
    return head("✔️", "توثيق الحساب",
      "شارة التوثيق بتأكد إن الحساب ده بتاعك فعلًا وبتحميك من الحسابات المزيفة. دي معاينة تجريبية — مفيش طلب حقيقي بيتبعت.") + `
    <div class="section" style="padding-top:8px">
      ${card("", `<div style="display:flex;align-items:center;gap:13px">
          <span class="avatar-ring">${avatar({initial:me.initial || "M", hue:335}, 62)}</span>
          <div style="flex:1"><div class="bold" style="font-size:1.05rem">${esc(me.username)}
            ${status === "done" ? `<span style="color:var(--pink)" title="موثّق">${icon("shield")}</span>` : ""}</div>
          <div class="muted small">${status === "done" ? "حسابك موثّق ✔️ (تجريبي)"
            : status === "pending" ? "طلبك قيد المراجعة ⏳ (تجريبي)" : "لسه مش موثّق"}</div></div>
          <span class="demo-tag">تجريبي</span></div>
        <div style="margin-top:14px">${bar(done / reqs.length * 100)}</div>
        <p class="muted small" style="margin-top:8px">أنجزت ${num(done)} من ${num(reqs.length)} متطلبات</p>`)}
      ${card("✅ متطلبات التوثيق", reqs.map(([t, ok]) => `
        <div class="list-row" style="padding-inline:4px">
          <span style="font-size:1.15rem">${ok ? "✅" : "⬜"}</span>
          <div class="grow"><div class="bold">${esc(t)}</div></div>
          ${ok ? `<span class="muted small">تمام</span>`
               : `<button class="chip" data-action="x-verify-fix" data-req="${esc(t)}">كمّلها</button>`}
        </div>`).join(""))}
      ${status === "done"
        ? `<button class="btn btn-block" data-action="x-verify-manage">إدارة شارة التوثيق</button>`
        : card("📝 طلب التوثيق", `
          <form id="x-verify-form">
            <input class="input" id="x-verify-name" maxlength="60" required placeholder="الاسم الكامل زي البطاقة">
            <select class="input" id="x-verify-category" style="margin-top:9px" required>
              <option value="">اختار تصنيف الحساب…</option>
              <option>صانع محتوى</option><option>فنان / مغني</option>
              <option>شخصية عامة</option><option>علامة تجارية</option>
            </select>
            <button class="btn btn-primary btn-block" type="submit" style="margin-top:12px"
              data-action="x-verify-apply" ${status === "pending" ? "data-pending=\"1\"" : ""}>
              ${status === "pending" ? "الطلب قيد المراجعة — دوس للمتابعة" : "قدّم طلب التوثيق"}</button>
          </form>
          ${consent("بيانات الهوية بتتراجع بسرية ومش بتظهر على بروفايلك. في المعاينة دي مفيش أي بيانات بتتبعت أو بتتحفظ بره جهازك.")}`)}
    </div>`;
  };

  /* ---------- 10) قنوات البث ---------- */
  NXL.screens.broadcastchannel = () => {
    const st = NXL.state.get(), m = M(st);
    const joined = (m.bcJoined && typeof m.bcJoined === "object") ? m.bcJoined : {};
    const seed = A(D().channels).length ? A(D().channels)
      : (A(D().broadcastLists).length ? A(D().broadcastLists) : [
        {id:"bc1", name:"أخبار NXL ❤️", desc:"جديد التطبيق والمفاجآت أول بأول", members:1240, hue:335},
        {id:"bc2", name:"أفكار خروجات 🌇", desc:"كل أسبوع فكرة خروجة للشركاء", members:386, hue:25},
        {id:"bc3", name:"أغاني للحب 🎧", desc:"ترشيحات أغاني رومانسية", members:912, hue:280}]);
    const chans = seed.map((c, i) => (typeof c === "string")
      ? {id:"bc" + i, name:c, desc:"", members:0, hue:335}
      : {id:String(c.id || "bc" + i), name:c.name || c.title || "قناة بث",
         desc:c.desc || c.description || "", members:c.members || c.followers || 0,
         hue:c.hue ?? 335, joined:!!c.joined});
    return head("📣", "قنوات البث",
      "قناة من اتجاه واحد: صاحبها ينشر ومتابعينه يقرأوا ويتفاعلوا. اعمل قناتك أو انضم لقنوات تعجبك.") + `
    <div class="section" style="padding-top:8px">
      ${card("➕ اعمل قناة بث", `
        <form id="x-bc-form">
          <input class="input" id="x-bc-name" maxlength="50" required placeholder="اسم القناة… مثال: يومياتنا ❤️">
          <input class="input" id="x-bc-desc" maxlength="120" style="margin-top:9px" placeholder="وصف قصير للقناة (اختياري)">
          <button class="btn btn-primary btn-block" type="submit" style="margin-top:12px" data-action="x-bc-create">
            إنشاء القناة</button>
        </form>`)}
      ${card("📣 قنوات مقترحة (تجريبي)", chans.map(c => { const on = !!(joined[c.id] ?? c.joined); return `
        <div class="list-row" style="padding-inline:4px">
          ${avatar({initial:(c.name || "ق")[0], hue:c.hue}, 50)}
          <div class="grow"><div class="bold">${esc(c.name)}</div>
            <div class="muted small">${esc(c.desc)}</div>
            <div class="muted small">${num(c.members)} عضو</div></div>
          <button class="btn ${on ? "" : "btn-primary"}" data-action="x-bc-join" data-id="${esc(c.id)}" aria-pressed="${on}">
            ${on ? "منضم ✓" : "انضمام"}</button>
        </div>`; }).join("") +
        consent("تقدر تسيب أي قناة أو تكتم إشعاراتها في أي وقت، وصاحب القناة مش بيشوف رقمك أو بياناتك الخاصة."))}
    </div>`;
  };
})();
