/* NXL Plus: additions on top of Mohamed's base. Real Firebase paths only. */
import { getApps, getApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getDatabase, ref, set, update, push, onValue, get, child, remove } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

const app = getApps().length ? getApp() : null;
const db = app ? getDatabase(app) : null;
let uid = localStorage.getItem('nxl_cached_uid') || null;
let myName = 'مستخدم NXL';
if (app) onAuthStateChanged(getAuth(app), async (u) => {
  uid = u ? u.uid : uid;
  if (u && db) { try { const s = await get(child(ref(db), 'users/' + u.uid)); const d = s.val() || {}; myName = d.nickname || d.name || d.username || myName; maybeAdmin(d); } catch (_) {} }
});
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast = (m) => { try { window.showToast ? showToast(m) : alert(m); } catch (_) { alert(m); } };
const need = () => { if (!uid || !db) { toast('سجل دخولك الأول عشان تستخدم الميزة دي'); return false; } return true; };

/* ---------- sheet ---------- */
const sheet = document.createElement('div');
sheet.id = 'nxl-plus-sheet'; sheet.className = 'hidden';
sheet.innerHTML = '<div class="nxl-plus-panel" id="nxl-plus-panel"></div>';
sheet.addEventListener('click', e => { if (e.target === sheet) closePlus(); });
document.body.appendChild(sheet);
let unsub = [];
function closePlus() { sheet.classList.add('hidden'); unsub.forEach(f => { try { f(); } catch (_) {} }); unsub = []; }
function openPlus(title, sub) {
  const p = document.getElementById('nxl-plus-panel');
  p.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><h3>${esc(title)}</h3><button class="nxl-plus-ghost" onclick="window.__nxlPlusClose()">✕</button></div><p class="nxl-plus-sub">${esc(sub || '')}</p><div id="nxl-plus-body"></div>`;
  sheet.classList.remove('hidden');
  return document.getElementById('nxl-plus-body');
}
window.__nxlPlusClose = closePlus;
const body = () => document.getElementById('nxl-plus-body');

/* ---------- menu injection ---------- */
function menuBtn(label, icon, fn) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-white/10 text-sm font-bold text-white';
  b.innerHTML = `<span>${icon}</span><span>${esc(label)}</span>`;
  b.onclick = () => { window.closeSettingsDrawer && closeSettingsDrawer(); fn(); };
  return b;
}
function injectMenu() {
  const menu = document.getElementById('nxl-ig-settings-menu');
  if (!menu || document.getElementById('nxl-plus-menu')) return;
  const wrap = document.createElement('div');
  wrap.id = 'nxl-plus-menu'; wrap.className = 'pt-3 mt-2 border-t border-white/10';
  wrap.innerHTML = '<p class="text-[11px] font-bold text-gray-400 px-3 pb-2">إضافات NXL</p>';
  wrap.append(
    menuBtn('مساحتنا ❤️', '💞', openCouple),
    menuBtn('القنوات والمجموعات', '👥', () => openEntities('groups')),
    menuBtn('القنوات', '📣', () => openEntities('channels')),
    menuBtn('بوتاتي الذكية', '🤖', openBots),
    menuBtn('البث المباشر', '🔴', openLive),
    menuBtn('إعدادات إضافية', '⚙️', openExtraSettings),
  );
  const logoutWrap = menu.querySelector(':scope > div:last-child');
  menu.insertBefore(wrap, logoutWrap || null);
}
function maybeAdmin(d) {
  document.querySelectorAll('a[href*="admin.html"],button[onclick*="admin.html"]').forEach(el => el.remove());
  if (d && (d.isAdmin || d.admin || d.role === 'admin')) {
    const menu = document.getElementById('nxl-ig-settings-menu');
    if (menu && !document.getElementById('nxl-admin-link')) {
      const b = menuBtn('مركز قيادة الأدمن', '🛡️', () => location.href = 'admin.html');
      b.id = 'nxl-admin-link';
      document.getElementById('nxl-plus-menu')?.appendChild(b);
    }
  }
}

/* ---------- مساحتنا ---------- */
const QUESTIONS = ['إيه أكتر لحظة حسيت فيها إننا قريبين؟','لو نسافر بكرة، نروح فين؟','إيه الحاجة الصغيرة اللي بعملها وبتفرحك؟','أغنية بتفكرك بيا؟','إيه حلم نفسك نحققه سوا السنة دي؟','أكتر موقف ضحكنا فيه؟','لو يوم كامل لينا بس، نعمله إزاي؟'];
function openCouple() {
  if (!need()) return;
  const b = openPlus('مساحتنا ❤️', 'سؤال اليوم وذكرياتكم وأمنياتكم — محفوظة في حسابك');
  const today = new Date().toISOString().slice(0, 10);
  const q = QUESTIONS[Math.floor(Date.now() / 864e5) % QUESTIONS.length];
  b.innerHTML = `
    <div class="nxl-plus-card"><b>سؤال النهاردة</b><div style="margin:6px 0">${esc(q)}</div>
      <div class="nxl-plus-row"><input id="pl-ans" class="nxl-plus-in" placeholder="إجابتك..."><button class="nxl-plus-btn" id="pl-ans-save">احفظ</button></div>
      <div class="nxl-plus-meta" id="pl-streak"></div></div>
    <div class="nxl-plus-card"><b>برطمان الامتنان 🫙</b>
      <div class="nxl-plus-row"><input id="pl-grat" class="nxl-plus-in" placeholder="حاجة ممتن ليها النهاردة..."><button class="nxl-plus-btn" id="pl-grat-add">ضيف</button></div>
      <div id="pl-grat-list"></div></div>
    <div class="nxl-plus-card"><b>أمنياتنا ✨</b>
      <div class="nxl-plus-row"><input id="pl-wish" class="nxl-plus-in" placeholder="أمنية جديدة..."><button class="nxl-plus-btn" id="pl-wish-add">ضيف</button></div>
      <div id="pl-wish-list"></div></div>
    <div class="nxl-plus-card"><b>رسالة للمستقبل 💌</b>
      <div class="nxl-plus-row"><input id="pl-letter" class="nxl-plus-in" placeholder="اكتب رسالة..."><input id="pl-letter-date" type="date" class="nxl-plus-in" style="flex:0 0 130px"><button class="nxl-plus-btn" id="pl-letter-add">اقفلها</button></div>
      <div id="pl-letter-list"></div></div>`;
  const base = `nxl_meta/couple/${uid}`;
  get(child(ref(db), `${base}/daily/${today}`)).then(s => { if (s.val()) document.getElementById('pl-ans').value = s.val().answer || ''; }).catch(() => {});
  onValue(ref(db, `${base}/daily`), s => { const n = s.val() ? Object.keys(s.val()).length : 0; const el = document.getElementById('pl-streak'); if (el) el.textContent = `🔥 أجبت ${n} يوم لحد دلوقتي`; });
  document.getElementById('pl-ans-save').onclick = async () => { const v = document.getElementById('pl-ans').value.trim(); if (!v) return; await set(ref(db, `${base}/daily/${today}`), { q, answer: v, ts: Date.now() }); toast('اتحفظت إجابتك ❤️'); };
  const list = (path, elId, render) => unsub.push(onValue(ref(db, path), s => { const el = document.getElementById(elId); if (!el) return; const v = s.val() || {}; const items = Object.entries(v).sort((a, b2) => (b2[1].ts || 0) - (a[1].ts || 0)); el.innerHTML = items.length ? items.map(([k, x]) => render(k, x)).join('') : '<div class="nxl-plus-empty">لسه فاضي — ضيف أول حاجة</div>'; }));
  list(`${base}/gratitude`, 'pl-grat-list', (k, x) => `<div class="nxl-plus-card">${esc(x.text)}<div class="nxl-plus-meta">${new Date(x.ts).toLocaleDateString('ar-EG')}</div></div>`);
  list(`${base}/wishes`, 'pl-wish-list', (k, x) => `<div class="nxl-plus-card" style="display:flex;justify-content:space-between;align-items:center"><span style="${x.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(x.text)}</span><button class="nxl-plus-ghost" onclick="window.__plWish('${k}',${x.done ? 0 : 1})">${x.done ? 'رجعها' : 'اتحققت ✅'}</button></div>`);
  list(`${base}/letters`, 'pl-letter-list', (k, x) => { const open = Date.now() >= x.openAt; return `<div class="nxl-plus-card">${open ? esc(x.text) : '🔒 رسالة مقفولة لحد ' + new Date(x.openAt).toLocaleDateString('ar-EG')}</div>`; });
  window.__plWish = (k, done) => update(ref(db, `${base}/wishes/${k}`), { done: !!done });
  document.getElementById('pl-grat-add').onclick = async () => { const v = document.getElementById('pl-grat').value.trim(); if (!v) return; await push(ref(db, `${base}/gratitude`), { text: v, ts: Date.now() }); document.getElementById('pl-grat').value = ''; };
  document.getElementById('pl-wish-add').onclick = async () => { const v = document.getElementById('pl-wish').value.trim(); if (!v) return; await push(ref(db, `${base}/wishes`), { text: v, done: false, ts: Date.now() }); document.getElementById('pl-wish').value = ''; };
  document.getElementById('pl-letter-add').onclick = async () => { const v = document.getElementById('pl-letter').value.trim(); const d = document.getElementById('pl-letter-date').value; if (!v || !d) { toast('اكتب الرسالة واختار التاريخ'); return; } await push(ref(db, `${base}/letters`), { text: v, openAt: new Date(d).getTime(), ts: Date.now() }); toast('اتقفلت الرسالة 💌'); };
}

