/* NXL data layer — real Firebase collections only. Empty means empty. */
window.NXL = window.NXL || {};
NXL.coupleQuestions = ["إيه أكتر لحظة حسيت فيها إننا قريبين؟","لو نقدر نسافر بكرة، نروح فين؟","إيه الحاجة الصغيرة اللي بعملها وبتفرحك؟","أول انطباع خدته عني كان إيه؟","إيه حلمنا اللي عايزين نحققه السنة دي؟","أغنية بتفكرك بينا؟","إيه أكتر ذكرى بتضحكك معايا؟"];
NXL.coupleChallenges = ["ابعت رسالة حب دلوقتي من غير مناسبة","اختاروا أغنية واسمعوها مع بعض","اكتب 3 حاجات بتحبها في شريكك","خططوا لخروجة صغيرة الأسبوع ده","اتصوروا صورة جديدة مع بعض"];
NXL.me = {id:"",username:"",name:"",bio:"",posts:0,followers:0,following:0,initial:"؟",avatarUrl:"",points:0,coins:0,level:1,vip:false,verified:false,real:false};
NXL.users=[]; NXL.posts=[]; NXL.reels=[]; NXL.explore=[]; NXL.messages=[]; NXL.notifications=[]; NXL.highlights=[]; NXL.stories=[];
NXL.realData={activities:[],confessions:[],coinLedger:[],profileFollows:{followers:{},following:{}},
 profileViews:{},dailyQuestion:null,globalRooms:[],globalChat:[],pollBattles:[],weddingContracts:[],
 loveCardRequests:[],friendQuizzes:[],timeCapsules:[],verification:null,calls:[],blockedUsers:{},
 chatMessages:{},chatPresence:{},chatTyping:{},features:{},channels:[],communities:[],groups:[],
 bots:[],broadcastLists:[],liveSessions:[],liveComments:{},coupleMessages:[],partnerSharing:null,entityMessages:{},globalMessages:{},memberships:{},chatMeta:{},botMessages:{}};
NXL.userById = id => NXL.users.find(u=>u.id===id) || (NXL.me && NXL.me.id===id ? NXL.me :
 {id:id||"",username:"مستخدم NXL",name:"مستخدم NXL",initial:"؟",hue:335,avatarUrl:"",missing:true});
NXL.isFollowing = id => !!(NXL.realData.profileFollows && NXL.realData.profileFollows.following &&
 NXL.realData.profileFollows.following[id]);
