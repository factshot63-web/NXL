/* Social-plus screens — real users/posts/reels + nxl_meta feature documents. */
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
  const users = () => A(NXL.users).filter(u=>u.id!==NXL.me.id);
  const person = (it, i) => {
    if (typeof it === "string") return {id:it, username:it, name:it, initial:it[0] || "?", hue:335};
    it = it || {};
    const u = users().find(x => x.id === (it.user || it.userId || it.id)) || {};
    const nm = it.name || u.name || it.username || u.username || "مستخدم NXL";
    return { id:String(it.id || it.user || it.userId || ("p" + i)),
      username:it.username || u.username || nm, name:nm,
      initial:it.initial || u.initial || nm[0] || "?", hue:it.hue ?? u.hue ?? 335, avatarUrl:it.avatarUrl||u.avatarUrl||"" };
  };
  const head = (emoji, title, sub) => `
    <div class="section" style="padding-bottom:4px">
      <div style="display:flex;align-items:center;gap:9px;margin-bottom:12px">
        <button class="chip" data-action="x-nav" data-route="nxlplus">${icon("back")} NXL بلس</button>
        <button class="chip" data-action="nav" data-route="aiassistant">✨ مساعد NXL</button><div class="spacer" style="flex:1"></div>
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
    const seed = users();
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
        consent("القائمة بتتحفظ على حسابك في قاعدة NXL، ومحدش بيعرف إنه فيها."))}
      <button class="btn btn-primary btn-block" data-action="x-nav" data-route="notes">شوف ملاحظات المقربين 💬</button>
    </div>`;
  };

  /* ---------- 2) الملاحظات ---------- */
  NXL.screens.notes = () => {
    const st = NXL.state.get(), m = M(st);
    const seed = A(D().notes);
    const mine = m.notes.map((n, i) => ({text:(n && n.text) || String(n || ""), time:(n && n.time) || "الآن", i}))
      .filter(n => n.text);
    const row = seed.map((n, i) => { const u = person({id:n.userId,...n}, i);
      const text = (n && (n.text || n.note)) || String(n || ""); if (!text) return "";
      return `<div style="flex:none;width:104px;text-align:center">
        <button data-action="x-note-reply" data-id="${esc(u.id)}" data-v="${esc(text)}" style="width:100%"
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
    const st = NXL.state.get(), m = M(st);
    const sessions=A(NXL.realData.liveSessions).filter(s=>s.status==="live");
    const mine=sessions.find(s=>s.hostUid===NXL.me.id);
    const on=!!mine;
    const hostId=m.liveHost||(mine&&mine.hostUid)||(sessions[0]&&sessions[0].hostUid)||"";
    const host=sessions.find(s=>s.hostUid===hostId);
    const comments=A(NXL.realData.liveComments&&NXL.realData.liveComments[hostId]);
    const viewers=host&&host.viewers?Object.keys(host.viewers):[];
    return head("🔴", "البث المباشر",
      "بث حقيقي على NXL: كاميرا، مشاهدين، تعليقات وقلوب بتتسجل على قاعدة البيانات.") + `
    <div class="section" style="padding-top:8px">
      <div style="position:relative;border-radius:var(--radius-lg);overflow:hidden;margin-bottom:14px;background:#000">
        <video id="live-video" class="live-video" autoplay playsinline ${on?"muted":""}></video>
        <span class="status-tag" style="position:absolute;top:14px;inset-inline-start:14px;background:rgba(0,0,0,.45);color:#fff">
          ${host?`LIVE · ${num(viewers.length)} مشاهد · ${esc(host.hostUsername||host.hostName||"")}`:"مفيش بث شغال دلوقتي"}</span>
      </div>
      ${sessions.length?card("🔴 بثوث شغالة دلوقتي",sessions.map(s=>`
        <div class="list-row" style="padding-inline:4px">${avatar({initial:(s.hostName||"؟")[0],hue:335,avatarUrl:s.avatarUrl},44)}
          <div class="grow"><div class="bold">${esc(s.title||"بث NXL")}</div>
          <div class="muted small">@${esc(s.hostUsername||"")} · ❤️ ${num(s.likes||0)}</div></div>
          <button class="btn ${hostId===s.hostUid?"":"btn-primary"}" data-action="x-live-join" data-id="${esc(s.hostUid)}">${hostId===s.hostUid?"بتشاهد":"مشاهدة"}</button></div>`).join("")):""}
      <button class="btn ${on?"":"btn-primary"} btn-block" data-action="x-live-start" data-on="${on}">
        ${on?"إنهاء البث":"🔴 ابدأ البث المباشر"}</button>
      <div style="display:flex;gap:9px;margin:12px 0 14px">
        <button class="btn" style="flex:1" data-action="x-live-invite">دعوة ضيف</button>
        <button class="btn" style="flex:1" data-action="x-live-share">مشاركة اللايف</button>
        <button class="btn" style="flex:1" data-action="x-live-like" data-id="${esc(hostId)}">❤️ ${num(host?host.likes||0:0)}</button>
      </div>
      ${card("👀 المشاهدين", viewers.length?viewers.map(uid=>{const u=NXL.userById(uid);return `
        <div class="list-row" style="padding-inline:4px">${avatar(u,42)}
          <div class="grow"><div class="bold">${esc(u.username)}</div><div class="muted small">${esc(u.name)}</div></div><span>👀</span></div>`;}).join("")
        :`<p class="muted small">لسه مفيش مشاهدين مسجلين</p>`)}
      ${card("💬 تعليقات اللايف", (comments.length?comments.map(c=>`
        <div class="memory"><span>💬</span><div><b>${esc(c.senderUsername||c.senderName||"مستخدم")}</b><div>${esc(c.text||"")}</div></div></div>`).join("")
        :`<p class="muted small">لسه مفيش تعليقات</p>`) + `
        <form id="x-live-form" data-id="${esc(hostId)}" style="display:flex;gap:9px;margin-top:12px">
          <input class="input" id="x-live-input" maxlength="120" required style="flex:1" placeholder="اكتب تعليق في اللايف…" ${hostId?"":"disabled"}>
          <button class="btn btn-primary" type="submit" data-action="x-live-send" ${hostId?"":"disabled"}>إرسال</button>
        </form>
        ${consent("الضيف بيطلع معاك بموافقته بس، وتقدر تنهي البث في أي وقت.")}`)}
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
          <div class="muted small">${on ? "الدعوة اتبعتت في محادثته — مستني قبوله" : esc(u.name)}</div></div>
          <button class="btn ${on ? "" : "btn-primary"}" data-action="x-collab-invite" data-id="${esc(u.id)}">
            ${on ? "إلغاء الدعوة" : "دعوة"}</button></div>`; }).join("") +
        consent("المنشور مش بيظهر عند الشريك غير لما يقبل بنفسه، ويقدر ينسحب منه في أي وقت."))}
      ${card("✍️ اكتب المنشور", `
        <form id="x-collab-form">
          <textarea class="input" id="x-collab-caption" maxlength="300" required
            placeholder="اكتب وصف المنشور التعاوني…"></textarea>
          <div style="display:flex;gap:9px;margin-top:12px">
            <label class="btn" style="flex:1;text-align:center">📸 اختيار صورة<input id="x-collab-file" type="file" accept="image/*" hidden></label>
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
    const reels = A(NXL.reels);
    const picked = reels.find(r => m.remix.picked === r.id) || reels[0] || {id:"",label:"لسه مفيش ريلز",hue:340};
    const layout = m.remix.layout || "duet";
    const layouts = [["duet","دويتو جنب بعض"],["split","شاشة مقسومة"],["green","خلفية خضرا"]];
    return head("🎬", "ريمكس ودويتو",
      "رد على ريل بصورتك وصوتك جنبه. صاحب الريل الأصلي لازم يكون مفعّل الريمكس لعمله.") + `
    <div class="section" style="padding-top:8px">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:3px;border-radius:var(--radius-lg);overflow:hidden;margin-bottom:14px">
        ${media(picked.label || "الريل الأصلي", picked.hue ?? 340,"","",picked.videoUrl)}
        ${media("إنت هنا 🎤", 20)}
      </div>
      <div class="chips-row" style="padding-inline:0">${layouts.map(([k, t]) =>
        `<button class="chip ${layout === k ? "active" : ""}" data-action="x-remix-layout" data-layout="${k}">${t}</button>`).join("")}</div>
      ${card("🎞️ اختار ريل للريمكس", reels.map(r => { const u = person({id:r.userId,username:r.username,name:r.nickname,avatarUrl:r.avatarUrl}, 0); return `
        <div class="list-row" style="padding-inline:4px">${avatar(u, 44)}
          <div class="grow"><div class="bold">${esc(r.label || "ريل")}</div>
          <div class="muted small">@${esc(u.username)} </div></div>
          <button class="btn ${picked.id === r.id ? "" : "btn-primary"}" data-action="x-remix-pick" data-id="${esc(r.id)}">
            ${picked.id === r.id ? "مختار ✓" : "اختيار"}</button></div>`; }).join(""))}
      <button class="btn btn-primary btn-block" data-action="x-remix-start" data-id="${esc(picked.id)}" data-layout="${esc(layout)}">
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
      ${seed.length ? card("🎁 ملصقات جاهزة", `<div class="chips-row" style="padding:0;flex-wrap:wrap">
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
            <button class="chip" data-action="x-sticker-vote" data-i="${i}" data-opt="a">${esc(s.a || "أيوه")}</button>
            <button class="chip" data-action="x-sticker-vote" data-i="${i}" data-opt="b">${esc(s.b || "لأ")}</button></div>` : ""}
        </div><button class="chip" data-action="x-sticker-remove" data-i="${i}">حذف</button></div>`).join("")
        : `<p class="muted small">لسه مفيش ملصقات — اختار نوع من فوق أو اكتب واحد بنفسك</p>`)}
    </div>`;
  };

  /* ---------- 7) تعديل القصص المميزة ---------- */
  NXL.screens.highlightsedit = () => {
    const st = NXL.state.get(), m = M(st);
    const base = [];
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
          <div class="muted small">${h.mine ? "أضفتها إنت" : "على بروفايلك"}</div></div>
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
    const cut=Date.now()-range*864e5;
    const myPosts=A(NXL.posts).filter(p=>p.userId===NXL.me.id&&(p.timestamp||0)>=cut);
    const myReels=A(NXL.reels).filter(r=>r.userId===NXL.me.id&&(r.timestamp||0)>=cut);
    const views=Object.values(NXL.realData.profileViews||{}).reduce((a,v)=>a+(Number(v&&v.count)||1),0);
    const reelViews=myReels.reduce((a,r)=>a+(r.views||0),0);
    const engagement=myPosts.reduce((a,p)=>a+(p.likes||0)+(p.comments||[]).length,0)+
      myReels.reduce((a,r)=>a+(r.likes||0)+(r.comments||[]).length,0);
    const activities=A(NXL.notifications).filter(n=>(n.timestamp||0)>=cut).length;
    const top=[...myPosts,...myReels].sort((a,b)=>(b.likes||0)-(a.likes||0)).slice(0,3);
    const days=Array.from({length:7},(_,i)=>{const d=new Date(Date.now()-(6-i)*864e5);
      const key=d.toDateString();return [...myPosts,...myReels]
        .filter(x=>new Date(x.timestamp||0).toDateString()===key)
        .reduce((a,x)=>a+(x.likes||0)+(x.views||0),0);});
    const max=Math.max(1,...days);
    return head("📊", "إحصائيات حسابك",
      "أرقام حقيقية من منشوراتك وريلزك ومشاهدات بروفايلك على NXL.") + `
    <div class="section" style="padding-top:8px">
      <div class="chips-row" style="padding-inline:0">
        ${[7, 30, 90].map(r => `<button class="chip ${range === r ? "active" : ""}"
          data-action="x-insights-range" data-range="${r}">آخر ${num(r)} يوم</button>`).join("")}
      </div>
      <div class="stat-row" style="margin:0 0 14px">
        <div class="stat-card"><b>${num(views+reelViews)}</b><span class="muted small">مشاهدة</span></div>
        <div class="stat-card"><b>${num(engagement)}</b><span class="muted small">تفاعل</span></div>
        <div class="stat-card"><b>${num(NXL.me.followers||0)}</b><span class="muted small">متابِع</span></div>
      </div>
      ${card("📈 نشاط آخر ٧ أيام", `
        <div style="display:flex;align-items:flex-end;gap:6px;height:130px" role="img" aria-label="نشاط آخر سبعة أيام">
          ${days.map(v => `<div style="flex:1;height:${Math.max(4,Math.round(v/max*100))}%;border-radius:8px 8px 3px 3px;background:var(--grad)" title="${num(v)}"></div>`).join("")}
        </div><div style="display:flex;justify-content:space-between;margin-top:8px" class="muted small"><span>من ٧ أيام</span><span>النهارده</span></div>`)}
      ${card("🏆 أنجح منشوراتك وريلزك", top.length?top.map(p => `
        <div class="list-row" style="padding-inline:4px">
          <span style="width:52px;height:52px;border-radius:14px;overflow:hidden;flex:none">${media("❤️", p.hue ?? 335,"",p.imageUrl,p.videoUrl)}</span>
          <div class="grow"><div class="bold">${esc(p.label || "منشور")}</div>
          <div class="muted small">${num(p.likes||0)} إعجاب · ${num((p.comments||[]).length)} تعليق${p.views!=null?" · "+num(p.views)+" مشاهدة":""}</div></div>
          <button class="chip" data-action="explore-item" data-id="${esc(p.id||"")}" data-kind="${p.videoUrl?"reel":"post"}">فتح</button>
        </div>`).join(""):`<p class="muted small">لسه مفيش منشورات أو ريلز في الفترة دي</p>`)}
      ${card("👥 حسابك", `
        ${[["متابِعون",num(NXL.me.followers||0),Math.min(100,(NXL.me.followers||0))],
           ["بتابع",num(NXL.me.following||0),Math.min(100,(NXL.me.following||0))],
           ["نشاط وارد في الفترة",num(activities),Math.min(100,activities*10)]]
          .map(([t,v,p])=>`<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;margin-bottom:6px">
            <span class="bold small">${t}</span><span class="muted small">${v}</span></div>${bar(p)}</div>`).join("")}
        ${consent("الإحصائيات دي عن حسابك إنت بس، ومش بتتشارك مع أي حد من غير إذنك.")}`)}
    </div>`;
  };

  /* ---------- 9) التوثيق ---------- */
  NXL.screens.verification = () => {
    const st = NXL.state.get(), m = M(st);
    const me = NXL.me;
    const req=NXL.realData.verification;
    const status = me.verified ? "done" : ((req&&req.status==="pending")||me.raw&&me.raw.verificationRequestStatus==="pending" ? "pending" : "none");
    const reqs = [
      ["صورة بروفايل واضحة", !!me.avatarUrl],
      ["نبذة مكتملة في البروفايل", !!me.bio],
      ["منشور واحد على الأقل", A(NXL.posts).some(p=>p.userId===me.id)],
      ["حساب عام (مش خاص)", !(st.settings && st.settings.private)],
      ["طلب مراجعة من إدارة NXL", status !== "none"]];
    const done = reqs.filter(r => r[1]).length;
    return head("✔️", "توثيق الحساب",
      "شارة التوثيق بتأكد إن الحساب ده بتاعك فعلًا وبتحميك من الحسابات المزيفة. الطلب بيتبعت لإدارة NXL على قاعدة البيانات.") + `
    <div class="section" style="padding-top:8px">
      ${card("", `<div style="display:flex;align-items:center;gap:13px">
          <span class="avatar-ring">${avatar(me, 62)}</span>
          <div style="flex:1"><div class="bold" style="font-size:1.05rem">${esc(me.username)}
            ${status === "done" ? `<span style="color:var(--pink)" title="موثّق">${icon("shield")}</span>` : ""}</div>
          <div class="muted small">${status === "done" ? "حسابك موثّق ✔️"
            : status === "pending" ? "طلبك قيد المراجعة ⏳" : "لسه مش موثّق"}</div></div>
          </div>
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
          ${consent("طلب التوثيق بيتحفظ في قاعدة NXL للمراجعة، ومش بيظهر على بروفايلك.")}`)}
    </div>`;
  };

  /* ---------- 10) قنوات البث ---------- */
  NXL.screens.broadcastchannel = () => {
    const st = NXL.state.get(), m = M(st);
    const joined = (m.bcJoined && typeof m.bcJoined === "object") ? m.bcJoined : {};
    const seed = A(D().channels);
    const chans = seed.map((c, i) => (typeof c === "string")
      ? {id:"bc" + i, name:c, desc:"", members:0, hue:335}
      : {id:String(c.id || "bc" + i), name:c.name || c.title || "قناة بث",
         desc:c.desc || c.description || "", members:c.members || c.subscribers || c.followers || 0,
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
      ${card("📣 قنوات NXL", chans.map(c => { const on = !!(joined[c.id] ?? c.joined); return `
        <div class="list-row" style="padding-inline:4px">
          ${avatar({initial:(c.name || "ق")[0], hue:c.hue}, 50)}
          <div class="grow"><div class="bold">${esc(c.name)}</div>
            <div class="muted small">${esc(c.desc)}</div>
            <div class="muted small">${num(c.members)} عضو</div></div>
<button class="btn" data-action="x-channel-open" data-id="${esc(c.id)}">فتح</button>
          <button class="btn ${on ? "" : "btn-primary"}" data-action="x-bc-join" data-id="${esc(c.id)}" aria-pressed="${!!(on||(NXL.realData.memberships.channels||{})[c.id])}">
            ${(on||(NXL.realData.memberships.channels||{})[c.id]) ? "منضم ✓" : "انضمام"}</button>
        </div>`; }).join("") +
        consent("تقدر تسيب أي قناة أو تكتم إشعاراتها في أي وقت، وصاحب القناة مش بيشوف رقمك أو بياناتك الخاصة."))}
    </div>`;
  };
})();
