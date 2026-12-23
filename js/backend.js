/* NXL backend — same Firebase project, auth, paths and fields as main Nxl.html.
   Every collection is real Firebase data; empty stays empty. New feature
   documents live under nxl_meta/{feature}/{uid}; shared entities under
   nxl_meta/{channels|communities|groups|bots|live_sessions}/{id}. */
window.NXL = window.NXL || {};
NXL.backend = (() => {
  const SDK = "https://www.gstatic.com/firebasejs/10.7.1/";
  let auth=null, db=null, fns=null, user=null, ready=false, unsubs=[], chatUnsub=null, chatTarget="", chatAuxUnsubs=[], entityUnsub=null, entityTarget="", liveUnsub=null, refreshTimer=null, stateTimer=null, applyingCloud=false, lastActivityTs=Date.now(), lastChatTs=Date.now(), lastFeatureJson={};
  const status={mode:"connecting",reason:"بيتصل بقاعدة NXL…",user:null,signedIn:false};
  const hue=s=>{let h=0;for(const c of String(s||"x"))h=(h*31+c.charCodeAt(0))%360;return h;};
  const rel=ts=>{if(!ts)return"";const d=Date.now()-Number(ts);
    if(d<6e4)return"الآن";if(d<36e5)return"قبل "+Math.max(1,Math.round(d/6e4))+" دقيقة";
    if(d<864e5)return"قبل "+Math.round(d/36e5)+" ساعة";return"قبل "+Math.round(d/864e5)+" يوم";};
  const levelInfo=points=>{const coins=Math.max(0,Math.floor(Number(points)||0));
    const level=Math.floor(coins/50)+1,cur=coins%50;
    return{coins,level,progressPct:Math.round(cur/50*100),remaining:50-cur,
      title:level>=20?"أسطورة NXL":level>=10?"نجم متألق":level>=5?"متفاعل نشط":level>=2?"مستكشف NXL":"عضو NXL"};};
  const isVip=u=>!!(u&&(u.isVip||u.vip||u.vipUntil>Date.now()||
    String(u.activeFrame||"").toLowerCase().includes("vip")||
    String(u.activeTitle||"").toLowerCase().includes("vip")||
    Object.keys(u.ownedCosmetics||{}).some(k=>k.toLowerCase().includes("vip"))));
  const isVerified=u=>!!(u&&(u.isVerified||u.verified||u.verifiedTitle||u.verificationRequestStatus==="approved"));
  function refresh(){const el=document.getElementById("backend-status");
    if(el)el.textContent=status.mode==="real"?"متصل بقاعدة NXL الحقيقية ✓":status.reason;
    clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{if(NXL.router)NXL.router.refresh();},90);}
  function setStatus(mode,reason){status.mode=mode;status.reason=reason;status.user=user;
    status.signedIn=!!user;refresh();}
  function clearReal(){
    NXL.me={id:"",username:"",name:"",bio:"",posts:0,followers:0,following:0,initial:"؟",avatarUrl:"",points:0,level:1,vip:false,real:false};
    NXL.users=[];NXL.posts=[];NXL.reels=[];NXL.stories=[];NXL.explore=[];
    NXL.messages=[];NXL.notifications=[];NXL.highlights=[];
    NXL.realData={activities:[],confessions:[],coinLedger:[],profileFollows:{followers:{},following:{}},
      profileViews:{},dailyQuestion:null,globalRooms:[],globalChat:[],pollBattles:[],weddingContracts:[],
      loveCardRequests:[],friendQuizzes:[],timeCapsules:[],verification:null,calls:[],blockedUsers:{},
      chatMessages:{},chatPresence:{},chatTyping:{},features:{},channels:[],communities:[],groups:[],
      bots:[],broadcastLists:[],liveSessions:[],liveComments:{},coupleMessages:[],partnerSharing:null,
      entityMessages:{},globalMessages:{},memberships:{},chatMeta:{},botMessages:{}};
    if(NXL.emptyMegaData)NXL.megaData=NXL.emptyMegaData();}
  const mapUser=(uid,u={})=>{const li=levelInfo(u.points);return{
    id:uid,uid,username:u.username||"",name:u.nickname||u.username||"مستخدم NXL",
    nickname:u.nickname||"",initial:(u.nickname||u.username||"؟")[0],hue:hue(uid),
    avatarUrl:u.avatarUrl||"",bio:u.bio||"",isOnline:!!u.isOnline,note:u.note||null,
    points:li.coins,coins:li.coins,level:li.level,levelTitle:li.title,levelInfo:li,
    vip:isVip(u),verified:isVerified(u),verifiedTitle:u.verifiedTitle||"",
    activeFrame:u.activeFrame||"",activeTitle:u.activeTitle||"",
    ownedCosmetics:u.ownedCosmetics||{},streakCount:u.streakCount||0,
    statusMood:u.statusMood||"",allowConfessions:u.allowConfessions!==false,showOnline:u.showOnline!==false,isOnline:!!u.isOnline,ghostModeUntil:u.ghostModeUntil||0,raw:u,real:true};};
  const commentsOf=obj=>Object.entries(obj||{}).map(([id,c])=>({id,userId:c.userId||"",
    user:c.username||c.nickname||"مستخدم",nickname:c.nickname||"",text:c.text||"",
    timestamp:c.timestamp||0})).sort((a,b)=>(a.timestamp||0)-(b.timestamp||0));
  const mapPost=(id,p={})=>({id,user:p.userId||"",userId:p.userId||"",username:p.username||"",
    nickname:p.nickname||"",avatarUrl:p.avatarUrl||"",label:(p.text||"منشور NXL").slice(0,80),
    caption:p.text||"",text:p.text||"",imageUrl:p.imageUrl||"",videoUrl:p.videoUrl||"",
    moodTag:p.moodTag||"",bgStyle:p.bgStyle||"",poll:p.poll||null,music:p.music||null,
    likes:Object.keys(p.likes||{}).length,likedByMe:!!(user&&p.likes&&p.likes[user.uid]),
    reactions:p.reactions||{},comments:commentsOf(p.comments),timestamp:p.timestamp||0,
    time:rel(p.timestamp),hue:hue(p.userId||id),real:true,raw:p});
  const mapReel=(id,r={})=>({id,user:r.userId||"",userId:r.userId||"",username:r.username||"",
    nickname:r.nickname||"",avatarUrl:r.avatarUrl||"",label:(r.caption||r.text||"ريل NXL").slice(0,80),
    caption:r.caption||r.text||"",videoUrl:r.videoUrl||"",category:r.category||"",
    views:Number(r.views)||0,likes:Object.keys(r.likes||{}).length,
    likedByMe:!!(user&&r.likes&&r.likes[user.uid]),comments:commentsOf(r.comments),
    timestamp:r.timestamp||0,time:rel(r.timestamp),hue:hue(r.userId||id),real:true,raw:r});
  const mapStory=(id,s={})=>({id,user:s.userId||"",userId:s.userId||"",username:s.username||"",
    nickname:s.nickname||"",avatarUrl:s.avatarUrl||"",imageUrl:s.imageUrl||"",
    caption:s.caption||"",music:s.music||null,views:s.views||{},reactions:s.reactions||{},
    timestamp:s.timestamp||0,time:rel(s.timestamp),hue:hue(s.userId||id),real:true,raw:s});
  function rebuildExplore(){
    NXL.explore=[...NXL.posts.map(p=>({id:"post:"+p.id,kind:"post",postId:p.id,label:p.label,
      hue:p.hue,imageUrl:p.imageUrl,category:p.moodTag||"",real:true})),
      ...NXL.reels.map(r=>({id:"reel:"+r.id,kind:"reel",postId:r.id,label:r.label,hue:r.hue,
      imageUrl:"",videoUrl:r.videoUrl,category:r.category||"",real:true}))];}
  function rebuildMegaFromReal(){
    const md=NXL.emptyMegaData?NXL.emptyMegaData():(NXL.megaData||{});
    md.notes=NXL.users.filter(u=>u.note&&(typeof u.note==="string"?u.note:u.note.text))
      .map(u=>({id:"note:"+u.id,userId:u.id,text:typeof u.note==="string"?u.note:u.note.text,hue:u.hue}));
    md.saraha=(NXL.realData.confessions||[]).map(c=>({id:c.id,text:c.text||"",
      time:rel(c.lastActivity||c.timestamp),ownerReply:c.ownerReply||"",
      revealStatus:c.revealStatus||"hidden",real:true}));
    md.discovery=NXL.users.filter(u=>!user||u.id!==user.uid)
      .map(u=>({id:u.id,userId:u.id,name:u.name,username:u.username,hue:u.hue,
        compatibility:null,interests:[u.statusMood].filter(Boolean),real:true}));
    md.wallet={currency:"عملة",balance:NXL.me.points||0,
      goals:(NXL.realData.coinLedger||[]).slice(0,8).map(x=>({title:x.note||x.type||"حركة عملات",
        target:Math.abs(Number(x.deltaCoins)||0),saved:Math.abs(Number(x.deltaCoins)||0),real:true}))};
    md.vault=(NXL.realData.timeCapsules||[]).map(c=>({id:c.id,title:"كبسولة زمن",
      text:Date.now()>=(c.unlockAt||0)?(c.text||""):"🔒 لسه مقفولة",
      date:new Date(c.unlockAt||c.createdAt||Date.now()).toLocaleDateString("ar-EG"),real:true}));
    md.calls=NXL.realData.calls||[];
    const ROOMS=[["general","العام","💬"],["night","سهر وفضفضة","🌙"],["music","مزيكا وأغاني","🎵"],["gaming","ألعاب وتحدي","🎮"],["confess","نقاشات جريئة","🤫"]];
    const roomGroups=ROOMS.map(([id,name,emoji])=>{const msgs=(NXL.realData.globalMessages&&NXL.realData.globalMessages[id])||[];
      const last=msgs[msgs.length-1]||{};return{id:"global:"+id,roomId:id,name,emoji,hue:hue(id),initial:emoji,
      desc:"غرفة NXL العامة",members:0,memberIds:[],admins:[],unread:0,pinned:false,muted:false,slowMode:0,
      lastMsg:last.text||"",time:rel(last.timestamp),topics:[],real:true,legacyRoom:true};});
    md.groups=[...roomGroups,...(NXL.realData.groups||[])];
    md.channels=NXL.realData.channels||[];md.communities=NXL.realData.communities||[];
    md.bots=NXL.realData.bots||[];md.broadcastLists=NXL.realData.broadcastLists||[];
    md.liveNow=(NXL.realData.liveSessions||[]).filter(x=>x.status==="live");
    const feat=NXL.realData.features||{};
    if(Array.isArray(feat.calendar))md.calendar=feat.calendar;
    if(Array.isArray(feat.wallet_goals))md.wallet={currency:"عملة",balance:NXL.me.points||0,goals:feat.wallet_goals};
    if(Array.isArray(feat.highlights))NXL.highlights=feat.highlights;
    NXL.megaData=md;}
  function afterData(){rebuildExplore();rebuildMegaFromReal();refresh();processScheduled();}

  const FEATURE_KEYS=["settings","saved_posts","couple_space","surprises","chat_prefs","close_friends",
    "notes","calendar","wallet_goals","vault_memories","safe_date","health","ai_chat","sharing",
    "streak_rewards","discovery_actions","story_stickers","highlights","collab","remix","broadcast",
    "couple_channel","saved_messages","saraha_state","live_state","partner","time_limit","legacy_state"];
  function featureDoc(s,key){const m=s.mega||{};switch(key){
    case "settings":return s.settings||{};case "saved_posts":return s.saves||{};
    case "couple_space":return s.couple||{};case "surprises":return s.surprises||{};
    case "time_limit":return {value:s.timeLimit||"ساعة"};
    case "chat_prefs":return {folder:m.folder,pinned:m.pinned,archived:m.archived,muted:m.muted,
      starred:m.starred,edited:m.edited,deleted:m.deleted,scheduled:m.scheduled,pollVotes:m.pollVotes,
      chatTheme:m.chatTheme,disappearing:m.disappearing,secret:m.secret,joinedChannels:m.joinedChannels,
      joinedGroups:m.joinedGroups,joinedCommunities:m.joinedCommunities,botUsed:m.botUsed,
      broadcastSel:m.broadcastSel,slowMode:m.slowMode,pickerOpen:m.pickerOpen,pickerTab:m.pickerTab};
    case "close_friends":return m.closeFriends||{};case "notes":return m.notes||[];
    case "calendar":return m.calendar||[];case "wallet_goals":return (m.wallet&&m.wallet.goals)||[];
    case "vault_memories":return m.vault||[];case "safe_date":return m.safeCheckin||null;
    case "health":return m.health||{};case "ai_chat":return m.aiChat||[];
    case "sharing":return {moodShare:!!m.moodShare,locShare:!!m.locShare,mood:m.mood||"",
      location:m.location||null,updatedAt:m.sharingUpdatedAt||0};
    case "streak_rewards":return m.streakRewards||{};case "discovery_actions":return m.discoveryLiked||{};
    case "story_stickers":return m.storyStickers||[];case "highlights":return m.highlightsEdit||[];
    case "collab":return m.collab||{};case "remix":return m.remix||{};
    case "broadcast":return {sent:m.broadcastSent||[],selected:m.broadcastList||""};
    case "couple_channel":return m.ccPosts||[];case "saved_messages":return m.savedMsgs||[];
    case "saraha_state":return {replies:m.sarahaReplies||{},deleted:m.sarahaDeleted||{}};
    case "live_state":return {liveOn:!!m.liveOn};case "partner":return m.partner||null;
    case "legacy_state":return m.legacy||{};
    default:return null;}}
  function applyFeature(key,val){if(val===undefined)return;NXL.realData.features[key]=val;
    if(!window.NXL.state)return;const s=NXL.state.get();s.mega=s.mega||{};applyingCloud=true;
    try{switch(key){
      case "settings":s.settings={...s.settings,...(val||{})};break;
      case "saved_posts":s.saves=val||{};break;case "couple_space":s.couple={...s.couple,...(val||{})};break;
      case "surprises":s.surprises={...s.surprises,...(val||{})};break;
      case "time_limit":s.timeLimit=(val&&val.value)||s.timeLimit;break;
      case "chat_prefs":Object.assign(s.mega,val||{});break;
      case "close_friends":s.mega.closeFriends=val||{};break;case "notes":s.mega.notes=val||[];break;
      case "calendar":s.mega.calendar=val||[];break;
      case "wallet_goals":s.mega.wallet={...(s.mega.wallet||{}),goals:val||[]};break;
      case "vault_memories":s.mega.vault=val||[];break;case "safe_date":s.mega.safeCheckin=val||null;break;
      case "health":s.mega.health=val||{};break;case "ai_chat":s.mega.aiChat=val||[];break;
      case "sharing":Object.assign(s.mega,val||{});break;
      case "streak_rewards":s.mega.streakRewards=val||{};break;
      case "discovery_actions":s.mega.discoveryLiked=val||{};break;
      case "story_stickers":s.mega.storyStickers=val||[];break;
      case "highlights":s.mega.highlightsEdit=val||[];break;case "collab":s.mega.collab=val||{};break;
      case "remix":s.mega.remix=val||{};break;
      case "broadcast":s.mega.broadcastSent=(val&&val.sent)||[];s.mega.broadcastList=(val&&val.selected)||"";break;
      case "couple_channel":s.mega.ccPosts=val||[];break;case "saved_messages":s.mega.savedMsgs=val||[];break;
      case "saraha_state":s.mega.sarahaReplies=(val&&val.replies)||{};s.mega.sarahaDeleted=(val&&val.deleted)||{};break;
      case "live_state":s.mega.liveOn=!!(val&&val.liveOn);break;case "partner":s.mega.partner=val||null;break;
      case "legacy_state":s.mega.legacy=val||{};break;
    }localStorage.setItem("nxl-meta-state-v1",JSON.stringify(s));lastFeatureJson[key]=JSON.stringify(val===undefined?null:val);}catch(e){}
    applyingCloud=false;}
  function queueStateSave(s){if(!ready||!user||applyingCloud)return;
    clearTimeout(stateTimer);stateTimer=setTimeout(()=>{if(!user)return;
      FEATURE_KEYS.forEach(k=>{const v=featureDoc(s,k);const js=JSON.stringify(v===undefined?null:v);
        if(lastFeatureJson[k]===js)return;lastFeatureJson[k]=js;
        fns.set(fns.ref(db,`nxl_meta/${k}/${user.uid}`),v===undefined?null:v).catch(()=>{});});
      if(s.settings)fns.update(fns.ref(db,`users/${user.uid}`),
        {showOnline:s.settings.online!==false,isOnline:s.settings.online!==false}).catch(()=>{});
    },650);}
  let scheduledBusy=false;
  async function processScheduled(){if(!ready||!user||scheduledBusy||!window.NXL.state)return;
    const s=NXL.state.get(),list=(s.mega&&s.mega.scheduled)||[];if(!list.length)return;
    const due=list.filter(x=>x&&x.at&&new Date(x.at).getTime()<=Date.now());if(!due.length)return;
    scheduledBusy=true;try{for(const it of due){const kind=it.kind||"dm";
        if(kind==="global")await NXL.backend.sendGlobal(it.text,it.roomId||String(it.chatId).replace("global:",""));
        else if(["channels","communities","groups"].includes(kind))await NXL.backend.sendEntityMessage(kind,it.chatId,it.text);
        else await sendChatInternal(it.chatId,it.text);}
      s.mega.scheduled=list.filter(x=>!due.includes(x));NXL.state.save();}catch(e){}
    scheduledBusy=false;}
  const entityRows=snap=>{const a=[];if(snap.exists())snap.forEach(c=>{const v=c.val()||{};
    a.push({id:c.key,...v,members:v.members&&typeof v.members==="object"?Object.keys(v.members).length:(v.members||v.membersCount||0),
      subscribers:v.subscribers&&typeof v.subscribers==="object"?Object.keys(v.subscribers).length:(v.subscribers||0),memberIds:v.members&&typeof v.members==="object"?Object.keys(v.members):[],joined:!!(user&&v.members&&v.members[user.uid]),lastMsg:v.lastMessage||"",time:rel(v.updatedAt||v.createdAt),
      hue:hue(c.key),emoji:v.emoji||"💬",initial:(v.name||"؟")[0],real:true});});
    return a.sort((x,y)=>(y.createdAt||0)-(x.createdAt||0));};
  function listen(path,cb,limit){try{
    const q=limit?fns.query(fns.ref(db,path),fns.limitToLast(limit)):fns.ref(db,path);
    const un=fns.onValue(q,s=>{try{cb(s);}catch(e){}},()=>{});unsubs.push(un);return un;
  }catch(e){return null;}}
  const rows=snap=>{const a=[];if(snap&&snap.exists())snap.forEach(c=>a.push({id:c.key,...(c.val()||{})}));
    return a.sort((x,y)=>(y.timestamp||y.lastActivity||y.createdAt||0)-(x.timestamp||x.lastActivity||x.createdAt||0));};
  function applyPublic(path,snap){
    if(path==="users"){const a=[];if(snap.exists())snap.forEach(c=>{const u=c.val();
      if(u&&(u.username||u.nickname))a.push(mapUser(c.key,u));});NXL.users=a;}
    if(path==="posts"){const a=[];if(snap.exists())snap.forEach(c=>a.push(mapPost(c.key,c.val()||{})));
      NXL.posts=a.sort((x,y)=>(y.timestamp||0)-(x.timestamp||0));}
    if(path==="reels"){const a=[];if(snap.exists())snap.forEach(c=>{const r=c.val()||{};
      if(r.videoUrl)a.push(mapReel(c.key,r));});
      NXL.reels=a.sort((x,y)=>(y.timestamp||0)-(x.timestamp||0));}
    if(path==="stories"){const a=[],cut=Date.now()-864e5;
      if(snap.exists())snap.forEach(c=>{const s=mapStory(c.key,c.val()||{});
        if((s.timestamp||0)>=cut)a.push(s);});
      NXL.stories=a.sort((x,y)=>(y.timestamp||0)-(x.timestamp||0));}
    afterData();}
  async function loadPublicOnce(){
    const specs=[["posts",40],["reels",35],["stories",25],["users",100]];
    const res=await Promise.allSettled(specs.map(([p,l])=>fns.get(fns.query(fns.ref(db,p),fns.limitToLast(l)))));
    let ok=0;res.forEach((r,i)=>{if(r.status!=="fulfilled")return;ok++;applyPublic(specs[i][0],r.value);});
    return ok;}
  function startPublicListeners(){
    listen("posts",s=>applyPublic("posts",s),40);
    listen("reels",s=>applyPublic("reels",s),35);
    listen("stories",s=>applyPublic("stories",s),25);
    listen("users",s=>applyPublic("users",s),100);
    listen("daily_question",s=>{NXL.realData.dailyQuestion=s.exists()?s.val():null;afterData();});
    const mapGlobal=s=>rows(s).reverse().filter(m=>Date.now()-(m.timestamp||0)<864e5).map(m=>({id:m.id,me:!!(user&&m.userId===user.uid),senderId:m.userId||"",senderName:m.nickname||m.username||"مستخدم",text:m.text||"",imageUrl:m.imageUrl||"",audioUrl:m.audioUrl||"",poll:m.poll||null,replyTo:m.replyTo||null,reactions:m.reactions||{},timestamp:m.timestamp||0,time:rel(m.timestamp),real:true}));
    listen("global_chat",s=>{const a=mapGlobal(s);NXL.realData.globalChat=a;NXL.realData.globalMessages.general=a;afterData();},35);
    ["night","music","gaming","confess"].forEach(room=>listen(`global_rooms/${room}`,s=>{NXL.realData.globalMessages[room]=mapGlobal(s);afterData();},35));
    listen("poll_battles",s=>{NXL.realData.pollBattles=rows(s);afterData();},35);
    listen("wedding_contracts",s=>{NXL.realData.weddingContracts=rows(s);afterData();},35);
    listen("love_card_requests",s=>{NXL.realData.loveCardRequests=rows(s);afterData();},35);
    ["channels","communities","groups","bots","live_sessions"].forEach(kind=>{
      listen(`nxl_meta/${kind}`,s=>{const a=entityRows(s);
        if(kind==="live_sessions")NXL.realData.liveSessions=a;else NXL.realData[kind]=a;afterData();},80);});}
  function applyMe(u){const m=mapUser(user.uid,u||{});
    const fol=NXL.realData.profileFollows||{followers:{},following:{}};
    NXL.me={...m,posts:NXL.posts.filter(p=>p.userId===user.uid).length,
      followers:Object.keys(fol.followers||{}).length,
      following:Object.keys(fol.following||{}).length,real:true};
    try{localStorage.setItem("nxl_cached_uid",user.uid);
      localStorage.setItem("nxl_cached_user",JSON.stringify(u||{}));}catch(e){}
    afterData();}
  function startUserListeners(){const uid=user.uid;
    listen(`users/${uid}`,s=>{if(s.exists())applyMe(s.val());});
    listen(`users/${uid}/chats`,s=>{const a=[];
      if(s.exists())s.forEach(c=>{const m=c.val()||{};a.push({id:c.key,user:c.key,
        targetUid:m.targetUid||c.key,targetNickname:m.targetNickname||"",targetUsername:m.targetUsername||"",
        targetAvatar:m.targetAvatar||"",preview:m.lastMessage||"",
        time:rel(m.lastTimestamp||m.timestamp),timestamp:m.lastTimestamp||m.timestamp||0,
        unread:m.unreadCount||0,chat:[],real:true});});
      NXL.messages=a.sort((x,y)=>(y.timestamp||0)-(x.timestamp||0));afterData();});
    listen(`activities/${uid}`,s=>{const a=rows(s);NXL.realData.activities=a;
      const newest=a[0];if(newest&&(newest.timestamp||0)>lastActivityTs&&NXL.notify)
        NXL.notify.triggerAlert("NXL",newest.detail||"نشاط جديد","nxl-activity");
      if(newest)lastActivityTs=Math.max(lastActivityTs,newest.timestamp||0);
      NXL.notifications=a.map(x=>({id:x.id,user:x.actorUid||"",actorName:x.actorName||"",
        actorUsername:x.actorUsername||"",actorAvatar:x.actorAvatar||"",
        text:x.detail||x.actionType||"نشاط جديد",kind:x.kind||x.actionType||"activity",
        giftId:x.giftId||"",giftAmount:x.giftAmount||0,claimed:!!x.claimed,
        timestamp:x.timestamp||0,time:rel(x.timestamp),real:true,raw:x}));afterData();},60);
    listen(`confessions/${uid}`,s=>{NXL.realData.confessions=rows(s);afterData();},60);
    listen(`coin_ledger/${uid}`,s=>{NXL.realData.coinLedger=rows(s);afterData();},60);
    listen(`profile_follows/${uid}`,s=>{NXL.realData.profileFollows=s.exists()?s.val():{followers:{},following:{}};
      if(NXL.me.id===uid)applyMe(NXL.me.raw||{});else afterData();});
    listen(`profile_views/${uid}`,s=>{NXL.realData.profileViews=s.exists()?s.val():{};afterData();});
    listen(`time_capsules/${uid}`,s=>{NXL.realData.timeCapsules=rows(s);afterData();});
    listen(`friend_quizzes/${uid}`,s=>{NXL.realData.friendQuizzes=s.exists()?[{id:uid,...(s.val()||{})}]:[];afterData();});
    listen(`verification_requests/${uid}`,s=>{NXL.realData.verification=s.exists()?s.val():null;afterData();});
    listen(`calls/${uid}`,s=>{NXL.realData.calls=rows(s).map(c=>({id:c.id,
      userId:c.callerUid||c.fromUid||"",type:c.isVideo?"video":"audio",status:c.status||"",
      time:rel(c.createdAt||c.timestamp),real:true,raw:c}));afterData();},35);
    listen(`users/${uid}/blockedUsers`,s=>{NXL.realData.blockedUsers=s.exists()?s.val():{};afterData();});
    listen(`nxl_meta/memberships/${uid}`,s=>{NXL.realData.memberships=s.exists()?s.val():{};afterData();});
    FEATURE_KEYS.forEach(k=>listen(`nxl_meta/${k}/${uid}`,s=>{
      if(s.exists()){applyFeature(k,s.val());if(k==="partner")watchPartner();afterData();}
    }));
    listen(`nxl_meta/broadcast_lists/${uid}`,s=>{NXL.realData.broadcastLists=rows(s);afterData();},50);
    listen(`nxl_meta/live_sessions/${uid}/comments`,s=>{NXL.realData.liveComments[uid]=rows(s).reverse();afterData();},60);
    try{fns.onDisconnect(fns.ref(db,`chats_presence/${uid}`)).set({online:false,lastSeen:Date.now()});
      fns.set(fns.ref(db,`chats_presence/${uid}`),{online:true,lastSeen:Date.now()});}catch(e){}}
  let partnerUnsubs=[];
  function watchPartner(){partnerUnsubs.forEach(u=>{try{u();}catch(e){}});partnerUnsubs=[];
    const partner=NXL.state&&NXL.state.get().mega&&NXL.state.get().mega.partner;
    const pid=partner&&(partner.id||partner.uid);if(!user||!pid)return;
    const pair=[user.uid,pid].sort().join("_");
    partnerUnsubs.push(fns.onValue(fns.query(fns.ref(db,`nxl_meta/couple_channels/${pair}/messages`),fns.limitToLast(60)),
      s=>{NXL.realData.coupleMessages=rows(s).reverse();afterData();},()=>{}));
    partnerUnsubs.push(fns.onValue(fns.ref(db,`nxl_meta/sharing/${pid}`),
      s=>{NXL.realData.partnerSharing=s.exists()?s.val():null;afterData();},()=>{}));}
  function stopListeners(){partnerUnsubs.forEach(u=>{try{u();}catch(e){}});partnerUnsubs=[];unsubs.forEach(u=>{try{u();}catch(e){}});unsubs=[];
    if(chatUnsub){try{chatUnsub();}catch(e){}chatUnsub=null;}
    chatAuxUnsubs.forEach(u=>{try{u();}catch(e){}});chatAuxUnsubs=[];chatTarget="";
    if(entityUnsub){try{entityUnsub();}catch(e){}entityUnsub=null;}entityTarget="";
    if(liveUnsub){try{liveUnsub();}catch(e){}liveUnsub=null;}}
  async function init(){clearReal();setStatus("connecting","بيتصل بقاعدة NXL…");
    try{
      const [appM,authM,dbM]=await Promise.all([import(SDK+"firebase-app.js"),
        import(SDK+"firebase-auth.js"),import(SDK+"firebase-database.js")]);
      fns={...authM,...dbM};
      const app=appM.initializeApp(NXL.firebaseConfig);
      auth=authM.getAuth(app);db=dbM.getDatabase(app);
      await authM.setPersistence(auth,authM.browserLocalPersistence).catch(()=>{});
      ready=true;
      authM.onAuthStateChanged(auth,async u=>{stopListeners();user=u;clearReal();
        if(u){lastActivityTs=Date.now();lastChatTs=Date.now();
          setStatus("real","مسجل دخول — بيانات حقيقية");
          startPublicListeners();startUserListeners();
          if(NXL.router&&NXL.router.current==="login")NXL.router.go("home");
        }else{
          try{localStorage.removeItem("nxl_cached_uid");localStorage.removeItem("nxl_cached_user");}catch(e){}
          const ok=await loadPublicOnce().catch(()=>0);
          if(ok){startPublicListeners();setStatus("real","بيانات حقيقية — سجل دخول لبياناتك الخاصة");}
          else{setStatus("signed-out","سجل دخول بحساب NXL الحقيقي");
            if(NXL.router)NXL.router.go("login");}
        }
        refresh();});
    }catch(e){
      {setStatus("offline","مفيش اتصال بقاعدة NXL — اتأكد من النت وحاول تاني");
        if(NXL.router)NXL.router.go("login");}}}
  async function signIn(identifier,pass){if(!ready)throw new Error("الباك إند لسه بيتصل");
    let email=String(identifier||"").trim();
    if(!email.includes("@")){const clean=email.toLowerCase().replace(/^@/,"");
      const look=await fns.get(fns.child(fns.ref(db),`user_auth_lookup/${clean}`)).catch(()=>null);
      if(look&&look.exists())email=String(look.val());
      else{const uidS=await fns.get(fns.child(fns.ref(db),`usernames/${clean}`)).catch(()=>null);
        if(uidS&&uidS.exists()){const eS=await fns.get(fns.child(fns.ref(db),`users/${uidS.val()}/email`)).catch(()=>null);
          if(eS&&eS.exists())email=String(eS.val());}}}
    await fns.signInWithEmailAndPassword(auth,email,pass);}
  async function signUp(email,pass,username,nickname){if(!ready)throw new Error("الباك إند لسه بيتصل");
    const clean=String(username||"").trim().toLowerCase().replace(/^@/,"");
    const cred=await fns.createUserWithEmailAndPassword(auth,email,pass);
    if(clean){const ex=await fns.get(fns.child(fns.ref(db),`usernames/${clean}`)).catch(()=>null);
      if(ex&&ex.exists()&&ex.val()!==cred.user.uid)throw new Error("اليوزرنيم مستخدم قبل كده");
      await fns.set(fns.ref(db,`usernames/${clean}`),cred.user.uid);
      await fns.set(fns.ref(db,`user_auth_lookup/${clean}`),email);}
    const now=Date.now(),today=new Date().toISOString().slice(0,10);
    await fns.set(fns.ref(db,`users/${cred.user.uid}`),{uid:cred.user.uid,
      nickname:nickname||clean||"مستخدم NXL",username:clean,privateGender:"male",bio:"",
      avatarUrl:"",email,joinedAt:now,lastActiveDate:today,lastActiveAt:now,isOnline:true,
      showOnline:true,streakCount:1,dailyQuests:{},points:10,allowConfessions:true});
    return cred.user;}
  const chatId=(a,b)=>[String(a),String(b)].sort().join("_");
  const needUser=()=>{if(!user)throw new Error("سجل دخول الأول");};
  async function pushActivity(targetUid,actionType,detail,extra={}){
    if(!user||!targetUid||targetUid===user.uid)return;
    await fns.push(fns.ref(db,`activities/${targetUid}`),{actorUid:user.uid,
      actorName:NXL.me.name||"مستخدم NXL",actorUsername:NXL.me.username||"",
      actorAvatar:NXL.me.avatarUrl||"",actionType,detail,revealed:!!extra.forceVisible,
      timestamp:Date.now(),...extra}).catch(()=>{});}
  async function sendChatInternal(targetUid,text,extra={}){needUser();const now=Date.now();
    const target=NXL.userById(targetUid);
    const msg={senderId:user.uid,senderName:NXL.me.name||"مستخدم",text:text||"",imageUrl:extra.imageUrl||"",
      videoUrl:extra.videoUrl||"",fileUrl:extra.fileUrl||"",fileName:extra.fileName||"",fileType:extra.fileType||"",
      location:extra.location||null,contact:extra.contact||null,sticker:extra.sticker||"",gif:extra.gif||"",
      audioUrl:extra.audioUrl||"",audioDuration:extra.audioDuration||0,poll:extra.poll||null,
      replyTo:extra.replyTo||null,viewOnce:!!extra.viewOnce,pulse:!!extra.pulse,expiresAt:extra.expiresAt||0,
      secret:!!extra.secret,expiresAt:extra.expiresAt||0,delivered:false,
      readBy:{[user.uid]:true},timestamp:now};
    const r=await fns.push(fns.ref(db,`private_chats/${chatId(user.uid,targetUid)}`),msg);
    const preview=extra.audioUrl?`رسالة صوتية (${extra.audioDuration||0}ث)`:extra.imageUrl?"📷 صورة":extra.videoUrl?"🎥 فيديو":extra.fileUrl?"📄 ملف":extra.location?"📍 موقع":extra.contact?"👤 جهة اتصال":extra.poll?"📊 استطلاع":extra.sticker||extra.gif||text;
    await Promise.allSettled([
      fns.update(fns.ref(db,`users/${user.uid}/chats/${targetUid}`),
        {targetUid,targetNickname:target.name||"",targetUsername:target.username||"",
         targetAvatar:target.avatarUrl||"",lastMessage:preview,lastSenderUid:user.uid,
         timestamp:now,lastTimestamp:now,unreadCount:0}),
      fns.runTransaction(fns.ref(db,`users/${targetUid}/chats/${user.uid}`),curr=>{
        const prev=curr&&typeof curr==="object"?curr:{};
        return{...prev,targetUid:user.uid,targetNickname:NXL.me.name||"",
          targetUsername:NXL.me.username||"",targetAvatar:NXL.me.avatarUrl||"",
          lastMessage:preview,lastSenderUid:user.uid,timestamp:now,lastTimestamp:now,
          unreadCount:(prev.unreadCount||0)+1};})]);
    return r.key;}
  return{init,signIn,signUp,status,levelInfo,queueStateSave,watchPartner,
    get user(){return user;},get ready(){return ready;},
    async signOut(){try{if(user){await fns.set(fns.ref(db,`chats_presence/${user.uid}`),{online:false,lastSeen:Date.now()});await fns.update(fns.ref(db,`users/${user.uid}`),{isOnline:false,lastActiveAt:Date.now()});}}catch(e){}stopListeners();
      if(ready)await fns.signOut(auth);clearReal();
      setStatus("signed-out","سجل دخول بحساب NXL الحقيقي");
      if(NXL.router)NXL.router.go("login");},
    async resetPassword(email){if(!ready)throw new Error("لسه بيتصل");
      await fns.sendPasswordResetEmail(auth,String(email||"").trim());},
    async readPath(path){if(!ready)return null;
      const s=await fns.get(fns.child(fns.ref(db),path));return s.exists()?s.val():null;},
    async setPath(path,value){needUser();await fns.set(fns.ref(db,path),value);return true;},
    async updatePath(path,value){needUser();await fns.update(fns.ref(db,path),value);return true;},
    async pushPath(path,value){needUser();const r=await fns.push(fns.ref(db,path),value);return r.key;},
    listenPath(path,cb){if(!ready)return null;
      return fns.onValue(fns.ref(db,path),s=>cb(s.exists()?s.val():null),()=>cb(null));},
    async claimStreakReward(days,coins){needUser();
      const ref=fns.ref(db,`nxl_meta/streak_rewards/${user.uid}/${days}`);
      const snap=await fns.get(ref);if(snap.exists()&&snap.val())return false;
      await fns.set(ref,true);
      await fns.runTransaction(fns.ref(db,`users/${user.uid}/points`),c=>(Number(c)||0)+coins);
      await fns.push(fns.ref(db,`coin_ledger/${user.uid}`),
        {type:"streak_reward",deltaCoins:coins,note:`مكافأة سلسلة ${days} يوم`,timestamp:Date.now()});
      return true;},
    async likePost(id,on){needUser();const r=fns.ref(db,`posts/${id}/likes/${user.uid}`);
      if(on)await fns.set(r,true);else await fns.remove(r);
      const p=NXL.posts.find(x=>x.id===id);if(on&&p)pushActivity(p.userId,"like","عجبه منشورك ❤️");
      return true;},
    async likeReel(id,on){needUser();const r=fns.ref(db,`reels/${id}/likes/${user.uid}`);
      if(on)await fns.set(r,true);else await fns.remove(r);return true;},
    async commentPost(id,text){needUser();
      await fns.push(fns.ref(db,`posts/${id}/comments`),{userId:user.uid,
        nickname:NXL.me.name,username:NXL.me.username,text,timestamp:Date.now()});
      const p=NXL.posts.find(x=>x.id===id);if(p)pushActivity(p.userId,"comment","علّق على منشورك 💬");
      return true;},
    async commentReel(id,text){needUser();
      await fns.push(fns.ref(db,`reels/${id}/comments`),{userId:user.uid,
        nickname:NXL.me.name,username:NXL.me.username,text,timestamp:Date.now()});return true;},
    async follow(uid,on){needUser();if(!uid||uid===user.uid)return false;
      const target=NXL.userById(uid);
      if(on){await Promise.all([
        fns.set(fns.ref(db,`profile_follows/${uid}/followers/${user.uid}`),
          {name:NXL.me.name||"مستخدم",username:NXL.me.username||"",ts:Date.now()}),
        fns.set(fns.ref(db,`profile_follows/${user.uid}/following/${uid}`),
          {name:target.name||"مستخدم",username:target.username||"",ts:Date.now()})]);
        pushActivity(uid,"follow","بدأ متابعتك ❤️");
      }else await Promise.all([
        fns.remove(fns.ref(db,`profile_follows/${uid}/followers/${user.uid}`)),
        fns.remove(fns.ref(db,`profile_follows/${user.uid}/following/${uid}`))]);
      return true;},
    async createPost({text,caption,imageUrl="",moodTag="",bgStyle="",poll=null,music=null,collabWith=null}={}){
      needUser();const body=String(text||caption||"").trim();
      if(!body&&!imageUrl&&!music)throw new Error("اكتب حاجة أو اختر صورة أو أغنية الأول");
      const r=await fns.push(fns.ref(db,"posts"),{userId:user.uid,nickname:NXL.me.name,
        username:NXL.me.username||"",privateGender:NXL.me.raw?.privateGender||"male",
        isVerified:!!NXL.me.verified,verifiedTitle:NXL.me.verified?(NXL.me.verifiedTitle||"NXL-V"):"",
        avatarUrl:NXL.me.avatarUrl||"",text:body,moodTag,bgStyle,poll,music,imageUrl,
        timestamp:Date.now(),likes:{},collabWith:collabWith||null});
      if(collabWith)for(const uid of collabWith)pushActivity(uid,"collab","دعاك لمنشور تعاوني 🤝",{forceVisible:true,postId:r.key});
      return r.key;},
    async createStory({caption="",imageUrl="",music=null}={}){needUser();
      if(!imageUrl&&!music)throw new Error("اختر صورة أو أغنية للاستوري الأول");
      const r=await fns.push(fns.ref(db,"stories"),{userId:user.uid,
        nickname:NXL.me.name||"مستخدم",username:NXL.me.username||"",
        avatarUrl:NXL.me.avatarUrl||"",imageUrl,caption,music,views:{},reactions:{},
        timestamp:Date.now()});return r.key;},
    async uploadReel(file,caption="",category="",extra={}){needUser();
      if(!file)throw new Error("اختر فيديو الأول");
      if(file.size>40*1024*1024)throw new Error("حجم الفيديو كبير جداً (الحد الأقصى 40 ميجا)");
      const cloud="mmwnaryk",preset="nxl_reels";
      const form=new FormData();form.append("file",file);
      form.append("upload_preset",preset);form.append("folder","nxl-reels");
      const res=await fetch(`https://api.cloudinary.com/v1_1/${cloud}/video/upload`,{method:"POST",body:form});
      const data=await res.json();if(!data.secure_url)throw new Error(data?.error?.message||"فشل رفع الفيديو");
      let url=data.secure_url;
      if(url.includes("/video/upload/")&&!url.includes("/video/upload/f_auto"))
        url=url.replace("/video/upload/","/video/upload/f_auto,q_auto:eco,w_720/");
      const r=await fns.push(fns.ref(db,"reels"),{userId:user.uid,
        nickname:NXL.me.name||"مستخدم",username:NXL.me.username||"",
        avatarUrl:NXL.me.avatarUrl||"",isVerified:!!NXL.me.verified,videoUrl:url,
        caption,category,views:0,likes:{},comments:{},timestamp:Date.now(),...extra});
      return r.key;},
    async updateProfile({name,nickname,bio,avatarUrl}={}){needUser();const patch={};
      if(name||nickname)patch.nickname=name||nickname;
      if(bio!==undefined)patch.bio=bio;if(avatarUrl!==undefined)patch.avatarUrl=avatarUrl;
      await fns.update(fns.ref(db,`users/${user.uid}`),patch);return true;},
    async setNote(text){needUser();
      await fns.update(fns.ref(db,`users/${user.uid}`),{note:text?{text,timestamp:Date.now()}:null});
      return true;},
    async block(uid,on=true){needUser();
      const r=fns.ref(db,`users/${user.uid}/blockedUsers/${uid}`);
      if(on)await fns.set(r,true);else await fns.remove(r);return true;},
    ensureChat(targetUid){if(!user||!targetUid||chatTarget===targetUid)return;
      chatTarget=targetUid;if(chatUnsub){try{chatUnsub();}catch(e){}}
      chatAuxUnsubs.forEach(u=>{try{u();}catch(e){}});chatAuxUnsubs=[];
      const q=fns.query(fns.ref(db,`private_chats/${chatId(user.uid,targetUid)}`),fns.limitToLast(45));
      chatUnsub=fns.onValue(q,s=>{const a=[];const now=Date.now();
        if(s.exists())s.forEach(c=>{const m=c.val()||{};if(m.expiresAt&&m.expiresAt<now)return;
          a.push({id:c.key,me:m.senderId===user.uid,senderId:m.senderId||"",
          senderName:m.senderName||"",text:m.text||"",imageUrl:m.imageUrl||"",videoUrl:m.videoUrl||"",fileUrl:m.fileUrl||"",fileName:m.fileName||"",location:m.location||null,contact:m.contact||null,sticker:m.sticker||"",gif:m.gif||"",
          audioUrl:m.audioUrl||"",audioDuration:m.audioDuration||0,poll:m.poll||null,
          replyTo:m.replyTo||null,reactions:m.reactions||{},timestamp:m.timestamp||0,
          editedAt:m.editedAt||0,deleted:!!m.deleted,time:rel(m.timestamp),
          read:!!(m.readBy&&m.readBy[targetUid]),real:true});});
        NXL.realData.chatMessages[targetUid]=a;
        const row=NXL.messages.find(x=>x.id===targetUid);if(row)row.chat=a;
        afterData();},()=>{});
      const cid=chatId(user.uid,targetUid);
      try{fns.set(fns.ref(db,`chats_presence/${cid}/${user.uid}`),true);
        fns.onDisconnect(fns.ref(db,`chats_presence/${cid}/${user.uid}`)).remove();}catch(e){}
      chatAuxUnsubs.push(fns.onValue(fns.ref(db,`chats_typing/${cid}/${targetUid}`),s=>{
        NXL.realData.chatTyping[targetUid]=s.exists()&&s.val()&&s.val().typing&&Date.now()-(s.val().at||0)<6000;afterData();},()=>{}));
      chatAuxUnsubs.push(fns.onValue(fns.ref(db,`chats_presence/${cid}/${targetUid}`),s=>{
        NXL.realData.chatPresence[targetUid]=s.exists()&&s.val()===true?{online:true}:null;afterData();},()=>{}));
      chatAuxUnsubs.push(fns.onValue(fns.ref(db,`chats_meta/${cid}`),s=>{
        NXL.realData.chatMeta[targetUid]=s.exists()?s.val():null;afterData();},()=>{}));
      this.markChatRead(targetUid).catch(()=>{});},
    watchChat(targetUid,cb){this.ensureChat(targetUid);if(cb)cb(NXL.realData.chatMessages[targetUid]||[]);return chatUnsub;},
    async loadChat(targetUid){needUser();this.ensureChat(targetUid);
      return NXL.realData.chatMessages[targetUid]||[];},
    async markChatRead(targetUid){needUser();
      await fns.update(fns.ref(db,`users/${user.uid}/chats/${targetUid}`),{unreadCount:0}).catch(()=>{});
      const s=await fns.get(fns.query(fns.ref(db,`private_chats/${chatId(user.uid,targetUid)}`),fns.limitToLast(45))).catch(()=>null);
      if(s&&s.exists()){const jobs=[];s.forEach(c=>{const m=c.val()||{};
        if(m.senderId!==user.uid&&!(m.readBy&&m.readBy[user.uid]))
          jobs.push(fns.set(fns.ref(db,`private_chats/${chatId(user.uid,targetUid)}/${c.key}/readBy/${user.uid}`),true));});
        await Promise.allSettled(jobs);}return true;},
    async setTyping(targetUid,on){if(!user||!targetUid)return;
      await fns.set(fns.ref(db,`chats_typing/${chatId(user.uid,targetUid)}/${user.uid}`),
        {typing:!!on,at:Date.now()}).catch(()=>{});},
    async sendChat(targetUid,text,extra={}){return sendChatInternal(targetUid,text,extra);},
    async editChat(targetUid,msgId,text){needUser();
      await fns.update(fns.ref(db,`private_chats/${chatId(user.uid,targetUid)}/${msgId}`),
        {text,editedAt:Date.now()});return true;},
    async deleteChat(targetUid,msgId){needUser();
      await fns.update(fns.ref(db,`private_chats/${chatId(user.uid,targetUid)}/${msgId}`),
        {deleted:true,text:"",imageUrl:"",audioUrl:""});return true;},
    async pinChatMessage(targetUid,msg){needUser();
      if(!msg){await fns.remove(fns.ref(db,`chats_meta/${chatId(user.uid,targetUid)}/pinnedMessage`));return true;}
      await fns.update(fns.ref(db,`chats_meta/${chatId(user.uid,targetUid)}`),
        {pinnedMessage:{id:msg.id||msg,text:msg.text||"",senderName:msg.senderName||NXL.me.name||"",pinnedAt:Date.now()}});return true;},
    async votePoll(targetUid,msgId,option){needUser();
      await fns.set(fns.ref(db,`private_chats/${chatId(user.uid,targetUid)}/${msgId}/poll/votes/${user.uid}`),option);return true;},
    async reactChat(targetUid,msgId,emoji){needUser();
      await fns.set(fns.ref(db,`private_chats/${chatId(user.uid,targetUid)}/${msgId}/reactions/${user.uid}`),emoji);
      return true;},
    async replyConfession(id,text){needUser();
      await fns.update(fns.ref(db,`confessions/${user.uid}/${id}`),{ownerReply:text,lastActivity:Date.now()});
      return true;},
    async sendConfession(targetUid,text){needUser();const now=Date.now();
      const r=await fns.push(fns.ref(db,`confessions/${targetUid}`),{ownerUid:targetUid,text,
        senderUid:user.uid,senderNickname:NXL.me.name||null,senderUsername:NXL.me.username||null,
        senderAvatar:NXL.me.avatarUrl||"",revealStatus:"hidden",ownerReply:"",
        timestamp:now,lastActivity:now});return r.key;},
    async claimGift(actId,giftId,amount){needUser();
      const giftRef=fns.ref(db,`coin_ledger/${user.uid}/${giftId}`);
      const snap=await fns.get(giftRef);
      if(!snap.exists()||snap.val().claimed===true)return false;
      const add=Math.max(1,Number(snap.val().deltaCoins||amount)||0);
      await fns.update(giftRef,{claimed:true,claimedAt:Date.now()});
      await fns.runTransaction(fns.ref(db,`users/${user.uid}/points`),c=>(Number(c)||0)+add);
      if(actId)await fns.update(fns.ref(db,`activities/${user.uid}/${actId}`),{claimed:true}).catch(()=>{});
      return add;},
    async sendCoinGift(targetUid,amount){needUser();
      const gross=Math.floor(Number(amount)||0);
      if(gross<20||gross>5000)throw new Error("التحويل من 20 إلى 5000 عملة");
      const net=Math.floor(gross*0.9);
      const ok=await fns.runTransaction(fns.ref(db,`users/${user.uid}/points`),
        c=>{const cur=Number(c)||0;return cur>=gross?cur-gross:undefined;});
      if(!ok.committed)throw new Error("عملاتك مش كفاية");
      const giftRef=await fns.push(fns.ref(db,`coin_ledger/${targetUid}`),
        {type:"transfer_gift_pending",deltaCoins:net,note:`هدية من @${NXL.me.username}`,
         fromUid:user.uid,claimed:false,timestamp:Date.now()});
      await pushActivity(targetUid,"coin_gift","هدية عملات قابلة للاستلام 🎁",
        {forceVisible:true,kind:"coin_gift",giftId:giftRef.key,giftAmount:net});
      return net;},
    async requestVerification(reason,extra={}){needUser();
      await fns.set(fns.ref(db,`verification_requests/${user.uid}`),{uid:user.uid,
        nickname:NXL.me.name||"",username:NXL.me.username||"",reason,...extra,status:"pending",submittedAt:Date.now()});
      await fns.update(fns.ref(db,`users/${user.uid}`),{verificationRequestStatus:"pending"}).catch(()=>{});
      return true;},
    async addTimeCapsule(text,hours=24){needUser();
      const r=await fns.push(fns.ref(db,`time_capsules/${user.uid}`),
        {text,unlockAt:Date.now()+Number(hours)*36e5,createdAt:Date.now()});return r.key;},
    async spendCoins(cost,type="spend",note=""){needUser();const need=Math.max(0,Math.round(Number(cost)||0));
      if(!need)return true;let ok=false;
      await fns.runTransaction(fns.ref(db,`users/${user.uid}/points`),c=>{const bal=Number(c)||0;
        if(bal<need)return;ok=true;return bal-need;});
      if(ok)await fns.push(fns.ref(db,`coin_ledger/${user.uid}`),
        {type,deltaCoins:-need,note,timestamp:Date.now()}).catch(()=>{});
      return ok;},
    async buyCosmetic(item){needUser();const owned=NXL.me.ownedCosmetics||{};
      if(!owned[item.id]){const paid=await this.spendCoins(item.price,"cosmetic_buy",`شراء ${item.name}`);
        if(!paid)throw new Error("عملاتك مش كفاية");
        await fns.update(fns.ref(db,`users/${user.uid}/ownedCosmetics`),{[item.id]:true});}
      const patch=item.type==="frame"?{activeFrame:item.id}:{activeTitle:item.label||item.name};
      await fns.update(fns.ref(db,`users/${user.uid}`),patch);return true;},
    async activateGhost(){needUser();if((NXL.me.ghostModeUntil||0)>Date.now())return NXL.me.ghostModeUntil;
      const paid=await this.spendCoins(20,"ghost_mode","تفعيل وضع الشبح 24 ساعة");
      if(!paid)throw new Error("تحتاج 20 عملة");
      const until=Date.now()+864e5;await fns.update(fns.ref(db,`users/${user.uid}`),
        {ghostModeUntil:until,isOnline:false});return until;},
    async updateSettings(patch){needUser();await fns.update(fns.ref(db,`users/${user.uid}`),patch);return true;},
    async report(kind,id,detail=""){needUser();
      const r=await fns.push(fns.ref(db,"app_feedback"),{uid:user.uid,username:NXL.me.username||"",
        kind,targetId:id||"",detail,status:"open",timestamp:Date.now()});return r.key;},
    async viewStory(id){if(!user)return;await fns.set(fns.ref(db,`stories/${id}/views/${user.uid}`),Date.now()).catch(()=>{});},
    async likeStory(id,on){needUser();const r=fns.ref(db,`stories/${id}/likes/${user.uid}`);
      if(on)await fns.set(r,true);else await fns.remove(r);return true;},
    async votePostPoll(id,option){needUser();
      await fns.set(fns.ref(db,`posts/${id}/poll/votes/${user.uid}`),option);return true;},
    async viewReel(id){if(!user)return;
      await fns.runTransaction(fns.ref(db,`reels/${id}/views`),c=>(Number(c)||0)+1).catch(()=>{});},
    async createEntity(kind,{name,desc="",emoji="💬",commands=[],username="",category=""}={}){needUser();
      if(!name)throw new Error("اكتب الاسم الأول");
      const path=`nxl_meta/${kind}`;const r=await fns.push(fns.ref(db,path),
        {name,desc,emoji,commands,username,category,ownerUid:user.uid,ownerName:NXL.me.name||"",
         ownerUsername:NXL.me.username||"",members:{[user.uid]:true},createdAt:Date.now()});
      await fns.set(fns.ref(db,`nxl_meta/memberships/${user.uid}/${kind}/${r.key}`),true).catch(()=>{});
      return r.key;},
    async joinEntity(kind,id,on){needUser();
      const r=fns.ref(db,`nxl_meta/${kind}/${id}/members/${user.uid}`);
      if(on)await fns.set(r,true);else await fns.remove(r);
      const m=fns.ref(db,`nxl_meta/memberships/${user.uid}/${kind}/${id}`);
      if(on)await fns.set(m,true);else await fns.remove(m);return true;},
    ensureEntity(kind,id){if(!user||!kind||!id)return;const key=kind+":"+id;
      if(entityTarget===key)return;entityTarget=key;
      if(entityUnsub){try{entityUnsub();}catch(e){}}
      const sub=kind==="channels"?"posts":"messages";
      const q=fns.query(fns.ref(db,`nxl_meta/${kind}/${id}/${sub}`),fns.limitToLast(60));
      entityUnsub=fns.onValue(q,s=>{NXL.realData.entityMessages[key]=rows(s).reverse()
        .map(m=>({...m,me:m.senderId===user.uid,time:rel(m.timestamp)}));afterData();},()=>{});},
    async entityMessages(kind,id){needUser();this.ensureEntity(kind,id);
      return NXL.realData.entityMessages[kind+":"+id]||[];},
    async sendEntityMessage(kind,id,text,extra={}){needUser();const sub=kind==="channels"?"posts":"messages";
      const r=await fns.push(fns.ref(db,`nxl_meta/${kind}/${id}/${sub}`),
        {senderId:user.uid,senderName:NXL.me.name||"",senderUsername:NXL.me.username||"",
         avatarUrl:NXL.me.avatarUrl||"",text:text||"",imageUrl:extra.imageUrl||"",videoUrl:extra.videoUrl||"",
         fileUrl:extra.fileUrl||"",fileName:extra.fileName||"",audioUrl:extra.audioUrl||"",audioDuration:extra.audioDuration||0,
         poll:extra.poll||null,replyTo:extra.replyTo||null,sticker:extra.sticker||"",gif:extra.gif||"",
         location:extra.location||null,contact:extra.contact||null,reactions:{},timestamp:Date.now()});
      await fns.update(fns.ref(db,`nxl_meta/${kind}/${id}`),
        {lastMessage:text||extra.sticker||"رسالة",lastSenderUid:user.uid,updatedAt:Date.now()}).catch(()=>{});
      return r.key;},
    async entityMessageAction(kind,id,msgId,action,value){needUser();
      const sub=kind==="channels"?"posts":"messages";
      const base=`nxl_meta/${kind}/${id}/${sub}/${msgId}`;
      if(action==="react")await fns.set(fns.ref(db,`${base}/reactions/${user.uid}`),value);
      else if(action==="edit")await fns.update(fns.ref(db,base),{text:value,editedAt:Date.now()});
      else if(action==="delete")await fns.update(fns.ref(db,base),{deleted:true,text:"",imageUrl:"",audioUrl:""});
      else if(action==="vote")await fns.set(fns.ref(db,`${base}/poll/votes/${user.uid}`),value);
      else if(action==="pin")await fns.update(fns.ref(db,`nxl_meta/${kind}/${id}`),{pinnedMessage:value});
      return true;},
    async sendGlobal(text,roomId="general",extra={}){needUser();
      const path=roomId==="general"?"global_chat":`global_rooms/${roomId}`;
      const r=await fns.push(fns.ref(db,path),{userId:user.uid,nickname:NXL.me.name||"",
        username:NXL.me.username||"",avatarUrl:NXL.me.avatarUrl||"",text:text||"",imageUrl:extra.imageUrl||"",
        audioUrl:extra.audioUrl||"",audioDuration:extra.audioDuration||0,poll:extra.poll||null,
        replyTo:extra.replyTo||null,sticker:extra.sticker||"",gif:extra.gif||"",reactions:{},timestamp:Date.now()});return r.key;},
    async globalMessageAction(roomId,msgId,action,value){needUser();
      const base=(roomId==="general"?"global_chat":`global_rooms/${roomId}`)+"/"+msgId;
      if(action==="react")await fns.set(fns.ref(db,`${base}/reactions/${user.uid}`),value);
      else if(action==="edit")await fns.update(fns.ref(db,base),{text:value,editedAt:Date.now()});
      else if(action==="delete")await fns.update(fns.ref(db,base),{deleted:true,text:"",imageUrl:"",audioUrl:""});
      else if(action==="vote")await fns.set(fns.ref(db,`${base}/poll/votes/${user.uid}`),value);
      return true;},
    async botMessages(botId){needUser();
      const s=await fns.get(fns.query(fns.ref(db,`nxl_meta/bot_chats/${user.uid}/${botId}/messages`),fns.limitToLast(60)));
      const a=rows(s).reverse().map(m=>({...m,me:m.senderId===user.uid,time:rel(m.timestamp)}));
      NXL.realData.botMessages[botId]=a;afterData();return a;},
    async sendBotMessage(botId,text,fromBot=false,botName=""){needUser();
      const r=await fns.push(fns.ref(db,`nxl_meta/bot_chats/${user.uid}/${botId}/messages`),
        {senderId:fromBot?"bot:"+botId:user.uid,senderName:fromBot?botName:(NXL.me.name||""),text,timestamp:Date.now()});
      await this.botMessages(botId).catch(()=>{});return r.key;},
    async deleteConfession(id){needUser();await fns.remove(fns.ref(db,`confessions/${user.uid}/${id}`));return true;},
    async watchLive(hostUid){if(!hostUid)return;if(liveUnsub){try{liveUnsub();}catch(e){}}
      liveUnsub=fns.onValue(fns.query(fns.ref(db,`nxl_meta/live_sessions/${hostUid}/comments`),fns.limitToLast(60)),
        s=>{NXL.realData.liveComments[hostUid]=rows(s).reverse();afterData();},()=>{});},
    async createBroadcastList(name,desc,recipientIds){needUser();
      const r=await fns.push(fns.ref(db,`nxl_meta/broadcast_lists/${user.uid}`),
        {name,desc:desc||"",recipientIds:recipientIds||[],createdAt:Date.now()});return r.key;},
    async sendBroadcast(list,text){needUser();const ids=(list&&list.recipientIds)||[];
      for(const id of ids)await sendChatInternal(id,text);
      if(list&&list.id)await fns.update(fns.ref(db,`nxl_meta/broadcast_lists/${user.uid}/${list.id}`),
        {lastText:text,lastSentAt:Date.now()}).catch(()=>{});
      return ids.length;},
    async setPartner(partner){needUser();const s=NXL.state.get();s.mega.partner=partner;NXL.state.save();watchPartner();return true;},
    async sendCoupleMessage(text){needUser();const partner=NXL.state.get().mega.partner;
      const pid=partner&&(partner.id||partner.uid);if(!pid)throw new Error("اختار شريكك الأول");
      const pair=[user.uid,pid].sort().join("_");
      const r=await fns.push(fns.ref(db,`nxl_meta/couple_channels/${pair}/messages`),
        {senderId:user.uid,senderName:NXL.me.name||"",text,timestamp:Date.now()});return r.key;},
    async startLive(title="بث NXL"){needUser();
      await fns.set(fns.ref(db,`nxl_meta/live_sessions/${user.uid}`),
        {hostUid:user.uid,hostName:NXL.me.name||"",hostUsername:NXL.me.username||"",
         avatarUrl:NXL.me.avatarUrl||"",title,status:"live",likes:0,startedAt:Date.now(),createdAt:Date.now()});
      return user.uid;},
    async endLive(){needUser();await fns.update(fns.ref(db,`nxl_meta/live_sessions/${user.uid}`),
      {status:"ended",endedAt:Date.now()});return true;},
    async liveComment(hostUid,text){needUser();
      const r=await fns.push(fns.ref(db,`nxl_meta/live_sessions/${hostUid}/comments`),
        {senderId:user.uid,senderName:NXL.me.name||"",senderUsername:NXL.me.username||"",text,timestamp:Date.now()});
      return r.key;},
    async liveLike(hostUid){needUser();
      await fns.runTransaction(fns.ref(db,`nxl_meta/live_sessions/${hostUid}/likes`),c=>(Number(c)||0)+1);return true;},
    async saveFeature(key,value){needUser();await fns.set(fns.ref(db,`nxl_meta/${key}/${user.uid}`),value);return true;}

  };
})();
NXL.screens=NXL.screens||{};
NXL.screens.login=()=>{
  const st=NXL.backend.status,esc=NXL.ui.esc;
  return `<div class="section"><div class="card" style="text-align:center">
    <img src="image.png" alt="NXL" style="width:92px;height:92px;border-radius:26px;object-fit:cover">
    <div class="logo grad-text" style="font-size:2.2rem">NXL</div>
    <div class="bold" style="font-size:1.15rem;margin:6px 0">حساب NXL الحقيقي</div>
    <p class="muted small" id="backend-status" style="line-height:1.8;margin-bottom:14px">${esc(st.mode==="real"?"متصل بقاعدة NXL الحقيقية ✓":st.reason)}</p>
    ${NXL.backend.user
      ?`<p style="line-height:1.9">مسجل دخول كـ <b>@${esc(NXL.me.username)}</b> — كل البيانات اللي شايفها حقيقية من قاعدة NXL.</p>
        <button class="btn btn-primary btn-block" style="margin-top:14px" data-action="nav" data-route="home">فتح NXL</button>
        <button class="btn btn-block" style="margin-top:10px" data-action="x-signout">تسجيل الخروج</button>`
      :`<form id="x-login-form" style="text-align:right">
          <input class="input" id="x-login-id" placeholder="البريد الإلكتروني أو @username" autocomplete="username" required style="margin-bottom:10px">
          <input class="input" id="x-login-pass" type="password" placeholder="كلمة المرور" autocomplete="current-password" required style="margin-bottom:12px">
          <button class="btn btn-primary btn-block">دخول بحساب NXL</button></form>
        <form id="x-signup-form" style="text-align:right;margin-top:18px">
          <div class="bold" style="margin-bottom:10px">حساب جديد</div>
          <input class="input" id="x-signup-email" type="email" placeholder="البريد الإلكتروني" autocomplete="email" required style="margin-bottom:10px">
          <input class="input" id="x-signup-name" placeholder="اسمك على NXL" autocomplete="name" style="margin-bottom:10px">
          <input class="input" id="x-signup-user" placeholder="@username (إنجليزي وأرقام)" autocomplete="username" style="margin-bottom:10px">
          <input class="input" id="x-signup-pass" type="password" placeholder="كلمة مرور 6 أحرف على الأقل" autocomplete="new-password" required style="margin-bottom:12px">
          <button class="btn btn-block">إنشاء حساب</button></form>
        <form id="x-reset-form" style="text-align:right;margin-top:18px">
          <div class="bold" style="margin-bottom:10px">نسيت كلمة المرور؟</div>
          <input class="input" id="x-reset-email" type="email" placeholder="البريد الإلكتروني" autocomplete="email" required style="margin-bottom:10px">
          <button class="btn btn-block">إرسال رابط الاستعادة</button></form>
        <p class="muted small" style="line-height:1.8;margin-top:12px">نفس حسابك وبياناتك في تطبيق NXL الحالي، على نفس قاعدة البيانات.</p>`}
  </div></div>`;};