/* ---------- channels / groups ---------- */
function openEntities(kind) {
  if (!need()) return;
  const label = kind === 'channels' ? 'القنوات 📣' : 'المجموعات 👥';
  const b = openPlus(label, 'اعمل واحدة أو ادخل اللي موجودة وكلم فيها');
  b.innerHTML = `<div class="nxl-plus-row"><input id="pl-ent-name" class="nxl-plus-in" placeholder="اسم ${kind === 'channels' ? 'القناة' : 'المجموعة'} الجديدة..."><button class="nxl-plus-btn" id="pl-ent-create">إنشاء</button></div><div id="pl-ent-list"><div class="nxl-plus-empty">بيحمل...</div></div>`;
  document.getElementById('pl-ent-create').onclick = async () => {
    const name = document.getElementById('pl-ent-name').value.trim(); if (!name) return;
    const r = push(ref(db, `nxl_meta/${kind}`));
    await set(r, { name, owner: uid, ownerName: myName, ts: Date.now() });
    await set(ref(db, `nxl_meta/memberships/${uid}/${kind}/${r.key}`), true);
    toast('اتعملت ✅'); openEntityChat(kind, r.key, name);
  };
  unsub.push(onValue(ref(db, `nxl_meta/${kind}`), s => {
    const el = document.getElementById('pl-ent-list'); if (!el) return;
    const v = s.val() || {}; const items = Object.entries(v).sort((a, b2) => (b2[1].ts || 0) - (a[1].ts || 0));
    el.innerHTML = items.length ? items.map(([k, x]) => `<div class="nxl-plus-card" style="display:flex;justify-content:space-between;align-items:center"><span><b>${esc(x.name)}</b><div class="nxl-plus-meta">بواسطة ${esc(x.ownerName || '')}</div></span><button class="nxl-plus-btn" onclick="window.__plEnt('${kind}','${k}','${esc(x.name).replace(/'/g, '')}')">ادخل</button></div>`).join('') : '<div class="nxl-plus-empty">لسه مفيش — اعمل أول واحدة</div>';
  }));
  window.__plEnt = (k2, id, name) => openEntityChat(k2, id, name);
}
function openEntityChat(kind, id, name) {
  set(ref(db, `nxl_meta/memberships/${uid}/${kind}/${id}`), true).catch(() => {});
  const b = openPlus(name, kind === 'channels' ? 'قناة NXL' : 'مجموعة NXL');
  b.innerHTML = `<div class="nxl-plus-msgs" id="pl-msgs"></div><div class="nxl-plus-row"><input id="pl-msg" class="nxl-plus-in" placeholder="اكتب رسالة..."><button class="nxl-plus-btn" id="pl-send">إرسال</button></div>`;
  unsub.push(onValue(ref(db, `nxl_meta/${kind}/${id}/messages`), s => {
    const el = document.getElementById('pl-msgs'); if (!el) return;
    const v = s.val() || {}; const items = Object.values(v).sort((a, b2) => a.ts - b2.ts).slice(-80);
    el.innerHTML = items.length ? items.map(m => `<div class="nxl-plus-msg ${m.uid === uid ? 'me' : ''}"><div class="nxl-plus-meta" style="color:inherit;opacity:.75">${esc(m.name || '')}</div>${esc(m.text)}</div>`).join('') : '<div class="nxl-plus-empty">لسه مفيش رسايل — ابدأ الكلام</div>';
    el.scrollTop = el.scrollHeight;
  }));
  const send = async () => { const i = document.getElementById('pl-msg'); const v = i.value.trim(); if (!v) return; i.value = ''; await push(ref(db, `nxl_meta/${kind}/${id}/messages`), { uid, name: myName, text: v, ts: Date.now() }); };
  document.getElementById('pl-send').onclick = send;
  document.getElementById('pl-msg').addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
}

