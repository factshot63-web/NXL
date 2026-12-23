/* NXL feature containers — populated from Firebase by js/backend.js.
   Static catalogs are UI choices only, never people or activity. */
window.NXL = window.NXL || {};
NXL.catalog = {
  folders:["الكل","غير مقروءة","المفضلة","المجموعات","القنوات","المؤرشفة"],
  stickers:[
    {id:"sp1",pack:"حب وقلوب",items:["❤️","💞","🥰","😍","💋","🫶","💌","🌹"]},
    {id:"sp2",pack:"ضحك وردود",items:["😂","🤣","🙈","😉","🥹","🔥","👏","🎉"]},
    {id:"sp3",pack:"كلام سريع",items:["تمام ✅","وحشتني 🥺","جاي 🏃","استنى ⏳","برافو 👏","تصبح على خير 🌙"]}],
  gifLabels:["عناق","ضحك","قلوب","رقص فرحة","تصفيق","مفاجأة","قهوة","وداع لطيف"],
  reactions:["❤️","😂","😮","😢","🔥","👏","🙏"],
  aiStarters:["اقترحلي فكرة موعد بميزانية صغيرة 🌙","اكتبلي رسالة حب قصيرة 💌",
    "أفكار هدية لعيد ميلادها؟ 🎁","ساعدني أصلّح خناقة صغيرة بهدوء 🫂"],
  consent:"المشاركة بموافقة الطرفين فقط، وتقدر توقفها في أي وقت."
};
NXL.emptyMegaData = () => ({folders:NXL.catalog.folders,groups:[],communities:[],channels:[],
 bots:[],calls:[],broadcastLists:[],stickers:NXL.catalog.stickers,gifLabels:NXL.catalog.gifLabels,
 reactions:NXL.catalog.reactions,pollTemplates:[],closeFriends:[],notes:[],saraha:[],discovery:[],
 calendar:[],wallet:{currency:"عملة",balance:0,goals:[]},vault:[],health:null,insights:null,
 aiStarters:NXL.catalog.aiStarters,consent:NXL.catalog.consent,liveNow:[]});
NXL.megaData = NXL.emptyMegaData();
