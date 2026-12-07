/* NXL js/02-ui-core.js — split from the original single-file Nxl.html
   (JS lines 2759-2884). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: شاشة التحميل المتحركة باللوجو | 2. محرك شريط التبويب والعدسة العائمة | 3. تأثير احتفالي */
        /* ==================== شاشة التحميل المتحركة باللوجو ==================== */
        window.showNxlLoader = (msg = "جاري المعالجة...") => {
            const el = document.getElementById('nxl-global-loader');
            const txt = document.getElementById('nxl-loader-text');
            if (txt) txt.innerText = msg;
            el?.classList.remove('hidden');
        };
        window.hideNxlLoader = () => {
            document.getElementById('nxl-global-loader')?.classList.add('hidden');
        };

        /* ==================== 2. محرك شريط التبويب والعدسة العائمة ==================== */
        function triggerHaptic(ms = 10) {
            try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {}
        }

        function positionNavLens(btnEl, immediate = false) {
            const nav = document.getElementById('nxl-bottom-nav');
            const lens = document.getElementById('nav-liquid-lens');
            if (!nav || !lens || !btnEl) return;
            const navRect = nav.getBoundingClientRect();
            const btnRect = btnEl.getBoundingClientRect();
            const offsetLeft = btnRect.left - navRect.left;
            if (immediate) lens.style.transition = 'none';
            lens.style.width = `${btnRect.width}px`;
            lens.style.transform = `translate3d(${offsetLeft}px, 0, 0)`;
            if (immediate) {
                lens.offsetHeight;
                lens.style.transition = '';
            }
        }

        (function initLiquidNavScrubbing() {
            const nav = document.getElementById('nxl-bottom-nav');
            const lens = document.getElementById('nav-liquid-lens');
            if (!nav || !lens) return;
            let isPointerDown = false;
            let didDrag = false;
            let startX = 0;

            nav.addEventListener('pointerdown', (e) => {
                isPointerDown = true;
                didDrag = false;
                startX = e.clientX;
            });

            window.addEventListener('pointermove', (e) => {
                if (!isPointerDown) return;
                if (Math.abs(e.clientX - startX) > 6) {
                    didDrag = true;
                    lens.classList.add('is-scrubbing');
                }
                if (!didDrag) return;
                const navRect = nav.getBoundingClientRect();
                const lensW = lens.offsetWidth || 72;
                const clampedX = Math.max(6, Math.min(navRect.width - lensW - 6, e.clientX - navRect.left - lensW / 2));
                lens.style.transform = `translate3d(${clampedX}px, 0, 0) scale(1.06)`;
            });

            window.addEventListener('pointerup', (e) => {
                if (!isPointerDown) return;
                isPointerDown = false;
                lens.classList.remove('is-scrubbing');
                if (didDrag) {
                    const buttons = Array.from(nav.querySelectorAll('.nav-btn'));
                    let closest = buttons[0];
                    let minDist = Infinity;
                    buttons.forEach(btn => {
                        const r = btn.getBoundingClientRect();
                        const center = r.left + r.width / 2;
                        const d = Math.abs(e.clientX - center);
                        if (d < minDist) { minDist = d; closest = btn; }
                    });
                    if (closest?.dataset.tab) window.switchTab(closest.dataset.tab, closest);
                }
            });

            window.addEventListener('resize', () => {
                const activeBtn = nav.querySelector('.nav-btn.is-active');
                if (activeBtn) positionNavLens(activeBtn, true);
            });
            requestAnimationFrame(() => {
                const activeBtn = nav.querySelector('.nav-btn.is-active');
                if (activeBtn) positionNavLens(activeBtn, true);
            });
        })();

        /* ==================== 3. تأثير احتفالي ==================== */
        function launchCelebrationSparkles() {
            const canvas = document.createElement('canvas');
            canvas.className = 'fixed inset-0 pointer-events-none z-[99]';
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            document.body.appendChild(canvas);
            const ctx = canvas.getContext('2d');
            const colors = ['#ff2a85', '#ff7300', '#00f5d4', '#ffb703', '#ffffff'];
            const pieces = Array.from({ length: 42 }, () => ({
                x: canvas.width / 2 + (Math.random() - 0.5) * 140,
                y: canvas.height * 0.42,
                vx: (Math.random() - 0.5) * 10,
                vy: -Math.random() * 9 - 3,
                size: Math.random() * 6 + 4,
                color: colors[Math.floor(Math.random() * colors.length)],
                alpha: 1
            }));
            let frame = 0;
            function tick() {
                frame++;
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                pieces.forEach(p => {
                    p.x += p.vx;
                    p.y += p.vy;
                    p.vy += 0.35;
                    p.alpha = Math.max(0, 1 - frame / 55);
                    ctx.globalAlpha = p.alpha;
                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
                    ctx.fill();
                });
                if (frame < 55) requestAnimationFrame(tick);
                else canvas.remove();
            }
            requestAnimationFrame(tick);
        }

