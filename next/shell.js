/* التنقل والبحث في نسختي البوابة. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var AV = $("adminView"), tabs = document.querySelector(".admin-tabs");
  if (!AV || !tabs) return;

  // اسم الرابط المباشر ← اسم التبويب في البوابة
  var ROUTES = { today: "today", stats: "stats", salaries: "pay", money: "money", evals: "evals", students: "students", status: "status", waitlist: "waitlist", archive: "arch", payments: "payments", invoices: "invoices", holidays: "holidays", requests: "requests", mreports: "mreports", messages: "messages", courses: "courses", library: "library", notifications: "notifs" };
  window.GA_ROUTES = ROUTES;
  var NAME = {}; Object.keys(ROUTES).forEach(function (k) { NAME[ROUTES[k]] = k; });

  // خمس مجموعات بأسماء ظاهرة. أي تبويب غير مذكور هنا يُضاف إلى آخر مجموعة فلا يضيع.
  var GROUPS = [
    ["اليوم", ["today", "notifs"]],
    ["الطلاب والأسر", ["students", "status", "waitlist", "arch"]],
    ["المال", ["money", "invoices", "payments", "pay"]],
    ["المعلمون", ["stats", "evals", "mreports", "courses", "requests", "messages", "library"]],
    ["الإعدادات", ["holidays", "accounts"]]
  ];
  (function regroup() {
    var all = [].slice.call(tabs.querySelectorAll("[data-atab]"));
    var byName = {}; all.forEach(function (b) { byName[b.getAttribute("data-atab")] = b; });
    var used = {};
    var rest = [].slice.call(tabs.children).filter(function (el) { return !el.hasAttribute("data-atab") && !el.classList.contains("nav-grp"); });
    tabs.querySelectorAll(".nav-grp").forEach(function (el) { el.remove(); });
    GROUPS.forEach(function (g, i) {
      var h = document.createElement("div"); h.className = "nav-grp"; h.textContent = g[0]; h.setAttribute("data-grp", i);
      tabs.appendChild(h);
      g[1].forEach(function (n) { if (byName[n]) { tabs.appendChild(byName[n]); used[n] = 1; } });
      if (i === GROUPS.length - 1) all.forEach(function (b) { var n = b.getAttribute("data-atab"); if (!used[n]) { tabs.appendChild(b); used[n] = 1; } });
    });
    rest.forEach(function (el) { tabs.appendChild(el); });
    var trig = document.getElementById("navBtn"); if (trig) tabs.prepend(trig);
  })();
  // عنوان المجموعة يُخفى إذا لم يبقَ فيها تبويب ظاهر (بحسب صلاحيات المنصب)
  function syncGroups() {
    var el = tabs.firstElementChild, head = null, any = false;
    function close() { if (head) head.style.display = any ? "" : "none"; }
    for (; el; el = el.nextElementSibling) {
      if (el.classList.contains("nav-grp")) { close(); head = el; any = false; }
      else if (el.hasAttribute("data-atab") && !el.hidden) any = true;
    }
    close();
  }
  new MutationObserver(syncGroups).observe(tabs, { attributes: true, attributeFilter: ["hidden"], subtree: true });
  syncGroups();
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

  // على الكمبيوتر تظهر الأسماء دائمًا ما لم يطوِ المستخدم القائمة بنفسه؛ على الموبايل تبدأ مطوية
  function wide() { return window.innerWidth >= 1024; }
  function pref() { try { return localStorage.getItem("ga-nav-open"); } catch (e) { return null; } }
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
    if (next !== drawer) { setOpen(next === tabs && wide() && pref() !== "0"); drawer = next; }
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
    // سجل المتصفح والرابط يتولاهما app.js (navPush)
  });
  legacy.addEventListener("click", function (event) {
    var button = event.target.closest("[data-legacy-tab]");
    if (!button) return;
    if ($(button.dataset.legacyTab).hidden) $(button.dataset.legacyTab === "app" ? "msBack" : "myStatsBtn").click();
  });
  trigger.addEventListener("click", function () {
    if (!drawer) return;
    var open = !document.body.classList.contains("nav-open");
    setOpen(open);
    try { localStorage.setItem("ga-nav-open", open ? "1" : "0"); } catch (e) {}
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
    // الكتابة لا تغادر الصفحة (القائمة تحت الخانة تعرض النتائج)، والانتقال للأرشيف بالإدخال أو من القائمة
    if (immediate && search.value.trim().length >= 2 && !archive.classList.contains("on")) {
      archive.click();
      search.focus();
    }
    if (!immediate && !archive.classList.contains("on")) return;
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
