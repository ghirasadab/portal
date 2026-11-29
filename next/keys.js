/* بورتال غراس: العمل بالكيبورد في كل الصفحات، دون تعديل app.js.
   - إنتر في خانة منسدلة أو خانة سطر واحد: ينقل إلى الخانة التالية (والبحث يبحث كما هو).
   - إنتر في مساحة كتابة كبيرة: سطر جديد كالمعتاد.
   - Ctrl+Enter في أي خانة: يضغط زر الحفظ أو الإرسال الأقرب (الزر الأخضر).
   - Esc: يغلق النافذة أو اللوحة المفتوحة (زر «إغلاق» أو «رجوع» الأقرب). */
(function () {
  "use strict";
  var FIELDS = 'input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea';
  var OWN_ENTER = { gSearch: 1, aQ: 1, pyQ: 1 };   // خانات لها سلوك إنتر خاص بها

  function shown(el) { return !!el && !el.disabled && el.offsetParent !== null && getComputedStyle(el).visibility !== "hidden"; }
  function box(el) { return el.closest("form, [role=dialog], .mr-sheet, section.card, .card, #form, #evalForm, main") || document.body; }

  function nextField(el) {
    var root = box(el), all = [].filter.call(root.querySelectorAll(FIELDS), shown), i = all.indexOf(el);
    return i >= 0 && i < all.length - 1 ? all[i + 1] : null;
  }
  // أقرب زر أخضر ظاهر: يبدأ من الخانة ويصعد حتى يجده
  function primaryFor(el) {
    for (var n = el; n && n !== document; n = n.parentElement) {
      var b = [].filter.call(n.querySelectorAll("button.primary, #save, #evSave"), function (x) { return x.offsetParent !== null; });
      if (b.length) return b[0];
    }
    return null;
  }
  var CLOSE = /^(→\s*)?(إغلاق|رجوع)$/;
  function closerFor(el) {
    var pick = function (root) { return [].filter.call(root.querySelectorAll("button"), function (b) { return shown(b) && CLOSE.test(b.textContent.trim()); }); };
    for (var n = el; n && n !== document && n !== document.body; n = n.parentElement) {
      var b = pick(n); if (b.length) return b[0];
    }
    var all = pick(document); return all.length ? all[all.length - 1] : null;
  }

  document.addEventListener("keydown", function (e) {
    if (e.isComposing || e.defaultPrevented) return;
    var el = document.activeElement || document.body, tag = el.tagName;

    if (e.key === "Escape") {
      var inv = document.getElementById("invModal");
      if (inv && inv.style.display && inv.style.display !== "none") return;   // تغلقها البوابة نفسها
      if (document.body.classList.contains("nav-open")) { document.body.classList.remove("nav-open"); e.preventDefault(); return; }
      var c = closerFor(el);
      // لوحة المجلس المفتوحة: زر الرجوع يظهر على الموبايل فقط، فنستعمله على الكمبيوتر أيضًا
      var app = document.getElementById("app"), back = document.getElementById("back");
      if (!c && app && app.classList.contains("picked") && back) c = back;
      if (c) { e.preventDefault(); c.click(); }
      return;
    }
    if (e.key !== "Enter" || !el.matches || !el.matches(FIELDS)) return;

    if (e.ctrlKey || e.metaKey) {
      var p = primaryFor(el);
      if (p) {
        e.preventDefault();
        // الزر مقفول لأن خانات مطلوبة ناقصة: نُظهره وما تحته من تنبيه بدل الضغط
        if (p.disabled) p.scrollIntoView({ block: "center", behavior: "smooth" }); else p.click();
      }
      return;
    }
    if (tag === "TEXTAREA" || e.shiftKey || e.altKey) return;              // سطر جديد كالمعتاد
    if (OWN_ENTER[el.id] || el.type === "search") return;                  // البحث يبحث
    var nx = nextField(el);
    if (nx) {
      e.preventDefault();
      nx.focus();
      if (nx.select && nx.tagName === "INPUT" && /^(text|email|tel|number|url|password|)$/.test(nx.type)) { try { nx.select(); } catch (x) {} }
      return;
    }
    if (el.form) return;                                                  // آخر خانة في نموذج (مثل الدخول): يُرسل كالمعتاد
    e.preventDefault();                                                    // آخر خانة: لا شيء، والحفظ بـ Ctrl+Enter
  });
})();
