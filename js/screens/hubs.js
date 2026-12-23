/* NXL hubs — real nxl_meta entities + old calls/stories paths. */
window.NXL = window.NXL || {};
NXL.screens = NXL.screens || {};

(() => {
  const arr = v => (Array.isArray(v) ? v : []);
  const obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const mega = () => obj(window.NXL && NXL.megaData);
  const mgOf = st => obj(st && st.mega);
  const fmt = n => (Number(n) || 0).toLocaleString("ar-EG");
  const first = (...vals) => vals.find(v => v !== undefined && v !== null && v !== "");
  const user = id => (NXL.userById && id ? NXL.userById(id) : null) || {};

  function head(esc, icon, title, sub) {
    return `<div class="mx-section-head">
        <button class="icon-btn" data-action="x-back" data-v="messages" aria-label="رجوع">${icon("back")}</button>
        ${title}</div>
      ${sub ? `<div class="mx-note-box">${sub}</div>` : ""}`;
  }
  /* entity row: main open button + optional join toggle (siblings, no nested buttons) */
  function entityRow(esc, avatar, o) {
    return `<div style="display:flex;align-items:center;margin:0 8px">
      <button class="mx-entity-row" style="flex:1;min-width:0" data-action="${o.open}" data-id="${esc(o.id)}">
        <span class="avatar-ring">${avatar({ initial: o.initial, hue: o.hue ?? 335 }, 52)}</span>
        <span class="grow"><span class="mx-entity-title">${esc(o.title)}
          ${o.verified ? '<span class="mx-verified">✔</span>' : ""}</span>
        <span class="mx-entity-preview">${esc(o.preview || "")}</span></span>
        ${o.meta ? `<span class="mx-entity-meta"><span class="mx-entity-time">${esc(o.meta)}</span>
          ${o.unread ? `<span class="mx-unread">${fmt(o.unread)}</span>` : ""}</span>` : ""}
      </button>
      ${o.join ? `<button class="mx-join-btn ${o.joined ? "joined" : ""}" data-action="${o.join}"
        data-id="${esc(o.id)}" aria-pressed="${!!o.joined}">${o.joined ? "منضم ✓" : "انضم"}</button>` : ""}
    </div>`;
  }
  const createForm = (id, action, namePh, descPh, label) => `
    <details style="margin:14px 16px"><summary class="bold" style="cursor:pointer">➕ ${label}</summary>
      <form id="${id}" style="display:grid;gap:8px;margin-top:10px">
        <input class="input" name="name" placeholder="${namePh}" required>
        <input class="input" name="desc" placeholder="${descPh}">
        <button class="btn btn-primary" type="submit" data-action="${action}">${label}</button>
      </form></details>`;

  /* ---------------- channels ---------------- */
  NXL.screens.channels = () => {
    const { icon, esc, avatar } = NXL.ui, st = NXL.state.get(), mg = mgOf(st);
    const list = arr(mega().channels);
    return head(esc, icon, "📣 القنوات", "قنوات حقيقية على NXL — انضم أو اعمل قناتك.") +
      (list.length ? "" : `<div class="empty">لسه مفيش قنوات — اعمل أول قناة</div>`) +
      list.map(c => entityRow(esc, avatar, {
        id: c.id, open: "x-channel-open", join: "x-channel-join",
        joined: !!(c.joined||(NXL.realData.memberships.channels||{})[c.id]),
        initial: first(c.emoji, c.initial, "📣"), hue: c.hue, verified: c.verified,
        title: first(c.name, "قناة"), unread: c.unread,
        preview: first(arr(c.posts)[0] && arr(c.posts)[0].text, c.desc, ""),
        meta: `${fmt(c.members||c.subscribers)} عضو`
      })).join("") +
      createForm("x-channel-form", "x-channel-create", "اسم القناة…", "وصف قصير…", "إنشاء قناة");
  };

  /* ---------------- communities ---------------- */
  NXL.screens.communities = () => {
    const { icon, esc, avatar } = NXL.ui, st = NXL.state.get(), mg = mgOf(st);
    const list = arr(mega().communities);
    return head(esc, icon, "💞 المجتمعات", "مجتمعات حقيقية بتجمع ناس حوالين اهتمام واحد.") +
      (list.length ? "" : `<div class="empty">لسه مفيش مجتمعات — اعمل أول مجتمع</div>`) +
      list.map(c => entityRow(esc, avatar, {
        id: c.id, open: "x-community-open", join: "x-community-join",
        joined: !!(c.joined||(NXL.realData.memberships.communities||{})[c.id]),
        initial: first(c.emoji, c.initial, "💞"), hue: c.hue,
        title: first(c.name, "مجتمع"),
        preview: first(c.announcement, c.desc, ""),
        meta: `${fmt(c.members)} عضو`
      }) + `<div class="mx-chip-row" style="padding-bottom:8px">
        <span class="mx-mini-chip">👥 ${fmt(c.groupsCount)} مجموعة</span>
        <span class="mx-mini-chip">📣 ${fmt(c.channelsCount)} قناة</span>
        ${c.category ? `<span class="mx-mini-chip">${esc(c.category)}</span>` : ""}</div>`).join("") +
      createForm("x-community-form", "x-community-create", "اسم المجتمع…", "وصف قصير…", "إنشاء مجتمع");
  };

  /* ---------------- groups (topics + slow mode / admin) ---------------- */
  NXL.screens.groups = () => {
    const { icon, esc, avatar } = NXL.ui, st = NXL.state.get(), mg = mgOf(st);
    const list = arr(mega().groups);
    return head(esc, icon, "👥 المجموعات", "مجموعات وغرف NXL الحقيقية.") +
      (list.length ? "" : `<div class="empty">لسه مفيش مجموعات — اعمل أول مجموعة</div>`) +
      list.map(g => {
        const slow = first(obj(mg.slowMode)[g.id], g.slowMode, 0);
        return `<section style="margin-bottom:10px">` +
          entityRow(esc, avatar, {
            id: g.id, open: "x-group-open", join: "x-group-join",
            joined: g.legacyRoom?true:!!(g.joined||(NXL.realData.memberships.groups||{})[g.id]),
            initial: first(g.emoji, g.initial, "👥"), hue: g.hue,
            title: first(g.name, "مجموعة"), unread: g.unread,
            preview: first(g.lastMsg, g.desc, ""), meta: g.legacyRoom?"غرفة عامة":`${fmt(g.members)} عضو`
          }) +
          arr(g.topics).map(t => `<button class="mx-topic-row" data-action="x-topic"
              data-id="${esc(g.id)}" data-v="${esc(first(t.id, t.name, ""))}">
              <span class="mx-topic-icon">${esc(first(t.emoji, "💬"))}</span>
              <span class="grow"><span class="bold" style="display:block">${esc(first(t.name, "موضوع"))}</span>
              <span class="muted small">${esc(first(t.preview, ""))}</span></span>
              ${t.unread ? `<span class="mx-unread">${fmt(t.unread)}</span>` : ""}</button>`).join("") +
          `<div class="mx-slowmode" style="margin-top:8px">🐢 الوضع البطيء:
             <b>${slow ? `رسالة كل ${fmt(slow)} ثانية` : "مقفول"}</b><span style="flex:1"></span>
             <button class="btn" data-action="x-slowmode" data-id="${esc(g.id)}" data-v="${esc(slow)}">تعديل</button>
             <button class="btn" data-action="x-admin" data-id="${esc(g.id)}">🛡️ أدوات الأدمن</button></div>
        </section>`;
      }).join("") +
      createForm("x-group-form", "x-group-create", "اسم المجموعة…", "وصف قصير…", "إنشاء مجموعة");
  };

  /* ---------------- bots / mini-apps ---------------- */
  NXL.screens.bots = () => {
    const { icon, esc } = NXL.ui, st = NXL.state.get(), mg = mgOf(st);
    const list = arr(mega().bots);
    return head(esc, icon, "🤖 البوتات والتطبيقات المصغرة", "بوتات حقيقية بيرد عليها مساعد NXL الذكي حسب وصف كل بوت.") +
      (list.length ? "" : `<div class="empty">لسه مفيش بوتات — اعمل أول بوت من تحت</div>`) +
      `<details style="margin:14px 16px" open><summary class="bold" style="cursor:pointer">➕ إنشاء بوت</summary>
      <form id="x-bot-form" style="display:grid;gap:8px;margin-top:10px">
        <input class="input" name="name" placeholder="اسم البوت…" required>
        <input class="input" name="username" placeholder="@username للبوت">
        <input class="input" name="category" placeholder="تصنيف البوت">
        <input class="input" name="emoji" placeholder="إيموجي البوت 🤖" maxlength="4">
        <textarea class="input" name="desc" placeholder="وصف البوت وشخصيته وطريقة رده…"></textarea>
        <input class="input" name="commands" placeholder="أوامر مفصولة بفاصلة: /حب, /موعد, /هدية">
        <button class="btn btn-primary" type="submit" data-action="x-bot-create">إنشاء بوت</button></form></details>` +
      `<div class="mx-hub-grid">${list.map(b => `
        <button class="mx-hub-tile" data-action="x-bot-open" data-id="${esc(b.id)}">
          <span class="mx-hub-icon">${esc(first(b.emoji, "🤖"))}
            ${obj(mg.botUsed)[b.id] ? '<span class="mx-hub-dot" title="استخدمته قبل كده"></span>' : ""}</span>
          <span class="mx-hub-label">${esc(first(b.name, "بوت"))}</span>
          <span class="mx-hub-sub">${esc(first(b.category, ""))}</span>
        </button>`).join("")}</div>` +
      list.map(b => `<div class="card" style="margin:0 16px 10px">
          <div class="bold">${esc(first(b.emoji, "🤖"))} ${esc(first(b.name, "بوت"))}
            <span class="muted small">@${esc(first(b.username, ""))} · ${fmt(b.members)} عضو</span></div>
          <div class="muted small" style="line-height:1.7;margin:4px 0 8px">${esc(first(b.desc, ""))}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${arr(b.commands).map(cmd => `<button class="chip" data-action="x-bot-command"
              data-id="${esc(b.id)}" data-v="${esc(cmd)}">${esc(cmd)}</button>`).join("")}
            <button class="chip active" data-action="x-bot-open" data-id="${esc(b.id)}">فتح</button>
          </div></div>`).join("");
  };

  /* ---------------- calls ---------------- */
  NXL.screens.calls = () => {
    const { icon, esc, avatar } = NXL.ui, st = NXL.state.get(), mg = mgOf(st);
    const rows = arr(mega().calls);
    return head(esc, icon, "📞 المكالمات", "مكالمات صوت وفيديو حقيقية بين حسابات NXL.") +
      `<div class="mx-section-head" style="padding-top:4px">اتصال سريع</div>
       <div style="display:flex;gap:14px;overflow-x:auto;padding:0 16px 14px;scrollbar-width:none">
       ${arr(NXL.users).filter(u=>u.id!==NXL.me.id).map(u => `<span style="flex:none;display:flex;flex-direction:column;align-items:center;gap:5px">
          ${avatar(u, 52)}<span class="small bold">${esc(u.username)}</span>
          <span style="display:flex;gap:6px">
            <button class="chip" data-action="x-call" data-id="${esc(u.id)}" data-v="audio" aria-label="مكالمة صوتية مع ${esc(u.username)}">📞</button>
            <button class="chip" data-action="x-call" data-id="${esc(u.id)}" data-v="video" aria-label="مكالمة فيديو مع ${esc(u.username)}">🎥</button>
          </span></span>`).join("")}</div>
       <div class="mx-section-head" style="padding-top:4px">السجل</div>` +
      (rows.length ? "" : `<div class="empty">لسه مفيش مكالمات في سجلك</div>`) +
      rows.map(c => {
        const u = user(first(c.userId, c.callerUid, c.user));
        const missed = c.status==="ringing"||c.status==="ended";
        return `<div class="mx-call-row">
          ${avatar({ initial: first(u.initial, "؟"), hue: u.hue ?? 335, avatarUrl:first(u.avatarUrl,c.callerAvatar) }, 50)}
          <span class="grow"><span class="bold ${missed ? "mx-call-missed" : ""}" style="display:block">
              ${esc(first(u.username, c.callerName, c.name, "مكالمة"))}</span>
            <span class="mx-call-dir ${missed ? "missed" : ""}">${c.type === "video" ? "🎥" : "📞"}
              ${esc(c.status==="active"?"متصلة":c.status==="ringing"?"واردة":"منتهية")} · ${esc(first(c.time, ""))} · ${esc(first(c.duration, "—"))}</span></span>
          <button class="icon-btn" data-action="x-call" data-id="${esc(first(c.userId, ""))}" data-v="audio" aria-label="اتصال صوتي">📞</button>
          <button class="icon-btn" data-action="x-call" data-id="${esc(first(c.userId, ""))}" data-v="video" aria-label="اتصال فيديو">🎥</button>
        </div>`;
      }).join("");
  };

  /* ---------------- status ---------------- */
  NXL.screens.status = () => {
    const { icon, esc, avatar } = NXL.ui, st = NXL.state.get(), mg = mgOf(st), md = mega();
    const close = obj(mg.closeFriends);
    const closeIds = arr(md.closeFriends);
    return head(esc, icon, "⭕ الحالة والقصص", "حالتك وقصص أصحابك الحقيقية — القصص بتختفي بعد ٢٤ ساعة.") +
      `<div class="card" style="margin:0 16px 14px">
        <div class="bold">حالتك ${mg.statusText ? "" : '<span class="muted small">(لسه ما كتبتش)</span>'}</div>
        ${(NXL.me.raw&&NXL.me.raw.note&&(NXL.me.raw.note.text||NXL.me.raw.note))?`<div style="line-height:1.8;margin:6px 0">${esc(NXL.me.raw.note.text||NXL.me.raw.note)}</div>`:mg.statusText?`<div style="line-height:1.8;margin:6px 0">${esc(mg.statusText)}</div>`:""}
        <form id="x-status-form" style="display:flex;gap:8px;margin-top:10px">
          <input class="input" id="x-status-input" name="text" style="flex:1"
            placeholder="اكتب حالتك…" value="${esc(first(NXL.me.raw&&NXL.me.raw.note&&(NXL.me.raw.note.text||NXL.me.raw.note),mg.statusText,""))}">
          <button class="btn" type="button" data-action="x-status-media" aria-label="إضافة صورة للحالة">🖼️</button>
          <button class="btn btn-primary" type="submit" data-action="x-status-post">نشر</button>
        </form></div>
      <div class="mx-section-head" style="padding-top:2px">قصص أصحابك</div>
      <div class="stories" style="padding-top:2px">
        ${[...new Map(arr(NXL.stories).map(s=>[s.userId,s])).values()].map(s=>{const u=NXL.userById(s.userId);
          const a={...u,username:s.username||u.username,avatarUrl:s.avatarUrl||u.avatarUrl};
          return `<button class="story" data-action="story" data-id="${esc(s.id)}">
          <span class="avatar-ring">${avatar(a, 62)}</span><span>${esc(a.username)}</span></button>`;}).join("") ||
          `<span class="muted small" style="padding:0 16px">لسه مفيش قصص النهارده</span>`}
      </div>
      <div class="mx-section-head" style="padding-top:2px">الأصدقاء المقربون ⭐</div>
      <div class="mx-chip-row">${arr(NXL.users).map(u => {
        const on = first(close[u.id], closeIds.includes(u.id), false);
        return `<button class="chip ${on ? "active" : ""}" data-action="x-close-friend" data-id="${esc(u.id)}"
          aria-pressed="${!!on}">${on ? "⭐ " : ""}${esc(u.username)}</button>`;
      }).join("")}</div>
      <div class="mx-note-box">قائمة المقربين بتتحفظ على حسابك في قاعدة NXL.</div>`;
  };

  /* ---------------- saved ---------------- */
  NXL.screens.saved = () => {
    const { icon, esc } = NXL.ui, st = NXL.state.get(), mg = mgOf(st);
    const starredIds = Object.keys(obj(mg.starred)).filter(k => obj(mg.starred)[k]);
    const findText=id=>{for(const list of Object.values(NXL.realData.chatMessages||{}))
      for(const c of arr(list))if(c.id===id)return c.text||c.sticker||"رسالة محفوظة";
      for(const list of Object.values(NXL.realData.entityMessages||{}))
      for(const c of arr(list))if(c.id===id)return c.text||"رسالة محفوظة";return null;};
    const items = [
      ...arr(mg.notes).map((n, i) => typeof n === "object"
        ? { id: first(n.id, `note-${i}`), text: first(n.text, ""), time: first(n.time, "") }
        : { id: `note-${i}`, text: String(n), time: "" }),
      ...starredIds.map(id => ({ id, text: first(findText(id), "رسالة محفوظة بنجمة ⭐"), time: "" }))
    ];
    const list = items;
    return head(esc, icon, "🔖 المحفوظة", "رسائل بنجمة وملاحظاتك، محفوظة على حسابك.") +
      (list.length ? "" : `<div class="empty">لسه مفيش حاجة محفوظة — دوس ☆ على أي رسالة في الشات</div>`) +
      `<form id="x-saved-form" style="display:flex;gap:8px;margin:0 16px 14px">
         <input class="input" id="x-saved-input" name="text" style="flex:1" placeholder="اكتب ملاحظة تحفظها…">
         <button class="btn btn-primary" type="submit" data-action="x-saved-add">حفظ</button></form>` +
      list.map(it => `<div class="card" style="margin:0 16px 10px;display:flex;gap:10px;align-items:flex-start">
          <span style="flex:1;line-height:1.8">${esc(it.text)}
            ${it.time ? `<span class="muted small" style="display:block">${esc(it.time)}</span>` : ""}</span>
          <button class="btn" data-action="x-saved-open" data-id="${esc(it.id)}">فتح</button>
          <button class="mx-search-clear" data-action="x-saved-remove" data-id="${esc(it.id)}" aria-label="حذف من المحفوظة">✕</button>
        </div>`).join("");
  };

  /* ---------------- broadcast ---------------- */
  NXL.screens.broadcast = () => {
    const { icon, esc, avatar } = NXL.ui, st = NXL.state.get(), mg = mgOf(st);
    const lists = arr(mega().broadcastLists);
    const sent = arr(mg.broadcastSent);
    return head(esc, icon, "📢 قوائم البث", "رسالة واحدة توصل لكل واحد في القائمة كمحادثة خاصة.") +
      (lists.length ? "" : `<div class="empty">لسه مفيش قوائم بث — اعمل قائمة واختار المستلمين</div>`) +
      lists.map(l => `<div class="card" style="margin:0 16px 10px">
          <div style="display:flex;align-items:center;gap:10px">
            <span class="mx-stack">${arr(l.recipientIds).slice(0, 4)
              .map(id => avatar(user(id), 34)).join("")}</span>
            <span style="flex:1;min-width:0"><span class="bold" style="display:block">${esc(first(l.name, "قائمة"))}</span>
            <span class="muted small">${fmt(arr(l.recipientIds).length)} مستلم · ${esc(first(l.desc, ""))}</span></span>
            <button class="btn" data-action="x-broadcast-select" data-id="${esc(l.id)}">اختيار</button>
          </div>
          ${l.lastText ? `<div class="muted small" style="margin-top:8px">آخر رسالة: ${esc(l.lastText)}</div>` : ""}
        </div>`).join("") +
      `<form id="x-broadcast-form" style="display:grid;gap:8px;margin:14px 16px">
         <select class="input" id="x-broadcast-list" name="list" aria-label="اختر قائمة البث">
           ${lists.map(l => `<option value="${esc(l.id)}" ${mg.broadcastList === l.id ? "selected" : ""}>${esc(first(l.name, "قائمة"))}</option>`).join("")}
         </select>
         <textarea class="input" id="x-broadcast-input" name="text" placeholder="اكتب رسالة البث…" required></textarea>
         <button class="btn btn-primary" type="submit" data-action="x-broadcast-send">إرسال للكل 📢</button>
       </form>` +
      `<details style="margin:14px 16px" open><summary class="bold" style="cursor:pointer">➕ قائمة بث جديدة</summary>
        <form id="x-broadcast-list-form" style="display:grid;gap:8px;margin-top:10px">
          <input class="input" name="name" placeholder="اسم القائمة…" required>
          <input class="input" name="desc" placeholder="وصف قصير…">
          <label class="bold small">المستلمون</label>
          <select class="input" id="x-broadcast-recipients" multiple size="5">
            ${arr(NXL.users).filter(u=>u.id!==NXL.me.id).map(u=>`<option value="${esc(u.id)}">${esc(u.username)} — ${esc(u.name)}</option>`).join("")}
          </select>
          <button class="btn btn-primary" type="submit">إنشاء القائمة</button></form></details>` +
      (sent.length ? `<div class="mx-section-head">اتبعت قبل كده</div>` + sent.slice(-5).reverse().map((s, i) => {
        const o = typeof s === "object" ? s : { text: s };
        return `<div class="card" style="margin:0 16px 10px;line-height:1.8">📢 ${esc(first(o.text, ""))}
          <span class="muted small" style="display:block">${esc(first(o.time, o.at, ""))}</span></div>`;
      }).join("") : "");
  };

  /* ---------------- secret chat info ---------------- */
  NXL.screens.secretchat = () => {
    const { icon, esc, avatar } = NXL.ui, st = NXL.state.get(), mg = mgOf(st);
    const vanish = first(mg.secretVanish, "24h");
    return head(esc, icon, "🔒 محادثة خاصة",
      "وضع خاص برسائل مختفية بعد مدة تختارها، على نفس محادثتك الحقيقية.") +
      `<div class="card" style="margin:0 16px 14px;line-height:2">
         <div>⏳ رسائل بتختفي بعد مدة تختارها</div>
         <div>🔒 الوضع الخاص بيتحفظ على حسابك</div>
         <div>💬 الرسائل بتتبعت في محادثتك الحقيقية على NXL</div>
       </div>
       <div class="mx-section-head" style="padding-top:2px">مدة الاختفاء</div>
       <div class="mx-chip-row">${[["off", "مقفول"], ["1h", "ساعة"], ["24h", "٢٤ ساعة"], ["7d", "أسبوع"]]
         .map(([v, label]) => `<button class="chip ${vanish === v ? "active" : ""}" data-action="x-disappearing"
           data-v="${v}" aria-pressed="${vanish === v}">⏳ ${label}</button>`).join("")}</div>
       <div class="mx-section-head" style="padding-top:2px">ابدأ محادثة سرية مع</div>` +
      arr(NXL.users).map(u => `<div style="display:flex;align-items:center;margin:0 8px">
          <button class="mx-entity-row" style="flex:1;min-width:0" data-action="x-secret-start" data-id="${esc(u.id)}">
            <span class="avatar-ring">${avatar(u, 50)}</span>
            <span class="grow"><span class="mx-entity-title">${esc(u.username)}</span>
            <span class="mx-entity-preview">محادثة خاصة جديدة 🔒</span></span>
          </button></div>`).join("");
  };
})();
