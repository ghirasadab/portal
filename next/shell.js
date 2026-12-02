/* التنقل والبحث في نسختي البوابة. */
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
  $("app").insertAdjacentHTML("beforebegin", '<nav id="legacyNav" class="portal-drawer" aria-label="تنقل المعلم" hidden>' +
    '<button type="button" data-legacy-tab="app">المجالس</button>' +
    '<button type="button" data-legacy-tab="myStats">إحصاءاتي</button></nav>');
  var trigger = document.createElement("button"), legacy = $("legacyNav"), teacher = $("tNav");
  trigger.type = "button";
  trigger.id = "navBtn";
  trigger.textContent = "☰";
  trigger.hidden = true;
  var drawer = null;
  tabs.id = "adminNav";
  tabs.classList.add("portal-drawer");
  if (teacher) teacher.classList.add("portal-drawer");
  document.body.classList.add("portal-navigation");
  var header = document.querySelector(".top");
  if (header && typeof ResizeObserver === "function") {
    new ResizeObserver(function () {
      document.body.style.setProperty("--portal-header-height", Math.ceil(header.getBoundingClientRect().height + 8) + "px");
    }).observe(header);
  }

  function setOpen(open) {
    document.body.classList.toggle("nav-open", open);
    trigger.setAttribute("aria-expanded", String(open));
    trigger.title = open ? "طي القائمة" : "توسيع القائمة";
    trigger.setAttribute("aria-label", trigger.title);
  }
  function nameButtons(nav) {
    nav.querySelectorAll("[data-atab], [data-tv], [data-legacy-tab]").forEach(function (button) {
      var label = button.textContent.trim();
      if (!button.title) button.title = label;
      if (!button.hasAttribute("aria-label")) button.setAttribute("aria-label", label);
    });
  }
  function route() {
    var t = ROUTES[(location.hash || "").slice(1)];
    var cur = tabs.querySelector(".tab.on");
    if (!t || (cur && cur.getAttribute("data-atab") === t)) return;
    var b = tabs.querySelector('[data-atab="' + t + '"]');
    if (b && !b.hidden) b.click();
  }
  function sync() {
    var on = !AV.hidden;
    document.body.classList.toggle("is-admin", on);
    var isLegacy = !on && (!teacher || teacher.hidden) && (!$("app").hidden || !$("myStats").hidden);
    legacy.hidden = !isLegacy;
    var next = on ? tabs : teacher && !teacher.hidden ? teacher : isLegacy ? legacy : null;
    if (next !== drawer) { setOpen(false); drawer = next; }
    document.body.classList.toggle("has-teacher-nav", !!drawer && !on);
    if (drawer) nameButtons(drawer);
    document.body.classList.toggle("has-portal-nav", !!drawer);
    trigger.hidden = !drawer;
    if (drawer) {
      if (trigger.parentElement !== drawer) drawer.prepend(trigger);
      trigger.setAttribute("aria-controls", drawer.id);
    } else trigger.removeAttribute("aria-controls");
    var archive = tabs.querySelector('[data-atab="arch"]');
    $("gSearch").hidden = !on || !archive || archive.hidden;
    if (on) route();
    legacy.querySelectorAll("[data-legacy-tab]").forEach(function (button) {
      if (!$(button.dataset.legacyTab).hidden) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
  }
  var observer = new MutationObserver(sync);
  [AV, $("app"), $("myStats"), teacher, tabs.querySelector('[data-atab="arch"]')].filter(Boolean)
    .forEach(function (node) { observer.observe(node, { attributes: true, attributeFilter: ["hidden"] }); });
  sync();
  window.addEventListener("hashchange", function () { if (!AV.hidden) route(); });

  tabs.addEventListener("click", function (e) {
    var b = e.target.closest("[data-atab]"); if (!b) return;
    var n = NAME[b.getAttribute("data-atab")];
    if (n) { try { history.replaceState(null, "", "#" + n); } catch (x) {} }
  });
  legacy.addEventListener("click", function (event) {
    var button = event.target.closest("[data-legacy-tab]");
    if (!button) return;
    if ($(button.dataset.legacyTab).hidden) $(button.dataset.legacyTab === "app" ? "msBack" : "myStatsBtn").click();
  });
  trigger.addEventListener("click", function () {
    if (drawer) setOpen(!document.body.classList.contains("nav-open"));
  });
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" || !document.body.classList.contains("nav-open")) return;
    event.preventDefault();
    setOpen(false);
    trigger.focus();
  });
  // شعار غراس يعيد المدير إلى «العمل اليومي»
  if ($("brandHome")) $("brandHome").addEventListener("click", function () { if (!AV.hidden) { var b = tabs.querySelector('[data-atab="today"]'); if (b) b.click(); window.scrollTo(0, 0); } });

  // يعرض نتائج الأرشيف مع بقاء المؤشر في خانة البحث العلوية أثناء الكتابة.
  var search = $("gSearch"), archiveInput = $("aQ");
  function copySearch(immediate) {
    var archive = tabs.querySelector('[data-atab="arch"]');
    if (search.hidden || !archive || archive.hidden) return;
    if (search.value.trim().length >= 2 && !archive.classList.contains("on")) {
      archive.click();
      search.focus();
    }
    archiveInput.value = search.value;
    if (immediate) $("aGo").click();
    else archiveInput.dispatchEvent(new Event("input"));
  }
  search.addEventListener("input", function (event) { if (!event.isComposing) copySearch(false); });
  search.addEventListener("compositionend", function () { copySearch(false); });
  search.addEventListener("keydown", function (event) {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    copySearch(true);
  });
  archiveInput.addEventListener("input", function () { search.value = archiveInput.value; });
})();
