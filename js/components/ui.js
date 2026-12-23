/* Shared UI: icons, avatars, media, sheets, modals, toasts. */
NXL.ui = (() => {
  const paths = {
    home:'<path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z"/>',
    reels:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M3 8h18M8 3l3 5M14 3l3 5"/><path d="m10.5 12 4.5 2.7-4.5 2.7z" fill="currentColor" stroke="none"/>',
    create:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
    heart:'<path d="M12 20.5C6 16.5 3 13.3 3 9.6 3 6.5 5.4 4 8.4 4c1.5 0 3 .8 3.6 2 .6-1.2 2.1-2 3.6-2 3 0 5.4 2.5 5.4 5.6 0 3.7-3 6.9-9 10.9z"/>',
    comment:'<path d="M21 12a8 8 0 0 1-8 8H4l2.3-2.9A8 8 0 1 1 21 12z"/>',
    share:'<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
    save:'<path d="M6 3h12v18l-6-4.5L6 21z"/>',
    menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
    back:'<path d="m9 5 7 7-7 7"/>',
    send:'<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
    bell:'<path d="M18 9a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7M10 20a2.2 2.2 0 0 0 4 0"/>',
    lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    shield:'<path d="M12 3l8 3v6c0 4.5-3.4 7.6-8 9-4.6-1.4-8-4.5-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    chart:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    archive:'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5A2.5 2.5 0 1 1 12 12.5V14M12 17.5h.01"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    grid:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
    repost:'<path d="M17 3l4 4-4 4M21 7H8a4 4 0 0 0-4 4M7 21l-4-4 4-4M3 17h13a4 4 0 0 0 4-4"/>',
    tag:'<path d="M3 12V4h8l9 9-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
    moon:'<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
    logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    swap:'<path d="M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7"/>',
    eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
  };
  const icon = (name, filled) =>
    `<svg viewBox="0 0 24 24" fill="${filled?'currentColor':'none'}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||""}</svg>`;
  const esc = s => String(s??"").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const avatar = (u,size) => {
    u=u||{}; const s=size||42;
    const img=u.avatarUrl?`<img class="avatar-img" src="${esc(u.avatarUrl)}" alt="" loading="lazy" onerror="this.remove()">`:"";
    return `<span class="avatar" style="width:${s}px;height:${s}px;background:linear-gradient(135deg,hsl(${u.hue??335} 85% 58%),hsl(${(u.hue??335)+45} 90% 55%))">${img}<span>${esc(u.initial||"?")}</span></span>`; };
  const media = (label,hue,cls,imageUrl,videoUrl) => {
    const h2=(hue+55)%360;
    const art=`<svg class="art" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><radialGradient id="g${hue}" cx="78%" cy="12%"><stop offset="0%" stop-color="#fff" stop-opacity=".85"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
      <circle cx="315" cy="52" r="150" fill="url(#g${hue})"/>
      <path d="M-20 300 Q100 210 210 285 T430 250 V420 H-20 Z" fill="rgba(255,255,255,.16)"/>
      <path d="M-20 345 Q120 265 235 330 T430 300 V420 H-20 Z" fill="rgba(0,0,0,.20)"/>
      <path d="M318 118c-14-24-52-18-52 8 0 20 28 34 52 52 24-18 52-32 52-52 0-26-38-32-52-8z" fill="rgba(255,255,255,.34)"/>
      <circle cx="70" cy="86" r="7" fill="rgba(255,255,255,.7)"/><circle cx="112" cy="58" r="4" fill="rgba(255,255,255,.55)"/>
      <circle cx="352" cy="205" r="5" fill="rgba(255,255,255,.6)"/></svg>`;
    if(videoUrl) return `<div class="media ${cls||""}"><video class="media-video" src="${esc(videoUrl)}" muted playsinline preload="metadata"></video>${label?`<div class="media-label media-label-small">${esc(label)}</div>`:""}</div>`;
    if(imageUrl) return `<div class="media ${cls||""}"><img class="media-img" src="${esc(imageUrl)}" alt="${esc(label||"")}" loading="lazy">${label?`<div class="media-label media-label-small">${esc(label)}</div>`:""}</div>`;
    return `<div class="media ${cls||""}" style="background:linear-gradient(150deg,hsl(${hue} 88% 54%),hsl(${h2} 90% 40%) 72%,hsl(${(hue+110)%360} 82% 30%))">${art}<div class="media-label">${esc(label)}</div></div>`; };
  function toast(msg){
    const t=document.createElement("div"); t.className="toast"; t.textContent=msg;
    document.getElementById("toast-root").appendChild(t);
    setTimeout(()=>{ t.style.opacity="0"; setTimeout(()=>t.remove(),300); },2400);
  }
  function sheet(html){
    closeSheet();
    const root=document.getElementById("sheet-root");
    root.innerHTML=`<div class="sheet-backdrop" data-action="close-sheet"></div>
      <div class="sheet" role="dialog" aria-modal="true"><div class="sheet-handle"></div>${html}</div>`;
  }
  function closeSheet(){ document.getElementById("sheet-root").innerHTML=""; }
  function modal(html){
    document.getElementById("modal-root").innerHTML=
      `<div class="modal-backdrop" data-action="close-modal"><div class="modal" onclick="event.stopPropagation()">${html}</div></div>`;
  }
  function closeModal(){ document.getElementById("modal-root").innerHTML=""; }
  const switchRow = (key,title,desc) => {
    const on = NXL.state.get().settings[key];
    return `<div class="list-row"><div class="grow"><div class="bold">${title}</div><div class="muted small">${desc}</div></div>
      <button class="switch ${on?"on":""}" data-action="toggle-setting" data-key="${key}" aria-label="${title}"></button></div>`;
  };
  return { icon, esc, avatar, media, toast, sheet, closeSheet, modal, closeModal, switchRow };
})();
