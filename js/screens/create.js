NXL.screens.create = () => {
  const {icon} = NXL.ui;
  return `<div class="section"><div class="section-title">إنشاء جديد</div></div>
  <div class="create-options">
    <button class="create-opt" data-action="create-kind" data-kind="منشور">${icon("grid")}منشور</button>
    <button class="create-opt" data-action="create-kind" data-kind="ريل">${icon("reels")}ريل</button>
    <button class="create-opt" data-action="create-kind" data-kind="قصة">${icon("create")}قصة</button>
  </div>
  <form class="section" id="create-form">
    <label class="bold" style="display:block;margin-bottom:8px">عنوان اللحظة</label>
    <input class="input" id="create-title" placeholder="مثال: أحلى يوم معاك ❤️" maxlength="60" required>
    <label class="bold" style="display:block;margin:16px 0 8px">الوصف</label>
    <textarea class="input" id="create-caption" placeholder="اكتب حاجة من قلبك…" maxlength="220"></textarea>
    <button class="ai-chip" type="button" data-action="x-ai-caption" style="margin-top:12px">✨ كابشن بالذكاء</button>
    <button class="btn btn-primary btn-block" style="margin-top:18px" type="submit">نشر على NXL</button>
    <p class="muted small" style="margin-top:10px;text-align:center">النشر هنا تجريبي على جهازك لحد ما يتوصل الباك إند</p>
  </form>`;
};
