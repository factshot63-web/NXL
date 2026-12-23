NXL.screens.create = () => {
  const {icon,esc} = NXL.ui;
  const kind=(NXL.state.get().createKind||"post");
  const labels={post:"منشور",reel:"ريل",story:"قصة"};
  return `<div class="section"><div class="section-title">إنشاء جديد</div></div>
  <div class="create-options">
    <button class="create-opt ${kind==="post"?"active":""}" data-action="create-kind" data-kind="post">${icon("grid")}منشور</button>
    <button class="create-opt ${kind==="reel"?"active":""}" data-action="create-kind" data-kind="reel">${icon("reels")}ريل</button>
    <button class="create-opt ${kind==="story"?"active":""}" data-action="create-kind" data-kind="story">${icon("create")}قصة</button>
  </div>
  <form class="section" id="create-form" data-kind="${kind}">
    <label class="bold" style="display:block;margin-bottom:8px">${kind==="post"?"نص المنشور":kind==="reel"?"وصف الريل":"وصف القصة"}</label>
    <textarea class="input" id="create-caption" placeholder="اكتب حاجة من قلبك…" maxlength="500">${esc(localStorage.getItem("nxl_draft_post")||"")}</textarea>
    <label class="bold" style="display:block;margin:16px 0 8px">${kind==="reel"?"ملف الفيديو":"الصورة"}</label>
    <input class="input" id="create-file" type="file" accept="${kind==="reel"?"video/*":"image/*"}">
    ${kind==="reel"?`<input class="input" id="create-category" placeholder="تصنيف الريل (اختياري)" style="margin-top:10px">`:""}
    <button class="ai-chip" type="button" data-v61="create-music" style="margin-top:12px">🎵 أضف أغنية من iTunes</button>
    <div id="v61-create-music"></div>
    <button class="ai-chip" type="button" data-action="x-ai-caption" style="margin-top:12px">✨ كابشن بمساعد NXL</button>
    <button class="btn btn-primary btn-block" style="margin-top:18px" type="submit">نشر ${labels[kind]} على NXL</button>
    <p class="muted small" style="margin-top:10px;text-align:center">بيتنشر على حسابك الحقيقي في قاعدة NXL</p>
  </form>`;
};