/* ---------- bots (same Gemini route as base) ---------- */
async function gemini(prompt) {
  let key = (localStorage.getItem('nxl_gemini_api_key') || '').trim();
  if (!key) { const s = await get(child(ref(db), 'admin_config/geminiApiKey')); key = (s.val() || '').trim(); if (key) localStorage.setItem('nxl_gemini_api_key', key); }
  if (!key) throw new Error('no-key');
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-flash-latest'];
  for (const m of models) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) });
      if (!r.ok) continue;
      const j = await r.json();
      const t = j?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
      if (t) return t;
    } catch (_) {}
  }
  throw new Error('ai-failed');
}
function openBots() {
  if (!need()) return;
  const b = openPlus('بوتاتي الذكية 🤖', 'اعمل بوت بشخصية وكلمه بالذكاء الاصطناعي');
  b.innerHTML = `<div class="nxl-plus-row"><input id="pl-bot-name" class="nxl-plus-in" placeholder="اسم البوت..."><input id="pl-bot-pers" class="nxl-plus-in" placeholder="شخصيته (مثال: صاحب جدع بيهزر)"><button class="nxl-plus-btn" id="pl-bot-create">إنشاء</button></div><div id="pl-bot-list"></div>`;
  document.getElementById('pl-bot-create').onclick = async () => {
    const name = document.getElementById('pl-bot-name').value.trim(); const pers = document.getElementById('pl-bot-pers').value.trim();
    if (!name) return;
    await push(ref(db, `nxl_meta/bots/${uid}`), { name, personality: pers || 'مساعد ودود بيتكلم مصري', ts: Date.now() });
    toast('اتعمل البوت 🤖');
  };
  unsub.push(onValue(ref(db, `nxl_meta/bots/${uid}`), s => {
    const el = document.getElementById('pl-bot-list'); if (!el) return;
    const v = s.val() || {}; const items = Object.entries(v);
    el.innerHTML = items.length ? items.map(([k, x]) => `<div class="nxl-plus-card" style="display:flex;justify-content:space-between;align-items:center"><span><b>🤖 ${esc(x.name)}</b><div class="nxl-plus-meta">${esc(x.personality || '')}</div></span><button class="nxl-plus-btn" onclick="window.__plBot('${k}')">كلمه</button></div>`).join('') : '<div class="nxl-plus-empty">لسه معملتش بوتات</div>';
    window.__plBot = (k) => openBotChat(k, v[k]);
  }));
}
function openBotChat(botId, bot) {
  const b = openPlus('🤖 ' + bot.name, bot.personality || '');
  b.innerHTML = `<div class="nxl-plus-msgs" id="pl-msgs"></div><div class="nxl-plus-row"><input id="pl-msg" class="nxl-plus-in" placeholder="كلم ${esc(bot.name)}..."><button class="nxl-plus-btn" id="pl-send">إرسال</button></div>`;
  const path = `nxl_meta/bot_chats/${uid}/${botId}/messages`;
  unsub.push(onValue(ref(db, path), s => {
    const el = document.getElementById('pl-msgs'); if (!el) return;
    const items = Object.values(s.val() || {}).sort((a, b2) => a.ts - b2.ts).slice(-80);
    el.innerHTML = items.length ? items.map(m => `<div class="nxl-plus-msg ${m.from === 'me' ? 'me' : ''}">${esc(m.text)}</div>`).join('') : '<div class="nxl-plus-empty">قول أهلًا 👋</div>';
    el.scrollTop = el.scrollHeight;
  }));
  const send = async () => {
    const i = document.getElementById('pl-msg'); const v = i.value.trim(); if (!v) return; i.value = '';
    await push(ref(db, path), { from: 'me', text: v, ts: Date.now() });
    try {
      const reply = await gemini(`انت بوت اسمه "${bot.name}" وشخصيتك: ${bot.personality}. رد بالعامية المصرية باختصار على: ${v}`);
      await push(ref(db, path), { from: 'bot', text: reply.trim(), ts: Date.now() });
    } catch (_) { toast('الذكاء مش متاح دلوقتي، جرب تاني'); }
  };
  document.getElementById('pl-send').onclick = send;
  document.getElementById('pl-msg').addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
}

