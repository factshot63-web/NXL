/* NXL backend adapter — same Firebase project/paths as main Nxl.html.
   Real reads when online; labeled demo fallback when offline / signed out.
   Preview never deletes old posts/stories/messages (main file auto-deletes
   posts >72h, stories/messages >24h — not replicated here on purpose). */
window.NXL = window.NXL || {};
NXL.backend = (() => {
  const SDK = "https://www.gstatic.com/firebasejs/10.7.1/";
  let auth = null, db = null, fns = null, user = null, ready = false;
  const status = { mode: "demo", reason: "لسه بيتصل…", user: null };
  const hue = s => { let h = 0; for (const c of String(s || "x")) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const rel = ts => { if (!ts) return ""; const d = Date.now() - ts;
    if (d < 36e5) return "قبل " + Math.max(1, Math.round(d / 6e4)) + " دقيقة";
    if (d < 864e5) return "قبل " + Math.round(d / 36e5) + " ساعة";
    return "قبل " + Math.round(d / 864e5) + " يوم"; };
  function setStatus(mode, reason) {
    status.mode = mode; status.reason = reason; status.user = user;
    NXL.demo = mode !== "real";
    const el = document.getElementById("backend-status");
    if (el) el.textContent = mode === "real" ? "متصل بقاعدة NXL الحقيقية ✓" : "وضع تجريبي — " + reason;
    if (NXL.router && ["home","messages","profile","reels","explore"].includes(NXL.router.current)) NXL.router.refresh();
  }
  const mapUser = (uid, u) => ({ id: uid, username: u.username || u.nickname || "مستخدم",
    name: u.nickname || u.username || "مستخدم", initial: (u.nickname || u.username || "؟")[0],
    hue: hue(uid), avatarUrl: u.avatarUrl || "", isOnline: !!u.isOnline });
  const mapPost = (id, p) => ({ id, user: p.userId, label: (p.text || "منشور NXL").slice(0, 60),
    caption: p.text || "", imageUrl: p.imageUrl || "", likes: Object.keys(p.likes || {}).length,
    comments: Object.values(p.comments || {}).map(c => ({ user: c.username || c.nickname || "مستخدم", text: c.text || "" })),
    time: rel(p.timestamp), hue: hue(p.userId || id), real: true });
  async function init() {
    try {
      const [appM, authM, dbM] = await Promise.all([
        import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js"), import(SDK + "firebase-database.js")]);
      fns = { ...authM, ...dbM };
      const app = appM.initializeApp(NXL.firebaseConfig);
      auth = authM.getAuth(app); db = dbM.getDatabase(app);
      await authM.setPersistence(auth, authM.browserLocalPersistence).catch(() => {});
      ready = true;
      authM.onAuthStateChanged(auth, async u => {
        user = u;
        if (u) { await loadAll(); setStatus("real", "مسجل دخول"); }
        else { await loadPublic(); }
      });
    } catch (e) { setStatus("demo", "مفيش اتصال بالباك إند"); }
  }
  async function loadPublic() {
    try {
      const [postsS, reelsS, storiesS, usersS] = await Promise.all([
        fns.get(fns.query(fns.ref(db, "posts"), fns.limitToLast(40))),
        fns.get(fns.query(fns.ref(db, "reels"), fns.limitToLast(35))),
        fns.get(fns.query(fns.ref(db, "stories"), fns.limitToLast(25))),
        fns.get(fns.query(fns.ref(db, "users"), fns.limitToLast(100)))]);
      apply(postsS, reelsS, storiesS, usersS);
      setStatus("real", "بيانات حقيقية (من غير تسجيل دخول)");
    } catch (e) { setStatus("demo", "القواعد بتطلب تسجيل دخول — سجل من زر الحساب"); }
  }
  function apply(postsS, reelsS, storiesS, usersS) {
    if (usersS && usersS.exists()) {
      const arr = []; usersS.forEach(c => { const u = c.val(); if (u && (u.username || u.nickname)) arr.push(mapUser(c.key, u)); });
      if (arr.length) NXL.users = arr;
    }
    if (postsS && postsS.exists()) {
      const arr = []; postsS.forEach(c => arr.push(mapPost(c.key, c.val() || {})));
      arr.sort((a, b) => 0); if (arr.length) NXL.posts = arr.reverse();
    }
    if (reelsS && reelsS.exists()) {
      const arr = []; reelsS.forEach(c => { const r = c.val() || {};
        arr.push({ id: c.key, user: r.userId, label: (r.caption || r.text || "ريل NXL").slice(0, 60),
          caption: r.caption || "", likes: Object.keys(r.likes || {}).length, hue: hue(r.userId || c.key), real: true }); });
      if (arr.length) NXL.reels = arr.reverse();
    }
    if (storiesS && storiesS.exists()) {
      const arr = []; storiesS.forEach(c => { const s = c.val() || {};
        arr.push({ id: c.key, user: s.userId, username: s.username || s.nickname || "مستخدم", time: rel(s.timestamp) }); });
      NXL.storiesReal = arr.reverse();
    }
  }
  async function loadAll() {
    await loadPublic().catch(() => {});
    try {
      const meS = await fns.get(fns.ref(db, `users/${user.uid}`));
      if (meS.exists()) { const u = meS.val();
        NXL.me = { username: u.username || "me", name: u.nickname || u.username || "أنا",
          bio: u.bio || "على NXL ❤️", posts: u.postsCount || 0,
          followers: Array.isArray(u.followers) ? u.followers.length : Object.keys(u.followers || {}).length,
          following: Array.isArray(u.following) ? u.following.length : Object.keys(u.following || {}).length,
          initial: (u.nickname || u.username || "؟")[0] }; }
      const chatsS = await fns.get(fns.ref(db, `users/${user.uid}/chats`));
      if (chatsS.exists()) { const arr = [];
        chatsS.forEach(c => { const m = c.val() || {};
          arr.push({ id: c.key, user: c.key, preview: m.lastMessage || "", time: rel(m.lastTimestamp || m.timestamp),
            unread: m.unreadCount || 0, chat: [], real: true }); });
        if (arr.length) NXL.messages = arr; }
    } catch (e) { /* keep public data */ }
  }
  async function signIn(identifier, pass) {
    if (!ready) throw new Error("الباك إند لسه بيتصل");
    let email = identifier.trim();
    if (!email.includes("@")) {
      const clean = email.toLowerCase().replace(/^@/, "");
      const look = await fns.get(fns.child(fns.ref(db), `user_auth_lookup/${clean}`)).catch(() => null);
      if (look && look.exists()) email = String(look.val());
      else { const uidS = await fns.get(fns.child(fns.ref(db), `usernames/${clean}`)).catch(() => null);
        if (uidS && uidS.exists()) { const eS = await fns.get(fns.child(fns.ref(db), `users/${uidS.val()}/email`)).catch(() => null);
          if (eS && eS.exists()) email = String(eS.val()); } }
    }
    await fns.signInWithEmailAndPassword(auth, email, pass);
  }
  const chatId = (a, b) => [String(a), String(b)].sort().join("_");
  return { init, signIn, status,
    get user() { return user; }, get ready() { return ready; },
    signOut: () => ready && fns.signOut(auth),
    async readPath(path) { if (!ready) return null; const s = await fns.get(fns.child(fns.ref(db), path)); return s.exists() ? s.val() : null; },
    async likePost(id, on) { if (!user) return false;
      const r = fns.ref(db, `posts/${id}/likes/${user.uid}`);
      if (on) await fns.set(r, true); else await fns.remove(r); return true; },
    async commentPost(id, text) { if (!user) return false;
      await fns.push(fns.ref(db, `posts/${id}/comments`),
        { userId: user.uid, nickname: NXL.me.name, username: NXL.me.username, text, timestamp: Date.now() }); return true; },
    async loadChat(targetUid) { if (!user) return null;
      const s = await fns.get(fns.query(fns.ref(db, `private_chats/${chatId(user.uid, targetUid)}`), fns.limitToLast(45)));
      const arr = []; if (s.exists()) s.forEach(c => { const m = c.val() || {};
        arr.push({ id: c.key, me: m.senderId === user.uid, text: m.text || (m.imageUrl ? "📷 صورة" : ""),
          time: rel(m.timestamp), read: !!(m.readBy && m.readBy[targetUid]) }); });
      return arr; },
    async sendChat(targetUid, text) { if (!user) return false;
      const now = Date.now();
      await fns.push(fns.ref(db, `private_chats/${chatId(user.uid, targetUid)}`),
        { senderId: user.uid, senderName: NXL.me.name, text, imageUrl: "", viewOnce: false,
          pulse: false, delivered: false, readBy: { [user.uid]: true }, timestamp: now });
      await Promise.allSettled([
        fns.update(fns.ref(db, `users/${user.uid}/chats/${targetUid}`),
          { targetUid, lastMessage: text, lastSenderUid: user.uid, timestamp: now, lastTimestamp: now, unreadCount: 0 }),
        fns.runTransaction(fns.ref(db, `users/${targetUid}/chats/${user.uid}`), curr => {
          const prev = curr && typeof curr === 'object' ? curr : {};
          return { ...prev, targetUid: user.uid, lastMessage: text, lastSenderUid: user.uid,
            timestamp: now, lastTimestamp: now, unreadCount: (prev.unreadCount || 0) + 1 }; })]);
      return true; } };
})();
NXL.screens = NXL.screens || {};
NXL.screens.login = () => {
  const st = NXL.backend.status;
  return `<div class="section"><div class="card">
    <div class="bold" style="font-size:1.15rem;margin-bottom:6px">حساب NXL الحقيقي</div>
    <p class="muted small" id="backend-status" style="line-height:1.8;margin-bottom:14px">${st.mode === "real" ? "متصل بقاعدة NXL الحقيقية ✓" : "وضع تجريبي — " + st.reason}</p>
    ${NXL.backend.user
      ? `<p style="line-height:1.9">مسجل دخول كـ <b>@${NXL.ui.esc(NXL.me.username)}</b> — الفيد والرسائل من قاعدة بيانات NXL الحقيقية.</p>
         <button class="btn btn-block" style="margin-top:14px" data-action="x-signout">تسجيل الخروج</button>`
      : `<form id="x-login-form">
           <input class="input" id="x-login-id" placeholder="البريد الإلكتروني أو @username" autocomplete="username" required style="margin-bottom:10px">
           <input class="input" id="x-login-pass" type="password" placeholder="كلمة المرور" autocomplete="current-password" required style="margin-bottom:12px">
           <button class="btn btn-primary btn-block">دخول بحساب NXL</button></form>
         <p class="muted small" style="line-height:1.8;margin-top:12px">نفس حسابك في التطبيق الحالي، نفس قاعدة البيانات. من غير دخول هتفضل البيانات تجريبية ومعلّمة.</p>`}
  </div></div>`;
};
