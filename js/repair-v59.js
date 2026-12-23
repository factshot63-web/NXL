/* v59 repair: ordered chats + global chat prominent, old radio (iTunes->Deezer
   + AI DJ by taste, mini player, search), AI taste suggestions.
   Loaded last; overrides screens.messages and screens.radio only. */
NXL.screens = NXL.screens || {};
(() => {
  const { esc, toast, avatar } = NXL.ui;
  const arr = v => Array.isArray(v) ? v : [];
  const LS = { get:(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}},
               set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}} };
  const ROOMS = [["general","🌐 الشات العام"],["night","🌙 سهر وفضفضة"],["music","🎵 مزيكا"],["gaming","🎮 ألعاب"],["confess","🤫 نقاشات"]];
  let folder = "الكل", query = "";

  /* ================= chats tab: ordered like WhatsApp/Instagram ================= */
  NXL.screens.messages = () => {
    const md = NXL.megaData || {}, st = NXL.state.get(), mg = st.mega || {};
    const pinned = mg.pinned || {}, muted = mg.muted || {}, archived = mg.archived || {};
    const dms = arr(NXL.messages).map(m => {
      const u = (NXL.userById ? NXL.userById(m.user) : null) || {};
      return { id:m.id, kind:"dm", title:m.targetUsername||u.username||"محادثة",
        name:m.targetNickname||u.name||"", preview:m.preview||"", time:m.time||"",
        unread:m.unread||0, avatarUrl:m.targetAvatar||u.avatarUrl,
        initial:(m.targetNickname||m.targetUsername||"؟")[0], hue:u.hue??335, verified:!!u.verified };
    });
    const groups = arr(md.groups).filter(g=>!g.legacyRoom).map(g=>({id:g.id,kind:"group",
      title:g.name||"مجموعة",preview:g.lastMsg||g.desc||"",time:g.time||"",unread:g.unread||0,
      initial:g.emoji||"👥",hue:g.hue??335}));
    const channels = arr(md.channels).map(c=>({id:c.id,kind:"channel",title:c.name||"قناة",
      preview:c.lastMsg||c.desc||"",time:c.time||"",unread:c.unread||0,initial:c.emoji||"📣",hue:c.hue??20}));
    const globalMsgs = (NXL.realData.globalMessages && NXL.realData.globalMessages.general) || [];
    const lastGlobal = globalMsgs[globalMsgs.length-1] || {};
    const folders = ["الكل","غير مقروء","خاص","مجموعات","قنوات","مؤرشفة"];
    const match = r => {
      if (folder==="مؤرشفة") return !!archived[r.id];
      if (archived[r.id]) return false;
      if (folder==="غير مقروء") return r.unread>0;
      if (folder==="خاص") return r.kind==="dm";
      if (folder==="مجموعات") return r.kind==="group";
      if (folder==="قنوات") return r.kind==="channel";
      return true;
    };
    let all = [...dms, ...groups, ...channels].filter(match);
    if (query) all = all.filter(r => (r.title+" "+r.name+" "+r.preview).includes(query));
    const pinnedRows = all.filter(r=>pinned[r.id]);
    const rest = all.filter(r=>!pinned[r.id]).sort((a,b)=>(b.unread>0)-(a.unread>0));
    const row = r => `<button class="v59-row" data-action="x-open-chat" data-id="${esc(r.id)}" data-v="${r.kind}">
      ${avatar({initial:r.initial,hue:r.hue,avatarUrl:r.avatarUrl},54)}
      <span class="grow"><span class="v59-title">${esc(r.title)}${r.verified?' <span style="color:#06b6d4">✔</span>':""}${pinned[r.id]?" 📌":""}${muted[r.id]?" 🔇":""}</span>
      <span class="v59-prev">${r.kind==="group"?"👥 ":r.kind==="channel"?"📣 ":""}${esc(r.preview||"ابدأ المحادثة")}</span></span>
      <span class="v59-meta"><span class="v59-time">${esc(r.time)}</span>
      ${r.unread?`<span class="v59-unread">${r.unread}</span>`:""}</span></button>`;
    return `
    <div class="v59-head"><h2>المحادثات</h2><span style="flex:1"></span>
      <button class="icon-btn" data-action="nav" data-route="radio" title="راديو مزاج NXL">🎧</button>
      <button class="icon-btn" data-action="nav" data-route="aiassistant" title="مساعد NXL">✨</button>
      <button class="icon-btn" data-action="x-new-chat" title="محادثة جديدة">✏️</button></div>
    <div class="v59-search">🔍<input id="v59-q" type="search" placeholder="ابحث في المحادثات…" value="${esc(query)}" autocomplete="off"></div>
    <div class="v59-global">
      <div class="bold">🌐 الشات العام</div>
      <div class="small" style="opacity:.92">${lastGlobal.text?esc((lastGlobal.senderName||"")+" : "+lastGlobal.text):"كل مستخدمي NXL في مكان واحد — ادخل وشارك"}</div>
      <div class="v59-rooms">${ROOMS.map(([id,label])=>
        `<button class="v59-room" data-action="x-open-chat" data-id="global:${id}" data-v="global">${label}</button>`).join("")}</div>
    </div>
    <div class="v59-tiles">
      <button class="v59-tile" data-action="nav" data-route="radio">🎧<b>راديو مزاج NXL</b><span class="muted small">أغاني حقيقية حسب مودك وذوقك</span></button>
      <button class="v59-tile" data-v59="ai-taste">✨<b>اقتراحات على ذوقك</b><span class="muted small">الذكاء يقترح حسب اهتماماتك</span></button>
    </div>
    <div id="v59-ai-box"></div>
    <div class="v59-folders">${folders.map(f=>
      `<button class="v59-folder ${f===folder?"active":""}" data-v59="folder" data-v="${f}">${f}</button>`).join("")}</div>
    ${pinnedRows.length?`<div class="v59-sec">📌 مثبتة</div>${pinnedRows.map(row).join("")}`:""}
    <div class="v59-sec">${folder==="الكل"?"كل المحادثات":esc(folder)} <span class="muted">${rest.length+pinnedRows.length} محادثة</span></div>
    ${rest.length?rest.map(row).join(""):`<div class="empty">مفيش محادثات هنا 🌙<br>
      <button class="btn btn-primary" style="margin-top:12px" data-action="x-new-chat">ابدأ محادثة جديدة</button></div>`}
    <div style="height:20px"></div>`;
  };

  /* ================= radio: old mode exactly + search + mini player ================= */
  let playlist=[], idx=0, audio=null, playing=false, lastTerm="";
  const jsonp=(url,ms=6000)=>new Promise((res,rej)=>{const cb="nxlcb"+Math.random().toString(36).slice(2);
    const s=document.createElement("script");const t=setTimeout(()=>{clean();rej(new Error("timeout"))},ms);
    function clean(){clearTimeout(t);delete window[cb];s.remove()}
    window[cb]=d=>{clean();res(d)};s.onerror=()=>{clean();rej(new Error("load"))};
    s.src=url+(url.includes("?")?"&":"?")+"callback="+cb;document.head.appendChild(s)});
  async function fetchTracks(term){ /* old fetchRadioTracksWithFallback, verbatim route */
    const itunesUrl=`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=15&country=EG`;
    const deezerUrl=`https://api.deezer.com/search?q=${encodeURIComponent(term)}&limit=15&output=jsonp`;
    try{const d=await jsonp(itunesUrl);const list=(d.results||[]).filter(t=>t.previewUrl).map(t=>({
      id:String(t.trackId),title:t.trackName,artist:t.artistName,
      cover:(t.artworkUrl100||t.artworkUrl60||"").replace("100x100","300x300"),previewUrl:t.previewUrl}));
      if(list.length)return list}catch(e){}
    try{const d=await jsonp(deezerUrl);const list=(d.data||[]).filter(t=>t.preview).map(t=>({
      id:String(t.id),title:t.title,artist:t.artist?.name||"",cover:t.album?.cover_medium||t.album?.cover||"",previewUrl:t.preview}));
      if(list.length)return list}catch(e){}
    try{const r=await fetch(itunesUrl);if(r.ok){const d=await r.json();
      const list=(d.results||[]).filter(t=>t.previewUrl).map(t=>({id:String(t.trackId),title:t.trackName,
        artist:t.artistName,cover:(t.artworkUrl100||"").replace("100x100","300x300"),previewUrl:t.previewUrl}));
      if(list.length)return list}}catch(e){}
    return [];
  }
  function ensureMini(){
    let m=document.getElementById("v59-mini");
    if(!m){m=document.createElement("div");m.id="v59-mini";document.body.appendChild(m)}
    return m;
  }
  function renderNow(){
    const tr=playlist[idx%Math.max(playlist.length,1)];if(!tr)return;
    const box=document.getElementById("v59-radio-now");
    if(box)box.innerHTML=`${tr.cover?`<img src="${esc(tr.cover)}">`:""}
      <div style="flex:1;min-width:0"><div class="bold">${esc(tr.title)}</div>
      <div class="muted small">${esc(tr.artist)}</div>
      <div class="muted small">${playing?"🎧 شغال دلوقتي":"متوقف"} • ${idx+1} من ${playlist.length}</div></div>`;
    const mini=ensureMini();
    mini.style.display="flex";
    mini.innerHTML=`${tr.cover?`<img src="${esc(tr.cover)}">`:""}
      <div style="flex:1;min-width:0"><div class="bold" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(tr.title)}</div>
      <div class="small" style="opacity:.8">${esc(tr.artist)}</div></div>
      <button data-v59="radio-toggle">${playing?"⏸️":"▶️"}</button>
      <button data-v59="radio-next">⏭️</button>
      <button data-v59="radio-close">✕</button>`;
    const list=document.getElementById("v59-tracklist");
    if(list)list.innerHTML=playlist.map((t,i)=>`<button class="v59-track" data-v59="track" data-i="${i}">
      ${t.cover?`<img src="${esc(t.cover)}">`:""}<span class="grow" style="flex:1;min-width:0">
      <span class="bold" style="display:block">${i===idx?"🎧 ":""}${esc(t.title)}</span>
      <span class="muted small">${esc(t.artist)}</span></span></button>`).join("");
  }
  function play(){
    const tr=playlist[idx%playlist.length];if(!tr)return;
    if(!audio){audio=new Audio();audio.addEventListener("ended",()=>{idx=(idx+1)%playlist.length;play()})}
    audio.src=tr.previewUrl;playing=true;
    audio.play().catch(()=>toast("اضغط ▶️ لتشغيل الأغنية"));
    LS.set("nxl_recent_music",[tr,...LS.get("nxl_recent_music",[])].filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i).slice(0,15));
    renderNow();
  }
  async function startMood(mode,custom=""){ /* old startAmbientMood + AI DJ */
    const moodQueries={chill:["فيروز","أغاني رايقة مصرية"],focus:["lofi chill","instrumental chill"],
      dream:["تامر عاشور","شيرين"],mahraganat:["عصام صاصا","كابونجا","حسن شاكوش","عمر كمال"],
      romantic:["أغاني رومانسية مصرية","عمرو دياب"],sad:["أغاني حزينة","تامر عاشور"]};
    const moodLabels={chill:"رايق وهادئ (مثل فيروز وعمرو دياب)",focus:"تركيز وهدوء (Lofi / موسيقى)",
      dream:"حالم ورومانسي (تامر عاشور / شيرين)",mahraganat:"مهرجانات مصرية شعبية قوية (مثل كابونجا، عصام صاصا، حسن شاكوش، حمو بيكا)",
      romantic:"رومانسي",sad:"حزين",custom};
    const recent=LS.get("nxl_recent_music",[]).slice(0,5).map(t=>t.artist).filter(Boolean);
    toast("✨ الذكاء الاصطناعي بيجهزلك أغاني المود على ذوقك…");
    let queries=moodQueries[mode]?[...moodQueries[mode]]:(custom?[custom]:["عمرو دياب"]);
    lastTerm=custom||queries[0];
    try{
      const aiPromise=NXL.ai.callNxlGeminiApi(
        "أنت منسق أغاني (DJ) ذكي. بناءً على المود المطلوب وذوق المستخدم، اقترح 3 أسماء مطربين أو أغاني حقيقية مشهورة للبحث عنها في iTunes/Deezer. أعد الأسماء فقط مفصولة بـ | بدون أي شرح أو ترقيم.",
        [{role:"user",parts:[{text:`المود المطلوب: ${moodLabels[mode]||custom||mode}\nمطربين سمعهم مؤخرًا وبيحبهم: ${recent.join("، ")||"لسه مفيش"}`}]}],120,0.85);
      const aiRaw=await Promise.race([aiPromise,new Promise(r=>setTimeout(()=>r(""),3500))]);
      if(aiRaw){const terms=aiRaw.split(/[|\n،]+/).map(s=>s.replace(/^[-*\d.)\s]+/,"").trim()).filter(Boolean).slice(0,3);
        if(terms.length)queries=[...terms,...queries]}
    }catch(e){}
    let all=[];const seen=new Set();
    for(const q of queries.slice(0,3)){
      for(const t of await fetchTracks(q)){const k=(t.title+"_"+t.artist).toLowerCase();
        if(!seen.has(k)){seen.add(k);all.push(t)}}
      if(all.length>=16)break;
    }
    if(!all.length)return toast("تعذر تحميل أغاني الراديو الآن، جرب مرة أخرى");
    for(let i=all.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[all[i],all[j]]=[all[j],all[i]]}
    playlist=all;idx=0;play();toast(`🎧 شغال دلوقتي: ${all[0].title}`);
  }
  const MOODS=[["chill","🌙 رايق"],["focus","🎯 تركيز"],["dream","💭 حالم"],["mahraganat","🔥 مهرجانات (كابونجا وصاصا)"],
               ["romantic","❤️ رومانسي"],["sad","🌧️ حزين"]];
  NXL.screens.radio=()=>{
    const recent=LS.get("nxl_recent_music",[]);
    return `<div class="v59-head"><h2>🎧 راديو مزاج NXL</h2></div>
    <p class="muted small" style="padding:0 16px">أغاني حقيقية من iTunes وبعده Deezer، والذكاء بيختار على مودك وذوقك زي القديم بالظبط.</p>
    <div class="v59-radio-now" id="v59-radio-now"><div class="muted">لسه ما اخترتش مود — اختر تحت أو اكتب مودك للذكاء</div></div>
    <div class="v59-controls">
      <button class="v59-ctrl" data-v59="radio-prev">⏮️</button>
      <button class="v59-ctrl main" data-v59="radio-toggle">${playing?"⏸️":"▶️"}</button>
      <button class="v59-ctrl" data-v59="radio-next">⏭️</button>
      <button class="v59-ctrl" data-v59="radio-stop">⏹️</button></div>
    <div class="v59-moods">${MOODS.map(([m,l])=>
      `<button class="v59-tile" data-v59="mood" data-v="${m}"><b>${l}</b></button>`).join("")}</div>
    <div class="v59-search" style="margin-top:14px">✨<input id="v59-radio-q" type="text"
      placeholder="اكتب مودك أو مطرب للذكاء الاصطناعي (مثلاً: كابونجا، سفر)…">
      <button class="chip" data-v59="radio-custom">شغل</button></div>
    <div class="v59-search">🔍<input id="v59-song-q" type="search" placeholder="ابحث عن أغنية أو مطرب…">
      <button class="chip" data-v59="song-search">ابحث</button></div>
    <div id="v59-ai-songs"></div>
    <div class="v59-sec">🎵 قائمة التشغيل</div><div id="v59-tracklist">
      ${playlist.length?"":'<div class="empty">اختر مود وهتظهر الأغاني هنا</div>'}</div>
    ${recent.length?`<div class="v59-sec">🕐 سمعتها مؤخرًا</div>${recent.slice(0,8).map((t,i)=>
      `<button class="v59-track" data-v59="recent" data-i="${i}">${t.cover?`<img src="${esc(t.cover)}">`:""}
       <span style="flex:1;min-width:0"><span class="bold" style="display:block">${esc(t.title)}</span>
       <span class="muted small">${esc(t.artist)}</span></span></button>`).join("")}`:""}
    <div style="height:90px"></div>`;
  };

  /* ================= AI taste suggestions ================= */
  async function aiTaste(box){
    if(!box)return;
    box.innerHTML=`<div class="v59-ai">✨ الذكاء بيبص على ذوقك وبيجهز اقتراحات…</div>`;
    const recent=LS.get("nxl_recent_music",[]).slice(0,5).map(t=>`${t.title} - ${t.artist}`);
    const me=NXL.me||{};
    const taste=[me.statusMood,me.bio,recent.join("، ")].filter(Boolean).join(" | ");
    try{
      const txt=await NXL.ai.callNxlGeminiApi(
        "أنت مساعد اقتراحات NXL الذكي. بناءً على ذوق المستخدم، اقترح: 3 أغاني حقيقية، فكرة منشور، وشخص/موضوع يتابعه. رد قصير باللهجة المصرية في أسطر، كل اقتراح سطر يبدأ بإيموجي.",
        [{role:"user",parts:[{text:`ذوق المستخدم: ${taste||"مستخدم NXL جديد بيحب المزيكا والكلام الحلو"}`}]}],320,0.85);
      box.innerHTML=txt?`<div class="v59-ai"><b>✨ اقتراحات على ذوقك</b>
        <div style="white-space:pre-line;margin-top:8px;line-height:1.9">${esc(txt)}</div>
        <div class="v59-chips"><button class="chip" data-action="nav" data-route="radio">🎧 شغل الراديو على ذوقي</button>
        <button class="chip" data-action="nav" data-route="explore">🔍 اكتشف</button>
        <button class="chip" data-action="nav" data-route="aiassistant">✨ كلم المساعد</button></div></div>`
        :`<div class="v59-ai">مساعد NXL مش متاح دلوقتي — اتأكد من النت وحاول تاني.
          <div class="v59-chips"><button class="chip" data-v59="ai-taste">إعادة المحاولة</button></div></div>`;
    }catch(e){box.innerHTML=`<div class="v59-ai">مساعد NXL مش متاح دلوقتي — حاول تاني.</div>`}
  }

  document.addEventListener("input",e=>{
    if(e.target.id==="v59-q"){query=e.target.value.trim();
      const pos=e.target.selectionStart;NXL.router.refresh();
      const el=document.getElementById("v59-q");if(el){el.focus();el.setSelectionRange(pos,pos)}}
  });
  document.addEventListener("click",async e=>{
    const el=e.target.closest("[data-v59]");if(!el)return;const a=el.dataset.v59;
    if(a==="folder"){folder=el.dataset.v;NXL.router.refresh()}
    if(a==="mood")startMood(el.dataset.v);
    if(a==="radio-custom"){const q=(document.getElementById("v59-radio-q")?.value||"").trim();
      if(!q)return toast("اكتب اسم مطرب أو مود للذكاء الاصطناعي");startMood("custom",q)}
    if(a==="song-search"){const q=(document.getElementById("v59-song-q")?.value||"").trim();
      if(!q)return toast("اكتب اسم أغنية أو مطرب");toast("🔍 بندور في iTunes…");
      playlist=await fetchTracks(q);idx=0;
      if(playlist.length){play()}else toast("ملقيناش نتائج — جرب اسم تاني")}
    if(a==="track"){idx=+el.dataset.i;play()}
    if(a==="recent"){const t=LS.get("nxl_recent_music",[])[+el.dataset.i];
      if(t){playlist=[t,...playlist.filter(x=>x.id!==t.id)];idx=0;play()}}
    if(a==="radio-toggle"){
      if(!playlist.length){toast("اختر مود الأول 🎧");return}
      if(playing){audio?.pause();playing=false;renderNow()}
      else if(audio&&audio.src){audio.play().catch(()=>{});playing=true;renderNow()}
      else play();
      if(location.hash.includes("radio"))NXL.router.refresh();}
    if(a==="radio-next"){if(playlist.length){idx=(idx+1)%playlist.length;play()}}
    if(a==="radio-prev"){if(playlist.length){idx=(idx-1+playlist.length)%playlist.length;play()}}
    if(a==="radio-stop"){audio?.pause();playing=false;renderNow();toast("تم إيقاف راديو NXL")}
    if(a==="radio-close"){audio?.pause();playing=false;const m=document.getElementById("v59-mini");if(m)m.style.display="none"}
    if(a==="ai-taste")aiTaste(document.getElementById("v59-ai-box")||el.closest(".v59-ai")?.parentElement);
  });
  /* restore now-playing UI when entering radio with playlist */
  const _refresh=NXL.router.refresh.bind(NXL.router);
  NXL.router.refresh=()=>{_refresh();if(playlist.length)setTimeout(renderNow,30)};
})();
