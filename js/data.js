/* NXL data layer — demo data now, Firebase adapter later (same shape). */
window.NXL = window.NXL || {};
NXL.demo = true;
NXL.me = { username:"mohamed.nxl", name:"Mohamed", bio:"صانع محتوى 💪\nNXL — مساحة للحب والشركاء ❤️", posts:3, followers:511, following:62, initial:"M" };
NXL.users = [
  {id:"u1",username:"sara.love",name:"سارة",initial:"س",hue:330},
  {id:"u2",username:"omar.heart",name:"عمر",initial:"ع",hue:20},
  {id:"u3",username:"nour.x",name:"نور",initial:"ن",hue:265},
  {id:"u4",username:"karim.7",name:"كريم",initial:"ك",hue:200},
  {id:"u5",username:"layla.m",name:"ليلى",initial:"ل",hue:350},
  {id:"u6",username:"youssef",name:"يوسف",initial:"ي",hue:150}
];
NXL.posts = [
  {id:"p1",user:"u1",label:"أول قهوة مع بعض ☕",caption:"بعض اللحظات الصغيرة بتغيّر كل حاجة ❤️",likes:248,comments:[{user:"nour.x",text:"ربنا يخليكم لبعض 😍"}],time:"قبل ساعة",hue:330},
  {id:"p2",user:"u3",label:"غروب ما يتنسيش 🌇",caption:"المكان حلو… والصحبة أحلى",likes:512,comments:[{user:"omar.heart",text:"الصورة دي تحفة"}],time:"قبل 3 ساعات",hue:25},
  {id:"p3",user:"u2",label:"ضحكتك هي العنوان 😂",caption:"يوم عادي بقى ذكرى",likes:189,comments:[],time:"أمس",hue:265}
];
NXL.reels = [
  {id:"r1",user:"u5",label:"ثانية واحدة بتغيّر كل حاجة ⏱️",caption:"ركّز في الثانية دي…",likes:1204,hue:340},
  {id:"r2",user:"u4",label:"لما تشوفها جاية ❤️",caption:"القلب سبق الكلام",likes:876,hue:15},
  {id:"r3",user:"u1",label:"أغنيتنا 🎧",caption:"كل مرة بسمعها بفتكرك",likes:643,hue:280}
];
NXL.explore = ["حب","شركاء","ذكريات","قهوة","سفر","أغاني","ضحك","غروب","هدايا","مواعيد","صور","قصص"].map((t,i)=>({id:"e"+i,label:t,hue:(i*37)%360}));
NXL.messages = [
  {id:"m1",user:"u1",preview:"مستنياك بكرة ❤️",time:"5:40 م",unread:2,chat:[{me:false,text:"إزيك؟ وحشتني"},{me:true,text:"وانتي أكتر ❤️"},{me:false,text:"مستنياك بكرة ❤️"}]},
  {id:"m2",user:"u3",preview:"شفت الريل الجديد؟",time:"4:12 م",unread:0,chat:[{me:false,text:"شفت الريل الجديد؟"},{me:true,text:"أيوه، جامد 🔥"}]},
  {id:"m3",user:"u2",preview:"تمام يا صاحبي",time:"أمس",unread:0,chat:[{me:true,text:"نتقابل الجمعة؟"},{me:false,text:"تمام يا صاحبي"}]}
];
NXL.notifications = [
  {id:"n1",user:"u1",text:"عجبتها صورتك",time:"قبل 10 دقائق",kind:"like"},
  {id:"n2",user:"u3",text:"علّقت: ربنا يخليكم لبعض 😍",time:"قبل ساعة",kind:"comment"},
  {id:"n3",user:"u5",text:"بدأت متابعتك",time:"قبل 3 ساعات",kind:"follow"},
  {id:"n4",user:"u2",text:"ذكرك في تعليق",time:"أمس",kind:"mention"}
];
NXL.highlights = [{label:"❤️",name:"حب"},{label:"⭐",name:"ME"},{label:"🎧",name:"أغاني"},{label:"✈️",name:"سفر"}];
NXL.coupleQuestions = ["إيه أكتر لحظة حسيت فيها إننا قريبين؟","لو نقدر نسافر بكرة، نروح فين؟","إيه الحاجة الصغيرة اللي بعملها وبتفرحك؟","أول انطباع خدته عني كان إيه؟","إيه حلمنا اللي عايزين نحققه السنة دي؟","أغنية بتفكرك بينا؟","إيه أكتر ذكرى بتضحكك معايا؟"];
NXL.coupleChallenges = ["ابعت رسالة حب دلوقتي من غير مناسبة","اختاروا أغنية واسمعوها مع بعض","اكتب 3 حاجات بتحبها في شريكك","خططوا لخروجة صغيرة الأسبوع ده","اتصوروا صورة جديدة مع بعض"];
NXL.userById = id => NXL.users.find(u=>u.id===id) || NXL.users[0];
