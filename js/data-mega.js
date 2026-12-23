/* NXL mega data — DEMO ONLY (بيانات تجريبية للعرض). Same shape a Firebase adapter would return later.
   Load after js/data.js. Screens read NXL.megaData; user changes live in NXL.state.get().mega. */
window.NXL = window.NXL || {};
NXL.megaData = {
  demo: true,
  demoLabel: "بيانات تجريبية للعرض فقط — مش حسابات أو أرقام حقيقية",

  /* مجلدات المحادثات (folder chips) — state.mega.folder holds the active label */
  folders: ["الكل", "غير مقروءة", "المفضلة", "المجموعات", "القنوات", "المؤرشفة"],

  /* مجموعات: topics = مواضيع/قنوات فرعية، members = عدد، memberIds من NXL.users، slowMode بالثواني (0 = مقفول) */
  groups: [
    { id: "g1", name: "أصحاب القلب ❤️", handle: "as7ab.el2alb", emoji: "❤️", hue: 335, initial: "أ",
      desc: "مساحتنا الصغيرة: ضحك وذكريات وخطط خروجات", privacy: "خاصة", members: 128, memberIds: ["u1", "u3", "u5", "u2"],
      admins: ["u1"], unread: 4, pinned: true, muted: false, slowMode: 0, lastMsg: "سارة: مين جاي الجمعة؟", time: "5:12 م",
      rules: ["احترام الكل", "من غير سبام", "الصور الشخصية بإذن صاحبها"],
      topics: [
        { id: "g1t1", name: "عام", emoji: "💬", unread: 4, preview: "مين جاي الجمعة؟" },
        { id: "g1t2", name: "خروجات وخطط", emoji: "🗺️", unread: 0, preview: "نروح الكورنيش السبت؟" },
        { id: "g1t3", name: "ذكريات وصور", emoji: "📸", unread: 0, preview: "صورة من أول خروجة" },
        { id: "g1t4", name: "أغاني", emoji: "🎧", unread: 1, preview: "الأغنية دي هتعجبكم" }
      ] },
    { id: "g2", name: "ثنائيات NXL", handle: "nxl.couples", emoji: "💑", hue: 18, initial: "ث",
      desc: "للشركاء: أفكار مواعيد، تحديات أسبوعية، ودعم لبعض", privacy: "عامة", members: 3420, memberIds: ["u1", "u2", "u3", "u4", "u5", "u6"],
      admins: ["u3", "u5"], unread: 12, pinned: false, muted: false, slowMode: 30, lastMsg: "نور: تحدي الأسبوع نزل 🔥", time: "4:48 م",
      rules: ["من غير إعلانات", "خصوصية الشريك خط أحمر", "الوضع البطيء شغال وقت الزحمة"],
      topics: [
        { id: "g2t1", name: "إعلانات", emoji: "📣", unread: 1, preview: "تحدي الأسبوع: رسالة من غير مناسبة" },
        { id: "g2t2", name: "أفكار مواعيد", emoji: "🌙", unread: 8, preview: "عشا على السطح بميزانية صغيرة" },
        { id: "g2t3", name: "أسئلة وفضفضة", emoji: "🫂", unread: 3, preview: "إزاي بنحل الخناقات الصغيرة؟" },
        { id: "g2t4", name: "مناسباتنا", emoji: "🎂", unread: 0, preview: "عيد ميلاد ليلى قرب" }
      ] },
    { id: "g3", name: "قهوة وضحك ☕", handle: "coffee.w.de7k", emoji: "☕", hue: 38, initial: "ق",
      desc: "ميمز خفيفة وكلام على رواقة، من غير جد زيادة", privacy: "عامة", members: 860, memberIds: ["u2", "u4", "u6"],
      admins: ["u2"], unread: 0, pinned: false, muted: true, slowMode: 10, lastMsg: "عمر: دي ضحكتني أوي 😂", time: "أمس",
      rules: ["ضحك بس، من غير إساءة"],
      topics: [
        { id: "g3t1", name: "ميمز", emoji: "😂", unread: 0, preview: "آخر ميم نزل امبارح" },
        { id: "g3t2", name: "كلام على رواقة", emoji: "🌿", unread: 0, preview: "صباحكم عامل إيه؟" }
      ] },
    { id: "g4", name: "تخطيط السفر ✈️", handle: "safar.plan", emoji: "✈️", hue: 200, initial: "ت",
      desc: "رحلات ثنائية وجماعية: أماكن، ميزانيات، وحجوزات", privacy: "خاصة", members: 64, memberIds: ["u3", "u4", "u6"],
      admins: ["u6"], unread: 2, pinned: false, muted: false, slowMode: 0, lastMsg: "يوسف: لقيت عرض حلو لدهب", time: "الثلاثاء",
      rules: ["شارك مصدر أي عرض", "من غير روابط دفع مشبوهة"],
      topics: [
        { id: "g4t1", name: "عروض", emoji: "🏷️", unread: 2, preview: "عرض دهب ليلتين" },
        { id: "g4t2", name: "شنطة السفر", emoji: "🧳", unread: 0, preview: "قائمة الأساسيات" }
      ] }
  ],

  /* مجتمعات: مظلة بتجمع مجموعات وقنوات حوالين اهتمام واحد */
  communities: [
    { id: "c1", name: "مجتمع الحب والشركاء", emoji: "💞", hue: 335, initial: "ح", category: "علاقات",
      desc: "كل مجموعات وقنوات الثنائيات في مكان واحد", members: 12800, groupsCount: 14, channelsCount: 6, joined: true,
      announcement: "تحدي «رسالة من غير مناسبة» شغال لحد آخر الأسبوع 💌" },
    { id: "c2", name: "تعارف باحترام", emoji: "🤝", hue: 265, initial: "ت", category: "تعارف",
      desc: "اتعرف على ناس شبهك، بقواعد واضحة وخصوصية محفوظة", members: 9400, groupsCount: 9, channelsCount: 3, joined: true,
      announcement: "فعّل التحقق عشان تظهر في الاكتشاف بثقة أعلى" },
    { id: "c3", name: "صناع المحتوى", emoji: "🎬", hue: 20, initial: "ص", category: "محتوى",
      desc: "ريلز وقصص وأفكار نشر، ونقد بنّاء لبعض", members: 5200, groupsCount: 7, channelsCount: 5, joined: false,
      announcement: "مسابقة أفضل ريلز رومانسي بدأت 🎥" },
    { id: "c4", name: "هدايا ومناسبات", emoji: "🎁", hue: 45, initial: "ه", category: "مناسبات",
      desc: "أفكار هدايا لكل ميزانية وتذكير بالمناسبات المهمة", members: 3100, groupsCount: 4, channelsCount: 2, joined: false,
      announcement: "دليل هدايا عيد الميلاد اتحدّث" }
  ],

  /* قنوات بث (broadcast): المشتركين بيستقبلوا بس، والتعليق بالتفاعل */
  channels: [
    { id: "ch1", name: "NXL الرسمية", handle: "nxl.official", emoji: "📣", hue: 335, initial: "N", verified: true,
      desc: "أخبار NXL والمميزات الجديدة أول بأول", subscribers: 45200, unread: 1, muted: false, joined: true,
      posts: [
        { id: "ch1p1", text: "وصلت المجموعات بالمواضيع والقنوات 🎉 جرّبوها وقولولنا رأيكم", time: "اليوم 2:00 م", views: 18200, reactions: { "❤️": 1240, "🔥": 860, "👏": 430 } },
        { id: "ch1p2", text: "تذكير: خصوصيتك عندنا خط أحمر — راجع إعدادات الموافقة في أي وقت 🔒", time: "أمس", views: 15900, reactions: { "❤️": 980, "🙏": 210 } }
      ] },
    { id: "ch2", name: "رسالة حب كل يوم", handle: "love.daily", emoji: "💌", hue: 350, initial: "ر", verified: false,
      desc: "جملة صغيرة توصلك كل صباح، ابعتها للي بتحبه", subscribers: 21400, unread: 3, muted: false, joined: true,
      posts: [
        { id: "ch2p1", text: "«وجودك بيخلي الأيام العادية تستاهل تتعاش» ❤️", time: "اليوم 9:00 ص", views: 9800, reactions: { "❤️": 2100, "🥹": 640 } },
        { id: "ch2p2", text: "«ضحكتك أول حاجة بدوّر عليها في يومي»", time: "أمس 9:00 ص", views: 10400, reactions: { "❤️": 1980, "😍": 720 } }
      ] },
    { id: "ch3", name: "أفكار مواعيد", handle: "date.ideas", emoji: "🌙", hue: 280, initial: "أ", verified: false,
      desc: "فكرة موعد كل يومين، بميزانيات مختلفة", subscribers: 8700, unread: 0, muted: true, joined: true,
      posts: [
        { id: "ch3p1", text: "موعد النهارده: طبخوا أكلة جديدة مع بعض وصوّروا النتيجة 🍝", time: "الثلاثاء", views: 4300, reactions: { "🔥": 310, "❤️": 520 } }
      ] },
    { id: "ch4", name: "أغاني للقلب", handle: "songs.for.heart", emoji: "🎧", hue: 210, initial: "غ", verified: false,
      desc: "ترشيح أغنية رومانسية كل ليلة", subscribers: 15300, unread: 0, muted: false, joined: false,
      posts: [
        { id: "ch4p1", text: "أغنية الليلة: من اللي بتتقال مرة وتفضل في القلب 🎶", time: "أمس 10:00 م", views: 7600, reactions: { "❤️": 890, "🎧": 240 } }
      ] }
  ],

  /* بوتات وتطبيقات مصغرة (mini-apps) */
  bots: [
    { id: "b1", name: "مساعد المواعيد", username: "date_helper_bot", emoji: "🌙", hue: 280, category: "علاقات", miniApp: true, users: 18200,
      desc: "يقترح موعد على حسب مزاجكم وميزانيتكم", commands: ["/موعد", "/ميزانية", "/قريب_مني"] },
    { id: "b2", name: "مذكّر المناسبات", username: "occasions_bot", emoji: "🎂", hue: 45, category: "تنظيم", miniApp: false, users: 26400,
      desc: "يفكرك بأعياد الميلاد والذكريات قبلها بوقت كافي", commands: ["/أضف_مناسبة", "/مناسباتي", "/تذكير"] },
    { id: "b3", name: "هدية على قدك", username: "gift_finder_bot", emoji: "🎁", hue: 335, category: "هدايا", miniApp: true, users: 11900,
      desc: "أفكار هدايا حسب المناسبة والميزانية وذوق شريكك", commands: ["/هدية", "/أفكار", "/حفظ"] },
    { id: "b4", name: "لعبة الأسئلة", username: "couple_quiz_bot", emoji: "❓", hue: 160, category: "ألعاب", miniApp: true, users: 9800,
      desc: "أسئلة خفيفة تقرّبكم من بعض، في المحادثة على طول", commands: ["/العب", "/سؤال", "/النتيجة"] },
    { id: "b5", name: "محفظة الأهداف", username: "goals_wallet_bot", emoji: "👛", hue: 25, category: "فلوس", miniApp: true, users: 7300,
      desc: "تابع أهداف الادخار المشتركة من غير تعقيد", commands: ["/هدفي", "/أضف", "/تقدمي"] },
    { id: "b6", name: "طقس الخروجة", username: "outing_weather_bot", emoji: "🌤️", hue: 200, category: "خدمات", miniApp: false, users: 5400,
      desc: "يقولك الجو مناسب للخروجة ولا نأجلها", commands: ["/الجو", "/بكرة"] }
  ],

  /* سجل المكالمات — userId من NXL.users، direction: واردة/صادرة/فائتة */
  calls: [
    { id: "call1", userId: "u1", type: "video", direction: "واردة", time: "اليوم 4:20 م", duration: "12:34" },
    { id: "call2", userId: "u3", type: "voice", direction: "صادرة", time: "اليوم 1:05 م", duration: "3:48" },
    { id: "call3", userId: "u2", type: "voice", direction: "فائتة", time: "أمس 9:41 م", duration: "—" },
    { id: "call4", userId: "u5", type: "video", direction: "صادرة", time: "أمس 6:15 م", duration: "25:02" },
    { id: "call5", userId: "u4", type: "voice", direction: "واردة", time: "الثلاثاء", duration: "1:17" },
    { id: "call6", userId: "u6", type: "video", direction: "فائتة", time: "الاثنين", duration: "—" }
  ],

  /* قوائم البث: رسالة واحدة توصل لكل واحد كأنها خاصة */
  broadcastLists: [
    { id: "bl1", name: "الأقرب لقلبي", desc: "لأخباري الحلوة أول بأول", recipientIds: ["u1", "u3", "u5"], lastSent: "أمس", lastText: "عندي خبر حلو… هقولكم قريب ❤️" },
    { id: "bl2", name: "أصحاب الخروجات", desc: "تنسيق الطلعات والمواعيد", recipientIds: ["u2", "u4", "u6", "u3"], lastSent: "الثلاثاء", lastText: "السبت الجاي فاضيين؟" },
    { id: "bl3", name: "العيلة", desc: "مناسبات وتجمعات", recipientIds: ["u1", "u5"], lastSent: "من أسبوع", lastText: "التجمع عندنا الجمعة الجاية" }
  ],

  /* ملصقات وGIF — items إيموجي/نص قصير، وgifLabels أوصاف بحث جاهزة */
  stickers: [
    { id: "sp1", pack: "حب وقلوب", items: ["❤️", "💞", "🥰", "😍", "💋", "🫶", "💌", "🌹"] },
    { id: "sp2", pack: "ضحك وردود", items: ["😂", "🤣", "🙈", "😉", "🥹", "🔥", "👏", "🎉"] },
    { id: "sp3", pack: "كلام سريع", items: ["تمام ✅", "وحشتني 🥺", "جاي 🏃", "استنى ⏳", "برافو 👏", "تصبح على خير 🌙"] }
  ],
  gifLabels: ["عناق", "ضحك", "قلوب", "رقص فرحة", "تصفيق", "مفاجأة", "قهوة", "وداع لطيف"],
  reactions: ["❤️", "😂", "😮", "😢", "🔥", "👏", "🙏"],

  /* قوالب استطلاعات جاهزة */
  pollTemplates: [
    { id: "pt1", category: "خروجات", question: "نخرج فين الجمعة؟", options: ["كورنيش 🌊", "كافيه ☕", "سينما 🎬", "قعدة بيت 🏠"], multiple: false, anonymous: false },
    { id: "pt2", category: "أكل", question: "نتعشى إيه النهارده؟", options: ["بيتزا 🍕", "سوشي 🍣", "مشويات 🔥", "أكلة بيت 🍲"], multiple: false, anonymous: false },
    { id: "pt3", category: "ثنائيات", question: "إيه أحلى لحظة في يومكم مع بعض؟", options: ["قهوة الصبح ☕", "مكالمة بالليل 🌙", "مشوار سوا 🚶", "ضحكة من القلب 😂"], multiple: true, anonymous: true },
    { id: "pt4", category: "سفر", question: "رحلتنا الجاية تكون فين؟", options: ["دهب 🤿", "الساحل 🏖️", "الأقصر 🏛️", "سيوة 🌴"], multiple: false, anonymous: false },
    { id: "pt5", category: "مجموعة", question: "معاد التجمع الجاي؟", options: ["الخميس بالليل", "الجمعة العصر", "السبت بالليل"], multiple: false, anonymous: true }
  ],

  /* الأصدقاء المقربون (close friends) — ids من NXL.users */
  closeFriends: ["u1", "u3", "u5"],

  /* ملاحظات قصيرة فوق المحادثات (notes row) */
  notes: [
    { id: "note0", userId: "me", text: "مزاجي: قهوة وهدوء ☕", time: "الآن", hue: 335 },
    { id: "note1", userId: "u1", text: "مستنية الجمعة ❤️", time: "قبل ساعة", hue: 330 },
    { id: "note2", userId: "u3", text: "أغنية جديدة في بالي 🎧", time: "قبل ساعتين", hue: 265 },
    { id: "note3", userId: "u5", text: "يوم طويل… بس حلو 🌙", time: "قبل 3 ساعات", hue: 350 },
    { id: "note4", userId: "u2", text: "مين للكورة بكرة؟ ⚽", time: "أمس", hue: 20 }
  ],

  /* صراحة: رسائل مجهولة واردة (تجريبية) — من غير أي هوية للمرسل */
  saraha: [
    { id: "sr1", text: "ضحكتك بتغيّر مود أي مكان تدخله، خليك كده على طول 😊", time: "قبل 20 دقيقة", read: false, replied: false },
    { id: "sr2", text: "إنت من الناس اللي وجودهم بيطمن، شكرًا إنك دايمًا بتسمع", time: "قبل ساعتين", read: false, replied: false },
    { id: "sr3", text: "بصراحة؟ ذوقك في الأغاني جامد، شاركنا أكتر 🎧", time: "أمس", read: true, replied: true },
    { id: "sr4", text: "نفسي أعرف إيه سر طاقتك الحلوة دي كل يوم", time: "من يومين", read: true, replied: false }
  ],

  /* اكتشاف/تعارف: compatibility نسبة توافق تجريبية من الاهتمامات المشتركة */
  discovery: [
    { id: "d1", userId: "u5", name: "ليلى", age: 24, city: "المنصورة", hue: 350, initial: "ل", compatibility: 94,
      bio: "بحب القهوة على رواقة، الأغاني القديمة، والمشاوير الطويلة من غير خطة", interests: ["قهوة", "أغاني", "سفر", "تصوير"], distanceKm: 3, verified: true },
    { id: "d2", userId: "u3", name: "نور", age: 26, city: "طنطا", hue: 265, initial: "ن", compatibility: 89,
      bio: "صانعة محتوى، بحب الغروب والضحك اللي من القلب", interests: ["ريلز", "غروب", "ضحك", "كتب"], distanceKm: 12, verified: true },
    { id: "d3", userId: "u1", name: "سارة", age: 23, city: "المحلة", hue: 330, initial: "س", compatibility: 86,
      bio: "قلبي بيروح للبساطة: ورد، رسالة حلوة، وقعدة هادية", interests: ["ورد", "رسائل", "هدايا", "طبخ"], distanceKm: 5, verified: false },
    { id: "d4", userId: "u6", name: "يوسف", age: 27, city: "المنصورة", hue: 150, initial: "ي", compatibility: 78,
      bio: "بحب السفر الخفيف وتجربة أكلات جديدة كل أسبوع", interests: ["سفر", "أكل", "كورة", "سينما"], distanceKm: 8, verified: true },
    { id: "d5", userId: "u4", name: "كريم", age: 25, city: "طنطا", hue: 200, initial: "ك", compatibility: 72,
      bio: "هادي، بحب المزيكا والمشي بالليل والكلام العميق", interests: ["مزيكا", "مشي", "كتب", "قهوة"], distanceKm: 15, verified: false }
  ],

  /* تقويم مناسبات ومواعيد (تجريبي) — type: موعد/ذكرى/عيد ميلاد/تذكير */
  calendar: [
    { id: "ev1", title: "قهوة مع سارة ☕", type: "موعد", date: "السبت 27 ديسمبر", time: "6:00 م", withUserId: "u1", place: "كافيه الكورنيش", reminder: "قبل ساعة", hue: 335 },
    { id: "ev2", title: "ذكرى أول كلام بينا ❤️", type: "ذكرى", date: "الثلاثاء 30 ديسمبر", time: "طول اليوم", withUserId: "u1", place: "", reminder: "قبل يوم", hue: 350 },
    { id: "ev3", title: "عيد ميلاد ليلى 🎂", type: "عيد ميلاد", date: "الخميس 1 يناير", time: "8:00 م", withUserId: "u5", place: "عندها في البيت", reminder: "قبل يومين عشان الهدية", hue: 45 },
    { id: "ev4", title: "خروجة المجموعة 🗺️", type: "موعد", date: "الجمعة 2 يناير", time: "4:00 م", withUserId: "u2", place: "نقطة التجمع: المحطة", reminder: "قبل 3 ساعات", hue: 20 },
    { id: "ev5", title: "ابعت رسالة من غير مناسبة 💌", type: "تذكير", date: "كل خميس", time: "9:00 م", withUserId: "u1", place: "", reminder: "في نفس الوقت", hue: 280 }
  ],

  /* محفظة وأهداف ادخار (تجريبية) — المبالغ بالجنيه، مش فلوس حقيقية */
  wallet: {
    currency: "ج.م", balance: 1250, demoNote: "رصيد وأهداف تجريبية للعرض فقط",
    goals: [
      { id: "wg1", title: "رحلة دهب مع بعض 🤿", emoji: "✈️", hue: 200, target: 8000, saved: 5200, deadline: "مارس 2027" },
      { id: "wg2", title: "هدية عيد ميلادها 🎁", emoji: "🎁", hue: 335, target: 1500, saved: 1125, deadline: "يناير 2027" },
      { id: "wg3", title: "عشا ذكرى سنوية 🌙", emoji: "🍽️", hue: 45, target: 2000, saved: 640, deadline: "فبراير 2027" },
      { id: "wg4", title: "كاميرا للذكريات 📸", emoji: "📸", hue: 265, target: 6000, saved: 6000, deadline: "اتحقق ✅" }
    ],
    history: [
      { id: "wh1", text: "إضافة لهدف رحلة دهب", amount: 300, time: "أمس" },
      { id: "wh2", text: "هدية وصلتك من نور 🎁", amount: 150, time: "من 3 أيام" },
      { id: "wh3", text: "إضافة لهدف هدية عيد ميلادها", amount: 200, time: "من أسبوع" }
    ]
  },

  /* إضافات لشاشات mega: خزنة، صحة العلاقة، إحصائيات، مساعد ذكي، موافقات، بث مباشر (كلها تجريبية) */
  vault: [
    { id: "v1", title: "صورنا الخاصة 📸", kind: "صور", count: 48, locked: true, hue: 335 },
    { id: "v2", title: "رسائل ما تتنسيش 💌", kind: "رسائل", count: 23, locked: true, hue: 350 },
    { id: "v3", title: "تسجيلات صوتية 🎙️", kind: "صوت", count: 9, locked: false, hue: 265 },
    { id: "v4", title: "أوراق مهمة 🗂️", kind: "ملفات", count: 5, locked: true, hue: 200 }
  ],
  health: { score: 87, label: "علاقة دافية ومتوازنة", demoNote: "مؤشر تجريبي من نشاطكم المشترك",
    bars: [
      { label: "تواصل يومي", value: 92 }, { label: "وقت مع بعض", value: 84 },
      { label: "دعم واهتمام", value: 90 }, { label: "حل الخلافات بهدوء", value: 76 }
    ] },
  insights: { rangeLabel: "آخر 30 يوم (تجريبي)",
    bars: [
      { label: "مشاهدات الملف", value: 4820, pct: 82 }, { label: "تفاعل على المنشورات", value: 1360, pct: 64 },
      { label: "متابعون جدد", value: 214, pct: 38 }, { label: "رسائل واردة", value: 96, pct: 27 }
    ],
    week: [42, 58, 51, 74, 66, 90, 78] },
  aiStarters: ["اقترحلي فكرة موعد بميزانية صغيرة 🌙", "اكتبلي رسالة حب قصيرة 💌",
    "أفكار هدية لعيد ميلادها؟ 🎁", "ساعدني أصلّح خناقة صغيرة بهدوء 🫂"],
  consent: [
    { id: "cs1", title: "مشاركة المزاج مع الشريك", desc: "يشوف مزاجك الحالي بس، وتقدر تقفلها في أي وقت", on: false },
    { id: "cs2", title: "مشاركة الموقع المباشر", desc: "للمواعيد والاطمئنان، بموافقتك الصريحة فقط", on: false },
    { id: "cs3", title: "ظهورك في الاكتشاف", desc: "تظهر في اقتراحات التعارف حسب اهتماماتك", on: true },
    { id: "cs4", title: "إشعارات الصراحة", desc: "تنبيه فوري لما توصلك رسالة صراحة جديدة", on: true }
  ],
  liveNow: [
    { id: "lv1", userId: "u3", title: "قعدة أغاني وطلبات 🎧", viewers: 342, hue: 265 },
    { id: "lv2", userId: "u2", title: "ضحك وميمز على الهوا 😂", viewers: 128, hue: 20 }
  ]
};
