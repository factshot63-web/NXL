/* NXL AI — exact same route/method as main Nxl.html callNxlGeminiApi:
   key from localStorage 'nxl_gemini_api_key', else RTDB 'admin_config/geminiApiKey'
   (cached back to localStorage), header x-goog-api-key, same model fallback
   order, same payload shape. Do not change this route. */
window.NXL = window.NXL || {};
NXL.ai = (() => {
  async function callNxlGeminiApi(systemText, contentsArr, maxTokens = 500, temp = 0.85) {
    let runtimeGeminiKey = (localStorage.getItem('nxl_gemini_api_key') || '').trim();
    try {
      if (NXL.backend && NXL.backend.readPath) {
        const v = await NXL.backend.readPath('admin_config/geminiApiKey');
        if (v) { runtimeGeminiKey = String(v).trim();
          localStorage.setItem('nxl_gemini_api_key', runtimeGeminiKey); }
      }
    } catch (_) {}
    if (!runtimeGeminiKey) return '';
    const payload = {
      systemInstruction: { parts: [{ text: systemText }] },
      contents: contentsArr,
      generationConfig: { temperature: temp, maxOutputTokens: maxTokens }
    };
    const endpointsToTry = [
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent',
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent',
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
    ];
    for (const url of endpointsToTry) {
      try {
        const res = await fetch(url, { method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': runtimeGeminiKey },
          body: JSON.stringify(payload) });
        if (res.ok) {
          const data = await res.json();
          const txt = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
          if (txt) return txt;
        }
      } catch (_) {}
    }
    return '';
  }
  const SYSTEMS = {
    chat: 'أنت مساعد NXL الذكي، صديق لطيف بيكلم باللهجة المصرية، قصير ودافئ.',
    reply: 'أنت مساعد ردود على NXL. اقترح ردود قصيرة طبيعية باللهجة المصرية، كل رد في سطر.',
    love: 'أنت كاتب رسائل حب شيك وطبيعي باللهجة المصرية، من غير مبالغة.',
    date: 'أنت مخطط مواعيد رومانسية عملية في مصر، أفكار بسيطة ومبهجة باللهجة المصرية.',
    bio: 'أنت كاتب بايو سوشيال ميديا جذاب وقصير باللهجة المصرية.',
    caption: 'أنت كاتب كابشن منشورات شيك وخفيف باللهجة المصرية.',
    compat: 'أنت محلل توافق لطيف ومبهج باللهجة المصرية، من غير أحكام قاطعة.',
    gift: 'أنت مساعد اختيار هدايا عملي في مصر، اقتراحات حسب المناسبة والميزانية باللهجة المصرية.',
    question: 'أنت صانع أسئلة يومية للشركاء على NXL، سؤال واحد عميق وخفيف باللهجة المصرية.'
  };
  const FALLBACK = {
    chat: 'أنا هنا معاك ❤️ (رد احتياطي — الذكاء مش متاح دلوقتي)',
    reply: 'تمام يا حبيبي ❤️\nوحشتني أوي\nنتكلم كمان شوية؟',
    love: 'وجودك في يومي هو أحلى حاجة حصلتلي ❤️',
    date: 'قهوة على الكورنيش وقت الغروب ومشي على مهلكم 🌇',
    bio: 'قلب بيحب الحياة ❤️ | NXL',
    caption: 'لحظة صغيرة… بس معناها كبير ❤️',
    compat: 'بينكم كيميا حلوة، والاهتمام اليومي الصغير هيكبرها.',
    gift: 'بوكيه ورد صغير مع كارت مكتوب بخط إيدك 💌',
    question: 'إيه أكتر لحظة حسيت فيها إننا قريبين بجد؟'
  };
  async function ask(kind, prompt, maxTokens) {
    const sys = SYSTEMS[kind] || SYSTEMS.chat;
    const txt = await callNxlGeminiApi(sys,
      [{ role: 'user', parts: [{ text: prompt || 'اقترح حاجة حلوة' }] }], maxTokens || 260, 0.85);
    return txt ? { text: txt, ai: true } : { text: FALLBACK[kind] || FALLBACK.chat, ai: false };
  }
  return { ask, callNxlGeminiApi };
})();