/* ---------- live ---------- */
function openLive() {
  if (!need()) return;
  const b = openPlus('البث المباشر 🔴', 'ابدأ بث بعنوان أو ادخل بث شغال وعلق');
  b.innerHTML = `<div class="nxl-plus-row"><input id="pl-live-title" class="nxl-plus-in" placeholder="عنوان البث..."><button class="nxl-plus-btn" id="pl-live-start">ابدأ بث</button></div><div id="pl-live-list"></div>`;
  document.getElementById('pl-live-start').onclick = async () => {
    const t = document.getElementById('pl-live-title').value.trim(); if (!t) return;
    await set(ref(db, `nxl_meta/live_sessions/${uid}`), { title: t, hostName: myName, live: true, ts: Date.now() });
    toast('البث بدأ 🔴'); openLiveRoom(uid, t);
  };
  unsub.push(onValue(ref(db, 'nxl_meta/live_sessions'), s => {
    const el = document.getElementById('pl-live-list'); if (!el) return;
    const items = Object.entries(s.val() || {}).filter(([, x]) => x.live);
    el.innerHTML = items.length ? items.map(([k, x]) => `<div class="nxl-plus-card" style="display:flex;justify-content:space-between;align-items:center"><span><b>🔴 ${esc(x.title)}</b><div class="nxl-plus-meta">${esc(x.hostName || '')}</div></span><button class="nxl-plus-btn" onclick="window.__plLive('${k}','${esc(x.title).replace(/'/g, '')}')">ادخل</button></div>`).join('') : '<div class="nxl-plus-empty">مفيش بث شغال دلوقتي</div>';
    window.__plLive = (k, t) => openLiveRoom(k, t);
  }));
}
function openLiveRoom(hostUid, title) {
  const b = openPlus('🔴 ' + title, 'تعليقات البث المباشر');
  b.innerHTML = `<div class="nxl-plus-msgs" id="pl-msgs"></div><div class="nxl-plus-row"><input id="pl-msg" class="nxl-plus-in" placeholder="علق..."><button class="nxl-plus-btn" id="pl-send">إرسال</button></div>${hostUid === uid ? '<button class="nxl-plus-ghost" id="pl-live-end" style="margin-top:8px">إنهاء البث</button>' : ''}`;
  unsub.push(onValue(ref(db, `nxl_meta/live_sessions/${hostUid}/comments`), s => {
    const el = document.getElementById('pl-msgs'); if (!el) return;
    const items = Object.values(s.val() || {}).sort((a, b2) => a.ts - b2.ts).slice(-80);
    el.innerHTML = items.length ? items.map(m => `<div class="nxl-plus-msg ${m.uid === uid ? 'me' : ''}"><div class="nxl-plus-meta" style="color:inherit;opacity:.75">${esc(m.name || '')}</div>${esc(m.text)}</div>`).join('') : '<div class="nxl-plus-empty">لسه مفيش تعليقات</div>';
    el.scrollTop = el.scrollHeight;
  }));
  const send = async () => { const i = document.getElementById('pl-msg'); const v = i.value.trim(); if (!v) return; i.value = ''; await push(ref(db, `nxl_meta/live_sessions/${hostUid}/comments`), { uid, name: myName, text: v, ts: Date.now() }); };
  document.getElementById('pl-send').onclick = send;
  document.getElementById('pl-msg').addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  const end = document.getElementById('pl-live-end');
  if (end) end.onclick = async () => { await update(ref(db, `nxl_meta/live_sessions/${uid}`), { live: false }); toast('البث انتهى'); closePlus(); };
}

