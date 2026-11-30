/* بورتال غراس: ربط الشريط الجانبي بصفحة المدير، دون تعديل app.js. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var AV = $("adminView"), tabs = document.querySelector(".admin-tabs");
  if (!AV || !tabs) return;

  // اسم الرابط المباشر ← اسم التبويب في البوابة
  var ROUTES = { today: "today", stats: "stats", salaries: "pay", money: "money", evals: "evals", students: "students", status: "status", waitlist: "waitlist", archive: "arch", payments: "payments", invoices: "invoices", holidays: "holidays", requests: "requests", mreports: "mreports", messages: "messages" };
  var NAME = {}; Object.keys(ROUTES).forEach(function (k) { NAME[ROUTES[k]] = k; });

  [["العمل اليومي", "today"], ["التقارير", "stats"], ["الطلاب", "evals"], ["المالية والإدارة", "invoices"]].forEach(function (g) {
    var b = tabs.querySelector('[data-atab="' + g[1] + '"]');
    if (b) b.insertAdjacentHTML("beforebegin", '<div class="nav-grp">' + g[0] + "</div>");
  });
  document.body.insertAdjacentHTML("beforeend", '<div id="navScrim"></div>');

  function close() { document.body.classList.remove("nav-open"); }
  function route() {
    var t = ROUTES[(location.hash || "").slice(1)];
    var cur = tabs.querySelector(".tab.on");
    if (!t || (cur && cur.getAttribute("data-atab") === t)) return;
    var b = tabs.querySelector('[data-atab="' + t + '"]');
    if (b) b.click();
  }
  function sync() {
    var on = !AV.hidden;
    document.body.classList.toggle("is-admin", on);
    if (!on) close(); else route();
  }
  new MutationObserver(sync).observe(AV, { attributes: true, attributeFilter: ["hidden"] });
  sync();
  window.addEventListener("hashchange", function () { if (!AV.hidden) route(); });

  tabs.addEventListener("click", function (e) {
    var b = e.target.closest("[data-atab]"); if (!b) return;
    var n = NAME[b.getAttribute("data-atab")];
    if (n) { try { history.replaceState(null, "", "#" + n); } catch (x) {} }
    close();
  });
  // على الكمبيوتر يصغّر الزر القائمة إلى أيقونات ويحفظ الاختيار، وعلى الموبايل يفتحها ويغلقها
  var wide = window.matchMedia("(min-width: 861px)");
  function mini(on) {
    document.body.classList.toggle("nav-mini", on);
    try { localStorage.setItem("ga-nav-mini", on ? "1" : ""); } catch (x) {}
    document.querySelectorAll(".admin-tabs .tab, #tNav button").forEach(function (b) { if (on) b.title = b.textContent.replace(/\s+/g, " ").trim(); else b.removeAttribute("title"); });
  }
  try { if (localStorage.getItem("ga-nav-mini") === "1") document.body.classList.add("nav-mini"); } catch (x) {}
  $("navBtn").addEventListener("click", function () {
    if (wide.matches && (document.body.classList.contains("is-admin") || document.body.classList.contains("is-teacher"))) mini(!document.body.classList.contains("nav-mini"));
    else document.body.classList.toggle("nav-open");
  });
  // عناوين الأيقونات للأزرار التي تُضاف بعد التحميل
  setTimeout(function () { if (document.body.classList.contains("nav-mini")) mini(true); }, 2500);
  document.addEventListener("mouseover", function (e) { var b = document.body.classList.contains("nav-mini") && e.target.closest && e.target.closest(".admin-tabs .tab, #tNav button"); if (b && !b.title) b.title = b.textContent.replace(/\s+/g, " ").trim(); });
  $("navScrim").addEventListener("click", close);
  // شعار غراس يعيد المدير إلى «العمل اليومي»
  if ($("brandHome")) $("brandHome").addEventListener("click", function () { if (!AV.hidden) { var b = tabs.querySelector('[data-atab="today"]'); if (b) b.click(); window.scrollTo(0, 0); } });

  // البحث الشامل: ينقل إلى الأرشيف ويشغّل البحث الموجود فيه
  $("gSearch").addEventListener("keydown", function (e) {
    if (e.key !== "Enter") return;
    var q = this.value.trim(); if (!q) return;
    tabs.querySelector('[data-atab="arch"]').click();
    $("aQ").value = q; $("aGo").click();
  });
})();
