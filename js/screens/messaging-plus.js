/* NXL messaging-plus — OVERRIDES screens.messages + screens.chat (load AFTER messages.js).
   Rich chat experience: folders, pinned/archived/muted, swipe-to-reply + long-press hooks
   (chat-fx.js binds .msg-bubble and fires nxl-swipe-reply / nxl-longpress), reactions,
   typing dots, voice waveform, seen ticks, themes, sticker/GIF/emoji picker, polls,
   reply/forward/edit/delete/star/pin, search-in-chat, disappearing, scheduled,
   couple effects (hearts, love note, streak flame, shared mood).
   ALL buttons use data-action="x-..." (wired by the integrator). Demo-labeled, no backend.
   Defensive: works if NXL.megaData / st.mega fields are missing. */
window.NXL = window.NXL || {};
NXL.screens = NXL.screens || {};

(() => {
  const arr = v => (Array.isArray(v) ? v : []);
  const obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const mega = () => obj(window.NXL && NXL.megaData);
  const mgOf = st => obj(st && st.mega);
  const fmt = n => (Number(n) || 0).toLocaleString("ar-EG");
  const first = (...vals) => { const f = vals.find(v => v !== undefined && v !== null && v !== "");
    return f === undefined ? vals[vals.length - 1] : f; };

  /* ---------- normalize DM / group / channel into one chat-row shape ---------- */
  function allChats(st) {
    const mg = mgOf(st), md = mega();
    const rows = [];
    arr(NXL.messages).forEach(m => {
      const u = (NXL.userById ? NXL.userById(m.user) : null) || {};
      rows.push({ id: m.id, kind: "dm", raw: m, user: u,
        title: first(u.username, u.name, "محادثة"), name: first(u.name, u.username, ""),
        preview: first(m.preview, ""), time: first(m.time, ""), unread: m.unread || 0,
        hue: u.hue ?? 335, initial: first(u.initial, "؟"), verified: !!u.verified });
    });
    arr(md.groups).forEach(g => rows.push({ id: g.id, kind: "group", raw: g,
      title: first(g.name, g.title, "مجموعة"), name: first(g.name, ""),
      preview: first(g.lastMsg, g.preview, g.desc, ""), time: first(g.time, ""),
      unread: g.unread || 0, hue: g.hue ?? 335, initial: first(g.emoji, g.initial, "👥"),
      verified: !!g.verified, members: g.members }));
    arr(md.channels).forEach(c => rows.push({ id: c.id, kind: "channel", raw: c,
      title: first(c.name, c.title, "قناة"), name: first(c.name, ""),
      preview: first(c.lastMsg, c.preview, arr(c.posts)[0] && arr(c.posts)[0].text, c.desc, ""),
      time: first(c.time, arr(c.posts)[0] && arr(c.posts)[0].time, ""),
      unread: c.unread || 0, hue: c.hue ?? 20, initial: first(c.emoji, c.initial, "📣"),
      verified: !!c.verified, members: c.subscribers }));
    rows.forEach(r => {
      r.pinned   = first(obj(mg.pinned)[r.id],   r.raw.pinned,   false);
      r.archived = first(obj(mg.archived)[r.id], r.raw.archived, false);
      r.muted    = first(obj(mg.muted)[r.id],    r.raw.muted,    false);
      r.typing   = obj(mg.typing)[r.id];
    });
    return rows;
  }
  function folderMatch(r, folder) {
    const f = String(folder || "الكل");
    if (f.includes("مؤرشف")) return !!r.archived;
    if (r.archived) return false;
    if (f.includes("غير مقروء")) return (r.unread || 0) > 0;
    if (f.includes("مجموع")) return r.kind === "group";
    if (f.includes("قنوات")) return r.kind === "channel";
    if (f.includes("مفضل")) return !!r.pinned;
    return true; /* الكل */
  }
  const typingOn = (mg, chat) => {
    if (chat.kind === "channel") return false;
    const t = mg.typing;
    if (t === false) return false;
    if (t && typeof t === "object") return t[chat.id] !== false;
    return true; /* demo preview: show typing unless integrator turned it off */
  };

  /* ============================ messages list ============================ */
  NXL.screens.messages = () => {
    const { icon, esc, avatar } = NXL.ui, st = NXL.state.get(), mg = mgOf(st), md = mega();
    const folders = arr(md.folders).length ? arr(md.folders)
      : ["الكل", "غير مقروء", "مجموعات", "قنوات", "مؤرشفة"];
    const activeFolder = first(mg.folder, mg.activeFolder,
      typeof mg.folders === "string" ? mg.folders : null, folders[0]);
    const q = String(first(mg.chatSearch, mg.search, "")).trim();
    const chats = allChats(st);
    const countFor = f => chats.filter(r => folderMatch(r, f)).length;
    let rows = chats.filter(r => folderMatch(r, activeFolder));
    if (q) rows = rows.filter(r =>
      (r.title + " " + r.preview + " " + (r.raw.handle || "")).includes(q));
    rows = rows.map((r, i) => [r, i])
      .sort((a, b) => (b[0].pinned ? 1 : 0) - (a[0].pinned ? 1 : 0) || a[1] - b[1])
      .map(x => x[0]);

    const tiles = [
      ["calls", "📞", "مكالمات", "سجل واتصال"], ["status", "⭕", "حالة", "قصص وحالة"],
      ["channels", "📣", "قنوات", "بث وتحديثات"], ["communities", "💞", "مجتمعات", "اهتمامات مشتركة"],
      ["bots", "🤖", "بوتات", "تطبيقات مصغرة"], ["saved", "🔖", "محفوظة", "رسائل وملاحظات"]
    ].map(([v, e, label, sub]) => `
      <button class="mx-hub-tile" data-action="x-hub" data-v="${v}">
        <span class="mx-hub-icon">${e}</span><span class="mx-hub-label">${label}</span>
        <span class="mx-hub-sub">${sub}</span></button>`).join("");

    const notes = [...arr(mg.notes), ...arr(md.notes)].slice(0, 8);
    const notesRow = notes.length ? `<div class="mx-notes-row" style="display:flex;gap:14px;overflow-x:auto;padding:6px 16px 12px;scrollbar-width:none">
      ${notes.map(n => {
        const o = typeof n === "object" ? n : { text: n };
        const u = o.userId && o.userId !== "me" && NXL.userById ? NXL.userById(o.userId) : null;
        return `<button class="mx-note" data-action="x-note" data-id="${esc(first(o.id, o.userId, ""))}"
          data-v="${esc(first(o.userId, ""))}" style="flex:none;display:flex;flex-direction:column;align-items:center;gap:5px;max-width:92px">
          <span class="mx-note-bubble" style="background:var(--surface2);border:1px solid var(--border);border-radius:14px;padding:6px 9px;font-size:.72rem;line-height:1.5">${esc(first(o.text, ""))}</span>
          ${avatar(u || { initial: o.userId === "me" ? "M" : "؟", hue: o.hue ?? 335 }, 46)}
          <span class="muted" style="font-size:.7rem">${esc(u ? u.username : "ملاحظتك")}</span></button>`;
      }).join("")}</div>` : "";

    const rowHtml = r => `
      <div class="${r.pinned ? "mx-row-pinned" : ""} ${r.archived ? "mx-row-archived" : ""} ${r.muted ? "mx-row-muted" : ""}"
           style="display:flex;align-items:center;margin:0 8px">
        <button class="mx-entity-row" style="flex:1;min-width:0" data-action="x-open-chat" data-id="${esc(r.id)}" data-v="${r.kind}">
          <span class="avatar-ring">${avatar({ initial: r.initial, hue: r.hue }, 52)}</span>
          <span class="grow">
            <span class="mx-entity-title">${esc(r.title)}
              ${r.verified ? '<span class="mx-verified" title="موثّقة">✔</span>' : ""}
              <span class="mx-row-badges">
                ${r.pinned ? '<span class="mx-badge-pin" title="مثبتة">📌</span>' : ""}
                ${r.muted ? '<span class="mx-badge-mute" title="مكتومة">🔇</span>' : ""}
                ${r.archived ? '<span class="mx-badge-archive" title="مؤرشفة">🗄️</span>' : ""}
              </span></span>
            ${r.typing
              ? `<span class="mx-typing">بيكتب… <span class="mx-typing-dots"><i></i><i></i><i></i></span></span>`
              : `<span class="mx-entity-preview">${r.kind === "group" ? "👥 " : r.kind === "channel" ? "📣 " : ""}${esc(r.preview)}</span>`}
          </span>
          <span class="mx-entity-meta">
            <span class="mx-entity-time">${esc(r.time)}</span>
            ${r.unread ? `<span class="mx-unread ${r.muted ? "muted-badge" : ""}">${fmt(r.unread)}</span>` : ""}
          </span>
        </button>
        <button class="icon-btn" data-action="x-chat-menu" data-id="${esc(r.id)}" data-v="${r.kind}"
          aria-label="خيارات المحادثة" title="تثبيت / كتم / أرشفة">⋯</button>
      </div>`;

    const scheduled = arr(mg.scheduled);
    return `
    <div class="mx-section-head">الرسائل <span class="demo-tag">تجريبي</span><span class="spacer"></span>
      <button class="icon-btn" data-action="x-hub" data-v="secretchat" aria-label="محادثة سرية" title="محادثة سرية">🔒</button>
      <button class="icon-btn" data-action="x-new-chat" aria-label="محادثة جديدة" title="محادثة جديدة">✏️</button></div>
    <div class="mx-chat-search">${icon("search")}
      <input id="x-chat-search" type="search" placeholder="ابحث في المحادثات…" autocomplete="off" value="${esc(q)}">
      ${q ? `<button class="mx-search-clear" data-action="x-chat-search-clear" aria-label="مسح البحث">✕</button>` : ""}
    </div>
    ${notesRow}
    <div class="mx-hub-grid">${tiles}</div>
    ${scheduled.length ? `<button class="list-row" data-action="x-scheduled-list">
      <span style="font-size:1.2rem">🕐</span><span class="grow"><span class="bold" style="display:block">رسائل مجدولة</span>
      <span class="muted small">${fmt(scheduled.length)} رسالة مستنية معادها (تجريبي)</span></span><span>‹</span></button>` : ""}
    <div class="mx-folders" role="tablist" aria-label="مجلدات المحادثات">
      ${folders.map(f => `<button class="mx-folder-chip ${f === activeFolder ? "active" : ""}" role="tab"
        aria-selected="${f === activeFolder}" data-action="x-folder" data-v="${esc(f)}">${esc(f)}
        <span class="mx-folder-count">${fmt(countFor(f))}</span></button>`).join("")}
    </div>
    ${rows.length ? rows.map(rowHtml).join("") : `
      <div class="empty">مفيش محادثات هنا ${q ? `لـ «${esc(q)}»` : ""} 🌙<br>
        <button class="btn btn-primary" style="margin-top:14px" data-action="x-folder" data-v="${esc(folders[0])}">عرض الكل</button>
        <button class="btn" style="margin-top:14px" data-action="x-new-chat">محادثة جديدة</button></div>`}
    <div class="mx-demo-note" style="margin-top:14px">معاينة تجريبية — المحادثات والمجموعات والقنوات بيانات عرض،
      والتثبيت والكتم والأرشفة بيتحفظوا محليًا لحد ما يتوصل الباك إند.</div>`;
  };

  /* ============================ chat screen ============================ */
  const waveBars = seed => {
    let h = 7; const s = String(seed || "voice");
    for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 997;
    return Array.from({ length: 26 }, (_, i) => {
      h = (h * 37 + i * 13) % 997;
      const pct = 22 + (h % 74);
      return `<i style="--h:${pct}%;height:${pct}%" class="${i < 8 ? "played" : ""}"></i>`;
    }).join("");
  };
  const highlight = (esc, text, q) => {
    const safe = esc(text);
    if (!q) return safe;
    const pat = esc(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    try { return safe.replace(new RegExp("(" + pat + ")", "gi"), "<mark>$1</mark>"); }
    catch (e) { return safe; }
  };
  function reactionList(mg, msg) {
    const out = new Map();
    const add = (emoji, count, mine) => {
      if (!emoji) return;
      const cur = out.get(emoji) || { emoji, count: 0, mine: false };
      cur.count += count || 0; cur.mine = cur.mine || !!mine; out.set(emoji, cur);
    };
    const data = obj(msg.reactions);
    Object.keys(data).forEach(e => add(e, Number(data[e]) || 1, false));
    const mine = obj(mg.reactions)[msg.id];
    if (typeof mine === "string") add(mine, 1, true);
    else if (Array.isArray(mine)) mine.forEach(e =>
      add(typeof e === "object" ? e.emoji : e, 1, true));
    else if (mine && typeof mine === "object")
      Object.keys(mine).forEach(e => { if (mine[e]) add(e, 1, true); });
    return [...out.values()];
  }
  function chatMessages(st, chat) {
    const mg = mgOf(st), raw = chat.raw || {};
    let list = arr(first(raw.chat, raw.messages, raw.posts, null)).slice();
    if (!list.length && chat.kind === "group") {
      const members = arr(raw.memberIds).map(id => NXL.userById && NXL.userById(id)).filter(Boolean);
      const who = i => members[i % Math.max(members.length, 1)] || {};
      list = [
        { me: false, author: who(0).name, text: first(raw.lastMsg, "أهلًا بيكم هنا ❤️").replace(/^[^:：]+[:：]\s*/, "") },
        { me: true, text: "أنا جاي أكيد 🙌" },
        ...arr(raw.topics).slice(0, 2).map((t, i) => ({ me: false, author: who(i + 1).name,
          text: `${t.emoji || "💬"} ${t.name}: ${t.preview || ""}` }))
      ];
    }
    const extra = [...arr(obj(st.chatExtra)[chat.id]), ...arr(obj(mg.chatExtra)[chat.id])];
    return [...list, ...extra].map((m, i) => {
      const o = typeof m === "object" && m ? m : { text: String(m ?? "") };
      return { ...o, id: first(o.id, `${chat.id}:${i}`),
        text: first(o.text, o.body, ""), me: !!o.me,
        kind: first(o.kind, o.type, o.voice ? "voice" : o.poll ? "poll" : o.sticker ? "sticker" : "text") };
    });
  }

  NXL.screens.chat = (id) => {
    const { icon, esc, avatar, media } = NXL.ui, st = NXL.state.get(), mg = mgOf(st), md = mega();
    const chats = allChats(st);
    const chat = chats.find(c => c.id === id) || chats[0] ||
      { id: id || "demo", kind: "dm", raw: {}, title: "محادثة", name: "", hue: 335, initial: "؟" };
    const themeRaw = typeof mg.chatTheme === "object" && mg.chatTheme
      ? first(mg.chatTheme.name, mg.chatTheme.id, "وردي") : first(mg.chatTheme, "وردي");
    const theme = String(themeRaw).trim().replace(/\s+/g, "-") || "وردي";
    const secret = !!obj(mg.secret)[chat.id];
    const disappearing = obj(mg.disappearing)[chat.id];
    const findQ = String(first(mg.chatFind, mg.findQuery, "")).trim();
    const streak = (st.couple && st.couple.streak) || 0;
    const moodRaw = mg.moodShare;
    const mood = typeof moodRaw === "object" && moodRaw
      ? first(moodRaw.label, moodRaw.mood, moodRaw.text, "")
      : first(moodRaw, st.surprises && st.surprises.mood, "");
    const isTyping = typingOn(mg, chat);

    /* ---- messages + clearly-labeled demo voice/poll if the data has none ---- */
    const msgs = chatMessages(st, chat);
    if (!msgs.some(m => m.kind === "voice"))
      msgs.push({ id: `demo-voice-${chat.id}`, kind: "voice", me: false, duration: "0:42",
        time: "الآن", demo: true, text: "" });
    if (!msgs.some(m => m.kind === "poll")) {
      const tpl = arr(md.pollTemplates)[0] ||
        { question: "نخرج فين الجمعة؟", options: ["كورنيش 🌊", "كافيه ☕", "سينما 🎬"] };
      msgs.push({ id: `demo-poll-${chat.id}`, kind: "poll", me: false, demo: true, text: "",
        poll: { id: first(tpl.id, `demo-poll-${chat.id}`), question: tpl.question,
          options: arr(tpl.options).map((o, i) => typeof o === "object" ? o
            : { text: o, votes: [12, 8, 5, 3][i] || 1 }) } });
    }
    const byId = {};
    msgs.forEach(m => { byId[m.id] = m; });
    const pinnedMsg = msgs.find(m => obj(mg.pinned)[m.id]);
    const foundCount = findQ ? msgs.filter(m => String(m.text).includes(findQ)).length : 0;

    const pollHtml = m => {
      const p = obj(m.poll), pollId = first(p.id, m.id);
      const opts = arr(p.options).map((o, i) =>
        typeof o === "object" ? { text: first(o.text, o.label, ""), votes: o.votes || 0, key: first(o.id, i) }
                               : { text: o, votes: 0, key: i });
      let vote = obj(mg.pollVotes)[pollId];
      if (vote && typeof vote === "object") vote = first(vote.option, vote.index, vote.id);
      const votedIdx = opts.findIndex((o, i) => String(vote) === String(o.key) || Number(vote) === i);
      const counts = opts.map((o, i) => o.votes + (i === votedIdx ? 1 : 0));
      const total = counts.reduce((a, b) => a + b, 0);
      const winner = counts.indexOf(Math.max(...counts, 0));
      return `<div class="mx-poll">
        <div class="mx-poll-q">📊 ${esc(first(p.question, m.text, "استطلاع"))}
          ${m.demo ? '<span class="demo-tag">تجريبي</span>' : ""}</div>
        ${opts.map((o, i) => {
          const pct = total ? Math.round(counts[i] * 100 / total) : 0;
          return `<button class="mx-poll-opt ${i === votedIdx ? "voted" : ""} ${total && i === winner ? "winner" : ""}"
            data-action="x-poll-vote" data-id="${esc(pollId)}" data-v="${esc(o.key)}" aria-pressed="${i === votedIdx}">
            <span class="mx-poll-bar poll-bar-fill" style="width:${pct}%"></span>
            <span class="grow">${i === votedIdx ? "✔ " : ""}${esc(o.text)}</span>
            <span class="mx-poll-pct">${fmt(pct)}٪ · ${fmt(counts[i])}</span></button>`;
        }).join("")}
        <div class="mx-poll-meta">${fmt(total)} صوت${votedIdx >= 0 ? " · صوّتّ، دوس تاني للتغيير" : " · دوس للتصويت"}</div>
      </div>`;
    };

    const bubbleHtml = m => {
      const deleted = !!obj(mg.deleted)[m.id];
      const editedVal = obj(mg.edited)[m.id];
      const text = typeof editedVal === "string" ? editedVal : m.text;
      const starred = !!obj(mg.starred)[m.id];
      const pinned = !!obj(mg.pinned)[m.id];
      const found = !!findQ && String(text).includes(findQ);
      const quote = m.quote || (m.replyTo ? byId[m.replyTo] : null);
      const reactions = deleted ? [] : reactionList(mg, m);
      const seen = m.seen !== false && m.status !== "sent" && m.status !== "delivered";
      let body = "";
      if (deleted) body = `<span class="muted" style="font-style:italic">🚫 اتحذفت الرسالة</span>`;
      else if (m.kind === "voice") body = `<span class="mx-voice">
          <button class="mx-voice-play" data-action="x-voice-play" data-id="${esc(m.id)}"
            aria-label="تشغيل الرسالة الصوتية (محاكاة)">▶</button>
          <span class="mx-wave voice-wave" aria-hidden="true">${waveBars(m.id)}</span>
          <span class="mx-voice-time">${esc(first(m.duration, "0:30"))}</span>
          <button class="mx-voice-speed" data-action="x-voice-speed" data-id="${esc(m.id)}">1x</button>
          <span class="demo-tag">محاكاة</span></span>`;
      else if (m.kind === "poll") body = pollHtml(m);
      else if (m.kind === "sticker") body = `<span style="font-size:2.6rem;line-height:1.2">${esc(first(m.sticker, text))}</span>`;
      else body = highlight(esc, text, findQ);
      const quoteHtml = quote && !deleted ? `<span class="mx-quote">
          <span class="mx-quote-author">↩ ${esc(first(quote.author, quote.me ? "أنت" : chat.name, chat.title))}</span>
          <span class="mx-quote-text">${esc(first(quote.text, "رسالة"))}</span></span>` : "";
      const meta = `<span class="mx-msg-meta">${m.author && !m.me ? esc(m.author) + " · " : ""}${esc(first(m.time, ""))}
        ${editedVal ? " · معدّلة" : ""}${starred ? " ⭐" : ""}${pinned ? " 📌" : ""}
        ${m.me && !deleted ? `<span class="ticks mx-receipt ${seen ? "read seen" : "delivered"}"
          title="${seen ? "اتشافت" : "وصلت"}">${seen ? "✓✓" : "✓"}</span>` : ""}</span>`;
      const picker = !deleted && mg.reactTo === m.id ? `<div class="mx-reaction-picker" role="group" aria-label="اختر تفاعل">
          ${arr(md.reactions).concat(arr(md.reactions).length ? [] : ["❤️", "😂", "😮", "😢", "🔥", "👏"])
            .map(e => `<button data-action="x-react" data-id="${esc(m.id)}" data-v="${esc(e)}" aria-label="تفاعل ${esc(e)}">${esc(e)}</button>`).join("")}
        </div>` : "";
      return `<div class="x-msg-wrap" style="display:flex;flex-direction:column;gap:3px;max-width:84%;
          align-self:${m.me ? "flex-start" : "flex-end"};align-items:${m.me ? "flex-start" : "flex-end"}">
        <div class="bubble ${m.me ? "me" : "them"} msg-bubble ${pinned ? "pinned" : ""} ${starred ? "starred" : ""} ${found ? "found x-find-hit" : ""}"
             data-msg-id="${esc(m.id)}" data-chat-id="${esc(chat.id)}"
             data-swipe="reply" data-longpress="x-msg-menu" title="اسحب للرد · دوس مطولًا للخيارات">
          <span class="swipe-hint" aria-hidden="true">↩️</span>
          ${quoteHtml}${body} ${meta}
        </div>
        <div class="mx-reactions reactions-burst reaction-row" data-reactions-for="${esc(m.id)}">
          ${reactions.map(r => `<button class="mx-reaction ${r.mine ? "active" : ""}" data-action="x-react"
            data-id="${esc(m.id)}" data-v="${esc(r.emoji)}" aria-pressed="${r.mine}">${esc(r.emoji)}
            <span class="mx-reaction-count">${fmt(r.count)}</span></button>`).join("")}
        </div>
        ${picker}
        <div style="display:flex;gap:2px" role="group" aria-label="إجراءات الرسالة">
          <button class="muted" style="padding:2px 7px" data-action="x-reply" data-id="${esc(m.id)}" data-v="${esc(chat.id)}" aria-label="رد" title="رد">↩</button>
          <button class="muted" style="padding:2px 7px" data-action="x-react" data-id="${esc(m.id)}" data-v="❤️" aria-label="تفاعل بقلب" title="تفاعل">❤️</button>
          <button class="muted" style="padding:2px 7px" data-action="x-forward" data-id="${esc(m.id)}" data-v="${esc(chat.id)}" aria-label="تحويل" title="تحويل">⤴</button>
          <button class="muted" style="padding:2px 7px" data-action="x-star" data-id="${esc(m.id)}" aria-label="نجمة" title="حفظ بنجمة">${starred ? "⭐" : "☆"}</button>
          <button class="muted" style="padding:2px 7px" data-action="x-msg-menu" data-id="${esc(m.id)}" data-v="${esc(chat.id)}" aria-label="خيارات الرسالة" title="رد / تفاعل / تحويل / تعديل / حذف / نجمة / تثبيت">⋯</button>
        </div>
      </div>`;
    };

    /* ---- reply / edit / forward bars ---- */
    const replyRaw = mg.replyTo;
    const replyMsg = replyRaw ? (typeof replyRaw === "object"
      ? first(byId[replyRaw.id], replyRaw) : byId[replyRaw]) : null;
    const editRaw = first(mg.editing, mg.editId, null);
    const fwdRaw = first(mg.forwarding, mg.forwardId, null);
    const bar = (label, text, action) => `<div class="quote-bar mx-reply-bar" style="margin-top:8px">
      <span class="grow" style="flex:1;min-width:0"><b>${label}</b>
      <span class="muted" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(text)}</span></span>
      <button class="mx-search-clear" data-action="${action}" aria-label="إلغاء">✕</button></div>`;

    /* ---- emoji / sticker / GIF picker (visible unless pickerOpen === false) ---- */
    const pickerTab = first(mg.pickerTab, "stickers");
    const packs = arr(md.stickers).length ? arr(md.stickers)
      : [{ id: "sp-demo", pack: "حب وقلوب", items: ["❤️", "💞", "🥰", "😍", "💋", "🫶", "💌", "🌹"] }];
    const activePack = packs.find(p => p.id === mg.stickerPack) || packs[0];
    const pickerBody =
      pickerTab === "emoji" ? `<div class="sticker-grid" style="padding:4px 16px 12px">
          ${["😀", "😂", "🥰", "😍", "🥹", "😉", "🙈", "🔥", "❤️", "💞", "👏", "🎉"]
            .map(e => `<button data-action="x-emoji-send" data-id="${esc(chat.id)}" data-v="${e}" aria-label="إيموجي ${e}">${e}</button>`).join("")}</div>`
      : pickerTab === "gif" ? `<div class="mx-gif-grid">
          ${(arr(md.gifLabels).length ? arr(md.gifLabels) : ["عناق", "ضحك", "قلوب", "تصفيق"]).slice(0, 6)
            .map((g, i) => `<button class="mx-gif" data-action="x-gif-send" data-id="${esc(chat.id)}" data-v="${esc(g)}"
              style="background:linear-gradient(150deg,hsl(${(chat.hue + i * 47) % 360} 85% 52%),hsl(${(chat.hue + i * 47 + 55) % 360} 88% 42%))">${esc(g)}</button>`).join("")}</div>`
      : `<div class="mx-chip-row">${packs.map(p => `<button class="chip ${p.id === activePack.id ? "active" : ""}"
            data-action="x-sticker-pack" data-v="${esc(p.id)}">${esc(first(p.pack, p.name, "ملصقات"))}</button>`).join("")}</div>
         <div class="mx-sticker-grid">${arr(activePack.items).map(s =>
            `<button class="mx-sticker ${String(s).length > 3 ? "text-sticker" : ""}" data-action="x-sticker-send"
              data-id="${esc(chat.id)}" data-v="${esc(s)}" aria-label="ملصق ${esc(s)}">${esc(s)}</button>`).join("")}</div>`;
    const picker = mg.pickerOpen === false ? "" : `<section aria-label="منتقي الملصقات" style="margin-top:6px">
      <div class="mx-chip-row" role="tablist" aria-label="نوع المنتقي">
        ${[["emoji", "😀 إيموجي"], ["stickers", "💞 ملصقات"], ["gif", "🎞️ GIF"]].map(([v, label]) =>
          `<button class="chip ${pickerTab === v ? "active" : ""}" role="tab" aria-selected="${pickerTab === v}"
            data-action="x-picker-tab" data-v="${v}">${label}</button>`).join("")}
        <span class="demo-tag" style="align-self:center">تجريبي</span></div>
      ${pickerBody}</section>`;

    const scheduledHere = arr(mg.scheduled).filter(s =>
      !s || typeof s !== "object" || !first(s.chatId, s.chat, null) || first(s.chatId, s.chat) === chat.id);
    const loveNote = typeof mg.loveNote === "object" && mg.loveNote
      ? first(mg.loveNote.text, "") : first(mg.loveNote, obj(mg.loveNotes)[chat.id], "");
    const subtitle = isTyping
      ? `<span class="mx-typing">${esc(chat.name || "حد")} بيكتب… <span class="mx-typing-dots"><i></i><i></i><i></i></span></span>`
      : secret ? "🔒 محادثة سرية (تجريبي)"
      : chat.kind === "group" ? `👥 ${fmt(chat.members)} عضو`
      : chat.kind === "channel" ? `📣 ${fmt(chat.members)} مشترك`
      : "نشط الآن";

    const tool = (action, emoji, label, active, v) =>
      `<button class="chip ${active ? "active" : ""}" data-action="${action}" data-id="${esc(chat.id)}"
        ${v !== undefined ? `data-v="${esc(v)}"` : ""} aria-pressed="${!!active}">${emoji} ${label}</button>`;

    return `<div class="x-chat chat-theme-${esc(theme)} x-wallpaper-${esc(theme)}"
        data-theme="${esc(theme)}" data-chat-id="${esc(chat.id)}" data-kind="${chat.kind}">
      <div class="hearts-burst x-hearts-burst" aria-hidden="true"></div>
      <div class="chat-head">
        <button class="icon-btn" data-action="x-back" data-v="messages" aria-label="رجوع">${icon("back")}</button>
        <button data-action="x-contact" data-id="${esc(chat.id)}" data-v="${chat.kind}"
          style="display:flex;align-items:center;gap:11px;flex:1;min-width:0;text-align:start" aria-label="معلومات جهة الاتصال">
          ${avatar({ initial: chat.initial, hue: chat.hue }, 42)}
          <span style="min-width:0"><span class="bold" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
            ${esc(chat.title)} ${chat.verified ? '<span class="mx-verified">✔</span>' : ""}</span>
          <span class="muted small">${subtitle}</span></span>
        </button>
        <button class="streak-flame" data-action="x-streak" data-id="${esc(chat.id)}"
          title="سلسلة أيامكم مع بعض" aria-label="سلسلة الأيام">🔥 ${fmt(streak)}</button>
        <button class="icon-btn" data-action="x-call" data-id="${esc(chat.id)}" data-v="audio" aria-label="مكالمة صوتية (محاكاة)">📞</button>
        <button class="icon-btn" data-action="x-call" data-id="${esc(chat.id)}" data-v="video" aria-label="مكالمة فيديو (محاكاة)">🎥</button>
        <button class="icon-btn" data-action="x-chat-menu" data-id="${esc(chat.id)}" data-v="${chat.kind}" aria-label="خيارات المحادثة">⋯</button>
      </div>

      <div style="display:flex;gap:8px;align-items:center;padding:10px 16px 2px;flex-wrap:wrap">
        <button class="mood-chip" data-action="x-mood-share" data-id="${esc(chat.id)}"
          title="مزاج مشترك بينكم">${mood ? `🌡️ مزاجي: ${esc(mood)}` : "🌡️ شارك مزاجك"}</button>
        ${secret ? '<span class="mx-mini-chip">🔒 سرية</span>' : ""}
        ${disappearing ? `<span class="mx-mini-chip">⏳ بتختفي: ${esc(disappearing === true ? "مفعّلة" : disappearing)}</span>` : ""}
        <span class="mx-mini-chip">🎨 الثيم: ${esc(theme)}</span>
        <span class="demo-tag">تجريبي</span>
      </div>

      <div class="mx-chat-search" style="margin-top:8px">${icon("search")}
        <input id="x-chat-find" type="search" placeholder="ابحث جوه المحادثة…" autocomplete="off" value="${esc(findQ)}">
        ${findQ ? `<span class="mx-mini-chip">${fmt(foundCount)} نتيجة</span>
          <button class="mx-search-clear" data-action="x-chat-find-clear" aria-label="مسح البحث في المحادثة">✕</button>` : ""}
      </div>

      ${pinnedMsg ? `<button class="list-row" data-action="x-pinned-msg" data-id="${esc(pinnedMsg.id)}" data-v="${esc(chat.id)}">
        <span>📌</span><span class="grow"><span class="bold" style="display:block">رسالة مثبتة</span>
        <span class="muted small">${esc(first(pinnedMsg.text, "رسالة"))}</span></span></button>` : ""}
      ${loveNote ? `<div class="card" style="margin:10px 16px 0;background:var(--grad-soft)">
        <div class="bold">💌 رسالة حب</div><div style="line-height:1.8;margin-top:4px">${esc(loveNote)}</div></div>` : ""}
      ${scheduledHere.length ? `<div style="margin:10px 16px 0">
        ${scheduledHere.map((s, i) => { const o = typeof s === "object" ? s : { text: s };
          const sid = first(o.id, `sched-${i}`);
          return `<div class="mx-reply-bar" style="margin:0 0 8px"><span>🕐</span>
            <span class="grow" style="flex:1;min-width:0"><b>مجدولة ${esc(first(o.at, o.time, ""))}</b>
            <span class="muted" style="display:block">${esc(first(o.text, ""))}</span></span>
            <button class="btn" data-action="x-schedule-send" data-id="${esc(sid)}" data-v="${esc(chat.id)}">ابعت دلوقتي</button>
            <button class="mx-search-clear" data-action="x-schedule-cancel" data-id="${esc(sid)}" aria-label="إلغاء الجدولة">✕</button></div>`;
        }).join("")}</div>` : ""}

      <div class="bubbles" id="bubbles">
        ${msgs.map(bubbleHtml).join("")}
        ${isTyping ? `<div class="typing mx-typing-bubble" aria-label="بيكتب الآن"><i></i><i></i><i></i></div>` : ""}
      </div>

      ${picker}
      ${replyMsg ? bar("↩ الرد على:", first(replyMsg.text, "رسالة"), "x-reply-cancel") : ""}
      ${editRaw ? bar("✏️ تعديل الرسالة:", first(byId[editRaw] && byId[editRaw].text, ""), "x-edit-cancel") : ""}
      ${fwdRaw ? bar("⤴ تحويل الرسالة:", first(byId[fwdRaw] && byId[fwdRaw].text, "اختار محادثة"), "x-forward-cancel") : ""}

      <div style="display:flex;gap:8px;overflow-x:auto;padding:10px 16px 2px;scrollbar-width:none" role="toolbar" aria-label="أدوات المحادثة">
        ${tool("x-attach", "📎", "إرفاق")}
        ${tool("x-stickers", "😀", "ملصقات", mg.pickerOpen !== false)}
        ${tool("x-voice-record", "🎙️", "صوت")}
        ${tool("x-schedule", "🕐", "جدولة")}
        ${tool("x-poll", "📊", "استطلاع")}
        ${tool("x-disappearing", "⏳", "مختفية", !!disappearing, disappearing || "")}
        ${tool("x-secret", "🔒", "سرية", secret)}
        ${tool("x-chat-theme", "🎨", "الثيم: " + theme, false, theme)}
        ${tool("x-ai-reply", "✨", "اقترح رد")}
        ${tool("x-hearts", "💗", "قلوب")}
        ${tool("x-love-note-chat", "💌", "رسالة حب")}
        ${tool("x-contact", "ℹ️", "معلومات", false, chat.kind)}
      </div>

      <details style="margin:8px 16px 0"><summary class="bold" style="cursor:pointer">📊 استطلاع جديد · 🕐 جدولة رسالة</summary>
        <form id="x-poll-form" data-id="${esc(chat.id)}" style="display:grid;gap:8px;margin-top:10px">
          <input class="input" id="x-poll-question" name="question" placeholder="سؤال الاستطلاع…" required>
          <input class="input" id="x-poll-opt1" name="opt1" placeholder="اختيار ١" required>
          <input class="input" id="x-poll-opt2" name="opt2" placeholder="اختيار ٢" required>
          <input class="input" id="x-poll-opt3" name="opt3" placeholder="اختيار ٣ (اختياري)">
          <button class="btn btn-primary" type="submit" data-action="x-poll-create" data-id="${esc(chat.id)}">إنشاء الاستطلاع</button>
        </form>
        <form id="x-schedule-form" data-id="${esc(chat.id)}" style="display:grid;gap:8px;margin-top:14px">
          <input class="input" id="x-schedule-input" name="text" placeholder="نص الرسالة المجدولة…" required>
          <input class="input" id="x-schedule-at" name="at" type="datetime-local" required>
          <button class="btn" type="submit" data-action="x-schedule-add" data-id="${esc(chat.id)}">جدولة الرسالة</button>
        </form>
      </details>

      <form class="composer" id="x-chat-form" data-id="${esc(chat.id)}">
        <input class="input" id="x-chat-input" name="text" autocomplete="off" style="flex:1"
          placeholder="${secret ? "رسالة سرية… 🔒" : disappearing ? "رسالة هتختفي… ⏳" : "اكتب رسالة…"}"
          value="${esc(first(obj(mg.draft)[chat.id], mg.editText, ""))}">
        <button class="btn btn-primary" type="submit" data-action="x-send" data-id="${esc(chat.id)}" aria-label="إرسال">${icon("send")}</button>
      </form>
      <div class="mx-demo-note">اسحب الرسالة للرد، ودوس مطولًا أو ⋯ للخيارات. المكالمات والصوت محاكاة تجريبية —
        السرية والاختفاء معاينة واجهة لحد ما يتوصل الباك إند والتشفير الحقيقي.</div>
    </div>`;
  };
})();
