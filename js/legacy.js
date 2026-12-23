/* Legacy NXL features preserved from GitHub main: mood radio (iTunes/Deezer
   JSONP exactly like old), notifications+sound (old triggerNxlAlert logic),
   and old widgets: frames shop, ghost mode, trivia, truth-or-dare, memory
   game, digital ID, secret number, name decorator, affirmations, word
   scramble, karma/horoscope, honor board, secret admirer, quick actions,
   data-saver counter, friend suggestions, colored post backgrounds. */
NXL.screens = NXL.screens || {};
(() => {
  const { esc, toast } = NXL.ui;
  const LS = { get:(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}},
               set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}} };
  const card=(t,i)=>`<div class="card" style="margin-bottom:14px"><div class="bold" style="margin-bottom:10px">${t}</div>${i}</div>`;
  const btn=(a,label,extra="")=>`<button class="chip" data-legacy="${a}" ${extra}>${label}</button>`;

  /* ---------- notifications + sound: old system preserved ---------- */
  let audioCtx=null,lastNotify=0;
  const soundOn=()=>localStorage.getItem("nxl_sound_off")!=="1";
  function unlockAudio(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;
    if(!audioCtx)audioCtx=new C(); if(audioCtx.state==="suspended")audioCtx.resume(); return audioCtx}catch(e){return null}}
  function playSound(){if(!soundOn())return;try{const ctx=unlockAudio();if(!ctx)return;const now=ctx.currentTime;
    [880,1174.66].forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type="sine";
      o.frequency.setValueAtTime(f,now+i*0.1);g.gain.setValueAtTime(0.001,now+i*0.1);
      g.gain.exponentialRampToValueAtTime(0.22,now+i*0.1+0.02);
      g.gain.exponentialRampToValueAtTime(0.001,now+i*0.1+0.25);
      o.connect(g);g.connect(ctx.destination);o.start(now+i*0.1);o.stop(now+i*0.1+0.27)})}catch(e){}}
  async function triggerAlert(title="NXL",body="عندك نشاط جديد على NXL",tag="nxl-ping"){
    const now=Date.now(); if(now-lastNotify<900)return; lastNotify=now;
    playSound(); if(navigator.vibrate)navigator.vibrate(18);
    if(!document.hidden)toast(`${title}: ${body}`);
    if(!("Notification" in window)||Notification.permission!=="granted")return;
    try{const reg=await navigator.serviceWorker?.getRegistration();
      if(reg)await reg.showNotification(title,{body,icon:"image.png",badge:"image.png",tag,renotify:true,vibrate:[120,60,120]});
      else new Notification(title,{body,icon:"image.png"})}catch(e){}}
  NXL.notify={triggerAlert,playSound,
    async request(){unlockAudio();
      if(!("Notification" in window)){playSound();toast("تم تفعيل الصوت (لإشعارات الآيفون افتح من أيقونة الشاشة الرئيسية)");return "unsupported"}
      try{const p=await Notification.requestPermission();
        if(p==="granted"){playSound();triggerAlert("NXL","تم تفعيل الإشعارات والصوت بنجاح!","nxl-test")}
        else toast("تم رفض الإذن — فعّله من إعدادات المتصفح/الآيفون");
        return p}catch(e){playSound();toast("تم تفعيل الصوت");return "error"}},
    test(){unlockAudio();triggerAlert("NXL","النغمة والإشعار شغالين تمام!","nxl-test")},
    permission:()=>("Notification" in window)?Notification.permission:"unsupported"};
  ["click","touchend"].forEach(ev=>window.addEventListener(ev,()=>unlockAudio(),{once:true,passive:true}));

  /* ---------- mood radio: old iTunes -> Deezer JSONP route ---------- */
  let playlist=[],trackIdx=0,audio=null;
  const jsonp=(url,ms=6000)=>new Promise((res,rej)=>{const cb="nxlcb"+Math.random().toString(36).slice(2);
    const s=document.createElement("script");const t=setTimeout(()=>{cleanup();rej(new Error("timeout"))},ms);
    function cleanup(){clearTimeout(t);delete window[cb];s.remove()}
    window[cb]=d=>{cleanup();res(d)};s.onerror=()=>{cleanup();rej(new Error("load"))};
    s.src=url+(url.includes("?")?"&":"?")+"callback="+cb;document.head.appendChild(s)});
  async function fetchTracks(term){
    try{const d=await jsonp(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=15&country=EG`);
      const list=(d.results||[]).filter(t=>t.previewUrl).map(t=>({id:String(t.trackId),title:t.trackName,artist:t.artistName,
        cover:(t.artworkUrl100||"").replace("100x100","300x300"),previewUrl:t.previewUrl}));
      if(list.length)return list}catch(e){}
    const d=await jsonp(`https://api.deezer.com/search?q=${encodeURIComponent(term)}&limit=15&output=jsonp`);
    return (d.data||[]).filter(t=>t.preview).map(t=>({id:String(t.id),title:t.title,artist:t.artist?.name||"",
      cover:t.album?.cover_medium||"",previewUrl:t.preview}))}
  function playTrack(){const tr=playlist[trackIdx%playlist.length];if(!tr)return;
    if(!audio){audio=new Audio();audio.addEventListener("ended",()=>{trackIdx++;playTrack()})}
    audio.src=tr.previewUrl;audio.play().catch(()=>toast("اضغط تشغيل لسماع الأغنية"));
    const box=document.getElementById("radio-now");if(box)box.innerHTML=
      `${tr.cover?`<img src="${esc(tr.cover)}" style="width:64px;height:64px;border-radius:14px;object-fit:cover">`:""}
       <div style="flex:1"><div class="bold">${esc(tr.title)}</div><div class="muted small">${esc(tr.artist)}</div></div>`;
    LS.set("nxl_recent_music",[tr,...LS.get("nxl_recent_music",[])].slice(0,10))}
  const MOODS=[["هادئ 🌙","أغاني هادئة"],["رومانسي ❤️","أغاني رومانسية مصرية"],["حماسي 🔥","أغاني حماسية"],
               ["حزين 🌧️","أغاني حزينة"],["شعبي 🎤","مهرجانات"],["كلاسيك 🎻","أم كلثوم"]];
  NXL.screens.radio=()=>`<div class="section"><h2>🎧 راديو مزاج NXL</h2>
    <p class="muted small">أغاني حقيقية حسب مزاجك، بنفس طريقة NXL الأصلي (iTunes وبعده Deezer).</p>
    ${card("اختر مودك",`<div style="display:flex;gap:8px;flex-wrap:wrap">${MOODS.map(([l,t])=>
      `<button class="chip" data-legacy="radio-mood" data-term="${esc(t)}">${l}</button>`).join("")}</div>
      <div id="radio-now" style="display:flex;gap:12px;align-items:center;margin-top:14px">
      <div class="muted small">لسه ما اخترتش مود</div></div>
      <div style="display:flex;gap:8px;margin-top:12px">${btn("radio-play","▶️ تشغيل")}${btn("radio-next","⏭️ اللي بعدها")}${btn("radio-stop","⏹️ إيقاف")}</div>`)}
    ${card("🔔 إشعارات NXL",`<p class="muted small">نفس نظام القديم: إذن متصفح + نغمة + اهتزاز، والإشعار يوصلك والتطبيق مفتوح أو في الخلفية.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${btn("notify-request","تفعيل الإشعارات")}${btn("notify-test","تجربة النغمة")}
      ${btn("notify-sound",soundOn()?"🔊 الصوت شغال":"🔇 الصوت مقفول")}</div>
      <p class="muted small" style="margin-top:8px">حالة الإذن: ${esc(NXL.notify.permission())}</p>`)}</div>`;

  /* ---------- legacy widgets screen ---------- */
  const FRAMES=[["nxl-frame-fire","إطار اللهب المضيء","🌸",40],["nxl-frame-diamond","إطار الماس الأزرق","💎",60],
    ["nxl-frame-royal","الإطار الملكي الذهبي","👑",80],["nxl-frame-cyber","إطار السايبر النيون","💜",50],
    ["title_legend","لقب: أسطورة NXL","🏆",35],["title_mystery","لقب: الغامض","🌙",30],["title_heart","لقب: صائد القلوب","❤️",35]];
  const TRUTH=["إيه أكتر حاجة بتخوفك في الحب؟","آخر مرة كذبت إمتى؟","مين أول حب في حياتك؟"];
  const DARE=["ابعت رسالة حب لآخر شخص كلمته","غنّي مقطع من أغنية بتحبها","غيّر صورتك لمدة يوم"];
  const AFFIRM=["إنت أقوى مما تفتكر 💪","النهاردة يومك، خده على مهلك 🌅","ابتسامتك بتفرق مع حد النهاردة ❤️"];
  const WORDS=[["حب","بح"],["قلب","بلق"],["نور","رون"],["قمر","رمق"]];
  NXL.screens.legacy=()=>{const coins=NXL.me.points||0,ghost=(NXL.me.ghostModeUntil||0)>Date.now(),
    frame=NXL.me.activeFrame||NXL.me.activeTitle||"",karma=(NXL.state.get().mega.legacy||{}).karma||0;
    return `<div class="section"><h2>🕰️ NXL الأصلي كله</h2>
    <p class="muted small">كل مميزات القديم موجودة هنا على حسابك الحقيقي.</p>
    ${card("⚡ إجراءات سريعة",`<div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="chip" data-action="nav" data-route="radio">🎧 الراديو</button>
      <button class="chip" data-action="nav" data-route="saraha">💌 صراحة</button>
      <button class="chip" data-action="nav" data-route="oldnxl">🪙 عملات وألعاب</button>
      <button class="chip" data-action="nav" data-route="couple">❤️ مساحتنا</button></div>`)}
    ${card("🖼️ متجر الإطارات والألقاب",`<p class="muted small">رصيدك: 🪙 ${coins}${frame?` — إطارك: ${esc(frame)}`:""}</p>
      ${FRAMES.map(([id,n,e,p])=>{const owned=!!(NXL.me.ownedCosmetics||{})[id];
        return `<div class="list-row"><span class="grow">${e} ${n} — ${p} عملة</span>
        <button class="chip" data-legacy="buy-frame" data-id="${id}" data-name="${n}" data-price="${p}">${owned?"تفعيل":"شراء"}</button></div>`;}).join("")}`)}
    ${card("👻 وضع الشبح",`<p class="muted small">تصفح من غير ما حد يعرف إنك أونلاين.</p>
      ${btn("ghost",ghost?"👻 الشبح شغال — إيقاف":"تفعيل وضع الشبح")}`)}
    ${card("🎲 صراحة أو جرأة",`<div style="display:flex;gap:8px">${btn("truth","صراحة")}${btn("dare","جرأة")}</div>
      <p id="tod-out" class="muted small" style="margin-top:8px"></p>`)}
    ${card("🧠 مين عارفني أكثر؟",`<p class="muted small">اعمل اختبار أسئلة عنك وابعت الرابط لصحابك.</p>${btn("trivia","إنشاء اختبار")}`)}
    ${card("🃏 لعبة الذاكرة 4×4",`<div id="mem-grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px"></div>
      <div style="margin-top:10px">${btn("memory","ابدأ لعبة جديدة")}</div>`)}
    ${card("🔢 تحدي الرقم السري",`<p class="muted small">خمّن رقم من 1 لـ100.</p>
      <div style="display:flex;gap:8px"><input id="secret-in" type="number" min="1" max="100" class="input" style="flex:1">
      ${btn("secret","خمّن")}</div><p id="secret-out" class="muted small"></p>`)}
    ${card("🔀 تحدي الكلمة المبعثرة",`<p class="muted small">رتّب الحروف: <b id="scr-word">—</b></p>
      <div style="display:flex;gap:8px"><input id="scr-in" class="input" style="flex:1">${btn("scramble-check","تحقق")}${btn("scramble-new","كلمة جديدة")}</div>`)}
    ${card("✨ زخرفة الأسماء",`<div style="display:flex;gap:8px"><input id="deco-in" class="input" style="flex:1" placeholder="اسمك">
      ${btn("decorate","زخرف")}</div><p id="deco-out" class="bold" style="margin-top:8px"></p>`)}
    ${card("🪪 بطاقة الهوية الرقمية",`<div style="background:var(--grad);border-radius:18px;padding:18px;color:#fff">
      <div class="bold" style="font-size:1.2rem">NXL</div><div>@${esc(NXL.me?.username||"")}</div>
      <div class="small">${esc(NXL.me?.name||"مستخدم NXL")} • كارما ${karma}</div></div>`)}
    ${card("🌟 حظك اليوم وكارما NXL",`<p class="muted small">${AFFIRM[new Date().getDate()%AFFIRM.length]}</p>
      <p class="muted small">كارما: ${karma}</p>${btn("karma","اكسب كارما النهاردة")}`)}
    ${card("🏆 لوحة الشرف",`<p class="muted small">أكتر مستخدمي NXL عملاتًا وتفاعلًا من قاعدة البيانات الحقيقية.</p>
      ${btn("honor","شوف لوحة الشرف")}`)}
    ${card("📉 عداد توفير النت",`<p class="muted small">وضع التوفير الفائق: ${localStorage.getItem("nxl_ultra_datasaver")==="1"?"شغال":"مقفول"} — بيقلل تشغيل الفيديوهات والحركات.</p>
      ${btn("saver","تفعيل/إيقاف التوفير الفائق")}`)}
    ${card("👥 اقتراح أصدقاء نشطين",`<p class="muted small">ناس نشيطة دلوقتي ممكن تعرفهم.</p>
      <button class="chip" data-action="nav" data-route="discovery">اكتشفهم</button>`)}
    ${card("🎨 خلفيات منشورات ملونة",`<div style="display:flex;gap:8px;flex-wrap:wrap">
      ${["#ff2e7e","#7c3aed","#f59e0b","#06b6d4"].map(c=>
      `<button data-legacy="bg-post" data-color="${c}" style="width:44px;height:44px;border-radius:12px;background:${c};border:none"></button>`).join("")}
      </div><p id="bg-out" class="muted small"></p>`)}
    </div>`};

  /* ---------- actions ---------- */
  let secret=Math.floor(Math.random()*100)+1,tries=0,scr=null,mem=[],memOpen=[],memMatched=new Set();
  document.addEventListener("click",async e=>{
    const el=e.target.closest("[data-legacy]");if(!el)return;const a=el.dataset.legacy;
    if(a==="radio-mood"){toast("بنجيب أغاني مزاجك 🎧");try{playlist=await fetchTracks(el.dataset.term);trackIdx=0;
      if(playlist.length)playTrack();else toast("مفيش أغاني متاحة للمود ده دلوقتي")}catch(err){toast("الراديو محتاج نت — جرب تاني")}}
    if(a==="radio-play"){if(playlist.length){audio?.play()}else toast("اختر مود الأول")}
    if(a==="radio-next"){if(playlist.length){trackIdx++;playTrack()}}
    if(a==="radio-stop"){audio?.pause();toast("تم إيقاف راديو NXL")}
    if(a==="notify-request")NXL.notify.request();
    if(a==="notify-test")NXL.notify.test();
    if(a==="notify-sound"){localStorage.setItem("nxl_sound_off",soundOn()?"1":"0");NXL.router.refresh()}
    if(a==="buy-frame"){if(!NXL.backend.user)return toast("سجل دخول الأول");
      try{await NXL.backend.buyCosmetic({id:el.dataset.id,name:el.dataset.name,price:+el.dataset.price,
        type:el.dataset.id.startsWith("title")?"title":"frame",label:el.dataset.name.replace("لقب: ","")});
        toast("اتفعّل على حسابك 🎉");}catch(err){toast(err.message||"عملاتك مش كفاية 🪙");}}
    if(a==="ghost"){if(!NXL.backend.user)return toast("سجل دخول الأول");
      try{await NXL.backend.activateGhost();toast("👻 وضع الشبح شغال ٢٤ ساعة");}catch(err){toast(err.message||"حاول تاني");}}
    if(a==="truth")document.getElementById("tod-out").textContent=TRUTH[Math.floor(Math.random()*TRUTH.length)];
    if(a==="dare")document.getElementById("tod-out").textContent=DARE[Math.floor(Math.random()*DARE.length)];
    if(a==="trivia"){if(!NXL.backend.user)return toast("سجل دخول الأول");
      try{await NXL.backend.setPath(`friend_quizzes/${NXL.backend.user.uid}`,{questions:["إيه أكتر حاجة بحبها؟","أغنيتي المفضلة؟","أحلى ذكرى بينا؟"],createdAt:Date.now()});
        const link=location.origin+location.pathname+"#discovery";
        if(navigator.clipboard)await navigator.clipboard.writeText(link);
        toast("اتعمل اختبارك واتنسخ رابط NXL 🧠");}catch(err){toast("حاول تاني");}}
    if(a==="memory"){const icons=["❤️","🌙","⭐","🎧","🌸","🔥","💎","🦋"];
      mem=[...icons,...icons].sort(()=>Math.random()-0.5);memOpen=[];memMatched=new Set();
      document.getElementById("mem-grid").innerHTML=mem.map((m,i)=>
        `<button class="chip" data-legacy="mem-card" data-i="${i}" style="height:52px">؟</button>`).join("")}
    if(a==="mem-card"){const i=+el.dataset.i;if(memMatched.has(i)||memOpen.includes(i))return;
      el.textContent=mem[i];memOpen.push(i);
      if(memOpen.length===2){const [x,y]=memOpen;memOpen=[];
        if(mem[x]===mem[y]){memMatched.add(x);memMatched.add(y);toast(memMatched.size===16?"🎉 كسبت لعبة الذاكرة":"✅ زوج صح");}
        else setTimeout(()=>{document.querySelectorAll("[data-legacy='mem-card']").forEach((b,j)=>{if(j===x||j===y)b.textContent="؟";});},700);}}
    if(a==="secret"){const v=+document.getElementById("secret-in").value;tries++;
      document.getElementById("secret-out").textContent=v===secret?`🎉 صح في ${tries} محاولة!`:(v<secret?"أكبر ⬆️":"أصغر ⬇️");
      if(v===secret){secret=Math.floor(Math.random()*100)+1;tries=0}}
    if(a==="scramble-new"){scr=WORDS[Math.floor(Math.random()*WORDS.length)];
      document.getElementById("scr-word").textContent=scr[1]}
    if(a==="scramble-check"){const v=document.getElementById("scr-in").value.trim();
      toast(scr&&v===scr[0]?"🎉 صح!":"مش دي، جرب تاني")}
    if(a==="decorate"){const v=document.getElementById("deco-in").value||"NXL";
      document.getElementById("deco-out").textContent=`✨ ${v.split("").join("ـ")} ✨`}
    if(a==="karma"){const s=NXL.state.get();s.mega.legacy=s.mega.legacy||{};
      const today=new Date().toISOString().slice(0,10);
      if(s.mega.legacy.karmaDate===today)return toast("خدت كارما النهاردة خلاص 🌟");
      s.mega.legacy.karma=(s.mega.legacy.karma||0)+5;s.mega.legacy.karmaDate=today;NXL.state.save();
      toast("+5 كارما على حسابك 🌟");NXL.router.refresh()}
    if(a==="honor"){const top=[...NXL.users].sort((x,y)=>(y.points||0)-(x.points||0)).slice(0,5);
      NXL.ui.sheet("<h3>🏆 لوحة الشرف</h3>"+(top.length?top.map((u,i)=>
        `<div class="list-row"><b>${i+1}</b><span class="grow">@${esc(u.username)} — ${esc(u.name)}</span><b>🪙 ${u.points||0}</b></div>`).join("")
        :'<div class="empty">لسه مفيش مستخدمين ظاهرين</div>'));}
    if(a==="saver"){const on=localStorage.getItem("nxl_ultra_datasaver")==="1";
      localStorage.setItem("nxl_ultra_datasaver",on?"0":"1");toast(on?"التوفير وقف":"التوفير الفائق شغال 📉")}
    if(a==="bg-post"){const s=NXL.state.get();s.surprises.bgStyle=el.dataset.color;NXL.state.save();
      document.getElementById("bg-out").textContent="اتحفظت الخلفية على حسابك — هتظهر في منشورك الجاي 🎨";}
  });
})();
