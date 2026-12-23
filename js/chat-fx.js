/* Chat FX engine: swipe-to-reply, long-press menu, hearts burst, typing sim. */
window.NXL = window.NXL || {};
NXL.chatFx = (() => {
  function hearts(n) {
    const root = document.createElement("div"); root.className = "hearts-burst";
    const glyphs = ["❤️","💗","💖","🧡","💜"];
    for (let i = 0; i < (n || 26); i++) {
      const s = document.createElement("span");
      s.textContent = glyphs[i % glyphs.length];
      s.style.insetInlineStart = (4 + Math.random() * 92) + "%";
      s.style.fontSize = (18 + Math.random() * 26) + "px";
      s.style.animationDelay = (Math.random() * .7) + "s";
      root.appendChild(s);
    }
    document.body.appendChild(root);
    if (navigator.vibrate) navigator.vibrate([18, 40, 18]);
    setTimeout(() => root.remove(), 3600);
  }
  function bind() {
    document.querySelectorAll(".msg-bubble").forEach(b => {
      if (b.dataset.fxBound) return; b.dataset.fxBound = "1";
      let startX = null, dx = 0, pressTimer = null;
      b.addEventListener("pointerdown", e => {
        startX = e.clientX; dx = 0;
        pressTimer = setTimeout(() => {
          if (navigator.vibrate) navigator.vibrate(25);
          b.dispatchEvent(new CustomEvent("nxl-longpress", { bubbles: true }));
        }, 480);
      });
      b.addEventListener("pointermove", e => {
        if (startX === null) return;
        dx = e.clientX - startX;
        if (Math.abs(dx) > 8) { clearTimeout(pressTimer); b.classList.add("swiping"); }
        const pull = Math.max(-84, Math.min(0, dx)); // swipe toward inline-end reply
        b.style.transform = `translateX(${pull}px)`;
        b.classList.toggle("swipe-ready", pull < -52);
      });
      const end = () => {
        clearTimeout(pressTimer);
        const ready = b.classList.contains("swipe-ready");
        b.classList.remove("swiping", "swipe-ready"); b.style.transform = "";
        startX = null;
        if (ready) b.dispatchEvent(new CustomEvent("nxl-swipe-reply", { bubbles: true }));
      };
      b.addEventListener("pointerup", end);
      b.addEventListener("pointercancel", end);
      b.addEventListener("contextmenu", e => { e.preventDefault();
        b.dispatchEvent(new CustomEvent("nxl-longpress", { bubbles: true })); });
    });
  }
  return { hearts, bind };
})();
