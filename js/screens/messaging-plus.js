/* NXL messaging-plus — OVERRIDES screens.messages + screens.chat (load AFTER messages.js).
   Rich chat experience: folders, pinned/archived/muted, swipe-to-reply + long-press hooks
   (chat-fx.js binds .msg-bubble and fires nxl-swipe-reply / nxl-longpress), reactions,
   typing dots, voice waveform, seen ticks, themes, sticker/GIF/emoji picker, polls,
   reply/forward/edit/delete/star/pin, search-in-chat, disappearing, scheduled,
   couple effects (hearts, love note, streak flame, shared mood).
   Real data: private_chats + users/{uid}/chats + nxl_meta groups/channels. */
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
      const author={...u,username:first(m.targetUsername,u.username),name:first(m.targetNickname,u.name),
        avatarUrl:first(m.targetAvatar,u.avatarUrl),initial:first((m.targetNickname||m.targetUsername||"")[0],u.initial,"؟")};
      rows.push({ id: m.id, kind: "dm", raw: m, user: author,
        title: first(author.username, author.name, "محادثة"), name: first(author.name, author.username, ""),
        preview: first(m.preview, ""), time: first(m.time, ""), unread: m.unread || 0,
        hue: author.hue ?? 335, initial: first(author.initial, "؟"), avatarUrl:author.avatarUrl, verified: !!author.verified });
    });
    arr(md.groups).forEach(g => rows.push({ id: g.id, kind: g.legacyRoom?"global":"group", roomId:g.roomId||"", raw: g,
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
    arr(md.communities).forEach(c => rows.push({ id:c.id, kind:"community", raw:c,
      title:first(c.name,"مجتمع"),name:first(c.name,""),preview:first(c.lastMessage,c.desc,""),
      time:first(c.time,""),unread:0,hue:c.hue??280,initial:first(c.emoji,c.initial,"💞"),verified:!!c.verified,members:c.members }));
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
    if (f.includes("مجموع")) return r.kind === "group"||r.kind==="global"||r.kind==="community";
    if (f.includes("قنوات")) return r.kind === "channel";
    if (f.includes("مفضل")) return !!r.pinned;
    return true; /* الكل */
  }
  const typingOn = (mg, chat) => !!(NXL.realData.chatTyping && NXL.realData.chatTyping[chat.id]);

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

    const notes = [...arr(md.notes)].slice(0, 8);
    const notesRow = notes.length ? `<div class="mx-notes-row" style="display:flex;gap:14px;overflow-x:auto;padding:6px 16px 12px;scrollbar-width:none">
      ${notes.map(n => {
        const o = typeof n === "object" ? n : { text: n };
        const u = o.userId && o.userId !== "me" && NXL.userById ? NXL.userById(o.userId) : null;
        return `<button class="mx-note" data-action="x-note" data-id="${esc(first(o.id, o.userId, ""))}"
          data-v="${esc(first(o.userId, ""))}" style="flex:none;display:flex;flex-direction:column;align-items:center;gap:5px;max-width:92px">
          <span class="mx-note-bubble" style="background:var(--surface2);border:1px solid var(--border);border-radius:14px;padding:6px 9px;font-size:.72rem;line-height:1.5">${esc(first(o.text, ""))}</span>
          ${avatar(u || { initial: o.userId === "me" ? (NXL.me.initial||"؟") : "؟", hue: o.hue ?? 335, avatarUrl:o.userId==="me"?NXL.me.avatarUrl:"" }, 46)}
          <span class="muted" style="font-size:.7rem">${esc(u ? u.username : NXL.me.username||"ملاحظتك")}</span></button>`;
      }).join("")}</div>` : "";

    const rowHtml = r => `
      <div class="${r.pinned ? "mx-row-pinned" : ""} ${r.archived ? "mx-row-archived" : ""} ${r.muted ? "mx-row-muted" : ""}"
           style="display:flex;align-items:center;margin:0 8px">
        <button class="mx-entity-row" style="flex:1;min-width:0" data-action="x-open-chat" data-id="${esc(r.id)}" data-v="${r.kind}">
          <span class="avatar-ring">${avatar({ initial: r.initial, hue: r.hue, avatarUrl:r.avatarUrl }, 52)}</span>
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
    <div class="mx-section-head">الرسائل<span class="spacer"></span>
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
      <span class="muted small">${fmt(scheduled.length)} رسالة مستنية معادها</span></span><span>‹</span></button>` : ""}
    <div class="mx-folders" role="tablist" aria-label="مجلدات المحادثات">
      ${folders.map(f => `<button class="mx-folder-chip ${f === activeFolder ? "active" : ""}" role="tab"
        aria-selected="${f === activeFolder}" data-action="x-folder" data-v="${esc(f)}">${esc(f)}
        <span class="mx-folder-count">${fmt(countFor(f))}</span></button>`).join("")}
    </div>
    ${rows.length ? rows.map(rowHtml).join("") : `
      <div class="empty">مفيش محادثات هنا ${q ? `لـ «${esc(q)}»` : ""} 🌙<br>
        <button class="btn btn-primary" style="margin-top:14px" data-action="x-folder" data-v="${esc(folders[0])}">عرض الكل</button>
        <button class="btn" style="margin-top:14px" data-action="x-new-chat">محادثة جديدة</button></div>`}
    <div class="mx-note-box" style="margin-top:14px">محادثاتك الحقيقية من قاعدة NXL — التثبيت والكتم والأرشفة بتتحفظ على حسابك.</div>`;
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
    Object.entries(data).forEach(([uid,e]) => { if(typeof e==="string") add(e,1,uid===NXL.me.id); else add(uid,Number(e)||1,false); });
    return [...out.values()];
  }
  function chatMessages(st, chat) {
    const mg = mgOf(st);
    let list=[];
    if(chat.kind==="dm")list=arr(NXL.realData.chatMessages&&NXL.realData.chatMessages[chat.id]).slice();
    else if(chat.kind==="global")list=arr(NXL.realData.globalMessages&&NXL.realData.globalMessages[chat.roomId]).slice();
    else if(chat.kind==="bot")list=arr(NXL.realData.botMessages&&NXL.realData.botMessages[chat.id]).slice();
    else list=arr(NXL.realData.entityMessages&&NXL.realData.entityMessages[(chat.kind==="community"?"communities":chat.kind+"s")+":"+chat.id]).slice();
    return list.map((m, i) => {
      const o = typeof m === "object" && m ? m : { text: String(m ?? "") };
      const pollVotes = o.poll && o.poll.votes ? o.poll.votes : {};
      const poll = o.poll ? {...o.poll, options:arr(o.poll.options).map((opt,idx)=>({
        text:typeof opt==="object"?(opt.text||opt.label||""):opt,
        votes:Object.values(pollVotes).filter(v=>Number(v)===idx).length,key:idx}))} : null;
      return { ...o, id: first(o.id, `${chat.id}:${i}`), poll,
        text: first(o.text, o.body, ""), me: !!o.me,
        kind: first(o.poll ? "poll" : o.audioUrl ? "voice" : o.imageUrl ? "image" : o.videoUrl?"video":o.fileUrl?"file":o.location?"location":o.contact?"contact":o.sticker?"sticker":o.gif?"gif":o.kind, o.type, "text") };
    });
  }

  NXL.screens.chat = (id) => {
    const { icon, esc, avatar, media } = NXL.ui, st = NXL.state.get(), mg = mgOf(st), md = mega();
    const chats = allChats(st);
    let chat = chats.find(c => c.id === id);
    if (!chat && id) { const u=NXL.userById(id);
      if (!u.missing) chat={id,kind:"dm",raw:{id,user:id,chat:[]},user:u,title:u.username,name:u.name,
        hue:u.hue??335,initial:u.initial,avatarUrl:u.avatarUrl,verified:!!u.verified}; }
    if(!chat&&id&&String(id).startsWith("bot:")){const bot=arr(md.bots).find(b=>b.id===String(id).slice(4));
      if(bot)chat={id:bot.id,kind:"bot",raw:bot,title:bot.name,name:bot.name,hue:bot.hue??280,initial:bot.emoji||"🤖",members:bot.members||0};}
    if (!chat) return `<div class="empty"><span class="empty-ico">💬</span>المحادثة دي مش موجودة<br>
      <button class="btn btn-primary" style="margin-top:14px" data-action="x-back" data-v="messages">رجوع للرسائل</button></div>`;
    NXL.currentChat={id:chat.id,kind:chat.kind,roomId:chat.roomId||""};
    if(NXL.backend&&NXL.backend.user){if(chat.kind==="dm")NXL.backend.ensureChat(chat.id);
      else if(["group","channel","community"].includes(chat.kind))NXL.backend.ensureEntity(chat.kind==="community"?"communities":chat.kind+"s",chat.id);
      else if(chat.kind==="bot")NXL.backend.botMessages(chat.id).catch(()=>{});}
    const themeRaw = typeof mg.chatTheme === "object" && mg.chatTheme
      ? first(mg.chatTheme.name, mg.chatTheme.id, "وردي") : first(mg.chatTheme, "وردي");
    const theme = String(themeRaw).trim().replace(/\s+/g, "-") || "وردي";
    const secret = !!obj(mg.secret)[chat.id];
    const disappearing = obj(mg.disappearing)[chat.id];
    const findQ = String(first(mg.chatFind, mg.findQuery, "")).trim();
    const streak = NXL.me.streakCount || (st.couple && st.couple.streak) || 0;
    const moodRaw = mg.moodShare;
    const mood = typeof moodRaw === "object" && moodRaw
      ? first(moodRaw.label, moodRaw.mood, moodRaw.text, "")
      : first(moodRaw, st.surprises && st.surprises.mood, "");
    const isTyping = typingOn(mg, chat);

    const msgs = chatMessages(st, chat);
    const byId = {};
    msgs.forEach(m => { byId[m.id] = m; });
    const metaPinned=chat.kind==="dm"&&NXL.realData.chatMeta&&NXL.realData.chatMeta[chat.id]&&NXL.realData.chatMeta[chat.id].pinnedMessage;
    const pinnedMsg = metaPinned?{id:metaPinned.id,text:metaPinned.text}:msgs.find(m=>chat.raw&&chat.raw.pinnedMessage&&chat.raw.pinnedMessage.id===m.id);
    const foundCount = findQ ? msgs.filter(m => String(m.text).includes(findQ)).length : 0;

    const pollHtml = m => {
      const p = obj(m.poll), pollId = first(p.id, m.id);
      const opts = arr(p.options).map((o, i) =>
        typeof o === "object" ? { text: first(o.text, o.label, ""), votes: o.votes || 0, key: first(o.id, i) }
                               : { text: o, votes: 0, key: i });
      const voteMap=obj(m.poll&&m.poll.votes);const vote=voteMap[NXL.me.id];
      const votedIdx = opts.findIndex((o, i) => String(vote) === String(o.key) || Number(vote) === i);
      const counts = opts.map(o => o.votes);
      const total = counts.reduce((a, b) => a + b, 0);
      const winner = counts.indexOf(Math.max(...counts, 0));
      return `<div class="mx-poll">
        <div class="mx-poll-q">📊 ${esc(first(p.question, m.text, "استطلاع"))}
          </div>
        ${opts.map((o, i) => {
          const pct = total ? Math.round(counts[i] * 100 / total) : 0;
          return `<button class="mx-poll-opt ${i === votedIdx ? "voted" : ""} ${total && i === winner ? "winner" : ""}"
            data-action="x-poll-vote" data-id="${esc(m.id)}" data-v="${esc(o.key)}" aria-pressed="${i === votedIdx}">
            <span class="mx-poll-bar poll-bar-fill" style="width:${pct}%"></span>
            <span class="grow">${i === votedIdx ? "✔ " : ""}${esc(o.text)}</span>
            <span class="mx-poll-pct">${fmt(pct)}٪ · ${fmt(counts[i])}</span></button>`;
        }).join("")}
        <div class="mx-poll-meta">${fmt(total)} صوت${votedIdx >= 0 ? " · صوّتّ، دوس تاني للتغيير" : " · دوس للتصويت"}</div>
      </div>`;
    };

    const bubbleHtml = m => {
      const deleted = !!m.deleted;
const editedVal=m.editedAt;const text=m.text;
      const starred = !!obj(mg.starred)[m.id];
      const pinned = !!(pinnedMsg&&pinnedMsg.id===m.id);
      const found = !!findQ && String(text).includes(findQ);
      const quote = m.quote || (m.replyTo ? byId[m.replyTo] : null);
      const reactions = deleted ? [] : reactionList(mg, m);
      const seen = !!m.read;
      let body = "";
      if (deleted) body = `<span class="muted" style="font-style:italic">🚫 اتحذفت الرسالة</span>`;
      else if (m.kind === "voice") body = `<span class="mx-voice">
          <audio controls preload="metadata" src="${esc(m.audioUrl||"")}" style="max-width:230px"></audio>
          <span class="mx-voice-time">${esc(first(m.audioDuration ? "0:"+String(m.audioDuration).padStart(2,"0") : "", m.duration, ""))}</span></span>`;
      else if (m.kind === "image") body = `<img src="${esc(m.imageUrl||"")}" alt="" style="max-width:260px;border-radius:16px;display:block">${text?`<div style="margin-top:6px">${highlight(esc,text,findQ)}</div>`:""}`;
      else if (m.kind === "poll") body = pollHtml(m);
      else if(m.kind==="video")body=`<video controls playsinline src="${esc(m.videoUrl||"")}" style="max-width:260px;border-radius:16px;display:block"></video>${text?`<div style="margin-top:6px">${highlight(esc,text,findQ)}</div>`:""}`;
      else if(m.kind==="file")body=`<a href="${esc(m.fileUrl||"#")}" download="${esc(m.fileName||"file")}" target="_blank" rel="noopener">📄 ${esc(m.fileName||"ملف")}</a>`;
      else if(m.kind==="location"&&m.location)body=`<a href="https://www.google.com/maps?q=${encodeURIComponent(m.location.lat+","+m.location.lng)}" target="_blank" rel="noopener">📍 موقع مشترك</a>`;
      else if(m.kind==="contact"&&m.contact)body=`👤 <b>${esc(m.contact.name||"جهة اتصال")}</b><br>${esc(m.contact.phone||"")}`;
      else if(m.kind==="gif")body=`<span class="mx-animated-emoji" style="font-size:3rem;display:inline-block">${esc(m.gif||text)}</span>`;
      else if (m.kind === "sticker") body = `<span style="font-size:2.6rem;line-height:1.2">${esc(first(m.sticker, text))}</span>`;
      else body = highlight(esc, text, findQ);
      const quoteHtml = quote && !deleted ? `<span class="mx-quote">
          <span class="mx-quote-author">↩ ${esc(first(quote.author, quote.me ? "أنت" : chat.name, chat.title))}</span>
          <span class="mx-quote-text">${esc(first(quote.text, "رسالة"))}</span></span>` : "";
      const meta = `<span class="mx-msg-meta">${m.senderName && !m.me ? esc(m.senderName) + " · " : ""}${esc(first(m.time, ""))}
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
      : [{ id: "sp-love", pack: "حب وقلوب", items: ["❤️", "💞", "🥰", "😍", "💋", "🫶", "💌", "🌹"] }];
    const activePack = packs.find(p => p.id === mg.stickerPack) || packs[0];
    const pickerBody =
      pickerTab === "emoji" ? `<div class="sticker-grid" style="padding:4px 16px 12px">
          ${["😀", "😂", "🥰", "😍", "🥹", "😉", "🙈", "🔥", "❤️", "💞", "👏", "🎉"]
            .map(e => `<button data-action="x-emoji-send" data-id="${esc(chat.id)}" data-v="${e}" aria-label="إيموجي ${e}">${e}</button>`).join("")}</div>`
      : pickerTab === "gif" ? `<div class="mx-gif-grid">
          ${["🫂","😂","💞","💃","👏","🎉","☕","👋"].map((g,i)=>`<button class="mx-gif" data-action="x-gif-send" data-id="${esc(chat.id)}" data-v="${g}" style="font-size:2rem;background:linear-gradient(150deg,hsl(${(chat.hue+i*47)%360} 85% 52%),hsl(${(chat.hue+i*47+55)%360} 88% 42%))">${g}</button>`).join("")}</div>`
      : `<div class="mx-chip-row">${packs.map(p => `<button class="chip ${p.id === activePack.id ? "active" : ""}"
            data-action="x-sticker-pack" data-v="${esc(p.id)}">${esc(first(p.pack, p.name, "ملصقات"))}</button>`).join("")}</div>
         <div class="mx-sticker-grid">${arr(activePack.items).map(s =>
            `<button class="mx-sticker ${String(s).length > 3 ? "text-sticker" : ""}" data-action="x-sticker-send"
              data-id="${esc(chat.id)}" data-v="${esc(s)}" aria-label="ملصق ${esc(s)}">${esc(s)}</button>`).join("")}</div>`;
    const picker = mg.pickerOpen === false ? "" : `<section aria-label="منتقي الملصقات" style="margin-top:6px">
      <div class="mx-chip-row" role="tablist" aria-label="نوع المنتقي">
        ${[["emoji", "😀 إيموجي"], ["stickers", "💞 ملصقات"], ["gif", "🎞️ متحرك"]].map(([v, label]) =>
          `<button class="chip ${pickerTab === v ? "active" : ""}" role="tab" aria-selected="${pickerTab === v}"
            data-action="x-picker-tab" data-v="${v}">${label}</button>`).join("")}
        </div>
      ${pickerBody}</section>`;

    const scheduledHere = arr(mg.scheduled).filter(s =>
      !s || typeof s !== "object" || !first(s.chatId, s.chat, null) || first(s.chatId, s.chat) === chat.id);
    const loveNote = typeof mg.loveNote === "object" && mg.loveNote
      ? first(mg.loveNote.text, "") : first(mg.loveNote, obj(mg.loveNotes)[chat.id], "");
    const subtitle = isTyping
      ? `<span class="mx-typing">${esc(chat.name || "حد")} بيكتب… <span class="mx-typing-dots"><i></i><i></i><i></i></span></span>`
      : secret ? "🔒 وضع خاص + رسائل مختفية"
      : chat.kind==="global"?"🌐 غرفة عامة":chat.kind==="bot"?"🤖 مساعد ذكي":chat.kind === "group"||chat.kind==="community" ? `👥 ${fmt(chat.members)} عضو`
      : chat.kind === "channel" ? `📣 ${fmt(chat.members)} مشترك`
      : (NXL.realData.chatPresence[chat.id]&&NXL.realData.chatPresence[chat.id].online) || (chat.user&&chat.user.isOnline&&chat.user.showOnline) ? "نشط الآن" : "غير متصل دلوقتي";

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
          ${avatar({ initial: chat.initial, hue: chat.hue, avatarUrl:chat.avatarUrl }, 42)}
          <span style="min-width:0"><span class="bold" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
            ${esc(chat.title)} ${chat.verified ? '<span class="mx-verified">✔</span>' : ""}</span>
          <span class="muted small">${subtitle}</span></span>
        </button>
        <button class="streak-flame" data-action="x-streak" data-id="${esc(chat.id)}"
          title="سلسلة أيامكم مع بعض" aria-label="سلسلة الأيام">🔥 ${fmt(streak)}</button>
        ${chat.kind==="dm"?`<button class="icon-btn" data-action="x-call" data-id="${esc(chat.id)}" data-v="audio" aria-label="مكالمة صوتية">📞</button>
        <button class="icon-btn" data-action="x-call" data-id="${esc(chat.id)}" data-v="video" aria-label="مكالمة فيديو">🎥</button>`:`<button class="icon-btn" data-action="nav" data-route="aiassistant" aria-label="مساعد NXL">✨</button>`}
        <button class="icon-btn" data-action="x-chat-menu" data-id="${esc(chat.id)}" data-v="${chat.kind}" aria-label="خيارات المحادثة">⋯</button>
      </div>

      <div style="display:flex;gap:8px;align-items:center;padding:10px 16px 2px;flex-wrap:wrap">
        <button class="mood-chip" data-action="x-mood-share" data-id="${esc(chat.id)}"
          title="مزاج مشترك بينكم">${mood ? `🌡️ مزاجي: ${esc(mood)}` : "🌡️ شارك مزاجك"}</button>
        ${secret ? '<span class="mx-mini-chip">🔒 سرية</span>' : ""}
        ${disappearing ? `<span class="mx-mini-chip">⏳ بتختفي: ${esc(disappearing === true ? "مفعّلة" : disappearing)}</span>` : ""}
        <span class="mx-mini-chip">🎨 الثيم: ${esc(theme)}</span>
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
        ${msgs.length?msgs.map(bubbleHtml).join(""):`<div class="empty" style="padding:34px 10px">لسه مفيش رسائل هنا — ابدأ الكلام ❤️</div>`}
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
        <button class="chip" data-action="nav" data-route="aiassistant">✨ مساعد NXL</button>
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

      <form class="composer" id="x-chat-form" data-id="${esc(chat.id)}" data-kind="${chat.kind}" data-room="${esc(chat.roomId||"")}">
        <input class="input" id="x-chat-input" name="text" autocomplete="off" style="flex:1"
          placeholder="${secret ? "رسالة سرية… 🔒" : disappearing ? "رسالة هتختفي… ⏳" : "اكتب رسالة…"}"
          value="${esc(first(obj(mg.draft)[chat.id], mg.editText, ""))}">
        <button class="btn btn-primary" type="submit" data-action="x-send" data-id="${esc(chat.id)}" aria-label="إرسال">${icon("send")}</button>
      </form>
      <div class="mx-note-box">اسحب الرسالة للرد، ودوس مطولًا أو ⋯ للخيارات. المكالمات صوت وفيديو حقيقية، والفويس بيتسجل ويتبعت على حسابك.</div>
    </div>`;
  };
})();
