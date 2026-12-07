/* NXL 00-utils.js — pure helpers hoisted early (NEW file, copied code).
   WHY THIS FILE EXISTS: in the original single-file module, every
   top-level `function` declaration was hoisted across the whole file,
   so e.g. updateSetupAvatarPreview() (called at top level while
   js/08-auth.js evaluates) could call escapeHTML() even though
   escapeHTML is declared ~800 lines later. Split into classic scripts,
   hoisting works only WITHIN each file: 08-auth.js runs before
   09-app-init.js, so that call threw "escapeHTML is not defined" and
   aborted the rest of 08-auth.js (found by the jsdom smoke test).
   These two functions are pure (no shared state) and are copied
   VERBATIM from the original (escapeHTML: line 5754, formatRelativeTime:
   line 4955). The originals remain in their split files too — duplicate
   function declarations are legal in classic scripts and the later
   identical definition wins, so behaviour is unchanged.
   Loads right after js/firebase-adapter.js, before js/01-config.js.
*/
function escapeHTML(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatRelativeTime(ts) {
    const num = Number(ts);
    if (!Number.isFinite(num) || num <= 0) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - num) / 1000));
    if (diffSec < 60) return 'الآن';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} د`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr} س`;
    return `${Math.floor(diffHr / 24)} ي`;
}
