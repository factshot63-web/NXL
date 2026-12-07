/* NXL js/07-love.js — split from the original single-file Nxl.html
   (JS lines 4116-4862). Verbatim code, classic script (not a module):
   top-level let/const/function are shared with the other js/*.js
   files in load order. Sections: 11. عقد الجواز الإلكتروني | 12. كارت الحب وطلبات الارتباط */
        /* ==================== 11. عقد الجواز الإلكتروني ==================== */
        window.fillClauseFromAdminQuotes = () => {
            const q = pickNextLoveQuote();
            const inp = document.getElementById('wedding-clause-input');
            if (inp) inp.value = q;
            showToast('✨ تم إضافة بند من قاعدة الأدمن');
        };

        function normalizeHandle(h) {
            const clean = String(h || '').trim().replace(/^@/, '').toLowerCase();
            return clean ? `@${clean}` : '@user';
        }

        let weddingAutocompleteBound = false;
        function setupWeddingPartnerAutocomplete() {
            if (weddingAutocompleteBound) return;
            const nameInp = document.getElementById('wedding-second-name');
            const userInp = document.getElementById('wedding-second-user');
            const sugBox = document.getElementById('wedding-second-suggestions');
            if (!nameInp || !userInp || !sugBox) return;
            weddingAutocompleteBound = true;

            const handleInput = (rawVal) => {
                selectedWeddingPartner = null;
                const q = String(rawVal || '').trim().toLowerCase().replace(/^@/, '');
                if (!q) { sugBox.classList.add('hidden'); sugBox.innerHTML = ''; return; }
                const myGender = normalizePrivateGender(userData?.privateGender);
                const matches = allKnownUsersCache
                    .filter(u => u.uid && u.uid !== currentUser?.uid)
                    .filter(u => (u.username || '').toLowerCase().includes(q) || (u.nickname || '').toLowerCase().includes(q))
                    .slice(0, 6);

                if (matches.length === 0) { sugBox.classList.add('hidden'); return; }

                sugBox.classList.remove('hidden');
                sugBox.innerHTML = matches.map(u => {
                    const uGender = normalizePrivateGender(u.privateGender);
                    const isOpposite = isMaleFemalePair(myGender, uGender);
                    const av = resolveSafeAvatar(u.avatarUrl, uGender, u.username || u.uid, u);
                    return `
                        <button type="button" data-wed-uid="${escapeHTML(u.uid)}" class="wed-sug-btn w-full p-2 flex items-center justify-between hover:bg-pink-500/15 text-right transition">
                            <div class="flex items-center gap-2 min-w-0">
                                <img src="${escapeHTML(av)}" class="w-7 h-7 rounded-full object-cover bg-gray-800 shrink-0">
                                <div class="truncate">
                                    <div class="text-xs font-bold text-white truncate">${escapeHTML(u.nickname)} ${renderVerifiedBadgeHTML(u)}</div>
                                    <div class="text-[9px] text-amber-300">@${escapeHTML(u.username)} • ${uGender === 'female' ? 'أنثى' : 'ذكر'}</div>
                                </div>
                            </div>
                            <span class="text-[9px] px-2 py-0.5 rounded-full font-bold ${isOpposite ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}">${isOpposite ? 'متوافق ✓' : 'غير مسموح'}</span>
                        </button>
                    `;
                }).join('');

                sugBox.querySelectorAll('.wed-sug-btn').forEach(b => {
                    b.addEventListener('click', () => window.pickWeddingSuggestion(b.dataset.wedUid));
                });
            };

            nameInp.addEventListener('input', () => handleInput(nameInp.value));
            userInp.addEventListener('input', () => handleInput(userInp.value));
        }

        window.pickWeddingSuggestion = (uid) => {
            const found = allKnownUsersCache.find(u => u.uid === uid);
            if (!found) return;
            const myGender = normalizePrivateGender(userData?.privateGender);
            const partnerGender = normalizePrivateGender(found.privateGender);
            if (!isMaleFemalePair(myGender, partnerGender)) {
                showToast('⚠️ غير مسموح بعقد جواز بين نفس الجنس (يجب أن يكون ذكر وأنثى)');
                return;
            }
            selectedWeddingPartner = found;
            document.getElementById('wedding-second-name').value = found.nickname || '';
            document.getElementById('wedding-second-user').value = found.username ? `@${found.username}` : '';
            document.getElementById('wedding-second-suggestions')?.classList.add('hidden');
        };

        document.getElementById('create-wedding-contract-btn')?.addEventListener('click', async () => {
            if (!currentUser || !userData) return;
            const firstName = (document.getElementById('wedding-first-name')?.value || '').trim() || userData.nickname || 'الطرف الأول';
            const firstUser = normalizeHandle(userData.username || 'first');
            const secondName = (document.getElementById('wedding-second-name')?.value || '').trim();
            const secondUser = normalizeHandle((document.getElementById('wedding-second-user')?.value || '').trim());

            if (!secondName || secondUser === '@user') return showToast('⚠️ اكتب اسم ويوزر الطرف الثاني لإصدار العقد');
            const cleanSecondHandle = secondUser.replace(/^@/, '');
            if (cleanSecondHandle === (userData.username || '').toLowerCase()) return showToast('⚠️ لا يمكنك إنشاء عقد مع نفسك');

            window.showNxlLoader('جاري إصدار عقد الجواز...');
            try {
                let secondUid = selectedWeddingPartner?.uid || null;
                let secondGender = selectedWeddingPartner ? normalizePrivateGender(selectedWeddingPartner.privateGender) : null;

                if (!secondUid) {
                    try {
                        const uSnap = await get(child(ref(db), `usernames/${cleanSecondHandle}`));
                        if (uSnap.exists()) {
                            secondUid = uSnap.val();
                            const userObjSnap = await get(child(ref(db), `users/${secondUid}`));
                            if (userObjSnap.exists()) secondGender = normalizePrivateGender(userObjSnap.val().privateGender);
                        }
                    } catch (_) {}
                }

                if (!secondUid) return showToast('⚠️ يجب اختيار طرف ثانٍ مسجل في NXL من الاقتراحات');
                const myGender = normalizePrivateGender(userData.privateGender);
                if (secondGender && !isMaleFemalePair(myGender, secondGender)) return showToast('⚠️ غير مسموح بعقد جواز بين ذكر وذكر أو أنثى وأنثى');

                const clause = (document.getElementById('wedding-clause-input')?.value || '').trim() || pickNextLoveQuote();
                const contractCode = `NXL-MAR-${Math.floor(100000 + Math.random() * 900000)}`;

                const newContractRef = await push(ref(db, 'wedding_contracts'), {
                    contractCode,
                    firstName, firstUser, firstUid: currentUser.uid, firstGender: myGender,
                    secondName, secondUser, secondUid, secondGender: secondGender || (myGender === 'male' ? 'female' : 'male'),
                    clause,
                    firstApproved: true, firstSignature: firstName, firstFingerprint: `FP-${currentUser.uid.slice(0, 6).toUpperCase()}`,
                    secondApproved: false, secondSignature: '', secondFingerprint: '',
                    adminVerified: false, adminSeal: '',
                    creatorUid: currentUser.uid,
                    timestamp: Date.now()
                });

                await pushUserActivity(
                    secondUid,
                    'دعوة توقيع عقد جواز إلكتروني 💍',
                    `أرسل ${firstName} (${firstUser}) عقد جواز برقم ${contractCode} ويحتاج موافقتك وإمضاءك وبصمتك`,
                    { forceVisible: true, kind: 'wedding_contract', contractId: newContractRef.key }
                );

                document.getElementById('wedding-second-name').value = '';
                document.getElementById('wedding-second-user').value = '';
                document.getElementById('wedding-clause-input').value = '';
                selectedWeddingPartner = null;
                showToast(`💍 تم إرسال العقد ${contractCode}`);
            } finally {
                window.hideNxlLoader();
            }
        });

        window.approveWeddingContractParty = async (contractId) => {
            if (!contractId || !userData || !currentUser) return;
            const c = weddingContractsList.find(x => x.id === contractId);
            if (!c || c.secondUid !== currentUser.uid) return showToast('⚠️ هذا التوقيع مخصص للطرف الثاني');
            const signerLabel = userData.nickname || c.secondName || 'الطرف الثاني';
            await update(ref(db, `wedding_contracts/${contractId}`), {
                secondApproved: true,
                secondSignature: signerLabel,
                secondFingerprint: `FP-${currentUser.uid.slice(0, 6).toUpperCase()}`,
                secondApprovedAt: Date.now()
            });
            launchCelebrationSparkles();
            showToast('✅ تمت موافقتك وتفعيل الإمضاء الاحترافي والبصمتين');
        };

        function drawFingerprintGraphic(ctx, cx, cy, color, active = true) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.strokeStyle = active ? color : 'rgba(156, 163, 175, 0.35)';
            ctx.lineWidth = 2.4;
            for (let r = 8; r <= 34; r += 6) {
                ctx.beginPath();
                ctx.ellipse(0, 0, r * 0.72, r, 0, -Math.PI * 0.85, Math.PI * 0.75);
                ctx.stroke();
            }
            ctx.restore();
        }

        window.shareWeddingContractCard = async (contractId) => {
            const c = weddingContractsList.find(x => x.id === contractId);
            if (!c) return;

            const canvas = document.createElement('canvas');
            canvas.width = 760; canvas.height = 1320;
            const ctx = canvas.getContext('2d');

            const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            grad.addColorStop(0, '#1f0718'); grad.addColorStop(0.5, '#0c0814'); grad.addColorStop(1, '#231006');
            ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 8; ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);
            ctx.strokeStyle = 'rgba(255, 42, 133, 0.6)'; ctx.lineWidth = 3; ctx.strokeRect(40, 40, canvas.width - 80, canvas.height - 80);

            ctx.textAlign = 'center';
            ctx.fillStyle = '#fbbf24'; ctx.font = '900 40px Cairo, sans-serif';
            ctx.fillText('💍 وثيقة عقد جواز إلكتروني • NXL', canvas.width / 2, 110);

            ctx.fillStyle = '#f9a8d4'; ctx.font = 'bold 21px Cairo, sans-serif';
            ctx.fillText(`رقم الوثيقة: ${c.contractCode || 'NXL'}  •  التاريخ: ${new Date(c.timestamp || Date.now()).toLocaleDateString('ar-EG')}`, canvas.width / 2, 155);

            ctx.fillStyle = 'rgba(18, 18, 26, 0.9)'; ctx.fillRect(58, 190, canvas.width - 116, 185);
            ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 3; ctx.strokeRect(58, 190, canvas.width - 116, 185);

            ctx.fillStyle = '#38bdf8'; ctx.font = '900 30px Cairo, sans-serif';
            ctx.fillText(`${c.firstName}  (${c.firstUser})`, canvas.width / 2, 252);
            ctx.fillStyle = '#ff2a85'; ctx.font = '900 26px Cairo, sans-serif';
            ctx.fillText('💞 ارتبط بعقد مودة ووفاء رسمي مع 💞', canvas.width / 2, 302);
            ctx.fillStyle = '#f472b6'; ctx.font = '900 30px Cairo, sans-serif';
            ctx.fillText(`${c.secondName}  (${c.secondUser})`, canvas.width / 2, 352);

            ctx.fillStyle = 'rgba(0, 0, 0, 0.48)'; ctx.fillRect(58, 400, canvas.width - 116, 210);
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)'; ctx.lineWidth = 3; ctx.strokeRect(58, 400, canvas.width - 116, 210);

            ctx.fillStyle = '#fde68a'; ctx.font = 'bold 22px Cairo, sans-serif';
            ctx.fillText('📜 ميثاق وبند العقد:', canvas.width / 2, 445);
            ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px Cairo, sans-serif';
            wrapCanvasText(ctx, `«${c.clause || ''}»`, canvas.width / 2, 495, canvas.width - 156, 36);

            ctx.fillStyle = 'rgba(18, 18, 26, 0.94)'; ctx.fillRect(58, 635, canvas.width - 116, 335);
            ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.strokeRect(58, 635, canvas.width - 116, 335);

            ctx.fillStyle = '#f9a8d4'; ctx.font = 'bold 22px Cairo, sans-serif';
            ctx.fillText('✍️ التوقيعات المعتمدة والبصمة الإلكترونية للطرفين', canvas.width / 2, 678);

            ctx.fillStyle = '#93c5fd'; ctx.font = 'bold 19px Cairo, sans-serif';
            ctx.fillText('إمضاء الطرف الأول', 555, 725);
            ctx.fillStyle = '#34d399'; ctx.font = 'bold 34px "Aref Ruqaa", serif';
            ctx.fillText(c.firstSignature || c.firstName, 555, 780);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
            ctx.beginPath(); ctx.moveTo(455, 800); ctx.lineTo(655, 800); ctx.stroke();
            drawFingerprintGraphic(ctx, 555, 865, '#38bdf8', true);
            ctx.fillStyle = '#9ca3af'; ctx.font = '14px Cairo, sans-serif';
            ctx.fillText(`بصمة: ${c.firstFingerprint || 'VERIFIED-1'}`, 555, 922);

            ctx.fillStyle = '#f9a8d4'; ctx.font = 'bold 19px Cairo, sans-serif';
            ctx.fillText('إمضاء الطرف الثاني', 205, 725);
            if (c.secondApproved) {
                ctx.fillStyle = '#34d399'; ctx.font = 'bold 34px "Aref Ruqaa", serif';
                ctx.fillText(c.secondSignature || c.secondName, 205, 780);
            } else {
                ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 20px Cairo, sans-serif';
                ctx.fillText('⏳ بانتظار الموافقة', 205, 775);
            }
            ctx.strokeStyle = 'rgba(244, 114, 182, 0.5)';
            ctx.beginPath(); ctx.moveTo(105, 800); ctx.lineTo(305, 800); ctx.stroke();
            drawFingerprintGraphic(ctx, 205, 865, '#f472b6', Boolean(c.secondApproved));
            ctx.fillStyle = '#9ca3af'; ctx.font = '14px Cairo, sans-serif';
            ctx.fillText(c.secondApproved ? `بصمة: ${c.secondFingerprint || 'VERIFIED-2'}` : 'بانتظار البصمة', 205, 922);

            ctx.fillStyle = c.adminVerified ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.12)';
            ctx.fillRect(58, 995, canvas.width - 116, 125);
            ctx.strokeStyle = c.adminVerified ? '#34d399' : '#fbbf24'; ctx.lineWidth = 4;
            ctx.strokeRect(58, 995, canvas.width - 116, 125);
            ctx.fillStyle = c.adminVerified ? '#34d399' : '#fde68a'; ctx.font = '900 24px Cairo, sans-serif';
            ctx.fillText(c.adminVerified ? (c.adminSeal || '💠 موثق ومختوم من إدارة NXL') : '💠 حالة التوثيق: بانتظار اعتماد الإدارة', canvas.width / 2, 1068);

            ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 20px Cairo, sans-serif';
            ctx.fillText(APP_BASE_URL, canvas.width / 2, 1195);

            await shareOrSaveCanvasImage(
                canvas,
                `NXL-Marriage-Contract-${c.contractCode || Date.now()}.png`,
                `💍 عقد جواز إلكتروني: ${c.firstName} (${c.firstUser}) 💞 ${c.secondName} (${c.secondUser})`,
                `💍 عقد جواز إلكتروني (${c.contractCode})\n${c.firstName} (${c.firstUser}) 💞 ${c.secondName} (${c.secondUser})\n${APP_BASE_URL}`
            );
        };

        function startWeddingContractsListener() {
            const unsub = onValue(query(ref(db, 'wedding_contracts'), limitToLast(15)), (snap) => {
                const arr = [];
                if (snap.exists()) snap.forEach(c => arr.push({ id: c.key, ...(c.val() || {}) }));
                arr.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
                weddingContractsList = arr;
                evaluateCoupleHeartsTheme();

                const box = document.getElementById('wedding-contracts-feed');
                if (!box) return;
                if (arr.length === 0) { box.innerHTML = ''; return; }

                box.innerHTML = arr.slice(0, 5).map(c => {
                    const bothApproved = Boolean(c.firstApproved && c.secondApproved);
                    const fullySealed = Boolean(bothApproved && c.adminVerified);
                    const isSecondParty = c.secondUid === currentUser?.uid;

                    let statusBadge = '<span class="text-amber-300 font-bold">⏳ بانتظار الطرف الثاني</span>';
                    if (fullySealed) statusBadge = '<span class="text-emerald-400 font-black">💠 موثق ومختوم</span>';
                    else if (bothApproved) statusBadge = '<span class="text-cyan-300 font-bold">✍️ اكتمل التوقيع وبانتظار الإدارة</span>';

                    return `
                        <div class="bg-black/35 border ${fullySealed ? 'border-emerald-400/55' : 'border-amber-500/35'} rounded-2xl p-3.5 space-y-2.5 text-right shadow-lg nxl-card-enter">
                            <div class="flex items-center justify-between text-[10px]">
                                <span class="font-black text-amber-300">💍 عقد ${escapeHTML(c.contractCode || 'NXL')}</span>
                                ${statusBadge}
                            </div>
                            <p class="text-xs font-black text-white text-center">${escapeHTML(c.firstName)} <span class="text-sky-300">${escapeHTML(c.firstUser)}</span> 💞 ${escapeHTML(c.secondName)} <span class="text-pink-300">${escapeHTML(c.secondUser)}</span></p>
                            <p class="text-[11px] text-gray-300 leading-relaxed text-center">«${escapeHTML(c.clause || '')}»</p>

                            <div class="grid grid-cols-2 gap-2 bg-black/40 rounded-2xl p-2.5 border border-white/10 text-center">
                                <div class="border-l border-white/10 pl-2">
                                    <div class="text-[9px] text-sky-300 font-bold">إمضاء وبصمة الطرف الأول</div>
                                    <div class="signature-font text-base text-emerald-300 mt-0.5">${escapeHTML(c.firstSignature || c.firstName)}</div>
                                    <div class="text-[11px] text-sky-400 mt-0.5">🫆 ${escapeHTML(c.firstFingerprint || 'FP-1')}</div>
                                </div>
                                <div>
                                    <div class="text-[9px] text-pink-300 font-bold">إمضاء وبصمة الطرف الثاني</div>
                                    ${c.secondApproved
                                        ? `<div class="signature-font text-base text-emerald-300 mt-0.5">${escapeHTML(c.secondSignature || c.secondName)}</div>
                                           <div class="text-[11px] text-pink-400 mt-0.5">🫆 ${escapeHTML(c.secondFingerprint || 'FP-2')}</div>`
                                        : `<div class="text-[10px] text-amber-300 mt-1.5 font-bold">⏳ بانتظار الموافقة</div>`}
                                </div>
                            </div>

                            <div class="grid grid-cols-2 gap-1.5 pt-1">
                                ${!c.secondApproved && isSecondParty
                                    ? `<button type="button" data-wed-approve="${escapeHTML(c.id)}" class="wed-approve-btn py-1.5 lg-pill text-[10px] font-black text-pink-100">✍️ موافقة وبصمة</button>`
                                    : `<div class="py-1.5 ${c.secondApproved ? 'bg-emerald-500/10 text-emerald-300' : 'bg-white/5 text-gray-400'} rounded-full text-[10px] font-bold text-center">${c.secondApproved ? '✅ تم التوقيع' : '⏳ بانتظار الطرف الثاني'}</div>`}

                                <button type="button" data-wed-share="${escapeHTML(c.id)}" class="wed-share-btn py-1.5 gradient-bg rounded-full text-[10px] font-black text-white">📲 صورة العقد</button>
                            </div>
                        </div>
                    `;
                }).join('');

                box.querySelectorAll('.wed-approve-btn').forEach(b => b.addEventListener('click', () => window.approveWeddingContractParty(b.dataset.wedApprove)));
                box.querySelectorAll('.wed-share-btn').forEach(b => b.addEventListener('click', () => window.shareWeddingContractCard(b.dataset.wedShare)));
            });
            registerSessionListener(unsub);
        }

        /* ==================== 12. كارت الحب وطلبات الارتباط ==================== */
        window.clearSelectedLovePartner = () => {
            selectedLovePartner = null;
            document.getElementById('selected-love-partner-box')?.classList.add('hidden');
        };

        let lovePartnerSearchBound = false;
        function setupLovePartnerSearch() {
            if (lovePartnerSearchBound) return;
            const inp = document.getElementById('love-partner-search-input');
            const resBox = document.getElementById('love-partner-results');
            if (!inp || !resBox) return;
            lovePartnerSearchBound = true;

            inp.addEventListener('input', () => {
                const qVal = inp.value.trim().toLowerCase().replace(/^@/, '');
                if (!qVal) { resBox.innerHTML = ''; return; }
                const matches = allKnownUsersCache
                    .filter(u => u.uid && u.uid !== currentUser?.uid)
                    .filter(u => (u.username || '').toLowerCase().includes(qVal) || (u.nickname || '').toLowerCase().includes(qVal))
                    .slice(0, 6);

                if (matches.length === 0) {
                    resBox.innerHTML = '<div class="text-[10px] text-gray-500 py-1">لا يوجد مستخدم مطابق</div>';
                    return;
                }
                resBox.innerHTML = matches.map(u => {
                    const av = resolveSafeAvatar(u.avatarUrl, u.privateGender, u.username || u.nickname || u.uid, u);
                    return `
                        <button type="button" data-love-pick="${escapeHTML(u.uid)}" class="love-pick-btn w-full flex items-center justify-between p-2 rounded-2xl bg-black/35 border border-white/10 hover:border-pink-500/50 text-right">
                            <div class="flex items-center gap-2 min-w-0">
                                <img src="${escapeHTML(av)}" class="w-7 h-7 rounded-full object-cover bg-gray-800">
                                <div class="truncate">
                                    <span class="text-xs font-bold text-white">${escapeHTML(u.nickname)} ${renderVerifiedBadgeHTML(u)}</span>
                                    <span class="text-[9px] text-pink-300 mr-1">@${escapeHTML(u.username)}</span>
                                </div>
                            </div>
                            <span class="text-[10px] text-pink-400 font-bold">اختيار</span>
                        </button>
                    `;
                }).join('');

                resBox.querySelectorAll('.love-pick-btn').forEach(b => b.addEventListener('click', () => window.selectLovePartner(b.dataset.lovePick)));
            });
        }

        window.selectLovePartner = (uid) => {
            const found = allKnownUsersCache.find(u => u.uid === uid);
            if (!found) return;
            selectedLovePartner = {
                ...found,
                avatarUrl: resolveSafeAvatar(found.avatarUrl, found.privateGender, found.username || found.nickname || found.uid, found)
            };
            document.getElementById('selected-partner-avatar').src = selectedLovePartner.avatarUrl;
            document.getElementById('selected-partner-name').innerText = selectedLovePartner.nickname;
            document.getElementById('selected-partner-handle').innerText = `@${selectedLovePartner.username}`;
            document.getElementById('selected-love-partner-box')?.classList.remove('hidden');
            document.getElementById('love-partner-results').innerHTML = '';
            document.getElementById('love-partner-search-input').value = '';
        };

        document.getElementById('send-love-card-request-btn')?.addEventListener('click', async () => {
            if (!currentUser || !userData) return;
            if (!selectedLovePartner?.uid) return showToast('⚠️ اختار المستخدم الطرف الثاني أولاً');
            if (selectedLovePartner.uid === currentUser.uid) return showToast('⚠️ اختار مستخدماً آخر غير نفسك');

            window.showNxlLoader('جاري إرسال طلب كارت الحب...');
            try {
                const note = document.getElementById('love-card-custom-note')?.value.trim() || "";
                const reqRef = await push(ref(db, 'love_card_requests'), {
                    requesterUid: currentUser.uid,
                    requesterName: userData.nickname,
                    requesterUsername: userData.username,
                    requesterAvatar: resolveSafeAvatar(userData.avatarUrl, userData.privateGender, userData.username, userData),
                    partnerUid: selectedLovePartner.uid,
                    partnerName: selectedLovePartner.nickname,
                    partnerUsername: selectedLovePartner.username,
                    partnerAvatar: selectedLovePartner.avatarUrl,
                    note,
                    status: 'pending',
                    timestamp: Date.now()
                });

                await pushUserActivity(
                    selectedLovePartner.uid,
                    'طلب كارت حب معك 💘',
                    `يرغب في إنشاء كارت حب مشترك معك على NXL${note ? `: «${note}»` : ''}`,
                    { forceVisible: true, kind: 'love_request', requestId: reqRef.key }
                );

                document.getElementById('love-card-custom-note').value = '';
                window.clearSelectedLovePartner();
                showToast('💌 تم إرسال طلب كارت الحب');
            } finally {
                window.hideNxlLoader();
            }
        });

        window.respondToLoveCardRequest = async (requestId, accept) => {
            if (!currentUser || !requestId) return;
            const rRef = ref(db, `love_card_requests/${requestId}`);
            const snap = await get(rRef);
            if (!snap.exists()) return;
            const reqData = snap.val();
            if (reqData.partnerUid !== currentUser.uid) return;

            const nextStatus = accept ? 'approved' : 'declined';
            await update(rRef, { status: nextStatus, respondedAt: Date.now() });

            if (accept) {
                const pairAllowed = isMaleFemalePair(userData?.privateGender, allKnownUsersCache.find(u => u.uid === reqData.requesterUid)?.privateGender || 'male');
                if (pairAllowed) {
                    await update(ref(db, `users/${currentUser.uid}`), { heartsCoupleThemeEnabled: true, themeKey: 'hearts' }).catch(() => {});
                }
                await pushUserActivity(
                    reqData.requesterUid,
                    'وافق على طلب كارت الحب 🎉',
                    `وافق ${userData?.nickname || reqData.partnerName} على كارت الحب — اضغط لصنع الكارت الآن!`,
                    { forceVisible: true, kind: 'love_approved', requestId }
                );
                evaluateCoupleHeartsTheme();
                launchCelebrationSparkles();
                showToast('💖 تمت الموافقة على كارت الحب!');
            } else {
                showToast('تم رفض طلب كارت الحب');
            }
        };

        function startLoveCardRequestsListener() {
            if (!currentUser) return;
            const unsub = onValue(query(ref(db, 'love_card_requests'), limitToLast(35)), (snap) => {
                loveCardRequestsMap = {};
                const myReqs = [];
                if (snap.exists()) {
                    snap.forEach(c => {
                        const d = { id: c.key, ...(c.val() || {}) };
                        loveCardRequestsMap[d.id] = d;
                        if (d.requesterUid === currentUser.uid || d.partnerUid === currentUser.uid) myReqs.push(d);
                    });
                }
                evaluateCoupleHeartsTheme();

                myReqs.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
                const listEl = document.getElementById('love-card-requests-list');
                if (!listEl) return;
                if (myReqs.length === 0) { listEl.innerHTML = ''; return; }

                listEl.innerHTML = myReqs.slice(0, 6).map(r => {
                    const isIncomingPending = r.partnerUid === currentUser.uid && r.status === 'pending';
                    const isApproved = r.status === 'approved';
                    const otherLabel = r.requesterUid === currentUser.uid
                        ? `${r.partnerName} (@${r.partnerUsername})`
                        : `${r.requesterName} (@${r.requesterUsername})`;

                    let badge = '<span class="text-amber-300">⏳ بانتظار الموافقة</span>';
                    if (isApproved) badge = '<span class="text-emerald-400">✅ تمت الموافقة</span>';
                    else if (r.status === 'declined') badge = '<span class="text-red-400">✕ مرفوض</span>';

                    return `
                        <div class="bg-black/35 border border-pink-500/25 rounded-2xl p-2.5 space-y-1.5 text-[10px]">
                            <div class="flex items-center justify-between font-bold">
                                <span class="text-white">💘 مع ${escapeHTML(otherLabel)}</span>
                                ${badge}
                            </div>
                            ${r.note ? `<p class="text-gray-400">«${escapeHTML(r.note)}»</p>` : ''}
                            ${isIncomingPending ? `
                                <div class="grid grid-cols-2 gap-1.5 pt-1">
                                    <button type="button" data-lreq="${escapeHTML(r.id)}" data-lacc="1" class="lreq-act-btn py-1.5 lg-pill text-emerald-200 font-black">موافقة ✓</button>
                                    <button type="button" data-lreq="${escapeHTML(r.id)}" data-lacc="0" class="lreq-act-btn py-1.5 lg-pill text-red-200 font-bold">رفض ✕</button>
                                </div>` : ''}
                            ${isApproved ? `
                                <button type="button" data-lbuild="${escapeHTML(r.id)}" class="lreq-build-btn w-full py-1.5 gradient-bg rounded-full text-white font-black">💘 صنع كارت الحب الآن</button>` : ''}
                        </div>
                    `;
                }).join('');

                listEl.querySelectorAll('.lreq-act-btn').forEach(b => b.addEventListener('click', () => window.respondToLoveCardRequest(b.dataset.lreq, b.dataset.lacc === '1')));
                listEl.querySelectorAll('.lreq-build-btn').forEach(b => b.addEventListener('click', () => window.buildApprovedLoveCard(b.dataset.lbuild)));
            });
            registerSessionListener(unsub);
        }

        function createLoveCardPayload(u1Name, u1Handle, u2Name, u2Handle, note = '') {
            const u1Avatar = getDiceBearAvatar('male', u1Handle || u1Name);
            const u2Avatar = getDiceBearAvatar('female', u2Handle || u2Name);
            const fullU1 = u1Handle ? `${u1Name} (${normalizeHandle(u1Handle)})` : u1Name;
            const fullU2 = u2Handle ? `${u2Name} (${normalizeHandle(u2Handle)})` : u2Name;
            const copy = buildEpicLoveCopy(fullU1, fullU2, note);
            const cardLink = `${APP_BASE_URL}?loveCard=custom`;

            latestEpicCardData = {
                boyName: fullU1, girlName: fullU2,
                boyImgSrc: u1Avatar, girlImgSrc: u2Avatar,
                cardLink, ...copy
            };

            document.getElementById('epic-card-names').innerText = `${fullU1}  ♥  ${fullU2}`;
            document.getElementById('epic-boy-img').src = u1Avatar;
            document.getElementById('epic-girl-img').src = u2Avatar;
            document.getElementById('epic-boy-label').innerText = fullU1;
            document.getElementById('epic-girl-label').innerText = fullU2;
            document.getElementById('epic-card-quote-main').innerText = copy.mainQuote;
            document.getElementById('epic-card-quote-deep').innerText = copy.deepQuote;
            document.getElementById('epic-card-tags').innerText = copy.tags;
            document.getElementById('epic-card-link-box').innerText = `🔗 ${cardLink}`;
            document.getElementById('nxl-epic-love-card-preview').classList.remove('hidden');
            return latestEpicCardData;
        }

        window.buildApprovedLoveCard = (requestId) => {
            const req = loveCardRequestsMap[requestId];
            if (!req || req.status !== 'approved') return showToast('⚠️ الكارت متاح فقط بعد موافقة الطرف الآخر');

            const u1Name = `${req.requesterName} (@${req.requesterUsername})`;
            const u2Name = `${req.partnerName} (@${req.partnerUsername})`;
            const u1Avatar = resolveSafeAvatar(req.requesterAvatar, 'male', req.requesterUsername || req.requesterName);
            const u2Avatar = resolveSafeAvatar(req.partnerAvatar, 'female', req.partnerUsername || req.partnerName);
            const copy = buildEpicLoveCopy(u1Name, u2Name, req.note || '');
            const cardLink = `${APP_BASE_URL}?loveCard=${encodeURIComponent(requestId)}`;

            latestEpicCardData = {
                requestId, boyName: u1Name, girlName: u2Name,
                boyImgSrc: u1Avatar, girlImgSrc: u2Avatar,
                cardLink, ...copy
            };

            document.getElementById('epic-card-names').innerText = `${u1Name}  ♥  ${u2Name}`;
            document.getElementById('epic-boy-img').src = u1Avatar;
            document.getElementById('epic-girl-img').src = u2Avatar;
            document.getElementById('epic-boy-label').innerText = u1Name;
            document.getElementById('epic-girl-label').innerText = u2Name;
            document.getElementById('epic-card-quote-main').innerText = copy.mainQuote;
            document.getElementById('epic-card-quote-deep').innerText = copy.deepQuote;
            document.getElementById('epic-card-tags').innerText = copy.tags;
            document.getElementById('epic-card-link-box').innerText = `🔗 ${cardLink}`;
            document.getElementById('nxl-epic-love-card-preview').classList.remove('hidden');

            document.getElementById('activity-modal')?.classList.add('hidden');
            window.switchTab('games');
            window.openGameZone('lovecard');
            showToast('💘 تم تجهيز كارت الحب المعتمد بين الطرفين');
        };

        window.togglePollCreator = (forceState = null) => {
            pollCreatorVisible = forceState !== null ? Boolean(forceState) : !pollCreatorVisible;
            document.getElementById('poll-creator-box')?.classList.toggle('hidden', !pollCreatorVisible);
        };

        window.votePollOption = async (postId, optionIdx) => {
            if (!currentUser || !postId) return;
            const idx = Number(optionIdx);
            if (!Number.isInteger(idx) || idx < 0) return;
            try {
                await runTransaction(ref(db, `posts/${postId}/poll/votes`), (votes) => {
                    const nextVotes = votes && typeof votes === 'object' ? { ...votes } : {};
                    nextVotes[currentUser.uid] = idx;
                    return nextVotes;
                });
                await completeDailyQuest('engage', 8, '3 تفاعلات أو أصوات');
                const postSnap = await get(child(ref(db), `posts/${postId}`));
                if (postSnap.exists()) {
                    await pushUserActivity(postSnap.val().userId, 'صوّت على استفتائك 📊', postSnap.val().text || 'استفتاء NXL');
                }
            } catch (err) { showToast(`⚠️ ${firebaseErrorMessage(err)}`); }
        };

        window.openSettingsDrawer = () => document.getElementById('settings-drawer-backdrop').classList.remove('hidden');
        window.closeSettingsDrawer = () => document.getElementById('settings-drawer-backdrop').classList.add('hidden');

        async function shareOrSaveCanvasImage(canvas, filename, shareTitle = "NXL Card", copyText = "") {
            if (copyText) navigator.clipboard?.writeText(copyText).catch(() => {});
            window.showNxlLoader('جاري تجهيز الصورة للمشاركة...');
            try {
                const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 0.95));
                if (!blob) throw new Error('BLOB_FAILED');
                const file = new File([blob], filename, { type: 'image/png' });

                if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
                    window.hideNxlLoader();
                    await navigator.share({
                        files: [file],
                        title: shareTitle,
                        text: copyText || `${shareTitle} • عبر منصة NXL`
                    });
                    return;
                }

                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = filename;
                document.body.appendChild(link);
                link.click();
                link.remove();

                postImageRegistry['temp_card'] = canvas.toDataURL('image/png');
                window.openPostLightbox('temp_card');
                setTimeout(() => URL.revokeObjectURL(url), 4000);
            } catch (err) {
                if (err?.name === 'AbortError') return;
                const dataUrl = canvas.toDataURL('image/png');
                postImageRegistry['temp_card'] = dataUrl;
                window.openPostLightbox('temp_card');
            } finally {
                window.hideNxlLoader();
            }
        }

        window.shareConfessionStoryCard = async () => {
            if (!userData?.username) return showToast('⚠️ أكمل إعداد اسم المستخدم أولاً');
            const uname = userData.username;
            const nickname = userData.nickname || uname;
            const linkUrl = `${APP_BASE_URL}?confess=${encodeURIComponent(uname)}`;

            const canvas = document.createElement('canvas');
            canvas.width = 720; canvas.height = 1280;
            const ctx = canvas.getContext('2d');

            const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            grad.addColorStop(0, '#19051a'); grad.addColorStop(0.55, '#0b0816'); grad.addColorStop(1, '#260d06');
            ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 8; ctx.strokeRect(30, 30, canvas.width - 60, canvas.height - 60);

            ctx.textAlign = 'center';
            ctx.fillStyle = '#ff7300'; ctx.font = '900 52px Cairo, sans-serif';
            ctx.fillText('NXL CONFESSIONS', canvas.width / 2, 155);

            ctx.fillStyle = '#f9a8d4'; ctx.font = 'bold 26px Cairo, sans-serif';
            ctx.fillText('🎭 صراحة مجهولة وكشف هوية', canvas.width / 2, 215);

            ctx.fillStyle = '#ffffff'; ctx.font = '900 40px Cairo, sans-serif';
            ctx.fillText(`${nickname} (@${uname})`, canvas.width / 2, 340);

            ctx.fillStyle = 'rgba(255, 42, 133, 0.16)'; ctx.fillRect(56, 405, canvas.width - 112, 480);
            ctx.strokeStyle = 'rgba(255, 115, 0, 0.7)'; ctx.lineWidth = 4; ctx.strokeRect(56, 405, canvas.width - 112, 480);

            ctx.fillStyle = '#ffffff'; ctx.font = 'bold 27px Cairo, sans-serif';
            ctx.fillText('ابعتلي رسالتك المجهولة وأرد عليك', canvas.width / 2, 485);
            ctx.fillStyle = '#fbcfe8'; ctx.font = '23px Cairo, sans-serif';
            ctx.fillText('هويتك مخفية — ولو كشفت هويتك يظهر اسمك ويوزرك ويفتح شات عادي', canvas.width / 2, 535);

            ctx.fillStyle = '#060609'; ctx.fillRect(74, 600, canvas.width - 148, 120);
            ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4; ctx.strokeRect(74, 600, canvas.width - 148, 120);

            ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 20px Cairo, sans-serif';
            ctx.fillText(linkUrl, canvas.width / 2, 668);

            ctx.fillStyle = '#fde68a'; ctx.font = 'bold 24px Cairo, sans-serif';
            ctx.fillText('👇 اضغط على الرابط أو ملصق الرابط في الاستوري', canvas.width / 2, 815);

            await completeDailyQuest('confess', 7, 'مشاركة رابط الصراحة');
            await shareOrSaveCanvasImage(
                canvas,
                `NXL-Instagram-Story-${uname}.png`,
                `🎭 صراحة مجهولة لـ ${nickname}`,
                `🎭 ابعتلي صراحة مجهولة على NXL من هنا:\n${linkUrl}`
            );
        };

        function getLevelInfo(points) {
            const coins = Math.max(0, Math.floor(Number(points) || 0));
            const level = Math.floor(coins / 50) + 1;
            const currentLevelCoins = coins % 50;
            const progressPct = Math.min(100, Math.round((currentLevelCoins / 50) * 100));
            let title = "🌱 عضو جديد";
            if (level >= 20) title = "👑 أسطورة NXL";
            else if (level >= 10) title = "💎 نجم متألق";
            else if (level >= 5) title = "🔥 متفاعل نشط";
            else if (level >= 2) title = "⚡ مستكشف NXL";
            return { coins, level, progressPct, remaining: 50 - currentLevelCoins, title };
        }

        function computeBadges(uData, postsArr) {
            const coins = Number(uData?.points) || 0;
            const streak = Number(uData?.streakCount) || 1;
            const myPostsCount = postsArr.filter(p => p.userId === currentUser?.uid).length;
            const bestReflex = Number(uData?.bestReflexScore) || 0;

            const chatsTotal = rawPrivateChatsCache.length;
            const radarTotal = profileRadarList.length;
            const confTotal = incomingConfessionsList.length;
            const hasCosmetic = Boolean(uData?.activeFrame || uData?.activeTitle);
            return [
                { id: 'b1', name: '🌟 شرارة البداية', unlocked: coins >= 25, desc: '25+ عملة' },
                { id: 'b2', name: '🔥 بطل الاستمرارية', unlocked: streak >= 3, desc: 'سلسلة 3 أيام' },
                { id: 'b3', name: '✍️ صانع المحتوى', unlocked: myPostsCount >= 2, desc: 'منشوران+' },
                { id: 'b4', name: '⚡ برق السرعة', unlocked: bestReflex >= 18, desc: '+18 سرعة' },
                { id: 'b5', name: '💬 اجتماعي نشط', unlocked: chatsTotal >= 3, desc: '3+ شاتات' },
                { id: 'b6', name: '👁️ مغناطيس الرادار', unlocked: radarTotal >= 3, desc: '3+ زوار' },
                { id: 'b7', name: '🎭 محبوب الصراحة', unlocked: confTotal >= 2, desc: '2+ صراحة' },
                { id: 'b8', name: '👑 ستايل VIP', unlocked: hasCosmetic, desc: 'إطار أو لقب' },
                { id: 'b9', name: '💎 جامع الثروة', unlocked: coins >= 150, desc: '150+ عملة' },
                { id: 'b10', name: '🏆 أسطورة NXL', unlocked: streak >= 7, desc: 'سلسلة 7 أيام' }
            ];
        }

        function renderDailyQuestsUI() {
            const today = getTodayDateKey();
            const q = userData?.dailyQuests?.date === today ? userData.dailyQuests : { date: today, postDone: false, engageCount: 0, confessShared: false };
            const postOk = Boolean(q.postDone);
            const engageOk = (Number(q.engageCount) || 0) >= 3;
            const confessOk = Boolean(q.confessShared);
            const doneCount = [postOk, engageOk, confessOk].filter(Boolean).length;

            const lbl = document.getElementById('daily-quests-progress-label');
            if (lbl) lbl.innerText = `${doneCount}/3 مكتملة`;
            const hdrRing = document.getElementById('header-quest-ring');
            if (hdrRing) hdrRing.innerText = `🎯 ${doneCount}/3`;

            const elPost = document.getElementById('quest-item-post');
            const elEngage = document.getElementById('quest-item-engage');
            const elConfess = document.getElementById('quest-item-confess');

            if (elPost) elPost.className = `rounded-xl p-2 text-center border ${postOk ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200' : 'bg-black/30 border-white/10'}`;
            if (elEngage) elEngage.className = `rounded-xl p-2 text-center border ${engageOk ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200' : 'bg-black/30 border-white/10'}`;
            if (elConfess) elConfess.className = `rounded-xl p-2 text-center border ${confessOk ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200' : 'bg-black/30 border-white/10'}`;
        }

        function showToast(msg) {
            const el = document.getElementById('nxl-toast');
            if (!el || !msg) return;
            el.innerText = msg;
            el.classList.remove('hidden');
            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
        }

