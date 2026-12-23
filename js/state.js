/* Persistent app state (localStorage). Backend sync hooks in here later. */
NXL.state = (() => {
  const KEY = "nxl-meta-state-v1";
  const defaults = { theme:"dark", likes:{}, saves:{}, follows:{}, profileTab:"posts",
    settings:{ notif:true, private:false, dark:true, online:true, mentions:true },
    couple:{ answers:{}, streak:0, lastDay:"", challengeDone:{}, memories:[], startDate:"" },
    readNotifs:false, notifReadAt:0, bio:"", timeLimit:"ساعة",
    surprises:{ gratitude:[], wishlist:[] },
    mega:{ folder:"الكل", chatQuery:"", pinned:{}, archived:{}, muted:{}, reactions:{},
      starred:{}, edited:{}, deleted:{}, scheduled:[], pollVotes:{}, chatTheme:"وردي",
      disappearing:{}, secret:{}, replyTo:null, joinedChannels:{}, joinedGroups:{},
      botUsed:{}, broadcastSent:[], statusText:"", callLog:[], savedMsgs:[],
      closeFriends:{}, notes:[], sarahaReplies:{}, calendar:[], wallet:{balance:0,goals:[]},
      vault:[], moodShare:false, locShare:false, safeCheckin:"", health:{}, aiChat:[],
      liveOn:false, insightsRange:"30", verified:false, storyStickers:[],
      highlightsEdit:[], collab:{}, remix:{}, streakRewards:{}, discoveryLiked:{},
      coupleChannel:[], slowMode:{}, bcJoined:{}, chatSearch:"", chatFind:"",
      ccPosts:[], mood:"", typing:{}, pickerOpen:true, pickerTab:"emoji", legacy:{}, partner:null, aiLoading:false, liveHost:"", stickerPack:"sp1", draft:{}, replyTo:null, forwarding:null, editing:null, reactTo:null } };
  let s;
  try { s = Object.assign({}, defaults, JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch(e){ s = Object.assign({}, defaults); }
  s.settings = Object.assign({}, defaults.settings, s.settings);
  s.couple = Object.assign({}, defaults.couple, s.couple);
  s.surprises = Object.assign({}, defaults.surprises, s.surprises);
  s.mega = Object.assign({}, defaults.mega, s.mega);
  s.mega.wallet = Object.assign({}, defaults.mega.wallet, s.mega.wallet);
  delete s.myPosts; delete s.chatExtra;
  ["pinned","archived","muted","reactions","starred","edited","deleted","pollVotes","disappearing","secret","joinedChannels","joinedGroups","joinedCommunities","botUsed","broadcastSel","slowMode","closeFriends","sarahaReplies","sarahaDeleted","health","collab","remix","streakRewards","discoveryLiked","bcJoined","draft","legacy"].forEach(k=>{if(!s.mega[k]||typeof s.mega[k]!=="object"||Array.isArray(s.mega[k]))s.mega[k]={};});
  ["scheduled","savedMsgs","notes","calendar","vault","aiChat","storyStickers","highlightsEdit","ccPosts","broadcastSent"].forEach(k=>{if(!Array.isArray(s.mega[k]))s.mega[k]=[];});

  /* --- Update safety: read old-app localStorage keys, never delete/rename them.
     Old keys preserved: nxl_saved_posts, nxl_ultra_datasaver, nxl_gemini_api_key,
     nxl_cached_uid, nxl_cached_user, nxl_app_lock_pin, nxl_chat_theme_{uid},
     nxl_chat_msgs_{chatId}, nxl_daily_habits, nxl_reel_prefs, nxl_recent_music,
     nxl_pending_ref, nxl_haptics_off, nxl_wa_wp_idx, nxl_cd_event, nxl_spin_date,
     nxl_mystery_date, nxl_saved_kb, nxl_bell_{uid}, nxl_vault_pin_{uid}. --- */
  try {
    const savedOld = JSON.parse(localStorage.getItem("nxl_saved_posts") || "[]");
    if (Array.isArray(savedOld)) savedOld.forEach(id => { if (!(id in s.saves)) s.saves[id] = true; });
    s.legacy = { cachedUid: localStorage.getItem("nxl_cached_uid") || "",
      ultraSaver: localStorage.getItem("nxl_ultra_datasaver") === "1",
      hasGeminiKey: !!localStorage.getItem("nxl_gemini_api_key") };
  } catch(e){ s.legacy = {}; }
  const save = () => { try{ localStorage.setItem(KEY, JSON.stringify(s)); }catch(e){}
    try{ if(window.NXL.backend&&NXL.backend.queueStateSave)NXL.backend.queueStateSave(s); }catch(e){} };
  return { get:()=>s, save,
    toggle:(bag,id)=>{ s[bag][id]=!s[bag][id]; save(); return s[bag][id]; } };
})();