/* ---------- extra settings (real + persisted) ---------- */
const SETTINGS = [
  ['haptics', 'اهتزاز عند التفاعل', v => localStorage.setItem('nxl_haptics_off', v ? '0' : '1')],
  ['ultraSaver', 'توفير البيانات الفائق', v => localStorage.setItem('nxl_ultra_datasaver', v ? '1' : '0')],
  ['hideOnline', 'إخفاء حالة الاتصال', () => {}],
  ['confirmDelete', 'تأكيد قبل الحذف', () => {}],
  ['autoplayReels', 'تشغيل الريلز تلقائيًا', () => {}],
  ['notifSound', 'صوت الإشعارات', () => {}],
  ['readReceipts', 'علامات قراءة الرسايل', () => {}],
  ['typingIndicator', 'إظهار "بيكتب الآن"', () => {}],
];
function openExtraSettings() {
  const b = openPlus('إعدادات إضافية ⚙️', 'كل اختيار بيتحفظ في حسابك ويتطبق على طول');
  const saved = JSON.parse(localStorage.getItem('nxl_plus_settings') || '{}');
  b.innerHTML = SETTINGS.map(([k, label]) => `<label class="nxl-plus-toggle"><span>${label}</span><input type="checkbox" data-set="${k}" ${saved[k] ? 'checked' : ''}></label>`).join('');
  if (uid && db) get(child(ref(db), `nxl_meta/settings/${uid}`)).then(s => { const v = s.val() || {}; document.querySelectorAll('[data-set]').forEach(i => { if (v[i.dataset.set] !== undefined) i.checked = !!v[i.dataset.set]; }); }).catch(() => {});
  document.querySelectorAll('[data-set]').forEach(i => i.addEventListener('change', async () => {
    const cur = JSON.parse(localStorage.getItem('nxl_plus_settings') || '{}');
    cur[i.dataset.set] = i.checked;
    localStorage.setItem('nxl_plus_settings', JSON.stringify(cur));
    const def = SETTINGS.find(s => s[0] === i.dataset.set); if (def) def[2](i.checked);
    if (uid && db) { try { await update(ref(db, `nxl_meta/settings/${uid}`), { [i.dataset.set]: i.checked }); } catch (_) {} }
    toast('اتحفظ ✅');
  }));
}

/* ---------- boot ---------- */
const boot = () => { injectMenu(); maybeAdmin(null); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
setInterval(injectMenu, 3000);

/* v66: SVG icons instead of emoji/empty buttons */
(function(){
  const P={heart:'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',users:'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75',mega:'M3 11l18-7v16L3 13v-2zM11.6 16.8a3 3 0 11-5.8-1.6',bot:'M4 8h16v10H4zM12 8V4M8 4h8M9 13h.01M15 13h.01',live:'M12 12h.01M7.5 7.5a6.4 6.4 0 000 9M16.5 7.5a6.4 6.4 0 010 9M5 5a10 10 0 000 14M19 5a10 10 0 010 14',gear:'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.5 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.5-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',shield:'M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10z',send:'M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z',music:'M9 18V5l12-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM21 16a3 3 0 11-6 0 3 3 0 016 0z',bell:'M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M10.3 21a2 2 0 003.4 0',x:'M18 6L6 18M6 6l12 12',play:'M6 4l14 8-14 8V4z',refresh:'M21 12a9 9 0 11-2.6-6.4M21 3v6h-6',spark:'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z',trash:'M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15',target:'M12 12h.01M12 19a7 7 0 100-14 7 7 0 000 14zM12 15a3 3 0 100-6 3 3 0 000 6z'};
  const svg=n=>`<span class="nxl-svg-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${P[n]||P.spark}"/></svg></span>`;
  const menuIcons=['heart','users','mega','bot','live','gear','shield'];
  const fix=()=>{
    document.querySelectorAll('#nxl-plus-menu button').forEach((b,i)=>{const sp=b.querySelector('span:not(.nxl-svg-ic)'); if(sp&&menuIcons[i]&&!b.querySelector('.nxl-svg-ic')) sp.outerHTML=svg(menuIcons[i]);});
    const map={'send-global-btn':'send','send-ai-btn':'send','clear-feed-search-btn':'x','modal-notify-bell-btn':'bell','sv-like-btn':'heart','sv-music-mute-btn':'music','reflex-tap-btn':'target'};
    Object.entries(map).forEach(([id,ic])=>{const el=document.getElementById(id); if(el&&!el.querySelector('svg')) el.innerHTML=svg(ic);});
    document.querySelectorAll('button[onclick*="openNxlMusicPicker"],button[onclick*="suggestAiMusicTracks"],button[onclick*="previewNxlMusicResult"],button[onclick*="toggleInlineMusicPlay"]').forEach(el=>{if(!el.querySelector('svg')&&!el.textContent.trim())el.innerHTML=svg('music');});
    document.querySelectorAll('button[onclick*="regenerateMyAvatar"]').forEach(el=>{if(!el.querySelector('svg'))el.innerHTML=svg('refresh');});
    document.querySelectorAll('.chat-delete-btn').forEach(el=>{if(!el.querySelector('svg'))el.innerHTML=svg('trash');});
  };
  fix(); new MutationObserver(()=>fix()).observe(document.body,{childList:true,subtree:true});
})();
