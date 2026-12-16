/* بوابة المعلمين — غراس الأدب */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  // المكتبات الثقيلة (الصور والـ ZIP والـ QR) لا تُحمَّل عند فتح البوابة، بل أول مرة يلزم فيها أحدها
  var GA_LIBS = { html2canvas: "/vendor/html2canvas.min.js", qrcode: "/vendor/qrcode.min.js", jszip: "/vendor/jszip.min.js", filesaver: "/vendor/FileSaver.min.js" };
  var GA_LIB_P = {};
  // تذكّر آخر صفحة: عند العودة للتطبيق بعد أن يغلقه الهاتف يفتح على التبويب والقسم والملف الذي كنت فيه (12 ساعة)
  var NAVK = "ga-nav", NAV = (function () { try { var o = JSON.parse(localStorage.getItem(NAVK) || "null"); if (o && Date.now() - o.at < 43200000) return o; } catch (e) {} return {}; })();
  var NAV_DONE = false, NAV_SUBS = {}, NAV_APPLY = false, NAV_DEMO = false;
  try { NAV_DEMO = !!window.PORTAL_DEMO || new URLSearchParams(location.search).has("demo"); } catch (e) {}
  function navSave(p) {
    if (NAV_DEMO) return;
    for (var k in p) NAV[k] = p[k];
    NAV.at = Date.now();
    try { localStorage.setItem(NAVK, JSON.stringify(NAV)); } catch (e) {}
  }
  // ===== سجل المتصفح: كل انتقال (تبويب، قسم، ملف طالب/أسرة/معلم، صفحة المعلم) يُسجَّل في السجل،
  // فيعمل زرا الرجوع والتقدّم (وأزرار الكيبورد)، ويرجع التحديث (F5) إلى المكان نفسه من الرابط.
  // الرابط: #tab/s~root~k/t~tv/p~kind~id  (تبويب/قسم فرعي/صفحة معلم/ملف)
  function navTabName(id) { var R = window.GA_ROUTES || {}; for (var k in R) if (R[k] === id) return k; return id; }
  function navTabId(n) { var R = window.GA_ROUTES || {}; return R[n] || n; }
  function navState() {
    var on = document.querySelector("[data-atab].on"), st = { tab: "", sub: null, tv: "", pf: null };
    if (on && !$("adminView").hidden) {
      st.tab = on.getAttribute("data-atab");
      var ss = NAV.subs && NAV.subs[st.tab]; if (ss && NAV_SUBS[ss.root]) st.sub = ss;
    }
    var tn = document.querySelector("#tNav:not([hidden]) .on[data-tv]"); if (tn && tn.getAttribute("data-tv") !== "app") st.tv = tn.getAttribute("data-tv");
    var top = PF_STACK[PF_STACK.length - 1]; if (top) st.pf = [top[0], top[1]];
    return st;
  }
  function navHash(st) {
    var p = [];
    if (st.tab) p.push(navTabName(st.tab));
    if (st.sub) p.push("s~" + st.sub.root + "~" + st.sub.k);
    if (st.tv) p.push("t~" + st.tv);
    if (st.pf) p.push("p~" + st.pf[0] + "~" + encodeURIComponent(st.pf[1]));
    return p.length ? "#" + p.join("/") : "";
  }
  function navParse(h) {
    var st = { tab: "", sub: null, tv: "", pf: null }, parts = String(h || "").replace(/^#/, "").split("/");
    parts.forEach(function (x, i) {
      var q = x.split("~");
      if (q[0] === "s" && q.length === 3) st.sub = { root: q[1], k: q[2] };
      else if (q[0] === "t" && q.length === 2) st.tv = q[1];
      else if (q[0] === "p" && q.length === 3) { try { st.pf = [q[1], decodeURIComponent(q[2])]; } catch (e) {} }
      else if (i === 0 && x) st.tab = navTabId(x);
    });
    return st;
  }
  function navPush() {
    if (!NAV_DONE || NAV_APPLY) return;
    var st = navState(), h = navHash(st);
    if (h === location.hash || (!h && !location.hash)) return;
    try { history.pushState(st, "", location.pathname + location.search + h); } catch (e) {}
  }
  // صفحة الطالب/الأسرة/المعلم تُفتح بجانب القائمة الجانبية لا فوقها، فتبقى القائمة ظاهرة وقابلة للضغط
  function pfLayout() {
    var w = $("pfWrap"); if (!w) return;
    var rail = [].filter.call(document.querySelectorAll(".portal-drawer"), function (r) { return r.offsetParent !== null; })[0];
    var hd = document.querySelector(".top");
    w.style.top = (hd ? Math.ceil(hd.getBoundingClientRect().bottom) : 0) + "px";
    if (rail) { var r = rail.getBoundingClientRect(); w.style.right = Math.max(0, Math.ceil(document.documentElement.clientWidth - r.left + 8)) + "px"; }
    else w.style.right = "0";
    if (rail && window.ResizeObserver && !w.__ro) { w.__ro = new ResizeObserver(pfLayout); w.__ro.observe(rail); }
  }
  window.addEventListener("resize", pfLayout);
  document.addEventListener("click", function (e) {
    if ($("pfWrap") && e.target.closest && e.target.closest(".portal-drawer [data-tv], .portal-drawer [data-legacy-tab]")) pfCloseAll();
  }, true);
  function pfCloseAll() {
    if (PF_STU_PANEL) pfStuRestore();
    if (PF_Z_PANEL) pfZRestore();
    ++PF_SEQ; PF_STACK.length = 0;
    var w = $("pfWrap"); if (w) w.remove();
    document.body.style.overflow = "";
    navSave({ pf: null });
  }
  function navApply(st) {
    NAV_APPLY = true;
    try {
      var top = PF_STACK[PF_STACK.length - 1];
      if (!st.pf && $("pfWrap")) pfCloseAll();
      if (st.tab) {
        var b = document.querySelector('[data-atab="' + st.tab + '"]');
        if (b && !b.hidden && !b.classList.contains("on")) b.click();
      }
      if (st.sub && NAV_SUBS[st.sub.root]) { NAV_SUBS[st.sub.root].show(st.sub.k); var ss = NAV.subs || {}; ss[st.tab] = st.sub; NAV.subs = ss; }
      var tn = document.querySelector("#tNav:not([hidden]) .on[data-tv]"), cur = tn ? tn.getAttribute("data-tv") : "app";
      if (!st.tab && $("tNav") && !$("tNav").hidden && (st.tv || "app") !== cur) tShow(st.tv || "app");
      if (st.pf) {
        top = PF_STACK[PF_STACK.length - 1];
        if (!($("pfWrap") && top && top[0] === st.pf[0] && top[1] === st.pf[1])) { PF_STACK.length = 0; pfOpen(st.pf[0], st.pf[1]); }
      }
    } catch (e) { warnQuiet("applyNav", e); }
    NAV_APPLY = false;
  }
  window.addEventListener("popstate", function (e) {
    if (!NAV_DONE) return;
    navApply(e.state && typeof e.state.tab === "string" ? e.state : navParse(location.hash));
  });
  function navRestore(admin) {
    if (NAV_DONE) return; NAV_DONE = true;
    // الرابط أولًا (التحديث F5 أو رابط مفتوح)، وإلا آخر مكان محفوظ على الجهاز (فتح التطبيق من الأيقونة)
    var st = location.hash.length > 1 ? navParse(location.hash) : { tab: NAV.tab || "", sub: (NAV.subs && NAV.subs[NAV.tab]) || null, tv: "", pf: NAV.pf && NAV.pf.length === 2 ? NAV.pf : null };
    if (!admin) st.tab = "";
    navApply(st);
    try { history.replaceState(navState(), "", location.pathname + location.search + navHash(navState())); } catch (e) {}
  }
  function gaLib() {
    return Promise.all(Array.prototype.map.call(arguments, function (name) {
      if (!GA_LIB_P[name]) {
        GA_LIB_P[name] = new Promise(function (res, rej) {
          var sc = document.createElement("script");
          sc.src = GA_LIBS[name]; sc.async = true;
          sc.onload = function () { res(); };
          sc.onerror = function () { delete GA_LIB_P[name]; sc.remove(); rej(new Error("تعذّر تحميل مكتبة (" + name + "). تأكد من الاتصال وأعد المحاولة.")); };
          document.head.appendChild(sc);
        });
      }
      return GA_LIB_P[name];
    }));
  }
  // البورتال الجديد (/next/): الدخول بالحساب وتقرير المجلس الإلزامي. البوابة القديمة (الجذر) تبقى كما كانت حتى التعميم.
  var NX = !!window.PORTAL_LOGIN;
  if (NX) document.documentElement.classList.add("nx");
  document.head.insertAdjacentHTML("beforeend", `<style>
    :is(button:not(:disabled), a[href], summary, select:not(:disabled), [role="button"]:not([aria-disabled="true"]),
        input:is([type="checkbox"], [type="radio"]):not(:disabled),
        label:has(input:is([type="checkbox"], [type="radio"]):not(:disabled))) { cursor: pointer; }
    :is(summary, a[href], .link-btn, .pf-link, .pf-edit, .pf-back, .tname-link, .ev-report-name) {
      color: var(--green);
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    :is(summary, .link-btn, .pf-link, .pf-edit, .tname-link, .ev-report-name) { cursor: pointer; }
    summary { width: fit-content; }
    :is(summary, a[href], .link-btn, .pf-link, .pf-edit):hover { text-decoration-thickness: 2px; }
    .ghost:not(:disabled) { color: var(--green); background: var(--mint); border-color: var(--green); }
    :is(.chip, .tab, .st-btn, .seg button):not(.on):not(:disabled) { color: var(--green); }
    .inv-family-row:is([data-pf], [data-cf], [data-sf], [data-sc], [data-lc], [data-zc], [data-zf], [data-wf]) {
      cursor: pointer;
      border-inline-start: 3px solid var(--green);
    }
    .inv-family-row:is([data-pf], [data-cf], [data-sf], [data-sc], [data-lc], [data-zc], [data-zf], [data-wf]):hover { background: var(--mint); }
    :is(button, a[href], summary, select, input, [role="button"]):focus-visible {
      outline: 2px solid var(--green);
      outline-offset: 3px;
    }
    .link-btn.light { color: #fff; }
    .msg.ok, .op-success, .student-active {
      color: #16432d; background: #e4f5ea; border: 1px solid #438562;
      font-weight: 800;
    }
    .ga-dark :is(.msg.ok, .op-success, .student-active) {
      color: #dcffe8; background: #143a28; border-color: #79b494;
    }
    .op-success { padding: 10px 14px; border-radius: 10px; white-space: pre-line; }
    .student-active, .student-stopped {
      display: inline-block; font-size: .8rem; font-weight: 800; padding: .25em .65em;
      border-radius: 8px; vertical-align: middle;
    }
    .student-stopped { color: #752721; background: #fce9e7; border: 1px solid #a8423c; }
    .ga-dark .student-stopped { color: #ffe1dd; background: #492321; border-color: #d78980; }
    #asBar { background: #ee9652; color: #241508; }
    #asBar .link-btn {
      color: #241508; display: inline-flex; align-items: center; justify-content: center; min-height: 36px; margin-block: 0;
      padding: 4px 16px; border: 1.5px solid #241508; border-radius: 999px; background: rgba(255,255,255,.5);
      font-size: 13.5px; font-weight: 800; text-decoration: none; white-space: nowrap;
    }
    #asBar .link-btn:hover { background: rgba(255,255,255,.85); }
    #asBar #asPreview { background: #241508; color: #fff; }
    #asBar #asPreview:hover { background: #3d2511; }
    #asBar #asPreviewNote { background: rgba(36,21,8,.14); border-radius: 999px; padding: 7px 14px; font-weight: 800; font-size: 13.5px; }
    #asBar :is(.link-btn, select):focus-visible { outline-color: #241508; }
    button:disabled, [role="button"][aria-disabled="true"] { cursor: default; }
    /* أزرار الإجراءات: إطار يميّز كل زر، ومسافة بين الأزرار المتجاورة. روابط الأسماء (.pf-link واسم الطالب في التقييمات) تبقى روابط نصية. */
    .link-btn:not(.pf-link):not([data-evb-registration]):not(.light) {
      display: inline-flex; align-items: center; justify-content: center; gap: 4px;
      min-height: 32px; box-sizing: border-box; max-width: 100%;
      padding: 4px 12px; margin-block: 3px;
      border: 1.5px solid currentColor; border-radius: 10px;
      background: var(--card); background: color-mix(in srgb, currentColor 7%, var(--card));
      text-decoration: none; line-height: 1.35; white-space: normal; text-align: center;
      vertical-align: middle;
    }
    summary.link-btn:not(.pf-link) { display: list-item; list-style-position: inside; }
    .link-btn:not(.pf-link):not([data-evb-registration]):not(.light):hover { background: var(--mint); background: color-mix(in srgb, currentColor 15%, var(--card)); }
    #asBar .link-btn:not(.pf-link) { background: rgba(255,255,255,.35); }
    .ghost.small, .primary.small { margin-block: 3px; }
    /* ثانوي موحّد: .ghost.small بنفس شكل .link-btn (إطار أخضر بخلفية خفيفة وزوايا 10px) */
    .ghost.small { border-radius: 10px; min-height: 32px; box-sizing: border-box; background: var(--card); background: color-mix(in srgb, currentColor 7%, var(--card)); }
    .ghost.small:hover { background: color-mix(in srgb, currentColor 15%, var(--card)); }
    /* خطر: إطار ونص أحمر لأزرار الحذف والإيقاف والإلغاء المؤثر */
    .btn-danger, .btn-danger.ghost, .btn-danger.link-btn:not(.pf-link) { color: var(--danger, #b3261e) !important; border-color: var(--danger, #b3261e) !important; }
    :is(.link-btn:not(.pf-link):not([data-evb-registration]):not(.light), .ghost.small, .primary.small) + :is(.link-btn:not(.pf-link):not([data-evb-registration]):not(.light), .ghost.small, .primary.small) {
      margin-inline-start: 8px;
    }
    #aZ.pf-z #zToTeacher { display: none !important; }
    .ev-acts { gap: 8px !important; flex-wrap: wrap; }
    .cal-ev .calink-box { margin-top: 8px; display: grid; gap: 8px; } .cal-ev .calink-box[hidden] { display: none; } .calink-box select, .calink-box .field { width: 100%; min-width: 0; max-width: 100%; box-sizing: border-box; } .calink-box .actions { justify-content: flex-start; gap: 8px; }
    .ev-acts > :is(.link-btn, .ghost, .primary) { margin-inline-start: 0 !important; }
  </style>`);
  var TOKEN_KEY = "ga-portal-token";
  var D = null;            // بيانات الشهر من الخادم
  var dateKey = "";        // اليوم المختار
  var unit = null;         // المجلس المختار
  var status = "";         // حالة المجلس المختارة
  var saving = false, armed = false, lastSaved = null, pendingOverwrite = false;
  var AD = null, OV = null, asTeacher = "", SAL = null, EXP = null;   // وضع المدير؛ SAL: صرف الرواتب، EXP: مصروفات الشهر المعروض

  /* ---------------- الاتصال بالخادم ---------------- */
  // الطلبات تمر في طابور: ثلاثة معًا على الأكثر، فلا تتزاحم عند فتح الصفحة الرئيسية.
  // وطلبات القراءة تُعاد مرة تلقائيًا إن تأخر الرد أو انقطع الاتصال.
  var API_MAX = 3, apiBusy = 0, apiWait = [], apiWaitFg = [];
  var API_READ = /^(myCalendar|teacherAvailability|evBookingForm|ping|ridCheck|init|overview|search|history|stats|evals|evBooked|evMine|evgMine|evgList|mrMine|mrAdmin|mrAdminLoad|mrGet|reqList|reqMine|repGet|payInit|payDue|payStatus|invoiceData|invoiceList|expList|accList|wlInit|crsList|salList|readyList|logList|holidayList|pkgGet|permGet|me|stuData|stuReports|stuLeaveInfo|stuTeacherInfo|evalSetup|evalTeacherInfo|evalPreview|famFin|pfTeacher|pfTeacherStats|pfImmediateStopPreview|pfLessonChangePreview|tcList)$/;
  var API_LONG = /^(evalRegister|paySave|pfFamilyPay|pfFamilySave|pfFamilyRegister|pfStudentLesson|pfPackageSave|pfLessonSave|stuRegister|stuAdd|stuMove|stuLeave|stuCheck|stCall|pfStopStudent|pfStopFamily|pfTransferGroup|pfLessonChangeSave|pfLessonChangeAsk|pfLessonSchedule)$/;
  // القياس أظهر أن بعض الطلبات تضيع في الطريق ولا يصلها رد (وتنجح إعادتها في نحو 3 ث)، وأن الطلبات المنطلقة في اللحظة نفسها تضيع معًا غالبًا.
  // فنفصل بين بدايات الطلبات 250 م، ونعطي أول محاولة لطلب القراءة الخفيف 12 ث فقط ثم نعيدها فورًا (والثانية 45 ث).
  // القراءات الثقيلة والحفظ والعمليات الطويلة على مهلتها القديمة.
  var API_GAP = 250, API_FIRST = 12000, apiNextAt = 0;
  // القراءات الثقيلة فقط على مهلة 45 ث من أول محاولة؛ قياس الدفعات والفواتير أظهر أنها تعود في 4-5 ث حين تسلم، فتأخذ المهلة القصيرة.
  var API_HEAVY = /^(search|history|invoiceData|stuReports)$/;
  // معاينتا الأثر المالي (إيقاف الدرس وتغييره): قراءة فقط تحسب من الشيت، فمهلة أول محاولة 20 ث ثم إعادة واحدة بدل الانتظار 45 ث بلا إعادة.
  var API_MID = /^(pfImmediateStopPreview|pfLessonChangePreview)$/;
  // الطلب الذي لم يرد خلال 6 ث لا يظل يحجز خانة من الخانات الثلاث، فلا تقف بقية الطلبات خلفه (بحد أقصى 6 طلبات جارية فعلًا).
  var API_LEASE = 6000, API_ABS = 6, apiLive = 0;
  // طلب بدأه المستخدم بنقرة (فتح تبويب مثلًا) يتقدّم على طلبات الخلفية المنتظرة، وله خانة رابعة محجوزة.
  // وطلبات القراءة الخفيفة: محاولتان بمهلة 12 ث ثم ثالثة بمهلة 45 ث (فالضياع المتكرر لا يكلّف 57 ث).
  var API_FG_MS = 1200, apiFgUntil = 0;
  document.addEventListener("click", function () { apiFgUntil = Date.now() + API_FG_MS; }, true);
  var previewTeacher = "";
  var PREVIEW_READ = /^(init|stats|history|myCalendar|me|stuReports|evMine|reqMine|evgMine|mrMine|mrFamily|msgMine)$/;
  function api(action, payload) {
    payload = payload || {};
    if (previewTeacher) {
      if (!PREVIEW_READ.test(action)) return Promise.reject(new Error("وضع المعاينة للقراءة فقط."));
      payload = Object.assign({}, payload, { as: previewTeacher, viewAction: action });
      action = "teacherPreview";
    }
    payload.action = action;
    payload.token = getToken();
    if (asTeacher && !payload.as && !/^(?:pfTeacher(?:Stats|Save)?|teacherAvailability)$/.test(action)) payload.as = asTeacher;
    if (window.PORTAL_DEMO) return window.PORTAL_DEMO(payload);
    if (PERF.on) payload.perf = 1;   // يطلب من الخادم أزمنته (وضع القياس فقط)
    var fg = Date.now() < apiFgUntil;
    var meta = { t0: Date.now(), q: 0, at: 0, id: ++PERF.seq, fg: fg };
    var pend = PERF.on ? (PERF.pend[meta.id] = { a: action, t: meta.t0, s: "q", fg: fg ? 1 : 0 }) : null;   // الطلبات الجارية الآن (للوحة القياس)
    var clean = function () { delete PERF.pend[meta.id]; };
    var out;
    if (API_LONG.test(action)) { if (pend) pend.s = "run"; out = apiFetch(action, payload, meta); }   // العمليات الطويلة لا تنتظر في الطابور ولا تحجزه
    else out = new Promise(function (res, rej) {
      (fg ? apiWaitFg : apiWait).push(function () {
        meta.q = Date.now() - meta.t0; if (pend) { pend.s = "run"; pend.t2 = Date.now(); }
        apiOnce(action, payload, !API_READ.test(action) ? 0 : API_HEAVY.test(action) || API_MID.test(action) ? 1 : 2, meta).then(res, rej);
      });
      apiNext();
    });
    if (PERF.on && action !== "ridCheck") {
      var fin = function (o) { PERF.call({ a: action, fin: o, at: meta.at, tot: Date.now() - meta.t0, q: meta.q, fg: fg ? 1 : 0, rid: meta.rid }); };
      out.then(function () { fin("ok"); }, function (e) { fin(e && e.name === "AbortError" ? "to" : /مهلة|لم يصل رد/.test(String(e && e.message)) ? "to" : /تعذّر الاتصال/.test(String(e && e.message)) ? "net" : "err"); });
    }
    if (pend) out.then(clean, clean);
    return out;
  }
  function apiNext() {
    while (apiLive < API_ABS) {
      var useFg = apiWaitFg.length && apiBusy < API_MAX + 1, useBg = !useFg && apiWait.length && apiBusy < API_MAX;
      if (!useFg && !useBg) break;
      apiBusy++;
      var job = useFg ? apiWaitFg.shift() : apiWait.shift(), now = Date.now(), at = Math.max(now, apiNextAt);
      apiNextAt = at + API_GAP;
      if (at > now) setTimeout(job, at - now); else Promise.resolve().then(job);
    }
  }
  function apiDone() { apiBusy--; apiNext(); }
  function apiOnce(action, payload, retries, meta) {
    var rel = false;
    apiLive++;
    var lease = setTimeout(function () { if (!rel) { rel = true; apiDone(); } }, API_LEASE);
    var done = function () { clearTimeout(lease); apiLive--; if (!rel) { rel = true; apiDone(); } else apiNext(); };
    var attempt = function () {
      return apiFetch(action, payload, meta).then(null, function (e) {
        if (retries-- > 0 && e && e.retry) return attempt();
        throw e;
      });
    };
    return attempt().then(function (r) { done(); return r; }, function (e) { done(); throw e; });
  }
  // وضع القياس: يُفعَّل بفتح الرابط ?perf=1 ويُوقَف بـ ?perf=0. لا يعمل ولا يكلّف شيئًا ما دام متوقفًا.
  // يسجّل لكل طلب: انتظار الطابور، وزمن المتصفح، وزمن التنفيذ في الخادم (doPost)، وحالة كاش المصادقة وكاش الفتح.
  var PERF = (function () {
    var P = { cv: "2026-11-30-c2", calls: [], on: false, api: "", seq: 0, pend: {}, recs: [], cnt: { n: 0, to: 0, err: 0, net: 0, since: "" } };
    var RK = "ga-perf", CK = "ga-perf-cnt", AK = "ga-perf-api", NK = "ga-perf-calls", OK = "ga-perf-open", WK = "ga-perf-nw", XK = "ga-perf-px";
    function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
    var m = location.search.match(/[?&]perf=(\d)/), ma = location.search.match(/[?&]perfapi=([^&]+)/);
    if (m) { if (m[1] === "1") ls("ga-perf-on", "1"); else { ls("ga-perf-on", null); ls(RK, null); ls(CK, null); ls(AK, null); } }
    if (ma) { var u = decodeURIComponent(ma[1]); if (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)) ls(AK, u); }
    var mx = location.search.match(/[?&]proxy=(\d)/);
    if (mx) ls(XK, mx[1] === "1" ? "1" : null);
    if (m || ma || mx) { try { history.replaceState(null, "", location.pathname + location.search.replace(/([?&])(perf|perfapi|proxy)=[^&]*&?/g, "$1").replace(/[?&]$/, "") + location.hash); } catch (e) {} }
    P.on = ls("ga-perf-on") === "1";
    P.px = P.on && ls(XK) === "1" && /^https?:/.test(location.protocol);   // وسيط Cloudflare التجريبي (functions/gas.js)
    if (P.on) {
      P.api = ls(AK) || "";
      try { P.recs = JSON.parse(ls(RK) || "[]"); } catch (e) { P.recs = []; }
      try { P.cnt = JSON.parse(ls(CK) || "") || P.cnt; } catch (e) {}
      try { P.calls = JSON.parse(ls(NK) || "[]"); } catch (e) { P.calls = []; }
      P.nw = ls(WK) || "";
      // محاولات سُجّلت قبل fetch ولم تنتهِ لأن الصفحة أُغلقت أو أُعيد تحميلها: تُحفظ بحالة «left» ولا تُعدّ مهلة
      try { var lo = JSON.parse(ls(OK) || "{}"); Object.keys(lo).forEach(function (k) { var x = lo[k]; P.recs.push({ a: x.a, at: x.at, rid: k, cv: x.cv, u: x.u, o: "left", b: null, t: x.t, nw: x.nw }); }); ls(OK, null); } catch (e) {}
      if (!P.cnt.since) P.cnt.since = new Date().toISOString();
    }
    P.url = function () {
      var t = P.on && P.api ? P.api : window.PORTAL_API;
      return P.px ? "/gas?u=" + encodeURIComponent(t) : t;
    };
    P.tag = function () { return (P.nw || "") + (P.px ? " [وسيط]" : ""); };
    P.setPx = function (on) { ls(XK, on ? "1" : null); };
    // r: سجل طلب واحد (محاولة واحدة). o = ok | err | to | net
    P.rec = function (r) {
      if (!P.on) return;
      var c = P.cnt; c.n++; if (r.o === "to") c.to++; else if (r.o === "net") c.net++; else if (r.o === "err") c.err++;
      r.t = new Date().toISOString(); r.nw = P.tag(); r.u = P.api ? P.api.slice(-14) : "main";
      r.on = navigator.onLine !== false ? 1 : 0;
      try { var cn = navigator.connection; if (cn) { r.net = cn.effectiveType || ""; r.rtt = cn.rtt; } } catch (e) {}
      P.recs.push(r); if (P.recs.length > 300) P.recs = P.recs.slice(-300);
      ls(RK, JSON.stringify(P.recs)); ls(CK, JSON.stringify(c));
    };
    // نتيجة الاستدعاء كله (بعد كل المحاولات): النهاية والزمن من دخول الطابور إلى النهاية، ولا تدخل في عدّ المحاولات
    P.call = function (r) {
      if (!P.on) return;
      r.t = new Date().toISOString(); r.cv = P.cv; r.nw = P.tag();
      P.calls.push(r); if (P.calls.length > 150) P.calls = P.calls.slice(-150);
      ls(NK, JSON.stringify(P.calls));
    };
    P.open = {};
    P.openSet = function (rid, o) { if (!P.on) return; P.open[rid] = o; ls(OK, JSON.stringify(P.open)); };
    P.openDel = function (rid) { if (!P.on || !rid || !P.open[rid]) return; delete P.open[rid]; ls(OK, Object.keys(P.open).length ? JSON.stringify(P.open) : null); };
    P.setNw = function (n) { P.nw = n || ""; ls(WK, n || null); };
    P.reset = function () { P.open = {}; P.marks = []; ls("ga-perf-marks", null); ls(OK, null); P.calls = []; ls(NK, null); P.recs = []; P.cnt = { n: 0, to: 0, err: 0, net: 0, since: new Date().toISOString() }; ls(RK, null); ls(CK, JSON.stringify(P.cnt)); };
    P.setApi = function (u) { P.api = u || ""; ls(AK, u || null); };
    // علامات واجهة: ظهور الجدول (كاش أو خادم) وظهور البطاقات وزمن الحفظ. ms = من بدء تحميل الصفحة
    P.marks = [];
    if (P.on) { try { P.marks = JSON.parse(ls("ga-perf-marks") || "[]"); } catch (e) { P.marks = []; } }
    P.mark = function (k, extra) {
      if (!P.on) return;
      var m = { k: k, ms: Math.round(window.performance && performance.now ? performance.now() : 0), t: new Date().toISOString(), nw: P.tag() };
      if (extra) Object.keys(extra).forEach(function (x) { m[x] = extra[x]; });
      P.marks.push(m); if (P.marks.length > 80) P.marks = P.marks.slice(-80);
      ls("ga-perf-marks", JSON.stringify(P.marks));
    };
    return P;
  })();
  window.gaPerf = PERF;
  // سجل الأخطاء والبطء: آخر 20 حدثًا على الجهاز، يُفتح بالنقر ثلاث مرات على الشعار أو Ctrl+Alt+L
  // تسجيل صامت في الكونسول للأخطاء التي نتجاوزها عمدًا، حتى لا تضيع أسبابها عند التتبّع
  function warnQuiet(where, e) { try { console.warn("[portal] " + where, e); } catch (x) {} }
  var LOG_KEY = "ga-errlog";
  function logRead() { try { return JSON.parse(localStorage.getItem(LOG_KEY) || "[]"); } catch (e) { return []; } }
  function logAdd(kind, action, secs, note) {
    var a = logRead();
    a.push({ t: new Date().toISOString(), k: kind, a: action, s: secs, on: navigator.onLine !== false, n: note || "" });
    try { localStorage.setItem(LOG_KEY, JSON.stringify(a.slice(-20))); } catch (e) {}
  }
  function logPanel() {
    var old = document.getElementById("gaLog"); if (old) { old.remove(); return; }
    var a = logRead().reverse(), d = document.createElement("div");
    d.id = "gaLog"; d.dir = "rtl";
    d.style.cssText = "position:fixed;inset:auto 12px 12px 12px;max-height:60vh;overflow:auto;z-index:99999;background:#fff;color:#222;border:1px solid #999;border-radius:10px;padding:12px;font:13px/1.7 sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.3)";
    d.innerHTML = "<b>سجل الاتصال (آخر 20)</b> <button id='gaLogX' style='float:left'>إغلاق</button><hr>" +
      (a.length ? a.map(function (x) { return esc(new Date(x.t).toLocaleTimeString("ar-EG")) + " · " + esc(x.k) + " · " + esc(x.a) + " · " + x.s + " ث · " + (x.on ? "متصل" : "غير متصل") + (x.n ? " · " + esc(x.n) : ""); }).join("<br>") : "لا أحداث مسجلة.");
    document.body.appendChild(d);
    document.getElementById("gaLogX").onclick = function () { d.remove(); };
  }
  document.addEventListener("keydown", function (e) { if (e.ctrlKey && e.altKey && (e.key === "l" || e.key === "L")) logPanel(); });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#brandHome, .brand");
    if (b && e.detail === 3) logPanel();
  });
  function apiFetch(action, payload, meta) {
    meta = meta || { t0: Date.now(), q: 0, at: 0 };
    meta.at++;
    var t0 = Date.now(), secs = function () { return Math.round((Date.now() - t0) / 100) / 10; };
    var tH = 0, tJ = 0, srv = null, pxh = null, pxFail = false;
    var perfRec = function (o, err) {
      if (!PERF.on) return;
      PERF.openDel(meta.rid);
      var b = Date.now() - t0, r = { a: action, at: meta.at, tmo: tmo, st: t0 - meta.t0, cv: PERF.cv, rid: meta.rid, fg: meta.fg ? 1 : 0, q: meta.q, b: b, h: tH ? tH - t0 : null, j: tH && tJ ? tJ - tH : null, o: o };
      if (srv) { r.s = srv.ms; r.sa = srv.authMs; r.ap = srv.auth; r.ac = srv.acc; r.tr = srv.tr; r.ic = srv.ic; r.icm = srv.icMs; r.v = srv.build; if (srv.ms != null) r.gap = b - srv.ms; }
      if (pxh) { r.pp = pxh.pp; r.pe = pxh.pe; r.pa = pxh.pa; }
      if (err) r.n = String(err).slice(0, 80);
      PERF.rec(r);
    };
    var ctrl = window.AbortController ? new AbortController() : null;
    var isLong = API_LONG.test(action);   // التسجيل والإضافة إلى جداول المعلمين قد تستغرق دقيقة
    var short = !isLong && meta.at <= 2 && API_READ.test(action) && !API_HEAVY.test(action) && !API_MID.test(action);
    var tmo = isLong ? 150000 : short ? API_FIRST : API_MID.test(action) && meta.at <= 1 ? 20000 : 45000;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, tmo);
    if (PERF.on) {   // معرّف لكل محاولة يصل إلى الخادم، فيُطابَق مع تنفيذاته (ridCheck في لوحة القياس)
      meta.rid = meta.rid ? meta.rid.replace(/\.\d+$/, "." + meta.at) : (Date.now().toString(36) + "-" + meta.id + "." + meta.at);
      payload.rid = meta.rid;
      var pe = PERF.pend[meta.id]; if (pe) { pe.at = meta.at; pe.ta = Date.now(); pe.rid = meta.rid; }
      PERF.openSet(meta.rid, { a: action, at: meta.at, cv: PERF.cv, u: PERF.api ? PERF.api.slice(-14) : "main", t: new Date().toISOString(), nw: PERF.tag() });   // قبل fetch: يبقى أثر المحاولة ولو لم يصل رد
    }
    return fetch(PERF.url(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      tH = Date.now();
      if (PERF.px) { pxh = { pp: r.headers.get("x-gas-post"), pe: r.headers.get("x-gas-echo"), pa: r.headers.get("x-gas-ea") }; if (r.status === 504) pxFail = true; }
      return r.json();
    })
      .then(function (res) {
        clearTimeout(timer);
        tJ = Date.now();
        if (res && res._m) srv = res._m;
        if (secs() >= 10) logAdd("بطيء", action, secs(), "");
        if (pxFail) { perfRec("net", "وسيط: " + res.error); var pe2 = new Error("تعذّر الاتصال بالخادم. تحقق من الإنترنت وأعد المحاولة."); pe2.retry = true; throw pe2; }
        if (!res.ok) { perfRec("err", res.error); throw new Error(res.error || "حدث خطأ غير متوقع"); }
        perfRec("ok");
        return res;
      }, function (e) {
        clearTimeout(timer);
        var det = " (الطلب: " + action + "، " + secs() + " ث، " + (navigator.onLine === false ? "الجهاز غير متصل" : "الجهاز متصل") + ")";
        if (e && e.name === "AbortError") { logAdd("مهلة", action, secs(), ""); perfRec("to"); var ab = new Error((isLong ? "لم يصل الرد بعد. قد تكون العملية قد تمّت، فتحقق (من قائمة التقييمات أو جدول المعلم) قبل إعادة المحاولة." : "لم يصل رد من الخادم. تحقق من الاتصال وأعد المحاولة.") + det); ab.retry = !isLong; throw ab; }
        if (e && /fetch|network|json/i.test(String(e.message || e))) { logAdd("انقطاع", action, secs(), String(e.message || e).slice(0, 60)); perfRec("net", e.message); var ne = new Error("تعذّر الاتصال بالخادم. تحقق من الإنترنت وأعد المحاولة." + det); ne.retry = true; throw ne; }
        throw e;
      });
  }

  // شارة وضع القياس + تحميل اللوحة عند الطلب
  function perfBadge() {
    if (!PERF.on || document.getElementById("gaPerfB")) return;
    var b = document.createElement("button"); b.id = "gaPerfB"; b.type = "button";
    b.textContent = PERF.api ? "قياس · خادم اختبار" : "قياس";
    b.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:99998;background:#b3261e;color:#fff;border:0;border-radius:999px;padding:6px 14px;font:12px sans-serif;opacity:.92";
    b.onclick = perfOpen;
    document.body.appendChild(b);
  }
  function perfOpen() {
    window.gaApi = api;
    if (window.gaPerfPanel) return window.gaPerfPanel();
    var s = document.createElement("script"); var me = document.querySelector('script[src*="app.js"]'); var mv = me ? (me.src.match(/\?.*$/) || [""])[0] : ""; s.src = (me ? me.src.replace(/app\.js.*$/, "") : "/") + "perf.js" + (mv || "?v=9"); s.onload = function () { window.gaPerfPanel(); }; document.head.appendChild(s);
  }
  document.addEventListener("keydown", function (e) { if (PERF.on && e.ctrlKey && e.altKey && (e.key === "p" || e.key === "P") && !window.gaPerfPanel) perfOpen(); });
  if (PERF.on) { window.gaApi = api; if (document.body) perfBadge(); else document.addEventListener("DOMContentLoaded", perfBadge); }

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return window.__tok || ""; }
  }
  function takeTokenFromUrl() {
    var m = location.search.match(/[?&]t=([A-Za-z0-9_-]+)/);
    if (!m) return;
    try { localStorage.setItem(TOKEN_KEY, m[1]); } catch (e) { window.__tok = m[1]; }
    // إخفاء الرمز من شريط العنوان
    try { history.replaceState(null, "", location.pathname + location.search.replace(/([?&])t=[^&]*&?/, "$1").replace(/[?&]$/, "") + location.hash); } catch (e) {}
  }

  /* ---------------- أدوات ---------------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function norm(s) {
    return String(s || "").replace(/[ً-ْٰ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 0x0660; }).replace(/\s+/g, " ").trim().toLowerCase();
  }
  // رقم واتساب ولي الأمر: أرقام فقط، 00 تُحذف، و01xxxxxxxxx يصير 201xxxxxxxxx
  function waNorm(s) {
    var d = String(s || "").replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 0x0660; }).replace(/\D/g, "").replace(/^00/, "");
    return /^01\d{9}$/.test(d) ? "2" + d : d;
  }
  function waBad(s) { var d = waNorm(s); return !d ? "اكتب رقم واتساب ولي الأمر (بالرمز الدولي، مثل 201012345678)." : (d.length < 10 || d.length > 15 ? "رقم واتساب ولي الأمر غير صحيح، راجعه (بالرمز الدولي، 10 إلى 15 رقمًا)." : ""); }
  function waNote(w) { return !w ? "" : w.error ? "⚠ تعذّر حفظ رقم الواتساب: " + w.error : w.status === "kept" ? "⚠ للأسرة رقم محفوظ (" + w.phone + ") يختلف عمّا كتبته فلم يُغيَّر، عدّله من تبويب «أرقام واتساب الأسر» إن لزم." : "✓ حُفظ رقم الواتساب " + w.phone + " في «أرقام واتساب الأسر»."; }
  /* ======================= نوافذ غراس بدل نوافذ المتصفح (تأكيد، تنبيه، نسخ) ======================= */
  // مضيف النوافذ الطافية: إن كانت لوحة <dialog> مفتوحة بـ showModal فهي في الطبقة العليا ولا يظهر فوقها شيء خارجها، فنضع النافذة داخل أعمق لوحة مفتوحة
  function ovHost() {
    var o = document.querySelectorAll("dialog[open]");
    return o.length ? o[o.length - 1] : document.body;
  }
  var GA_LAST = null, GA_PASS = false, GA_STYLE = false;
  ["click", "change", "submit"].forEach(function (t) {
    document.addEventListener(t, function (e) {
      if (e.target && e.target.closest && e.target.closest("#gaDlg")) return;
      GA_LAST = { type: t, target: e.target };
    }, true);
  });
  // نافذة واحدة: {title, msg, ok, cancel (فارغ = زر واحد), danger, text (نص يُنسخ)}، وتعيد وعدًا بـ true أو false
  function gaDialog(o) {
    return new Promise(function (resolve) {
      if (!GA_STYLE) {
        GA_STYLE = true;
        var st = document.createElement("style");
        st.textContent = "#gaDlg{position:fixed;inset:0;z-index:3000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px}" +
          "#gaDlg .ga-box{background:var(--card,#fff);color:var(--ink,#222);border-radius:16px;max-width:420px;width:100%;padding:18px 18px 14px;box-shadow:0 12px 40px rgba(0,0,0,.3);border:1px solid var(--line,#ddd)}" +
          "#gaDlg h3{margin:0 0 8px;font-size:17px;color:var(--green,#1B5E20)}#gaDlg.danger h3{color:var(--danger,#b3261e)}#gaDlg .ga-msg{white-space:pre-wrap;line-height:1.7;font-size:15px;margin:0 0 14px}" +
          "#gaDlg textarea{width:100%;min-height:90px;margin:0 0 12px;font:inherit;font-size:14px;direction:rtl}#gaDlg .ga-act{display:flex;gap:10px;justify-content:flex-start;flex-wrap:wrap}" +
          "#gaDlg .ga-act button{width:auto;min-width:96px}#gaDlg.danger .primary{background:var(--danger,#b3261e);border-color:var(--danger,#b3261e)}";
        document.head.appendChild(st);
      }
      var prevFocus = document.activeElement;
      var ov = document.createElement("div");
      ov.id = "gaDlg"; if (o.danger) ov.className = "danger";
      ov.setAttribute("role", "alertdialog"); ov.setAttribute("aria-modal", "true");
      ov.innerHTML = '<div class="ga-box"><h3>' + esc(o.title || (o.cancel === "" ? "تنبيه" : "تأكيد")) + '</h3>' +
        (o.msg ? '<p class="ga-msg">' + esc(o.msg) + "</p>" : "") +
        (o.text != null ? '<textarea readonly></textarea>' : "") +
        '<div class="ga-act"><button type="button" class="primary" data-ga="1">' + esc(o.ok || "تأكيد") + "</button>" +
        (o.cancel === "" ? "" : '<button type="button" class="ghost" data-ga="0">' + esc(o.cancel || "إلغاء") + "</button>") + "</div></div>";
      ovHost().appendChild(ov);
      var ta = ov.querySelector("textarea"); if (ta) ta.value = o.text;
      var btns = [].slice.call(ov.querySelectorAll("button"));
      function done(v) {
        document.removeEventListener("keydown", onKey, true); ov.remove();
        try { if (prevFocus && prevFocus.focus) prevFocus.focus(); } catch (e) {}
        resolve(v);
      }
      function onKey(e) {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(false); }
        else if (e.key === "Tab") { e.preventDefault(); var i = btns.indexOf(document.activeElement); btns[(i + (e.shiftKey ? btns.length - 1 : 1)) % btns.length].focus(); }
      }
      document.addEventListener("keydown", onKey, true);
      ov.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("[data-ga]");
        if (b) done(b.getAttribute("data-ga") === "1");
        else if (e.target === ov && o.cancel !== "") done(false);
      });
      var first = o.danger && btns[1] ? btns[1] : btns[0];
      first.focus(); if (ta) { ta.focus(); ta.select(); }
    });
  }
  // بديل gaOk(): يعيد false فورًا ويعرض النافذة، فإن أكّد المستخدم أُعيد الفعل نفسه ومرّ هذا السؤال
  function gaOk(msg, opts) {
    if (GA_PASS) { GA_PASS = false; return true; }
    var last = GA_LAST; opts = opts || {};
    gaDialog({ msg: msg, danger: /حذف|لا يمكن التراجع/.test(msg) }).then(function (yes) {
      if (!yes || !last || !last.target || !document.contains(last.target)) return;
      if (opts.prep) opts.prep();
      GA_PASS = true;
      try {
        if (last.type === "submit") { if (last.target.requestSubmit) last.target.requestSubmit(); else last.target.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); }
        else if (last.type === "change") last.target.dispatchEvent(new Event("change", { bubbles: true }));
        else last.target.click();
      } finally { GA_PASS = false; }
    });
    return false;
  }
  function gaAlert(msg) { return gaDialog({ msg: String(msg), cancel: "", ok: "حسنًا" }); }
  function gaCopyBox(title, text) { return gaDialog({ title: title, text: text, cancel: "", ok: "تم" }); }

  function digits(s) { return String(s || "").replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 0x0660; }).replace(/[٫,]/g, ".").trim(); }
  function showMsg(text, ok) {
    var local = $("pfStuMsg"), m = local || $("msg");
    m.textContent = text; m.className = "msg " + (ok ? "ok" : "err"); m.hidden = false;
    if (local) local.scrollIntoView({ block: "nearest" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function clearMsg() { ($("pfStuMsg") || $("msg")).hidden = true; }
  function stMeta(key) { return D.statuses.filter(function (s) { return s.key === key; })[0]; }
  function dateIdx(key) { for (var i = 0; i < D.dates.length; i++) if (D.dates[i].key === key) return i; return -1; }
  function fmtDate(key) { var p = key.split("-"); return Number(p[2]) + "/" + Number(p[1]) + "/" + p[0]; }
  function weekdayOf(key) { var i = dateIdx(key); return i === -1 ? "" : D.dates[i].weekday; }
  // اسم الشهر السابق من نص مثل «نوفمبر 2026» (وإلا «الشهر السابق»)
  function prevMonthName(label) {
    var i = MONTHS_AR.indexOf(String(label || "").trim().split(/\s+/)[0]);
    return i < 0 ? "الشهر السابق" : MONTHS_AR[(i + 11) % 12];
  }
  function sessionsWord(n) { return n === 1 ? "مجلس واحد" : n === 2 ? "مجلسان" : (n >= 3 && n <= 10 ? n + " مجالس" : n + " مجلسًا"); }
  function variants(day) {
    var v = norm(day);
    return v === "الاثنين" ? ["الاثنين", "الاتنين", "الإثنين"].map(norm) : [v];
  }
  // مواعيد اليوم من الكالندر (إن وُجد للمعلم كالندر)
  function dayEvents(key) {
    if (!D || !D.schedule) return null;
    var base = D.schedule[key] || [], mk = typeof mkOn === "function" ? mkOn(key) : [];
    if (!mk.length) return base;
    // تعويض مجدول من البورتال: يحلّ محل نسخته الآتية من الكالندر
    return base.filter(function (e) { return !(e.kind === "makeup" && mk.some(function (x) { return x.unitKey === e.unitKey; })); })
      .concat(mk.map(function (x) { return { from: x.time, to: mkEnd(x), mins: x.mins, title: "تعويض — " + x.names, kind: "makeup", unitKey: x.unitKey, mk: x.id }; }))
      .sort(function (a, b) { return a.from < b.from ? -1 : 1; });
  }
  function unitTime(u, key) {
    var ev = dayEvents(key);
    if (!ev) { var mx = mkFor(u, key); return mx ? fmtTime(mx.time) + " (تعويض)" : ""; }
    return ev.filter(function (e) { return e.unitKey === u.key; }).map(function (e) { return fmtTime(e.from) + (e.kind === "makeup" ? " (تعويض)" : ""); }).join("، ");
  }
  function fmtTime(t) {
    var p = String(t || "").split(":"), h = +p[0], m = p[1] || "00";
    return (h % 12 || 12) + ":" + m + (h < 12 ? "ص" : "م");
  }
  function isUnitToday(u, key) {
    if (mkFor(u, key)) return true;
    var ev = dayEvents(key);
    if (ev) return ev.some(function (e) { return e.unitKey === u.key; });
    var wd = weekdayOf(key);
    if (!wd || !u.days) return false;
    var days = norm(u.days);
    return variants(wd).some(function (v) { return days.indexOf(v) !== -1; });
  }
  // آخر مجالس الشهر: كل الفروع عدا القرآن والدورات الموقوتة (السيرة والخط والنحو للمبتدئين)
  var MEND_SKIP = /قران|سيره|(^|\s)(ال)?خط(\s|$)|مبتد|موقوت/;   // تُطبَّق على النص بعد norm
  function monthEndable(u) { return NX && u && !MEND_SKIP.test(norm(u.cat || "")); }
  function isMonthEnd(u, key) {
    if (!monthEndable(u) || !D || !D.dates) return false;
    var i = dateIdx(key); if (i === -1) return false;
    var later = D.dates.slice(i + 1), ev = dayEvents(key);
    if (ev) {
      var any = D.dates.some(function (d) { return (D.schedule[d.key] || []).some(function (e) { return e.unitKey === u.key; }); });
      if (any) return !later.some(function (d) { return (D.schedule[d.key] || []).some(function (e) { return e.unitKey === u.key; }); });
    }
    if (!u.days) return false;
    var days = norm(u.days);
    return !later.some(function (d) { return variants(d.weekday).some(function (v) { return days.indexOf(v) !== -1; }); });
  }
  // أول مجلس في الشهر الجديد: من الكالندر، وإلا من «أيام الدرس»
  function nextFirstDate(u) {
    if (D.nextFirst && D.nextFirst[u.key]) return D.nextFirst[u.key];
    if (!u.days || !D.dates.length) return "";
    var wd = {}; D.dates.forEach(function (d) { var p = d.key.split("-"); wd[new Date(+p[0], +p[1] - 1, +p[2]).getDay()] = d.weekday; });
    var p0 = D.dates[0].key.split("-"), y = +p0[0], m = +p0[1], days = norm(u.days);
    if (m === 12) { y++; m = 1; } else m++;
    for (var dd = 1; dd <= 14; dd++) {
      var w = wd[new Date(y, m - 1, dd).getDay()];
      if (w && variants(w).some(function (v) { return days.indexOf(v) !== -1; })) return y + "-" + ("0" + m).slice(-2) + "-" + ("0" + dd).slice(-2);
    }
    return "";
  }
  function monthEndText(u) {
    var mn = String(D.month || "").trim().split(/\s+/)[0], nk = nextFirstDate(u), wd = "";
    if (nk) { var p = nk.split("-"), M = {}; D.dates.forEach(function (d) { var q = d.key.split("-"); M[new Date(+q[0], +q[1] - 1, +q[2]).getDay()] = d.weekday; }); wd = M[new Date(+p[0], +p[1] - 1, +p[2]).getDay()] || ""; }
    return "وبهذا نختم مجالس شهر " + mn + "، ونلتقي إن شاء الله في أول مجالس الشهر الجديد" + (nk ? " يوم " + (wd ? wd + " " : "") + fmtDate(nk) : "") + ".";
  }
  function unitRecorded(u, key) {
    var i = dateIdx(key);
    return i !== -1 && u.members.some(function (m) { return m.cells[i] && m.cells[i][1] && m.cells[i][1] !== "outsideAssignment"; });
  }
  function assignedOn(member, index) {
    return !member.cells[index] || member.cells[index][1] !== "outsideAssignment";
  }
  // آخر مدة مسجلة للطالب في هذا الشهر قبل اليوم المختار
  function lastMinutes(m, key) {
    var i = dateIdx(key);
    for (var j = (i === -1 ? m.cells.length : i) - 1; j >= 0; j--) {
      var c = m.cells[j];
      if (c && c[0] !== "" && Number(c[0]) > 0) return Number(c[0]);
    }
    return "";
  }

  /* ---------------- التحميل ---------------- */
  // فتح البورتال: يعرض المعلم آخر نسخة محفوظة على جهازه فورًا، ثم يحدّثها من الخادم في الخلفية
  function initCacheKey(m) { var t = getToken(), h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return "init2|" + h + "|" + (m || "cur"); }
  function bgSpin(on) { var r = $("refresh"); if (r) r.classList.toggle("spin", !!on); }
  // البيانات المعروضة مؤكَّدة من الخادم؟ النسخة المحفوظة على الجهاز تُعرض فورًا لكن الحفظ لا يعمل إلا بعد التأكيد
  var dataOk = true, loadSeq = 0, confirmFail = false, staleArmed = false;
  function fmtAge(at) {
    var mins = Math.max(0, Math.round((Date.now() - at) / 60000)), d = new Date(at);
    var rel = mins < 1 ? "الآن" : mins < 60 ? "قبل " + mins + " دقيقة" : mins < 1440 ? "قبل " + Math.round(mins / 60) + " ساعة" : "قبل " + Math.round(mins / 1440) + " يومًا";
    return rel + " — " + d.toLocaleDateString("ar-EG", { day: "numeric", month: "long" }) + " " + d.toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" });
  }
  function staleBar(state, at, retry) {
    var b = $("staleBar");
    if (!b) {
      if (!state || !$("app")) return;
      b = document.createElement("div"); b.id = "staleBar"; b.setAttribute("role", "status");
      b.style.cssText = "margin:8px 0;padding:9px 12px;border:1px solid #d8b24a;background:#fff8e1;color:#5c4400;border-radius:10px;font-size:14px;line-height:1.7";
      $("app").insertAdjacentElement("afterbegin", b);
      b.addEventListener("click", function (e) { if (e.target.closest("[data-stale-retry]") && b._retry) b._retry(); });
    }
    if (!state) { b.hidden = true; return; }
    b.hidden = false; b._retry = retry || null;
    b.innerHTML = state === "load"
      ? "⏳ يُعرض آخر نسخة محفوظة من جدولك (" + esc(fmtAge(at)) + ")، وجارٍ تأكيدها من الخادم. يعمل الحفظ بعد التأكيد."
      : "⚠ تعذّر تأكيد جدولك من الخادم. المعروض آخر نسخة (" + esc(fmtAge(at)) + ") والحفظ مقفول حتى التأكيد. <button type=\"button\" class=\"link-btn\" data-stale-retry=\"1\">أعد التأكيد</button>";
  }
  function setDataOk(v) {
    dataOk = v; if (v) { confirmFail = false; staleArmed = false; staleBar(null); }
    if (D && unit && !saving && !lastSaved && $("save")) { try { resetSave(); } catch (x) { warnQuiet("resetSave", x); } }
  }
  function load(month, keepUnitKey) {
    $("loading").hidden = false;
    var seq = ++loadSeq, ck = (!keepUnitKey && !asTeacher) ? initCacheKey(month || "") : "", shown = false, cat = 0;
    dataOk = true; confirmFail = false;
    if (ck) {
      var c = viewCacheGet(ck);
      if (c && c.d && !c.d.adminHome && !c.d.admin) { try { dataOk = false; applyInit(c.d, "", false); shown = true; cat = c.at || 0; staleBar("load", cat); bgSpin(true); PERF.mark("sched-cache", { age: Date.now() - cat }); } catch (x) { shown = false; dataOk = true; } }
    }
    var again = function () { confirmFail = false; staleBar("load", cat); bgSpin(true); load(month, keepUnitKey); };
    api("init", { month: month || "" }).then(function (d) {
      if (seq !== loadSeq) return;   // طلب أحدث بدأ بعده
      bgSpin(false);
      // حساب الإدارة لا يُحفظ له جدول؛ ونمسح أي جدول قديم محفوظ لنفس الرمز (من فتح سابق بصفة معلم) حتى لا يظهر عند كل فتح
      if (ck && (d.adminHome || d.admin)) { try { var pre = "ga-vc|" + initCacheKey("").replace(/cur$/, ""); Object.keys(localStorage).forEach(function (k) { if (k.indexOf(pre) === 0) localStorage.removeItem(k); }); } catch (x) {} }
      if (ck && !d.adminHome && !d.admin) { var ent = { at: Date.now(), d: d }; viewCacheSet(ck, ent); if (d.month && d.month !== (month || "")) viewCacheSet(initCacheKey(d.month), ent); if (!month) viewCacheSet(initCacheKey(d.month), ent); }
      if (shown && unit && !d.adminHome) {   // مجلس مفتوح: لا نمسح ما يكتبه المعلم
        D = d; accAfterLoad(d);
        var u2 = D.units.filter(function (x) { return x.key === unit.key; })[0]; if (u2) unit = u2;
        renderUnits(); thRefresh(); setDataOk(true); PERF.mark("sched-server", { open: 1 }); return;
      }
      applyInit(d, keepUnitKey, shown); setDataOk(true); PERF.mark("sched-server", { again: shown ? 1 : 0 });
    }).catch(function (e) {
      if (seq !== loadSeq) return;
      bgSpin(false);
      $("loading").hidden = true;
      var m = String(e.message || e);
      if (shown && m.indexOf("AUTH:") !== 0) { dataOk = false; confirmFail = true; staleBar("fail", cat, again); return; }
      if (m.indexOf("AUTH:") === 0) {
        try { localStorage.removeItem(TOKEN_KEY); } catch (x) {}
        viewCacheClear();
        if (window.PORTAL_LOGIN) { showLogin(m.slice(5).trim()); return; }
        $("app").hidden = true; $("gate").hidden = false; $("gateText").textContent = m.slice(5).trim();
      } else {
        if (asTeacher && AD) { backHome(); }
        showMsg("⚠ " + m, false);
      }
    });
  }
  // تنبيهات رئيسية المعلم («لم يُسجَّل وانتهت مهلته» و«لم يُحدَّد موعد تعويضه») تُحسب من D،
  // فتُعاد كلما تغيّر D: عند وصول بيانات الخادم بعد النسخة المحفوظة، وبعد كل حفظ.
  function thRefresh() { if (THM && $("tHome") && !$("tHome").hidden) { try { renderTHome(false); } catch (e) { warnQuiet("renderTHome", e); } } }
  // بعد الحفظ تُحدَّث النسخة المحفوظة على الجهاز، حتى لا يفتح المعلم البورتال لاحقًا على جدول قبل التسجيل
  function initCacheTouch() {
    if (!D || D.admin || D.adminHome || asTeacher || previewTeacher) return;
    try {
      var ent = { at: Date.now(), d: D };
      viewCacheSet(initCacheKey(D.month), ent);
      var cur = viewCacheGet(initCacheKey(""));
      if (cur && cur.d && cur.d.month === D.month) viewCacheSet(initCacheKey(""), ent);
    } catch (e) {}
  }
  function applyInit(d, keepUnitKey, again) {
      if (d.adminHome) { showAdminHome(d); accAfterLoad(d); return; }
      accAfterLoad(d);
      D = d;
      $("adminView").hidden = true;
      $("asBar").hidden = !d.admin && !previewTeacher;
      if (d.admin || previewTeacher) fillAsSel();
      $("asPreview").hidden = !!previewTeacher || ROLE !== "admin" || !NX || !isSession();
      $("asCalendar").hidden = !!previewTeacher;
      $("asPreviewNote").hidden = !previewTeacher;
      $("loading").hidden = true; $("gate").hidden = true; $("app").hidden = !!($("tCourses") && !$("tCourses").hidden); $("myStats").hidden = true; $("myStatsBtn").hidden = !!($("tNav") && !$("tNav").hidden);
      if (NX && isSession() && !d.admin) whoSet(d.teacher, "معلم"); else $("who").textContent = d.teacher;
      $("leaveNote").hidden = !d.onLeave;
      var ms = $("month");
      ms.innerHTML = d.months.map(function (m) { return "<option" + (m === d.month ? " selected" : "") + ">" + esc(m) + "</option>"; }).join("");
      ms.hidden = d.months.length < 2;
      $("date").innerHTML = d.dates.map(function (x) { return '<option value="' + x.key + '">' + esc(x.weekday + " " + fmtDate(x.key)) + "</option>"; }).join("");
      if (!dateKey || dateIdx(dateKey) === -1) dateKey = dateIdx(d.today) !== -1 ? d.today : (d.dates.length ? d.dates[d.dates.length - 1].key : "");
      $("date").value = dateKey;
      renderDayChips();
      renderUnits();
      if (!d.admin && !previewTeacher) navRestore(false);
      if ($("tHome") && !again) loadTHome();
      else if (again) thRefresh();   // وصلت بيانات الخادم بعد النسخة المحفوظة: تُعاد تنبيهات الرئيسية منها لا من النسخة القديمة
      if (keepUnitKey) {
        var u = D.units.filter(function (x) { return x.key === keepUnitKey; })[0];
        if (u) openUnit(u, true); else closeUnit();
      }
  }

  function renderDayChips() {
    var y = yesterdayKey(D.today);
    document.querySelectorAll("[data-day]").forEach(function (b) {
      var k = b.getAttribute("data-day") === "today" ? D.today : y;
      b.classList.toggle("on", k === dateKey);
      b.disabled = dateIdx(k) === -1;
    });
  }
  function yesterdayKey(key) {
    var p = key.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] - 1));
    return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2);
  }

  function renderUnits() {
    if (!D) return;
    var q = norm($("q").value);
    var list = D.units.filter(function (u) {
      if (!u.members.some(function (m) { return assignedOn(m, dateIdx(dateKey)); })) return false;
      if (!q) return true;
      return norm(u.title + " " + u.cat + " " + u.members.map(function (m) { return m.code + " " + m.parent; }).join(" ")).indexOf(q) !== -1;
    });
    var today = list.filter(function (u) { return isUnitToday(u, dateKey); });
    var firstTime = function (u) { var ev = dayEvents(dateKey) || []; var e = ev.filter(function (x) { return x.unitKey === u.key; })[0]; return e ? e.from : "99"; };
    today.sort(function (a, b) { return firstTime(a) < firstTime(b) ? -1 : 1; });
    var other = list.filter(function (u) { return !isUnitToday(u, dateKey); });
    function li(u) {
      var done = unitRecorded(u, dateKey);
      return '<li tabindex="0" data-key="' + esc(u.key) + '"' + (unit && unit.key === u.key ? ' class="sel"' : "") + '><div><div class="nm">' + esc(u.title) +
        '</div><div class="mt">' + (unitTime(u, dateKey) ? '<b class="tm">' + esc(unitTime(u, dateKey)) + "</b> — " : "") + esc(u.cat) + (u.days && !dayEvents(dateKey) ? " — " + esc(u.days) : "") + (finishedOf(u).length === u.members.length ? " — ⚠ انتهت الباقة" : finishedOf(u).length ? " — ⚠ انتهت باقة " + finishedOf(u).length : "") + recTag(u) + '</div></div><span class="dot' + (done ? " done" : "") + '" title="' + (done ? "مسجَّل" : "غير مسجَّل") + '"></span></li>';
    }
    $("evalBox").hidden = !D.hasEval;
    var ne = Number((D.evals || {})[dateKey]) || 0;
    $("evalCount").textContent = ne ? "تقييمات هذا اليوم: " + ne : "";
    $("todayHead").textContent = "مجالس " + (dateKey === D.today ? "اليوم" : "يوم " + weekdayOf(dateKey));
    // مواعيد الكالندر غير المرتبطة بمجلس، والتقييمات
    var extra = (dayEvents(dateKey) || []).filter(function (e) { return !e.unitKey; }).map(function (e) {
      if (e.kind === "eval") return '<li class="cal-ev" data-eval="' + esc(e.name) + '"><div><div class="nm">تقييم: ' + esc(e.name) + '</div><div class="mt"><b class="tm">' + esc(fmtTime(e.from)) + '</b> — اضغط لكتابة التقييم</div></div><span class="ev-ic">📝</span></li>';
      if (e.kind === "general") return '<li class="cal-ev muted"><div><div class="nm">' + esc(e.title) + '</div><div class="mt"><b class="tm">' + esc(fmtTime(e.from)) + "</b> — موعد عام من الإدارة، وقته محجوز فلا تضع فيه مجالس</div></div></li>";
      var course = /دورة|دوره/.test(e.title || ""), tc = course ? tcMatch(e.title) : null;
      if (tc) return '<li class="cal-ev" tabindex="0" data-tc-ev="' + esc(tc.id) + '"><div><div class="nm">' + esc(e.title) + '</div><div class="mt"><b class="tm">' + esc(fmtTime(e.from)) + "</b> — دورة: " + numf(tc.done) + " من " + numf(tc.total) + "، اضغط لتسجيل الحضور</div></div></li>";
      return '<li class="cal-ev muted"><div><div class="nm">' + esc(e.title) + '</div><div class="mt"><b class="tm">' + esc(fmtTime(e.from)) + "</b> — " +
        (course ? "دورة: أرسل التقرير مباشرة على مجموعة الواتساب" : "موعد في الكالندر لم يُربط بمجلس") + "</div>" +
        (course || !D.units.length ? "" : '<button type="button" class="link-btn" data-calink="' + esc(e.title) + '">ربط بمجلس</button><div class="calink-box" hidden></div>') + "</div></li>";
    }).join("");
    $("unitsToday").innerHTML = (today.length ? today.map(li).join("") : (extra ? "" : '<li class="empty">لا توجد مجالس مجدولة في هذا اليوم.</li>')) + extra;
    $("unitsOther").innerHTML = other.length ? other.map(li).join("") : '<li class="empty">—</li>';
    $("otherHead").hidden = !other.length && !q;
    renderRecent(list);
    tcRender();
  }
  // آخر ما سجّله المعلم هذا الشهر (من بيانات الجدول نفسها، بلا طلب إضافي): الأحدث أولًا، والضغط يفتح المجلس في يومه للتعديل
  function renderRecent(list) {
    var box = $("unitsRecent"); if (!box) return;
    var items = [];
    list.forEach(function (u) {
      D.dates.forEach(function (d, j) {
        var st = "", mins = 0, any = false;
        u.members.forEach(function (m) {
          var c = m.cells[j]; if (!c || !c[1] || c[1] === "outsideAssignment" || c[1] === "holiday" || c[1] === "ended") return;
          any = true; st = st || c[1]; if (Number(c[0]) > 0) mins += Number(c[0]);
        });
        if (any) items.push({ u: u, d: d, j: j, st: st, mins: mins });
      });
    });
    items.sort(function (a, b) { return a.j !== b.j ? b.j - a.j : (a.u.title < b.u.title ? -1 : 1); });
    items = items.slice(0, 12);
    $("recentHead").hidden = !items.length;
    box.innerHTML = items.map(function (x) {
      var m = stMeta(x.st);
      return '<li tabindex="0" data-rkey="' + esc(x.u.key) + '" data-rdate="' + esc(x.d.key) + '"><div><div class="nm">' + esc(x.u.title) + '</div><div class="mt"><b class="tm">' + esc(x.d.weekday + " " + fmtDate(x.d.key)) + "</b> — " +
        esc(m ? m.label : x.st) + (x.mins ? " · " + numf(x.mins) + " دقيقة" : "") + "</div></div></li>";
    }).join("");
  }
  function onRecentClick(e) {
    var li = e.target.closest("li[data-rkey]"); if (!li) return;
    var u = D.units.filter(function (x) { return x.key === li.getAttribute("data-rkey"); })[0]; if (!u) return;
    var dk = li.getAttribute("data-rdate");
    setDate(dk);
    if (D && !D.admin && recLocked(u, dk)) return showRecReport(u, dk);   // انتهت مهلته: يُعرض تقريره للقراءة فقط
    openUnit(u);
  }
  function showRecReport(u, dk) {
    unit = u; clearMsg();
    $("app").classList.add("picked");
    $("empty").hidden = true; $("form").hidden = true; $("evalForm").hidden = true;
    var head = '<p><b>' + esc(u.title) + "</b> — " + esc(weekdayOf(dk) + " " + fmtDate(dk)) + "</p>";
    var rec = $("recLock");
    rec.innerHTML = head + '<div class="note">جارٍ التحميل…</div>'; rec.hidden = false;
    var done = function (body) { rec.innerHTML = head + '<div class="hist-item" style="text-align:start">' + body + '</div><p class="note">✓ سُجّل هذا المجلس وأُرسل تقريره، وانتهت مهلة تعديله، وهذا تقريره للقراءة فقط.</p>' +
      '<button type="button" class="ghost small" id="recBack2">رجوع</button>'; $("recBack2").onclick = function () { rec.hidden = true; closeUnit(); }; };
    api("history", { unitKey: u.key }).then(function (res) {
      var r = (res.reports || []).filter(function (x) { var q = String(x.date).trim(), m = q.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        return (m ? m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2) : q.slice(0, 10)) === dk; })[0];
      done(r ? "<b>" + esc(r.status) + "</b>" + (r.minutes ? " · " + esc(r.minutes) + " دقيقة" : "") + reportHtml(r) : '<div class="note">سُجّل المجلس بلا تقرير مكتوب.</div>');
    }).catch(function (e) { done('<div class="note">⚠ ' + esc(e.message) + "</div>"); });
  }

  /* ---------------- فتح المجلس ---------------- */
  function openUnit(u, keepInputs) {
    var assignmentIndex = dateIdx(dateKey);
    if (!u.members.some(function (m) { return assignedOn(m, assignmentIndex); })) return closeUnit();
    if ($("recLock")) $("recLock").hidden = true;
    if ($("tcPanel")) tcHide();
    if (D && !D.admin && recLocked(u, dateKey)) return unitRecorded(u, dateKey) ? showRecReport(u, dateKey) : showRecLock(u);   // مسجَّل وانتهت مهلة تعديله: يُعرض تقريره لا شاشة «اطلب فتحه»
    if ($("recAdminBar")) { var lk = D && D.admin && recLocked(u, dateKey); $("recAdminBar").hidden = !lk;
      if (lk) $("recAdminBar").innerHTML = '🔒 انتهت مهلة المعلم لتسجيل هذا المجلس، ويمكنك تسجيله أنت. <button type="button" class="link-btn" data-recopen="1">افتحه للمعلم 24 ساعة</button>'; }
    unit = u; armed = false; lastSaved = null;
    clearMsg();
    $("app").classList.add("picked");
    $("empty").hidden = true; $("form").hidden = false; $("evalForm").hidden = true;
    $("uCat").textContent = u.cat;
    $("uTitle").textContent = u.members.filter(function (m) { return assignedOn(m, assignmentIndex); })
      .map(function (m) { return m.name; }).join("، ");
    var parents = u.members.map(function (m) { return m.parent; }).filter(Boolean);
    parents = parents.filter(function (p, i) { return parents.indexOf(p) === i; });
    $("uMeta").textContent = [u.days ? "أيام الدرس: " + u.days : "", parents.length ? "ولي الأمر: " + parents.join("، ") : ""].filter(Boolean).join(" — ");
    if (!$("archRow")) $("uMeta").insertAdjacentHTML("afterend", '<div class="arch-row" id="archRow" hidden></div>');
    var archMs = u.members.filter(function (m) { return assignedOn(m, assignmentIndex); });
    $("archRow").hidden = !archMs.length;
    $("archRow").innerHTML = archMs.length ? "<span>أرشيف التقارير:</span>" + archMs.map(function (m) { return archBtn(m.code, m.name, archMs.length > 1 ? m.name : "تقارير الطالب"); }).join("") : "";
    $("dateLabel").textContent = weekdayOf(dateKey) + " " + fmtDate(dateKey);
    if (!NX) $("rStudiedLbl").textContent = "ما درسناه";
    $("rPerfLbl").textContent = NX ? "تفصيل الأداء (اختياري)" : (u.type === "group" ? "أداء الطلاب في المجلس" : "أداء الطالب في المجلس");
    if (NX) $("rLevelLbl").innerHTML = (u.type === "group" ? "أداء الطلاب" : "أداء الطالب") + ' <span class="req">*</span>';
    $("rIndWrap").hidden = u.type !== "group";
    if (NX && !$("mEndWrap")) $("reportBox").querySelector("h2").insertAdjacentHTML("afterend", '<div class="field" id="mEndWrap" hidden><label class="chks" style="color:inherit"><input type="checkbox" id="mEnd"> آخر مجلس في هذا الشهر، فتُضاف إلى أول التقرير جملة:</label><div class="note" id="mEndTxt"></div></div>');
    if ($("mEndWrap")) { $("mEndWrap").hidden = !monthEndable(u); $("mEnd").checked = isMonthEnd(u, dateKey); $("mEndTxt").textContent = monthEndable(u) ? "«" + monthEndText(u) + "»" : ""; }
    renderLast();
    renderFinished(u);

    // الحالة الحالية في الشيت لهذا اليوم
    var i = dateIdx(dateKey);
    var cur = u.members.map(function (m) { return m.cells[i] || ["", ""]; });
    var recorded = cur.some(function (c) { return c[1] && c[1] !== "outsideAssignment"; });
    if (recorded) {
      $("existing").hidden = false;
      $("existing").innerHTML = "مسجَّل في الجدول لهذا اليوم: " + u.members.map(function (m, k) {
        var c = cur[k];
        if (c[1] === "outsideAssignment") return "";
        if (!c[1]) return esc(m.name) + ": لا شيء";
        var st = stMeta(c[1]);
        return esc(m.name) + ": " + esc(st ? st.label : "لون غير معروف") + (c[0] !== "" ? " (" + esc(c[0]) + " د)" : "");
      }).filter(Boolean).join("، ") + ". الحفظ سيستبدل هذا التسجيل." + '<div id="savedRep" style="margin-top:8px"></div>';
      // التقرير المحفوظ لهذا اليوم يُعرض للقراءة فقط، فلا يظن من يفتح المجلس أن تقريره لم يُحفظ
      var srU = u, srD = dateKey;
      api("history", { unitKey: u.key }).then(function (res) {
        var box = $("savedRep"); if (!box || unit !== srU || dateKey !== srD) return;
        var r = (res.reports || []).filter(function (x) { var q = String(x.date).trim(), m = q.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
          return (m ? m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2) : q.slice(0, 10)) === srD; })[0];
        var body = r ? reportHtml(r) : "";
        box.innerHTML = body ? '<div class="hist-item" style="text-align:start"><b>التقرير المحفوظ لهذا اليوم:</b>' + body + "</div>" : "";
      }).catch(function () {});
    } else {
      $("existing").hidden = true;
    }
    mkHere(u, dateKey);

    if (!keepInputs) {
      ["rStudied", "rPerf", "rNotes", "rHome", "rInd", "rOther", "rVerses"].forEach(function (k) { $(k).value = ""; });
      quranFields.forEach(function (f) { $("rq_" + f[0]).value = ""; });
      segSet("rLevel", ""); segSet("rDiff", "متوسط");
      // الحالة الافتراضية: المسجّلة إن وُجدت، وإلا "حضر"
      var known = cur.map(function (c) { return c[1]; }).filter(function (s) { return s && stMeta(s); });
      status = known.length ? known[0] : (mkFor(u, dateKey) ? "makeup" : "done");
      var m0 = u.members[0];
      $("minutes").value = cur[0][0] !== "" ? cur[0][0] : lastMinutes(m0, dateKey);
    }
    renderStatuses();
    renderMembers(cur, keepInputs);
    if (!keepInputs) { repImgs = []; renderImgs(); }
    updateBoxes();
    $("sendBox").hidden = true;
    resetSave();
    document.querySelectorAll("#unitsToday li, #unitsOther li").forEach(function (li) { li.classList.toggle("sel", li.getAttribute("data-key") === u.key); });
    if (window.innerWidth <= 860) window.scrollTo({ top: 0 });
  }

  function closeUnit() {
    unit = null;
    $("app").classList.remove("picked");
    $("form").hidden = true; $("evalForm").hidden = true; $("empty").hidden = false;
    if ($("recLock")) $("recLock").hidden = true;
    if ($("tcPanel")) tcHide();
    renderUnits();
  }

  // طلاب انتهت باقاتهم ولم تعد لهم مجالس (من «الأسر والطلاب»)
  function finishedOf(u) { return u.members.filter(function (m) { return m.finished; }); }
  function renderFinished(u) {
    var box = $("finishedNote");
    if (!box) {
      $("existing").insertAdjacentHTML("beforebegin", '<div class="existing" id="finishedNote" hidden></div>');
      box = $("finishedNote");
    }
    var f = finishedOf(u);
    box.hidden = !f.length;
    if (!f.length) return;
    box.innerHTML = f.length === 1
      ? "انتهت باقة <b>" + esc(f[0].name) + "</b> (" + esc(f[0].done) + " من " + esc(f[0].pkg) + ") ولم تعد له مجالس متبقية. راجع الإدارة قبل تسجيل مجلس جديد."
      : "انتهت باقات: <b>" + f.map(function (m) { return esc(m.name); }).join("، ") + "</b> ولم تعد لهم مجالس متبقية. راجع الإدارة قبل تسجيل مجلس جديد.";
  }

  // آخر مجلس في باقة الشهر: المجالس المحتسبة قبل اليوم (حضر أو تعويض أو غياب دون تنبيه) + هذا المجلس = الباقة
  function usedBefore(m, key) {
    var i = dateIdx(key), n = 0;
    m.cells.forEach(function (c, j) { if (j !== i && c && (c[1] === "done" || c[1] === "makeup" || c[1] === "absent")) n++; });
    return n;
  }
  function lastOfPackage(u) {
    return u.members.filter(function (m) {
      if (!(m.pkg > 0) || usedBefore(m, dateKey) + 1 !== m.pkg) return false;
      var row = document.querySelector('#members .mrow[data-col="' + m.col + '"] select');
      return !(row && row.value === "pStudent");
    });
  }
  function renderLastNote() {
    var box = $("lastSessionNote");
    if (!box) {
      $("reportBox").insertAdjacentHTML("beforebegin", '<div class="existing" id="lastSessionNote" hidden></div>');
      box = $("lastSessionNote");
    }
    var f = unit && !$("form").hidden && (status === "done" || status === "makeup") ? lastOfPackage(unit) : [];
    box.hidden = !f.length;
    if (!f.length) return;
    box.innerHTML = "هذا آخر مجلس في باقة هذا الشهر لـ<b>" + f.map(function (m) { return esc(m.name); }).join("، ") + "</b> (" + f[0].pkg + " من " + f[0].pkg + "). " +
      "نبّه ولي الأمر في التقرير إلى انتهاء الباقة. " +
      '<button type="button" class="ghost small" id="lastNoteAdd">إضافة التنبيه إلى الملاحظات</button>';
  }
  document.addEventListener("click", function (e) {
    if (!e.target || e.target.id !== "lastNoteAdd") return;
    var t = "تنبيه: كان هذا آخر مجلس في باقة هذا الشهر، ونرجو تجديد الباقة.";
    var n = $("rNotes");
    if (n.value.indexOf(t) === -1) n.value = (n.value.trim() ? n.value.trim() + "\n" : "") + t;
    n.dispatchEvent(new Event("input"));
    e.target.disabled = true;
  });

  function renderLast() {
    var r = D.lastReports && D.lastReports[unit.key];
    $("historyBody").innerHTML = "";
    if (!r) { $("lastBox").hidden = true; return; }
    $("lastBox").hidden = false; $("lastBox").open = false;
    $("lastDate").textContent = "(" + fmtDate(r.date) + ")";
    $("lastBody").innerHTML = reportHtml(r);
  }
  /* ---------- أرشيف تقارير الطالب: أيقونة تفتح كل تقاريره عند كل معلميه (الحاليين والسابقين) ---------- */
  var ARCH_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5"/><path d="M10 13h4"/></svg>';
  function archBtn(code, name, label) {
    var t = "أرشيف تقارير " + (name || "الطالب");
    return '<button type="button" class="arch-btn" data-arch="' + esc(code || "") + '" data-arch-name="' + esc(name || "") + '" title="' + esc(t) + '" aria-label="' + esc(t) + '">' + ARCH_ICON + (label ? "<span>" + esc(label) + "</span>" : "") + "</button>";
  }
  (function archStyle() {
    var st = document.createElement("style"); st.id = "archStyle";
    st.textContent = ".arch-btn{display:inline-flex;align-items:center;gap:6px;vertical-align:middle;border:1.5px solid var(--green);background:var(--card);color:var(--green);border-radius:10px;padding:5px 10px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;line-height:1.2;margin-inline-start:8px}" +
      ".arch-btn:hover,.arch-btn:focus-visible{background:var(--mint)}.arch-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px}.arch-row>span{font-size:13.5px;color:var(--muted)}.arch-row .arch-btn{margin:0}" +
      "#archDlg{position:fixed;inset:0;z-index:3000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:12px}" +
      "#archDlg .arch-box{background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:16px;max-width:640px;width:100%;max-height:88vh;display:flex;flex-direction:column;box-shadow:0 12px 40px rgba(0,0,0,.3)}" +
      "#archDlg .arch-hd{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line)}#archDlg h3{margin:0;font-size:17px;color:var(--ink)}" +
      "#archDlg .arch-bd{overflow:auto;padding:6px 16px 14px;-webkit-overflow-scrolling:touch}#archDlg .hist-item{padding-bottom:6px}#archDlg .arch-by{display:inline-block;font-size:12.5px;font-weight:700;border:1px solid var(--line);border-radius:999px;padding:1px 9px;margin-inline-start:6px;color:var(--ink)}#archDlg .arch-by.me{border-color:var(--green);color:var(--green)}";
    document.head.appendChild(st);
  })();
  var archSeq = 0;
  function archOpen(code, name) {
    var old = $("archDlg"); if (old) old.remove();
    var seq = ++archSeq, prev = document.activeElement, ov = document.createElement("div");
    ov.id = "archDlg"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
    ov.innerHTML = '<div class="arch-box"><div class="arch-hd"><h3>أرشيف تقارير ' + esc(name || code) + '</h3><button type="button" class="ghost small" data-archx>إغلاق</button></div><div class="arch-bd"><div class="note">جارٍ التحميل…</div></div></div>';
    ovHost().appendChild(ov);
    function close() { document.removeEventListener("keydown", onKey, true); ov.remove(); if (prev && prev.focus) try { prev.focus(); } catch (e) {} }
    function onKey(e) { if (e.key === "Escape") { e.stopPropagation(); close(); } }
    document.addEventListener("keydown", onKey, true);
    ov.addEventListener("click", function (e) { if (e.target === ov || e.target.closest("[data-archx]")) close(); });
    ov.querySelector("[data-archx]").focus();
    api("stuReports", { code: code || "", name: code ? "" : name }).then(function (r) {
      if (seq !== archSeq || !ov.isConnected) return;
      var list = r.reports || [];
      ov.querySelector(".arch-bd").innerHTML = list.length ?
        '<div class="note" style="margin:8px 0">' + numf(list.length) + " تقرير، الأحدث أولًا." + (list.length >= 60 ? " (آخر 60 تقريرًا)" : "") + "</div>" +
        list.map(function (x) {
          return '<div class="hist-item"><b>' + esc(fmtDate(x.date)) + "</b> — " + esc(x.status) + (x.teacher ? '<span class="arch-by' + (x.mine ? " me" : "") + '">' + esc(x.mine ? "تقريرك" : x.teacher) + "</span>" : "") +
            (x.unit && x.unit !== name ? ' <span class="note">(' + esc(x.unit) + ")</span>" : "") + reportHtml(x) + "</div>";
        }).join("") : '<div class="note">لا تقارير محفوظة لهذا الطالب بعد.</div>';
    }).catch(function (e) { if (seq === archSeq && ov.isConnected) ov.querySelector(".arch-bd").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-arch]");
    if (b) { e.preventDefault(); archOpen(b.getAttribute("data-arch"), b.getAttribute("data-arch-name")); }
  });
  function reportHtml(r) {
    var rows = [["عدد الأبيات", r.verses !== "" && r.verses != null ? r.verses + (r.difficulty ? " (" + r.difficulty + ")" : "") : ""], ["ما درسناه", r.studied], ["غير الأدب", r.other], ["الأداء", [r.level, r.performance].filter(function (x) { return String(x || "").trim(); }).join(" — ")], ["ملاحظات", r.notes], ["التكليف", r.homework], ["ملاحظات فردية", r.individual]];
    var imgs = (r.images || []).filter(function (x) { return /^https:\/\//.test(x); });
    return rows.filter(function (x) { return String(x[1] || "").trim(); })
      .map(function (x) { return '<div class="ln"><b>' + x[0] + ":</b> " + esc(x[1]).replace(/\n/g, "<br>") + "</div>"; }).join("") +
      (imgs.length ? '<div class="ln"><b>صور محفوظة:</b> ' + imgs.map(function (x, i) { return '<a href="' + esc(x) + '" target="_blank" rel="noopener">صورة ' + (i + 1) + "</a>"; }).join("، ") + "</div>"
        : r.imagesN ? '<div class="ln"><b>صور محفوظة:</b> ' + r.imagesN + " (في أرشيف الإدارة)</div>" : "");
  }

  function renderStatuses() {
    $("statuses").innerHTML = D.statuses.map(function (s) {
      return '<button type="button" class="st-btn' + (s.key === status ? " on" : "") + '" data-st="' + s.key + '"><span class="sw" style="background:' +
        (s.color || "#ffffff") + '"></span>' + esc(s.label) + "</button>";
    }).join("");
  }

  // في المجموعة: لكل طالب حالة ومدة
  function renderMembers(cur, keep) {
    var group = unit.type === "group";
    $("membersBox").hidden = true;
    if (!group) { $("members").innerHTML = ""; return; }
    var prev = {};
    if (keep) document.querySelectorAll("#members .mrow").forEach(function (r) {
      prev[r.getAttribute("data-col")] = { st: r.querySelector("select").value, min: r.querySelector("input").value };
    });
    var opts = D.statuses.filter(function (s) { return ["done", "absent", "pStudent"].indexOf(s.key) !== -1; });
    var mx = mkFor(unit, dateKey);   // تعويض لبعض طلاب المجموعة: الباقون «خارج التعويض» ولا يُسجَّل لهم شيء
    if (mx) opts = opts.concat([{ key: "skip", label: "خارج التعويض" }]);
    $("members").innerHTML = unit.members.map(function (m, k) {
      if (!assignedOn(m, dateIdx(dateKey))) return "";
      var c = cur[k] || ["", ""];
      var p = prev[m.col];
      var st = p ? p.st : (c[1] === "absent" || c[1] === "pStudent" ? c[1] : mx && !c[1] && (mx.codes || []).indexOf(mkCode(m)) === -1 ? "skip" : "done");
      var mins = p ? p.min : (c[0] !== "" ? c[0] : st === "skip" ? "" : lastMinutes(m, dateKey));
      return '<div class="mrow" data-col="' + m.col + '"><div><div class="mn">' + esc(m.name) + '</div><div class="mc">' + esc(m.code || "") + "</div></div>" +
        '<select class="st-sel" aria-label="حالة ' + esc(m.name) + '">' + opts.map(function (s) {
          return '<option value="' + s.key + '"' + (s.key === st ? " selected" : "") + ">" + esc(s.label) + "</option>";
        }).join("") + '</select><input type="text" inputmode="numeric" value="' + esc(mins) + '" aria-label="دقائق ' + esc(m.name) + '" placeholder="د"></div>';
    }).join("");
    syncMemberInputs();
  }
  function syncMemberInputs() {
    document.querySelectorAll("#members .mrow").forEach(function (r) {
      var st = stMeta(r.querySelector("select").value);
      r.querySelector("input").disabled = !(st && st.minutes);
    });
  }

  // إظهار المدة والطلاب والتقرير حسب الحالة
  function updateBoxes() {
    var st = stMeta(status);
    var group = unit.type === "group";
    var held = status === "done" || status === "makeup";
    $("minutesBox").hidden = group || !(st && st.minutes);
    $("membersBox").hidden = !(group && st && st.minutes);
    $("members").classList.toggle("all-absent", status === "absent");
    renderCouncilTemplate();
    $("reportBox").hidden = !held;
    renderLastNote();
  }

  function resetSave() {
    armed = false; pendingOverwrite = false; staleArmed = false;
    $("confirm").hidden = true;
    $("save").classList.remove("confirming");
    var held = status === "done" || status === "makeup";
    if (!NX) { $("save").disabled = !dataOk && !confirmFail; $("save").textContent = held ? "حفظ المجلس والتقرير" : "حفظ"; return; }
    var miss = held && unit ? reqMissing() : [];
    $("save").disabled = miss.length > 0 || (!dataOk && !confirmFail);
    $("save").className = held ? "wa" : "primary";
    $("save").textContent = held ? "تسجيل المجلس وإرسال التقرير عبر واتساب" : "حفظ";
    $("reqHint").hidden = !miss.length;
    $("reqHint").textContent = miss.length ? "يعمل زر الإرسال بعد ملء: " + miss.join("، ") + "." : "";
    $("saveNoWa").hidden = !(held && D && D.admin);
    $("saveNoWa").disabled = false;
  }
  // تقرير المجلس الذي حضره الطالب: الخانات الإلزامية
  function segVal2(id) { var b = $(id).querySelector("button.on"); return b ? b.getAttribute("data-v") : ""; }
  function segSet(id, v) { $(id).querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-v") === v); }); }
  function councilReportKind(cat) {
    var text = String(cat || "").replace(/[ًٌٍَُِّْـ]/g, "").replace(/[أإآ]/g, "ا");
    if (/قران|قرءان|تجويد|تحفيظ/.test(text)) return "quran";
    if (/ادب|تاسيس/.test(text)) return "literature";
    return /^(|مجلس فردي|فردي|مجموعة|جماعي)$/.test(text.trim()) ? "literature" : "other";
  }
  // نوع المجلس غير مذكور في الفئة (مثل «مجلس فردي» وحدها): تسأل البوابة المعلم مرة واحدة ويُكتب في خانة الفئة بجدوله
  function councilKindAmbiguous(cat) {
    var text = String(cat || "").replace(/[ًٌٍَُِّْـ]/g, "").replace(/[أإآ]/g, "ا");
    return !/قران|قرءان|تجويد|تحفيظ/.test(text) && !/ادب|تاسيس/.test(text) && /^(|مجلس فردي|فردي|مجموعة|جماعي)$/.test(text.trim());
  }
  // «تأسيس» يستعمل قالب الأدب (الأبيات وما دُرس)، ويُكتب «تأسيس» في الفئة
  function unitKind(u) { return u.kindPick === "foundation" ? "literature" : (u.kindPick || councilReportKind(u.cat)); }
  var quranFields = [["ayahCount","عدد الآيات"],["previous","الحفظ القديم (المراجعة)"],["newMem","الحفظ الجديد"],["memoryQuality","جودة الحفظ"],["readingQuality","جودة القراءة"]];
  var quranBox = document.createElement("div");
  quranBox.hidden = true;
  quranBox.innerHTML = quranFields.map(function (pair, i) {
    var id = "rq_" + pair[0];
    return '<div class="field"><label for="' + id + '">' + pair[1] + '</label><input id="' + id + '"' + (i === 0 ? ' inputmode="numeric"' : '') + '></div>';
  }).join("");
  $("rStudied").closest(".field").before(quranBox);
  quranBox.addEventListener("input", resetSave);
  var kindBox = document.createElement("div");
  kindBox.className = "field"; kindBox.hidden = true;
  kindBox.innerHTML = '<label id="rKindLbl">نوع المجلس <span class="req">*</span> <small>(يُحفظ في جدولك لهذا الموعد فلا يُسأل عنه ثانيةً)</small></label><div class="seg" id="rKind"><button type="button" data-v="literature">أدب</button><button type="button" data-v="quran">قرآن</button><button type="button" data-v="foundation">تأسيس</button></div>';
  $("rVerses").closest(".rep-top").before(kindBox);
  $("rKind").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b || !unit) return;
    unit.kindPick = b.getAttribute("data-v");
    renderCouncilTemplate();
    if (!saving && $("save").disabled && lastSaved) $("sendBox").hidden = true;
    resetSave();
  });
  function renderCouncilTemplate() {
    var kind = unitKind(unit);
    var ask = councilKindAmbiguous(unit.cat);
    kindBox.hidden = !ask;
    if (ask) segSet("rKind", unit.kindPick || "");
    quranBox.hidden = kind !== "quran";
    $("rVerses").closest(".rep-top").hidden = kind !== "literature";
    $("rOther").closest(".field").hidden = kind !== "literature";
    $("rStudied").closest(".field").hidden = kind === "quran";
    $("rStudiedLbl").textContent = kind === "literature" && NX ? "ما دُرس في المجلس (الأدب) *" : "ما دُرس في المجلس *";
  }
  function reqMissing() {
    var miss = [], group = unit.type === "group", st = stMeta(status);
    if (st && st.minutes) {
      if (group) {
        var badM = [].some.call(document.querySelectorAll("#members .mrow"), function (r) {
          var s = status === "absent" ? "absent" : r.querySelector("select").value, ms = stMeta(s);
          return ms && ms.minutes && !(Number(digits(r.querySelector("input").value)) > 0);
        });
        if (badM) miss.push("مدة كل طالب");
      } else if (!(Number(digits($("minutes").value)) > 0)) miss.push("مدة المجلس");
    }
    var kind = unitKind(unit);
    if (councilKindAmbiguous(unit.cat) && !unit.kindPick) miss.push("نوع المجلس");
    if (kind === "quran") {
      quranFields.forEach(function (f, i) {
        var value = $("rq_" + f[0]).value.trim();
        if (!value || (i === 0 && !/^\d+$/.test(digits(value)))) miss.push(f[1]);
      });
    } else {
      if (kind === "literature" && !/^\d+$/.test(digits($("rVerses").value))) miss.push("عدد الأبيات");
      if (!$("rStudied").value.trim()) miss.push("ما دُرس في المجلس");
    }
    if (!segVal2("rLevel")) miss.push(group ? "أداء الطلاب" : "أداء الطالب");
    return miss;
  }

  /* ---------------- الحفظ ---------------- */
  function collect() {
    var group = unit.type === "group";
    var st = stMeta(status);
    var held = status === "done" || status === "makeup";
    var members;
    if (group && st.minutes) {
      members = [].map.call(document.querySelectorAll("#members .mrow"), function (r) {
        var col = Number(r.getAttribute("data-col"));
        var m = unit.members.filter(function (x) { return x.col === col; })[0];
        var s = status === "absent" ? "absent" : r.querySelector("select").value;
        // من حضر في مجلس "تعويض" يأخذ لون التعويض
        if (s === "done" && status === "makeup") s = "makeup";
        return { col: col, name: m.name, code: m.code, status: s, minutes: digits(r.querySelector("input").value) };
      }).filter(function (m) { return m.status !== "skip"; });
    } else {
      var mins = digits($("minutes").value);
      members = unit.members.filter(function (m) { return assignedOn(m, dateIdx(dateKey)); }).map(function (m) {
        return { col: m.col, name: m.name, code: m.code, status: status, minutes: st.minutes ? mins : "" };
      });
    }
    if (!members.length) throw new Error("لا يوجد طلاب مُسندون لهذا المجلس في التاريخ المختار.");
    for (var i = 0; i < members.length; i++) {
      var ms = stMeta(members[i].status);
      if (ms.minutes && !(Number(members[i].minutes) > 0)) throw new Error("اكتب مدة المجلس بالدقائق" + (group ? " لـ" + members[i].name : "") + ".");
    }
    var report = held ? {
      studied: $("rStudied").value, performance: $("rPerf").value, notes: $("rNotes").value,
      homework: $("rHome").value, individual: group ? $("rInd").value : "",
      other: $("rOther").value, verses: digits($("rVerses").value), difficulty: segVal2("rDiff"), level: segVal2("rLevel")
    } : null;
    if (report && unitKind(unit) !== "literature") {
      report.verses = report.difficulty = report.other = "";
      if (unitKind(unit) === "quran") {
        report.quran = {};
        report.studied = quranFields.map(function (f, i) {
          var value = $("rq_" + f[0]).value.trim();
          report.quran[f[0]] = i === 0 ? digits(value) : value;
          return f[1] + ": " + report.quran[f[0]];
        }).join("\n");
      }
    }
    if (report && NX && repImgs.length) report.images = repImgs.slice();
    return { members: members, report: report, catKind: report && councilKindAmbiguous(unit.cat) ? unit.kindPick || "" : "" };
  }

  var waWin = null;
  function save(overwrite, noWa) {
    if (saving || !unit) return;
    clearMsg();
    if (!dataOk) {   // النسخة المعروضة من الجهاز لم تُؤكَّد من الخادم بعد
      if (!confirmFail) return showMsg("⚠ جارٍ تأكيد بيانات جدولك من الخادم، ويعمل الحفظ بعد التأكيد.", false);
      if (!staleArmed) {
        staleArmed = true;
        $("confirm").hidden = false;
        $("confirm").textContent = "⚠ تعذّر تأكيد جدولك من الخادم، وهذه نسخة قديمة. اضغط «حفظ» مرة أخرى للحفظ رغم ذلك، وسيكشف الخادم أي تسجيل سابق لنفس المجلس واليوم.";
        $("save").classList.add("confirming"); $("save").textContent = "حفظ رغم النسخة القديمة";
        return;
      }
    }
    var data;
    try { data = collect(); } catch (e) { return showMsg("⚠ " + e.message, false); }
    var held = status === "done" || status === "makeup";
    var empty = !NX && held && !["studied", "performance", "notes", "homework"].some(function (k) { return String(data.report[k] || "").trim(); });
    if (empty && !armed && !overwrite) {
      armed = true;
      $("confirm").hidden = false;
      $("confirm").textContent = "لم تكتب تقريرًا لهذا المجلس. اضغط «حفظ» مرة أخرى لتسجيل المجلس دون تقرير.";
      $("save").classList.add("confirming"); $("save").textContent = "حفظ دون تقرير";
      return;
    }
    if (NX && held && !noWa) {
      var miss = reqMissing();
      if (miss.length) return showMsg("⚠ أكمل: " + miss.join("، ") + ".", false);
      // تُفتح نافذة واتساب الآن (مع الضغطة نفسها) ويوضع فيها النص بعد نجاح الحفظ، كي لا يمنعها المتصفح
      try { waWin = window.open("", "_blank"); } catch (e) { waWin = null; }
    } else waWin = null;
    saving = true; staleArmed = false;
    $("save").disabled = true; $("save").textContent = "جارٍ الحفظ…";
    var u = unit, key = dateKey, t0 = Date.now();
    var pi = dateIdx(key), pre = { recorded: unitRecorded(u, key), cells: JSON.stringify(u.members.map(function (m) { return pi !== -1 ? m.cells[pi] || null : null; })), held: held, hasReport: !!(held && data.report) };
    api("save", {
      month: D.month, date: key, unitKey: u.key, unitTitle: (u.type === "group" ? u.cat + ": " : "") + u.title,
      members: data.members, report: data.report, catKind: data.catKind, overwrite: !!overwrite || !$("existing").hidden
    }).then(function (res) {
      saving = false;
      if (res.conflict) {
        if (waWin) { try { waWin.close(); } catch (x) {} waWin = null; }
        resetSave();
        armed = true;
        $("confirm").hidden = false;
        $("confirm").textContent = "يوجد تسجيل سابق في هذا اليوم لـ: " + res.existing.join("، ") + ". اضغط «استبدال» لتأكيد الحفظ فوقه.";
        $("save").classList.add("confirming"); $("save").textContent = "استبدال";
        pendingOverwrite = true;
        return;
      }
      PERF.mark("save", { ms: Date.now() - t0, o: "ok" });
      onSaved(res, u, key, data);
    }).catch(function (e) {
      if (waWin) { try { waWin.close(); } catch (x) {} waWin = null; }
      saving = false;
      var msg = String((e && e.message) || e);
      // مهلة أو انقطاع بلا رد: قد يكون الحفظ تمّ فعلًا، فلا يُعاد التسجيل قبل التحقق من حالة المجلس
      if (/لم يصل رد|لم يصل الرد|تعذّر الاتصال/.test(msg)) { PERF.mark("save", { ms: Date.now() - t0, o: "lost" }); return saveUnknown(u, key, data, pre, msg); }
      PERF.mark("save", { ms: Date.now() - t0, o: "err" });
      resetSave();
      showMsg("⚠ " + msg, false);
    });
  }
  // ما بعد نجاح الحفظ (من الرد، أو من التحقق بعد ضياع الرد)
  function onSaved(res, u, key, data) {
    var i = dateIdx(key);
    if (res.cat) u.cat = res.cat;   // كتب الخادم نوع المجلس في خانة الفئة بجدول المعلم
    u.members.forEach(function (m) { if (res.cells[m.col] && i !== -1) m.cells[i] = res.cells[m.col]; });
    if (res.reportSaved) {
      D.lastReports = D.lastReports || {};
      D.lastReports[u.key] = { date: key, studied: data.report.studied, performance: data.report.performance, notes: data.report.notes, homework: data.report.homework, individual: data.report.individual, other: data.report.other, verses: data.report.verses, difficulty: data.report.difficulty, level: data.report.level };
    }
    initCacheTouch(); thRefresh();
    lastSaved = { unit: u, date: key, report: data.report, members: data.members, status: status, monthEnd: $("mEndWrap") && !$("mEndWrap").hidden && $("mEnd").checked ? monthEndText(u) : "" };
    if (data.report && data.report.images) { repImgs = []; renderImgs(); delete data.report.images; }
    renderUnits();
    var chk = $("chkBox"); if (chk) chk.hidden = true;
    $("save").textContent = "تم الحفظ ✓"; $("save").disabled = true;
    $("confirm").hidden = true;
    $("existing").hidden = true;
    $("sendBox").hidden = false;
    var hasReport = !!res.reportSaved;
    var opened = false;
    var w = waWin; waWin = null;
    $("savedLine").textContent = !hasReport ? "✓ سُجّل المجلس في جدولك." : "✓ سُجّل المجلس وحُفظ التقرير. اضغط «إرسال التقرير إلى واتساب».";
    if (w && hasReport) {
      // نسخ النص ثم فتح واتساب بلا نص (الإيموجي تتلف إن مرّت في رابط wa.me)
      copyText(waText()).then(function (ok) {
        if (!ok) { try { w.close(); } catch (x) {} return; }
        try { w.location.href = "https://wa.me/"; $("savedLine").textContent = "✓ سُجّل المجلس، وحُفظ التقرير، ونُسخ نصه. افتح مجموعة الأسرة في واتساب والصق النص ثم أرسل."; } catch (x) {}
      });
    } else if (w) { try { w.close(); } catch (x) {} }
    $("wa").hidden = !hasReport; $("copy").hidden = !hasReport;
    $("wa").textContent = opened ? "فتح واتساب مرة أخرى" : "إرسال التقرير إلى واتساب";
    if (hasReport && !opened) $("wa").focus();
    var absMsg = NX ? absenceText() : "";
    $("absBox").hidden = !absMsg;
    if (absMsg) { $("absText").value = absMsg; $("savedLine").textContent = "✓ سُجّل المجلس في جدولك. يمكنك إرسال رسالة إلى ولي الأمر."; }
    var mkb = $("mkAfter");
    if (!mkb) { $("sendBox").insertAdjacentHTML("beforeend", '<div id="mkAfter" class="note" style="margin-top:10px" hidden></div>'); mkb = $("mkAfter"); }
    var pp = mkPostponed(u, key);
    mkb.hidden = !pp.length;
    if (pp.length) mkb.innerHTML = "إذا اتفقت مع ولي الأمر على موعد للتعويض فحدّده هنا، ليظهر في جدولك يومه وتسجّل تقريره. " +
      '<button type="button" class="link-btn" style="margin-top:8px" data-mkset="' + esc(key) + '" data-u="' + esc(u.key) + '">حدّد موعد التعويض</button>';
  }
  // لم يصل رد الحفظ: يُغلق زر الحفظ ويُعرض زر «تحقق من حالة المجلس» الذي يقرأ الجدول من الخادم ويقارنه بما كان قبل الحفظ
  function saveUnknown(u, key, data, pre, msg) {
    var box = $("chkBox");
    if (!box) {
      box = document.createElement("div"); box.id = "chkBox"; box.className = "note";
      box.style.cssText = "margin:10px 0;padding:10px 12px;border:1px solid #d8b24a;background:#fff8e1;color:#5c4400;border-radius:10px;line-height:1.8";
      $("save").parentNode.insertBefore(box, $("save"));
    }
    $("save").disabled = true; $("save").className = "primary"; $("save").textContent = "تحقق من الحالة قبل إعادة الحفظ";
    var show = function (html, canVerify) {
      box.hidden = false;
      box.innerHTML = html + (canVerify ? ' <button type="button" class="link-btn" data-chk="1">تحقق من حالة المجلس</button>' : "");
    };
    var verify = function () {
      show("⏳ جارٍ قراءة جدولك من الخادم…", false);
      api("init", { month: D.month }).then(function (d) {
        var u2 = d.units.filter(function (x) { return x.key === u.key; })[0], di = -1;
        d.dates.forEach(function (x, j) { if (x.key === key) di = j; });
        if (!u2 || di === -1) { show("⚠ لم نجد هذا المجلس في الجدول المحدَّث. حدّث الصفحة ثم تحقق.", true); return; }
        var recorded = u2.members.some(function (m) { return m.cells[di] && m.cells[di][1]; });
        var cellsNow = JSON.stringify(u2.members.map(function (m) { return m.cells[di] || null; }));
        var saved = recorded && (!pre.recorded || cellsNow !== pre.cells);
        D = d; unit = u2; setDataOk(true); renderUnits();
        if (saved) {
          var rs = d.lastReports && d.lastReports[u2.key] && d.lastReports[u2.key].date === key;
          var cells = {}; u2.members.forEach(function (m) { cells[m.col] = m.cells[di]; });
          if (pre.hasReport && !rs) {
            box.hidden = false; box.innerHTML = "✓ تحققنا: <b>سُجّل المجلس</b> في جدولك، لكن <b>التقرير لم يُحفظ</b>. اضغط «إعادة حفظ التقرير» (لن يتكرر تسجيل المجلس).";
            resetSave(); pendingOverwrite = true; $("save").textContent = "إعادة حفظ التقرير";
          } else { onSaved({ cells: cells, reportSaved: !!(pre.hasReport && rs) }, u2, key, data); box.hidden = false; box.innerHTML = "✓ تحققنا: <b>الحفظ تمّ</b> وإن لم يصل الرد. لا حاجة لإعادة التسجيل."; }
        } else {
          box.hidden = false; box.innerHTML = "✓ تحققنا: <b>المجلس لم يُسجَّل</b> في جدولك، فيمكنك إعادة الحفظ الآن.";
          resetSave(); if (pre.recorded) pendingOverwrite = true;
        }
      }).catch(function (e) { show("⚠ تعذّر التحقق الآن: " + esc(String((e && e.message) || e)) + ". لا تُعد الحفظ قبل التحقق.", true); });
    };
    box.onclick = function (e) { if (e.target.closest("[data-chk]")) verify(); };
    show("⚠ لم يصل رد الحفظ (" + esc(msg.split(" (")[0]) + "). <b>قد يكون المجلس سُجّل فعلًا</b>، فلا تُعد التسجيل قبل التحقق.", true);
  }

  /* ---------------- رسالة واتساب ---------------- */
  function waText() {
    var s = lastSaved; if (!s) return "";
    var u = s.unit, r = s.report || {};
    var lines = [];
    lines.push("*تقرير المجلس — " + weekdayOf(s.date) + " " + fmtDate(s.date) + "*");
    lines.push((u.type === "group" ? "*المجموعة:* " : "*الطالب:* ") + u.title);
    if (s.monthEnd) { lines.push(""); lines.push("🗓️ " + s.monthEnd); }
    var absent = s.members.filter(function (m) { return m.status !== "done" && m.status !== "makeup"; });
    if (u.type === "group" && absent.length) {
      lines.push("*الغياب:* " + absent.map(function (m) { var st = stMeta(m.status); return m.name + " (" + st.label + ")"; }).join("، "));
    }
    function sec(icon, title, txt) { if (String(txt || "").trim()) { lines.push(""); lines.push(icon + " *" + title + ":*"); lines.push(String(txt).trim()); } }
    if (String(r.verses || "") !== "") { lines.push(""); lines.push("📜 *عدد الأبيات:* " + r.verses); }
    sec("📖", unitKind(u) === "literature" ? "ما دُرس في المجلس (الأدب)" : "ما دُرس في المجلس", r.studied);
    sec("📚", "ما دُرس في المجلس (غير الأدب)", r.other);
    sec("⭐", u.type === "group" ? "أداء الطلاب" : "أداء الطالب", [r.level, r.performance].filter(function (x) { return String(x || "").trim(); }).join("\n"));
    sec("⚠️", "ملاحظات وتنبيهات", r.notes);
    sec("📝", "التكليف", r.homework);
    sec("👤", "ملاحظات فردية", r.individual);
    lines.push("");
    lines.push(D.teacher + " — غراس الأدب");
    return lines.join("\n");
  }

  /* ---------------- رسالة الغياب أو التأجيل لولي الأمر (البورتال الجديد) ---------------- */
  function absenceText() {
    var s = lastSaved; if (!s || (s.status !== "absent" && s.status !== "pTeacher")) return "";
    var u = s.unit, g = u.type === "group", tm = unitTime(u, s.date).replace(/ \(تعويض\)/g, "");
    var day = (weekdayOf(s.date) ? weekdayOf(s.date) + " " : "") + fmtDate(s.date);
    var when = "اليوم " + day + (tm ? " في الساعة " + tm : "");
    var sign = D.teacher + " – غراس الأدب";
    if (s.status === "absent" && g) return [
      "السلام عليكم ورحمة الله، أولياء الأمور الكرام.",
      "نُعلمكم بأن مجلس مجموعة (" + u.title + ") المحدد " + when + " سيُحتسب غيابًا، ويُخصم من رصيد المجالس لهذا الشهر.",
      "لتبلغوا الإدارة من فضلكم بسبب الغياب إن كان قاهرًا، لنستطيع تحديد موعدٍ لمجلس تعويض.",
      "", "بارك الله فيكم", sign].join("\n");
    if (s.status === "absent") return [
      "السلام عليكم ورحمة الله، ولي أمر الطالب " + u.title + " الكريم.",
      "نُعلمكم بأن مجلس " + when + " سيُحتسب غيابًا دون تنبيه، ويُخصم من رصيد المجالس لهذا الشهر.",
      "نرجو إبلاغ الإدارة بسبب الغياب إن كان قاهرًا، لنتمكن من الاتفاق على موعد للتعويض.",
      "", "بارك الله فيكم", sign].join("\n");
    var subj = "المجلس" + (u.cat ? " (" + u.cat + ")" : "");
    return [
      "السلام عليكم ورحمة الله، " + (g ? "أولياء الأمور الكرام." : "ولي أمر الطالب " + u.title + " الكريم."),
      "نعتذر عن تأجيل " + subj + " المحدد " + when + "، وسيُعوَّض ولا يُخصم من الباقة. فهل يناسبكم تعويضه يوم ……… في الساعة ………؟",
      "جزاكم الله خيرًا على تفهمكم.",
      sign].join("\n");
  }
  $("absWa").addEventListener("click", function () {
    window.open("https://wa.me/?text=" + encodeURIComponent($("absText").value), "_blank", "noopener");
  });

  /* ---------------- صور التقرير الاختيارية ---------------- */
  var repImgs = [], IMG_MAX = 4;
  function shrinkImg(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onerror = function () { rej(new Error("تعذّرت قراءة الصورة.")); };
      fr.onload = function () {
        var im = new Image();
        im.onerror = function () { rej(new Error("الملف ليس صورة صالحة.")); };
        im.onload = function () {
          var k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement("canvas");
          c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
          var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
          res(c.toDataURL("image/jpeg", 0.8));
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function renderImgs() {
    $("rImgList").innerHTML = repImgs.map(function (d, i) { return '<div class="im"><img src="' + d + '" alt="صورة ' + (i + 1) + '"><button type="button" data-rm="' + i + '" aria-label="حذف الصورة">×</button></div>'; }).join("");
  }
  $("rImgs").addEventListener("change", function () {
    var files = [].slice.call(this.files || []); this.value = "";
    if (!files.length) return;
    var room = IMG_MAX - repImgs.length;
    if (room <= 0) return showMsg("⚠ الحد الأقصى " + IMG_MAX + " صور في التقرير الواحد.", false);
    if (files.length > room) showMsg("⚠ أُخذت أول " + room + " من الصور المختارة؛ الحد الأقصى " + IMG_MAX + ".", false);
    Promise.all(files.slice(0, room).map(shrinkImg)).then(function (list) {
      repImgs = repImgs.concat(list); renderImgs();
      if (!saving && $("save").disabled && lastSaved) $("sendBox").hidden = true;
      resetSave();
    }).catch(function (e) { showMsg("⚠ " + e.message, false); });
  });
  $("rImgList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-rm]"); if (!b) return;
    repImgs.splice(Number(b.getAttribute("data-rm")), 1); renderImgs(); resetSave();
  });

  /* ---------------- الأحداث ---------------- */
  function onUnitClick(e) {
    var li = e.target.closest("li[data-key]"); if (!li) return;
    var u = D.units.filter(function (x) { return x.key === li.getAttribute("data-key"); })[0];
    if (u) openUnit(u);
  }
  $("unitsToday").addEventListener("click", onUnitClick);
  if ($("unitsRecent")) { $("unitsRecent").addEventListener("click", onRecentClick); $("unitsRecent").addEventListener("keydown", function (e) { if (e.key === "Enter") onRecentClick(e); }); }
  $("unitsOther").addEventListener("click", onUnitClick);
  ["unitsToday", "unitsOther"].forEach(function (id) {
    $(id).addEventListener("keydown", function (e) { if (e.key === "Enter") onUnitClick(e); });
  });
  $("q").addEventListener("input", renderUnits);
  // تقييم طالب جديد
  function segVal(id) { var b = $(id).querySelector("button.on"); return b ? b.getAttribute("data-v") : ""; }
  ["evGender", "evCat"].forEach(function (id) {
    $(id).addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      $(id).querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
    });
  });
  $("unitsToday").addEventListener("click", function (e) {
    var ev = e.target.closest("[data-eval]"); if (!ev) return;
    if (NX && $("tNav") && !$("tNav").hidden) return;   // المعلم بحسابه: يفتح قالب التقييم الجديد (صفحة «التقييمات»)
    e.stopPropagation(); $("evalOpen").click(); $("evName").value = ev.getAttribute("data-eval");
  }, true);
  // ربط موعد الكالندر بمجلس يدويًا: يُحفظ في الخادم بعنوان الموعد، فيسري على كل أسابيعه
  $("unitsToday").addEventListener("click", function (e) {
    var b = e.target.closest("[data-calink]"), sv = e.target.closest("[data-calink-save]"), cx = e.target.closest("[data-calink-cancel]");
    if (!b && !sv && !cx) return;
    e.stopPropagation();
    var li = e.target.closest("li"), box = li.querySelector(".calink-box"), title = li.querySelector("[data-calink]").getAttribute("data-calink");
    if (cx) { box.hidden = true; return; }
    if (b) {
      if (!box.hidden) { box.hidden = true; return; }
      box.innerHTML = '<label class="field">اختر المجلس<select><option value="">— اختر —</option>' + D.units.map(function (u) { return '<option value="' + esc(u.key) + '">' + esc(u.title) + " — " + esc(u.cat) + "</option>"; }).join("") + "</select></label>" +
        '<div class="actions"><button type="button" class="primary small" data-calink-save="1" disabled>حفظ الربط</button><button type="button" class="ghost small" data-calink-cancel="1">إلغاء</button></div><p class="note" role="status"></p>';
      var sel0 = box.querySelector("select"), sv0 = box.querySelector("[data-calink-save]");
      sel0.addEventListener("change", function () { sv0.disabled = !sel0.value; });
      box.hidden = false; return;
    }
    var key = box.querySelector("select").value, st = box.querySelector("[role=status]");
    if (!key) { st.textContent = "⚠ اختر المجلس أولًا."; return; }
    sv.disabled = true; st.textContent = "جارٍ الحفظ…";
    api("calLink", { title: title, unitKey: key }).then(function () {
      Object.keys(D.schedule || {}).forEach(function (k) { D.schedule[k].forEach(function (x) { if (x.title === title) x.unitKey = key; }); });
      renderUnits();
      load(D.month, unit ? unit.key : "");
    }).catch(function (err) { sv.disabled = false; st.textContent = "⚠ " + err.message; });
  });
  $("evalOpen").addEventListener("click", function () {
    if (unit) closeUnit();
    $("empty").hidden = true; $("form").hidden = true; $("evalForm").hidden = false;
    $("evDate").textContent = weekdayOf(dateKey) + " " + fmtDate(dateKey);
    $("evName").focus();
  });
  $("evBack").addEventListener("click", closeUnit);
  $("evSave").addEventListener("click", function () {
    var p = { month: D.month, date: dateKey, name: $("evName").value.trim(), gender: segVal("evGender"), age: $("evAge").value.trim(), category: segVal("evCat"), report: $("evReport").value.trim() };
    if (!p.name) return showMsg("⚠ اكتب اسم الطالب.", false);
    if (!p.gender) return showMsg("⚠ اختر نوع الطالب.", false);
    if (!p.category) return showMsg("⚠ اختر الفئة.", false);
    if (!p.report) return showMsg("⚠ اكتب تقرير التقييم.", false);
    var btn = $("evSave"); btn.disabled = true; btn.textContent = "جارٍ الحفظ…";
    api("addEval", p).then(function (r) {
      D.evals = D.evals || {}; D.evals[dateKey] = r.count;
      ["evName", "evAge", "evReport"].forEach(function (k) { $(k).value = ""; });
      ["evGender", "evCat"].forEach(function (id) { $(id).querySelectorAll("button").forEach(function (x) { x.classList.remove("on"); }); });
      closeUnit(); renderUnits();
      showMsg("✓ حُفظ تقييم " + p.name + "، وأُرسل إلى الإدارة.", true);
    }).catch(function (e) { showMsg("⚠ " + e.message, false); }).then(function () { btn.disabled = false; btn.textContent = "حفظ التقييم"; });
  });
  $("date").addEventListener("change", function () { setDate($("date").value); });
  document.querySelectorAll("[data-day]").forEach(function (b) {
    b.addEventListener("click", function () { setDate(b.getAttribute("data-day") === "today" ? D.today : yesterdayKey(D.today)); });
  });
  function setDate(k) {
    if (dateIdx(k) === -1) return;
    dateKey = k; $("date").value = k;
    renderDayChips(); renderUnits();
    if (unit) openUnit(unit);
  }
  $("statuses").addEventListener("click", function (e) {
    var b = e.target.closest("[data-st]"); if (!b) return;
    status = b.getAttribute("data-st");
    if (unit.type !== "group" && stMeta(status).minutes && !$("minutes").value) $("minutes").value = lastMinutes(unit.members[0], dateKey);
    renderStatuses(); updateBoxes(); resetSave(); $("sendBox").hidden = true;
  });
  $("members").addEventListener("change", function () { syncMemberInputs(); resetSave(); renderLastNote(); });
  $("members").addEventListener("input", resetSave);
  document.querySelectorAll("[data-min]").forEach(function (b) {
    b.addEventListener("click", function () { $("minutes").value = b.getAttribute("data-min"); resetSave(); });
  });
  ["rLevel", "rDiff"].forEach(function (id) {
    $(id).addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      segSet(id, b.getAttribute("data-v"));
      if (!saving && $("save").disabled && lastSaved) $("sendBox").hidden = true;
      resetSave();
    });
  });
  $("saveNoWa").addEventListener("click", function () { save(pendingOverwrite, true); });
  ["minutes", "rStudied", "rPerf", "rNotes", "rHome", "rInd", "rOther", "rVerses"].forEach(function (k) {
    $(k).addEventListener("input", function () { if (!saving && $("save").disabled && lastSaved) { $("sendBox").hidden = true; } resetSave(); });
  });
  $("save").addEventListener("click", function () { save(pendingOverwrite); });
  $("back").addEventListener("click", closeUnit);
  $("month").addEventListener("change", function () { dateKey = ""; unit = null; closeUnit(); load($("month").value); });
  $("refresh").addEventListener("click", function () {
    if (AD && !asTeacher) { loadOverview(true); return; }
    load(D ? D.month : "", unit ? unit.key : "");
  });
  $("theme").addEventListener("click", function () {
    var dark = document.documentElement.classList.toggle("ga-dark");
    try { localStorage.setItem("ga-theme", dark ? "dark" : "light"); } catch (e) {}
  });
  $("wa").addEventListener("click", function () {
    // نسخ النص أولًا ثم فتح واتساب بلا نص: الإيموجي تتلف إن مرّت في الرابط
    var t = waText();
    copyText(t).then(function (ok) {
      window.open("https://wa.me/" + (ok ? "" : "?text=" + encodeURIComponent(t)), "_blank", "noopener");
      var b = $("wa"), old = b.textContent;
      if (ok) b.textContent = "✓ نُسخ النص، الصقه في واتساب";
      setTimeout(function () { b.textContent = old; }, 4000);
    });
  });
  $("copy").addEventListener("click", function () {
    var t = waText();
    var done = function () { $("copy").textContent = "✓ نُسخ النص"; setTimeout(function () { $("copy").textContent = "نسخ نص التقرير"; }, 2000); };
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(done, function () { fallbackCopy(t); done(); });
    else { fallbackCopy(t); done(); }
  });
  function copyText(t) {
    return new Promise(function (res) {
      var fb = function () { fallbackCopy(t); res(true); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { res(true); }, fb);
      else fb();
    });
  }
  function fallbackCopy(t) {
    var a = document.createElement("textarea"); a.value = t; document.body.appendChild(a); a.select();
    try { document.execCommand("copy"); } catch (e) {}
    a.remove();
  }
  $("historyBtn").addEventListener("click", function () {
    $("historyBody").innerHTML = '<div class="note">جارٍ التحميل…</div>';
    api("history", { unitKey: unit.key }).then(function (res) {
      $("historyBody").innerHTML = res.reports.length ? res.reports.map(function (r) {
        return '<div class="hist-item"><b>' + esc(fmtDate(r.date)) + "</b> — " + esc(r.status) + reportHtml(r) + "</div>";
      }).join("") : '<div class="note">لا توجد تقارير سابقة.</div>';
    }).catch(function (e) { $("historyBody").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  });

  /* ---------------- صفحة المدير ---------------- */
  function money(n, usd) { n = Number(n) || 0; return n.toLocaleString("en-US", { maximumFractionDigits: usd ? 2 : 0 }) + (usd ? " $" : " ج"); }
  // مبلغ بالجنيه ومعه الدولار إن وُجد
  function both(egp, usd) { return money(egp) + (Number(usd) ? '<span class="usd">+ ' + money(usd, true) + "</span>" : ""); }
  function numf(n, d) { n = Number(n) || 0; return n.toLocaleString("en-US", { maximumFractionDigits: d || 0 }); }

  function showAdminHome(d) {
    AD = d; asTeacher = ""; D = null; unit = null;
    $("loading").hidden = true; $("gate").hidden = true; $("app").hidden = true; $("asBar").hidden = true;
    $("adminView").hidden = false; $("myStats").hidden = true; $("myStatsBtn").hidden = true;
    $("month").hidden = true;
    $("aMonth").innerHTML = d.months.map(function (m) { return "<option>" + esc(m) + "</option>"; }).join("");
    ROLE = d.role || ROLE || (d.admin ? "admin" : ""); PERMS = d.perms || PERMS;
    var roleLabel = ROLE_AR[ROLE] || "المدير";
    var userName = isSession() && d.user && d.user !== roleLabel ? d.user : "";
    if (NX) whoSet(userName, roleLabel);
    else $("who").textContent = userName ? userName + " · " + roleLabel : roleLabel;
    if (!canG("overview")) {   // منصب بلا إحصاءات: الرئيسية تعرض ما تسمح به صلاحياته فقط
      $("aLoading").hidden = true; $("aBody").hidden = false; $("aUpdated").textContent = "";
      if ($("aTodayCard")) $("aTodayCard").remove();
    } else if (OV) { renderOverview(); finLoad(finTab()); } else loadOverview(false);
    if (canG("money")) loadReady();
    loadAHome();
    srvCheck();
    navRestore(true);
  }

  // تنبيه للمدير إذا كانت ملفات الخادم المنشورة أقدم مما تحتاجه هذه الواجهة (فتفشل أزرار جديدة دون سبب ظاهر).
  // عند أي تغيير يحتاج ملفات خادم جديدة: اجعل API_BUILD_ في Api.gs وSERVER_NEED هنا بالتاريخ نفسه.
  var SERVER_NEED = "2026-12-16";
  function srvCheck() {
    if (srvCheck.done || window.PORTAL_DEMO || !(ROLE === "admin" || (AD && AD.admin)) || !window.PORTAL_API) return;
    srvCheck.done = true;
    fetch(window.PORTAL_API, { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      var m = /(\d{4}-\d{2}-\d{2})/.exec(String(j && j.build || ""));
      var box = $("aHome") || $("aSum");   // خارج الرئيسية لأن محتواها يُعاد بناؤه، فيبقى التنبيه ظاهرًا في كل التبويبات
      if (!m || m[1] >= SERVER_NEED || $("srvOld") || !box) return;
      box.insertAdjacentHTML("beforebegin", '<div id="srvOld" class="srv-old" role="status"><b>ملفات الخادم أقدم من الواجهة.</b> ' +
        "النسخة المنشورة " + esc(j.build) + "، والواجهة تحتاج نسخة " + SERVER_NEED + " أو أحدث. " +
        "الصق ملفات الخادم الجديدة في Apps Script وانشر New version، وإلا قد تفشل بعض الأزرار.</div>");
    }).catch(function () {});
  }

  function loadOverview(fresh) {
    // آخر نسخة محفوظة على الجهاز تظهر فورًا، ثم تُستبدل بقراءة الخادم
    var ck = "ov|" + ($("aMonth").value || ""), c = fresh ? null : viewCacheGet(ck);
    if (c && c.teachers) { OV = c; renderOverview(); $("aUpdated").textContent += " ⟳ جارٍ التحديث…"; }
    else { $("aLoading").hidden = false; $("aBody").hidden = true; }
    api("overview", { month: $("aMonth").value, fresh: !!fresh }).then(function (o) {
      OV = o; finReset(); viewCacheSet(ck, o); renderOverview(); finLoad(finTab());
    }).catch(function (e) { $("aLoading").hidden = true; if (c) $("aBody").hidden = false; showMsg("⚠ " + (e.message || e), false); });
  }

  function renderOverview() {
    var o = OV;
    $("aLoading").hidden = true; $("aBody").hidden = false;
    $("aUpdated").textContent = "آخر قراءة للأرقام: " + o.updated + (o.cached ? " (محفوظة مؤقتًا، اضغط «تحديث الأرقام» لقراءة جديدة)" : "");
    $("aMoneyMonth").textContent = o.month;
    document.querySelectorAll(".mLbl").forEach(function (x) { x.textContent = o.month; });
    function kpi(k, v, sub, cls) { return '<div class="kpi' + (cls ? " " + cls : "") + '"><div class="k">' + k + '</div><div class="v">' + v + "</div>" + (sub ? '<div class="s">' + sub + "</div>" : "") + "</div>"; }
    var r = o.money && o.money.report;
    var oth = r ? (r.wages || 0) + (r.ads || 0) + (r.other || 0) : 0;
    $("aMoney").innerHTML = r ? [
      kpi("مجموع الوارد", both(r.income, r.incomeUsd), "الدفعات المسجلة عن الشهر"),
      kpi("رواتب المعلمين", money(r.salaries + (r.bonus || 0)), r.bonus ? "منها حوافز " + money(r.bonus) : ""),
      kpi("مصروفات أخرى", money(oth), oth ? "عاملون " + money(r.wages || 0) + " — إعلانات " + money(r.ads || 0) + " — أخرى " + money(r.other || 0) : "لم تُسجَّل بعد"),
      kpi("المتبقي للأسر", both(r.familiesCredit, r.familiesCreditUsd), "مجالس مدفوعة لم تُعقد بعد"),
      kpi("صافي المال", money(r.net), (r.deductions ? "بعد إضافة خصومات العاملين " + money(r.deductions) + (r.incomeUsd ? " — " : "") : "") + (r.incomeUsd ? "بالجنيه فقط؛ الدولار: " + money((r.incomeUsd || 0) - (r.familiesCreditUsd || 0), true) : ""), "hl")
    ].join("") : '<div class="note">لا يوجد صف لهذا الشهر في «التقرير المالي».</div>';
    var fm = o.money && o.money.families;
    if (fm && fm.egp) {
      var e = fm.egp, d = fm.usd || {};
      $("aFamilies").innerHTML = [
        kpi("فواتير الشهر", both(e.invoices, d.invoices), (e.families + (d.families || 0)) + " أسرة" + (d.families ? " (منها " + d.families + " بالدولار)" : "")),
        kpi("المدفوع", both(e.paid, d.paid)),
        kpi("المتبقي على الأسر", both(e.due, d.due), "لم تدفع: " + (e.unpaid + (d.unpaid || 0)) + " — دفعت جزءًا: " + (e.partial + (d.partial || 0)), (e.due + (d.due || 0)) > 0 ? "warn" : ""),
        kpi("أرصدة مقدّمة للأسر", both(e.credit, d.credit))
      ].join("");
    } else {
      $("aFamilies").innerHTML = o.money && o.money.financialMonth ? '<div class="note">تحصيل الأسر يظهر للشهر المالي الحالي (' + esc(o.money.financialMonth) + ") فقط.</div>" : "";
    }

    // متابعة اليوم
    var withToday = o.teachers.filter(function (t) { return t.ok && t.today; });
    if (!o.isCurrent) $("aToday").innerHTML = '<div class="note">متابعة اليوم متاحة للشهر الحالي فقط.</div>';
    $("aTodayHead").textContent = "متابعة اليوم — " + o.todayWeekday;
    if (o.isCurrent) {
      var rows = withToday.filter(function (t) { return t.today.scheduled || t.today.extra; })
        .sort(function (a, b) { return (a.today.scheduled - a.today.recorded) < (b.today.scheduled - b.today.recorded) ? 1 : -1; });
      $("aToday").innerHTML = rows.length ? rows.map(function (t) {
        var left = t.today.scheduled - t.today.recorded;
        return '<div class="today-row"><div>' + pfTeacherLink(t.name) + ' <button type="button" class="link-btn" data-t="' + esc(t.name) + '">فتح الجدول</button>' +
          (t.onLeave ? '<span class="badge">إجازة</span>' : "") +
          (t.today.pending.length ? '<div class="pend">لم يُسجَّل: ' + esc(t.today.pending.join(" | ")) + "</div>" : "") +
          (t.today.extra ? '<div class="pend">وسجّل ' + t.today.extra + " مجلسًا خارج جدول اليوم</div>" : "") +
          '</div><div class="cnt ' + (left > 0 ? "no" : "ok") + '">' + t.today.recorded + " / " + t.today.scheduled + "</div></div>";
      }).join("") : '<div class="note">لا توجد مجالس مجدولة اليوم حسب «أيام الدرس» في الجداول.</div>';
    }

    renderStats(o); renderPay(o); renderExp();
    if ($("aHome")) renderAHome(false);
  }

  var CNT = ["done", "makeup", "absent", "pTeacher", "pStudent"];
  function cnt(t, k) { return t.counts ? (t.counts[k] || 0) : 0; }
  function badgesOf(t) { return (t.onLeave ? '<span class="badge">إجازة</span>' : "") + (t.stopAfter ? '<span class="badge warn">يتوقف بعد ' + esc(t.stopAfter) + "</span>" : ""); }
  function tBtn(t, attr) {
    return '<span class="t-cell">' + pfTeacherLink(t.name) + badgesOf(t) + ' <button type="button" class="link-btn" ' +
      attr + '="' + esc(t.name) + '">' + (attr === "data-t" ? "فتح الجدول" : "تفاصيل المجالس") + "</button></span>";
  }

  // الإحصاءات: لكل معلم عدد المجالس والساعات والتقييمات والحالات
  function renderStats(o) {
    var ok = o.teachers.filter(function (t) { return t.ok; });
    var tot = { s: 0, h: 0, e: 0 }; CNT.forEach(function (k) { tot[k] = 0; });
    $("sTable").querySelector("tbody").innerHTML = o.teachers.map(function (t) {
      if (!t.ok) return "<tr><td>" + tBtn(t, "data-t") + '</td><td colspan="9" class="note">⚠ ' + esc(t.error || "") + "</td></tr>";
      tot.s += t.sessions; tot.h += t.hours; tot.e += t.evaluations;
      CNT.forEach(function (k) { tot[k] += cnt(t, k); });
      var stale = o.isCurrent && t.lastRecord && daysBetween(t.lastRecord, o.today) > 5;
      return "<tr><td>" + tBtn(t, "data-st") + "</td><td>" + numf(t.sessions) + "</td><td>" + numf(t.hours, 2) + "</td><td>" + numf(t.evaluations) + "</td>" +
        CNT.map(function (k) { var v = cnt(t, k); return "<td" + (v && (k === "absent" || k === "pTeacher") ? ' class="warn-t"' : "") + ">" + (v || "—") + "</td>"; }).join("") +
        "<td>" + (t.lastRecord ? (stale ? '<span class="badge warn">' : "") + esc(fmtDate(t.lastRecord)) + (stale ? "</span>" : "") : "—") + "</td></tr>";
    }).join("");
    $("sTable").querySelector("tfoot").innerHTML = "<tr><td>الإجمالي</td><td>" + numf(tot.s) + "</td><td>" + numf(tot.h, 2) + "</td><td>" + numf(tot.e) + "</td>" +
      CNT.map(function (k) { return "<td>" + numf(tot[k]) + "</td>"; }).join("") + "<td></td></tr>";
    var planned = tot.done + tot.makeup + tot.absent + tot.pTeacher + tot.pStudent;
    $("sKpis").innerHTML = [
      kpi("ساعات التدريس", numf(tot.h, 1), sessionsWord(tot.s) + " لدى " + ok.length + " معلمًا"),
      kpi("التقييمات", numf(tot.e)),
      kpi("نسبة انعقاد المجالس", planned ? Math.round((tot.done + tot.makeup) * 100 / planned) + "%" : "—", "من المجالس المسجَّلة بأي حالة"),
      kpi("غياب دون تنبيه", numf(tot.absent), "", tot.absent ? "warn" : ""),
      kpi("تأجيل من المعلم", numf(tot.pTeacher), "", tot.pTeacher ? "warn" : ""),
      kpi("تأجيل من الطالب", numf(tot.pStudent))
    ].join("");
  }

  // الرواتب: تفصيل أجر كل معلم وحافز الإنترنت، مع علامة القبض والحافز الإضافي والخصم
  function salOf(o, name) {
    var x = SAL && SAL.month === o.month && SAL.rows[name];
    return x || { paid: false, paidDate: "", extra: 0, deduct: 0, note: "" };
  }
  // الدورات التي اكتملت في هذا الشهر (Courses.gs): مستحقها يُضاف إلى الصافي
  function crsOf(o, name) { return (SAL && SAL.month === o.month && SAL.courses && SAL.courses[name]) || []; }
  function crsSum(o, name) { return crsOf(o, name).reduce(function (a, c) { return a + (Number(c.amount) || 0); }, 0); }
  function netOf(o, t) { var x = salOf(o, t.name); return Math.round((t.salary + crsSum(o, t.name) + (x.extra || 0) - (x.deduct || 0)) * 100) / 100; }
  // الرواتب والمصروفات والتقرير المالي لا تُحمَّل مع الفتح العام: تُطلب عند فتح تبويب «الرواتب» (الأربعة) أو «المالية» (التقرير فقط).
  // كل جزء له حالته وخطؤه داخل قسمه، ولا تظهر أرقام افتراضية على أنها مؤكدة قبل وصولها.
  var FIN = { m: "", sal: "", exp: "", crs: "", rep: "", err: {}, warn: "" };   // "" لم يُطلب، load جارٍ، ok وصل، err تعذّر
  function finTab() { var on = document.querySelector("[data-atab].on"); return on ? on.getAttribute("data-atab") : ""; }
  function finReset() { SAL = null; EXP = null; CRS = null; FIN = { m: OV ? OV.month : "", sal: "", exp: "", crs: "", rep: "", err: {}, warn: "" }; }
  function finLoad(tab) {
    var o = OV; if (!o || (tab !== "pay" && tab !== "money")) return;
    if (FIN.m !== o.month) finReset();
    var need = tab === "pay" ? ["sal", "exp", "rep", "crs"] : ["rep"];
    need.forEach(function (k) { if (FIN[k] === "" || FIN[k] === "err") finStart(k, o.month); });
    finStatus();
  }
  function finStart(k, month) {
    FIN[k] = "load"; delete FIN.err[k]; if (k === "rep") FIN.warn = "";
    var live = function () { return OV && OV.month === month && FIN.m === month; };
    var fail = function (e) { if (!live()) return; FIN[k] = "err"; FIN.err[k] = (e && e.message) || String(e); finStatus(); if (k === "sal") { renderOverview(); } if (k === "exp") renderExp(); };
    if (k === "sal") api("salList", { month: month }).then(function (res) { if (!live()) return; SAL = res; FIN.sal = "ok"; renderOverview(); finStatus(); }, fail);
    else if (k === "exp") api("expList", { month: month }).then(function (res) { if (!live()) return; EXP = res; FIN.exp = "ok"; renderExp(); finStatus(); }, fail);
    else if (k === "rep") api("repGet", { month: month, relink: true }).then(function (res) {
      if (!live()) return;
      FIN.rep = "ok"; if (res.warning) FIN.warn = res.warning;
      if (res.report) { OV.money.report = res.report; renderOverview(); }
      finStatus();
    }, fail);
    else if (k === "crs") loadCrs(month);
  }
  // سطر الحالة فوق جدول الرواتب وفوق الملخص المالي، وتعتيم الأرقام التي لم تُؤكَّد بعد
  function finStatus() {
    var retry = function (k) { return ' <button type="button" class="ghost small" data-finretry="' + k + '">إعادة المحاولة</button>'; };
    var p = $("pState"), m = $("mState"), tab = finTab(), html = "";
    if (FIN.sal === "load") html = "⟳ جارٍ تحميل القبض والحوافز والخصومات… الصافي والمقبوض يظهران بعد وصولها.";
    else if (FIN.sal === "err") html = "⚠ تعذّر تحميل القبض والحوافز والخصومات (" + esc(FIN.err.sal) + ")." + retry("sal");
    if (p) { p.innerHTML = html; p.hidden = !html; }
    var h2 = "";
    if (FIN.rep === "load") h2 = "⟳ جارٍ مطابقة أرقام الرواتب والمصروفات في «التقرير المالي»… الأرقام المعروضة من آخر قراءة.";
    else if (FIN.rep === "err") h2 = "⚠ تعذّرت مطابقة أرقام الرواتب والمصروفات (" + esc(FIN.err.rep) + ")؛ الأرقام المعروضة من آخر قراءة وقد لا تشمل آخر تعديل." + retry("rep");
    else if (FIN.warn) h2 = "⚠ " + esc(FIN.warn);
    if (m) { m.innerHTML = h2; m.hidden = !h2; }
    if ($("aMoney")) $("aMoney").classList.toggle("unconfirmed", FIN.rep === "load" || FIN.rep === "err");
    if ($("xKpis")) $("xKpis").classList.toggle("unconfirmed", FIN.rep === "load" || FIN.rep === "err");
    var pm = $("pMState"); if (pm) { pm.innerHTML = tab === "pay" ? h2 : ""; pm.hidden = !(tab === "pay" && h2); }
  }
  (function finUi() {
    document.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-finretry]"); if (!b || !OV) return;
      finStart(b.getAttribute("data-finretry"), OV.month); finStatus();
    });
    if ($("pKpis")) $("pKpis").insertAdjacentHTML("beforebegin", '<div class="note fin-state" id="pState" hidden></div><div class="note fin-state" id="pMState" hidden></div>');
    if ($("aMoney")) $("aMoney").insertAdjacentHTML("beforebegin", '<div class="note fin-state" id="mState" hidden></div>');
    var st = document.createElement("style");
    st.textContent = ".fin-state{margin:6px 0;color:var(--muted)}.unconfirmed .kpi{opacity:.55}.unconfirmed .kpi .v{filter:blur(.4px)}";
    document.head.appendChild(st);
  })();
  // تحديث أرقام «التقرير المالي» بعد أي حفظ (الحافز والخصم والمصروفات تدخل فيه)
  function refreshRep() {
    var month = OV && OV.month; if (!month) return;
    api("repGet", { month: month }).then(function (res) {
      if (!OV || OV.month !== month || !res.report) return;
      OV.money.report = res.report; renderOverview();
    }).catch(function () {});
  }
  function renderPay(o) {
    var f = $("pFilter").value, ok = o.teachers.filter(function (t) { return t.ok; });
    var got = ok.filter(function (t) { return t.bonus > 0; });
    var rows = ok.filter(function (t) {
      var p = salOf(o, t.name).paid;
      return f === "all" || (f === "yes" ? t.bonus > 0 : f === "no" ? !(t.bonus > 0) : f === "paid" ? p : !p);
    });
    var ready = SAL && SAL.month === o.month;
    // رأس الجدول يُبنى هنا بنفس ترتيب خلايا الصفوف حتى لا يختلف عنها مهما كانت نسخة index.html المخزّنة في المتصفح
    var th = $("pTable").querySelector("thead tr");
    if (th && th.getAttribute("data-v") !== "3") {
      th.setAttribute("data-v", "3");
      th.innerHTML = ["المعلم", "قبض", "المجالس", "الساعات", "التقييمات", "الأجر قبل الحافز", "حافز الإنترنت", "إجمالي الأجر", "الدورات", "حافز إضافي", "خصم", "الصافي", "السبب", "ملاحظة"].map(function (h) { return "<th>" + h + "</th>"; }).join("");
    }
    var focused = document.activeElement && $("pTable").contains(document.activeElement);
    if (!focused) $("pTable").querySelector("tbody").innerHTML = rows.map(function (t) {
      var x = salOf(o, t.name);
      var note = t.bonus > 0 ? '<span class="badge">✓ حصل على الحافز</span>'
        : (t.bonusLimit ? '<span class="badge warn">ينقصه ' + sessionsWord(Math.max(t.bonusLimit - t.sessions, 0)) + "</span>" : "—");
      var dis = ready ? "" : " disabled";
      return '<tr data-sal="' + esc(t.name) + '"' + (x.paid ? ' class="sal-paid-row"' : "") + "><td>" + tBtn(t, "data-st") + "</td>" +
        '<td><label class="sal-chk"><input type="checkbox" data-sf="paid" aria-label="قبض ' + esc(t.name) + '"' + (x.paid ? " checked" : "") + dis + ">" +
        '<span class="sal-date">' + (x.paid && x.paidDate ? esc(fmtDate(x.paidDate)) : "") + "</span></label></td>" +
        "<td>" + numf(t.sessions) + "</td><td>" + numf(t.hours, 2) + "</td><td>" + numf(t.evaluations) + "</td><td>" +
        money(t.beforeBonus) + "</td><td>" + (t.bonus ? money(t.bonus) : "—") + "</td><td><b>" + money(t.salary) + "</b></td>" +
        "<td>" + (!ready ? "…" : crsOf(o, t.name).length ? '<span title="' + esc(crsOf(o, t.name).map(function (c) { return c.title + ": " + c.total + " × " + c.rate; }).join("، ")) + '">' + money(crsSum(o, t.name)) + "</span>" : "—") + "</td>" +
        '<td><span class="sal-wrap plus" title="حافز إضافي"><b>+</b><input class="sal-in" data-sf="extra" inputmode="decimal" placeholder="حافز" value="' + (x.extra || "") + '" aria-label="حافز إضافي ' + esc(t.name) + '"' + dis + "></span></td>" +
        '<td><span class="sal-wrap minus" title="خصم"><b>−</b><input class="sal-in" data-sf="deduct" inputmode="decimal" placeholder="خصم" value="' + (x.deduct || "") + '" aria-label="خصم ' + esc(t.name) + '"' + dis + "></span></td>" +
        '<td data-net><b>' + (ready ? money(netOf(o, t)) : "…") + "</b></td>" +
        '<td><input class="sal-note" data-sf="note" maxlength="200" placeholder="اختياري" value="' + esc(x.note || "") + '" aria-label="سبب ' + esc(t.name) + '"' + dis + "></td><td>" + note + "</td></tr>";
    }).join("") || '<tr><td colspan="14" class="note">لا يوجد معلمون في هذا التصنيف.</td></tr>';
    payTotals(o, rows, ok, got);
  }
  function payTotals(o, rows, ok, got) {
    var tot = { s: 0, h: 0, e: 0, a: 0, b: 0, p: 0, c: 0, x: 0, d: 0, n: 0 };
    rows.forEach(function (t) {
      var x = salOf(o, t.name);
      tot.s += t.sessions; tot.h += t.hours; tot.e += t.evaluations; tot.a += t.beforeBonus || 0; tot.b += t.bonus; tot.p += t.salary;
      tot.c += crsSum(o, t.name); tot.x += x.extra || 0; tot.d += x.deduct || 0; tot.n += netOf(o, t);
    });
    var sr = SAL && SAL.month === o.month;
    $("pTable").querySelector("tfoot").innerHTML = "<tr><td>الإجمالي (" + rows.length + ")</td><td></td><td>" + numf(tot.s) + "</td><td>" + numf(tot.h, 2) + "</td><td>" + numf(tot.e) + "</td><td>" +
      money(tot.a) + "</td><td>" + money(tot.b) + "</td><td>" + money(tot.p) + "</td><td>" + (!sr ? "…" : tot.c ? money(tot.c) : "") + "</td><td>" + (!sr ? "…" : tot.x ? money(tot.x) : "") + "</td><td>" + (!sr ? "…" : tot.d ? money(tot.d) : "") + "</td><td>" + (sr ? money(tot.n) : "…") + "</td><td></td><td></td></tr>";
    var all = ok.reduce(function (a, t) { return a + netOf(o, t); }, 0), bon = got.reduce(function (a, t) { return a + t.bonus; }, 0);
    var paidList = ok.filter(function (t) { return salOf(o, t.name).paid; });
    var paidSum = paidList.reduce(function (a, t) { return a + netOf(o, t); }, 0);
    var hrs = ok.reduce(function (a, t) { return a + t.hours; }, 0), gross = ok.reduce(function (a, t) { return a + t.salary; }, 0);
    $("pKpis").innerHTML = [
      sr ? kpi("إجمالي الرواتب (الصافي)", money(all), ok.length + " معلمًا") : kpi("إجمالي الرواتب (الصافي)", "…", FIN.sal === "err" ? "تعذّر التحميل" : "جارٍ التحميل"),
      sr ? kpi("المقبوض", paidList.length + " من " + ok.length, "مجموعه " + money(paidSum) + " — المتبقي " + money(all - paidSum), paidList.length < ok.length ? "warn" : "") : kpi("المقبوض", "…", FIN.sal === "err" ? "تعذّر التحميل" : "جارٍ التحميل"),
      kpi("حافز الإنترنت", got.length + " من " + ok.length, "مجموعه " + money(bon)),
      kpi("متوسط أجر الساعة", money(hrs ? (gross - bon) / hrs : 0), "دون الحافز")
    ].join("");
  }
  /* ---------- المصروفات ورواتب الموظفين غير المدرسين (تحت جدول الرواتب) ---------- */
  var X_KINDS = [["موظف", "راتب موظف"], ["إعلانات", "إعلانات"], ["اشتراكات وخدمات", "اشتراكات وخدمات"], ["مصاريف أخرى", "مصاريف أخرى"]];
  var xEdit = "", xBusy = false;
  function prevMonthLbl(l) {
    var p = String(l || "").trim().split(/\s+/), i = MONTHS_AR.indexOf(p[0]), y = Number(p[1]);
    if (i < 0 || !y) return "";
    i--; if (i < 0) { i = 11; y--; }
    return MONTHS_AR[i] + " " + y;
  }
  (function buildExp() {
    var host = $("pTable") && $("pTable").closest("section"); if (!host) return;
    host.insertAdjacentHTML("afterend",
      '<section class="card" id="xCard"><h2>المصروفات ورواتب الموظفين — <span class="mLbl"></span></h2>' +
      '<div class="cards" id="xKpis"></div><div id="xList"><div class="note">جارٍ التحميل…</div></div>' +
      '<div class="chk-h" id="xFormH" style="font-weight:700;margin:12px 0 4px">إضافة بند</div>' +
      '<div class="row2"><div class="field"><label for="xKind">البند</label><select id="xKind" class="date-sel">' + X_KINDS.map(function (k) { return '<option value="' + k[0] + '">' + k[1] + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label for="xName" id="xNameL">اسم الموظف</label><input id="xName" maxlength="120" autocomplete="off" placeholder="مثال: أ. سارة (سكرتارية)"></div></div>' +
      '<div class="row2"><div class="field"><label for="xAmt" id="xAmtL">الراتب</label><input id="xAmt" inputmode="decimal" placeholder="0"></div>' +
      '<div class="field" id="xDedWrap"><label for="xDed">خصم على الموظف (اختياري)</label><input id="xDed" inputmode="decimal" placeholder="0"></div></div>' +
      '<div class="field"><label for="xNote">ملاحظة (اختياري)</label><input id="xNote" maxlength="200" placeholder="مثال: عن شهر كامل، أو سبب الخصم"></div>' +
      '<div class="actions"><button type="button" class="primary" id="xSave">إضافة</button><button type="button" class="ghost" id="xCancel" hidden>إلغاء التعديل</button>' +
      '<button type="button" class="ghost" id="xCopy">نسخ موظفي الشهر السابق</button></div>' +
      '<div class="note">كل بند يُحفظ فور الضغط في تبويب «مصروفات البورتال» بالشيت الرئيسي، وتُجمع أرقامه تلقائيًا في «التقرير المالي»: رواتب الموظفين في «أجور العاملين»، والإعلانات في «إعلانات»، والاشتراكات والخدمات والمصاريف الأخرى في «مصاريف أخرى»، وخصم الموظفين في «خصومات العاملين». وكل إضافة أو تعديل أو حذف يُسجَّل في «سجل تعديل المصروفات».</div></section>' +
      '<style>#xCard .xrow{display:grid;grid-template-columns:minmax(0,1.4fr) 90px 80px auto;gap:6px;align-items:center;padding:6px 0;border-top:1px dashed var(--line);font-size:14px}' +
      '#xCard .xrow small{color:var(--muted)}#xCard .xh{font-weight:700;margin:10px 0 2px}#xCard .xrow b{font-variant-numeric:tabular-nums}#xCard input,#xCard select{width:100%;box-sizing:border-box}' +
      '#xCard .row2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}</style>');
    function kindUi() {
      var emp = $("xKind").value === "موظف";
      $("xNameL").textContent = emp ? "اسم الموظف" : "وصف المصروف";
      $("xName").placeholder = emp ? "مثال: أ. سارة (سكرتارية)" : "مثال: إعلان فيسبوك، أو اشتراك الدومين";
      $("xAmtL").textContent = emp ? "الراتب" : "المبلغ";
      $("xDedWrap").hidden = !emp;
    }
    $("xKind").addEventListener("change", kindUi); kindUi();
    function reset() { xEdit = ""; $("xName").value = ""; $("xAmt").value = ""; $("xDed").value = ""; $("xNote").value = ""; $("xSave").textContent = "إضافة"; $("xCancel").hidden = true; $("xFormH").textContent = "إضافة بند"; $("xKind").disabled = false; kindUi(); }
    $("xCancel").addEventListener("click", reset);
    function done(res) {
      xBusy = false; $("xSave").disabled = false;
      if (res && res.warning) showMsg("⚠ " + res.warning, false);
      reset();
      api("expList", { month: OV.month }).then(function (r) { EXP = r; renderExp(); refreshRep(); });
    }
    function fail(e) { xBusy = false; $("xSave").disabled = false; $("xSave").textContent = xEdit ? "حفظ التعديل" : "إضافة"; showMsg("⚠ " + (e.message || e), false); }
    $("xSave").addEventListener("click", function () {
      if (xBusy || !OV) return;
      var body = { month: OV.month, id: xEdit, kind: $("xKind").value, name: $("xName").value, amount: $("xAmt").value, deduct: $("xDed").value, note: $("xNote").value };
      xBusy = true; $("xSave").disabled = true; $("xSave").textContent = "جارٍ الحفظ…";
      api("expSave", body).then(done).catch(fail);
    });
    $("xCopy").addEventListener("click", function () {
      if (xBusy || !OV) return;
      var prev = prevMonthLbl(OV.month);
      if (!prev) return showMsg("تعذّر تحديد الشهر السابق.", false);
      if (!gaOk("نسخ موظفي «" + prev + "» ورواتبهم إلى «" + OV.month + "» (دون تكرار من سُجّل منهم)؟")) return;
      xBusy = true; $("xCopy").disabled = true;
      api("expCopyPrev", { month: OV.month, prev: prev }).then(function (res) { $("xCopy").disabled = false; showMsg("✓ نُسخ " + res.copied + " موظف من " + prev + ".", true); done(res); })
        .catch(function (e) { $("xCopy").disabled = false; fail(e); });
    });
    $("xList").addEventListener("click", function (e) {
      var b = e.target.closest("[data-xe],[data-xd]"); if (!b || !EXP) return;
      var id = b.getAttribute("data-xe") || b.getAttribute("data-xd");
      var x = EXP.rows.filter(function (r) { return r.id === id; })[0]; if (!x) return;
      if (b.hasAttribute("data-xd")) {
        if (xBusy || !gaOk("حذف «" + x.name + "» (" + x.kind + ")؟ يبقى أثره في «سجل تعديل المصروفات».")) return;
        xBusy = true;
        api("expDelete", { month: OV.month, id: id }).then(done).catch(fail);
        return;
      }
      xEdit = id; $("xKind").value = x.kind; $("xKind").disabled = true; kindUi();
      $("xName").value = x.name; $("xAmt").value = x.amount || ""; $("xDed").value = x.deduct || ""; $("xNote").value = x.note || "";
      $("xSave").textContent = "حفظ التعديل"; $("xCancel").hidden = false; $("xFormH").textContent = "تعديل بند";
      $("xName").scrollIntoView({ behavior: "smooth", block: "center" });
    });
  })();
  /* ---------- رسوم الدورات: إيراد في «مجموع الوارد» دون رصيد الأسرة أو فواتيرها ---------- */
  var CRS = null, crsEdit = "", crsBusy = false, crsFam = null;
  (function buildCrs() {
    var host = $("xCard"); if (!host) return;
    host.insertAdjacentHTML("afterend",
      '<section class="card" id="crsCard"><h2>رسوم الدورات — <span class="mLbl"></span></h2>' +
      '<div class="note">رسوم دورة تدفعها الأسرة مقدمًا (مثل «النحو للمبتدئين»). تدخل في «مجموع الوارد» بالتقرير المالي لهذا الشهر، ولا تظهر في رصيد الأسرة ولا فواتيرها.</div>' +
      '<div class="cards" id="crKpis"></div><div id="crList"><div class="note">جارٍ التحميل…</div></div>' +
      '<div class="chk-h" id="crFormH" style="font-weight:700;margin:12px 0 4px">إضافة رسم</div>' +
      '<div class="field"><label for="crQ">الأسرة (بالاسم أو المعرّف أو اسم طالب)</label><input id="crQ" type="search" autocomplete="off" placeholder="ابحث عن الأسرة"></div>' +
      '<div id="crRes"></div><div class="note" id="crPicked" hidden></div>' +
      '<div class="row2"><div class="field"><label for="crCourse">الدورة / الطالب</label><input id="crCourse" maxlength="150" placeholder="مثال: النحو للمبتدئين - هنا محمد"></div>' +
      '<div class="field"><label for="crAmt">المبلغ</label><input id="crAmt" inputmode="decimal" placeholder="0"></div></div>' +
      '<div class="field"><label for="crNote">ملاحظة (اختياري)</label><input id="crNote" maxlength="200"></div>' +
      '<div class="actions"><button type="button" class="primary" id="crSave">إضافة</button><button type="button" class="ghost" id="crCancel" hidden>إلغاء التعديل</button></div>' +
      '<div class="note">يُحفظ فور الضغط في تبويب «رسوم الدورات» بالشيت الرئيسي، وكل إضافة أو تعديل أو حذف يُسجَّل في «سجل تعديل رسوم الدورات».</div></section>' +
      '<style>#crsCard .xrow{display:grid;grid-template-columns:minmax(0,1.4fr) 90px auto;gap:6px;align-items:center;padding:6px 0;border-top:1px dashed var(--line);font-size:14px}' +
      '#crsCard .xrow small{color:var(--muted)}#crsCard input{width:100%;box-sizing:border-box}#crsCard .row2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}</style>');
    function crReset() { crsEdit = ""; crsFam = null; $("crPicked").hidden = true; $("crQ").value = ""; $("crCourse").value = ""; $("crAmt").value = ""; $("crNote").value = ""; $("crSave").textContent = "إضافة"; $("crCancel").hidden = true; $("crFormH").textContent = "إضافة رسم"; }
    function crDone() { crsBusy = false; $("crSave").disabled = false; crReset(); loadCrs(OV.month); refreshRep(); }
    function crFail(e) { crsBusy = false; $("crSave").disabled = false; $("crSave").textContent = crsEdit ? "حفظ التعديل" : "إضافة"; showMsg("⚠ " + (e.message || e), false); }
    $("crCancel").addEventListener("click", crReset);
    $("crQ").addEventListener("input", function () {
      var q = norm($("crQ").value), box = $("crRes");
      if (!q) { box.innerHTML = ""; return; }
      if (!STU) { box.innerHTML = '<div class="note">جارٍ تحميل الأسر…</div>'; loadStu(false, function () { $("crQ").dispatchEvent(new Event("input")); }); return; }
      var w = q.split(" ");
      var hits = STU.families.filter(function (f) { return w.every(function (x) { return f._k.indexOf(x) !== -1; }); }).slice(0, 8);
      box.innerHTML = hits.length ? hits.map(function (f) {
        return '<div class="inv-family-row" data-cf="' + esc(f.id) + '"><span class="inv-fname"><b>' + esc(f.name) + "</b><br><small>" + esc(f.id) + (f.kids ? " — " + esc(f.kids) : "") + "</small></span></div>";
      }).join("") : '<div class="note">لا توجد أسرة بهذا الاسم.</div>';
    });
    $("crRes").addEventListener("click", function (e) {
      var r = e.target.closest("[data-cf]"); if (!r || !STU) return;
      crsFam = STU.families.filter(function (f) { return f.id === r.getAttribute("data-cf"); })[0]; if (!crsFam) return;
      $("crRes").innerHTML = ""; $("crQ").value = "";
      $("crPicked").innerHTML = "✓ <b>" + esc(crsFam.name) + "</b> — " + esc(crsFam.id) + (crsFam.kids ? "<br>" + esc(crsFam.kids) : ""); $("crPicked").hidden = false;
    });
    $("crSave").addEventListener("click", function () {
      if (crsBusy || !OV) return;
      if (!crsFam) return showMsg("⚠ اختر الأسرة أولًا.", false);
      var body = { month: OV.month, id: crsEdit, family: crsFam.id, course: $("crCourse").value, amount: $("crAmt").value, note: $("crNote").value };
      crsBusy = true; $("crSave").disabled = true; $("crSave").textContent = "جارٍ الحفظ…";
      api("crsSave", body).then(function (res) { if (res && res.warning) showMsg("⚠ " + res.warning, false); crDone(); }).catch(crFail);
    });
    $("crList").addEventListener("click", function (e) {
      var b = e.target.closest("[data-ce],[data-cd]"); if (!b || !CRS) return;
      var id = b.getAttribute("data-ce") || b.getAttribute("data-cd");
      var x = CRS.rows.filter(function (r) { return r.id === id; })[0]; if (!x) return;
      if (b.hasAttribute("data-cd")) {
        if (crsBusy || !gaOk("حذف رسم «" + x.course + "» (" + money(x.amount) + ")؟ يبقى أثره في «سجل تعديل رسوم الدورات».")) return;
        crsBusy = true;
        api("crsDelete", { month: OV.month, id: id }).then(crDone).catch(crFail);
        return;
      }
      crsEdit = id; crsFam = { id: x.family, name: x.familyName || x.family, kids: "" };
      $("crPicked").innerHTML = "✓ <b>" + esc(crsFam.name) + "</b> — " + esc(crsFam.id); $("crPicked").hidden = false;
      $("crCourse").value = x.course; $("crAmt").value = x.amount || ""; $("crNote").value = x.note || "";
      $("crSave").textContent = "حفظ التعديل"; $("crCancel").hidden = false; $("crFormH").textContent = "تعديل رسم";
      $("crCourse").scrollIntoView({ behavior: "smooth", block: "center" });
    });
  })();
  function loadCrs(month) {
    if (!$("crsCard")) return;
    FIN.crs = "load";
    api("crsList", { month: month }).then(function (r) {
      if (!OV || OV.month !== month) return;
      CRS = r; FIN.crs = "ok"; renderCrs();
    }).catch(function (e) {
      if (!OV || OV.month !== month) return;
      FIN.crs = "err"; FIN.err.crs = (e && e.message) || String(e);
      $("crList").innerHTML = '<div class="note">⚠ تعذّر تحميل رسوم الدورات (' + esc(e.message || e) + ') <button type="button" class="ghost small" data-finretry="crs">إعادة المحاولة</button></div>';
    });
  }
  function renderCrs() {
    if (!$("crsCard") || !CRS || !OV || CRS.month !== OV.month) return;
    $("crKpis").innerHTML = kpi("رسوم الدورات", money(CRS.total), CRS.rows.length + " رسم", "hl");
    $("crList").innerHTML = CRS.rows.length ? CRS.rows.map(function (x) {
      return '<div class="xrow"><span><b>' + esc(x.course) + "</b><br><small>" + esc(x.familyName || x.family) + " — " + esc(x.family) + (x.note ? " — " + esc(x.note) : "") + "</small></span><b>" + money(x.amount) + "</b>" +
        '<span><button type="button" class="ghost small" data-ce="' + esc(x.id) + '">تعديل</button> <button type="button" class="ghost small btn-danger" data-cd="' + esc(x.id) + '">حذف</button></span></div>';
    }).join("") : '<div class="note">لا توجد رسوم دورات في هذا الشهر.</div>';
  }
  function renderExp() {
    if (!$("xCard") || !OV) return;
    var ex = EXP && EXP.month === OV.month ? EXP : null;
    if (!ex) {
      $("xList").innerHTML = FIN.exp === "err" ? '<div class="note">⚠ تعذّر تحميل المصروفات (' + esc(FIN.err.exp) + ') <button type="button" class="ghost small" data-finretry="exp">إعادة المحاولة</button></div>' : '<div class="note">' + (FIN.exp === "load" ? "⟳ " : "") + "جارٍ التحميل…</div>";
      $("xKpis").innerHTML = ""; return;
    }
    var sum = {}, ded = 0;
    ex.rows.forEach(function (r) { sum[r.kind] = (sum[r.kind] || 0) + r.amount; if (r.kind === "موظف") ded += r.deduct; });
    var b = ex.base || {}, r0 = OV.money && OV.money.report;
    $("xKpis").innerHTML = [
      kpi("أجور العاملين", money((sum["موظف"] || 0) + (b.wages || 0)), ded ? "خصم الموظفين " + money(ded) : ""),
      kpi("إعلانات", money((sum["إعلانات"] || 0) + (b.ads || 0))),
      kpi("اشتراكات وخدمات ومصاريف أخرى", money((sum["اشتراكات وخدمات"] || 0) + (sum["مصاريف أخرى"] || 0) + (b.other || 0))),
      kpi("إجمالي المصروفات", r0 && FIN.rep === "ok" ? money(r0.expenses) : "…", FIN.rep === "err" ? "تعذّرت المطابقة" : FIN.rep === "load" ? "جارٍ التحديث" : "رواتب المعلمين وحوافزهم وما سبق", "hl")
    ].join("");
    var h = "";
    X_KINDS.forEach(function (k) {
      var rows = ex.rows.filter(function (r) { return r.kind === k[0]; });
      if (!rows.length) return;
      h += '<div class="xh">' + esc(k[1]) + " — " + money(sum[k[0]] || 0) + "</div>";
      h += rows.map(function (r) {
        return '<div class="xrow"><span><b>' + esc(r.name) + "</b>" + (r.note ? "<br><small>" + esc(r.note) + "</small>" : "") + "</span><b>" + money(r.amount) + "</b><span>" +
          (r.deduct ? '<span class="badge warn">خصم ' + money(r.deduct) + "</span>" : "") + '</span><span style="white-space:nowrap"><button type="button" class="ghost small" data-xe="' + esc(r.id) + '" aria-label="تعديل">✏️</button> <button type="button" class="ghost small btn-danger" data-xd="' + esc(r.id) + '" aria-label="حذف">🗑</button></span></div>';
      }).join("");
    });
    var prior = [];
    if (b.wages) prior.push("أجور العاملين " + money(b.wages)); if (b.ads) prior.push("إعلانات " + money(b.ads)); if (b.other) prior.push("مصاريف أخرى " + money(b.other)); if (b.deduct) prior.push("خصومات العاملين " + money(b.deduct)); if (b.bonus) prior.push("حوافز المعلمين " + money(b.bonus));
    if (prior.length) h += '<div class="note" style="margin-top:8px">في «التقرير المالي» أرقام مكتوبة سابقًا غير مفصّلة لهذا الشهر وتبقى داخلة في الإجمالي كما هي: ' + prior.join("، ") + ".</div>";
    $("xList").innerHTML = h || '<div class="note">لا توجد بنود مسجَّلة لهذا الشهر. أضف أول بند من النموذج أدناه.</div>';
  }
  // حفظ صف معلم في صرف الرواتب عند أي تغيير
  var salTimers = {};
  function salSaveRow(tr) {
    var name = tr.getAttribute("data-sal"), o = OV;
    function v(k) { return tr.querySelector('[data-sf="' + k + '"]'); }
    var prev = salOf(o, name), body = { month: o.month, teacher: name, paid: v("paid").checked, extra: v("extra").value, deduct: v("deduct").value, note: v("note").value };
    tr.classList.add("sal-saving");
    api("salSave", body).then(function (res) {
      tr.classList.remove("sal-saving");
      if (!SAL || SAL.month !== o.month) return;
      SAL.rows[name] = res.saved;
      tr.classList.toggle("sal-paid-row", res.saved.paid);
      tr.querySelector(".sal-date").textContent = res.saved.paid && res.saved.paidDate ? fmtDate(res.saved.paidDate) : "";
      var t = o.teachers.filter(function (x) { return x.name === name; })[0];
      if (t) tr.querySelector("[data-net]").innerHTML = "<b>" + money(netOf(o, t)) + "</b>";
      var f = $("pFilter").value, ok = o.teachers.filter(function (t2) { return t2.ok; });
      var rows = ok.filter(function (t2) { var p = salOf(o, t2.name).paid; return f === "all" || (f === "yes" ? t2.bonus > 0 : f === "no" ? !(t2.bonus > 0) : f === "paid" ? p : !p); });
      payTotals(o, rows, ok, ok.filter(function (t2) { return t2.bonus > 0; }));
      if (res.warning) showMsg("⚠ " + res.warning, false);
      clearTimeout(salTimers.m); salTimers.m = setTimeout(refreshRep, 400);
    }).catch(function (e) {
      tr.classList.remove("sal-saving");
      showMsg("⚠ لم يُحفظ تعديل " + name + ": " + (e.message || e), false);
      v("paid").checked = prev.paid; v("extra").value = prev.extra || ""; v("deduct").value = prev.deduct || ""; v("note").value = prev.note || "";
    });
  }
  (function wirePay() {
    var tb = $("pTable"); if (!tb) return;
    tb.addEventListener("change", function (e) {
      var tr = e.target.closest("tr[data-sal]"); if (!tr || !e.target.getAttribute("data-sf") || !OV) return;
      if (e.target.getAttribute("data-sf") === "paid") {
        var nm = tr.getAttribute("data-sal");
        if (!e.target.checked && !gaOk("إلغاء علامة القبض لـ" + nm + "؟", { prep: function () { e.target.checked = false; } })) { e.target.checked = true; return; }
      }
      salSaveRow(tr);
    });
    var st = document.createElement("style");
    st.textContent = "#pTable input.sal-in{width:62px;min-width:0;padding:6px 4px;box-sizing:border-box;text-align:center}#pTable input.sal-note{width:96px;min-width:0;padding:6px;box-sizing:border-box}#pTable td,#pTable th{padding-inline:4px}#pTable{font-size:13px}.sal-chk{display:flex;align-items:center;gap:6px;white-space:nowrap}" +
      ".sal-wrap{display:flex;align-items:center;gap:4px}.sal-wrap b{font-size:18px;width:14px;text-align:center}.sal-wrap.plus b{color:var(--ok,#1e6b34)}.sal-wrap.minus b{color:var(--danger,#a12a2a)}#pTable .sal-wrap.plus input{border-color:#9ccfa7}#pTable .sal-wrap.minus input{border-color:#e3a5a5}.sal-chk input{width:20px;height:20px}.sal-date{font-size:11.5px;color:var(--muted)}.sal-paid-row td{background:#eaf6ec}.sal-saving{opacity:.55}";
    document.head.appendChild(st);
  })();
  // على الموبايل: جدولا الإحصاءات والرواتب يُعرضان كارتًا لكل معلم، وكل خلية تحمل اسم عمودها من رأس الجدول
  (function tableCards() {
    var ids = ["sTable", "pTable"];
    function label(tb) {
      var heads = [].map.call(tb.querySelectorAll("thead th"), function (th) { return th.textContent.trim(); });
      [].forEach.call(tb.querySelectorAll("tbody tr, tfoot tr"), function (tr) {
        var i = 0;
        [].forEach.call(tr.children, function (td) {
          var span = +td.getAttribute("colspan") || 1;
          var l = span > 1 ? "" : (heads[i] || "");
          if (td.getAttribute("data-label") !== l) td.setAttribute("data-label", l);
          i += span;
        });
      });
    }
    ids.forEach(function (id) {
      var tb = $(id); if (!tb) return;
      tb.classList.add("tbl-cards");
      label(tb);
      new MutationObserver(function () { label(tb); }).observe(tb, { childList: true, subtree: true });
    });
    var st = document.createElement("style");
    st.textContent = "@media (max-width: 720px){" +
      ".table-wrap:has(> .tbl-cards){overflow:visible;border:none;border-radius:0}" +
      ".tbl-cards thead{display:none}" +
      ".tbl-cards,.tbl-cards tbody,.tbl-cards tfoot{display:block;width:100%}" +
      ".tbl-cards tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:14px;background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:8px 12px;margin-bottom:10px}" +
      ".tbl-cards tfoot tr{background:var(--mint);border-color:var(--green)}" +
      ".tbl-cards tr.sal-paid-row{background:#eaf6ec;border-color:#438562}.ga-dark .tbl-cards tr.sal-paid-row{background:#143a28}" +
      ".tbl-cards td{display:flex;justify-content:space-between;align-items:center;gap:8px;min-width:0;padding:6px 0!important;border:none!important;border-bottom:1px dashed var(--line)!important;white-space:nowrap;background:none!important;position:static!important;text-align:start}" +
      ".tbl-cards td::before{content:attr(data-label);font-size:12px;font-weight:600;color:var(--muted);white-space:normal}" +
      ".tbl-cards td[data-label='']::before{content:none}" +
      ".tbl-cards td:first-child{white-space:normal;grid-column:1/-1;justify-content:flex-start;flex-wrap:wrap;font-size:15px;font-weight:700;border-bottom:1.5px solid var(--line)!important;padding-bottom:8px!important}" +
      ".tbl-cards td:first-child::before{content:none}" +
      ".tbl-cards td[colspan]{white-space:normal}.tbl-cards td[colspan],.tbl-cards td:has(.sal-note),.tbl-cards td:last-child{grid-column:1/-1}" +
      ".tbl-cards td:has(.sal-note) input{flex:1;width:auto!important;max-width:70%}" +
      ".tbl-cards tfoot td:empty{display:none}" +
      "}";
    document.head.appendChild(st);
  })();
  function kpi(k, v, sub, cls) { return '<div class="kpi' + (cls ? " " + cls : "") + '"><div class="k">' + k + '</div><div class="v">' + v + "</div>" + (sub ? '<div class="s">' + sub + "</div>" : "") + "</div>"; }

  // جدول طلاب معلم: صف واحد لكل طالب يجمع أعمدته (الفردي والمجموعات) بالكود، وطلاب المجموعة الواحدة متجاورون
  function studentsTable(list) {
    var lbl = { done: "حضر", makeup: "تعويض", absent: "غياب دون تنبيه", pTeacher: "تأجيل من المعلم", pStudent: "تأجيل من الطالب" };
    var byKey = {}, all = [], groups = {}, gOrder = [];
    list.forEach(function (x) {
      var key = x.code || ("#" + x.name), s = byKey[key];
      if (!s) {
        s = byKey[key] = { name: x.name, code: x.code, minutes: 0, last: "", single: 0, group: 0, hasSingle: false, inGroup: false };
        CNT.forEach(function (k) { s[k] = 0; });
        all.push(s);
      }
      if (String(x.name).length > String(s.name).length) s.name = x.name;
      CNT.forEach(function (k) { s[k] += x[k] || 0; });
      s.minutes += x.minutes || 0;
      if (x.last && x.last > s.last) s.last = x.last;
      var met = (x.done || 0) + (x.makeup || 0);
      if (x.gk) {
        s.group += met; s.inGroup = true;
        if (!groups[x.gk]) { groups[x.gk] = []; gOrder.push(x.gk); }
        if (groups[x.gk].indexOf(s) === -1) groups[x.gk].push(s);
      } else { s.single += met; s.hasSingle = true; }
    });
    function head(t) { return '<tr><td colspan="8" style="background:var(--beige);font-weight:700;font-size:12.5px">' + t + "</td></tr>"; }
    function row(s) {
      var split = s.hasSingle && s.inGroup ? '<div class="note" style="margin-top:2px">فردي: ' + s.single + " — في مجموعة: " + s.group + "</div>" : "";
      return "<tr><td><b>" + pfStu(s.code, s.name) + '</b> <span class="note">' + esc(s.code || "") + "</span>" + split + "</td>" +
        CNT.map(function (k) { return "<td" + (s[k] && (k === "absent" || k === "pStudent") && s[k] >= 2 ? ' class="warn-t"' : "") + ">" + (s[k] || "—") + "</td>"; }).join("") +
        "<td>" + numf(s.minutes) + "</td><td>" + (s.last ? esc(fmtDate(s.last)) : '<span class="badge warn">لم يحضر</span>') + "</td></tr>";
    }
    var placed = [], body = "";
    gOrder.forEach(function (gk) {
      var mem = groups[gk], rest = mem.filter(function (s) { return placed.indexOf(s) === -1; });
      if (!rest.length) return;
      body += head("مجموعة: " + mem.map(function (s) { return esc(s.name); }).join("، ")) + rest.map(row).join("");
      placed = placed.concat(rest);
    });
    var singles = all.filter(function (s) { return placed.indexOf(s) === -1; });
    if (singles.length) body += (gOrder.length ? head("مجالس فردية") : "") + singles.map(row).join("");
    return '<div class="table-wrap"><table class="tbl"><thead><tr><th>الطالب</th>' + CNT.map(function (k) { return "<th>" + lbl[k] + "</th>"; }).join("") +
      "<th>الدقائق</th><th>آخر حضور</th></tr></thead><tbody>" + body + "</tbody></table></div>";
  }
  function statsCards(t) {
    // الغياب دون تنبيه بمدة: مدفوع في جدول المعلم، ومستبعد من المجالس والساعات المعروضة هنا
    var ex = t.absentExcluded || {}, exS = Number(ex.sessions) || 0, exH = Number(ex.hours) || 0;
    var exW = exS === 1 ? "مجلس" : exS === 2 ? "مجلسي" : exS <= 10 ? exS + " مجالس" : exS + " مجلسًا";
    var exNote = !(exS || exH) ? "" : '<p class="note ex-note">ℹ️ ' + (exS
      ? "هذا العدد لا يشمل " + exW + " غياب دون تنبيه من الطالب، وهي محسوبة في الأجر كما في جدولك."
      : "عدد الساعات لا يشمل دقائق غياب دون تنبيه من الطلاب في المجموعات، وهي محسوبة في الأجر كما في جدولك.") + "</p>";
    return '<div class="cards">' + [
      kpi("المجالس", numf(t.sessions)), kpi("ساعات التدريس", numf(t.hours, 2)), kpi("التقييمات", numf(t.evaluations)),
      kpi("غياب دون تنبيه", numf(cnt(t, "absent"))), kpi("التأجيل", numf(cnt(t, "pTeacher") + cnt(t, "pStudent")), "من المعلم: " + cnt(t, "pTeacher") + " — من الطلاب: " + cnt(t, "pStudent")),
      kpi("إجمالي الأجر", money(t.salary), t.bonus > 0 ? "منه حافز الإنترنت " + money(t.bonus) : (t.bonusLimit ? "يبقى لحافز الإنترنت " + sessionsWord(Math.max(t.bonusLimit - t.sessions - exS, 0)) : ""), "hl")
    ].join("") + "</div>" + exNote;
  }

  // المدير: إحصاءات طلاب معلم معيّن
  function showDetail(name) {
    var box = $("sDetail"); box.hidden = false;
    box.innerHTML = "<h2>" + pfTeacherLink(name) + '</h2><div class="loading">جارٍ التحميل…</div>';
    box.scrollIntoView({ behavior: "smooth" });
    api("stats", { month: $("aMonth").value, as: name }).then(function (r) {
      var t = r.stats;
      box.innerHTML = '<div class="min-row" style="justify-content:space-between"><h2 style="margin:0">' + pfTeacherLink(name) + '</h2><button type="button" class="link-btn" data-t="' + esc(name) + '">فتح مجالسه ←</button></div>' +
        (t.ok ? statsCards(t) + studentsTable(t.list || []) : '<div class="note">⚠ ' + esc(t.error || "") + "</div>");
    }).catch(function (e) { box.innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }

  // المعلم: إحصاءاته
  function showMyStats() {
    $("app").hidden = true; $("myStats").hidden = false;
    $("msMonth").textContent = $("month").value || "";
    $("msBody").innerHTML = '<div class="loading">جارٍ التحميل…</div>';
    api("stats", { month: $("month").value }).then(function (r) {
      var t = r.stats; $("msMonth").textContent = t.month;
      $("msBody").innerHTML = t.ok ? statsCards(t) + '<section class="card"><h2>طلابي</h2>' + studentsTable(t.list || []) + "</section>" : '<div class="note">⚠ ' + esc(t.error || "") + "</div>";
    }).catch(function (e) { $("msBody").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }
  $("myStatsBtn").addEventListener("click", showMyStats);
  $("msBack").addEventListener("click", function () { $("myStats").hidden = true; $("app").hidden = false; });
  $("pFilter").addEventListener("change", function () { if (OV) renderPay(OV); });
  function daysBetween(a, b) {
    var pa = a.split("-"), pb = b.split("-");
    return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 86400000);
  }

  function openAs(name) {
    if (!name) return;
    if (previewTeacher) {
      previewTeacher = name;
      tShow("app");
    }
    asTeacher = name; dateKey = ""; unit = null; lastSaved = null;
    $("adminView").hidden = true; $("app").hidden = true; clearMsg();
    closeUnit();
    load("");
  }
  function fillAsSel() {
    if (!AD) return;
    $("asSel").innerHTML = AD.teachers.filter(function (t) { return previewTeacher || t.allowWrite; }).map(function (t) {
      return "<option" + (t.name === asTeacher ? " selected" : "") + ">" + esc(t.name) + "</option>";
    }).join("");
  }
  function backHome() {
    if (previewTeacher) { location.reload(); return; }
    asTeacher = ""; D = null; unit = null;
    $("app").hidden = true; $("asBar").hidden = true; $("month").hidden = true; clearMsg();
    showAdminHome(AD);
  }

  $("adminView").addEventListener("click", function (e) {
    var st = e.target.closest("[data-st]"); if (st) return showDetail(st.getAttribute("data-st"));
    var b = e.target.closest("[data-t]"); if (b) openAs(b.getAttribute("data-t"));
  });
  $("asSel").addEventListener("change", function () { openAs($("asSel").value); });
  $("asHome").addEventListener("click", backHome);
  $("asHome").insertAdjacentHTML("afterend",
    '<button type="button" id="asPreview" class="link-btn" hidden>عرض كمعلم</button>' +
    '<span id="asPreviewNote" hidden>معاينة للقراءة فقط</span>');
  $("asPreview").addEventListener("click", function () {
    if (!asTeacher || ROLE !== "admin" || !isSession()) return;
    previewTeacher = asTeacher;
    openAs(asTeacher);
  });
  document.addEventListener("click", function (event) {
    if (!previewTeacher || !event.target.closest("#save,#absWa,#wa,#mrWa,a[href^='mailto:'],a[href*='wa.me/']")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    showMsg("وضع المعاينة للقراءة فقط.", false);
  }, true);
  $("asHome").insertAdjacentHTML("afterend", '<button type="button" id="asCalendar" class="link-btn">المواعيد والإتاحة</button>');
  $("asCalendar").addEventListener("click", function () {
    if (!asTeacher || !D || !D.admin) return;
    var dialog = document.createElement("dialog");
    dialog.setAttribute("aria-label", "المواعيد والإتاحة");
    dialog.style.cssText = "width:min(92vw,650px);max-height:85vh;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:12px";
    dialog.innerHTML = '<form method="dialog"><button type="submit" class="link-btn">إغلاق</button></form><div></div>';
    dialog.addEventListener("close", function () { dialog.remove(); }, { once: true });
    document.body.appendChild(dialog);
    dialog.showModal();
    loadMyCalendar(dialog.lastElementChild, "المواعيد والإتاحة — " + asTeacher);
  });
  $("aFresh").addEventListener("click", function () { loadOverview(true); });
  if (NX) {
    $("aFresh").insertAdjacentHTML("afterend", '<button type="button" id="chooseTeacherPreview" class="link-btn" title="عرض كمعلم" aria-label="عرض كمعلم" hidden>عرض كمعلم</button>');
    $("chooseTeacherPreview").addEventListener("click", function () {
      if (ROLE !== "admin" || !AD || !isSession()) return;
      var dialog = document.createElement("dialog");
      dialog.setAttribute("aria-label", "عرض كمعلم");
      dialog.innerHTML = '<form method="dialog"><p><label>المعلم <select required><option value="">اختر المعلم</option>' +
        AD.teachers.map(function (teacher) {
          return '<option value="' + esc(teacher.name) + '">' + esc(teacher.name) + "</option>";
        }).join("") + '</select></label></p><button value="open">عرض</button> <button value="cancel" formnovalidate>إلغاء</button></form>';
      dialog.addEventListener("close", function () {
        var name = dialog.querySelector("select").value;
        dialog.remove();
        if (dialog.returnValue === "open" && name) { previewTeacher = name; openAs(name); }
      }, { once: true });
      document.body.appendChild(dialog);
      dialog.showModal();
    });
  }
  $("aMonth").addEventListener("change", function () { loadOverview(false); });
  /* ---------- العطل العامة ---------- */
  var HOL = [];
  function holTxt(k) { var p = String(k).split(" "); return fmtDate(p[0]) + " " + fmtTime(p[1]); }
  (function buildHolidayTab() {
    var tabs = document.querySelector(".admin-tabs"), sp = tabs && tabs.querySelector(".spacer");
    if (!tabs) return;
    sp.insertAdjacentHTML("beforebegin", '<button type="button" class="tab" data-atab="holidays">العطل والمواعيد</button>');
    $("adminView").insertAdjacentHTML("beforeend",
      '<div id="aHol" hidden><section class="card"><h2>إبلاغ عام بالمواعيد</h2>' +
      '<div class="field"><label for="holType">نوع الإبلاغ</label><select id="holType"><option value="holiday">عطلة عامة</option><option value="meeting">اجتماع</option><option value="meet">لقاء عام</option></select></div>' +
      '<div class="field"><label for="holName" id="holNameLbl">اسم العطلة (اختياري)</label><input id="holName" type="text" placeholder="اسم العطلة"></div>' +
      '<div id="holBoxHol"><div class="note">حدّد بداية العطلة ونهايتها بالتاريخ والوقت. اليوم الذي تغطيه العطلة كاملًا يُلوَّن في جداول جميع المعلمين باللون المخصص لـ«عطلة عامة»، واليوم الذي تغطيه جزئيًا تُلوَّن فيه المجالس التي يقع موعدها في الكالندر ضمن الوقت المحدد فقط. يُلوَّن الفارغ من الخانات فقط، فلا يُمسّ أي مجلس مسجَّل.</div>' +
      '<div class="row2"><div class="field"><label for="holStart">بداية العطلة</label><input id="holStart" type="datetime-local"></div>' +
      '<div class="field"><label for="holEnd">نهاية العطلة</label><input id="holEnd" type="datetime-local"></div></div></div>' +
      '<div id="holBoxEv" hidden><div class="note">يُكتب الموعد مرة واحدة في كالندر كل معلم من الفئة المختارة فيحجز وقته، فلا يضع المعلمون فيه مجالس ولا يظهر وقته متاحًا في البحث عن موعد. إن حذفه معلم من كالندره أعاده النظام خلال دقائق، ولا يزيله إلا من يملك صلاحية العطل من هذه الصفحة.</div>' +
      '<div class="row2"><div class="field"><label for="pubDate">التاريخ</label><input id="pubDate" type="date"></div>' +
      '<div class="field"><label for="pubTime">الساعة</label><input id="pubTime" type="time"></div></div>' +
      '<div class="row2"><div class="field"><label for="pubMin">المدة بالدقائق</label><input id="pubMin" type="number" min="15" max="480" step="5" value="60"></div>' +
      '<div class="field"><label for="pubAud">يُبلَّغ به</label><select id="pubAud"></select></div></div>' +
      '<div id="pubAudNote" class="note" style="margin:0 0 10px" hidden></div></div>' +
      '<div class="min-row">' +
      '<button type="button" class="ghost small" id="holFull">يوم كامل</button>' +
      '<button type="button" class="primary small" id="holAdd">إضافة عطلة عامة</button></div>' +
      '<div id="holResult"></div></section>' +
      '<section class="card"><h2>العطل المسجَّلة</h2><div id="holList"><div class="loading">جارٍ التحميل…</div></div></section>' +
      '<section class="card"><h2>المواعيد العامة المسجَّلة</h2><div id="pubList"><div class="loading">جارٍ التحميل…</div></div></section>' +
      '<section class="card"><h2>تصنيف المعلمين للإبلاغ العام</h2><div class="note">اختر لكل معلم فئة أو أكثر (مثل أدب وتأسيس معًا). يصل المعلم الموعد العام الموجَّه إلى أي فئة اخترتها له، ويصله الموجَّه لكل المعلمين دائمًا. يُحفظ الاختيار فور تحديده.</div><div id="pubTeachers"></div></section></div>');
    $("pubTeachers").addEventListener("change", function (e) {
      var cb = e.target.closest("input[data-ptg]"); if (!cb) return;
      var row = cb.closest("[data-pt]"), groups = [].map.call(row.querySelectorAll("input[data-ptg]:checked"), function (x) { return x.value; });
      var boxes = row.querySelectorAll("input"), st = row.querySelector(".pt-st");
      boxes.forEach(function (x) { x.disabled = true; }); st.textContent = "جارٍ الحفظ…";
      api("pubTeacherGroups", { name: row.getAttribute("data-pt"), groups: groups }).then(function () { st.textContent = "✓ حُفظ"; PUB_T.forEach(function (t) { if (t.name === row.getAttribute("data-pt")) t.groups = groups; }); })
        .catch(function (er) { st.textContent = "⚠ " + er.message; cb.checked = !cb.checked; })
        .then(function () { boxes.forEach(function (x) { x.disabled = false; }); });
    });
    $("holType").addEventListener("change", holTypeSync);
    $("pubAud").addEventListener("change", pubAudNote);
    $("pubList").addEventListener("click", function (e) {
      var b = e.target.closest("[data-pubdel]"); if (!b) return;
      if (!gaOk("يُحذف الموعد العام ويُزال حدثه من كالندرات المعلمين خلال دقائق. هل تتابع؟")) return;
      pubRun("pubEventRemove", { id: b.getAttribute("data-pubdel") }, "جارٍ حذف الموعد…");
    });
    $("holFull").addEventListener("click", function () {
      var d = ($("holStart").value || ($("holEnd").value) || (AD && AD.today) || "").slice(0, 10);
      if (!d) return showMsg("⚠ اختر تاريخ البداية أولًا.", false);
      $("holStart").value = d + "T00:00"; $("holEnd").value = ($("holEnd").value && $("holEnd").value.slice(0, 10) > d ? $("holEnd").value.slice(0, 10) : d) + "T23:59";
    });
    $("holStart").addEventListener("change", function () {
      if ($("holStart").value && !$("holEnd").value) $("holEnd").value = $("holStart").value.slice(0, 10) + "T23:59";
    });
    $("holAdd").addEventListener("click", function () {
      if ($("holType").value !== "holiday") return pubAdd();
      var st = $("holStart").value, en = $("holEnd").value;
      if (!st || !en) return showMsg("⚠ حدّد بداية العطلة ونهايتها.", false);
      if (en <= st) return showMsg("⚠ يجب أن تكون نهاية العطلة بعد بدايتها.", false);
      holRun("holidayAdd", { start: st, end: en, name: $("holName").value }, "جارٍ تلوين جداول المعلمين… قد يستغرق ذلك دقائق إن طالت العطلة.");
    });
    $("holList").addEventListener("click", function (e) {
      var b = e.target.closest("[data-hs]"); if (!b) return;
      var act = b.getAttribute("data-act");
      if (act === "remove" && !gaOk("تُزال العطلة ويُزال لونها من الخانات الفارغة في جداول المعلمين. هل تتابع؟")) return;
      holRun(act === "remove" ? "holidayRemove" : "holidayAdd", { start: b.getAttribute("data-hs"), end: b.getAttribute("data-he") }, "جارٍ تحديث جداول المعلمين…");
    });
  })();
  var PUB = [], PUB_AUD = [], PUB_T = [], PUB_GROUPS = ["أدب رجال", "أدب نساء", "تأسيس رجال", "تأسيس نساء"];
  var PUB_TYPE = { meeting: "اجتماع", meet: "لقاء عام" };
  function holTypeSync() {
    var hol = $("holType").value === "holiday";
    $("holBoxHol").hidden = !hol; $("holBoxEv").hidden = hol; $("holFull").hidden = !hol;
    $("holNameLbl").textContent = hol ? "اسم العطلة (اختياري)" : "اسم الموعد";
    $("holName").placeholder = hol ? "اسم العطلة" : "مثل: " + (PUB_TYPE[$("holType").value] === "اجتماع" ? "اجتماع الإدارة بالمعلمين" : "لقاء غراس");
    $("holAdd").textContent = hol ? "إضافة عطلة عامة" : "إضافة " + PUB_TYPE[$("holType").value];
    $("holResult").innerHTML = "";
  }
  function pubAudNote() {
    var a = PUB_AUD.filter(function (x) { return x.label === $("pubAud").value; })[0], box = $("pubAudNote");
    box.hidden = !(a && !a.teachers);
    if (!box.hidden) box.textContent = "⚠ لا معلمين في هذه الفئة بعد. اكتب في عمود «مجموعة الإبلاغ» بتبويب «المعلمون» (أدب رجال أو أدب نساء أو تأسيس رجال أو تأسيس نساء) أمام كل معلم.";
  }
  function pubAdd() {
    var t = $("holType").value, name = $("holName").value.trim() || PUB_TYPE[t];
    if (!$("pubDate").value) return showMsg("⚠ حدّد تاريخ الموعد.", false);
    if (!$("pubTime").value) return showMsg("⚠ حدّد ساعة الموعد.", false);
    pubRun("pubEventAdd", { name: name, date: $("pubDate").value, time: $("pubTime").value, minutes: $("pubMin").value, audience: $("pubAud").value }, "جارٍ حفظ الموعد…");
  }
  function pubRun(action, payload, wait) {
    var box = $("holResult");
    box.innerHTML = '<div class="loading">' + esc(wait) + "</div>";
    document.querySelectorAll("#aHol button").forEach(function (b) { b.disabled = true; });
    api(action, payload).then(function (r) {
      box.innerHTML = '<div class="note">✓ ' + (action === "pubEventRemove" ? "حُذف الموعد، ويُزال من كالندرات المعلمين خلال دقائق." :
        (r.already ? "الموعد مسجَّل من قبل." : "حُفظ الموعد، ويصل كالندر " + numf(r.teachers) + " معلمًا خلال دقائق.")) + "</div>";
      loadHolidays();
    }).catch(function (e) { box.innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; })
      .then(function () { document.querySelectorAll("#aHol button").forEach(function (b) { b.disabled = false; }); });
  }
  function renderPub() {
    var sel = $("pubAud"), cur = sel.value;
    sel.innerHTML = PUB_AUD.map(function (a) { return '<option value="' + esc(a.label) + '">' + esc(a.label) + " (" + numf(a.teachers) + ")</option>"; }).join("");
    if (cur) sel.value = cur;
    pubAudNote();
    $("pubList").innerHTML = PUB.length ? PUB.map(function (x) {
      return '<div class="inv-family-row"><span class="inv-fname">' + esc(x.name) + " — " + esc(fmtDate(x.date)) + " " + esc(fmtTime(x.time)) + " — " + numf(x.minutes) + " دقيقة — " + esc(x.audience) + '</span>' +
        '<button type="button" class="ghost small btn-danger" data-pubdel="' + esc(x.id) + '">حذف</button></div>';
    }).join("") : '<div class="note">لا توجد مواعيد عامة مسجَّلة.</div>';
    $("pubTeachers").innerHTML = PUB_T.map(function (t) {
      return '<div class="inv-family-row pt-row" data-pt="' + esc(t.name) + '"><span class="inv-fname">' + esc(t.name) + '</span><span class="pt-opts">' +
        PUB_GROUPS.map(function (g) { return '<label class="pt-opt"><input type="checkbox" data-ptg value="' + esc(g) + '"' + (t.groups.indexOf(g) !== -1 ? " checked" : "") + "> " + esc(g) + "</label>"; }).join("") +
        '</span><small class="note pt-st"></small></div>';
    }).join("") || '<div class="note">لا معلمين.</div>';
  }
  function loadHolidays() {
    api("holidayList", {}).then(function (r) { HOL = r.holidays || []; PUB = r.events || []; PUB_AUD = r.audiences || []; PUB_T = r.teachers || []; renderHolidays(); renderPub(); })
      .catch(function (e) { $("holList").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }
  function renderHolidays() {
    $("holList").innerHTML = HOL.length ? HOL.map(function (h) {
      return '<div class="inv-family-row"><span class="inv-fname">' + esc(h.name) + " — من " + esc(holTxt(h.start)) + " إلى " + esc(holTxt(h.end)) + '</span>' +
        '<button type="button" class="ghost small" data-act="add" data-hs="' + esc(h.start) + '" data-he="' + esc(h.end) + '">إعادة التطبيق</button> ' +
        '<button type="button" class="ghost small btn-danger" data-act="remove" data-hs="' + esc(h.start) + '" data-he="' + esc(h.end) + '">إلغاء</button></div>';
    }).join("") : '<div class="note">لا توجد عطل مسجَّلة.</div>';
  }
  function holRun(action, payload, wait) {
    var box = $("holResult");
    box.innerHTML = '<div class="loading">' + esc(wait) + "</div>";
    document.querySelectorAll("#aHol button").forEach(function (b) { b.disabled = true; });
    api(action, payload).then(function (r) {
      var removed = action === "holidayRemove";
      box.innerHTML = '<div class="note">✓ ' + (removed ? "أُلغيت العطلة" : (r.already ? "العطلة مسجَّلة من قبل، وأُعيد تطبيقها" : "أُضيفت العطلة")) +
        ": " + (removed ? "أُزيل اللون من " : "لُوِّن ") + numf(r.cells) + " خانة في جداول " + numf(r.teachers) + " معلمًا." +
        (r.kept && !removed ? "<br>تُركت " + numf(r.kept) + " خانة لأن فيها مجلسًا أو حالة مسجَّلة." : "") +
        (r.skipped && r.skipped.length ? "<br>⚠ " + r.skipped.map(esc).join("<br>⚠ ") : "") + "</div>";
      OV = null;
      loadHolidays();
    }).catch(function (e) { box.innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; })
      .then(function () { document.querySelectorAll("#aHol button").forEach(function (b) { b.disabled = false; }); });
  }

  /* ---------- تسجيل الدفعات (منقولة من صفحة الإدارة) ---------- */
  var PAY = null, PDUE = null, pDueTab = "none", pSel = null, pStat = null, pSaving = false, pPending = "", pTok = "", pTokKey = "";
  function pmoney(n, usd) { n = Number(n) || 0; return n.toLocaleString("en-US", { maximumFractionDigits: 2 }) + (usd ? " $" : " ج"); }
  (function buildPayTab() {
    var tabs = document.querySelector(".admin-tabs"), inv = tabs && tabs.querySelector('[data-atab="invoices"]');
    if (!tabs || !inv) return;
    inv.insertAdjacentHTML("beforebegin", '<button type="button" class="tab" data-atab="payments">الدفعات</button>');
    $("adminView").insertAdjacentHTML("beforeend",
      '<div id="aPay" hidden><div id="pyRegBox">' +
      '<section class="card" id="pySearchCard"><h2>تسجيل دفعة — <span id="pyCur"></span></h2>' +
      '<div class="field"><label for="pyQ">ابحث عن ولي الأمر (بالاسم أو اسم الطالب أو المعرّف)</label>' +
      '<input id="pyQ" type="search" autocomplete="off" placeholder="مثال: أماني أو حمزة أو س.0001" style="width:100%"></div>' +
      '<div id="pyResults"></div></section>' +
      '<section class="card" id="pyFamCard" hidden>' +
      '<div class="min-row" style="justify-content:space-between"><div><h2 style="margin:0" id="pyName"></h2><div class="note" id="pyMeta" style="margin:2px 0 0"></div></div>' +
      '<button type="button" class="link-btn" id="pyChange">تغيير</button></div>' +
      '<div class="cards" style="margin-top:10px;grid-template-columns:repeat(2,minmax(0,1fr))">' +
      '<div class="kpi"><div class="k">فاتورة الشهر</div><div class="v" id="pyInv">–</div></div>' +
      '<div class="kpi"><div class="k">رصيد من الشهر السابق</div><div class="v" id="pyPrev">–</div></div>' +
      '<div class="kpi"><div class="k">المدفوع عن الشهر</div><div class="v" id="pyPaid">–</div></div>' +
      '<div class="kpi hl"><div class="k">المتبقي</div><div class="v" id="pyRem">–</div></div></div>' +
      '<span class="badge" id="pyStatus"></span>' +
      '<div class="note" id="pyFirstNote" hidden>أول شهر في النظام: «المتبقي» لا يشمل رصيد سبتمبر، فاعتمد على الفاتورة التي أُرسلت إلى الأسرة.</div>' +
      '<div class="field"><label for="pyAmount" id="pyAmountLbl">المبلغ</label>' +
      '<div class="min-row"><input id="pyAmount" type="text" inputmode="decimal" placeholder="0" style="flex:1;width:auto;min-width:0">' +
      '<button type="button" class="ghost small" id="pyFill" style="white-space:nowrap">المتبقي كله</button></div></div>' +
      '<div class="row2"><div class="field"><label for="pyMonth">عن شهر</label><select id="pyMonth" class="date-sel" style="width:100%"></select></div>' +
      '<div class="field"><label for="pyMethod">طريقة الدفع</label><select id="pyMethod" class="date-sel" style="width:100%"></select></div></div>' +
      '<div class="field"><label for="pyNotes">ملاحظات (اختياري)</label><textarea id="pyNotes" rows="2" placeholder="مثال: رقم التحويل أو اسم المحوِّل"></textarea></div>' +
      '<div class="confirm" id="pyConfirm" hidden></div>' +
      '<div class="actions"><button type="button" class="primary" id="pySave">تسجيل الدفعة</button></div></section>' +
      '<section class="card" id="pyHistCard" hidden><h2>آخر الدفعات المسجَّلة لهذه الأسرة</h2><div id="pyHist"></div></section>' +
      '</div>' +
      '<div id="pyDueBox" hidden><section class="card" id="pyDueCard"><h2>متابعة التحصيل — الشهر الحالي</h2>' +
      '<div class="min-row"><button type="button" class="chip on" data-pdue="none">لم تدفع بعد <span id="pyCNone">…</span></button>' +
      '<button type="button" class="chip" data-pdue="part">دفعت جزءًا <span id="pyCPart">…</span></button></div>' +
      '<div class="note" id="pyDueTotal"></div><div id="pyDueList"><div class="loading">جارٍ التحميل…</div></div></section></div>' +
      '</div>');
    PAYSUB = subTabs("aPay", [{ k: "reg", label: "تسجيل دفعة", ids: ["pyRegBox"] }, { k: "due", label: "متابعة التحصيل", ids: ["pyDueBox"] }], "reg");

    $("pyQ").addEventListener("input", payResults);
    $("pyQ").addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      var f = $("pyResults").querySelector("[data-pf]"); if (f) paySelect(f.getAttribute("data-pf"));
    });
    $("aPay").addEventListener("click", function (e) {
      var r = e.target.closest("[data-pf]"); if (r) return paySelect(r.getAttribute("data-pf"));
      var c = e.target.closest("[data-pdue]");
      if (c) {
        pDueTab = c.getAttribute("data-pdue");
        document.querySelectorAll("[data-pdue]").forEach(function (x) { x.classList.toggle("on", x === c); });
        payDueRender();
      }
    });
    $("pyChange").addEventListener("click", payBack);
    $("pyFill").addEventListener("click", function () {
      if (pStat && pStat.remaining > 0) { $("pyAmount").value = pStat.remaining; payResetConfirm(); }
    });
    $("pySave").addEventListener("click", paySave);
    ["pyAmount", "pyMonth", "pyMethod"].forEach(function (k) { $(k).addEventListener("input", payResetConfirm); $(k).addEventListener("change", payResetConfirm); });
  })();
  function loadPay() {
    if (PAY) { payDueLoad(); return; }
    $("pyResults").innerHTML = '<div class="loading">جارٍ تحميل الأسر…</div>';
    api("payInit", {}).then(function (d) {
      PAY = d;
      d.families.forEach(function (f) { f._k = norm(f.name + " " + f.id + " " + f.kids); });
      $("pyCur").textContent = d.currentMonth;
      $("pyMonth").innerHTML = d.months.map(function (m) { return "<option" + (m === d.currentMonth ? " selected" : "") + ">" + esc(m) + "</option>"; }).join("");
      $("pyMethod").innerHTML = d.methods.map(function (m) { return "<option>" + esc(m) + "</option>"; }).join("");
      $("pyResults").innerHTML = "";
      payResults();
      $("pyQ").focus();
    }).catch(function (e) { $("pyResults").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
    payDueLoad();
  }
  function payResults() {
    if (!PAY) return;
    var q = norm($("pyQ").value), box = $("pyResults");
    if (!q) { box.innerHTML = ""; return; }
    var words = q.split(" ");
    var hits = PAY.families.filter(function (f) { return words.every(function (w) { return f._k.indexOf(w) !== -1; }); }).slice(0, 8);
    box.innerHTML = hits.length ? hits.map(function (f) {
      return '<div class="inv-family-row" data-pf="' + esc(f.id) + '"><span class="inv-fname"><b>' + esc(f.name) + "</b><br><small>" + esc(f.id) + (f.kids ? " — " + esc(f.kids) : "") + "</small></span></div>";
    }).join("") : '<div class="note">لا توجد نتائج.</div>';
  }
  function payDueLoad() {
    api("payDue", {}).then(function (r) { PDUE = r.list || []; payDueRender(); })
      .catch(function (e) { $("pyDueList").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }
  function payDueRender() {
    if (!PDUE) return;
    var none = PDUE.filter(function (f) { return f.none; }), part = PDUE.filter(function (f) { return !f.none; });
    $("pyCNone").textContent = "(" + none.length + ")"; $("pyCPart").textContent = "(" + part.length + ")";
    var list = pDueTab === "none" ? none : part;
    var totE = list.reduce(function (t, f) { return t + (f.usd ? 0 : f.remaining); }, 0);
    var totU = list.reduce(function (t, f) { return t + (f.usd ? f.remaining : 0); }, 0);
    $("pyDueTotal").textContent = list.length ? "إجمالي المتبقي: " + pmoney(totE) + (totU ? " + " + pmoney(totU, true) : "") : "";
    $("pyDueList").innerHTML = list.length ? list.map(function (f) {
      return '<div class="inv-family-row" data-pf="' + esc(f.id) + '"><span class="inv-fname"><b>' + esc(f.name) + "</b><br><small>" + esc(f.id) +
        (f.paid > 0 ? " — دفعت " + pmoney(f.paid, f.usd) + " من " + pmoney(f.invoice + f.previous, f.usd) : " — الفاتورة " + pmoney(f.invoice + f.previous, f.usd)) +
        '</small></span><span class="inv-rem">' + pmoney(f.remaining, f.usd) + "</span></div>";
    }).join("") : '<div class="note">لا توجد أسر في هذه القائمة.</div>';
  }
  var PAYSUB = null;
  function paySelect(id) {
    if (pSaving || !PAY) return;
    pSel = PAY.families.filter(function (f) { return f.id === id; })[0];
    if (!pSel) return;
    clearMsg(); if (PAYSUB) PAYSUB.show("reg", true);
    $("pySearchCard").hidden = true; $("pyDueCard").hidden = true;
    $("pyName").textContent = pSel.name;
    $("pyMeta").textContent = pSel.id + (pSel.kids ? " — " + pSel.kids : "");
    ["pyInv", "pyPrev", "pyPaid", "pyRem"].forEach(function (k) { $(k).textContent = "…"; });
    $("pyStatus").textContent = ""; $("pyStatus").hidden = true;
    $("pyFamCard").hidden = false; $("pyHistCard").hidden = true;
    $("pyFirstNote").hidden = !PAY.firstMonthNote;
    $("pyAmount").value = ""; $("pyNotes").value = "";
    pStat = null; payResetConfirm();
    window.scrollTo({ top: 0, behavior: "smooth" });
    payStatus(id, 1);
  }
  function payStatus(id, attempt) {
    api("payStatus", { familyId: id }).then(payRender).catch(function (e) {
      if (attempt < 2) return payStatus(id, attempt + 1);
      showMsg("⚠ " + e.message, false);
    });
  }
  function payRender(s) {
    if (!s || !pSel || s.id !== pSel.id) return;
    pStat = s;
    var u = !!s.usd;
    $("pyAmountLbl").textContent = u ? "المبلغ بالدولار ($)" : "المبلغ بالجنيه";
    $("pyAmount").placeholder = u ? "0 $" : "0 ج";
    $("pyInv").textContent = pmoney(s.invoice, u); $("pyPrev").textContent = pmoney(s.previous, u);
    $("pyPaid").textContent = pmoney(s.paid, u); $("pyRem").textContent = pmoney(s.remaining, u);
    $("pyStatus").textContent = s.status || ""; $("pyStatus").hidden = !s.status;
    var h = s.payments || [];
    $("pyHist").innerHTML = h.map(function (p) {
      return '<div class="inv-family-row" style="cursor:default"><span class="inv-fname">' + esc(p.date || "—") + " · " + esc(p.month) + (p.method ? " · " + esc(p.method) : "") +
        (p.notes ? "<br><small>" + esc(p.notes) + "</small>" : "") + '</span><b>' + pmoney(p.amount, u) + "</b></div>";
    }).join("");
    $("pyHistCard").hidden = !h.length;
  }
  function payBack() {
    if (pSaving) return;
    pSel = null; pStat = null;
    $("pyFamCard").hidden = true; $("pyHistCard").hidden = true;
    $("pySearchCard").hidden = false; $("pyDueCard").hidden = false;
    if (PAYSUB) PAYSUB.show("reg", true);
    $("pyQ").value = ""; payResults(); payDueRender(); $("pyQ").focus();
  }
  function payResetConfirm() {
    pPending = ""; $("pyConfirm").hidden = true;
    if (!pSaving) { $("pySave").textContent = "تسجيل الدفعة"; $("pySave").classList.remove("confirming"); }
  }
  function paySetSaving(on, label) {
    pSaving = on; $("pySave").disabled = on; $("pySave").classList.remove("confirming");
    $("pySave").textContent = label || (on ? "جارٍ التسجيل…" : "تسجيل الدفعة");
  }
  function paySave() {
    if (pSaving || !pSel) return;
    clearMsg();
    var amount = parseFloat(digits($("pyAmount").value));
    if (!(amount > 0)) return showMsg("⚠ اكتب مبلغًا صحيحًا أكبر من صفر.", false);
    var month = $("pyMonth").value, key = pSel.id + "|" + amount + "|" + month;
    if (pPending !== key) {
      pPending = key;
      $("pyConfirm").textContent = "سيُسجَّل " + pmoney(amount, pStat && pStat.usd) + " من " + pSel.name + " عن " + month + ". اضغط مرة أخرى للتأكيد.";
      $("pyConfirm").hidden = false;
      $("pySave").textContent = "تأكيد التسجيل"; $("pySave").classList.add("confirming");
      return;
    }
    payResetConfirm();
    // رقم مميّز للدفعة: إن أُعيد إرسالها بعد انقطاع لا تُسجَّل مرتين
    if (pTokKey !== key) { pTokKey = key; pTok = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10); }
    paySend({ familyId: pSel.id, amount: amount, month: month, method: $("pyMethod").value, notes: $("pyNotes").value, payToken: pTok }, pSel, 1);
  }
  function paySend(p, fam, attempt) {
    paySetSaving(true, attempt > 1 ? "الشيت مشغول بتحديث المجالس… جارٍ إعادة المحاولة (" + attempt + ")" : "جارٍ التسجيل…");
    api("paySave", p).then(function (s) {
      paySetSaving(false);
      pTokKey = ""; pTok = "";
      if (pSel && pSel.id === fam.id) { $("pyAmount").value = ""; $("pyNotes").value = ""; }
      payRender(s);
      payDueLoad();
      INV = null;   // قائمة الفواتير قديمة بعد الدفع: تُحمَّل من جديد عند فتح تبويب الفواتير
      showMsg((s.alreadySaved ? "✓ هذه الدفعة مسجَّلة من قبل ولم تُكرَّر: " : "✓ سُجّلت دفعة ") + pmoney(p.amount, s.usd) + " من " + fam.name + "، والمتبقي الآن " + pmoney(s.remaining, s.usd) + ".", true);
    }).catch(function (e) {
      var m = String(e.message || e);
      if (m.indexOf("BUSY:") === 0 && attempt < 4) { setTimeout(function () { paySend(p, fam, attempt + 1); }, 6000); return; }
      paySetSaving(false);
      if (m.indexOf("DUP:") === 0) {
        // دفعة مطابقة مسجَّلة من قبل: لا تُسجَّل إلا بتأكيد صريح
        $("pyConfirm").innerHTML = "⚠ توجد دفعة مسجَّلة لهذه الأسرة بالمبلغ نفسه (" + esc(pmoney(p.amount, pStat && pStat.usd)) + ") وعن الشهر نفسه (" + esc(p.month) + ") " + esc(m.slice(4)) +
          "، فلم تُسجَّل هذه الدفعة.<br>إن كانت دفعة جديدة فعلًا فاضغط الزر التالي." +
          '<div class="actions"><button type="button" class="ghost small" id="pyForce">سجّلها دفعة جديدة</button></div>';
        $("pyConfirm").hidden = false;
        $("pyForce").addEventListener("click", function () { $("pyConfirm").hidden = true; p.force = true; paySend(p, fam, 1); });
        return showMsg("⚠ لم تُسجَّل الدفعة: يبدو أنها مكررة.", false);
      }
      showMsg("⚠ " + (m.indexOf("BUSY:") === 0 ? m.slice(5).trim() : m) + " إن لم تتأكد من وصول الدفعة فاضغط «تسجيل الدفعة» مرة أخرى بالبيانات نفسها، ولن تُكرَّر.", false);
    });
  }

  /* ---------- طالب جديد، وإضافة طالب إلى معلم أو نقله (منقولة من صفحة الإدارة) ---------- */
  var STU = null, stBusy = false, stArmed = "", stRegTok = "", stRegKey = "", stFam = null, stPick = null, stInfo = null, stPrevT = null;
  function stTok() { return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10); }
  function stOpts(sel) { return '<option value="">— اختر —</option>' + (STU ? STU.teachers.map(function (n) { return "<option" + (n === sel ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("") : ""); }
  (function buildStuTab() {
    var tabs = document.querySelector(".admin-tabs"), ev = tabs && tabs.querySelector('[data-atab="evals"]');
    if (!tabs || !ev) return;
    ev.insertAdjacentHTML("afterend", '<button type="button" class="tab" data-atab="students">تسجيل ونقل</button>');
    var unit = function (p) {
      return '<div class="field"><label for="' + p + 'Teacher" id="' + p + 'TeacherLbl">المعلم</label><select id="' + p + 'Teacher" class="date-sel" style="width:100%"></select></div>' +
        '<div class="confirm" id="' + p + 'Has" hidden>الطالب مسجَّل بالفعل لدى هذا المعلم في الشهر الحالي.</div>' +
        '<div class="field"><label for="' + p + 'Mode">طريقة الإضافة</label><select id="' + p + 'Mode" class="date-sel" style="width:100%"><option value="single">مجلس فردي</option><option value="newgroup">مجموعة جديدة</option>' +
        '<option value="join">إلى مجموعة موجودة</option><option value="pair">مع طالب فردي ليصيرا مجموعة</option></select>' +
        '<select id="' + p + 'Target" class="date-sel" style="width:100%;margin-top:6px" hidden></select></div>' +
        '<div id="' + p + 'NewUnit"><div class="row2"><div class="field"><label for="' + p + 'Cat">فئة المجلس</label><input id="' + p + 'Cat" placeholder="مجلس فردي"></div>' +
        '<div class="field"><label for="' + p + 'Rate">أجر الساعة للمعلم</label><input id="' + p + 'Rate" inputmode="decimal" value="70"></div></div>' +
        '<div class="field" id="' + p + 'DaysWrap"><label for="' + p + 'Days">المواعيد (اختياري)</label><input id="' + p + 'Days" placeholder="مثال: الأحد والأربعاء 5:00م"></div>' +
        '<div class="field cal-wrap" id="' + p + 'CalWrap"><label>موعد ثابت في الكالندر (اختياري)</label>' +
        '<div class="cal-days" id="' + p + 'CalDays">' + ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"].map(function (n, i) {
          return '<label><input type="checkbox" value="' + i + '"><span>' + n + "</span></label>";
        }).join("") + "</div>" +
        '<div class="row2"><div><label for="' + p + 'CalTime">الساعة</label><input id="' + p + 'CalTime" type="time"></div>' +
        '<div><label for="' + p + 'CalMin">المدة</label><select id="' + p + 'CalMin" class="date-sel"><option value="30">30 دقيقة</option><option value="45">45 دقيقة</option><option value="60" selected>60 دقيقة</option><option value="90">90 دقيقة</option></select></div></div>' + calPerHtml() +
        '<div class="note">يتكرر أسبوعيًا في كالندر المعلم وفي كالندر البورتال، ويُزال تلقائيًا عند إيقاف الطالب أو نقله.</div></div></div>';
    };
    $("adminView").insertAdjacentHTML("beforeend",
      '<style>#aStu .row2{grid-template-columns:repeat(2,minmax(0,1fr))}.cal-days{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px}.cal-days label{margin:0;cursor:pointer}.cal-days input{position:absolute;opacity:0;pointer-events:none}.cal-days span{display:inline-block;padding:6px 12px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--ink);font-size:13px}.cal-days input:checked+span{background:var(--green);border-color:var(--green);color:var(--on-green)}.cal-days input:focus-visible+span{outline:2px solid #E65100}#aStu input:not([type=checkbox]),#aStu select{width:100%;box-sizing:border-box}.cal-wrap .row2>div{min-width:0}.cal-wrap .row2 select{margin:0}</style>' +
      '<div id="aStu" hidden><section class="card"><div class="seg" id="stSeg"><button type="button" class="on" data-stm="new">🆕 طالب جديد</button><button type="button" data-stm="add">➕ إضافة إلى معلم</button><button type="button" data-stm="move">🔁 نقل إلى معلم آخر</button><button type="button" data-stm="leave">🔀 تحويل إلى فردي</button></div></section>' +
      '<div id="stLoading" class="loading">جارٍ تحميل الطلاب والأسر…</div>' +
      // طالب جديد
      '<section class="card" id="stNew" hidden><h2>تسجيل طالب جديد</h2>' +
      '<div class="row2"><div class="field"><label for="snName">اسم الطالب</label><input id="snName" placeholder="مثال: يوسف أحمد"></div>' +
      '<div class="field"><label for="snAge">العمر (اختياري)</label><input id="snAge" placeholder="مثال: 9 سنوات"></div></div>' +
      '<div class="field"><label>الأسرة</label><div class="seg" id="snFamSeg"><button type="button" class="on" data-fk="old">أسرة موجودة</button><button type="button" data-fk="new">أسرة جديدة</button></div></div>' +
      '<div id="snFamOld"><input id="snFamQ" type="search" autocomplete="off" placeholder="ابحث باسم ولي الأمر أو المعرّف أو اسم طالب" style="width:100%;margin-top:8px"><div id="snFamRes"></div><div class="note" id="snFamPicked" hidden></div></div>' +
      '<div id="snFamNew" hidden><input id="snParent" placeholder="اسم ولي الأمر كما سيُكتب في الشيت" style="width:100%;margin-top:8px"><div class="note">يُولَّد المعرّف (س.) تلقائيًا، ويُضاف «أ. » قبل الاسم.</div><label for="snPhone" style="display:block;margin-top:8px">رقم واتساب ولي الأمر (مطلوب)</label><input id="snPhone" inputmode="tel" placeholder="مثال: 201012345678" style="width:100%"><div class="note">منه يُولَّد رابط إرسال الفاتورة.</div></div>' +
      '<div class="row2"><div class="field"><label for="snPkg">الباقة الشهرية</label><input id="snPkg" inputmode="decimal" placeholder="عدد المجالس، مثال: 8"></div>' +
      '<div class="field"><label for="snPrice">سعر المجلس</label><input id="snPrice" inputmode="decimal" placeholder="0 = تطوّع"></div></div>' +
      '<div class="row2"><div class="field"><label for="snStart">تاريخ أول مجلس</label><input id="snStart" type="date"></div>' +
      '<div class="field"><label for="snPDays">أيام الدرس</label><input id="snPDays" placeholder="مثال: الأحد والأربعاء"></div></div>' +
      '<div class="field"><label for="snFee">رسوم التقييم المدفوعة (اختياري)</label><input id="snFee" inputmode="decimal" placeholder="مثال: 50"></div>' +
      '<div class="note" id="snPrev">اكتب الباقة وتاريخ أول مجلس وأيام الدرس، فيُحسب عدد مجالس هذا الشهر وفاتورته. اترك التاريخ فارغًا لتسجيل الباقة كاملة.</div>' +
      '<h2 style="margin-top:16px">إضافته إلى معلم (اختياري)</h2><div class="note">اترك المعلم فارغًا لتسجيله في «الأسر والطلاب» فقط، ثم أضِفه لاحقًا من «إضافة إلى معلم».</div>' + unit("sn") +
      '<div class="confirm" id="snConfirm" hidden></div><div class="actions"><button type="button" class="primary" id="snSave">تسجيل الطالب</button></div></section>' +
      '<section class="card" id="stDone" hidden><h2>✓ تم التسجيل</h2><div id="stDoneTxt"></div>' +
      '<div class="actions min-row" style="flex-wrap:wrap"><button type="button" class="primary small" id="stDoneAdd" hidden>➕ إضافته إلى معلم الآن</button><button type="button" class="ghost small" id="stDoneAgain">تسجيل طالب آخر</button></div></section>' +
      // إضافة أو نقل
      '<section class="card" id="stUnit" hidden><h2 id="stUnitHead">إضافة طالب إلى معلم</h2>' +
      '<div class="field"><label for="suQ">الطالب (بالاسم أو الكود أو ولي الأمر)</label><input id="suQ" type="search" autocomplete="off" placeholder="مثال: ط.0203 أو زين" style="width:100%"></div>' +
      '<div id="suRes"></div><div class="note" id="suPicked" hidden></div>' +
      '<div class="field" id="suFromWrap" hidden><label for="suFrom">من معلم</label><select id="suFrom" class="date-sel" style="width:100%"></select></div>' + unit("su") +
      '<div class="confirm" id="suConfirm" hidden></div><div class="actions"><button type="button" class="primary" id="suSave">إضافة</button></div>' +
      '<div class="note" id="suFoot"></div></section>' +
      // تحويل طالب من مجموعة إلى فردي
      '<section class="card" id="stLeave" hidden><h2>تحويل طالب من مجموعة إلى فردي</h2>' +
      '<div class="field"><label for="lvQ">الطالب (بالاسم أو الكود أو ولي الأمر)</label><input id="lvQ" type="search" autocomplete="off" placeholder="مثال: ط.0203 أو زين" style="width:100%"></div>' +
      '<div id="lvRes"></div><div class="note" id="lvPicked" hidden></div>' +
      '<div class="field"><label for="lvTeacher">المعلم</label><select id="lvTeacher" class="date-sel" style="width:100%"></select></div>' +
      '<div class="confirm" id="lvInfo" hidden></div>' +
      '<div class="row2"><div class="field"><label for="lvCat">فئة المجلس الفردي</label><input id="lvCat" placeholder="مجلس فردي"></div>' +
      '<div class="field"><label for="lvRate">أجر الساعة للمعلم</label><input id="lvRate" inputmode="decimal" value="70"></div></div>' +
      '<div class="field" id="lvStartWrap" hidden><label for="lvStart">تاريخ بدء المجلس الفردي</label><input id="lvStart" type="date"><div class="note">للمجموعة مجالس هذا الشهر، فيُفتح للطالب عمود فردي من هذا التاريخ ويبقى عموده القديم لما قبله.</div></div>' +
      '<div class="field" id="lvOtherWrap" hidden><label for="lvOther" id="lvOtherLbl">أجر الساعة الفردي للطالب الباقي</label><input id="lvOther" inputmode="decimal" value="70"><div class="note">لن يبقى في المجموعة غيره، فيُحوَّل هو أيضًا إلى فردي.</div></div>' +
      '<div class="confirm" id="lvConfirm" hidden></div><div class="actions"><button type="button" class="primary" id="lvSave">تحويل</button></div>' +
      '<div class="note">إن لم تأخذ المجموعة مجالس هذا الشهر يتحول الطالب مباشرة. وإن أخذت: يبقى عموده القديم لما قبل التاريخ المختار (بخانات رمادية بعده) ويُفتح له عمود فردي بالكود نفسه، ويُحذف عمود المجموعة من الشهر القادم.</div></section></div>');

    $("stSeg").addEventListener("click", function (e) { var b = e.target.closest("[data-stm]"); if (b && !stBusy) stMode(b.getAttribute("data-stm")); });
    $("snFamSeg").addEventListener("click", function (e) {
      var b = e.target.closest("[data-fk]"); if (!b) return;
      $("snFamSeg").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
      $("snFamOld").hidden = b.getAttribute("data-fk") !== "old"; $("snFamNew").hidden = b.getAttribute("data-fk") !== "new";
      stDisarm();
    });
    $("snFamQ").addEventListener("input", function () {
      var q = norm($("snFamQ").value), box = $("snFamRes");
      if (!q || !STU) { box.innerHTML = ""; return; }
      var w = q.split(" ");
      var hits = STU.families.filter(function (f) { return w.every(function (x) { return f._k.indexOf(x) !== -1; }); }).slice(0, 8);
      box.innerHTML = hits.length ? hits.map(function (f) {
        return '<div class="inv-family-row" data-sf="' + esc(f.id) + '"><span class="inv-fname"><b>' + esc(f.name) + "</b><br><small>" + esc(f.id) + (f.kids ? " — " + esc(f.kids) : "") + "</small></span></div>";
      }).join("") : '<div class="note">لا توجد أسرة بهذا الاسم. اختر «أسرة جديدة».</div>';
    });
    $("snFamRes").addEventListener("click", function (e) {
      var r = e.target.closest("[data-sf]"); if (!r) return;
      stFam = STU.families.filter(function (f) { return f.id === r.getAttribute("data-sf"); })[0];
      $("snFamRes").innerHTML = ""; $("snFamQ").value = "";
      $("snFamPicked").innerHTML = "✓ <b>" + esc(stFam.name) + "</b> — " + esc(stFam.id) + (stFam.kids ? "<br>" + esc(stFam.kids) : "");
      $("snFamPicked").hidden = false;
      if ($("snPrice").value === "" && stFam.price !== "" && stFam.price !== undefined && stFam.price !== null) $("snPrice").value = stFam.price;
      stDisarm(); stPreview();
    });
    ["snPkg", "snPrice", "snStart", "snPDays"].forEach(function (k) { $(k).addEventListener("input", stPreview); $(k).addEventListener("change", stPreview); });
    ["sn", "su"].forEach(function (p) {
      $(p + "Teacher").addEventListener("change", function () { stLoadInfo(p); stDisarm(); });
      $(p + "Mode").addEventListener("change", function () {
        var m = $(p + "Mode").value;
        if (m === "single") { $(p + "Rate").value = 70; $(p + "Cat").placeholder = "مجلس فردي"; }
        if (m === "newgroup" || m === "pair") { $(p + "Rate").value = 130; $(p + "Cat").placeholder = "مجموعة"; }
        stModeUI(p); stDisarm();
      });
    });
    $("aStu").addEventListener("input", function (e) { if (e.target.id !== "suQ" && e.target.id !== "snFamQ") stDisarm(); });
    $("snSave").addEventListener("click", stRegister);
    $("stDoneAgain").addEventListener("click", function () {
      ["snName", "snAge", "snParent", "snPhone", "snPkg", "snPrice", "snPDays", "snFee", "snCat", "snDays", "snCalTime"].forEach(function (k) { $(k).value = ""; });
      $("snCalDays").querySelectorAll("input").forEach(function (i) { i.checked = false; }); calPerReset($("snCalWrap"));
      $("snStart").value = (AD && AD.today) || ""; $("snTeacher").value = ""; $("snMode").value = "single"; $("snRate").value = 70;
      stFam = null; $("snFamPicked").hidden = true; stInfo = null; stModeUI("sn");
      if (PF_STU_PANEL && PF_STU_PANEL.kind === "f") pfStuSelectFamily(PF_STU_PANEL.family);
      $("stDone").hidden = true; $("stNew").hidden = false; $("snPrev").textContent = "اكتب الباقة وتاريخ أول مجلس وأيام الدرس، فيُحسب عدد مجالس هذا الشهر وفاتورته. اترك التاريخ فارغًا لتسجيل الباقة كاملة.";
      $("snName").focus();
    });
    $("stDoneAdd").addEventListener("click", function () { var c = $("stDoneAdd").getAttribute("data-code"); stMode("add"); suPick(c); });
    $("suQ").addEventListener("input", function () {
      var q = norm($("suQ").value), box = $("suRes");
      if (!q || !STU) { box.innerHTML = ""; return; }
      var w = q.split(" ");
      var hits = STU.students.filter(function (s) { return w.every(function (x) { return s._k.indexOf(x) !== -1; }); }).slice(0, 8);
      box.innerHTML = hits.length ? hits.map(function (s) {
        return '<div class="inv-family-row" data-sc="' + esc(s.code) + '"><span class="inv-fname"><b>' + esc(s.name) + "</b>" + (s.active === false ? " <small>(متوقف)</small>" : "") +
          "<br><small>" + esc(s.code) + " — " + esc(s.parent) + (s.teachers ? " — لدى: " + pfTeacherLinks(s.teachers) : "") + "</small></span></div>";
      }).join("") : '<div class="note">لا توجد نتائج. إن كان طالبًا جديدًا فسجّله أولًا من «طالب جديد».</div>';
    });
    $("suRes").addEventListener("click", function (e) { var r = e.target.closest("[data-sc]"); if (r) suPick(r.getAttribute("data-sc")); });
    $("suFrom").addEventListener("change", stDisarm);
    $("suSave").addEventListener("click", suSave);
    $("lvSave").addEventListener("click", lvSave);
    $("lvQ").addEventListener("input", function () {
      var q = norm($("lvQ").value), box = $("lvRes");
      if (!q || !STU) { box.innerHTML = ""; return; }
      var w = q.split(" ");
      var hits = STU.students.filter(function (s) { return w.every(function (x) { return s._k.indexOf(x) !== -1; }); }).slice(0, 8);
      box.innerHTML = hits.length ? hits.map(function (s) {
        return '<div class="inv-family-row" data-lc="' + esc(s.code) + '"><span class="inv-fname"><b>' + esc(s.name) + "</b><br><small>" + esc(s.code) + " — " + esc(s.parent) + (s.teachers ? " — لدى: " + pfTeacherLinks(s.teachers) : "") + "</small></span></div>";
      }).join("") : '<div class="note">لا توجد نتائج.</div>';
    });
    $("lvRes").addEventListener("click", function (e) { var r = e.target.closest("[data-lc]"); if (r) lvPick(r.getAttribute("data-lc")); });
    $("lvTeacher").addEventListener("change", function () { lvLoad(); stDisarm(); });
  })();
  var lvPickSt = null, lvInfo = null;
  function lvPick(code) {
    lvPickSt = STU.students.filter(function (s) { return s.code === code; })[0];
    if (!lvPickSt) return;
    $("lvRes").innerHTML = ""; $("lvQ").value = "";
    $("lvPicked").innerHTML = "✓ <b>" + esc(lvPickSt.name) + "</b> — " + esc(lvPickSt.code) + "<br>ولي الأمر: " + esc(lvPickSt.parent) + (lvPickSt.teachers ? " — المعلمون الحاليون: " + pfTeacherLinks(lvPickSt.teachers) : "");
    $("lvPicked").hidden = false;
    $("lvTeacher").innerHTML = stOpts("");
    var cur = STU.teachers.filter(function (t) { return String(lvPickSt.teachers).indexOf(t) !== -1; });
    if (cur.length === 1) $("lvTeacher").value = cur[0];
    $("lvCat").value = "";
    lvLoad(); stDisarm();
  }
  function lvLoad() {
    lvInfo = null;
    $("lvInfo").hidden = true; $("lvStartWrap").hidden = true; $("lvOtherWrap").hidden = true;
    var t = $("lvTeacher").value;
    if (!lvPickSt || !t) return;
    var code = lvPickSt.code;
    api("stuLeaveInfo", { teacher: t, code: code }).then(function (r) {
      if ($("lvTeacher").value !== t || !lvPickSt || lvPickSt.code !== code) return;
      $("lvInfo").hidden = false;
      if (!r.inGroup) { $("lvInfo").textContent = "⚠ " + r.reason; return; }
      lvInfo = r;
      $("lvInfo").textContent = "المجموعة: " + r.groupLabel + (r.solo ? " — لن يبقى فيها غيره" + (r.stopped.length ? " (زميله الموقوف: " + r.stopped.map(function (x) { return x.name; }).join("، ") + ")" : "") + "، فيتحول عموده مكانه لكل الشهر بمجالسه كما هي"
        : (r.hasSessions ? " — أخذت مجالس هذا الشهر" : " — لم تأخذ مجالس هذا الشهر"));
      $("lvCat").placeholder = r.defaultCategory;
      if (!$("lvCat").value) $("lvCat").value = r.defaultCategory;
      $("lvStartWrap").hidden = !r.hasSessions || !!r.solo;
      if (r.others.length === 1) { $("lvOtherWrap").hidden = false; $("lvOtherLbl").textContent = "أجر الساعة الفردي للطالب الباقي: " + r.others[0].name; }
    }).catch(function (e) { showMsg("⚠ " + e.message, false); });
  }
  function lvSave() {
    if (stBusy || !STU) return;
    clearMsg();
    if (!lvPickSt) return showMsg("⚠ اختر الطالب أولًا.", false);
    var t = $("lvTeacher").value;
    if (!t) return showMsg("⚠ اختر المعلم.", false);
    if (!lvInfo || !lvInfo.inGroup) return showMsg("⚠ الطالب ليس في مجموعة لدى هذا المعلم.", false);
    var d = { code: lvPickSt.code, teacher: t, rate: $("lvRate").value.trim(), category: $("lvCat").value.trim(), startDate: $("lvStart").value, otherRate: $("lvOther").value.trim() };
    if (d.rate === "") return showMsg("⚠ اكتب أجر الساعة الفردي.", false);
    if (lvInfo.hasSessions && !lvInfo.solo && !d.startDate) return showMsg("⚠ اختر تاريخ بدء المجلس الفردي.", false);
    if (lvInfo.others.length === 1 && d.otherRate === "") return showMsg("⚠ اكتب أجر الساعة الفردي للطالب الباقي.", false);
    var txt = "سيتحول " + lvPickSt.name + " لدى " + t + " إلى فردي بأجر " + d.rate + " للساعة" +
      (lvInfo.solo ? " لكل الشهر (يتحول عموده مكانه بمجالسه)" : (lvInfo.hasSessions ? " ابتداءً من " + d.startDate + " (يبقى عموده القديم لما قبل ذلك)" : " مباشرة")) +
      (lvInfo.others.length === 1 ? "، ويتحول " + lvInfo.others[0].name + " أيضًا إلى فردي بأجر " + d.otherRate : "") + ".";
    if (!stArm("lvSave", "lvConfirm", JSON.stringify(d), txt)) return;
    stSend("stuLeave", d, "lvSave", 1, function (r) { showMsg(r.message, true); lvLoad(); });
  }
  function loadStu(force, cb, onErr) {
    if (STU && !force) { if (cb) cb(); else stShow(); return; }
    $("stLoading").hidden = false; $("stLoading").textContent = "جارٍ تحميل الطلاب والأسر…";
    api("stuData", {}).then(function (d) {
      STU = d;
      var kids = {};
      d.students.forEach(function (s) { s._k = norm(s.code + " " + s.name + " " + s.parent); (kids[s.fid] = kids[s.fid] || []).push(s.name); });
      d.families.forEach(function (f) { f.kids = (kids[f.id] || []).join("، "); f._k = norm(f.id + " " + f.name + " " + f.kids); });
      ["snTeacher", "suTeacher", "suFrom"].forEach(function (k) { var v = $(k).value; $(k).innerHTML = stOpts(v); });
      if (!$("snStart").value) $("snStart").value = (AD && AD.today) || "";
      $("stLoading").hidden = true;
      if (cb) cb(); else stShow();
    }).catch(function (e) { $("stLoading").textContent = "⚠ " + e.message; if (onErr) onErr(e.message); });
  }
  var stCur = "new";
  function stShow() {
    $("stNew").hidden = stCur !== "new" || !$("stDone").hidden;
    if (stCur !== "new") $("stDone").hidden = true;
    $("stUnit").hidden = stCur === "new" || stCur === "leave";
    $("stLeave").hidden = stCur !== "leave";
  }
  function stMode(m) {
    stCur = m; clearMsg();
    $("stSeg").querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-stm") === m); });
    if (m !== "new" && m !== "leave") {
      var mv = m === "move";
      $("stUnitHead").textContent = mv ? "نقل طالب إلى معلم آخر" : "إضافة طالب إلى معلم";
      $("suFromWrap").hidden = !mv; $("suTeacherLbl").textContent = mv ? "إلى معلم" : "المعلم";
      $("suFoot").textContent = mv
        ? "يُضاف إلى المعلم الجديد فورًا، ويبقى في تبويب الشهر الحالي لدى المعلم السابق حفاظًا على المجالس المسجَّلة، ثم يُحذف من تبويب الشهر القادم."
        : "يُضاف إلى تبويب الشهر الحالي، وإلى تبويب الشهر القادم إن كان قد أُنشئ.";
      suPreFrom();
    }
    stDisarm();
    if (STU) stShow();
  }
  function stModeUI(p) {
    var m = $(p + "Mode").value, tg = $(p + "Target");
    tg.hidden = !(m === "join" || m === "pair");
    $(p + "NewUnit").hidden = m === "join";
    $(p + "DaysWrap").hidden = m === "pair"; $(p + "CalWrap").hidden = m === "pair";
    if (!tg.hidden) {
      var info = p === "sn" ? stInfo : (stPick ? stPick._info : null);
      var items = !info ? [] : m === "join" ? info.groups.map(function (g) { return [g.start, g.label]; }) : info.singles.map(function (x) { return [x.code, x.label]; });
      tg.innerHTML = info ? (items.length ? items.map(function (i) { return '<option value="' + esc(i[0]) + '">' + esc(i[1]) + "</option>"; }).join("") : "<option value=''>لا يوجد</option>") : "<option value=''>اختر المعلم أولًا</option>";
    }
  }
  function stLoadInfo(p) {
    var t = $(p + "Teacher").value, code = p === "su" && stPick ? stPick.code : "";
    $(p + "Has").hidden = true;
    if (p === "sn") stInfo = null; else if (stPick) stPick._info = null;
    stModeUI(p);
    if (!t) return;
    $(p + "Target").innerHTML = "<option value=''>جارٍ التحميل…</option>";
    api("stuTeacherInfo", { teacher: t, code: code }).then(function (r) {
      if ($(p + "Teacher").value !== t) return;
      if (p === "sn") stInfo = r; else if (stPick) stPick._info = r;
      $(p + "Has").hidden = !(p === "su" && r.hasStudent);
      stModeUI(p);
    }).catch(function (e) { $(p + "Target").innerHTML = ""; showMsg("⚠ " + e.message, false); });
  }
  function stDisarm() {
    stArmed = "";
    $("snConfirm").hidden = true; $("suConfirm").hidden = true; $("lvConfirm").hidden = true;
    if (!stBusy) {
      $("snSave").textContent = "تسجيل الطالب"; $("snSave").classList.remove("confirming");
      $("suSave").textContent = stCur === "move" ? "نقل" : "إضافة"; $("suSave").classList.remove("confirming");
      $("lvSave").textContent = "تحويل"; $("lvSave").classList.remove("confirming");
    }
  }
  function stArm(btn, box, key, text) {
    if (stArmed === key) return true;
    stArmed = key; $(box).textContent = text + " اضغط مرة أخرى للتأكيد."; $(box).hidden = false;
    $(btn).textContent = "تأكيد"; $(btn).classList.add("confirming");
    return false;
  }
  function stPreview() {
    clearTimeout(stPrevT);
    stPrevT = setTimeout(function () {
      var pkg = digits($("snPkg").value), start = $("snStart").value, days = $("snPDays").value.trim(), box = $("snPrev");
      if (pkg === "" || isNaN(Number(pkg))) { box.textContent = "اكتب الباقة الشهرية أولًا."; return; }
      if (!start || !days) { box.textContent = "دون تاريخ بدء وأيام درس تُسجَّل الباقة كاملة (" + pkg + ")."; return; }
      box.textContent = "جارٍ الحساب…";
      api("evalPreview", { package: pkg, price: digits($("snPrice").value), startDate: start, firstDays: days })
        .then(function (r) { box.textContent = r.message || ""; }).catch(function (e) { box.textContent = "⚠ " + e.message; });
    }, 500);
  }
  var CAL_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  /* ساعة مختلفة لكل يوم في الموعد الثابت (السبت 4 والثلاثاء 4:30 مثلًا).
   * داخل أي .cal-wrap فيه .cal-days (خانات الأيام) وحقل الساعة: زر يفتح ساعة لكل يوم مختار.
   * الخادم يكتب صفًا في «مواعيد المجالس الثابتة» لكل ساعة، فيظهر لكل ساعة حدث متكرر في الكالندر. */
  function calPerHtml() { return '<button type="button" class="link-btn cal-per-btn" data-calper aria-expanded="false">ساعة مختلفة لكل يوم</button><div class="cal-per" hidden></div>'; }
  function calPerMain(wrap) { return wrap.querySelector('input[type=time]:not([data-cpd])'); }
  function calPerRender(wrap) {
    var box = wrap.querySelector(".cal-per"); if (!box || box.hidden) return;
    var old = {}; box.querySelectorAll("[data-cpd]").forEach(function (i) { old[i.getAttribute("data-cpd")] = i.value; });
    var main = calPerMain(wrap), def = main ? main.value : "";
    var days = Array.prototype.map.call(wrap.querySelectorAll(".cal-days input:checked"), function (i) { return i.value; }).sort(function (a, b) { return (Number(a) + 1) % 7 - (Number(b) + 1) % 7; });
    box.innerHTML = days.length ? days.map(function (i) {
      return '<label class="cal-per-row"><span>' + CAL_DAYS[i] + '</span><input type="time" data-cpd="' + i + '" value="' + esc(old[i] || def) + '" aria-label="ساعة يوم ' + CAL_DAYS[i] + '"></label>';
    }).join("") : '<div class="note">اختر الأيام أولًا.</div>';
  }
  // يعيد { time: أول ساعة، times: "6=16:00,2=16:30" أو "" إن تساوت الساعات، text: «السبت 4:00م والثلاثاء 4:30م» }
  function calSlots(wrap, cd, ct) {
    var per = {}, box = wrap && wrap.querySelector(".cal-per");
    if (box && !box.hidden) box.querySelectorAll("[data-cpd]").forEach(function (i) { if (i.value) per[i.getAttribute("data-cpd")] = i.value; });
    var tm = {}, order = [], groups = {};
    cd = cd.slice().sort(function (a, b) { return (Number(a) + 1) % 7 - (Number(b) + 1) % 7; });   // الأسبوع يبدأ بالسبت
    cd.forEach(function (i) { var x = per[i] || ct || ""; tm[i] = x; if (!x) return; if (!groups[x]) { groups[x] = []; order.push(x); } groups[x].push(i); });
    if (cd.some(function (i) { return !tm[i]; })) return { time: "", times: "", text: "" };
    var text = order.map(function (x) { return groups[x].map(function (i) { return CAL_DAYS[i]; }).join(" و") + " " + calTimeAr(x); }).join(" و");
    return { time: cd.length ? tm[cd[0]] : ct, times: order.length > 1 ? cd.map(function (i) { return i + "=" + tm[i]; }).join(",") : "", text: text };
  }
  function calPerReset(wrap) { var b = wrap && wrap.querySelector(".cal-per"); if (b) { b.hidden = true; b.innerHTML = ""; var t = wrap.querySelector("[data-calper]"); t.textContent = "ساعة مختلفة لكل يوم"; t.setAttribute("aria-expanded", "false"); } }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-calper]"); if (!b) return;
    var wrap = b.closest(".cal-wrap"), box = wrap.querySelector(".cal-per");
    if (box.hidden) { box.hidden = false; b.textContent = "ساعة واحدة لكل الأيام"; b.setAttribute("aria-expanded", "true"); calPerRender(wrap); }
    else calPerReset(wrap);
  });
  document.addEventListener("change", function (e) { if (e.target.closest && e.target.closest(".cal-days")) { var w = e.target.closest(".cal-wrap"); if (w) calPerRender(w); } });
  function calTimeAr(t) { var h = Number(t.slice(0, 2)), m = t.slice(3, 5); return (h % 12 || 12) + ":" + m + (h >= 12 ? "م" : "ص"); }
  function stUnitData(p) {
    var m = $(p + "Mode").value, d = { teacher: $(p + "Teacher").value, mode: m, category: $(p + "Cat").value.trim(), rate: digits($(p + "Rate").value), days: $(p + "Days").value.trim() };
    if (m === "join") d.groupStart = $(p + "Target").value;
    if (m === "pair") d.pairCode = $(p + "Target").value;
    if (m !== "join" && m !== "pair") {
      var cd = Array.prototype.map.call($(p + "CalDays").querySelectorAll("input:checked"), function (i) { return i.value; });
      var cs = calSlots($(p + "CalWrap"), cd, $(p + "CalTime").value);
      if (cd.length && cs.time) {
        d.calDays = cd.join(","); d.calTime = cs.time; d.calMin = $(p + "CalMin").value;
        if (cs.times) d.calTimes = cs.times;
        if (!d.days) d.days = cs.text;
      }
    }
    return d;
  }
  function stUnitCheck(p, d) {
    if (!d.teacher) return "اختر المعلم.";
    if (d.mode === "join" && !d.groupStart) return "اختر المجموعة.";
    if (d.mode === "pair" && !d.pairCode) return "اختر الطالب الفردي.";
    if (d.mode !== "join" && d.mode !== "pair" && ($(p + "CalDays").querySelector("input:checked") ? !calSlots($(p + "CalWrap"), Array.prototype.map.call($(p + "CalDays").querySelectorAll("input:checked"), function (i) { return i.value; }), $(p + "CalTime").value).time : !!$(p + "CalTime").value)) return "للموعد الثابت اختر يومًا واحدًا على الأقل وحدّد الساعة، أو اترك الحقلين فارغين.";
    if (d.mode !== "join" && (d.rate === "" || isNaN(Number(d.rate)))) return "اكتب أجر الساعة للمعلم (0 إن كان تطوّعًا).";
    return "";
  }
  function stUnitTxt(p, d) {
    return d.mode === "join" ? "ينضم إلى " + $(p + "Target").options[$(p + "Target").selectedIndex].text
      : d.mode === "pair" ? "مع " + $(p + "Target").options[$(p + "Target").selectedIndex].text + " ليصيرا مجموعة"
      : (d.mode === "newgroup" ? "مجموعة جديدة" : "مجلس فردي") + " بأجر " + d.rate + " للساعة" + (d.calDays ? "، ويُكتب موعده الأسبوعي (" + d.days + ") في الكالندر" : "");
  }
  function stRegister() {
    if (stBusy || !STU) return;
    clearMsg();
    var isNew = !$("snFamNew").hidden, name = $("snName").value.trim();
    var parent = isNew ? $("snParent").value.trim() : (stFam ? stFam.name : "");
    var pkg = digits($("snPkg").value), price = digits($("snPrice").value), start = $("snStart").value, pdays = $("snPDays").value.trim(), fee = digits($("snFee").value);
    if (!name) return showMsg("⚠ اكتب اسم الطالب.", false);
    if (!parent) return showMsg(isNew ? "⚠ اكتب اسم ولي الأمر." : "⚠ اختر الأسرة من القائمة، أو اختر «أسرة جديدة».", false);
    var wa = isNew ? waNorm($("snPhone").value) : "";
    if (isNew && waBad(wa)) return showMsg("⚠ " + waBad(wa), false);
    if (price === "" || isNaN(Number(price))) return showMsg("⚠ اكتب سعر المجلس (0 إن كان تطوّعًا).", false);
    if (pkg !== "" && isNaN(Number(pkg))) return showMsg("⚠ يجب أن تكون الباقة رقمًا.", false);
    if (pkg !== "" && start && !pdays) return showMsg("⚠ اكتب أيام الدرس لحساب مجالس هذا الشهر، أو أفرغ تاريخ أول مجلس لتسجيل الباقة كاملة.", false);
    if (fee !== "" && (isNaN(Number(fee)) || Number(fee) < 0)) return showMsg("⚠ يجب أن تكون رسوم التقييم رقمًا.", false);
    var u = stUnitData("sn");
    if (u.teacher) { var bad = stUnitCheck("sn", u); if (bad) return showMsg("⚠ " + bad, false); }
    var key = [name, $("snAge").value.trim(), parent, wa, isNew, pkg, price, start, pdays, fee, JSON.stringify(u)].join("|");
    if (!stArm("snSave", "snConfirm", key, "سيُسجَّل " + name + " لدى " + (isNew ? "أسرة جديدة: " : "") + parent + "، الباقة الشهرية " + (pkg || "—") + "، سعر المجلس " +
      (Number(price) === 0 ? "0 (تطوّع)" : price) + (fee ? "، ورسوم التقييم المدفوعة " + fee + " تُضاف رصيدًا للأسرة" : "") +
      (u.teacher ? "، ثم يُضاف إلى " + u.teacher + " (" + stUnitTxt("sn", u) + ")." : "، دون إضافته إلى معلم."))) return;
    if (stRegKey !== key) { stRegKey = key; stRegTok = stTok(); }
    var p = { name: name, age: $("snAge").value.trim(), parent: parent, newFamily: isNew, package: pkg, price: price, startDate: start, firstDays: pdays, evalFee: fee, regToken: stRegTok, waPhone: wa };
    Object.keys(u).forEach(function (k) { p[k] = u[k]; });
    stSend("stuRegister", p, "snSave", 1, function (r) {
      stRegKey = "";
      var g = r.reg, fm = g.firstMonth;
      if (!STU.students.some(function (s) { return s.code === g.code; })) {
        var s = { code: g.code, name: g.name, parent: g.parent, fid: g.familyId, price: g.price, teachers: r.message ? u.teacher : "", active: true };
        s._k = norm(s.code + " " + s.name + " " + s.parent); STU.students.push(s);
      }
      if (!STU.families.some(function (f) { return f.id === g.familyId; })) {
        var f = { id: g.familyId, name: g.parent, price: g.price, kids: g.name }; f._k = norm(f.id + " " + f.name + " " + f.kids); STU.families.push(f);
      }
      var h = "";
      if (g.existed) h += '<div class="confirm">هذا الطالب مسجَّل من قبل، فلم يُكرَّر.' + (g.filled && g.filled.length ? "<br>✓ أُكملت بياناته الناقصة: " + esc(g.filled.join("، ")) : "") +
        (g.diffs && g.diffs.length ? "<br>⚠ تختلف عمّا كتبته ولم تُغيَّر: " + esc(g.diffs.join("، ")) + "، فعدّلها من الشيت إن لزم." : "") + "</div>";
      h += "<b>" + esc(g.name) + "</b><br>كود الطالب: <b>" + esc(g.code) + "</b><br>ولي الأمر: " + esc(g.parent) + " — <b>" + esc(g.familyId) + "</b>" +
        (fm && fm.applies ? "<br>مجالس هذا الشهر: <b>" + esc(fm.sessions) + "</b> من " + esc(fm.monthly) + " (فاتورته " + esc(fm.total) + ")" + (fm.sessions < fm.monthly ? "، وتعود الباقة الشهرية كاملة بعد قفل الشهر." : "") : "") +
        (r.wa ? "<br>" + esc(waNote(r.wa)) : "") + (g.evalFee ? "<br>رسوم التقييم: <b>" + esc(g.evalFee) + "</b> أُضيفت رصيدًا للأسرة." : "") + (g.evalFeeError ? "<br>⚠ " + esc(g.evalFeeError) : "");
      if (r.message) h += '<div class="note" style="white-space:pre-line">' + esc(r.message) + "</div>";
      if (r.addError) h += '<div class="confirm">⚠ سُجّل الطالب لكن لم يُضَف إلى ' + pfTeacherLink(u.teacher) + ": " + esc(r.addError) + "<br>اضغط «إضافته إلى معلم الآن» للمحاولة مرة أخرى.</div>";
      $("stDoneTxt").innerHTML = h;
      $("stDoneAdd").hidden = !!r.message || !!PF_STU_PANEL; $("stDoneAdd").setAttribute("data-code", g.code);
      $("stNew").hidden = true; $("stDone").hidden = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }
  function suPick(code) {
    stPick = STU.students.filter(function (s) { return s.code === code; })[0];
    if (!stPick) return;
    $("suRes").innerHTML = ""; $("suQ").value = "";
    $("suPicked").innerHTML = "✓ <b>" + esc(stPick.name) + "</b> — " + esc(stPick.code) + "<br>ولي الأمر: " + esc(stPick.parent) + (stPick.teachers ? " — المعلمون الحاليون: " + pfTeacherLinks(stPick.teachers) : "");
    $("suPicked").hidden = false;
    suPreFrom(); stLoadInfo("su"); stDisarm();
  }
  function suPreFrom() {
    if (!stPick || stCur !== "move" || !STU) return;
    var cur = STU.teachers.filter(function (t) { return String(stPick.teachers).indexOf(t) !== -1; });
    if (cur.length === 1) $("suFrom").value = cur[0];
  }
  function suSave() {
    if (stBusy || !STU) return;
    clearMsg();
    if (!stPick) return showMsg("⚠ اختر الطالب أولًا.", false);
    var mv = stCur === "move", d = stUnitData("su"), bad = stUnitCheck("su", d);
    if (bad) return showMsg("⚠ " + bad, false);
    d.code = stPick.code;
    if (mv) {
      d.fromTeacher = $("suFrom").value;
      if (!d.fromTeacher) return showMsg("⚠ اختر المعلم المنقول منه.", false);
      if (d.fromTeacher === d.teacher && d.mode !== "join" && d.mode !== "newgroup")
        return showMsg("⚠ اختر مجموعة قائمة أو جديدة للنقل داخل جدول المعلم.", false);
    }
    var key = JSON.stringify(d) + mv;
    if (!stArm("suSave", "suConfirm", key, (mv ? "سيُنقل " + stPick.name +
      (d.fromTeacher === d.teacher ? " داخل جدول " + d.teacher + " من اليوم" : " من " + d.fromTeacher + " إلى " + d.teacher)
      : "سيُضاف " + stPick.name + " إلى " + d.teacher) + " (" + stUnitTxt("su", d) + ").")) return;
    var st = stPick;
    stSend(mv ? "stuMove" : "stuAdd", d, "suSave", 1, function (r) {
      var names = st.teachers ? String(st.teachers).split("، ") : [];
      if (names.indexOf(d.teacher) === -1) names.push(d.teacher);
      st.teachers = names.join("، ");
      showMsg(r.message, true);
      if (stPick === st) suPick(st.code);
    });
  }
  // غلاف مشترك لنافذتي «اسأل المدير» (fillAsk وdupAsk): يوضع في مضيف النوافذ، وEsc يعني «إلغاء»، والأزرار بسمة data-a.
  // cb(الإجراء، قيمة الراديو المختار باسم radioName). يُرجع العنصر ليملأه المنادي بـinnerHTML.
  function choiceOverlay(radioName, cb) {
    var ov = document.createElement("div");
    ov.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px";
    ovHost().appendChild(ov);
    function close(a) {
      var r = ov.querySelector("input[name=" + radioName + "]:checked"), val = r ? r.value : "";
      document.removeEventListener("keydown", onKey, true); ov.remove(); cb(a, val);
    }
    function onKey(e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close("cancel"); } }
    document.addEventListener("keydown", onKey, true);
    ov.addEventListener("click", function (e) {
      var a = e.target.getAttribute && e.target.getAttribute("data-a"); if (a) close(a);
    });
    return ov;
  }
  // قبل الإضافة لمعلم: هل أنشأ المعلم عمودًا للطالب بلا كود؟ فيُسأل المدير: يُكمل ذلك العمود أم يُضاف عمود جديد
  function fillAsk(c, teacher, cb) {
    var ov = choiceOverlay("fillCol", cb);
    var many = c.candidates.length > 1;
    ov.innerHTML = '<div class="card" role="dialog" aria-modal="true" style="max-width:460px;width:100%;max-height:85vh;overflow:auto">' +
      '<h3 style="margin-top:0">' + (many ? "وُجدت أعمدة" : "وُجد عمود") + " بهذا الاسم عند " + pfTeacherLink(teacher) + " بلا كود</h3>" +
      '<div class="note">في تبويب «' + esc(c.label) + '». إكمال العمود يكتب الناقص فقط (الكود وغيره) ولا يلمس الحصص المسجّلة.</div>' +
      c.candidates.map(function (x, i) {
        return '<label class="chk" style="display:block;margin:8px 0"><input type="radio" name="fillCol" value="' + x.col + '"' + (i === 0 ? " checked" : "") + "> العمود <b>" + esc(x.letter) + "</b> — " + esc(x.name) +
          " — مجالس مسجّلة: <b>" + numf(x.sessions) + "</b>" + (x.parent ? " — ولي الأمر: " + esc(x.parent) : "") + (x.category ? " — " + esc(x.category) : "") + "</label>";
      }).join("") +
      '<div class="actions min-row" style="flex-wrap:wrap;margin-top:12px"><button type="button" class="primary" data-a="fill">أكمل ' + (many ? "العمود المختار" : "هذا العمود") + '</button>' +
      '<button type="button" class="ghost" data-a="new">أضف عمودًا جديدًا</button><button type="button" class="ghost" data-a="cancel">إلغاء</button></div></div>';
  }
  /* منع تكرار كود الطالب: قبل إنشاء كود جديد يُبحث عن طالب بالاسم الأول نفسه في الأسرة نفسها (الخادم: DupGuard.gs).
     cb(null) لا مرشح، أو cb({ link: code }) أو cb({ fresh: true })، وabort() للإلغاء. خادم قديم لا يرجع dups فيمضي التسجيل كما كان. */
  function dupCheck(q, linkLabel, cb, abort) {
    api("stuCheck", Object.assign({ dup: 1 }, q)).then(function (r) {
      var list = r && r.dups ? r.dups : [];
      if (!list.length) return cb(null);
      dupAsk(list, q.name, linkLabel, function (a, code) {
        if (a === "cancel") return abort();
        cb(a === "link" ? { link: code } : { fresh: true });
      });
    }).catch(function () { cb(null); });   // تعذّر الفحص: يفحص الخادم نفسه قبل إنشاء الكود ويرفض إن وُجد مرشح
  }
  function dupAsk(list, name, linkLabel, cb) {
    var ov = choiceOverlay("dupCode", cb);
    ov.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-labelledby="dupAskT" style="max-width:480px;width:100%;max-height:85vh;overflow:auto">' +
      '<h3 id="dupAskT" style="margin-top:0">يوجد طالب مسجَّل يشبه «' + esc(name) + '»</h3>' +
      '<div class="note">وُجد في الأسرة نفسها طالب بالاسم الأول نفسه. إن كان هو نفسه فاربطه بكوده الموجود ولا تُنشئ له كودًا جديدًا.</div>' +
      list.map(function (x, i) {
        return '<label class="chk" style="display:block;margin:8px 0"><input type="radio" name="dupCode" value="' + esc(x.code) + '"' + (i === 0 ? " checked" : "") + "> <b><bdi>" + esc(x.code) + "</bdi></b> — " + esc(x.name) +
          " — ولي الأمر: " + esc(x.parent) + " (<bdi>" + esc(x.fid) + "</bdi>)" + (x.teachers ? " — " + esc(x.teachers) : "") +
          (x.active ? "" : " — <b>متوقف</b>") + ' <span class="note">(' + esc(x.why) + ")</span></label>";
      }).join("") +
      '<div class="actions min-row" style="flex-wrap:wrap;gap:8px;margin-top:12px"><button type="button" class="primary" data-a="link">' + esc(linkLabel) + "</button>" +
      '<button type="button" class="ghost" data-a="new">تسجيله طالبًا جديدًا بكود جديد</button><button type="button" class="ghost" data-a="cancel">إلغاء</button></div></div>';
    var first = ov.querySelector("[data-a=link]"); if (first) first.focus();
  }
  function fillCheck(p, go, abort) {
    if (p.fillChecked || !p.teacher || !(p.code || p.name)) return go();
    api("stuCheck", { code: p.code || "", name: p.name || "", teacher: p.teacher }).then(function (c) {
      if (!c || !c.candidates || !c.candidates.length) { p.fillChecked = 1; return go(); }
      fillAsk(c, p.teacher, function (a, col) {
        if (a === "cancel") return abort();
        p.fillChecked = 1; if (a === "fill") p.fillCol = col; go();
      });
    }).catch(function (e) {
      gaDialog({ msg: "تعذّر فحص أعمدة المعلم (" + String(e.message || e) + ").\nالمتابعة بإضافة عمود جديد؟", ok: "تابع", cancel: "إلغاء" }).then(function (yes) { if (yes) { p.fillChecked = 1; go(); } else abort(); });
    });
  }
  function stSend(action, p, btn, attempt, done) {
    if (attempt === 1 && action === "stuRegister" && !p.dupChecked) {
      stBusy = true; $(btn).disabled = true; $(btn).textContent = "جارٍ البحث عن طالب مسجَّل بالاسم نفسه…";
      var unlock = function () { stBusy = false; $(btn).disabled = false; };
      return dupCheck({ name: p.name, parent: p.parent, waPhone: p.waPhone, fid: PF_STU_PANEL && PF_STU_PANEL.kind === "f" ? PF_STU_PANEL.id : "" }, "فتح صفحة الطالب المسجَّل", function (c) {
        unlock();
        if (c && c.link) { stDisarm(); stRegKey = ""; return pfOpen("s", c.link); }
        p.dupChecked = 1; if (c && c.fresh) p.dupOk = 1;
        stSend(action, p, btn, 1, done);
      }, function () { unlock(); stDisarm(); });
    }
    if (attempt === 1 && !p.fillChecked && /^(stuAdd|stuMove|stuRegister)$/.test(action) && p.teacher &&
        !(action === "stuMove" && p.fromTeacher === p.teacher)) {
      stBusy = true; $(btn).disabled = true; $(btn).textContent = "جارٍ فحص أعمدة المعلم…";
      return fillCheck(p, function () { stBusy = false; $(btn).disabled = false; stSend(action, p, btn, 1, done); }, function () { stBusy = false; $(btn).disabled = false; stDisarm(); });
    }
    stBusy = true; $(btn).disabled = true; $(btn).classList.remove("confirming");
    $(btn).textContent = attempt > 1 ? "الشيت مشغول… جارٍ إعادة المحاولة (" + attempt + ")" : "جارٍ التنفيذ… قد يستغرق ذلك دقيقة";
    var call = action, body = p;
    if (PF_STU_PANEL) {
      if (PF_STU_PANEL.kind === "f") {
        call = "pfFamilyRegister";
        body = Object.assign({}, p, { fid: PF_STU_PANEL.id });
      } else {
        call = "pfStudentLesson";
        body = Object.assign({}, p, { operation: action, code: PF_STU_PANEL.id });
        if (PF_STU_PANEL.council) body.council = PF_STU_PANEL.council;
      }
    }
    api(call, body).then(function (r) {
      stBusy = false; $(btn).disabled = false; stDisarm(); done(r);
    }).catch(function (e) {
      var m = String(e.message || e);
      if (m.indexOf("BUSY:") === 0 && attempt < 4) { setTimeout(function () { stSend(action, p, btn, attempt + 1, done); }, 6000); return; }
      stBusy = false; $(btn).disabled = false; stDisarm();
      showMsg("⚠ " + (m.indexOf("BUSY:") === 0 ? m.slice(5).trim() : m), false);
    });
  }

  /* ---------- الحالة: إيقاف الطالب أو الأسرة وإعادة التفعيل، وحالة المعلمين، والفحص (منقولة من صفحة الإدارة) ---------- */
  var MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  var zCur = "student", zBusy = false, zArmed = "", zTok = "", zTokKey = "", zSt = null, zFam = null, zFSel = null, zFFam = null, zJustResumed = "", TCH = null, zCSt = null;
  var Z_PILL = { active: "✅ نشط", pending: "⏳ إيقاف معلّق", stopped: "⏸️ متوقف" };
  var T_PILL = { active: "✅ نشط", leave: "🏖️ في إجازة", stopping: "⏳ يتوقف بنهاية الشهر", stopped: "⏸️ متوقف" };
  var KIND_COLOR = { "حضر": "#ffffff", "تعويض": "#69db7b", "غياب دون تنبيه": "#ff6b6b", "تأجيل من المعلم": "#ffa94d", "تأجيل من الطالب": "#74c0fc", "انتهت مجالس الشهر": "#b096fb", "خانة غير مفهومة": "#eeeeee" };
  function nextLbl(l) {
    var p = String(l || "").trim().split(/\s+/), i = MONTHS_AR.indexOf(p[0]), y = Number(p[1]);
    if (i < 0 || !y) return "الشهر القادم";
    i++; if (i > 11) { i = 0; y++; }
    return MONTHS_AR[i] + " " + y;
  }
  function hs(n) {
    if (n === "" || n === null || n === undefined) return "—";
    n = Number(n);
    if (n === 1) return "مجلس واحد";
    if (n === 2) return "مجلسان";
    if (n >= 3 && n <= 10 && n === Math.floor(n)) return n + " مجالس";
    return n + " مجلسًا";
  }
  function zState(s) { return s.active === false ? "stopped" : (s.pending ? "pending" : "active"); }
  function zLn(k, v, cls) { return '<div class="ln' + (cls ? " " + cls : "") + '"><span>' + k + "</span><b>" + v + "</b></div>"; }
  function zBal(n, cu) { return n > 0 ? "عليها " + pmoney(n, cu) : (n < 0 ? "لها " + pmoney(-n, cu) : "مسدَّد بالكامل"); }
  function zCls(n) { return n > 0 ? "pos" : (n < 0 ? "neg" : ""); }
  function zStuHits(q, mark) {
    if (!q || !STU) return "";
    var w = norm(q).split(" ");
    var hits = STU.students.filter(function (s) { return w.every(function (x) { return s._k.indexOf(x) !== -1; }); }).slice(0, 8);
    return hits.length ? hits.map(function (s) {
      return '<div class="inv-family-row" data-zc="' + esc(s.code) + '"><span class="inv-fname"><b>' + esc(s.name) + "</b>" + (mark && zState(s) !== "active" ? " <small>(" + Z_PILL[zState(s)].replace(/^\S+\s/, "") + ")</small>" : "") +
        "<br><small>" + esc(s.code) + " — " + esc(s.parent) + (s.teachers ? " — لدى: " + pfTeacherLinks(s.teachers) : "") + "</small></span></div>";
    }).join("") : '<div class="note">لا توجد نتائج.</div>';
  }
  (function buildStatusTab() {
    var tabs = document.querySelector(".admin-tabs"), after = tabs && tabs.querySelector('[data-atab="students"]');
    if (!tabs || !after) return;
    after.insertAdjacentHTML("afterend", '<button type="button" class="tab" data-atab="status">الحالة والفحص</button>');
    var when = function (p, nextTxt, nowTxt) {
      return '<div class="field"><label>يسري الإيقاف</label><div class="seg" id="' + p + 'When"><button type="button" class="on" data-w="next">' + nextTxt + '</button><button type="button" data-w="now">' + nowTxt + "</button></div>" +
        '<div class="note" id="' + p + 'WhenNote"></div></div>';
    };
    $("adminView").insertAdjacentHTML("beforeend",
      '<style>#aZ input:not([type=checkbox]),#aZ select{width:100%;box-sizing:border-box}#aZ .row2{grid-template-columns:repeat(2,minmax(0,1fr))}' +
      '#aZ .money{border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin-top:8px;font-size:13.5px}#aZ .ln{display:flex;justify-content:space-between;gap:8px;padding:2px 0}' +
      '#aZ .ln b{font-variant-numeric:tabular-nums;white-space:nowrap}#aZ .res{border-top:1px dashed var(--line);margin-top:4px;padding-top:6px;font-weight:600}#aZ .pos{color:var(--danger)}#aZ .neg{color:var(--ok)}' +
      '#aZ .picked{background:var(--beige);border-radius:10px;padding:8px 10px;margin-top:8px;font-size:14px}#aZ .picked small{color:var(--muted)}' +
      '#aZ .verdict{font-weight:700;padding:6px 8px;border-radius:8px;margin-bottom:6px}#aZ .verdict.green{background:#e6f6ea;color:#1e6b34}#aZ .verdict.yellow{background:#fff4d6;color:#7a5a00}#aZ .verdict.red{background:#fde7e7;color:#a12a2a}' +
      '#aZ .evt{display:grid;grid-template-columns:82px 1fr auto;gap:6px;font-size:12.5px;padding:3px 0;border-top:1px dashed var(--line)}#aZ .evt .dt{display:inline-block;width:10px;height:10px;border-radius:3px;border:1px solid #ccc;margin-inline-end:4px;vertical-align:middle}' +
      '#aZ .chk-h{font-weight:700;font-size:13px;margin:8px 0 2px}#aZ .frow{display:grid;grid-template-columns:auto minmax(0,1fr) 70px 80px;gap:6px;align-items:center;padding:6px 0;border-top:1px dashed var(--line);font-size:14px}' +
      '#aZ .frow input[type=checkbox]{width:16px;height:16px}#aZ .seg button{min-width:0}</style>' +
      '<div id="aZ" hidden><section class="card"><div class="seg" id="zSeg"><button type="button" class="on" data-zm="student">طالب</button><button type="button" data-zm="family">أسرة كاملة</button>' +
      '<button type="button" data-zm="teacher">معلم</button><button type="button" data-zm="check">🔎 فحص</button></div></section>' +
      '<div id="zLoading" class="loading">جارٍ تحميل الطلاب والأسر…</div>' +
      // طالب
      '<section class="card" id="zStu" hidden><h2>إيقاف طالب أو إعادة تفعيله</h2>' +
      '<div class="field"><label for="zQ">الطالب (بالاسم أو الكود أو ولي الأمر)</label><input id="zQ" type="search" autocomplete="off" placeholder="مثال: ط.0203 أو زين"></div>' +
      '<div id="zRes"></div><div class="picked" id="zPicked" hidden></div><div class="money" id="zMoney" hidden></div>' +
      '<div id="zStopBox" hidden>' + when("zs", "من الشهر القادم", "من الآن") +
      '<div class="field"><label for="zReason">السبب (اختياري)</label><input id="zReason" placeholder="مثال: سفر، أو انتهاء الاشتراك"></div>' +
      '<div class="confirm" id="zStopConfirm" hidden></div><div class="actions"><button type="button" class="primary" id="zStopBtn">إيقاف الطالب</button></div>' +
      '<div class="note">يبقى عموده في تبويب الشهر الحالي لدى معلميه حفاظًا على المجالس المسجَّلة، ويُحذف من تبويب الشهر القادم، وتصير باقته صفرًا مع قفل الشهر.</div></div>' +
      '<div id="zPendBox" hidden><div class="confirm" id="zPendTxt"></div><div class="actions"><button type="button" class="primary" id="zCancelBtn">إلغاء الإيقاف</button></div></div>' +
      '<div id="zResumeBox" hidden><div class="row2"><div class="field"><label for="zPkg">الباقة (عدد المجالس)</label><input id="zPkg" inputmode="decimal" placeholder="مثال: 8"></div>' +
      '<div class="field"><label for="zPrice">سعر المجلس</label><input id="zPrice" inputmode="decimal" placeholder="0 = تطوّع"></div></div>' +
      '<div class="confirm" id="zResConfirm" hidden></div><div class="actions"><button type="button" class="primary" id="zResumeBtn">إعادة التفعيل</button></div>' +
      '<div class="note">تُضاف قيمة الباقة إلى فاتورة الأسرة لهذا الشهر. بعد التفعيل أضِفه إلى معلمه.</div></div>' +
      '<div class="actions"><button type="button" class="primary small" id="zToTeacher" hidden>➕ إضافته إلى معلم الآن</button></div></section>' +
      // أسرة
      '<section class="card" id="zFamCard" hidden><h2>إيقاف أسرة كاملة أو إعادة تفعيلها</h2>' +
      '<div class="field"><label for="zfQ">الأسرة (باسم ولي الأمر أو المعرّف أو اسم طالب)</label><input id="zfQ" type="search" autocomplete="off" placeholder="مثال: أماني أو س.0001"></div>' +
      '<div id="zfRes"></div><div class="picked" id="zfPicked" hidden></div><div class="money" id="zfMoney" hidden></div>' +
      '<div id="zfStopBox" hidden>' + when("zf", "من الشهر القادم", "من الآن") +
      '<div class="field"><label for="zfReason">السبب (اختياري)</label><input id="zfReason" placeholder="مثال: إجازة الأسرة، أو انتهاء الاشتراك"></div>' +
      '<div class="confirm" id="zfStopConfirm" hidden></div><div class="actions"><button type="button" class="primary" id="zfStopBtn">إيقاف الطلاب النشطين</button></div></div>' +
      '<div id="zfPendBox" hidden><div class="actions"><button type="button" class="ghost" id="zfCancelBtn">↩️ إلغاء الإيقاف المعلّق</button></div></div>' +
      '<div id="zfResumeBox" hidden><div class="chk-h">إعادة تفعيل الطلاب المتوقفين</div><div id="zfResList"></div>' +
      '<div class="confirm" id="zfResConfirm" hidden></div><div class="actions"><button type="button" class="primary" id="zfResumeBtn">إعادة تفعيل المحدَّدين</button></div>' +
      '<div class="note">تُضاف قيمة الباقات إلى فاتورة الأسرة لهذا الشهر. بعد التفعيل أضِف كل طالب إلى معلمه من «تسجيل ونقل».</div></div></section>' +
      // معلم
      '<section class="card" id="zTch" hidden><h2>حالة المعلم</h2><div id="ztLoading" class="loading">جارٍ تحميل المعلمين…</div>' +
      '<div class="field"><label for="ztSel">المعلم</label><select id="ztSel" class="date-sel"></select></div><div class="picked" id="ztInfo" hidden></div>' +
      '<div class="field" id="ztNoteWrap" hidden><label for="ztNote">ملاحظة (اختياري)</label><input id="ztNote" placeholder="مثال: إجازة حتى 15 نوفمبر"></div>' +
      '<div class="confirm" id="ztConfirm" hidden></div><div class="actions min-row" id="ztActions" style="flex-wrap:wrap"></div><div class="note" id="ztFoot"></div></section>' +
      // فحص
      '<section class="card" id="zChk" hidden><h2>فحص الحالة الفعلية لطالب</h2>' +
      '<div class="field"><label for="zcQ">الطالب (بالاسم أو الكود أو ولي الأمر)</label><input id="zcQ" type="search" autocomplete="off" placeholder="مثال: ط.0203 أو زين"></div>' +
      '<div id="zcRes"></div><div class="picked" id="zcPicked" hidden></div>' +
      '<div class="actions"><button type="button" class="ghost small" id="zcBtn" hidden>🔎 فحص حالته في شيتات المعلمين</button></div><div class="money" id="zcOut" hidden></div>' +
      '<div class="note">يقرأ شيتات المعلمين في الشهر الحالي والسابق، ولا يغيّر شيئًا. لإيقاف الطالب أو إعادة تفعيله استخدم «طالب».</div></section></div>');

    $("zSeg").addEventListener("click", function (e) { var b = e.target.closest("[data-zm]"); if (b && !zBusy) zMode(b.getAttribute("data-zm")); });
    ["zs", "zf"].forEach(function (p) {
      $(p + "When").addEventListener("click", function (e) {
        var b = e.target.closest("[data-w]"); if (!b) return;
        $(p + "When").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
        zDisarm(); if (p === "zs") zMoneyStu(); else zfMoney();
      });
    });
    $("aZ").addEventListener("input", function (e) { if (!/^(zQ|zfQ|zcQ|zvQ|zpQ|zpNew)$/.test(e.target.id)) zDisarm(); });
    $("zQ").addEventListener("input", function () { $("zRes").innerHTML = zStuHits($("zQ").value, true); });
    $("zRes").addEventListener("click", function (e) { var r = e.target.closest("[data-zc]"); if (r) zPick(r.getAttribute("data-zc")); });
    $("zStopBtn").addEventListener("click", zStop);
    $("zCancelBtn").addEventListener("click", zCancel);
    $("zResumeBtn").addEventListener("click", zResume);
    $("zToTeacher").addEventListener("click", function () {
      if (!zSt) return;
      var c = zSt.code;
      document.querySelector('[data-atab="students"]').click(); stMode("add");
      var go = function () { if (STU) suPick(c); };
      if (STU) go(); else setTimeout(go, 1500);
    });
    $("zfQ").addEventListener("input", function () {
      var q = norm($("zfQ").value), box = $("zfRes");
      if (!q || !STU) { box.innerHTML = ""; return; }
      var w = q.split(" ");
      var hits = STU.families.filter(function (f) { return w.every(function (x) { return f._k.indexOf(x) !== -1; }); }).slice(0, 8);
      box.innerHTML = hits.length ? hits.map(function (f) {
        return '<div class="inv-family-row" data-zf="' + esc(f.id) + '"><span class="inv-fname"><b>' + esc(f.name) + "</b><br><small>" + esc(f.id) + (f.kids ? " — " + esc(f.kids) : "") + "</small></span></div>";
      }).join("") : '<div class="note">لا توجد نتائج.</div>';
    });
    $("zfRes").addEventListener("click", function (e) {
      var r = e.target.closest("[data-zf]"); if (!r) return;
      zFSel = STU.families.filter(function (f) { return f.id === r.getAttribute("data-zf"); })[0];
      $("zfRes").innerHTML = ""; $("zfQ").value = ""; $("zfReason").value = ""; zSetWhen("zf", "next");
      zFFam = null; zfRender(true); zfLoadMoney();
    });
    $("zfStopBtn").addEventListener("click", zfStop);
    $("zfCancelBtn").addEventListener("click", zfCancel);
    $("zfResumeBtn").addEventListener("click", zfResume);
    $("ztSel").addEventListener("change", function () { clearMsg(); $("ztNote").value = ""; ztRender(); });
    $("ztActions").addEventListener("click", ztAct);
    $("zcQ").addEventListener("input", function () { $("zcRes").innerHTML = zStuHits($("zcQ").value, false); });
    $("zcRes").addEventListener("click", function (e) {
      var r = e.target.closest("[data-zc]"); if (!r) return;
      zCSt = STU.students.filter(function (s) { return s.code === r.getAttribute("data-zc"); })[0];
      if (!zCSt) return;
      $("zcRes").innerHTML = ""; $("zcQ").value = "";
      $("zcPicked").innerHTML = "<b>" + pfStu(zCSt.code, zCSt.name) + "</b> — " + esc(zCSt.code) + "<br><small>ولي الأمر: " + pfFam(zCSt.fid, zCSt.parent) + (zCSt.teachers ? " — لدى: " + pfTeacherLinks(zCSt.teachers) : "") + "</small>";
      $("zcPicked").hidden = false; $("zcBtn").hidden = false; $("zcOut").hidden = true;
      zCheck(false);
    });
    $("zcBtn").addEventListener("click", function () { zCheck(false); });
    $("zcOut").addEventListener("click", function (e) { if (e.target.id === "zcFull") zCheck(true); });
  })();
  /* ---------- فحص مالي للأسرة، وتعديل باقة الطالب ---------- */
  (function buildFinPkg() {
    var seg = $("zSeg"), aZ = $("aZ");
    if (!seg || !aZ) return;
    seg.insertAdjacentHTML("beforeend", '<button type="button" data-zm="fin">💰 فحص مالي</button><button type="button" data-zm="pkg">📦 باقة الطالب</button>');
    aZ.insertAdjacentHTML("beforeend",
      '<style>#aZ .fin-t{width:100%;border-collapse:collapse;font-size:13px;margin-top:6px}#aZ .fin-t th,#aZ .fin-t td{padding:5px 4px;border-top:1px dashed var(--line);text-align:center}#aZ .fin-t td:first-child{text-align:right}' +
      '#aZ .fin-flag{color:var(--danger);font-size:12px}#aZ .fin-scope{display:grid;gap:8px;margin:10px 0}#aZ .fin-scope label{display:flex;flex-direction:row;gap:10px;align-items:flex-start;margin:0;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--card);cursor:pointer;font-weight:400;line-height:1.7}#aZ .fin-scope label:has(input:checked){border-color:var(--green);background:rgba(46,125,50,.09)}#aZ .fin-scope input[type=radio]{width:18px!important;height:18px;flex:none;margin:4px 0 0;padding:0;accent-color:var(--green)}#aZ .fin-scope b{display:block;color:var(--green);font-size:15px}#aZ .fin-scope span{flex:1;min-width:0;font-size:14px}</style>' +
      '<section class="card" id="zFin" hidden><h2>الفحص المالي للأسرة</h2>' +
      '<div class="field"><label for="zvQ">الأسرة (باسم ولي الأمر أو المعرّف أو اسم طالب)</label><input id="zvQ" type="search" autocomplete="off" placeholder="مثال: أماني أو س.0001"></div>' +
      '<div id="zvRes"></div><div id="zvOut" class="money" hidden></div>' +
      '<div class="note">قراءة فقط من «الأسر والطلاب» و«ملخص ماليات الأسر» و«سجل المدفوعات»، ولا يغيّر شيئًا. المجالس المنجزة تُجمَّع من شيتات المعلمين في «تجميع مجالس المعلمين» وقد يتأخر ظهور مجلس اليوم حتى التجميع التالي.</div></section>' +
      '<section class="card" id="zPkgCard" hidden><h2>تعديل باقة الطالب وسعر المجلس</h2>' +
      '<div class="field"><label for="zpQ">الطالب (بالاسم أو الكود أو ولي الأمر)</label><input id="zpQ" type="search" autocomplete="off" placeholder="مثال: ط.0203 أو زين"></div>' +
      '<div id="zpRes"></div><div class="picked" id="zpPicked" hidden></div>' +
      '<div id="zpBox" hidden><div class="row2"><div class="field"><label for="zpNew">عدد مجالس الباقة الجديد</label><input id="zpNew" inputmode="decimal" placeholder="مثال: 8"></div>' +
      '<div class="field"><label for="zpPrice">سعر المجلس الجديد</label><input id="zpPrice" inputmode="decimal" placeholder="مثال: 125"></div></div>' +
      '<div class="fin-scope"><label><input type="radio" name="zpScope" value="month" checked><span><b>هذا الشهر فقط</b>تعود الباقة والسعر السابقان عند قفل الشهر.</span></label>' +
      '<label><input type="radio" name="zpScope" value="always"><span><b>من الآن وما بعده</b>تبقى الباقة والسعر الجديدان في الأشهر القادمة.</span></label></div>' +
      '<div class="confirm" id="zpConfirm" hidden></div><div class="actions"><button type="button" class="primary" id="zpBtn">حفظ الباقة</button></div>' +
      '<div class="note">يتغير عدد المجالس أو سعر المجلس في «الأسر والطلاب» فتتغير فاتورة الشهر، ولا يتغير أجر المعلم (يُحسب من أجر ساعته في شيته حسب فردي أو مجموعة)، والمجالس المرحّلة من الشهور المقفولة تبقى بسعرها القديم، ويُسجَّل كل تعديل في تبويب «سجل تعديل الباقات». الفواتير التي أُرسلت للأسرة قبل التعديل لا تتغير وحدها.</div></div></section>' +
      '<section class="card" id="zPkgFam" hidden><h2>تعديل سعر المجلس لأسرة</h2>' +
      '<div class="field"><label for="zgQ">الأسرة (باسم ولي الأمر أو المعرّف أو اسم طالب)</label><input id="zgQ" type="search" autocomplete="off" placeholder="مثال: أماني أو س.0001"></div>' +
      '<div id="zgRes"></div><div id="zgBox" hidden><div class="picked" id="zgPicked"></div>' +
      '<div class="row2"><div class="field"><label for="zgAll">سعر موحَّد لكل الطلاب</label><input id="zgAll" inputmode="decimal" placeholder="مثال: 125"></div>' +
      '<div class="field"><label>&nbsp;</label><button type="button" class="ghost" id="zgApply">تطبيق على الكل</button></div></div>' +
      '<div id="zgKids"></div>' +
      '<div class="fin-scope"><label><input type="radio" name="zgScope" value="month" checked><span><b>هذا الشهر فقط</b>يعود السعر السابق عند قفل الشهر.</span></label>' +
      '<label><input type="radio" name="zgScope" value="always"><span><b>من الآن وما بعده</b>يبقى السعر الجديد في الأشهر القادمة.</span></label></div>' +
      '<div class="confirm" id="zgConfirm" hidden></div><div class="actions"><button type="button" class="primary" id="zgBtn">حفظ الأسعار</button></div>' +
      '<div class="note">يمكنك تعديل سعر كل طالب على حدة، أو تطبيق سعر واحد على الجميع ثم تعديل من تشاء. لا يُحفظ إلا من تغيّر سعره، ويُتخطّى الطالب الموقوف. أجر المعلم لا يتغير.</div></div></section>');

    function famHits(q) {
      var w = norm(q).split(" ");
      return STU.families.filter(function (f) { return w.every(function (x) { return f._k.indexOf(x) !== -1; }); }).slice(0, 8);
    }
    $("zvQ").addEventListener("input", function () {
      var q = $("zvQ").value, box = $("zvRes");
      if (!norm(q) || !STU) { box.innerHTML = ""; return; }
      var hits = famHits(q);
      box.innerHTML = hits.length ? hits.map(function (f) {
        return '<div class="inv-family-row" data-zv="' + esc(f.id) + '"><span class="inv-fname"><b>' + esc(f.name) + "</b><br><small>" + esc(f.id) + (f.kids ? " — " + esc(f.kids) : "") + "</small></span></div>";
      }).join("") : '<div class="note">لا توجد نتائج.</div>';
    });
    $("zvRes").addEventListener("click", function (e) {
      var r = e.target.closest("[data-zv]"); if (!r) return;
      finLoad(r.getAttribute("data-zv"));
    });
    $("zvOut").addEventListener("click", function (e) {
      var b = e.target.closest("[data-fcheck],[data-fpkg]"); if (!b) return;
      if (b.hasAttribute("data-fcheck")) goCheck(b.getAttribute("data-fcheck")); else goPkg(b.getAttribute("data-fpkg"));
    });
    function finLoad(fid) {
      $("zvRes").innerHTML = ""; $("zvQ").value = "";
      var out = $("zvOut"); out.hidden = false; out.textContent = "جارٍ فحص الحالة المالية…";
      api("famFin", { familyId: fid }).then(finRender).catch(function (e) { out.textContent = "⚠ " + e.message; });
    }
    function finRender(r) {
      var f = r.family, usd = f && f.usd, pm = function (n) { return pmoney(n, usd); };
      var h = '<div class="verdict ' + (r.warnings.length || r.kids.some(function (k) { return k.flags.length; }) ? "yellow" : "green") + '">' +
        (r.warnings.length || r.kids.some(function (k) { return k.flags.length; }) ? "🟡 توجد ملاحظات للمراجعة" : "🟢 لا فروق ظاهرة") + "</div>";
      h += "<b>" + pfFam(r.familyId, f ? f.name : r.familyId) + "</b> — " + esc(r.familyId) + " — " + esc(r.month);
      if (f) {
        h += zLn("فاتورة الشهر (الملخص)", pm(f.invoice)) + zLn("المدفوع عن الشهر", pm(f.paid)) +
          zLn("رصيد مالي من الشهر السابق", pm(f.prior)) +
          zLn("قيمة المجالس المنجزة فعلًا", pm(r.sumConsumed)) +
          zLn("حالة السداد", esc(f.status || "—")) +
          '<div class="ln res ' + zCls(f.remaining) + '"><span>المتبقي</span><b>' + zBal(f.remaining, usd) + "</b></div>" +
          zLn("تقدير فاتورة الشهر القادم", pm(f.nextEstimate));
      }
      r.warnings.forEach(function (w) { h += '<div class="note" style="color:var(--danger);margin-top:4px">⚠ ' + esc(w) + "</div>"; });
      h += '<div class="chk-h">الطلاب: الفاتورة مقابل المجالس الفعلية</div><div style="overflow-x:auto"><table class="fin-t"><tr><th>الطالب</th><th>الباقة</th><th>أنجز</th><th>المتبقي</th><th>مرحّل</th><th>الفاتورة</th><th></th></tr>';
      r.kids.forEach(function (k) {
        h += "<tr><td><b>" + pfStu(k.code, k.name) + "</b>" + (k.active ? "" : " <small>(متوقف)</small>") + "<br><small>" + esc(k.code) + (k.teachers ? " — " + pfTeacherLinks(k.teachers) : "") + "</small>" +
          k.flags.map(function (x) { return '<div class="fin-flag">⚠ ' + esc(x) + "</div>"; }).join("") + "</td>" +
          "<td>" + numf(k.pkg, 2) + "</td><td>" + numf(k.done, 2) + "</td><td>" + numf(k.left, 2) + "</td><td>" + (k.carriedN ? numf(k.carriedN, 2) : "—") + "</td><td>" + pm(k.invoice) + "</td>" +
          '<td style="white-space:nowrap"><button type="button" class="ghost small" data-fcheck="' + esc(k.code) + '" title="فحص في شيتات المعلمين">🔎</button> <button type="button" class="ghost small" data-fpkg="' + esc(k.code) + '" title="تعديل الباقة">📦</button></td></tr>';
      });
      h += "</table></div>";
      h += '<div class="chk-h">آخر الدفعات</div>' + (r.payments.length ? r.payments.map(function (p) {
        return '<div class="evt"><span>' + esc(p.date ? (/^\d{4}-\d{2}-\d{2}$/.test(p.date) ? fmtDate(p.date) : p.date) : "—") + "</span><span>" + esc(p.month) + (p.method ? " — " + esc(p.method) : "") + (p.note ? " — " + esc(p.note) : "") + "</span><b>" + pm(p.amount) + "</b></div>";
      }).join("") : '<div class="note">لا توجد دفعات مسجَّلة لهذه الأسرة.</div>');
      $("zvOut").innerHTML = h; $("zvOut").hidden = false;
    }
    // من نتيجة الفحص المالي إلى فحص الطالب في شيتات المعلمين
    function goCheck(code) {
      var s = STU && STU.students.filter(function (x) { return x.code === code; })[0]; if (!s) return;
      zMode("check"); zCSt = s;
      $("zcRes").innerHTML = ""; $("zcQ").value = "";
      $("zcPicked").innerHTML = "<b>" + pfStu(s.code, s.name) + "</b> — " + esc(s.code) + "<br><small>ولي الأمر: " + pfFam(s.fid, s.parent) + (s.teachers ? " — لدى: " + pfTeacherLinks(s.teachers) : "") + "</small>";
      $("zcPicked").hidden = false; $("zcBtn").hidden = false; $("zcOut").hidden = true;
      zCheck(false);
    }

    /* باقة الطالب */
    var pk = null, pkArmed = false;
    function pkDisarm() { pkArmed = false; $("zpConfirm").hidden = true; $("zpBtn").textContent = "حفظ الباقة"; $("zpBtn").classList.remove("confirming"); }
    $("zpQ").addEventListener("input", function () {
      var q = $("zpQ").value, box = $("zpRes");
      if (!norm(q) || !STU) { box.innerHTML = ""; return; }
      var w = norm(q).split(" ");
      var hits = STU.students.filter(function (s) { return w.every(function (x) { return s._k.indexOf(x) !== -1; }); }).slice(0, 8);
      box.innerHTML = hits.length ? hits.map(function (s) {
        return '<div class="inv-family-row" data-zp="' + esc(s.code) + '"><span class="inv-fname"><b>' + esc(s.name) + "</b><br><small>" + esc(s.code) + " — " + esc(s.parent) + "</small></span></div>";
      }).join("") : '<div class="note">لا توجد نتائج.</div>';
    });
    $("zpRes").addEventListener("click", function (e) { var r = e.target.closest("[data-zp]"); if (r) pkLoad(r.getAttribute("data-zp")); });
    function goPkg(code) { zMode("pkg"); pkLoad(code); }
    function pkLoad(code) {
      $("zpRes").innerHTML = ""; $("zpQ").value = ""; pkDisarm();
      var p = $("zpPicked"); p.hidden = false; p.textContent = "جارٍ التحميل…"; $("zpBox").hidden = true;
      api("pkgGet", { code: code }).then(function (d) {
        pk = d;
        p.innerHTML = "<b>" + pfStu(d.code, d.name) + "</b> — " + esc(d.code) + "<br><small>ولي الأمر: " + pfFam(d.fid, d.parent) + (d.teachers ? " — لدى: " + pfTeacherLinks(d.teachers) : "") + "</small>" +
          zLn("الباقة الحالية (" + esc(d.month) + ")", hs(d.pkg)) + zLn("المنجز", hs(d.done)) + zLn("سعر المجلس", pmoney(d.rate)) + zLn("فاتورة الشهر", pmoney(d.invoice)) +
          (d.monthly !== null ? zLn("الباقة الشهرية المحفوظة", hs(d.monthly)) : "") + (d.monthlyPrice !== null && d.monthlyPrice !== undefined ? zLn("السعر الشهري المحفوظ", pmoney(d.monthlyPrice)) : "");
        $("zpNew").value = d.pkg; $("zpPrice").value = d.rate; $("zpBox").hidden = false;
        if (!d.hasMonthlyCol) document.querySelector('input[name="zpScope"][value="always"]').checked = true;
      }).catch(function (e) { p.textContent = "⚠ " + e.message; });
    }
    $("zpBox").addEventListener("input", pkDisarm);
    $("zpBox").addEventListener("change", pkDisarm);
    $("zpBtn").addEventListener("click", function () {
      if (!pk) return;
      var n = Number(digits($("zpNew").value)), pr = Number(digits($("zpPrice").value));
      if (isNaN(n) || $("zpNew").value.trim() === "" || n < 0 || n > 200) return showMsg("اكتب عدد مجالس صحيحًا بين 0 و200.", false);
      if (isNaN(pr) || $("zpPrice").value.trim() === "" || pr < 0 || pr > 10000) return showMsg("اكتب سعر مجلس صحيحًا (0 للتطوع).", false);
      var pkgCh = n !== Number(pk.pkg), priceCh = pr !== Number(pk.rate);
      if (!pkgCh && !priceCh) return showMsg("لم يتغير شيء عن القيم الحالية.", false);
      var scope = document.querySelector('input[name="zpScope"]:checked').value;
      if (!pkArmed) {
        pkArmed = true;
        $("zpConfirm").textContent = "ستصير " + [pkgCh ? "باقة " + pk.name + " " + hs(n) + " بدل " + hs(pk.pkg) : "", priceCh ? "سعر المجلس " + pmoney(pr) + " بدل " + pmoney(pk.rate) : ""].filter(String).join(" و") + (scope === "month" ? " لهذا الشهر فقط" : " من الآن وما بعده") + ". اضغط مرة أخرى للتأكيد.";
        $("zpConfirm").hidden = false; $("zpBtn").textContent = "تأكيد"; $("zpBtn").classList.add("confirming"); return;
      }
      var b = $("zpBtn"); b.disabled = true; b.textContent = "جارٍ الحفظ…";
      api("pkgSet", { code: pk.code, pkg: pkgCh ? n : "", price: priceCh ? pr : "", scope: scope }).then(function (res) {
        b.disabled = false; pkDisarm(); showMsg("✓ " + res.message, true); STU = null; pkLoad(pk.code);
      }).catch(function (e) { b.disabled = false; pkDisarm(); showMsg("⚠ " + e.message, false); });
    });

    /* سعر المجلس لأسرة كاملة */
    var gmSel = null, fmArmed = false;
    function fmDisarm() { fmArmed = false; $("zgConfirm").hidden = true; $("zgBtn").textContent = "حفظ الأسعار"; $("zgBtn").classList.remove("confirming"); }
    function fmKids() { return STU.students.filter(function (x) { return x.fid === gmSel.id; }); }
    $("zgQ").addEventListener("input", function () {
      var q = $("zgQ").value, box = $("zgRes");
      if (!norm(q) || !STU) { box.innerHTML = ""; return; }
      var hits = famHits(q);
      box.innerHTML = hits.length ? hits.map(function (f) {
        return '<div class="inv-family-row" data-zg="' + esc(f.id) + '"><span class="inv-fname"><b>' + esc(f.name) + "</b><br><small>" + esc(f.id) + (f.kids ? " — " + esc(f.kids) : "") + "</small></span></div>";
      }).join("") : '<div class="note">لا توجد نتائج.</div>';
    });
    $("zgRes").addEventListener("click", function (e) {
      var r = e.target.closest("[data-zg]"); if (!r) return;
      var id = r.getAttribute("data-zg");
      gmSel = STU.families.filter(function (f) { return f.id === id; })[0]; if (!gmSel) return;
      $("zgRes").innerHTML = ""; $("zgQ").value = ""; fmDisarm(); $("zgAll").value = "";
      $("zgPicked").innerHTML = "<b>" + esc(gmSel.name) + "</b> — " + esc(gmSel.id);
      $("zgKids").innerHTML = fmKids().map(function (k) {
        return '<div class="field"><label for="zgp_' + esc(k.code) + '">' + esc(k.name) + " — " + esc(k.code) + (k.active === false ? " (متوقف)" : "") + '</label><input class="zgp" data-code="' + esc(k.code) + '" data-old="' + esc(k.price) + '" id="zgp_' + esc(k.code) + '" inputmode="decimal" value="' + esc(k.price) + '"' + (k.active === false ? " disabled" : "") + "></div>";
      }).join("") || '<div class="note">لا طلاب في هذه الأسرة.</div>';
      $("zgBox").hidden = false;
    });
    $("zgApply").addEventListener("click", function () {
      var v = $("zgAll").value.trim(); if (v === "") return showMsg("اكتب السعر الموحَّد أولًا.", false);
      document.querySelectorAll("#zgKids .zgp:not([disabled])").forEach(function (i) { i.value = v; }); fmDisarm();
    });
    $("zgBox").addEventListener("input", fmDisarm);
    $("zgBox").addEventListener("change", fmDisarm);
    $("zgBtn").addEventListener("click", function () {
      if (!gmSel) return;
      var ch = [], bad = false;
      document.querySelectorAll("#zgKids .zgp:not([disabled])").forEach(function (i) {
        var raw = i.value.trim(), v = Number(digits(raw));
        if (raw === "" || isNaN(v) || v < 0 || v > 10000) { bad = true; return; }
        if (v !== Number(i.getAttribute("data-old"))) ch.push({ code: i.getAttribute("data-code"), v: v });
      });
      if (bad) return showMsg("اكتب سعرًا صحيحًا لكل طالب (0 للتطوع).", false);
      if (!ch.length) return showMsg("لم يتغير شيء عن الأسعار الحالية.", false);
      var scope = document.querySelector('input[name="zgScope"]:checked').value;
      if (!fmArmed) {
        fmArmed = true;
        $("zgConfirm").textContent = "ستتغير أسعار " + ch.length + " من الطلاب" + (scope === "month" ? " لهذا الشهر فقط" : " من الآن وما بعده") + ". اضغط مرة أخرى للتأكيد.";
        $("zgConfirm").hidden = false; $("zgBtn").textContent = "تأكيد"; $("zgBtn").classList.add("confirming"); return;
      }
      var b = $("zgBtn"); b.disabled = true; b.textContent = "جارٍ الحفظ…";
      var done = 0, errs = [];
      (function next() {
        if (!ch.length) {
          b.disabled = false; fmDisarm(); STU = null;
          showMsg((errs.length ? "⚠ " : "✓ ") + "حُفظ سعر " + done + " طالب." + (errs.length ? "\nتعذّر: " + errs.join("؛ ") : ""), !errs.length);
          return;
        }
        var c = ch.shift();
        api("pkgSet", { code: c.code, pkg: "", price: c.v, scope: scope }).then(function () { done++; next(); })
          .catch(function (e) { errs.push(c.code + " (" + e.message + ")"); next(); });
      })();
    });
  })();
  function zEnsure(cb) {
    if (STU) { $("zLoading").hidden = true; return cb(); }
    $("zLoading").hidden = false; $("zLoading").textContent = "جارٍ تحميل الطلاب والأسر…";
    loadStu(false, function () { $("zLoading").hidden = true; cb(); }, function (m) { $("zLoading").textContent = "⚠ " + m; });
  }
  function loadZ() { zMode(zCur); }
  function zMode(m) {
    zCur = m; clearMsg(); zDisarm();
    $("zSeg").querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-zm") === m); });
    ["zStu", "zFamCard", "zTch", "zChk", "zFin", "zPkgCard", "zPkgFam"].forEach(function (k) { $(k).hidden = true; });
    if (m === "teacher") { $("zLoading").hidden = true; $("zTch").hidden = false; return loadTch(); }
    zEnsure(function () { $({ student: "zStu", family: "zFamCard", check: "zChk", fin: "zFin", pkg: "zPkgCard" }[m]).hidden = false; if (m === "pkg") $("zPkgFam").hidden = false; });
  }
  function zSetWhen(p, w) { $(p + "When").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-w") === w); }); }
  function zWhen(p) { var b = $(p + "When").querySelector("button.on"); return b ? b.getAttribute("data-w") : "next"; }
  function zDisarm() {
    zArmed = "";
    ["zStopConfirm", "zResConfirm", "zfStopConfirm", "zfResConfirm", "ztConfirm"].forEach(function (k) { if ($(k)) $(k).hidden = true; });
    if (zBusy) return;
    var lbl = { zStopBtn: "إيقاف الطالب", zCancelBtn: "إلغاء الإيقاف", zResumeBtn: "إعادة التفعيل", zfStopBtn: "إيقاف الطلاب النشطين", zfCancelBtn: "↩️ إلغاء الإيقاف المعلّق", zfResumeBtn: "إعادة تفعيل المحدَّدين" };
    Object.keys(lbl).forEach(function (k) { if ($(k)) { $(k).textContent = $(k).getAttribute("data-label") || lbl[k]; $(k).classList.remove("confirming"); } });
    document.querySelectorAll("#ztActions button").forEach(function (b) { b.classList.remove("confirming"); b.textContent = b.getAttribute("data-label"); });
  }
  function zArm(key, btn, box, text) {
    if (zArmed === key) return true;
    zDisarm(); zArmed = key;
    if (box) { $(box).textContent = text + " اضغط مرة أخرى للتأكيد."; $(box).hidden = false; }
    btn.textContent = "تأكيد"; btn.classList.add("confirming");
    return false;
  }
  function zToken(key) { if (zTokKey !== key) { zTokKey = key; zTok = stTok(); } return zTok; }
  // تنفيذ دالة من دوال الشيت الرئيسي مع إعادة المحاولة إن كان الشيت مشغولًا
  function zRun(fn, arg, btn, done, attempt) {
    zBusy = true; btn.disabled = true; btn.classList.remove("confirming");
    btn.textContent = attempt > 1 ? "الشيت مشغول… جارٍ إعادة المحاولة (" + attempt + ")" : "جارٍ التنفيذ…";
    api("stCall", { fn: fn, arg: arg }).then(function (res) {
      var r = res.result || {};
      zBusy = false; btn.disabled = false; zTokKey = ""; zDisarm();
      showMsg((r.alreadySaved ? "✓ هذه العملية مسجَّلة من قبل ولم تُكرَّر.\n" : "") + (r.message || "✓ تم."), true);
      done(r);
    }).catch(function (e) {
      var m = String(e.message || e);
      if (m.indexOf("BUSY:") === 0 && attempt < 4) { setTimeout(function () { zRun(fn, arg, btn, done, attempt + 1); }, 6000); return; }
      zBusy = false; btn.disabled = false; zDisarm();
      showMsg("⚠ " + (m.indexOf("BUSY:") === 0 ? m.slice(5).trim() : m), false);
    });
  }
  function zLoadFamStatus(fid, cb) {
    api("payStatus", { familyId: fid }).then(cb).catch(function () { cb({ id: fid, error: true }); });
  }
  /* طالب */
  function zPick(code) {
    zSt = STU.students.filter(function (s) { return s.code === code; })[0];
    if (!zSt) return;
    zJustResumed = ""; $("zRes").innerHTML = ""; $("zQ").value = ""; $("zReason").value = ""; zSetWhen("zs", "next");
    $("zPkg").value = zSt.lastPkg !== "" && zSt.lastPkg !== undefined ? zSt.lastPkg : "";
    $("zPrice").value = zSt.price !== "" && zSt.price !== undefined ? zSt.price : "";
    zFam = null; zRender();
    var fid = zSt.fid;
    if (fid) zLoadFamStatus(fid, function (f) { if (zSt && zSt.fid === fid) { zFam = f; zMoneyStu(); } });
  }
  function zRender() {
    if (!zSt) return;
    var st = zState(zSt), next = nextLbl(STU.month);
    $("zPicked").innerHTML = "<b>" + pfStu(zSt.code, zSt.name) + "</b> — " + esc(zSt.code) + ' <span class="badge">' + Z_PILL[st] + "</span><br><small>ولي الأمر: " + pfFam(zSt.fid, zSt.parent) +
      (zSt.teachers ? " — لدى: " + pfTeacherLinks(zSt.teachers) : "") + (st !== "stopped" ? " — الباقة: " + hs(zSt.pkg) + " — حضر هذا الشهر: " + hs(zSt.used || 0) : "") + "</small>";
    $("zPicked").hidden = false;
    $("zStopBox").hidden = st !== "active"; $("zPendBox").hidden = st !== "pending"; $("zResumeBox").hidden = st !== "stopped";
    $("zToTeacher").hidden = zJustResumed !== zSt.code;
    $("zsWhenNote").textContent = zWhen("zs") === "now" ? "من الآن: تصير باقة هذا الشهر " + hs(zSt.used || 0) + " (ما حضره فعلًا)، فتنقص فاتورة الأسرة." : "من " + next + ": يُكمل باقة هذا الشهر (" + hs(zSt.pkg) + ").";
    if (st === "pending") {
      var p = zSt.pending;
      $("zPendTxt").textContent = "مسجَّل إيقافه " + (p.when === "now" ? "من الآن" : "من " + (p.label || next)) + "، ويُغلق نهائيًا مع قفل الشهر. يمكن إلغاؤه قبل ذلك" +
        (p.when === "now" && p.oldPkg !== "" && p.oldPkg !== undefined ? "، وتعود باقته إلى " + hs(p.oldPkg) + "." : ".");
    }
    zMoneyStu(); zDisarm();
  }
  function zMoneyStu() {
    var box = $("zMoney");
    if (!zSt) { box.hidden = true; return; }
    if (zCur === "student") $("zsWhenNote").textContent = zWhen("zs") === "now" ? "من الآن: تصير باقة هذا الشهر " + hs(zSt.used || 0) + " (ما حضره فعلًا)، فتنقص فاتورة الأسرة." : "من " + nextLbl(STU.month) + ": يُكمل باقة هذا الشهر (" + hs(zSt.pkg) + ").";
    var st = zState(zSt), price = Number(zSt.price) || 0, pkg = Number(zSt.pkg) || 0, used = Number(zSt.used) || 0;
    var left = Math.max(pkg - used, 0), unused = left * price, h = "";
    var cu = !!(zFam && zFam.usd) || (price > 0 && price < 50);
    if (zFam && !zFam.error) h += zLn("حساب الأسرة الآن (" + esc(zSt.parent) + ")", zBal(zFam.remaining, cu), zCls(zFam.remaining));
    else h += '<div class="note">' + (zFam ? "تعذّر تحميل حساب الأسرة." : "جارٍ تحميل حساب الأسرة…") + "</div>";
    if (st !== "stopped") {
      if (price === 0) h += zLn("قيمة المجالس المتبقية", "تطوّع، لا أثر مالي");
      else {
        h += zLn("المجالس المتبقية من باقته", hs(left) + " × " + numf(price, 2) + " = " + pmoney(unused, cu));
        if (zFam && !zFam.error && st === "active") {
          var after = Math.round((zFam.remaining - unused) * 100) / 100;
          h += '<div class="res">' + zLn(zWhen("zs") === "now" ? "حساب الأسرة بعد الإيقاف من الآن" : "حساب الأسرة بعد قفل الشهر (إن لم يحضر أكثر)", zBal(after, cu), zCls(after)) + "</div>";
          h += '<div class="note">' + (zWhen("zs") === "now" ? "تنقص فاتورة هذا الشهر فورًا بقيمة المجالس المتبقية." : "يُكمل باقته هذا الشهر، وما لا يحضره يُخصم من فاتورة الأسرة القادمة.") +
            (after < 0 ? " إن لم يكن للأسرة طلاب آخرون، فهذا مبلغ يُردّ إليها أو يبقى رصيدًا لها." : "") + "</div>";
        }
      }
    }
    box.innerHTML = h; box.hidden = false;
  }
  function zAfter() { var c = zSt && zSt.code; if (!c) return; zPick(c); }
  function zStop() {
    if (zBusy || !zSt) return;
    clearMsg();
    var when = zWhen("zs"), reason = $("zReason").value.trim(), key = ["stop", zSt.code, when, reason].join("|");
    if (!zArm(key, $("zStopBtn"), "zStopConfirm", "سيُوقَف " + zSt.name + " " + (when === "now" ? "من الآن، وتصير باقة هذا الشهر " + hs(zSt.used || 0) : "من " + nextLbl(STU.month) + "، ويُكمل باقة هذا الشهر") + ".")) return;
    var st = zSt;
    zRun("stopStudent", { code: st.code, when: when, reason: reason, token: zToken(key) }, $("zStopBtn"), function () {
      st.pending = { when: when, label: nextLbl(STU.month), oldPkg: st.pkg };
      if (when === "now") st.pkg = st.used || 0;
      zAfter();
    }, 1);
  }
  function zCancel() {
    if (zBusy || !zSt || !zSt.pending) return;
    clearMsg();
    var key = "unstop|" + zSt.code;
    if (!zArm(key, $("zCancelBtn"), null, "")) return;
    var st = zSt;
    zRun("cancelStudentStop", { code: st.code, token: zToken(key) }, $("zCancelBtn"), function () {
      if (st.pending.when === "now" && st.pending.oldPkg !== "" && st.pending.oldPkg !== undefined) st.pkg = st.pending.oldPkg;
      st.pending = null; zAfter();
    }, 1);
  }
  function zResume() {
    if (zBusy || !zSt) return;
    clearMsg();
    var pkg = digits($("zPkg").value), price = digits($("zPrice").value);
    if (pkg === "" || isNaN(Number(pkg))) return showMsg("⚠ اكتب عدد مجالس الباقة.", false);
    if (price !== "" && isNaN(Number(price))) return showMsg("⚠ يجب أن يكون سعر المجلس رقمًا.", false);
    var key = ["resume", zSt.code, pkg, price].join("|");
    if (!zArm(key, $("zResumeBtn"), "zResConfirm", "سيُعاد تفعيل " + zSt.name + " بباقة " + hs(pkg) + (price !== "" ? " وسعر " + (Number(price) === 0 ? "0 (تطوّع)" : price) : "") + ".")) return;
    var st = zSt;
    zRun("resumeStudent", { code: st.code, "package": pkg, price: price, token: zToken(key) }, $("zResumeBtn"), function () {
      st.active = true; st.pending = null; st.pkg = Number(pkg); st.used = st.used || 0;
      if (price !== "") st.price = Number(price);
      var c = st.code; zPick(c); zJustResumed = c; $("zToTeacher").hidden = false;
    }, 1);
  }
  /* أسرة */
  function zfKids() { return zFSel && STU ? STU.students.filter(function (s) { return s.fid === zFSel.id; }) : []; }
  function zfLoadMoney() { if (!zFSel) return; var id = zFSel.id; zLoadFamStatus(id, function (f) { if (zFSel && zFSel.id === id) { zFFam = f; zfMoney(); } }); }
  function zfRender(reset) {
    if (!zFSel) return;
    var kids = zfKids(), by = { active: [], pending: [], stopped: [] };
    kids.forEach(function (k) { by[zState(k)].push(k); });
    $("zfPicked").innerHTML = "<b>" + pfFam(zFSel.id, zFSel.name) + "</b> — " + esc(zFSel.id) + (kids.length ? kids.map(function (k) {
      var st = zState(k);
      return "<div><small>" + Z_PILL[st] + " — " + pfStu(k.code, k.name) + " (" + esc(k.code) + ")" + (st !== "stopped" ? " — الباقة " + hs(k.pkg) + "، حضر " + hs(k.used || 0) : "") + (k.teachers ? " — " + pfTeacherLinks(k.teachers) : "") + "</small></div>";
    }).join("") : "<div><small>لا يوجد طلاب مسجَّلون لهذه الأسرة.</small></div>");
    $("zfPicked").hidden = false;
    $("zfStopBox").hidden = !by.active.length; $("zfPendBox").hidden = !by.pending.length; $("zfResumeBox").hidden = !by.stopped.length;
    $("zfStopBtn").setAttribute("data-label", "إيقاف الطلاب النشطين (" + by.active.length + ")");
    $("zfCancelBtn").setAttribute("data-label", "↩️ إلغاء الإيقاف المعلّق (" + by.pending.length + ")");
    if (reset || !$("zfResList").querySelector(".frow[data-code]")) {
      $("zfResList").innerHTML = (by.stopped.length ? '<div class="frow" style="font-size:12px;color:var(--muted)"><span></span><span>الطالب</span><span>الباقة</span><span>سعر المجلس</span></div>' : "") + by.stopped.map(function (k) {
        return '<div class="frow" data-code="' + esc(k.code) + '"><input type="checkbox" checked><span>' + esc(k.name) + "</span>" +
          '<input type="text" inputmode="decimal" class="fpkg" placeholder="الباقة" value="' + esc(k.lastPkg !== "" && k.lastPkg !== undefined ? k.lastPkg : "") + '">' +
          '<input type="text" inputmode="decimal" class="fprice" placeholder="السعر" value="' + esc(k.price !== "" && k.price !== undefined ? k.price : "") + '"></div>';
      }).join("");
    }
    zDisarm(); zfMoney();
  }
  function zfMoney() {
    var box = $("zfMoney");
    if (!zFSel) { box.hidden = true; return; }
    $("zfWhenNote").textContent = zWhen("zf") === "now" ? "من الآن: تُحسب المجالس التي حضروها فقط." : "من " + nextLbl(STU.month) + ": يُكملون باقات هذا الشهر.";
    var cu = !!(zFFam && zFFam.usd), h = "";
    if (zFFam && !zFFam.error) h += zLn("حساب الأسرة الآن", zBal(zFFam.remaining, cu), zCls(zFFam.remaining));
    else h += '<div class="note">' + (zFFam ? "تعذّر تحميل حساب الأسرة." : "جارٍ تحميل حساب الأسرة…") + "</div>";
    var act = zfKids().filter(function (k) { return zState(k) === "active"; });
    var unused = Math.round(act.reduce(function (s, k) { return s + Math.max((Number(k.pkg) || 0) - (Number(k.used) || 0), 0) * (Number(k.price) || 0); }, 0) * 100) / 100;
    if (act.length) {
      h += zLn("قيمة المجالس المتبقية للطلاب النشطين", pmoney(unused, cu));
      if (zFFam && !zFFam.error) {
        var after = Math.round((zFFam.remaining - unused) * 100) / 100;
        h += '<div class="res">' + zLn(zWhen("zf") === "now" ? "حساب الأسرة بعد الإيقاف من الآن" : "حساب الأسرة بعد قفل الشهر (إن لم يحضروا أكثر)", zBal(after, cu), zCls(after)) + "</div>";
        if (after < 0) h += '<div class="note">إن توقفت الأسرة نهائيًا فهذا مبلغ يُردّ إليها، وإن كانت إجازة فيبقى رصيدًا لها يُخصم عند عودتها.</div>';
      }
    }
    box.innerHTML = h; box.hidden = false;
  }
  function zfDone() {
    var id = zFSel && zFSel.id;
    loadStu(true, function () { zFSel = STU.families.filter(function (f) { return f.id === id; })[0] || zFSel; zFFam = null; zfRender(true); zfLoadMoney(); });
  }
  function zfStop() {
    if (zBusy || !zFSel) return;
    clearMsg();
    var n = zfKids().filter(function (k) { return zState(k) === "active"; }).length, when = zWhen("zf"), reason = $("zfReason").value.trim(), key = ["fstop", zFSel.id, when, reason].join("|");
    if (!zArm(key, $("zfStopBtn"), "zfStopConfirm", "سيُوقَف " + (n === 1 ? "طالب واحد" : n === 2 ? "طالبان" : n + " طلاب") + " من أسرة " + zFSel.name + " " + (when === "now" ? "من الآن" : "من " + nextLbl(STU.month)) + ".")) return;
    zRun("stopFamily", { fid: zFSel.id, when: when, reason: reason, token: zToken(key) }, $("zfStopBtn"), zfDone, 1);
  }
  function zfCancel() {
    if (zBusy || !zFSel) return;
    clearMsg();
    var key = "funstop|" + zFSel.id;
    if (!zArm(key, $("zfCancelBtn"), null, "")) return;
    zRun("cancelFamilyStop", { fid: zFSel.id, token: zToken(key) }, $("zfCancelBtn"), zfDone, 1);
  }
  function zfResume() {
    if (zBusy || !zFSel) return;
    clearMsg();
    var items = [], bad = "";
    document.querySelectorAll("#zfResList .frow[data-code]").forEach(function (row) {
      if (!row.querySelector("input[type=checkbox]").checked) return;
      var code = row.getAttribute("data-code"), k = STU.students.filter(function (s) { return s.code === code; })[0];
      var pkg = digits(row.querySelector(".fpkg").value), price = digits(row.querySelector(".fprice").value);
      if (!bad && (pkg === "" || isNaN(Number(pkg)))) bad = "اكتب عدد مجالس الباقة لـ" + k.name + ".";
      if (!bad && price !== "" && isNaN(Number(price))) bad = "يجب أن يكون سعر المجلس رقمًا لـ" + k.name + ".";
      items.push({ code: code, name: k.name, "package": pkg, price: price });
    });
    if (bad) return showMsg("⚠ " + bad, false);
    if (!items.length) return showMsg("⚠ حدّد طالبًا واحدًا على الأقل.", false);
    var key = "fresume|" + JSON.stringify(items);
    if (!zArm(key, $("zfResumeBtn"), "zfResConfirm", "سيُعاد تفعيل: " + items.map(function (i) { return i.name + " (" + hs(i["package"]) + ")"; }).join("، ") + ".")) return;
    zRun("resumeFamily", { fid: zFSel.id, items: items, token: zToken(key) }, $("zfResumeBtn"), zfDone, 1);
  }
  /* معلم */
  function loadTch(keep) {
    $("ztLoading").hidden = false; $("ztLoading").textContent = "جارٍ تحميل المعلمين…";
    api("stCall", { fn: "getTeacherStatusData" }).then(function (res) {
      TCH = res.result; $("ztLoading").hidden = true;
      var cur = keep || $("ztSel").value, order = { active: 0, leave: 1, stopping: 2, stopped: 3 };
      var list = TCH.teachers.slice().sort(function (a, b) { return order[a.state] - order[b.state]; });
      $("ztSel").innerHTML = '<option value="">— اختر —</option>' + list.map(function (t) { return '<option value="' + esc(t.name) + '">' + esc(t.name) + " — " + T_PILL[t.state].replace(/^\S+\s/, "") + "</option>"; }).join("");
      $("ztSel").value = cur || ""; ztRender();
    }).catch(function (e) { $("ztLoading").textContent = "⚠ " + e.message; });
  }
  function ztCur() { return TCH && TCH.teachers.filter(function (t) { return t.name === $("ztSel").value; })[0]; }
  function ztRender() {
    var t = ztCur();
    $("ztInfo").hidden = !t; $("ztNoteWrap").hidden = !t || t.state === "stopping";
    $("ztActions").innerHTML = ""; $("ztFoot").textContent = ""; zDisarm();
    if (!t) return;
    var next = nextLbl(TCH.month);
    $("ztInfo").innerHTML = "<b>" + pfTeacherLink(t.name) + '</b> <span class="badge">' + T_PILL[t.state] + "</span>" + (t.state === "stopping" ? "<br><small>يتوقف بعد قفل " + esc(t.stopAfter) + "</small>" : "") +
      "<br><small>" + (t.students.length ? "طلابه الحاليون (" + t.students.length + "): " + esc(t.students.join("، ")) : "لا يوجد طلاب مسجَّلون لديه حاليًا.") + "</small>";
    var acts = { active: [["leave", "🏖️ تسجيل إجازة"], ["stop", "⏸️ إيقاف بنهاية الشهر"]], leave: [["endLeave", "✅ إنهاء الإجازة"], ["stop", "⏸️ إيقاف بنهاية الشهر"]],
      stopping: [["cancelStop", "↩️ إلغاء الإيقاف"]], stopped: [["resume", "▶️ إعادة التفعيل"]] }[t.state];
    $("ztActions").innerHTML = acts.map(function (a, i) { return '<button type="button" class="' + (i ? "ghost" : "primary") + ' small" data-act="' + a[0] + '" data-label="' + a[1] + '">' + a[1] + "</button>"; }).join("");
    $("ztFoot").textContent = {
      active: "الإجازة لا توقف قراءة مجالسه، وتمنع فقط تنبيه «توقف تسجيل المجالس». الإيقاف يسري بعد قفل الشهر الحالي حتى تُحسب مجالسه في الراتب، ولا يُنشأ له تبويب " + next + ".",
      leave: "الإيقاف يسري بعد قفل الشهر الحالي حتى تُحسب مجالسه في الراتب، ولا يُنشأ له تبويب " + next + ".",
      stopping: "مجالس هذا الشهر تُحسب كالمعتاد. انقل طلابه من «تسجيل ونقل» قبل نهاية الشهر.",
      stopped: "يعود «نشط» = نعم، ويُنشأ له تبويب الشهر الحالي إن لم يكن موجودًا."
    }[t.state];
  }
  function ztAct(e) {
    var b = e.target.closest("button[data-act]"); if (!b || zBusy) return;
    var t = ztCur(); if (!t) return;
    clearMsg();
    var act = b.getAttribute("data-act"), note = $("ztNote").value.trim(), key = [act, t.name, note].join("|");
    var txt = { leave: "ستُسجَّل إجازة " + t.name + ".", endLeave: "ستنتهي إجازة " + t.name + " ويعود نشطًا.",
      stop: "سيتوقف " + t.name + " بعد قفل " + TCH.month + (t.students.length ? "، وطلابه الحاليون (" + t.students.length + ") ينبغي نقلهم إلى معلمين آخرين" : "") + ".",
      cancelStop: "سيُلغى إيقاف " + t.name + ".", resume: "سيُعاد تفعيل " + t.name + "." }[act];
    if (!zArm(key, b, "ztConfirm", txt)) return;
    zRun("setTeacherStatus", { name: t.name, action: act, note: note, token: zToken(key) }, b, function () { $("ztNote").value = ""; STU = null; loadTch(t.name); }, 1);
  }
  /* فحص */
  function zCheck(full) {
    if (!zCSt || $("zcBtn").disabled) return;
    var code = zCSt.code, btn = $("zcBtn"), box = $("zcOut");
    btn.disabled = true; btn.textContent = full ? "جارٍ الفحص في شيتات كل المعلمين… قد يستغرق نصف دقيقة" : "جارٍ الفحص في شيت معلمه…";
    box.innerHTML = ""; box.hidden = true;
    api("stCall", { fn: "inspectStudent", arg: { code: code, full: full } }).then(function (res) {
      btn.disabled = false; btn.textContent = "🔎 إعادة الفحص";
      if (zCSt && zCSt.code === code) zRenderCheck(res.result);
    }).catch(function (e) { btn.disabled = false; btn.textContent = "🔎 فحص حالته في شيتات المعلمين"; showMsg("⚠ " + e.message, false); });
  }
  function zRenderCheck(r) {
    var h = '<div class="verdict ' + esc(r.verdict.level) + '">' + ({ green: "🟢 ", yellow: "🟡 ", red: "🔴 " }[r.verdict.level] || "") + esc(r.verdict.text) + "</div>";
    h += zLn("حالته في «الأسر والطلاب»", r.mainActive ? "نشط (1)" : "متوقف (0)");
    h += zLn("حضوره في " + esc(r.month), hs(r.verdict.curAttended) + " من باقة " + hs(r.pkg));
    if (r.warnings.length) h += '<div class="chk-h">تنبيهات</div>' + r.warnings.map(function (w) { return '<div class="note" style="color:var(--danger);margin-top:2px">⚠ ' + esc(w) + "</div>"; }).join("");
    h += '<div class="chk-h">أين يوجد</div>' + (r.places.length ? r.places.map(function (p) {
      return zLn(pfTeacherLink(p.teacher) + " — " + esc(p.month) + (p.days ? " — " + esc(p.days) : "") + (p.match === "name" ? " <small>(بالاسم فقط)</small>" : ""), hs(p.attended) + (p.last ? " — آخرها " + esc(p.last) : ""));
    }).join("") : '<div class="note">لم يُعثر عليه في أي شيت معلم في الشهر الحالي ولا السابق.</div>');
    if (r.events.length) h += '<div class="chk-h">آخر ما سُجّل له</div>' + r.events.map(function (e) {
      return '<div class="evt"><span>' + esc(e.date) + "</span><span><i class='dt' style='background:" + (KIND_COLOR[e.kind] || "#eee") + "'></i>" + esc(e.kind) + (e.note ? " (" + esc(e.note) + ")" : "") +
        " <small>— " + pfTeacherLink(e.teacher) + "</small></span><span>" + (e.minutes !== "" ? esc(e.minutes) + " د" : "") + "</span></div>";
    }).join("");
    if (r.log.length) h += '<div class="chk-h">سجل التنقلات والإيقاف</div>' + r.log.slice(-5).reverse().map(function (l) {
      return '<div class="note" style="margin-top:2px">' + esc(l.date) + " — " + esc(l.kind) + (l.from ? " من " + esc(l.from) : "") + (l.to ? " إلى " + esc(l.to) : "") + (l.state ? " (" + esc(l.state) + ")" : "") + "</div>";
    }).join("");
    var scope = { quick: "فحص سريع: فُحصت شيتات معلمه المذكور فقط (" + r.checked + " من " + r.total + ") لأنه وُجد عنده.", fallback: "لم يوجد عند معلمه المذكور، ففُحصت شيتات كل المعلمين (" + r.checked + ").",
      full: "فحص شامل: فُحصت شيتات " + r.checked + " معلمًا." }[r.scope] || ("فُحصت شيتات " + r.checked + " معلمًا.");
    h += '<div class="note">' + scope + (r.failed.length ? " وتعذّر فتح: " + esc(r.failed.join("، ")) + "." : "") + " الفحص للقراءة فقط ولا يغيّر شيئًا.</div>";
    if (r.scope === "quick") h += '<div class="actions"><button type="button" class="ghost small" id="zcFull">🔎 فحص شامل في كل الشيتات</button></div>';
    $("zcOut").innerHTML = h; $("zcOut").hidden = false;
  }

  /* ---------- تقرير التحصيل داخل تبويب «المالية» (قراءة فقط) ---------- */
  var CR = null;
  (function buildCollect() {
    var host = document.querySelector('[data-sec="money"]');
    if (!host) return;
    host.insertAdjacentHTML("beforeend",
      '<section class="card" id="crCard"><div class="min-row" style="justify-content:space-between"><h2 style="margin:0">الأسر المتأخرة في السداد</h2>' +
      '<button type="button" class="ghost small" id="crLoad">عرض التقرير</button></div>' +
      '<div class="note">قائمة الأسر التي بقي عليها مبلغ في الشهر المالي الحالي، مرتبةً من الأكبر، مع آخر دفعة لكل أسرة. للقراءة فقط.</div>' +
      '<div id="crBody"></div></section>' +
      '<section class="card" id="lgCard"><div class="min-row" style="justify-content:space-between"><h2 style="margin:0">فحص سجل المدفوعات</h2>' +
      '<button type="button" class="ghost small" id="lgLoad">عرض الفحص</button></div>' +
      '<div class="note">يكشف الدفعات التي لا تُعرف أسرتها، والمتطابقة في اليوم نفسه، وذات التاريخ الآجل. للقراءة فقط.</div>' +
      '<div id="lgBody"></div></section>');
    $("crLoad").addEventListener("click", loadCollect); $("lgLoad").addEventListener("click", loadCollect);
    $("crBody").addEventListener("click", function (e) {
      var w = e.target.closest("[data-crwa]");
      if (w) { var f = CR.late[Number(w.getAttribute("data-crwa"))]; if (f) window.open(crWaUrl(f), "_blank"); return; }
      var c = e.target.closest("[data-crcopy]");
      if (c) crCopy(CR.late[Number(c.getAttribute("data-crcopy"))], c);
    });
  })();
  function crMsg(f) {
    var cur = f.usd ? "دولار" : "جنيه";
    return "السلام عليكم ورحمة الله،\nنذكّركم بأن المتبقي من فاتورة غراس الأدب لشهر " + CR.month + " هو " + numf(f.remaining, 2) + " " + cur +
      (f.paid > 0 ? "، علمًا أنكم سدّدتم " + numf(f.paid, 2) + " " + cur + " منها" : "") +
      ".\n\nطرق الدفع (باسم عمر شرف):\n- إنستاباي: " + INSTAPAY_URL + "\n- فودافون كاش: " + VODAFONE_NUM + "\n\nجزاكم الله خيرًا.";
  }
  function crWaUrl(f) { return "https://wa.me/" + f.phone + "?text=" + encodeURIComponent(crMsg(f)); }
  function crCopy(f, btn) {
    if (!f) return;
    var old = btn.textContent;
    function ok() { btn.textContent = "✓ نُسخت"; setTimeout(function () { btn.textContent = old; }, 2000); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(crMsg(f)).then(ok, function () { gaCopyBox("انسخ الرسالة", crMsg(f)); });
    else gaCopyBox("انسخ الرسالة", crMsg(f));
  }
  function loadCollect() {
    $("crBody").innerHTML = $("lgBody").innerHTML = '<div class="loading">جارٍ قراءة الملخص وسجل المدفوعات…</div>';
    $("crLoad").disabled = true; $("lgLoad").disabled = true;
    api("collectReport", {}).then(function (r) { CR = r; renderCollect(); })
      .catch(function (e) { $("crBody").innerHTML = $("lgBody").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; })
      .then(function () { $("crLoad").disabled = false; $("lgLoad").disabled = false; $("crLoad").textContent = "تحديث التقرير"; $("lgLoad").textContent = "تحديث الفحص"; });
  }
  function crDays(f) {
    var n = f.daysSince;
    if (n === null) return "لا توجد دفعة مسجَّلة لها";
    if (n === 0) return "آخر دفعة اليوم";
    if (n === 1) return "آخر دفعة أمس";
    if (n === 2) return "آخر دفعة منذ يومين";
    return "آخر دفعة منذ " + n + (n <= 10 ? " أيام" : " يومًا");
  }
  function renderCollect() {
    var r = CR, h = "";
    if (!r.late.length) h += '<div class="note">✓ لا توجد أسر متأخرة في ' + esc(r.month) + ".</div>";
    else {
      var te = 0, tu = 0;
      r.late.forEach(function (f) { if (f.usd) tu += f.remaining; else te += f.remaining; });
      h += '<div class="note"><b>' + r.late.length + " أسرة</b> — إجمالي المتبقي: " + money(te) + (tu ? " + " + money(tu, true) : "") + "</div>";
      h += r.late.map(function (f, i) {
        var phone = f.phone ? "" : " disabled";
        return '<div class="inv-family-row" style="cursor:default"><span class="inv-fname"><b>' + esc(f.name) + "</b> <small>" + esc(f.id) + "</small><br><small>" +
          (f.paid > 0 ? "دفعت " + money(f.paid, f.usd) + " من " + money(f.invoice + f.previous, f.usd) : "الفاتورة " + money(f.invoice + f.previous, f.usd)) +
          " — " + crDays(f) + (f.lastDate ? " (" + esc(fmtDate(f.lastDate)) + ")" : "") + '</small></span><span class="inv-rem">' + money(f.remaining, f.usd) + "</span>" +
          '<span class="min-row"><button type="button" class="ghost small" data-crwa="' + i + '"' + phone + '>واتساب</button>' +
          '<button type="button" class="ghost small" data-crcopy="' + i + '">نسخ الرسالة</button></span></div>';
      }).join("");
    }
    var hl = r.health, bad = hl.unknown.length + hl.duplicates.length + hl.future.length;
    $("crBody").innerHTML = h; h = "";
    if (!bad) h += '<div class="note">✓ لا توجد مشكلات ظاهرة في ' + numf(r.payments) + " دفعة: كل دفعة لها أسرة معروفة، ولا تكرار في اليوم نفسه، ولا تواريخ مستقبلية.</div>";
    else {
      h += hl.unknown.length ? '<div class="confirm"><b>دفعات لا تُعرف أسرتها (' + hl.unknown.length + ")</b> — الاسم لا يطابق أي أسرة في الملخص، فلا تُحسب لأحد:" +
        hl.unknown.map(function (x) { return "<br>الصف " + x.row + ": " + esc(x.name || "—") + " — " + numf(x.amount, 2) + " — " + esc(x.month); }).join("") + "</div>" : "";
      h += hl.duplicates.length ? '<div class="confirm" style="margin-top:8px"><b>دفعات متطابقة في اليوم نفسه (' + hl.duplicates.length + ")</b> — الأسرة والمبلغ والشهر والتاريخ نفسها، فقد تكون مكررة:" +
        hl.duplicates.map(function (x) { return "<br>الصفان " + x.firstRow + " و" + x.row + ": " + esc(x.name) + " — " + numf(x.amount, 2) + " — " + esc(x.month) + " — " + esc(fmtDate(x.date)); }).join("") + "</div>" : "";
      h += hl.future.length ? '<div class="confirm" style="margin-top:8px"><b>دفعات بتاريخ لم يأتِ بعد (' + hl.future.length + ")</b>:" +
        hl.future.map(function (x) { return "<br>الصف " + x.row + ": " + esc(x.name) + " — " + numf(x.amount, 2) + " — " + esc(fmtDate(x.date)); }).join("") + "</div>" : "";
      h += '<div class="note">قد يكون التطابق مقصودًا (دفعتان بمبلغ واحد). لا يُحذف شيء تلقائيًا، وراجع الصفوف المذكورة في «سجل المدفوعات».</div>';
    }
    $("lgBody").innerHTML = h;
  }

  /* ---------- الإدارة: تبويب «دورات المعلمين» ---------- */
  var TCA = null, tcaEdit = "";
  (function buildTcTab() {
    var tabs = document.querySelector(".admin-tabs"), after = tabs && (tabs.querySelector('[data-atab="mreports"]') || tabs.querySelector('[data-atab="evals"]'));
    if (!tabs || !after || !$("adminView")) return;
    after.insertAdjacentHTML("afterend", '<button type="button" class="tab" data-atab="courses">دورات المعلمين</button>');
    $("adminView").insertAdjacentHTML("beforeend", '<div id="aTc" hidden>' +
      '<section class="card"><div class="min-row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">دورات المعلمين</h2>' +
      '<button type="button" class="primary small" id="tcAddBtn">➕ إضافة دورة</button></div>' +
      '<p class="note">الدورة الموقوتة (سيرة، خط، نحو المبتدئين…) لها عدد مجالس ثابت، وطلابها بلا أكواد. المعلم يسجّل حضورها من صفحته، ويُضاف مستحقها (عدد المجالس × أجر المجلس) إلى راتب الشهر الذي تكتمل فيه.</p>' +
      '<div class="seg" id="tcView" style="margin-top:6px"><button type="button" class="on" data-tv="جارية">جارية</button><button type="button" data-tv="انتهت">انتهت</button><button type="button" data-tv="ملغاة">ملغاة</button><button type="button" data-tv="">الكل</button></div>' +
      '<div class="msg" id="tcTopMsg" hidden></div><div id="tcAList"><div class="loading">جارٍ التحميل…</div></div></section>' +
      '<section class="card" id="tcEd" hidden><h2 id="tcEdH">إضافة دورة</h2>' +
      '<div class="row2"><div class="field"><label for="tceTeacher">المعلم</label><select id="tceTeacher" class="date-sel"></select></div>' +
      '<div class="field"><label for="tceTitle">اسم الدورة</label><input id="tceTitle" maxlength="80" placeholder="مثال: دورة السيرة"></div></div>' +
      '<div class="field"><label for="tceStudents">أسماء الطلاب (افصل بينها بفاصلة «،»)</label><textarea id="tceStudents" rows="2" placeholder="مثال: تالية، خديجة"></textarea></div>' +
      '<div class="row2"><div class="field"><label for="tceTotal">عدد المجالس</label><input id="tceTotal" inputmode="numeric" placeholder="16"></div>' +
      '<div class="field"><label for="tceRate">أجر المجلس للمعلم</label><input id="tceRate" inputmode="decimal" placeholder="130"></div></div>' +
      '<div class="row2"><div class="field"><label for="tceBefore">المنجز قبل البورتال</label><input id="tceBefore" inputmode="numeric" placeholder="0"></div>' +
      '<div class="field"><label>المستحق عند الانتهاء</label><div class="tc-big" id="tceAmt" style="font-size:18px;padding:8px 0">—</div></div></div>' +
      '<div class="field cal-wrap" id="tceCal"><label>الأيام والموعد</label><div class="cal-days">' + CAL_DAYS.map(function (n, i) { return '<label><input type="checkbox" value="' + i + '"><span>' + n + "</span></label>"; }).join("") + "</div>" +
      '<div class="row2"><div><label for="tceTime">الساعة</label><input id="tceTime" type="time"></div><div></div></div>' + calPerHtml() +
      '<label for="tceDays" style="margin-top:6px">نص الموعد (يُكتب من الاختيار أعلاه، ويمكن تعديله)</label><input id="tceDays" maxlength="120" placeholder="مثال: السبت 1:00م"></div>' +
      '<div class="field"><label for="tceNote">ملاحظة (اختياري)</label><input id="tceNote" maxlength="300"></div>' +
      '<div class="msg" id="tceMsg" hidden></div><div class="actions"><button type="button" class="ghost" id="tceCancel">إلغاء</button><button type="button" class="primary" id="tceSave">حفظ الدورة</button></div></section></div>');
    $("tcAddBtn").addEventListener("click", function () { tcaOpen(""); });
    $("tceCancel").addEventListener("click", function () { $("tcEd").hidden = true; tcaEdit = ""; });
    $("tceSave").addEventListener("click", tcaSave);
    ["tceTotal", "tceRate"].forEach(function (k) { $(k).addEventListener("input", tcaAmt); });
    var syncDays = function () {
      var cd = Array.prototype.map.call($("tceCal").querySelectorAll(".cal-days input:checked"), function (i) { return i.value; });
      var cs = calSlots($("tceCal"), cd, $("tceTime").value);
      if (cd.length && cs.text) $("tceDays").value = cs.text;
    };
    $("tceCal").addEventListener("change", syncDays); $("tceCal").addEventListener("input", function (e) { if (e.target.type === "time") syncDays(); });
    $("tcView").addEventListener("click", function (e) { var b = e.target.closest("[data-tv]"); if (!b) return; $("tcView").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); }); tcaRender(); });
    $("tcAList").addEventListener("click", function (e) {
      var ed = e.target.closest("[data-tce]"), dl = e.target.closest("[data-tcdl]"), op = e.target.closest("[data-tcop]");
      if (ed) tcaOpen(ed.getAttribute("data-tce"));
      if (dl) tcaDelete(dl.getAttribute("data-tcdl"), dl);
      if (op) { var c = tcaFind(op.getAttribute("data-tcop")); if (c) tcaRecs(c, op); }
    });
  })();
  function tcaFind(id) { return TCA ? TCA.courses.filter(function (c) { return c.id === id; })[0] || null : null; }
  function loadTc(force) {
    if (TCA && !force) { tcaRender(); return; }
    if (!TCA) $("tcAList").innerHTML = '<div class="loading">جارٍ التحميل…</div>';
    return api("tcList", {}).then(function (d) { TCA = d; tcaRender(); }).catch(function (e) { $("tcAList").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }
  function tcaRender() {
    if (!TCA) return;
    var on = $("tcView").querySelector("button.on"), v = on ? on.getAttribute("data-tv") : "";
    var l = TCA.courses.filter(function (c) { return !v || c.state === v; });
    $("tcAList").innerHTML = l.length ? l.map(function (c) {
      return '<div class="tc-row"><div><b>' + esc(c.title) + "</b> — " + pfTeacherLink(c.teacher) + "<br><small>" + esc(c.students.join("، ")) + (c.days ? " · " + esc(c.days) : "") + "</small>" + tcBar(c) +
        "<small>" + numf(c.done) + " من " + numf(c.total) + " · " + money(c.rate) + " للمجلس · المستحق " + money(c.amount) + (c.state === "انتهت" ? " في راتب " + esc(c.endMonth) : c.state === "ملغاة" ? " (ملغاة)" : "") + "</small></div>" +
        '<div class="tc-act"><button type="button" class="ghost small" data-tcop="' + esc(c.id) + '">الحضور (' + numf((c.recs || []).length) + ")</button>" +
        '<button type="button" class="ghost small" data-tce="' + esc(c.id) + '">تعديل</button>' +
        (c.state !== "ملغاة" ? '<button type="button" class="ghost small btn-danger" data-tcdl="' + esc(c.id) + '">' + ((c.recs || []).length ? "إلغاء" : "حذف") + "</button>" : "") + "</div>" +
        '<div class="tc-recs" data-tcr="' + esc(c.id) + '" hidden style="grid-column:1/-1"></div></div>';
    }).join("") : '<div class="note" style="margin-top:10px">لا دورات هنا.</div>';
  }
  function tcaRecs(c, btn) {
    var box = $("tcAList").querySelector('[data-tcr="' + c.id + '"]'); if (!box) return;
    box.hidden = !box.hidden; if (box.hidden) return;
    box.innerHTML = (c.recs || []).length ? c.recs.map(function (r) {
      return '<div class="tc-rec" style="cursor:default"><div><b>' + esc(tcWd(r.date) + " " + fmtDate(r.date)) + '</b><span class="tc-tag ' + (r.counted ? "yes" : "no") + '">' + (r.counted ? "يُحسب" : "لا يُحسب") + "</span><br><small>" + esc(tcRecText(r)) + (r.note ? " · " + esc(r.note) : "") + "</small></div>" +
        '<button type="button" class="ghost small btn-danger" data-tcrd="' + esc(r.id) + '">حذف</button></div>';
    }).join("") : '<div class="note">لم يُسجَّل حضور بعد.</div>';
    box.onclick = function (e) {
      var b = e.target.closest("[data-tcrd]"); if (!b) return;
      if (!gaOk("حذف هذا التسجيل من حضور الدورة؟ يُعاد حساب المنجز والمستحق.")) return;
      b.disabled = true;
      api("tcRecDel", { rec: b.getAttribute("data-tcrd") }).then(function (r) { if (r.warning) wlMsg("tcTopMsg", "⚠ " + r.warning, true); return loadTc(true); }).catch(function (err) { b.disabled = false; gaAlert("⚠ " + err.message); });
    };
  }
  function tcaAmt() {
    var t = Number(digits($("tceTotal").value)), r = Number(String(digits($("tceRate").value)).replace(/[٫,]/g, "."));
    $("tceAmt").textContent = t > 0 && r >= 0 && !isNaN(r) ? money(t * r) : "—";
  }
  function tcaOpen(id) {
    var c = id ? tcaFind(id) : null; tcaEdit = id || "";
    $("tceTeacher").innerHTML = '<option value="">— اختر —</option>' + (TCA ? TCA.teachers : []).map(function (n) { return "<option>" + esc(n) + "</option>"; }).join("");
    $("tceTeacher").value = c ? c.teacher : "";
    $("tceTitle").value = c ? c.title : ""; $("tceStudents").value = c ? c.students.join("، ") : "";
    $("tceTotal").value = c ? c.total : ""; $("tceRate").value = c ? c.rate : ""; $("tceBefore").value = c ? c.before : "";
    $("tceDays").value = c ? c.days || "" : ""; $("tceNote").value = c ? c.note || "" : ""; $("tceTime").value = "";
    $("tceCal").querySelectorAll(".cal-days input").forEach(function (i) { i.checked = false; }); calPerReset($("tceCal"));
    $("tcEdH").textContent = c ? "تعديل «" + c.title + "»" : "إضافة دورة";
    wlMsg("tceMsg", "");
    tcaAmt();
    $("tcEd").hidden = false; $("tceTitle").focus();
  }
  function tcaSave() {
    var b = $("tceSave"); if (b.disabled) return;
    var body = { id: tcaEdit, teacher: $("tceTeacher").value, title: $("tceTitle").value, students: $("tceStudents").value, total: digits($("tceTotal").value), rate: $("tceRate").value,
      before: digits($("tceBefore").value) || "0", days: $("tceDays").value, note: $("tceNote").value };
    if (!body.teacher) return wlMsg("tceMsg", "اختر المعلم.", true);
    if (!body.title.trim()) return wlMsg("tceMsg", "اكتب اسم الدورة.", true);
    b.disabled = true; b.textContent = "جارٍ الحفظ…";
    api("tcSave", body).then(function (r) {
      b.disabled = false; b.textContent = "حفظ الدورة"; $("tcEd").hidden = true; tcaEdit = "";
      wlMsg("tcTopMsg", r.warning ? "⚠ حُفظت الدورة، لكن: " + r.warning : "✓ حُفظت الدورة.", !!r.warning);
      return loadTc(true);
    }).catch(function (err) { b.disabled = false; b.textContent = "حفظ الدورة"; wlMsg("tceMsg", "⚠ " + err.message, true); });
  }
  function tcaDelete(id, btn) {
    var c = tcaFind(id); if (!c) return;
    var has = (c.recs || []).length;
    if (!gaOk(has ? "إلغاء دورة «" + c.title + "»؟ يبقى سجل حضورها، ويُزال مستحقها من الرواتب." : "حذف دورة «" + c.title + "»؟")) return;
    btn.disabled = true;
    api("tcDelete", { id: id }).then(function (r) { wlMsg("tcTopMsg", r.cancelled ? "✓ أُلغيت الدورة." : "✓ حُذفت الدورة.", false); return loadTc(true); }).catch(function (err) { btn.disabled = false; gaAlert("⚠ " + err.message); });
  }

  /* ---------- قوائم انتظار الدورات ---------- */
  var WL = null, wlCourse = "", wlView = "active", wlSel = null, wlBusy = false, wlArm = "", wlFam = null, wlCourseEdit = "";
  var WL_ACTIVE = ["منتظر", "تم التواصل"];
  function wlMoney(n, cur) { n = Number(n) || 0; return n.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " " + (cur || "ج"); }
  function wlNet(e) { return Math.round(((Number(e.paid) || 0) - (Number(e.out) || 0)) * 100) / 100; }
  function wlMsg(id, t, bad) { var b = $(id); if (!b) return; b.hidden = !t; b.className = "msg " + (bad ? "err" : "ok"); b.innerHTML = t ? esc(t).replace(/\n/g, "<br>") : ""; }
  (function buildWaitTab() {
    var tabs = document.querySelector(".admin-tabs"), after = tabs && (tabs.querySelector('[data-atab="status"]') || tabs.querySelector('[data-atab="evals"]'));
    if (!tabs || !after) return;
    after.insertAdjacentHTML("afterend", '<button type="button" class="tab" data-atab="waitlist">قوائم الانتظار</button>');
    $("adminView").insertAdjacentHTML("beforeend",
      '<style>#aWl input:not([type=checkbox]),#aWl select,#aWl textarea{width:100%;box-sizing:border-box}#aWl .row2{grid-template-columns:repeat(2,minmax(0,1fr))}' +
      '#aWl .wl-chips{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}#aWl .wl-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;padding:10px 4px;border-top:1px dashed var(--line);cursor:pointer}' +
      '#aWl .wl-row:hover,#aWl .wl-row.sel{background:var(--beige)}#aWl .wl-row small{color:var(--muted)}#aWl .wl-st{font-size:12px;font-weight:700;border-radius:999px;padding:2px 10px;white-space:nowrap;align-self:start}' +
      '#aWl .st0{background:#fff4d6;color:#7a5a00}#aWl .st1{background:#e3eefc;color:#1d4f91}#aWl .st2{background:#e3f3e7;color:#1e7a34}#aWl .st3{background:#eee;color:#666}' +
      '#aWl .mv{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;align-items:center;font-size:13.5px;padding:6px 0;border-top:1px dashed var(--line)}#aWl .mv b{font-variant-numeric:tabular-nums;white-space:nowrap}' +
      '#aWl .neg{color:var(--danger)}#aWl .pos{color:var(--ok)}#aWl .box{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin-top:12px}#aWl .box h3{margin:0 0 6px;font-size:14px;color:var(--green)}' +
      '#aWl .crow{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-top:1px dashed var(--line)}#aWl .chk{display:flex;gap:8px;align-items:flex-start;margin-top:8px;font-size:14px}#aWl .chk input{width:18px;height:18px;flex:none;margin-top:2px}' +
      '#aWl .hit{padding:8px 6px;border-top:1px dashed var(--line);cursor:pointer}#aWl .hit:hover{background:var(--beige)}</style>' +
      '<div id="aWl" hidden>' +
      // القائمة
      '<section class="card"><div class="min-row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">قوائم انتظار الدورات</h2>' +
      '<span class="min-row" style="gap:6px;flex-wrap:wrap">' +
      '<button type="button" class="ghost small" id="wlCopy">📋 نسخ الأرقام</button><button type="button" class="primary small" id="wlAddBtn">➕ إضافة طالب</button></span></div>' +
      '<div class="cards" id="wlKpis" style="margin-top:10px"></div>' +
      '<div class="wl-chips" id="wlCourses"></div>' +
      '<div class="seg" id="wlViewSeg"><button type="button" class="on" data-wv="active">المنتظرون</button><button type="button" data-wv="حُوِّل إلى طالب">حُوِّلوا إلى طلاب</button><button type="button" data-wv="انسحب">انسحبوا</button><button type="button" data-wv="all">الكل</button></div>' +
      '<input id="wlQ" type="search" autocomplete="off" placeholder="ابحث بالاسم أو رقم الهاتف" style="margin-top:8px">' +
      '<div class="msg" id="wlTopMsg" hidden></div><div id="wlList"><div class="loading">جارٍ التحميل…</div></div></section>' +
      // إضافة
      '<section class="card" id="wlAdd" hidden><h2>إضافة طالب إلى قائمة الانتظار</h2>' +
      '<div class="row2"><div class="field"><label for="waName">اسم الطالب</label><input id="waName" placeholder="مثال: يوسف أحمد"></div>' +
      '<div class="field"><label for="waPhone">رقم الهاتف</label><input id="waPhone" inputmode="tel" placeholder="مثال: 01012345678"></div></div>' +
      '<div class="field"><label for="waCourse">الدورة المنتظرة</label><select id="waCourse" class="date-sel"></select></div>' +
      '<div class="row2"><div class="field"><label for="waAge">السن</label><input id="waAge" placeholder="مثال: 9 سنوات"></div>' +
      '<div class="field"><label for="waDate">تاريخ التسجيل</label><input id="waDate" type="date"></div></div>' +
      '<div class="field"><label for="waNote">ملاحظات (اختياري)</label><textarea id="waNote" rows="2" placeholder="مثال: يفضّل المساء، أو عمره 10 سنوات"></textarea></div>' +
      '<div class="box"><h3>مبلغ الحجز (اختياري)</h3><div class="row2"><div class="field"><label for="waAmt">المبلغ المدفوع</label><input id="waAmt" inputmode="decimal" placeholder="اتركه فارغًا إن لم يدفع"></div>' +
      '<div class="field"><label for="waCur">العملة</label><select id="waCur" class="date-sel"></select></div></div>' +
      '<div class="row2"><div class="field"><label for="waMethod">طريقة الدفع</label><select id="waMethod" class="date-sel"></select></div>' +
      '<div class="field"><label for="waPayDate">تاريخ الدفع</label><input id="waPayDate" type="date"></div></div>' +
      '<div class="note">يُسجَّل المبلغ في تبويب «دفعات الحجز» ويدخل في «مجموع الوارد» لشهر الدفع في «التقرير المالي». لا يمس أرصدة الأسر.</div></div>' +
      '<div class="msg" id="waMsg" hidden></div><div class="actions"><button type="button" class="ghost" id="waCancel">إلغاء</button><button type="button" class="primary" id="waSave">حفظ</button></div></section>' +
      // التفاصيل
      '<section class="card" id="wlDet" hidden><div class="min-row" style="justify-content:space-between"><h2 style="margin:0" id="wdTitle"></h2><button type="button" class="link-btn" id="wdClose">إغلاق</button></div>' +
      '<div class="row2" style="margin-top:8px"><div class="field"><label for="wdName">اسم الطالب</label><input id="wdName"></div>' +
      '<div class="field"><label for="wdPhone">رقم الهاتف</label><input id="wdPhone" inputmode="tel"></div></div>' +
      '<div class="row2"><div class="field"><label for="wdCourse">الدورة</label><select id="wdCourse" class="date-sel"></select></div>' +
      '<div class="field"><label for="wdStatus">الحالة</label><select id="wdStatus" class="date-sel"></select></div></div>' +
      '<div class="row2"><div class="field"><label for="wdAge">السن</label><input id="wdAge" placeholder="مثال: 9 سنوات"></div><div class="field"><label for="wdDate">تاريخ التسجيل</label><input id="wdDate" type="date"></div></div>' +
      '<a class="ghost small" id="wdWa" target="_blank" rel="noopener" style="display:block;text-align:center;padding:9px 0;margin-bottom:8px">💬 مراسلته على واتساب</a>' +
      '<div class="field"><label for="wdNote">ملاحظات</label><textarea id="wdNote" rows="2"></textarea></div>' +
      '<div class="note" id="wdStatusNote" hidden></div>' +
      '<div class="msg" id="wdMsg" hidden></div><div class="actions"><button type="button" class="ghost btn-danger" id="wdDel">🗑 حذف من القائمة</button><button type="button" class="primary" id="wdSave">حفظ التعديل</button></div>' +
      // المال
      '<div class="box"><h3>مبلغ الحجز</h3><div id="wdMoney"></div>' +
      '<div class="seg" id="wpKind" style="margin-top:8px"><button type="button" class="on" data-wk="حجز">➕ دفعة حجز</button><button type="button" data-wk="استرداد">↩️ استرداد</button></div>' +
      '<div class="row2"><div class="field"><label for="wpAmt">المبلغ</label><input id="wpAmt" inputmode="decimal" placeholder="0"></div>' +
      '<div class="field"><label for="wpCur">العملة</label><select id="wpCur" class="date-sel"></select></div></div>' +
      '<div class="row2"><div class="field"><label for="wpMethod">طريقة الدفع</label><select id="wpMethod" class="date-sel"></select></div>' +
      '<div class="field"><label for="wpDate">التاريخ</label><input id="wpDate" type="date"></div></div>' +
      '<div class="field"><label for="wpNote">ملاحظة (اختياري)</label><input id="wpNote" placeholder="مثال: رقم التحويل"></div>' +
      '<div class="confirm" id="wpConfirm" hidden></div><div class="msg" id="wpMsg" hidden></div><div class="actions"><button type="button" class="primary" id="wpSave">تسجيل الدفعة</button></div></div>' +
      // التحويل إلى طالب
      '<div class="box" id="wcBox"><h3>تحويله إلى طالب</h3>' +
      '<div class="note">سجّل الطالب أولًا من «تسجيل ونقل»، ثم اختر أسرته هنا. <button type="button" class="link-btn" id="wcReg">فتح «طالب جديد» ببياناته</button></div>' +
      '<input id="wcQ" type="search" autocomplete="off" placeholder="ابحث باسم ولي الأمر أو المعرّف"><div id="wcRes"></div><div class="note" id="wcPicked" hidden></div>' +
      '<label class="chk" id="wcTrWrap" hidden><input type="checkbox" id="wcTr" checked><span id="wcTrTxt"></span></label>' +
      '<div class="confirm" id="wcConfirm" hidden></div><div class="msg" id="wcMsg" hidden></div><div class="actions"><button type="button" class="primary" id="wcSave">تحويله إلى طالب</button></div></div></section>' +
      // الدورات
      '<section class="card" id="wlCrs"><h2>الدورات</h2><div id="wlCrsList"></div>' +
      '<div class="box"><h3 id="wkH">إضافة دورة</h3><div class="row2"><div class="field"><label for="wkName">اسم الدورة</label><input id="wkName" placeholder="مثال: دورة العروض للكبار"></div>' +
      '<div class="field"><label for="wkState">الحالة</label><select id="wkState" class="date-sel"></select></div></div>' +
      '<div class="field"><label for="wkNote">ملاحظة (اختياري)</label><input id="wkNote" placeholder="مثال: تبدأ حين يكتمل العدد 8"></div>' +
      '<div class="msg" id="wkMsg" hidden></div><div class="actions"><button type="button" class="ghost" id="wkCancel" hidden>إلغاء التعديل</button><button type="button" class="primary" id="wkSave">إضافة الدورة</button></div></div></section>' +
      '</div>');

    $("wlCourses").addEventListener("click", function (e) { var b = e.target.closest("[data-wc]"); if (!b) return; wlCourse = b.getAttribute("data-wc"); wlRender(); });
    $("wlViewSeg").addEventListener("click", function (e) {
      var b = e.target.closest("[data-wv]"); if (!b) return;
      wlView = b.getAttribute("data-wv");
      $("wlViewSeg").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
      wlRender();
    });
    $("wlQ").addEventListener("input", wlRender);
    $("wlList").addEventListener("click", function (e) { var r = e.target.closest("[data-we]"); if (r && !e.target.closest("a")) wlOpen(r.getAttribute("data-we")); });
    $("wlAddBtn").addEventListener("click", wlAddOpen);
    $("waCancel").addEventListener("click", function () { $("wlAdd").hidden = true; });
    $("waSave").addEventListener("click", wlAddSave);
    $("wlCopy").addEventListener("click", wlCopyPhones);
    $("wdClose").addEventListener("click", function () { wlSel = null; $("wlDet").hidden = true; wlRender(); });
    $("wdSave").addEventListener("click", wlEditSave);
    $("wdDel").addEventListener("click", wlDelete);
    $("wdStatus").addEventListener("change", wlStatusNote);
    $("wpKind").addEventListener("click", function (e) {
      var b = e.target.closest("[data-wk]"); if (!b) return;
      $("wpKind").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
      wlKindUI(); wlDisarm();
    });
    ["wpAmt", "wpCur", "wpMethod", "wpDate", "wcTr"].forEach(function (k) { $(k).addEventListener("input", wlDisarm); $(k).addEventListener("change", wlDisarm); });
    $("wpSave").addEventListener("click", wlPaySave);
    $("wdMoney").addEventListener("click", function (e) { var b = e.target.closest("[data-wmd]"); if (b) wlPayDelete(b.getAttribute("data-wmd"), b); });
    $("wcQ").addEventListener("input", wlFamHits);
    $("wcRes").addEventListener("click", function (e) { var r = e.target.closest("[data-wf]"); if (r) wlFamPick(r.getAttribute("data-wf")); });
    $("wcSave").addEventListener("click", wlConvert);
    $("wcReg").addEventListener("click", wlToRegister);
    $("wlCrsList").addEventListener("click", function (e) {
      var ed = e.target.closest("[data-wke]"), dl = e.target.closest("[data-wkd]");
      if (ed) wlCourseEditOpen(ed.getAttribute("data-wke"));
      if (dl) wlCourseDelete(dl.getAttribute("data-wkd"), dl);
    });
    $("wkSave").addEventListener("click", wlCourseSave);
    $("wkCancel").addEventListener("click", wlCourseEditReset);
  })();

  function loadWait(force) {
    if (WL && !force) { wlRender(); return; }
    if (!WL) $("wlList").innerHTML = '<div class="loading">جارٍ التحميل…</div>';
    return api("wlInit", {}).then(function (d) {
      WL = d;
      var opts = function (arr) { return arr.map(function (x) { return "<option>" + esc(x) + "</option>"; }).join(""); };
      $("wdStatus").innerHTML = opts(d.statuses);
      $("wkState").innerHTML = opts(d.courseStates);
      ["waCur", "wpCur"].forEach(function (k) { $(k).innerHTML = d.currencies.map(function (c) { return '<option value="' + esc(c) + '">' + (c === "$" ? "دولار ($)" : "جنيه (ج)") + "</option>"; }).join(""); });
      ["waMethod", "wpMethod"].forEach(function (k) { $(k).innerHTML = opts(d.methods); });
      if (d.warning) wlMsg("wlTopMsg", "⚠ " + d.warning, true);
      if (wlSel) { wlSel = wlFind(wlSel.id); if (wlSel) wlFill(); else $("wlDet").hidden = true; }
      wlRender(); wlCoursesRender();
    }).catch(function (e) { $("wlList").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }
  function wlFind(id) { return WL ? WL.entries.filter(function (x) { return x.id === id; })[0] || null : null; }
  function wlCourseName(id) { var c = WL.courses.filter(function (x) { return x.id === id; })[0]; return c ? c.name : ""; }
  function wlFiltered() {
    var q = norm($("wlQ").value), qd = String($("wlQ").value || "").replace(/\D/g, "");
    return WL.entries.filter(function (e) {
      if (wlCourse && e.courseId !== wlCourse) return false;
      if (wlView === "active" && WL_ACTIVE.indexOf(e.status) === -1) return false;
      if (wlView !== "active" && wlView !== "all" && e.status !== wlView) return false;
      if (q && norm(e.name + " " + e.course).indexOf(q) === -1 && !(qd.length >= 3 && e.phone.indexOf(qd.replace(/^0/, "")) !== -1)) return false;
      return true;
    }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  function wlRender() {
    if (!WL) return;
    var act = WL.entries.filter(function (e) { return WL_ACTIVE.indexOf(e.status) !== -1; });
    var held = { "ج": 0, "$": 0 };
    WL.entries.forEach(function (e) { var n = wlNet(e); if (n > 0 && e.status !== "حُوِّل إلى طالب") held[e.currency === "$" ? "$" : "ج"] += n; });
    $("wlKpis").innerHTML = kpi("في الانتظار", String(act.length), act.filter(function (e) { return e.status === "تم التواصل"; }).length + " تم التواصل معهم") +
      kpi("حجوزات محتفَظ بها", wlMoney(held["ج"], "ج"), held["$"] ? "وبالدولار: " + wlMoney(held["$"], "$") : "للمنتظرين والمنسحبين بلا استرداد", "hl");
    var cnt = {};
    act.forEach(function (e) { cnt[e.courseId] = (cnt[e.courseId] || 0) + 1; });
    $("wlCourses").innerHTML = '<button type="button" class="chip' + (wlCourse ? "" : " on") + '" data-wc="">كل الدورات</button>' +
      WL.courses.filter(function (c) { return c.state === "مفتوحة" || cnt[c.id] || wlCourse === c.id; }).map(function (c) {
        return '<button type="button" class="chip' + (wlCourse === c.id ? " on" : "") + '" data-wc="' + esc(c.id) + '">' + esc(c.name) + " (" + (cnt[c.id] || 0) + ")</button>";
      }).join("");
    var list = wlFiltered(), stc = function (s) { return "st" + Math.max(0, WL.statuses.indexOf(s)); };
    $("wlList").innerHTML = list.length ? list.map(function (e, i) {
      var n = wlNet(e);
      return '<div class="wl-row' + (wlSel && wlSel.id === e.id ? " sel" : "") + '" data-we="' + esc(e.id) + '"><span><b>' + (wlView === "active" ? (i + 1) + ". " : "") + esc(e.name) + "</b>" + (e.age ? " <small>(" + esc(e.age) + ")</small>" : "") +
        (wlCourse ? "" : " — " + esc(e.course)) + '<br><small><a href="https://wa.me/' + esc(e.phone) + '" target="_blank" rel="noopener" dir="ltr">' + esc(e.phone) + "</a> · " + esc(e.date) +
        (n ? " · حجز " + wlMoney(n, e.currency) : "") + (e.family ? " · " + esc(e.family) : "") + (e.note ? "<br>" + esc(e.note) : "") + "</small></span>" +
        '<span class="wl-st ' + stc(e.status) + '">' + esc(e.status) + "</span></div>";
    }).join("") : '<div class="note">' + (WL.courses.length ? "لا يوجد أحد في هذه القائمة." : "أضف الدورات أولًا من قسم «الدورات» أدناه، ثم أضف المنتظرين.") + "</div>";
  }
  function wlCopyPhones() {
    if (!WL) return;
    var list = wlFiltered();
    if (!list.length) return;
    var t = list.map(function (e) { return e.name + " — " + e.phone + (wlCourse ? "" : " — " + e.course); }).join("\n");
    var done = function () { $("wlCopy").textContent = "✓ نُسخ " + list.length; setTimeout(function () { $("wlCopy").textContent = "📋 نسخ الأرقام"; }, 2000); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { gaCopyBox("انسخ الأرقام", t); });
    else gaCopyBox("انسخ الأرقام", t);
  }
  function wlCourseOpts(sel, openOnly) {
    return WL.courses.filter(function (c) { return !openOnly || c.state === "مفتوحة" || c.id === sel; }).map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (c.id === sel ? " selected" : "") + ">" + esc(c.name) + (c.state !== "مفتوحة" ? " (مغلقة)" : "") + "</option>";
    }).join("");
  }
  function wlAddOpen() {
    if (!WL) return;
    if (!WL.courses.some(function (c) { return c.state === "مفتوحة"; })) { wlMsg("wlTopMsg", "لا توجد دورة مفتوحة. أضف دورة من قسم «الدورات» أدناه أولًا.", true); $("wkName").focus(); return; }
    $("waCourse").innerHTML = wlCourseOpts(wlCourse, true);
    ["waName", "waPhone", "waAge", "waNote", "waAmt"].forEach(function (k) { $(k).value = ""; });
    $("waDate").value = WL.today; $("waPayDate").value = WL.today;
    wlMsg("waMsg", "");
    $("wlAdd").hidden = false; $("wlDet").hidden = true; wlSel = null;
    $("waName").focus(); $("wlAdd").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function wlAddSave() {
    if (wlBusy) return;
    var amt = $("waAmt").value.trim();
    var body = { name: $("waName").value, phone: $("waPhone").value, age: $("waAge").value, courseId: $("waCourse").value, date: $("waDate").value, note: $("waNote").value };
    if (amt) body.deposit = { amount: amt, currency: $("waCur").value, method: $("waMethod").value, date: $("waPayDate").value };
    wlBusy = true; $("waSave").disabled = true; wlMsg("waMsg", "");
    api("wlSave", body).then(function (r) {
      $("wlAdd").hidden = true;
      wlMsg("wlTopMsg", "✓ أُضيف " + r.entry.name + " إلى قائمة «" + r.entry.course + "»" + (r.entry.paid ? " مع حجز " + wlMoney(r.entry.paid, r.entry.currency) : "") + "." + (r.warning ? "\n⚠ " + r.warning : ""), !!r.warning);
      return loadWait(true);
    }).catch(function (e) { wlMsg("waMsg", "⚠ " + e.message, true); })
      .then(function () { wlBusy = false; $("waSave").disabled = false; });
  }
  function wlOpen(id) {
    wlSel = wlFind(id); if (!wlSel) return;
    $("wlAdd").hidden = true; wlFam = null; $("wcQ").value = ""; $("wcRes").innerHTML = ""; $("wcPicked").hidden = true;
    ["wdMsg", "wpMsg", "wcMsg"].forEach(function (k) { wlMsg(k, ""); });
    $("wpAmt").value = ""; $("wpNote").value = ""; $("wpDate").value = WL.today;
    wlFill(); wlRender();
    $("wlDet").hidden = false; $("wlDet").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function wlFill() {
    var e = wlSel;
    $("wdTitle").textContent = e.name + " — " + e.course;
    $("wdName").value = e.name; $("wdPhone").value = e.phone; $("wdAge").value = e.age || ""; $("wdDate").value = e.date; $("wdNote").value = e.note;
    $("wdCourse").innerHTML = wlCourseOpts(e.courseId, true); $("wdStatus").value = e.status;
    $("wdWa").href = "https://wa.me/" + e.phone;
    $("wpCur").value = e.currency || "ج"; $("wpCur").disabled = !!(e.paid || e.out);
    var n = wlNet(e), h = "";
    h += '<div class="mv"><span>الصافي المحتفَظ به</span><b class="' + (n > 0 ? "pos" : "") + '">' + wlMoney(n, e.currency) + "</b><span></span></div>";
    (e.moves || []).forEach(function (m) {
      h += '<div class="mv"><span>' + esc(m.kind) + "<br><small>" + esc(m.date) + " · عن " + esc(m.month) + (m.method ? " · " + esc(m.method) : "") + (m.note ? " · " + esc(m.note) : "") + "</small></span>" +
        '<b class="' + (m.amount < 0 ? "neg" : "pos") + '">' + wlMoney(m.amount, m.currency) + "</b>" +
        (m.kind === "نقل إلى رصيد الأسرة" ? "<span></span>" : '<button type="button" class="ghost small btn-danger" data-wmd="' + esc(m.id) + '" aria-label="حذف الحركة">🗑</button>') + "</div>";
    });
    if (!(e.moves || []).length) h += '<div class="note">لم يُدفع مبلغ للحجز.</div>';
    $("wdMoney").innerHTML = h;
    $("wdDel").hidden = !!(e.moves || []).length;
    var conv = e.status === "حُوِّل إلى طالب";
    $("wcBox").hidden = conv;
    $("wcTrWrap").hidden = !(n > 0);
    $("wcTrTxt").textContent = "نقل صافي الحجز (" + wlMoney(n, e.currency) + ") إلى رصيد الأسرة: تُسجَّل دفعة في «سجل المدفوعات» تُخصم من فاتورتها، وحركة سالبة هنا، فلا يُحسب المبلغ في الوارد مرتين.";
    wlKindUI(); wlStatusNote(); wlDisarm();
  }
  function wlKindUI() {
    var ref = $("wpKind").querySelector(".on").getAttribute("data-wk") === "استرداد";
    $("wpSave").textContent = ref ? "تسجيل الاسترداد" : "تسجيل الدفعة";
    if (ref && wlSel && !$("wpAmt").value) $("wpAmt").placeholder = String(Math.max(0, wlNet(wlSel)));
    else $("wpAmt").placeholder = "0";
  }
  function wlStatusNote() {
    if (!wlSel) return;
    var s = $("wdStatus").value, n = wlNet(wlSel), t = "";
    if (s === "انسحب" && n > 0) t = "عند الانسحاب: إن رُدّ المبلغ فسجّله «استرداد» في قسم مبلغ الحجز، وإن لم يُردّ يبقى داخلًا في الوارد.";
    if (s === "حُوِّل إلى طالب" && wlSel.status !== s) t = "للتحويل إلى طالب استخدم قسم «تحويله إلى طالب» أدناه حتى يُربط بأسرته ويُنقل الحجز إلى رصيدها.";
    $("wdStatusNote").hidden = !t; $("wdStatusNote").textContent = t;
  }
  function wlDisarm() { wlArm = ""; $("wpConfirm").hidden = true; $("wcConfirm").hidden = true; }
  function wlAfter(r, msgId, txt) {
    wlMsg(msgId, txt + (r && r.warning ? "\n⚠ " + r.warning : ""), !!(r && r.warning));
    return loadWait(true);
  }
  function wlEditSave() {
    if (wlBusy || !wlSel) return;
    if ($("wdStatus").value === "حُوِّل إلى طالب" && wlSel.status !== "حُوِّل إلى طالب") { wlMsg("wdMsg", "⚠ استخدم قسم «تحويله إلى طالب» أدناه.", true); return; }
    wlBusy = true; $("wdSave").disabled = true;
    api("wlSave", { id: wlSel.id, name: $("wdName").value, phone: $("wdPhone").value, age: $("wdAge").value, courseId: $("wdCourse").value, status: $("wdStatus").value, date: $("wdDate").value, note: $("wdNote").value })
      .then(function (r) { return wlAfter(r, "wdMsg", "✓ حُفظ التعديل."); })
      .catch(function (e) { wlMsg("wdMsg", "⚠ " + e.message, true); })
      .then(function () { wlBusy = false; $("wdSave").disabled = false; });
  }
  function wlDelete() {
    if (wlBusy || !wlSel) return;
    if (wlArm !== "del") { wlArm = "del"; $("wdDel").textContent = "تأكيد الحذف"; setTimeout(function () { if (wlArm === "del") { wlArm = ""; $("wdDel").textContent = "🗑 حذف من القائمة"; } }, 5000); return; }
    wlArm = ""; wlBusy = true; $("wdDel").disabled = true;
    api("wlDelete", { id: wlSel.id }).then(function () {
      wlSel = null; $("wlDet").hidden = true; wlMsg("wlTopMsg", "✓ حُذف من القائمة.");
      return loadWait(true);
    }).catch(function (e) { wlMsg("wdMsg", "⚠ " + e.message, true); })
      .then(function () { wlBusy = false; $("wdDel").disabled = false; $("wdDel").textContent = "🗑 حذف من القائمة"; });
  }
  function wlPaySave() {
    if (wlBusy || !wlSel) return;
    var kind = $("wpKind").querySelector(".on").getAttribute("data-wk"), amt = $("wpAmt").value.trim() || (kind === "استرداد" ? $("wpAmt").placeholder : "");
    var cur = $("wpCur").value, n = Number(String(amt).replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 0x0660; }));
    if (!(n > 0)) { wlMsg("wpMsg", "⚠ اكتب المبلغ.", true); return; }
    if (wlArm !== "pay") {
      wlArm = "pay";
      $("wpConfirm").textContent = (kind === "حجز" ? "سيُسجَّل حجز " + wlMoney(n, cur) + " لـ" + wlSel.name + " ويُضاف إلى وارد شهر الدفع." :
        "سيُسجَّل استرداد " + wlMoney(n, cur) + " لـ" + wlSel.name + " ويُطرح من وارد شهر الاسترداد" + (n >= wlNet(wlSel) && wlSel.status !== "حُوِّل إلى طالب" ? "، وتصير حالته «انسحب»" : "") + ".") + " اضغط مرة أخرى للتأكيد.";
      $("wpConfirm").hidden = false; $("wpSave").textContent = "تأكيد"; return;
    }
    wlArm = ""; wlBusy = true; $("wpSave").disabled = true;
    api("wlPay", { id: wlSel.id, kind: kind, amount: amt, currency: cur, method: $("wpMethod").value, date: $("wpDate").value, note: $("wpNote").value })
      .then(function (r) { $("wpAmt").value = ""; $("wpNote").value = ""; return wlAfter(r, "wpMsg", "✓ سُجّل " + kind + " " + wlMoney(n, cur) + "."); })
      .catch(function (e) { wlMsg("wpMsg", "⚠ " + e.message, true); })
      .then(function () { wlBusy = false; $("wpSave").disabled = false; $("wpConfirm").hidden = true; wlKindUI(); });
  }
  function wlPayDelete(id, btn) {
    if (wlBusy) return;
    if (wlArm !== "mv" + id) { wlArm = "mv" + id; btn.textContent = "تأكيد الحذف"; return; }
    wlArm = ""; wlBusy = true; btn.disabled = true;
    api("wlPayDelete", { moveId: id }).then(function (r) { return wlAfter(r, "wpMsg", "✓ حُذفت الحركة."); })
      .catch(function (e) { wlMsg("wpMsg", "⚠ " + e.message, true); btn.disabled = false; btn.textContent = "🗑"; })
      .then(function () { wlBusy = false; });
  }
  function wlFamHits() {
    var q = norm($("wcQ").value), box = $("wcRes");
    if (!q || !WL) { box.innerHTML = ""; return; }
    var hits = WL.families.filter(function (f) { return norm(f.name + " " + f.id).indexOf(q) !== -1; }).slice(0, 8);
    box.innerHTML = hits.length ? hits.map(function (f) { return '<div class="hit" data-wf="' + esc(f.id) + '"><b>' + esc(f.name) + "</b> <small>" + esc(f.id) + "</small></div>"; }).join("") : '<div class="note">لا توجد أسرة بهذا الاسم. سجّل الطالب أولًا من «تسجيل ونقل».</div>';
  }
  function wlFamPick(id) {
    wlFam = WL.families.filter(function (f) { return f.id === id; })[0] || null;
    $("wcRes").innerHTML = ""; $("wcQ").value = "";
    $("wcPicked").hidden = !wlFam; if (wlFam) $("wcPicked").innerHTML = "✓ الأسرة: <b>" + esc(wlFam.name) + "</b> — " + esc(wlFam.id);
    wlDisarm();
  }
  function wlConvert() {
    if (wlBusy || !wlSel) return;
    if (!wlFam) { wlMsg("wcMsg", "⚠ اختر الأسرة أولًا.", true); return; }
    var n = wlNet(wlSel), tr = n > 0 && $("wcTr").checked;
    if (wlArm !== "conv") {
      wlArm = "conv";
      $("wcConfirm").textContent = "ستصير حالة " + wlSel.name + " «حُوِّل إلى طالب» ويُربط بأسرة " + wlFam.name + "." +
        (tr ? " وتُسجَّل دفعة " + wlMoney(n, wlSel.currency) + " باسم الأسرة في «سجل المدفوعات» عن الشهر المالي الحالي." : n > 0 ? " ويبقى الحجز (" + wlMoney(n, wlSel.currency) + ") في الوارد دون خصمه من فاتورة الأسرة." : "") + " اضغط مرة أخرى للتأكيد.";
      $("wcConfirm").hidden = false; $("wcSave").textContent = "تأكيد"; return;
    }
    wlArm = ""; wlBusy = true; $("wcSave").disabled = true;
    api("wlConvert", { id: wlSel.id, family: wlFam.id, transfer: tr })
      .then(function (r) { return wlAfter(r, "wdMsg", "✓ حُوِّل إلى طالب" + (r.transferred ? " ونُقل " + wlMoney(r.transferred, wlSel.currency) + " إلى رصيد الأسرة" : "") + "."); })
      .catch(function (e) { wlMsg("wcMsg", "⚠ " + e.message, true); })
      .then(function () { wlBusy = false; $("wcSave").disabled = false; $("wcSave").textContent = "تحويله إلى طالب"; $("wcConfirm").hidden = true; });
  }
  function wlToRegister() {
    if (!wlSel) return;
    var e = wlSel, b = document.querySelector('[data-atab="students"]');
    if (!b) return;
    b.click();
    var fill = function () {
      try { stMode("new"); } catch (x) { warnQuiet("stMode", x); }
      if ($("snName")) $("snName").value = e.name;
      if ($("snPhone")) $("snPhone").value = e.phone;
    };
    fill(); setTimeout(fill, 1500);
  }
  function wlCoursesRender() {
    if (!WL) return;
    var cnt = {};
    WL.entries.forEach(function (e) { if (WL_ACTIVE.indexOf(e.status) !== -1) cnt[e.courseId] = (cnt[e.courseId] || 0) + 1; });
    $("wlCrsList").innerHTML = WL.courses.length ? WL.courses.map(function (c) {
      return '<div class="crow"><span><b>' + esc(c.name) + "</b> " + (c.state === "مفتوحة" ? '<span class="wl-st st2">مفتوحة</span>' : '<span class="wl-st st3">مغلقة</span>') +
        "<br><small>" + (cnt[c.id] || 0) + " في الانتظار" + (c.note ? " · " + esc(c.note) : "") + "</small></span>" +
        '<span style="white-space:nowrap"><button type="button" class="ghost small" data-wke="' + esc(c.id) + '" aria-label="تعديل">✏️</button> <button type="button" class="ghost small btn-danger" data-wkd="' + esc(c.id) + '" aria-label="حذف">🗑</button></span></div>';
    }).join("") : '<div class="note">لا توجد دورات بعد. أضف أول دورة من النموذج أدناه.</div>';
  }
  function wlCourseEditOpen(id) {
    var c = WL.courses.filter(function (x) { return x.id === id; })[0]; if (!c) return;
    wlCourseEdit = id; $("wkName").value = c.name; $("wkState").value = c.state; $("wkNote").value = c.note || "";
    $("wkH").textContent = "تعديل دورة"; $("wkSave").textContent = "حفظ التعديل"; $("wkCancel").hidden = false; wlMsg("wkMsg", "");
    $("wkName").focus();
  }
  function wlCourseEditReset() {
    wlCourseEdit = ""; $("wkName").value = ""; $("wkNote").value = ""; $("wkState").value = "مفتوحة";
    $("wkH").textContent = "إضافة دورة"; $("wkSave").textContent = "إضافة الدورة"; $("wkCancel").hidden = true;
  }
  function wlCourseSave() {
    if (wlBusy) return;
    wlBusy = true; $("wkSave").disabled = true;
    var editing = !!wlCourseEdit;
    api("wlCourseSave", { id: wlCourseEdit, name: $("wkName").value, state: $("wkState").value, note: $("wkNote").value })
      .then(function (r) { wlCourseEditReset(); wlMsg("wkMsg", editing ? "✓ حُفظ تعديل الدورة." : "✓ أُضيفت دورة «" + r.course.name + "»."); return loadWait(true); })
      .catch(function (e) { wlMsg("wkMsg", "⚠ " + e.message, true); })
      .then(function () { wlBusy = false; $("wkSave").disabled = false; });
  }
  function wlCourseDelete(id, btn) {
    if (wlBusy) return;
    if (wlArm !== "crs" + id) { wlArm = "crs" + id; btn.textContent = "تأكيد الحذف"; return; }
    wlArm = ""; wlBusy = true; btn.disabled = true;
    api("wlCourseDelete", { id: id }).then(function () { if (wlCourse === id) wlCourse = ""; wlMsg("wkMsg", "✓ حُذفت الدورة."); return loadWait(true); })
      .catch(function (e) { wlMsg("wkMsg", "⚠ " + e.message, true); btn.disabled = false; btn.textContent = "🗑"; })
      .then(function () { wlBusy = false; });
  }


  /* ---------------- الحسابات: الدخول بالبريد، والأدوار، وشاشة الحسابات والصلاحيات ---------------- */
  var ROLE = "", PERMS = null;
  var ROLE_AR = { admin: "المدير", sub: "المدير المساعد", cs: "خدمة العملاء", teacher: "معلم" };
  function isSession() { return getToken().indexOf("S1.") === 0; }
  function setToken(t) { try { localStorage.setItem(TOKEN_KEY, t); } catch (e) { window.__tok = t; } }
  function logout() {
    ["tHandwriting","aHandwriting"].forEach(function(id){if($(id)) $(id).replaceChildren();});
    if (window.ghirasLogoutTeacherApplications) window.ghirasLogoutTeacherApplications();
    if ($("pfWrap")) {
      ++PF_SEQ;
      PF_STACK.length = 0;
      $("pfWrap").remove();
      document.body.style.overflow = "";
    }
    try { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(NAVK); } catch (e) { window.__tok = ""; }
    viewCacheClear();
    location.href = location.pathname;
  }
  (function accStyle() {
    document.head.insertAdjacentHTML("beforeend", "<style>" +
      "html:not(.nx) .nx-only,html.nx .old-only{display:none!important}.req{color:var(--orange,#E65100)}.admin-only{font-weight:400;color:var(--muted)}.req-hint{color:#9A5B00;margin:8px 0 0}#save.wa{width:100%}#save:disabled{opacity:.5;cursor:not-allowed}.img-list{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}.img-list .im{position:relative;width:76px;height:76px;border-radius:10px;overflow:hidden;border:1px solid var(--line,#ddd)}.img-list img{width:100%;height:100%;object-fit:cover}.img-list button{position:absolute;top:2px;left:2px;width:22px;height:22px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;font-size:13px;line-height:22px;padding:0;cursor:pointer}.abs-box{display:grid;gap:8px;margin-top:10px}.abs-box label{font-weight:700;color:var(--green,#356854)}.abs-box textarea{width:100%;font:inherit}" +
      ".rep-top{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:10px}@media(max-width:520px){.rep-top{grid-template-columns:1fr}}" +
      ".login{max-width:420px;margin:28px auto;text-align:start}.login h1{text-align:center}.login .field{margin-bottom:12px}.login input{width:100%;box-sizing:border-box}" +
      ".login .lk{background:none;border:0;color:var(--green);text-decoration:underline;cursor:pointer;font:inherit;padding:6px 0}.login .actions{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}" +
      ".login .lg-google{display:flex;flex-direction:column;align-items:center;gap:8px;margin:6px 0 4px;min-height:44px}.login .lg-google .msg{width:100%;box-sizing:border-box}" +
      ".login .lg-or{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:13px;margin:14px 0}.login .lg-or:before,.login .lg-or:after{content:'';flex:1;border-top:1px solid var(--line)}" +
      ".field>label{font-weight:700;color:var(--green)}" +
      "#aAcc .acc-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;padding:10px 4px;border-top:1px dashed var(--line)}#aAcc .acc-row small{color:var(--muted)}" +
      "#aAcc .tagc{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:1px 9px;margin:2px 0 0 4px;background:var(--beige);color:var(--green);border:1px solid var(--line)}" +
      "#aAcc .pill{font-size:12px;border-radius:999px;padding:1px 9px;margin-inline-start:6px;background:#eee;color:#555}#aAcc .pill.ok{background:#e3f3e7;color:#1e7a34}#aAcc .pill.warn{background:#fff4d6;color:#7a5a00}#aAcc .pill.bad{background:#fde8e6;color:#a1261b}" +
      "#aAcc .chks{display:flex;flex-wrap:wrap;gap:6px 14px}#aAcc .chks label{display:inline-flex;gap:5px;align-items:center;font-weight:400;color:inherit}" +
      "#aAcc table{width:100%;border-collapse:collapse}#aAcc th,#aAcc td{padding:8px 6px;border-top:1px solid var(--line);text-align:start;vertical-align:top}#aAcc td.c,#aAcc th.c{text-align:center}" +
      "#aAcc .tw{overflow-x:auto}#aAcc .log td{font-size:13px}#aAcc .log td.d{color:var(--muted);word-break:break-word}#aAcc input:not([type=checkbox]),#aAcc select{width:100%;box-sizing:border-box}" +
      "#aAcc .row2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}@media(max-width:560px){#aAcc .row2{grid-template-columns:1fr}}" +
      "</style>");
  })();

  // الأجهزة المحفوظة لرمز التأكيد: { البريد: رمز D1 } في هذا المتصفح
  var DEV_KEY = "ga-portal-dev", DEV_DAYS = 30;
  function devAll() { try { return JSON.parse(localStorage.getItem(DEV_KEY) || "{}") || {}; } catch (e) { return {}; } }
  function devGet(email) { return devAll()[String(email || "").trim().toLowerCase()] || ""; }
  function devPut(email, tok) { var a = devAll(); a[String(email || "").trim().toLowerCase()] = tok; try { localStorage.setItem(DEV_KEY, JSON.stringify(a)); } catch (e) {} }

  // شاشة الدخول
  function showLogin(note) {
    $("loading").hidden = true; $("app").hidden = true; $("adminView").hidden = true;
    if ($("tCourses")) { tcPlace(false); $("tNav").hidden = true; }
    var g = $("gate"); g.hidden = false; g.classList.add("login");
    var p = new URLSearchParams(location.search), setE = p.get("set"), setC = p.get("code");
    if (setE && setC) return showSetPw(setE, setC);
    g.innerHTML = '<h1>الدخول إلى بورتال غراس</h1>' + (note ? '<div class="msg err">' + esc(note) + "</div>" : "") +
      (window.PORTAL_GOOGLE_ID && !window.PORTAL_DEMO ? '<div id="lgG" class="lg-google"><div id="lgGBtn"></div><div class="msg" id="lgGM" hidden></div></div><div class="lg-or"><span>أو بالبريد وكلمة السر</span></div>' : "") +
      '<form id="lgF"><div class="field"><label for="lgE">البريد الإلكتروني</label><input id="lgE" type="email" autocomplete="username" dir="ltr" required></div>' +
      '<div class="field"><label for="lgP">كلمة السر</label><input id="lgP" type="password" autocomplete="current-password" dir="ltr" required></div>' +
      '<div class="msg" id="lgM" hidden></div><div class="actions"><button type="button" class="lk" id="lgForgot">نسيت كلمة السر</button><button type="submit" class="primary" id="lgGo">دخول</button></div></form>';
    $("lgF").onsubmit = function (e) {
      e.preventDefault();
      var b = $("lgGo"); b.disabled = true; b.textContent = "جارٍ الدخول…"; lgMsg("");
      api("login", { email: $("lgE").value.trim(), password: $("lgP").value, device: devGet($("lgE").value) }).then(function (r) {
        if (r.needCode) return showCode(r, $("lgE").value);
        enterWith(r.session);
      }).catch(function (x) { lgMsg("⚠ " + x.message, true); b.disabled = false; b.textContent = "دخول"; });
    };
    $("lgForgot").onclick = function () {
      var em = $("lgE").value.trim();
      if (!em) { lgMsg("اكتب بريدك أولًا، ثم اضغط «نسيت كلمة السر».", true); $("lgE").focus(); return; }
      api("pwForgot", { email: em }).then(function () { lgMsg("إن كان البريد مسجّلًا عندنا فستصلك رسالة فيها رابط لاختيار كلمة سر جديدة خلال دقائق."); })
        .catch(function (x) { lgMsg("⚠ " + x.message, true); });
    };
    googleButton();
    setTimeout(function () { $("lgE").focus(); }, 50);
  }
  // زر «الدخول بحساب جوجل»: مكتبة جوجل الرسمية تعطينا بطاقة هوية موقّعة، والخادم يتحقق منها عند جوجل
  var gsiLoad = null;
  function googleButton() {
    var box = $("lgGBtn"); if (!box) return;
    if (!gsiLoad) gsiLoad = new Promise(function (ok, no) {
      if (window.google && google.accounts && google.accounts.id) return ok();
      var sc = document.createElement("script"); sc.src = "https://accounts.google.com/gsi/client"; sc.async = true;
      sc.onload = function () { ok(); }; sc.onerror = function () { gsiLoad = null; no(); };
      document.head.appendChild(sc);
    });
    gsiLoad.then(function () {
      if (!$("lgGBtn")) return;
      google.accounts.id.initialize({ client_id: window.PORTAL_GOOGLE_ID, callback: googleDone, ux_mode: "popup", auto_select: false, cancel_on_tap_outside: true });
      var w = Math.min(380, Math.max(220, ($("lgG").clientWidth || 320)));
      google.accounts.id.renderButton($("lgGBtn"), { type: "standard", theme: document.documentElement.classList.contains("ga-dark") ? "filled_black" : "outline", size: "large", text: "signin_with", shape: "pill", logo_alignment: "center", locale: "ar", width: w });
    }).catch(function () { var g = $("lgG"); if (g) { g.hidden = true; var o = document.querySelector("#gate .lg-or"); if (o) o.hidden = true; } });
  }
  function gEmail(cred) {   // للبحث عن الجهاز المحفوظ فقط؛ التحقق الحقيقي في الخادم
    try { var b = cred.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"); return String(JSON.parse(decodeURIComponent(escape(atob(b + "===".slice((b.length + 3) % 4))))).email || "").toLowerCase(); } catch (e) { return ""; }
  }
  function googleDone(resp) {
    var m = $("lgGM"), cred = resp && resp.credential; if (!cred) return;
    var em = gEmail(cred);
    if (m) { m.hidden = false; m.className = "msg ok"; m.textContent = "جارٍ الدخول…"; }
    api("googleLogin", { credential: cred, device: devGet(em) }).then(function (r) {
      if (r.needCode) return showCode(r, em);
      enterWith(r.session);
    }).catch(function (x) { if (m) { m.hidden = false; m.className = "msg err"; m.textContent = "⚠ " + x.message; } });
  }
  function lgMsg(t, bad) { var m = $("lgM"); if (!m) return; m.hidden = !t; m.className = "msg " + (bad ? "err" : "ok"); m.textContent = t; }
  function showCode(r, email) {
    $("gate").innerHTML = '<h1>رمز الدخول</h1><p>أرسلنا رمزًا من 6 أرقام إلى ' + esc(r.to) + '. صالح لعشر دقائق.</p>' +
      '<form id="lgC"><div class="field"><label for="lgK">الرمز</label><input id="lgK" inputmode="numeric" autocomplete="one-time-code" dir="ltr" maxlength="6" required></div>' +
      (r.canRemember ? '<div class="field"><label style="font-weight:400;color:inherit;display:flex;gap:6px;align-items:center"><input type="checkbox" id="lgRem" checked> تذكّر هذا الجهاز ' + DEV_DAYS + " يومًا فلا يُطلب الرمز عليه</label></div>" : "") +
      '<div class="msg" id="lgM" hidden></div><div class="actions"><button type="button" class="lk" id="lgBack">رجوع</button><button type="submit" class="primary" id="lgGo">تأكيد</button></div></form>';
    $("lgBack").onclick = function () { showLogin(); };
    $("lgC").onsubmit = function (e) {
      e.preventDefault(); var b = $("lgGo"); b.disabled = true;
      api("loginCode", { challenge: r.challenge, code: $("lgK").value, remember: !!($("lgRem") && $("lgRem").checked) }).then(function (x) { if (x.device) devPut(email, x.device); enterWith(x.session); })
        .catch(function (x) { lgMsg("⚠ " + x.message, true); b.disabled = false; });
    };
    $("lgK").focus();
  }
  function showSetPw(email, code) {
    $("gate").innerHTML = '<h1>اختيار كلمة السر</h1><p>الحساب: <b dir="ltr">' + esc(email) + '</b></p>' +
      '<form id="lgS"><div class="field"><label for="lgP1">كلمة السر الجديدة (8 أحرف على الأقل)</label><input id="lgP1" type="password" autocomplete="new-password" dir="ltr" required minlength="8"></div>' +
      '<div class="field"><label for="lgP2">أعد كتابتها</label><input id="lgP2" type="password" autocomplete="new-password" dir="ltr" required></div>' +
      '<div class="msg" id="lgM" hidden></div><div class="actions"><span></span><button type="submit" class="primary" id="lgGo">حفظ كلمة السر</button></div></form>';
    $("lgS").onsubmit = function (e) {
      e.preventDefault();
      if ($("lgP1").value !== $("lgP2").value) { lgMsg("الكلمتان غير متطابقتين.", true); return; }
      var b = $("lgGo"); b.disabled = true;
      api("pwSet", { email: email, code: code, password: $("lgP1").value }).then(function () {
        try { history.replaceState(null, "", location.pathname); } catch (x) {}
        return api("login", { email: email, password: $("lgP1").value, device: devGet(email) });
      }).then(function (r) { if (r.needCode) return showCode(r, email); enterWith(r.session); })
        .catch(function (x) { lgMsg("⚠ " + x.message, true); b.disabled = false; });
    };
  }
  function enterWith(session) {
    setToken(session);
    var g = $("gate"); g.hidden = true; g.classList.remove("login");
    $("loading").hidden = false;
    load("");
  }

  // زر الخروج، والدور بعد التحميل
  function accAfterLoad(d) {
    ROLE = d.role || (d.admin ? "admin" : "teacher"); PERMS = d.perms || null;
    if ($("chooseTeacherPreview")) $("chooseTeacherPreview").hidden = !(d.adminHome && isSession() && ROLE === "admin");
    var tools = document.querySelector(".top-tools");
    if (isSession() && tools && !$("logoutBtn")) tools.insertAdjacentHTML("beforeend", NX ? '<button type="button" class="out-btn" id="logoutBtn" title="تسجيل الخروج"><span class="out-ic" aria-hidden="true"></span><span>تسجيل الخروج</span></button>' : '<button type="button" class="icon-btn" id="logoutBtn" title="خروج" aria-label="خروج">⎋</button>');
    if ($("logoutBtn")) $("logoutBtn").onclick = logout;
    if (isSession() && !window.PORTAL_DEMO && !asTeacher && !previewTeacher && window.ghirasMountTeacherApplications) {
      var menu = d.adminHome ? document.querySelector(".admin-tabs") : $("tNav") || $("legacyNav");
      window.ghirasMountTeacherApplications(menu, function () { return api("teacherApplicationsLaunch", {}); });
    }
    if (d.adminHome) { applyRoleTabs(); if ($("reqBadge") && canTab("requests")) loadReqAdmin(); if ($("mrBadge") && canTab("mreports")) loadMrAdmin(); }
    teacherNav(d);
    ntShow(NX && isSession() && !previewTeacher);   // الجرس لكل من دخل بحسابه
  }
  // تبويب ← مجموعة الصلاحيات
  var TAB_GROUP = { stats: "overview", pay: "salaries", money: "money", invoices: "money", payments: "money", evals: "evals", arch: "archive",
    holidays: "holidays", students: "students", status: "students", waitlist: "waitlist", requests: "requests", mreports: "mreports", messages: "messages", accounts: "_admin", courses: "_admin", library: "_admin", handwriting: "_admin" };
  function canTab(t) {
    var g = TAB_GROUP[t];
    if (ROLE === "admin" || !ROLE) return true;
    if (g === "_admin") return false;
    return !g || !!(PERMS && PERMS[g]);
  }
  function applyRoleTabs() {
    var first = null, onHidden = false;
    document.querySelectorAll(".admin-tabs [data-atab]").forEach(function (b) {
      var ok = canTab(b.getAttribute("data-atab")); b.hidden = !ok;
      if (ok && !first) first = b;
      if (!ok && b.classList.contains("on")) onHidden = true;
    });
    var ms = document.querySelector('[data-sec="money"]');
    if (ms && ROLE !== "admin" && !(PERMS && PERMS.money)) ms.remove();
    if (onHidden && first) first.click();
  }

  // تبويب «المكتبة» للمدير: النشر والبحث كما عند المعلم (library.js)
  (function buildLibTab() {
    var tabs = document.querySelector(".admin-tabs"), after = tabs && (tabs.querySelector('[data-atab="courses"]') || tabs.querySelector('[data-atab="messages"]') || tabs.querySelector('[data-atab="mreports"]'));
    if (!tabs || !after || !$("adminView")) return;
    after.insertAdjacentHTML("afterend", '<button type="button" class="tab" data-atab="library">المكتبة</button>');
    if(NX){
      after.insertAdjacentHTML("afterend", '<button type="button" class="tab" data-atab="handwriting">دورة الخط</button>');
      $("adminView").insertAdjacentHTML("beforeend", '<div id="aHandwriting" hidden></div>');
    }
    $("adminView").insertAdjacentHTML("beforeend", '<div id="aLib" hidden></div>');
  })();
  // تبويب «الحسابات» للمدير
  var ACC = null, PERMD = null, accEdit = null;
  (function buildAccTab() {
    var tabs = document.querySelector(".admin-tabs"), sp = tabs && tabs.querySelector(".spacer");
    if (!tabs || !sp || !window.PORTAL_LOGIN) return;
    sp.insertAdjacentHTML("beforebegin", '<button type="button" class="tab" data-atab="accounts">الحسابات والصلاحيات</button>');
    $("adminView").insertAdjacentHTML("beforeend",
      '<div id="aAcc" hidden>' +
      '<section class="card"><h2>الحسابات</h2><p class="note">كل من يدخل البورتال ببريده. المعلم يُضاف باسمه كما في تبويب «المعلمون» حرفًا بحرف. بعد الإضافة اضغط «دعوة» فيصله رابط يختار منه كلمة السر. القائمة تتحدّث وحدها كل نصف دقيقة.</p>' +
      '<div class="actions" style="justify-content:flex-start;flex-wrap:wrap"><button type="button" class="primary" id="accNew">+ حساب جديد</button><button type="button" class="ghost" id="accSync">إضافة المعلمين من «المعلمون»</button><button type="button" class="ghost" id="accInvAll">دعوة كل من لم يختر كلمة سر</button></div>' +
      '<div class="msg" id="accMsg" hidden></div><div id="accForm" hidden></div><div id="accList"><div class="loading">جارٍ التحميل…</div></div></section>' +
      '<section class="card"><h2>صلاحيات المناصب</h2><p class="note">المدير يملك كل شيء دائمًا، والحسابات والصلاحيات وسجل التعديلات له وحده. المعلم يرى طلابه ومجالسه وحسابه فقط. يسري التعديل على الجميع خلال دقيقة.</p><div id="permBox"><div class="loading">جارٍ التحميل…</div></div><div class="msg" id="permMsg" hidden></div></section>' +
      '<section class="card"><h2>سجل التعديلات</h2><p class="note">آخر 150 عملية غيّرت شيئًا، ومن فعلها. السجل كاملًا في تبويب «سجل التعديلات» بالشيت.</p><div id="logBox"><div class="loading">جارٍ التحميل…</div></div></section>' +
      "</div>");
    $("accNew").onclick = function () { accOpen(null); };
    $("accSync").onclick = function () {
      var b = this; b.disabled = true;
      api("accSync", {}).then(function (r) { accMsg(r.added.length ? "✓ أُضيف: " + r.added.join("، ") + ". اضغط «دعوة» لكل منهم أو «دعوة كل من لم يختر كلمة سر»." : "كل المعلمين النشطين الذين لهم بريد مضافون من قبل."); loadAcc(); })
        .catch(function (e) { accMsg("⚠ " + e.message, true); }).then(function () { b.disabled = false; });
    };
    $("accInvAll").onclick = function () {
      var n = ACC ? ACC.list.filter(function (a) { return a.active && !a.hasPw; }).length : 0;
      if (!n) { accMsg("كل الحسابات النشطة اختارت كلمة السر."); return; }
      if (!gaOk("سترسل دعوة بالبريد إلى " + n + " حسابًا. متابعة؟")) return;
      var b = this; b.disabled = true;
      api("accInviteAll", {}).then(function (r) { accMsg("✓ أُرسلت " + r.sent + " دعوة." + (r.failed.length ? " تعذّر: " + r.failed.join("، ") : "")); })
        .catch(function (e) { accMsg("⚠ " + e.message, true); }).then(function () { b.disabled = false; });
    };
  })();
  function accMsg(t, bad) { var m = $("accMsg"); m.hidden = !t; m.className = "msg " + (bad ? "err" : "ok"); m.textContent = t || ""; }
  function loadAccTab() { loadAcc(); loadPerm(); loadLog(); }
  function loadAcc() {
    api("accList", {}).then(function (r) { ACC = r; renderAcc(); })
      .catch(function (e) { $("accList").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }
  function renderAcc() {
    var order = { admin: 0, sub: 1, cs: 2, teacher: 3 };
    var L = ACC.list.slice().sort(function (a, b) { return (order[a.role] - order[b.role]) || (a.name < b.name ? -1 : 1); });
    $("accList").innerHTML = (ACC.missing ? '<div class="note">⚠ ' + ACC.missing + " معلم نشط له بريد في «المعلمون» وليس له حساب. اضغط «إضافة المعلمين من «المعلمون»».</div>" : "") +
      L.map(function (a) {
        var st = !a.active ? '<span class="pill bad">موقوف</span>' : a.hasPw ? '<span class="pill ok">مفعّل</span>' : '<span class="pill warn">لم يختر كلمة سر</span>';
        return '<div class="acc-row"><div><b>' + (a.role === "teacher" && a.sheetOk ? pfTeacherLink(a.name) : esc(a.name)) + "</b> · " + esc(ROLE_AR[a.role] || "؟") + st +
          (a.sheetOk ? "" : '<span class="pill bad">الاسم لا يطابق «المعلمون»</span>') + (a.tfa && a.role !== "admin" ? '<span class="pill ok">🔒 رمز التأكيد</span>' : "") +
          '<br><small dir="ltr">' + esc(a.email) + "</small>" + (a.last ? "<small> · آخر دخول " + esc(a.last) + "</small>" : "") +
          (a.tags.length ? "<div>" + a.tags.map(function (t) { return '<span class="tagc">' + esc(t) + "</span>"; }).join("") + "</div>" : "") + "</div>" +
          '<div class="actions" style="align-items:start"><button type="button" class="ghost small" data-acc-ed="' + esc(a.email) + '">تعديل</button>' +
          (a.active ? '<button type="button" class="ghost small" data-acc-inv="' + esc(a.email) + '">' + (a.hasPw ? "رابط كلمة سر جديدة" : "دعوة") + "</button>" : "") + "</div></div>";
      }).join("");
    $("accList").querySelectorAll("[data-acc-ed]").forEach(function (b) { b.onclick = function () { accOpen(ACC.list.filter(function (a) { return a.email === b.getAttribute("data-acc-ed"); })[0]); }; });
    $("accList").querySelectorAll("[data-acc-inv]").forEach(function (b) {
      b.onclick = function () {
        b.disabled = true;
        api("accInvite", { email: b.getAttribute("data-acc-inv") }).then(function (r) { accMsg("✓ أُرسل الرابط إلى " + r.to + "."); })
          .catch(function (e) { accMsg("⚠ " + e.message, true); }).then(function () { b.disabled = false; });
      };
    });
  }
  function accOpen(a) {
    accEdit = a; var f = $("accForm"), role = a ? a.role : "teacher";
    f.hidden = false;
    f.innerHTML = '<div class="card" style="background:var(--beige);margin:12px 0"><h3 style="margin-top:0">' + (a ? "تعديل حساب " + esc(a.name) : "حساب جديد") + "</h3>" +
      '<div class="row2"><div class="field"><label for="acR">الدور</label><select id="acR">' + ["admin", "sub", "cs", "teacher"].map(function (k) { return '<option value="' + k + '"' + (k === role ? " selected" : "") + ">" + ROLE_AR[k] + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label for="acN">الاسم</label><input id="acN" list="acTl" value="' + esc(a ? a.name : "") + '"><datalist id="acTl">' + ACC.teachers.map(function (n) { return '<option value="' + esc(n) + '">'; }).join("") + "</datalist></div></div>" +
      '<div class="field"><label for="acE">البريد</label><input id="acE" type="email" dir="ltr" value="' + esc(a ? a.email : "") + '"></div>' +
      '<div class="field" id="acTagsW"><label>ما يدرّسه المعلم</label><div class="chks">' + ACC.tags.map(function (t) { return '<label><input type="checkbox" value="' + esc(t) + '"' + (a && a.tags.indexOf(t) !== -1 ? " checked" : "") + ">" + esc(t) + "</label>"; }).join("") + "</div></div>" +
      '<div class="field"><label class="chks" style="color:inherit"><input type="checkbox" id="acA"' + (!a || a.active ? " checked" : "") + "> الحساب نشط</label></div>" +
      '<div class="actions"><button type="button" class="ghost" id="acX">إلغاء</button><button type="button" class="primary" id="acOk">حفظ</button></div></div>';
    var sync = function () { $("acTagsW").hidden = $("acR").value !== "teacher"; };
    $("acR").onchange = sync; sync();
    $("acX").onclick = function () { f.hidden = true; f.innerHTML = ""; };
    $("acOk").onclick = function () {
      var b = this, tags = [].slice.call(f.querySelectorAll("#acTagsW input:checked")).map(function (x) { return x.value; });
      b.disabled = true;
      api("accSave", { orig: a ? a.email : "", email: $("acE").value.trim(), name: $("acN").value.trim(), role: $("acR").value, tags: $("acR").value === "teacher" ? tags : [], active: $("acA").checked })
        .then(function (r) { f.hidden = true; f.innerHTML = ""; accMsg("✓ حُفظ الحساب." + (r.needInvite ? " اضغط «دعوة» بجانبه ليختار كلمة السر." : "")); loadAcc(); })
        .catch(function (e) { accMsg("⚠ " + e.message, true); b.disabled = false; });
    };
    f.scrollIntoView({ block: "nearest" });
  }
  function loadPerm() {
    api("permGet", {}).then(function (r) { PERMD = r; renderPerm(); })
      .catch(function (e) { $("permBox").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }
  function renderPerm() {
    var r = PERMD;
    $("permBox").innerHTML = '<div class="tw"><table><thead><tr><th>الصلاحية</th>' + r.roles.map(function (x) { return '<th class="c">' + esc(x.label) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      r.groups.map(function (g) {
        return "<tr><td>" + esc(g.label) + "</td>" + r.roles.map(function (x) {
          if (x.key === "admin" && !g.adminEditable) return '<td class="c">✓</td>';
          return '<td class="c"><input type="checkbox" aria-label="' + esc(g.label + " — " + x.label) + '" data-pr="' + x.key + '" data-pg="' + g.key + '"' + (r.perms[x.key][g.key] ? " checked" : "") + "></td>";
        }).join("") + "</tr>";
      }).join("") + '</tbody></table></div><div class="actions"><span></span><button type="button" class="primary" id="permOk">حفظ الصلاحيات</button></div>';
    $("permOk").onclick = function () {
      var b = this, p = {}; b.disabled = true;
      $("permBox").querySelectorAll("[data-pr]").forEach(function (c) { var k = c.getAttribute("data-pr"); p[k] = p[k] || {}; p[k][c.getAttribute("data-pg")] = c.checked; });
      api("permSave", { perms: p }).then(function (x) { PERMD.perms = x.perms; var m = $("permMsg"); m.hidden = false; m.className = "msg ok"; m.textContent = "✓ حُفظت الصلاحيات."; loadLog(); })
        .catch(function (e) { var m = $("permMsg"); m.hidden = false; m.className = "msg err"; m.textContent = "⚠ " + e.message; }).then(function () { b.disabled = false; });
    };
  }
  var LOG_KEYS = { email: "البريد", name: "الاسم", role: "الدور", tags: "التخصصات", active: "نشط", orig: "البريد السابق", perms: "الصلاحيات", code: "الكود", teacher: "المعلم", month: "الشهر", amount: "المبلغ", familyId: "الأسرة", date: "التاريخ", status: "الحالة", minutes: "الدقائق", unitKey: "المجلس" };
  function logText(raw) {
    var o; try { o = JSON.parse(raw); } catch (e) { return raw; }
    var parts = [];
    Object.keys(o || {}).forEach(function (k) {
      var v = o[k]; if (v === "" || v == null) return;
      if (k === "role" && ROLE_AR[v]) v = ROLE_AR[v];
      else if (k === "perms" && typeof v === "object") v = Object.keys(v).map(function (r) { return (ROLE_AR[r] || r) + ": " + Object.keys(v[r]).filter(function (g) { return v[r][g]; }).length + " صلاحيات"; }).join("، ");
      else if (typeof v === "boolean") v = v ? "نعم" : "لا";
      else if (Array.isArray(v)) v = v.join("، ");
      else if (typeof v === "object") v = JSON.stringify(v);
      parts.push((LOG_KEYS[k] || k) + ": " + v);
    });
    return parts.join(" · ");
  }
  function loadLog() {
    api("logList", { limit: 150 }).then(function (r) {
      $("logBox").innerHTML = r.list.length ? r.list.map(function (x) {
        var t = logText(x.details);
        return '<div class="acc-row"><div><b>' + esc(x.what) + "</b> · " + esc(x.who) + " <small>(" + esc(x.role) + ")</small>" + (t ? '<br><small>' + esc(t.length > 220 ? t.slice(0, 220) + "…" : t) + "</small>" : "") +
          '</div><small style="white-space:nowrap">' + esc(x.at) + "</small></div>";
      }).join("") : '<div class="note">لا عمليات مسجّلة بعد.</div>';
    }).catch(function (e) { $("logBox").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }


  /* ================= الدفعة الثالثة: طلابي وحسابي وطلباتي للمعلم، وطلبات المعلمين للإدارة (البورتال الجديد) ================= */
  var REQ_TYPES = ["إجازة", "تعديل موعد مجلس", "اعتذار عن طالب", "طلب آخر"];
  var PF_LC_REQ = "";
  function stPill(s) { return '<span class="badge' + (s === "موافق عليه" ? " ok" : s === "مرفوض" ? " warn" : "") + '">' + esc(s) + "</span>"; }
  function reqCard(x, admin) {
    var rows = [["يخص", x.about], ["المدى", x.scope], ["التاريخ", x.date], ["الموعد الجديد المقترح", x.type === "فتح تسجيل مجلس" ? "" : x.newTime], ["التفاصيل", x.details]];
    return '<div class="req-item"><div class="req-h"><b>' + esc(x.type) + "</b>" + (admin ? " — " + pfTeacherLink(x.teacher) : "") + " " + stPill(x.state) +
      '<span class="note"> رقم ' + esc(x.id) + " · <bdi>" + esc(x.time) + "</bdi></span></div>" +
      rows.filter(function (r) { return String(r[1] || "").trim(); }).map(function (r) { return '<div class="ln"><b>' + r[0] + ":</b> " + esc(r[1]).replace(/\n/g, "<br>") + "</div>"; }).join("") +
      (x.reply || x.replyTime ? '<div class="ln req-reply"><b>رد الإدارة' + (x.replyBy && admin ? " (" + esc(x.replyBy) + ")" : "") + ":</b> " + (esc(x.reply).replace(/\n/g, "<br>") || "—") + ' <span class="note"><bdi>' + esc(x.replyTime) + "</bdi></span></div>" : "") +
      (admin && x.state === "بانتظار الرد" ? '<div class="req-act" data-id="' + esc(x.id) + '"><textarea rows="2" placeholder="رد للمعلم (مطلوب عند الرفض)"></textarea><div class="actions" style="justify-content:flex-start">' + (x.type === "تغيير درس طالب" ? '<button type="button" class="primary" data-lc-open="' + esc(x.newTime) + '" data-lc-req="' + esc(x.id) + '">فتح صفحة الطالب للتنفيذ</button>' : '<button type="button" class="primary" data-dec="ok">موافقة</button>') + '<button type="button" class="ghost" data-dec="no">رفض</button></div></div>' : "") +
      "</div>";
  }
  (function buildTeacherPages() {
    if (!NX) return;
    document.head.insertAdjacentHTML("beforeend", "<style>.t-nav{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.t-nav button{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:7px 16px;font:inherit;font-weight:700;color:var(--ink);cursor:pointer}.t-nav button.on{background:var(--green,#356854);color:#fff;border-color:transparent}" +
      ".req-item{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin-bottom:10px;background:var(--card)}.req-h{margin-bottom:4px}.req-reply{background:var(--beige,#F5F0E1);border-radius:8px;padding:6px 8px;margin-top:6px}.req-act textarea{width:100%;box-sizing:border-box;font:inherit;margin-top:8px}" +
      ".stu-row{border-bottom:1px solid var(--line);padding:10px 0}.stu-row .hist-box{margin-top:8px}.t-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:12px}.kv{display:grid;grid-template-columns:max-content 1fr;gap:6px 16px;margin:0}.kv dt{color:var(--muted)}.kv dd{margin:0;font-weight:600}.t-tfa .pill{font-size:12px;border-radius:999px;padding:1px 9px;background:#e3f3e7;color:#1e7a34}.t-tfa .field input,.t-pw .field input,.t-req select,.t-req input,.t-req textarea{width:100%;box-sizing:border-box}</style>");
    $("app").insertAdjacentHTML("beforebegin",
      '<nav id="tNav" class="t-nav" hidden><button type="button" data-tv="app" class="on">الرئيسية</button><button type="button" data-tv="tCalendar">جدولي</button><button type="button" data-tv="tStu">طلابي</button><button type="button" data-tv="tAcc">حسابي</button><button type="button" data-tv="tReq">طلباتي</button></nav>' +
      '<section id="tStu" hidden></section><section id="tAcc" hidden></section><section id="tReq" hidden></section>');
    if(NX){
      $("tNav").insertAdjacentHTML("beforeend", '<button type="button" data-tv="tHandwriting">دورة الخط</button>');
      $("tStu").insertAdjacentHTML("beforebegin", '<section id="tHandwriting" hidden></section>');
    }
    $("tNav").insertAdjacentHTML("beforeend", '<button type="button" data-tv="tLibrary">المكتبة</button>');
    $("tStu").insertAdjacentHTML("beforebegin", '<section id="tLibrary" hidden></section>');
    $("tNav").addEventListener("click", function (e) { var b = e.target.closest("[data-tv]"); if (b) tShow(b.getAttribute("data-tv")); });
    $("tStu").insertAdjacentHTML("beforebegin", '<section id="tCalendar" hidden></section>');
    // الضغط على شعار غراس يعيد المعلم إلى الرئيسية
    if ($("brandHome")) $("brandHome").addEventListener("click", function () { if (!$("tNav").hidden) { tShow("app"); window.scrollTo(0, 0); } });
  })();
  function teacherNav(d) {
    if (!NX || !$("tNav")) return;
    var on = isSession() && ROLE === "teacher" && !d.adminHome;
    $("tNav").hidden = !on;
    document.body.classList.toggle("is-teacher", on);
    tcPlace(on);
    if (!on) return;
    var tn = d.teacher || (typeof D !== "undefined" && D && D.teacher); if (tn) whoSet(tn, "معلم");
    $("myStatsBtn").hidden = true;
    evgBadgeLoad();
    var cur = document.querySelector("#tNav .on"), v = cur ? cur.getAttribute("data-tv") : "app";
    if (v !== "app") tShow(v);   // التحديث وهو في صفحة أخرى يعيد تحميلها
  }
  // في الهيدر: الاسم بخط واضح والوظيفة تحته
  function whoSet(name, role) {
    $("who").innerHTML = (name ? '<b class="who-n">' + esc(name) + "</b>" : "") + (role ? '<span class="who-r">' + esc(role) + "</span>" : "");
  }
  function tShow(v) {
    ["app", "myStats", "tCalendar", "tEval", "tEvg", "tStu", "tMr", "tAcc", "tReq", "tLibrary", "tHandwriting", "tCourses", "tNt"].forEach(function (id) { if ($(id)) $(id).hidden = id !== v; });
    var ev = v === "tEval" || v === "tEvg";
    document.querySelectorAll("#tNav [data-tv]").forEach(function (b) { var k = b.getAttribute("data-tv"); b.classList.toggle("on", k === v || (ev && k === "tEval")); });
    if ($("tEvSeg")) { $("tEvSeg").hidden = !ev; [].forEach.call($("tEvSeg").querySelectorAll("[data-tv]"), function (b) { b.classList.toggle("on", b.getAttribute("data-tv") === v); }); }
    if (v === "tStu") loadTStu();
    if (v === "tCalendar") loadMyCalendar();
    if (v === "tAcc") loadTAcc();
    if (v === "tReq") loadTReq();
    if (v === "tHandwriting" && $("tHandwriting")) window.openHandwriting($("tHandwriting"),api);
    if (v === "tLibrary") window.openTeacherLibrary($("tLibrary"), getToken(), !!window.PORTAL_DEMO);
    if (v === "tEval") loadTEval();
    if (v === "tEvg") loadTEvg();
    if (v === "tMr") loadTMr();
    if (v === "tNt") renderNt();
    if ($("ntBell")) { if (v === "tNt") $("ntBell").setAttribute("aria-current", "page"); else $("ntBell").removeAttribute("aria-current"); }
    navPush();
  }
  function curMonth() { return (D && D.month) || $("month").value || ""; }

  function loadMyCalendar(box, heading) {
    box = box || $("tCalendar");
    var title = "<h2>" + esc(heading || "جدولي") + "</h2>";
    box.innerHTML = '<section class="card">' + title + '<div class="loading">جارٍ تحميل المواعيد…</div></section>';
    var loading = box.firstElementChild;
    api("myCalendar", {}).then(function (data) {
      if (!box.isConnected || box.firstElementChild !== loading || box.hidden) return;
      var status = !data.linked ? "لم يُربط تقويم العمل بعد."
        : !data.synced ? "لم تصل بيانات من تقويم العمل بعد."
        : "آخر مزامنة للتقويم: " + data.synced + (data.fresh ? "" : " · الإتاحة بانتظار التحديث");
      box.innerHTML = '<section class="card">' + title + "<p>مواعيد الأيام السبعة القادمة</p>" +
        '<p class="note">' + esc(status) + "</p>" + calendarWeekMarkup(data) + "</section>";
      box.querySelector(".week-cal-grid").addEventListener("click", function (click) {
        var card = click.target.closest("[data-calendar-event]");
        if (card) showCalendarEvent(data.events[Number(card.dataset.calendarEvent)]);
      });
    }).catch(function (error) {
      if (!box.isConnected || box.firstElementChild !== loading || box.hidden) return;
      loading.innerHTML = title + '<p class="note">' + esc(error.message || "تعذّر تحميل الجدول.") + "</p>";
    });
  }

  function showCalendarEvent(event) {
    if (!event) return;
    var kinds = { calendar: "مشغول", evaluation: "تقييم", free: "متاح" };
    var dayFormat = new Intl.DateTimeFormat("ar-EG", { dateStyle: "full", timeZone: "UTC" });
    function dateLabel(value) {
      return dayFormat.format(new Date(value.slice(0, 10) + "T00:00:00Z"));
    }
    var date = dateLabel(event.start);
    var sameDay = event.start.slice(0, 10) === event.end.slice(0, 10);
    if (!sameDay) date += " – " + dateLabel(event.end);
    var time = event.start.slice(11) + " – " + event.end.slice(11);
    var dialog = document.createElement("dialog");
    dialog.dir = "rtl";
    dialog.setAttribute("aria-labelledby", "weekCalendarEventTitle");
    dialog.style.cssText = "box-sizing:border-box;width:min(92vw,400px);max-height:85vh;overflow:auto;padding:16px;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:12px";
    dialog.innerHTML = '<form method="dialog"><button type="submit" class="link-btn" autofocus>إغلاق</button></form>' +
      '<h3 id="weekCalendarEventTitle">' + esc(event.title) + '</h3><p class="note">' +
      esc(kinds[event.kind] || "موعد") + "</p><p>" + esc(date) + '</p><p><bdi dir="ltr">' +
      esc(time) + "</bdi></p>";
    dialog.addEventListener("close", function () { dialog.remove(); }, { once: true });
    document.body.appendChild(dialog);
    dialog.showModal();
  }

  function calendarWeekMarkup(data) {
    var localDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: data.tz || "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    var dateParts = Object.fromEntries(localDate.map(function (part) { return [part.type, part.value]; }));
    var first = Date.parse(dateParts.year + "-" + dateParts.month + "-" + dateParts.day + "T00:00:00Z");
    var label = new Intl.DateTimeFormat("ar-EG", { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" });
    var labels = { calendar: "مشغول", evaluation: "تقييم", free: "متاح" };
    var days = Array.from({ length: 7 }, function (_, index) {
      var date = new Date(first + index * 86400000);
      var midnight = date.toISOString().slice(0, 10) + " 00:00";
      var next = new Date(date.getTime() + 86400000).toISOString().slice(0, 10) + " 00:00";
      var lanes = [];
      var events = data.events.map(function (event, index) {
        if (event.end <= midnight || event.start >= next) return null;
        var start = event.start < midnight ? 0 : calendarTimeMinutes(event.start.slice(11));
        var end = event.end >= next ? 1440 : calendarTimeMinutes(event.end.slice(11));
        return { start: start, end: end, title: event.title, kind: event.kind, index: index };
      }).filter(Boolean).sort(function (a, b) { return a.start - b.start; });
      events.forEach(function (event) {
        var lane = lanes.findIndex(function (end) { return end <= event.start; });
        if (lane < 0) lane = lanes.length;
        lanes[lane] = event.end;
        event.lane = lane;
      });
      return { label: label.format(date), events: events, lanes: Math.max(lanes.length, 1) };
    });
    var all = days.flatMap(function (day) { return day.events; });
    var fromHour = Math.min(8, Math.floor(Math.min.apply(null, all.map(function (event) { return event.start; })) / 60));
    var toHour = Math.max(22, Math.ceil(Math.max.apply(null, all.map(function (event) { return event.end; })) / 60));
    var hourHeight = 56, height = (toHour - fromHour) * hourHeight;
    var legend = Object.keys(labels).map(function (kind) {
      return '<span class="week-cal-key ' + kind + '">' + labels[kind] + "</span>";
    }).join("");
    var hours = Array.from({ length: toHour - fromHour }, function (_, index) {
      return "<div>" + calendarClock((fromHour + index) * 60) + "</div>";
    }).join("");
    var headings = days.map(function (day) { return '<div class="week-cal-day">' + esc(day.label) + "</div>"; }).join("");
    var columns = days.map(function (day) {
      return '<div class="week-cal-column" style="height:' + height + 'px">' + day.events.map(function (event) {
        var kind = Object.prototype.hasOwnProperty.call(labels, event.kind) ? event.kind : "calendar";
        var time = calendarClock(event.start) + " – " + calendarClock(event.end);
        var name = kind === "evaluation" ? "تقييم — " + event.title : event.title;
        var top = (event.start / 60 - fromHour) * hourHeight;
        var duration = (event.end - event.start) / 60 * hourHeight;
        var placement = "top:" + top + "px;height:" + duration + "px;inset-inline-start:" +
          (event.lane * 100 / day.lanes) + "%;width:" + (100 / day.lanes) + "%";
        return '<button type="button" class="week-cal-event ' + kind + '" data-calendar-event="' +
          event.index + '" aria-label="' + esc(time + " · " + name) +
          '" style="' + placement + '"><bdi>' + time + "</bdi><span>" + esc(name) + "</span></button>";
      }).join("") + "</div>";
    }).join("");
    return '<style>.week-cal-legend{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.week-cal-key{padding:2px 8px;border-inline-start:3px solid var(--cal-accent)}.week-cal-scroll{overflow:auto;max-height:65vh;border:1px solid var(--line);border-radius:10px}.week-cal-grid{display:grid;grid-template-columns:52px repeat(7,minmax(104px,1fr));min-width:780px}.week-cal-day{position:sticky;top:0;z-index:2;padding:8px 4px;text-align:center;background:var(--card);border-bottom:1px solid var(--line);font-weight:700}.week-cal-hours>div{height:56px;box-sizing:border-box;text-align:center;font-size:.77rem;color:var(--muted)}.week-cal-column{position:relative;border-inline-start:1px solid var(--line);background:repeating-linear-gradient(to bottom,var(--line) 0 1px,transparent 1px 56px)}.week-cal-event{position:absolute;box-sizing:border-box;overflow:hidden;border:1px solid var(--line);border-inline-start:3px solid var(--cal-accent);border-radius:5px;padding:1px 3px;background:var(--card);background:color-mix(in srgb,var(--cal-accent) 24%,var(--card));color:var(--ink);font:inherit;font-size:.76rem;line-height:1.15;text-align:start;cursor:pointer}.week-cal-event bdi,.week-cal-event span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.week-cal-event:focus{z-index:1;outline:2px solid var(--cal-accent)}.week-cal-key.calendar,.week-cal-event.calendar{--cal-accent:#5189cf}.week-cal-key.evaluation,.week-cal-event.evaluation{--cal-accent:#9299a3}.week-cal-key.free,.week-cal-event.free{--cal-accent:#49a179}</style>' +
      '<div class="week-cal-legend">' + legend + "</div>" + (all.length ? "" : "<p>لا توجد مواعيد في هذه الفترة.</p>") +
      '<div class="week-cal-scroll" tabindex="0" aria-label="التقويم الأسبوعي"><div class="week-cal-grid"><div class="week-cal-day">الساعة</div>' +
      headings + '<div class="week-cal-hours" dir="ltr">' + hours + "</div>" + columns + "</div></div>";
  }

  function calendarTimeMinutes(time) {
    return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  }

  function calendarClock(minutes) {
    return String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
  }

  // طلابي
  var TSTU = [];
  function loadTStu() {
    var box = $("tStu");
    box.innerHTML = '<section class="card"><h2>طلابي — ' + esc(curMonth()) + '</h2><div class="loading">جارٍ التحميل…</div></section>';
    api("stats", { month: curMonth() }).then(function (r) {
      var t = r.stats; TSTU = (t && t.list) || [];
      if (!t.ok) { box.innerHTML = '<section class="card"><div class="note">⚠ ' + esc(t.error || "") + "</div></section>"; return; }
      var lbl = { done: "حضر", makeup: "تعويض", absent: "غياب", pTeacher: "تأجيل منك", pStudent: "تأجيل منه" };
      box.innerHTML = '<section class="card"><h2>طلابي — ' + esc(t.month) + '</h2><p class="note">طلابك هذا الشهر، وما سُجّل لكل منهم. اضغط «أرشيف التقارير» لترى كل تقارير الطالب عند كل معلميه.</p>' +
        (TSTU.length ? TSTU.map(function (s, i) {
          var c = ["done", "makeup", "absent", "pTeacher", "pStudent"].filter(function (k) { return s[k]; }).map(function (k) { return lbl[k] + " " + s[k]; }).join(" · ");
          return '<div class="stu-row"><div class="min-row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><div><b>' + pfStu(s.code, s.name) + '</b> <span class="note">' + esc(s.code || "") + "</span>" +
            '<div class="note">' + (c || "لم يُسجَّل له مجلس بعد") + (s.minutes ? " · " + numf(s.minutes) + " دقيقة" : "") + (s.last ? " · آخر حضور " + esc(fmtDate(s.last)) : "") + "</div></div>" +
            archBtn(s.code, s.name, "أرشيف التقارير") + "</div></div>";
        }).join("") : '<div class="note">لا طلاب في جدولك هذا الشهر.</div>') + "</section>";
    }).catch(function (e) { box.innerHTML = '<section class="card"><div class="note">⚠ ' + esc(e.message) + "</div></section>"; });
  }
  // حسابي
  $("tAcc") && $("tAcc").addEventListener("click", function (e) {
    var b = e.target.closest("[data-ta]"); if (!b || !$("taA")) return;
    var k = b.getAttribute("data-ta"); $("taA").hidden = k !== "a"; $("taB").hidden = k !== "b";
    [].forEach.call($("taSeg").querySelectorAll("button"), function (x) { x.classList.toggle("on", x === b); });
  });
  function loadTAcc() {
    var box = $("tAcc");
    box.innerHTML = '<section class="card"><h2>حسابي — ' + esc(curMonth()) + '</h2><div class="loading">جارٍ التحميل…</div></section>';
    Promise.all([api("stats", { month: curMonth() }), api("me", { month: curMonth() })]).then(function (rs) {
      var t = rs[0].stats, me = rs[1].me, sal = rs[1].sal;
      var adj = sal && (sal.extra || sal.deduct || sal.note || sal.paid) ?
        '<dl class="kv">' + (sal.extra ? "<dt>حافز إضافي</dt><dd>+" + money(sal.extra) + "</dd>" : "") + (sal.deduct ? "<dt>خصم</dt><dd>−" + money(sal.deduct) + "</dd>" : "") +
        (sal.note ? "<dt>السبب</dt><dd>" + esc(sal.note) + "</dd>" : "") + (t.ok ? "<dt>الصافي</dt><dd><b>" + money(Math.round((t.salary + (sal.extra || 0) - (sal.deduct || 0)) * 100) / 100) + "</b></dd>" : "") +
        "<dt>القبض</dt><dd>" + (sal.paid ? "قُبض" + (sal.paidDate ? " في " + esc(sal.paidDate) : "") : "لم يُصرف بعد") + "</dd></dl>" : '<div class="note">لا حوافز إضافية ولا خصومات مسجّلة لهذا الشهر.</div>';
      box.innerHTML = '<div class="seg sm" id="taSeg"><button type="button" class="on" data-ta="a">الشهر والحوافز</button><button type="button" data-ta="b">بياناتي والأمان</button></div><div id="taA"><section class="card"><h2>حسابي — ' + esc(t.month || curMonth()) + "</h2>" + (t.ok ? statsCards(t) : '<div class="note">⚠ ' + esc(t.error || "") + "</div>") +
        '<h3 style="margin:10px 0 6px">الحوافز والخصومات</h3>' + adj + "</section></div>" +
        '<div id="taB" hidden><div class="t-grid"><section class="card"><h2>بياناتي</h2><dl class="kv"><dt>الاسم</dt><dd>' + esc(me.name) + "</dd><dt>البريد</dt><dd>" + esc(me.email) + "</dd>" +
        (me.tags && me.tags.length ? "<dt>التخصصات</dt><dd>" + esc(me.tags.join("، ")) + "</dd>" : "") + '</dl><p class="note">لتعديل الاسم أو البريد تواصل مع الإدارة.</p></section>' +
        '<section class="card t-pw"><h2>تغيير كلمة السر</h2><div class="field"><label for="pwOld">كلمة السر الحالية</label><input id="pwOld" type="password" autocomplete="current-password"></div>' +
        '<div class="field"><label for="pwN1">كلمة السر الجديدة (8 أحرف على الأقل)</label><input id="pwN1" type="password" autocomplete="new-password"></div>' +
        '<div class="field"><label for="pwN2">أعد كتابة كلمة السر الجديدة</label><input id="pwN2" type="password" autocomplete="new-password"></div>' +
        '<div class="msg" id="pwMsg" hidden></div><div class="actions"><button type="button" class="primary" id="pwGo">تغيير كلمة السر</button></div></section>' +
        '<section class="card t-tfa"><h2>رمز التأكيد عند الدخول</h2><div id="tfaBox"></div></section></div></div>';
      tfaRender(me);
      $("pwGo").onclick = function () {
        var m = $("pwMsg"), b = this, say = function (t, bad) { m.hidden = false; m.className = "msg " + (bad ? "err" : "ok"); m.textContent = t; };
        if ($("pwN1").value.length < 8) return say("⚠ كلمة السر الجديدة 8 أحرف على الأقل.", true);
        if ($("pwN1").value !== $("pwN2").value) return say("⚠ كلمتا السر الجديدتان غير متطابقتين.", true);
        b.disabled = true;
        api("pwChange", { old: $("pwOld").value, password: $("pwN1").value }).then(function () {
          say("✓ تغيّرت كلمة السر. استعملها في المرة القادمة."); ["pwOld", "pwN1", "pwN2"].forEach(function (id) { $(id).value = ""; });
        }).catch(function (e) { say("⚠ " + e.message, true); }).then(function () { b.disabled = false; });
      };
    }).catch(function (e) { box.innerHTML = '<section class="card"><div class="note">⚠ ' + esc(e.message) + "</div></section>"; });
  }

  // رمز التأكيد عند الدخول (اختياري للمعلم): يصل بالبريد عند الدخول من جهاز جديد
  function tfaRender(me) {
    var box = $("tfaBox"); if (!box) return;
    var say = function (t, bad) { var m = $("tfaMsg"); m.hidden = !t; m.className = "msg " + (bad ? "err" : "ok"); m.textContent = t || ""; };
    if (me.tfa === "always") { box.innerHTML = '<p class="note">مفعّل دائمًا لحساب المدير.</p>'; return; }
    if (me.tfa) {
      box.innerHTML = '<p><span class="pill ok">مفعّل</span> يصلك رمز على بريدك عند الدخول من جهاز جديد، والأجهزة التي تختار تذكّرها لا يُطلب عليها ' + DEV_DAYS + " يومًا.</p>" +
        '<div class="field"><label for="tfaPw">لإيقافه اكتب كلمة السر</label><input id="tfaPw" type="password" autocomplete="current-password"></div>' +
        '<div class="msg" id="tfaMsg" hidden></div><div class="actions"><button type="button" class="ghost btn-danger" id="tfaOff">إيقاف رمز التأكيد</button></div>';
      $("tfaOff").onclick = function () {
        var b = this; b.disabled = true;
        api("tfaOff", { password: $("tfaPw").value }).then(function () { me.tfa = false; tfaRender(me); })
          .catch(function (e) { say("⚠ " + e.message, true); b.disabled = false; });
      };
      return;
    }
    box.innerHTML = '<p class="note">حماية إضافية لحسابك: عند الدخول من جهاز جديد يُطلب رمز من 6 أرقام يصل إلى بريدك، حتى لو عرف أحد كلمة السر.</p>' +
      '<div id="tfaStep"></div><div class="msg" id="tfaMsg" hidden></div><div class="actions" id="tfaActs"><button type="button" class="primary" id="tfaGo">تفعيل رمز التأكيد</button></div>';
    $("tfaGo").onclick = function () {
      var b = this; b.disabled = true; say("");
      api("tfaStart", {}).then(function (r) {
        $("tfaStep").innerHTML = '<p>أرسلنا رمزًا إلى ' + esc(r.to) + ' للتأكد من أن بريدك يستقبل الرموز.</p><div class="field"><label for="tfaK">الرمز</label><input id="tfaK" inputmode="numeric" autocomplete="one-time-code" dir="ltr" maxlength="6"></div>';
        $("tfaActs").innerHTML = '<button type="button" class="primary" id="tfaOk">تأكيد وتفعيل</button>';
        $("tfaK").focus();
        $("tfaOk").onclick = function () {
          var b2 = this; b2.disabled = true;
          api("tfaConfirm", { challenge: r.challenge, code: $("tfaK").value }).then(function (x) {
            if (x.device) devPut(me.email, x.device);
            me.tfa = true; tfaRender(me); say("✓ فُعّل رمز التأكيد، وهذا الجهاز محفوظ.");
          }).catch(function (e) { say("⚠ " + e.message, true); b2.disabled = false; });
        };
      }).catch(function (e) { say("⚠ " + e.message, true); b.disabled = false; });
    };
  }

  // طلباتي
  function loadTReq() {
    var box = $("tReq");
    var units = (D && D.units) || [], names = [];
    units.forEach(function (u) { u.members.forEach(function (m) { if (names.indexOf(m.name) === -1) names.push(m.name); }); });
    var opt = function (a) { return a.map(function (x) { return "<option>" + esc(x) + "</option>"; }).join(""); };
    box.innerHTML = '<div class="t-grid"><section class="card t-req"><h2>طلب جديد</h2>' +
      '<div class="field"><label for="rqType">نوع الطلب</label><select id="rqType">' + opt(REQ_TYPES) + "</select></div>" +
      '<div id="rqLeave"><div class="row2"><div class="field"><label for="rqFrom">من يوم</label><input id="rqFrom" type="date"></div><div class="field"><label for="rqTo">إلى يوم (اختياري)</label><input id="rqTo" type="date"></div></div></div>' +
      '<div id="rqMove" hidden><div class="field"><label for="rqUnit">المجلس</label><select id="rqUnit"><option value="">اختر المجلس</option>' + opt(units.map(function (u) { return u.title; })) + "</select></div>" +
      '<div class="field"><label>التعديل</label><div class="seg" id="rqScope"><button type="button" data-v="مرة واحدة" class="on">مرة واحدة</button><button type="button" data-v="تعديل دائم">تعديل دائم</button></div></div>' +
      '<div class="field" id="rqDateW"><label for="rqDate">تاريخ المجلس الذي سيتغيّر</label><input id="rqDate" type="date"></div>' +
      '<div class="field"><label for="rqNew">الموعد الجديد المقترح</label><input id="rqNew" type="text" placeholder="مثال: الخميس 3 ديسمبر الساعة 6م"></div></div>' +
      '<div id="rqStu" hidden><div class="field"><label for="rqStuSel">الطالب</label><select id="rqStuSel"><option value="">اختر الطالب</option>' + opt(names) + "</select></div></div>" +
      '<div class="field"><label for="rqDet" id="rqDetL">التفاصيل (اختياري)</label><textarea id="rqDet" rows="3"></textarea></div>' +
      '<div class="msg" id="rqMsg" hidden></div><div class="actions"><button type="button" class="primary" id="rqGo">إرسال إلى الإدارة</button></div>' +
      '<p class="note">يصل الطلب إلى الإدارة على البريد وفي البورتال، ويصلك الرد على بريدك وهنا.</p></section>' +
      '<section class="card"><h2>طلباتي السابقة</h2><div id="rqList"><div class="loading">جارٍ التحميل…</div></div></section></div>';
    function sync() {
      var ty = $("rqType").value, once = segVal2("rqScope") === "مرة واحدة";
      $("rqLeave").hidden = ty !== "إجازة"; $("rqMove").hidden = ty !== "تعديل موعد مجلس"; $("rqStu").hidden = ty !== "اعتذار عن طالب";
      $("rqDateW").hidden = !once;
      $("rqDetL").textContent = ty === "اعتذار عن طالب" ? "سبب الاعتذار" : ty === "طلب آخر" ? "تفاصيل الطلب" : "التفاصيل (اختياري)";
    }
    $("rqType").onchange = sync;
    $("rqScope").onclick = function (e) { var b = e.target.closest("button"); if (b) { segSet("rqScope", b.getAttribute("data-v")); sync(); } };
    sync();
    $("rqGo").onclick = function () {
      var ty = $("rqType").value, b = this, m = $("rqMsg"), say = function (t, bad) { m.hidden = false; m.className = "msg " + (bad ? "err" : "ok"); m.textContent = t; };
      var p = { type: ty, details: $("rqDet").value };
      if (ty === "إجازة") { p.from = $("rqFrom").value; p.to = $("rqTo").value; }
      if (ty === "تعديل موعد مجلس") { p.about = $("rqUnit").value; p.scope = segVal2("rqScope"); p.date = $("rqDate").value; p.newTime = $("rqNew").value; }
      if (ty === "اعتذار عن طالب") p.about = $("rqStuSel").value;
      b.disabled = true;
      api("reqSave", p).then(function () {
        say("✓ وصل طلبك إلى الإدارة، وأُرسلت نسخة منه إلى بريدك.");
        ["rqDet", "rqFrom", "rqTo", "rqDate", "rqNew"].forEach(function (id) { $(id).value = ""; });
        loadReqMine();
      }).catch(function (e) { say("⚠ " + e.message, true); }).then(function () { b.disabled = false; });
    };
    loadReqMine();
  }
  function loadReqMine() {
    api("reqMine", {}).then(function (r) {
      $("rqList").innerHTML = r.list.length ? r.list.map(function (x) { return reqCard(x, false); }).join("") : '<div class="note">لم ترسل طلبات بعد.</div>';
    }).catch(function (e) { $("rqList").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }

  // الإدارة: طلبات المعلمين
  /* ======================= الدفعة الرابعة: التقييمات =======================
   * المعلم: صفحة «التقييمات» بالتقييمات المحجوزة عنده من فورم الموقع، وقالب تقرير التقييم مع المسودة.
   * الإدارة: «التقييمات المحجوزة» أعلى تبويب التقييمات، والحجز اليدوي وتغيير المعلم أو الموعد. */
  var EV_TEN = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
  var EV_SK = [["rd", "القراءة", "١–٣ يتهجّى ببطء وأخطاؤه كثيرة · ٤–٦ يقرأ بأخطاء قليلة دون ضبط · ٧–٨ يقرأ بسلاسة ويضبط أغلب الكلمات · ٩–١٠ يقرأ بطلاقة وضبط صحيح وتلوين للصوت"],
    ["wr", "الكتابة", "١–٣ يكتب الحروف بصعوبة وأخطاؤه الإملائية كثيرة · ٤–٦ يكتب الكلمات بأخطاء إملائية متوسطة · ٧–٨ يكتب جملًا صحيحة بأخطاء قليلة · ٩–١٠ يكتب فقرة سليمة الإملاء والتركيب"],
    ["sp", "التحدث بالفصحى", "١–٣ لا يتحدث بالفصحى · ٤–٦ يجيب بكلمات فصيحة قليلة · ٧–٨ يتحدث بجمل فصيحة بأخطاء قليلة · ٩–١٠ يتحدث بالفصحى بطلاقة وثقة"],
    ["un", "الفهم", "١–٣ لا يفهم المعنى إلا بالشرح بالعامية · ٤–٦ يفهم المعنى العام بعد الشرح · ٧–٨ يفهم المعنى ويشرحه بأسلوبه · ٩–١٠ يفهم المعاني الدقيقة ويستنتج ويعلّق"]];
  var EV_MIND = ["ممتاز", "جيد جدًا", "جيد", "يحتاج متابعة"], EV_INTER = ["متفاعل جدًا", "متفاعل", "قليل التفاعل"];
  var EV_LVL = ["المستوى الأول", "المستوى الثاني", "المستوى الثالث", "المستوى الرابع"];
  var EV_DONE0 = "• بدأنا مجلسنا بتعارف بسيط.\n• ثم \n• وختمنا مجلسنا بفقرة إملاء، مع التعليق على ما كتب.";
  var TEV = [], TEV_OPEN = null, TEV_WANT = "";
  (function buildEvalPage() {
    if (!NX || !$("tNav")) return;
    $("tNav").querySelector('[data-tv="app"]').insertAdjacentHTML("afterend", '<button type="button" data-tv="tEval">التقييمات</button>');
    $("tStu").insertAdjacentHTML("beforebegin", '<section id="tEval" hidden></section>');
    document.head.insertAdjacentHTML("beforeend", "<style>.ev-row{border-bottom:1px solid var(--line);padding:10px 0;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.ev-row:last-child{border-bottom:0}" +
      ".ev-pill{display:inline-block;border-radius:999px;padding:1px 10px;font-size:12.5px;font-weight:700;background:var(--mint,#EAF3E6);color:var(--green)}.ev-pill.warn{background:var(--warn-bg,#FBEFD8);color:var(--warn,#9A5B00)}.ev-pill.mut{background:var(--bg);color:var(--muted)}" +
      ".ev-form .field select,.ev-form .field input,.ev-form .field textarea{width:100%;box-sizing:border-box}.ev-form .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ev-sec{border-top:1px solid var(--line);margin:12px 0 8px;padding-top:10px;font-weight:700}" +
      ".ev-guide{margin:-4px 0 10px;font-size:12.5px;color:var(--muted)}.ev-info{background:var(--bg);border-radius:10px;padding:8px 12px;margin-bottom:12px}.ev-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.ev-acts .primary{flex:1;min-width:200px}" +
      ".evb-form{border:1px solid var(--line);border-radius:12px;padding:12px;margin:10px 0;background:var(--card)}.evb-form .row2{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}.evb-form input,.evb-form select,.evb-form textarea{width:100%;box-sizing:border-box}</style>");
  })();
  function evPill(x) {
    if (x.form && x.form.absent === true) return '<span class="ev-pill warn">تغيّب دون اعتذار</span>';
    if (x.state === "أُرسل") return '<span class="ev-pill">أُرسل التقرير</span>';
    if (x.state === "مسودة") return '<span class="ev-pill warn">مسودة</span>';
    return '<span class="ev-pill mut">لم يُكتب بعد</span>';
  }
  function loadTEval() {
    var box = $("tEval"); TEV_OPEN = null;
    box.innerHTML = '<section class="card"><h2>التقييمات</h2><div class="loading">جارٍ التحميل…</div></section>';
    api("evMine", {}).then(function (r) {
      TEV = r.list || [];
      if (TEV_WANT) { var w = TEV.filter(function (x) { return sameNm(x.name, TEV_WANT); })[0]; TEV_WANT = ""; if (w) return evOpen(w.id); }
      evListRender();
    }).catch(function (e) { box.innerHTML = '<section class="card"><h2>التقييمات</h2><div class="note">⚠ ' + esc(e.message) + "</div></section>"; });
  }
  function sameNm(a, b) { var n = function (s) { return String(s || "").replace(/\s+/g, " ").trim(); }; return n(a) === n(b) || n(a).indexOf(n(b)) === 0 || n(b).indexOf(n(a)) === 0; }
  function evListRender() {
    var now = Date.now(), up = TEV.filter(function (x) { return x.state !== "أُرسل" && (!x.start || new Date(x.start).getTime() > now - 864e5 * 120); });
    var done = TEV.filter(function (x) { return x.state === "أُرسل"; });
    var row = function (x) {
      var btn = x.state === "أُرسل" ? '<button type="button" class="ghost small" data-evo="' + esc(x.id) + '">' + (x.form && x.form.absent ? "عرض الغياب" : "عرض التقرير وتعديله") + '</button>'
        : '<button type="button" class="primary small" style="width:auto" data-evo="' + esc(x.id) + '">' + (x.state === "مسودة" ? "إكمال المسودة" : "كتابة تقرير التقييم") + "</button>";
      return '<div class="ev-row"><div><b>' + esc(x.name) + "</b> " + evPill(x) + '<div class="note">' + esc([x.age, x.gender, x.course].filter(Boolean).join(" · ")) + "</div>" +
        '<div class="note">' + esc(x.slot || "") + "</div></div>" + btn + "</div>";
    };
    $("tEval").innerHTML = '<section class="card"><h2>التقييمات</h2><p class="note">الطلاب الجدد الذين حُجز لهم تقييم عندك من فورم الموقع أو من الإدارة. بعد المجلس اكتب تقرير التقييم، فيصل إلى الإدارة ويُحتسب التقييم في جدولك. «حفظ مسودة» يبقى عندك وحدك حتى ترسله.</p>' +
      (up.length ? up.map(row).join("") : '<div class="note">لا تقييمات تنتظر تقريرك الآن.</div>') + "</section>" +
      (done.length ? '<section class="card"><h2>التقييمات المسجّلة</h2>' + done.map(row).join("") + "</section>" : "");
  }
  function evSel(id, label, list, v, ph) {
    return '<div class="field"><label for="' + id + '">' + label + '</label><select id="' + id + '"><option value="">' + (ph || "— اختر —") + "</option>" +
      list.map(function (o) { return "<option" + (o === v ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select></div>";
  }
  function evTa(id, label, v, ph, h) { return '<div class="field"><label for="' + id + '">' + label + '</label><textarea id="' + id + '" rows="' + (h || 2) + '" placeholder="' + esc(ph || "") + '">' + esc(v || "") + "</textarea></div>"; }
  function evIn(id, label, v, ph) { return '<div class="field"><label for="' + id + '">' + label + '</label><input id="' + id + '" value="' + esc(v || "") + '" placeholder="' + esc(ph || "") + '"></div>'; }
  function evOpen(id) {
    var x = TEV.filter(function (y) { return y.id === id; })[0]; if (!x) return;
    TEV_OPEN = x; var F = x.form || {}, tas = x.cat === "تأسيس";
    if (F.absent === true) {
      $("tEval").innerHTML = '<section class="card"><h2>تقييم ' + esc(x.name) + '</h2>' +
        '<button type="button" class="link-btn" data-evback="1">رجوع إلى التقييمات</button>' +
        '<p>تغيّب الطالب دون اعتذار.</p><p class="note">' + esc(x.slot) + '</p></section>';
      return;
    }
    var info = [["العمر", x.age], ["النوع", x.gender], ["الدورة", x.course], ["الموعد", x.slot], ["بلد الإقامة", x.country], ["ماذا يعرف من العربية", x.arabic], ["الهوايات", x.hobbies], ["ملاحظة الإدارة", x.bookNote]]
      .filter(function (r) { return String(r[1] || "").trim(); });
    $("tEval").innerHTML = '<section class="card ev-form"><h2>تقرير تقييم ' + esc(x.name) + "</h2>" +
      '<button type="button" class="link-btn" data-evback="1">→ رجوع إلى التقييمات</button>' +
      (x.state === "مسودة" ? '<p class="note" style="color:var(--warn)">هذه مسودتك المحفوظة، ولا تراها الإدارة حتى ترسلها.</p>' : "") +
      (x.state === "أُرسل" ? '<p class="note">أُرسل هذا التقرير ' + esc(x.sentAt || "") + '. يمكنك تعديله وإعادة إرساله.</p>' : "") +
      '<dl class="kv ev-info">' + info.map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + "</dl>" +
      (x.canMarkAbsent ? '<p><button type="button" class="ghost" data-evabsent="1">الطالب غاب ولم يحضر التقييم (تسجيل غياب دون اعتذار)</button></p>'
        : x.state !== "أُرسل" ? '<p class="note">إن لم يحضر الطالب فيمكنك تسجيل غيابه من هنا بعد انتهاء موعد التقييم، ويُحتسب التقييم في جدولك دون ملء التقرير.</p>' : "") +
      '<div class="row2">' + evIn("evA", "العمر", F.age || x.age) + evIn("evG", "الصف الدراسي", F.grade, "مثال: الرابع الابتدائي") + "</div>" +
      evSel("evM", "المستوى الذهني", EV_MIND, F.mind) +
      '<div class="ev-sec">المهارات اللغوية (من 1 إلى 10)</div>' +
      EV_SK.map(function (s) { return evSel("ev_" + s[0], s[1], EV_TEN, F[s[0]], "— الدرجة —") + '<p class="ev-guide">' + s[2] + "</p>"; }).join("") +
      evTa("evLt", "تفصيل المهارات اللغوية (اختياري)", F.langNote, tas ? "القراءة، معرفة الحروف والعلامات، التحدث بالفصحى" : "القراءة، التحدث بالفصحى، ما يحفظه من الشعر") +
      evTa("evWt", "ملاحظة على الكتابة (اختياري)", F.wrNote, "مثال: تحتاج التركيز على المدود") +
      evSel("evI", "تفاعله", EV_INTER, F.inter) + evTa("evIt", "وصف التفاعل (اختياري)", F.interNote) +
      '<div class="ev-sec">' + (tas ? "نقطة البداية" : "المجلس المناسب له") + "</div>" +
      (tas ? evSel("evRl", "من أي مستوى يبدأ في القراءة", EV_LVL.concat(["ينتقل إلى مجالس الأدب"]), F.rl) + evTa("evRt", "تحديد البداية في القراءة (اختياري)", F.rt, "مثال: من الشدة") +
          evSel("evPl", "من أي مستوى يبدأ في الشعر", EV_LVL.concat(["الشوقيات"]), F.pl) + evTa("evPt", "تحديد البداية في الشعر (اختياري)", F.pt, "مثال: آخر قصيدتين من المستوى الأول")
        : evSel("evGr", "مجموعة أم فردي", ["فردي", "مجموعة في نفس مستواه", "يصلح للاثنين"], F.grp) + evSel("evH", "هل لديك مجموعة تناسبه؟", ["لا", "نعم"], F.hasGroup || "لا", "—") +
          '<div id="evHgW"' + (F.hasGroup === "نعم" ? "" : " hidden") + ">" + evIn("evHg", "المجموعة المناسبة", F.groupName, "مثال: مجموعة سلمى ومريم") + "</div>" +
          evTa("evX", "وصف النصوص التي نبدأ له منها", F.texts, "مثال: نصوص متوسطة من بيتين إلى ثلاثة أبيات")) +
      '<div class="ev-sec">المجلس</div>' + evTa("evD", "ما جرى في مجلس التقييم", F.done || EV_DONE0, "", 5) + evTa("evN", "ملاحظات للإدارة (لا تصل إلى الأسرة، اختياري)", F.adminNote) +
      '<div class="ev-acts"><button type="button" class="primary" data-evsend="1">حفظ التقرير وإرساله للإدارة</button>' +
      (x.state !== "أُرسل" ? '<button type="button" class="ghost" data-evdraft="1">حفظ مسودة</button>' : "") + "</div></section>";
    window.scrollTo(0, 0);
  }
  function evCollect() {
    var g = function (id) { var el = $(id); return el ? el.value.trim() : ""; };
    var f = { age: g("evA"), grade: g("evG"), mind: g("evM"), rd: g("ev_rd"), wr: g("ev_wr"), sp: g("ev_sp"), un: g("ev_un"), langNote: g("evLt"), wrNote: g("evWt"),
      inter: g("evI"), interNote: g("evIt"), rl: g("evRl"), rt: g("evRt"), pl: g("evPl"), pt: g("evPt"), grp: g("evGr"), hasGroup: g("evH"), groupName: g("evH") === "نعم" ? g("evHg") : "",
      texts: g("evX"), done: g("evD"), adminNote: g("evN") };
    if (f.done === EV_DONE0.trim()) f.done = "";
    return f;
  }
  function evMissing(f, tas) {
    var need = [["evM", "mind", "المستوى الذهني"], ["ev_rd", "rd", "القراءة"], ["ev_wr", "wr", "الكتابة"], ["ev_sp", "sp", "التحدث بالفصحى"], ["ev_un", "un", "الفهم"], ["evI", "inter", "التفاعل"]]
      .concat(tas ? [["evRl", "rl", "مستوى البداية في القراءة"], ["evPl", "pl", "مستوى البداية في الشعر"]] : [["evGr", "grp", "مجموعة أم فردي"], ["evX", "texts", "وصف النصوص"]])
      .concat([["evD", "done", "ما جرى في مجلس التقييم"]]);
    for (var i = 0; i < need.length; i++) if (!f[need[i][1]]) return need[i];
    return null;
  }
  $("tEval") && $("tEval").addEventListener("change", function (e) { if (e.target.id === "evH") $("evHgW").hidden = e.target.value !== "نعم"; });
  $("tEval") && $("tEval").addEventListener("click", function (e) {
    var o = e.target.closest("[data-evo]"); if (o) return evOpen(o.getAttribute("data-evo"));
    if (e.target.closest("[data-evback]")) { TEV_OPEN = null; return evListRender(); }
    var dr = e.target.closest("[data-evdraft]"), sd = e.target.closest("[data-evsend]"), ab = e.target.closest("[data-evabsent]");
    if (!dr && !sd && !ab) return;
    var x = TEV_OPEN, f = ab ? {} : evCollect(), btn = dr || sd || ab;
    if (ab && !gaOk("هل تريد تسجيل غياب " + x.name + " دون اعتذار واحتساب موعد التقييم في جدولك؟")) return;
    if (sd) { var m = evMissing(f, x.cat === "تأسيس"); if (m) { showMsg("⚠ أكمل: " + m[2] + ".", false); $(m[0]) && $(m[0]).focus(); return; } }
    var old = btn.textContent; btn.disabled = true; btn.textContent = "جارٍ الحفظ…";
    api("evSave", { id: x.id, draft: !!dr, absent: !!ab, form: f }).then(function (r) {
      TEV = TEV.map(function (y) { return y.id === x.id ? r.item : y; });
      TEV_OPEN = null; evListRender();
      var message = ab ? "✓ سُجّل غياب " + x.name + " دون اعتذار" : "✓ أُرسل تقرير تقييم " + x.name + " إلى الإدارة";
      showMsg(dr ? "✓ حُفظت المسودة عندك فقط، ولم تصل إلى الإدارة بعد." : message +
        (r.warn ? ".\n⚠ " + r.warn : r.alreadyAbsent ? "." : "، واحتُسب التقييم في جدولك."), !r.warn);
    }).catch(function (e2) { btn.disabled = false; btn.textContent = old; showMsg("⚠ " + e2.message, false); });
  });
  // الضغط على «تقييم: …» في مجالس اليوم يفتح القالب الجديد إن كان التقييم محجوزًا من الموقع
  $("unitsToday") && $("unitsToday").addEventListener("click", function (e) {
    var ev = e.target.closest("[data-eval]"); if (!ev || !$("tNav") || $("tNav").hidden) return;
    e.stopImmediatePropagation(); e.preventDefault();
    TEV_WANT = ev.getAttribute("data-eval"); tShow("tEval");
  }, true);

  /* ---------- طلاب يبحثون عن مجموعة (المعلم) ----------
   * ترسل الإدارة تقرير تقييم طالب أدب، فيقترح المعلم مجموعة عنده أو مجلسًا جديدًا بموعده، وتختار الإدارة بعد الاتفاق مع الأسرة. */
  var TEVG = [];
  (function buildEvgPage() {
    if (!NX || !$("tNav")) return;
    $("tEval").insertAdjacentHTML("beforebegin", '<div class="seg sm" id="tEvSeg" hidden><button type="button" data-tv="tEval" class="on">طلبات التقييم</button><button type="button" data-tv="tEvg">طلاب يبحثون عن مجموعة <span class="badge warn" id="evgBadge" hidden></span></button></div>');
    $("tEvSeg").addEventListener("click", function (e) { var b = e.target.closest("[data-tv]"); if (b) tShow(b.getAttribute("data-tv")); });
    $("tStu").insertAdjacentHTML("beforebegin", '<section id="tEvg" hidden></section>');
    $("tEvg").addEventListener("click", evgTeacherClick);
    $("tEvg").addEventListener("change", function (e) {
      var f = e.target.closest(".evg-f"); if (!f) return;
      if (e.target.classList.contains("evg-kind")) {
        evgKindUI(f);
        if (e.target.value === "none") {
          var select = e.target, id = f.dataset.id;
          select.disabled = true;
          api("evgReply", { id: id, kind: "none" }).then(function (r) {
            TEVG.forEach(function (x) { if (x.id === id) x.mine = r.mine; });
            evgBadge(TEVG); evgTeacherRender();
          }).catch(function (err) { select.disabled = false; select.value = ""; evgKindUI(f); showMsg(err.message, false); });
        }
      }
      if (e.target.classList.contains("evg-grp") || e.target.classList.contains("evg-student")) { evgKindUI(f); var o = e.target.selectedOptions[0]; if (o && o.getAttribute("data-days")) f.querySelector(".evg-days").value = o.getAttribute("data-days"); }
    });
  })();
  function evgBadge(list) {
    var b = $("evgBadge"); if (!b) return;
    var n = (list || []).filter(function (x) { return x.open && !x.mine; }).length;
    b.textContent = n; b.hidden = !n;
  }
  function evgBadgeLoad() { if ($("evgBadge")) api("evgMine", {}).then(function (r) { evgBadge(r.list); }).catch(function () {}); }
  function evgMyGroups() {
    return ((D && D.units) || []).filter(function (u) { return u.type === "group"; })
      .sort(function (a, b) { return (/أدب/.test(b.cat) ? 1 : 0) - (/أدب/.test(a.cat) ? 1 : 0); });
  }
  function loadTEvg() {
    var box = $("tEvg");
    box.innerHTML = '<section class="card"><h2>طلاب يبحثون عن مجموعة</h2><div class="loading">جارٍ التحميل…</div></section>';
    api("evgMine", {}).then(function (r) { TEVG = r.list || []; evgBadge(TEVG); evgTeacherRender(); })
      .catch(function (e) { box.innerHTML = '<section class="card"><h2>طلاب يبحثون عن مجموعة</h2><div class="note">⚠ ' + esc(e.message) + "</div></section>"; });
  }
  function evgPropTxt(p) {
    if (p.kind === "pair") return "إضافته في مجموعة مع " + p.group + (p.days ? " — " + p.days : "") + (p.time ? "، " + p.time : "") + (p.note ? " (" + p.note + ")" : "");
    if (p.kind === "none") return "ليست لدي مجموعة تناسبه";
    return (p.kind === "group" ? "ينضم إلى مجموعة: " + p.group + (p.days ? " — " + p.days : "") : "مجلس جديد: " + [p.days, p.time].filter(Boolean).join("، ")) + (p.note ? " (" + p.note + ")" : "");
  }
  function evgFormHtml(x, p) {
    var gs = evgMyGroups(), kind = p ? p.kind : "";
    var singles = ((D && D.units) || []).filter(function (u) { return u.type === "single"; });
    return '<div class="evb-form evg-f" data-id="' + esc(x.id) + '"><div class="field"><label>هل لديك مجموعة تناسبه؟</label><select class="evg-kind"><option value="">— اختر —</option><option value="none"' + (kind === "none" ? " selected" : "") + '>ليست لدي مجموعة تناسبه</option><option value="group"' + (kind === "group" ? " selected" : "") + '>لدي مجموعة تناسبه</option><option value="pair"' + (kind === "pair" ? " selected" : "") + '>إضافته في مجموعة مع طالب فردي لدي</option></select></div>' +
      '<div class="evg-gw"><div class="field"><label>المجموعة</label><select class="evg-grp"><option value="">— اختر —</option>' +
      gs.map(function (u) { var v = u.title; return '<option data-days="' + esc(u.days || "") + '"' + (p && p.group === v ? " selected" : "") + ">" + esc(v) + "</option>"; }).join("") +
      "</select>" + (gs.length ? "" : '<div class="note">لا مجموعات في جدولك هذا الشهر.</div>') + "</div></div>" +
      '<div class="field evg-pair"><label>اختر الطالب الفردي من جدولك<select class="evg-student" style="width:100%" size="' + Math.min(6, singles.length + 1) + '"' + (singles.length ? '' : ' disabled') + '><option value="">— اختر الطالب —</option>' +
      singles.map(function (u) {
        var name = u.members && u.members[0] ? u.members[0].name : u.title;
        return '<option data-days="' + esc(u.days || "") + '"' + (p && p.kind === "pair" && name === p.group ? " selected" : "") + ">" + esc(name) + "</option>";
      }).join("") + '</select></label>' + (singles.length ? '' : '<p class="note">لا تظهر مجالس فردية في جدولك لهذا الشهر.</p>') + '</div>' +
      '<div class="row2"><div class="field"><label>الأيام</label><input class="evg-days" placeholder="مثال: الأحد والأربعاء" value="' + esc(p ? p.days : "") + '"></div>' +
      '<div class="field evg-tw"><label>الساعة (بتوقيت القاهرة)</label><input class="evg-time" placeholder="مثال: 5:00 م" value="' + esc(p ? p.time : "") + '"></div></div>' +
      '<div class="field"><label>ملاحظة للإدارة (اختياري)</label><input class="evg-note" maxlength="300" placeholder="مثال: مستوى المجموعة قريب منه" value="' + esc(p ? p.note : "") + '"></div>' +
      '<div class="ev-acts"><button type="button" class="primary small" data-evgreply="' + esc(x.id) + '">' + (p ? "حفظ التعديل" : "إرسال الاقتراح للإدارة") + "</button>" +
      (p ? '<button type="button" class="ghost small" data-evgcancel="1">تراجع</button>' : "") + "</div></div>";
  }
  function evgKindUI(f) {
    var g = f.querySelector(".evg-kind").value === "group";
    var pair = f.querySelector(".evg-kind").value === "pair";
    Array.from(f.children).slice(1).forEach(function (el) { el.hidden = !(g || pair); });
    f.querySelector(".evg-gw").hidden = !g;
    f.querySelector(".evg-pair").hidden = !pair;
    f.querySelector('[data-evgreply]').disabled = !(g || pair) || (pair && !f.querySelector(".evg-student").value);
    f.querySelector(".evg-tw").querySelector("label").textContent = g || pair ? "الساعة (اختياري)" : "الساعة (بتوقيت القاهرة)";
  }
  function evgTeacherRender() {
    var open = TEVG.filter(function (x) { return x.open; }), picked = TEVG.filter(function (x) { return x.picked; });
    var card = function (x) {
      return '<div class="ev-row" style="display:block" data-evgi="' + esc(x.id) + '"><div><b>' + esc(x.name) + "</b> " +
        (x.mine ? '<span class="ev-pill">' + (x.mine.kind === "none" ? "تم الرد" : "أرسلت اقتراحك") + '</span>' : '<span class="ev-pill warn">ينتظر اقتراحك</span>') +
        '<div class="note">' + esc([x.age, x.gender, x.evaluator ? "قيّمه " + x.evaluator : ""].filter(Boolean).join(" · ")) + "</div>" +
        (x.note ? '<div class="note">ملاحظة الإدارة: ' + esc(x.note) + "</div>" : "") +
        '<details style="margin:6px 0"><summary class="link-btn">تقرير التقييم</summary><div class="rep" style="white-space:pre-wrap">' + esc(x.report || "") + "</div></details></div>" +
        '<div class="evg-slot">' + (x.mine && x.mine.kind === "none" ? evgFormHtml(x,x.mine) : x.mine ? '<div class="note"><b>اقتراحك:</b> ' + esc(evgPropTxt(x.mine)) + "</div>" +
          '<div class="ev-acts" style="margin-top:4px"><button type="button" class="link-btn" data-evgedit="' + esc(x.id) + '">تعديل الاقتراح</button>' +
          '<button type="button" class="link-btn" style="color:#b3261e" data-evgwithdraw="' + esc(x.id) + '">سحب الاقتراح</button></div>' : evgFormHtml(x, null)) + "</div></div>";
    };
    $("tEvg").innerHTML = '<section class="card"><h2>طلاب يبحثون عن مجموعة</h2><p class="note">طلاب أدب قيّمناهم ونبحث لهم عن مجموعة. يمكنك اقتراح مجموعة قائمة أو ضمّ الطالب إلى طالب فردي لديك، وتتفق الإدارة مع الأسرة ثم تبلغك إن اختير.</p>' +
      (open.length ? open.map(card).join("") : '<div class="note">لا طلاب يبحثون عن مجموعة الآن.</div>') + "</section>" +
      (picked.length ? '<section class="card"><h2>اختيرت اقتراحاتك</h2>' + picked.map(function (x) {
        return '<div class="ev-row"><div><b>' + esc(x.name) + '</b> <span class="ev-pill">اختارت الإدارة اقتراحك</span><div class="note">' + esc(x.mine ? evgPropTxt(x.mine) : "") + '</div><div class="note">ستضيفه الإدارة إلى جدولك.</div></div></div>';
      }).join("") + "</section>" : "");
    $("tEvg").querySelectorAll(".evg-f").forEach(evgKindUI);
  }
  function evgTeacherClick(e) {
    var ed = e.target.closest("[data-evgedit]");
    if (ed) { var x = TEVG.filter(function (y) { return y.id === ed.getAttribute("data-evgedit"); })[0]; var slot = ed.closest("[data-evgi]").querySelector(".evg-slot");
      slot.innerHTML = evgFormHtml(x, x.mine); evgKindUI(slot.querySelector(".evg-f")); return; }
    if (e.target.closest("[data-evgcancel]")) return evgTeacherRender();
    var wd = e.target.closest("[data-evgwithdraw]");
    if (wd) {
      wd.disabled = true;
      api("evgReply", { id: wd.getAttribute("data-evgwithdraw"), withdraw: true }).then(function () {
        TEVG.forEach(function (y) { if (y.id === wd.getAttribute("data-evgwithdraw")) y.mine = null; }); evgBadge(TEVG); evgTeacherRender(); showMsg("✓ سُحب اقتراحك.", true);
      }).catch(function (e2) { wd.disabled = false; showMsg("⚠ " + e2.message, false); });
      return;
    }
    var sv = e.target.closest("[data-evgreply]"); if (!sv) return;
    var f = sv.closest(".evg-f"), q = function (c) { return f.querySelector(c).value.trim(); }, id = sv.getAttribute("data-evgreply");
    var p = { id: id, kind: q(".evg-kind"), group: q(".evg-kind") === "group" ? q(".evg-grp") : q(".evg-kind") === "pair" ? q(".evg-student") : "", days: q(".evg-days"), time: q(".evg-time"), note: q(".evg-note") };
    if (p.kind === "group" && !p.group) return showMsg("⚠ اختر المجموعة المناسبة.", false);
    if (p.kind === "pair" && !p.group) return showMsg("اختر الطالب الفردي.", false);
    var old = sv.textContent; sv.disabled = true; sv.textContent = "جارٍ الإرسال…";
    api("evgReply", p).then(function (r) {
      TEVG.forEach(function (y) { if (y.id === id) y.mine = r.mine; }); evgBadge(TEVG); evgTeacherRender();
      showMsg("✓ وصل اقتراحك إلى الإدارة. ستبلغك إن اختير بعد الاتفاق مع الأسرة.", true);
    }).catch(function (e2) { sv.disabled = false; sv.textContent = old; showMsg("⚠ " + e2.message, false); });
  }

  // ---------- الإدارة: التقييمات المحجوزة ----------
  var EVB = null;
  (function buildEvBooked() {
    if (!NX || !$("aEvals")) return;
    $("aEvals").insertAdjacentHTML("afterbegin", '<section class="card" id="evbCard"><div class="min-row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">التقييمات المحجوزة</h2>' +
      '<button type="button" class="primary small" id="evbNew">➕ حجز يدوي</button></div><p class="note">تصل من فورم التسجيل في الموقع وحدها، ويُبلَّغ المعلم بالبريد. الحجز اليدوي للحالات التي تأتي من خارج الموقع.</p>' +
      '<div id="evbForm"></div><div id="evbList"><div class="loading">جارٍ التحميل…</div></div></section>');
  })();
  // نسخة محفوظة في المتصفح: تظهر القائمة فورًا من آخر فتح، ثم تتحدث من الخادم في الخلفية
  function viewCacheGet(k) { if (previewTeacher) return null; try { var v = localStorage.getItem("ga-vc|" + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function viewCacheSet(k, v) { if (previewTeacher) return; try { localStorage.setItem("ga-vc|" + k, JSON.stringify(v)); } catch (e) {} }
  // أزرار أقسام داخل التبويب: يظهر قسم واحد، ولا يُحمَّل إلا عند فتحه. groups: [{k, label, ids, load}]
  function subTabs(rootId, groups, def) {
    var root = $(rootId); if (!root) return null;
    var seg = document.createElement("div"); seg.className = "seg sm"; seg.id = rootId + "Seg";
    seg.innerHTML = groups.map(function (g) { return '<button type="button" data-sk="' + g.k + '">' + g.label + "</button>"; }).join("");
    root.insertBefore(seg, root.firstChild);
    var cur = def || groups[0].k;
    function show(k, noLoad) {
      cur = k;
      groups.forEach(function (g) {
        var on = g.k === k;
        [].forEach.call(seg.querySelectorAll("button"), function (b) { if (b.getAttribute("data-sk") === g.k) b.classList.toggle("on", on); });
        g.ids.forEach(function (id) { var el = $(id); if (el) el.hidden = !on; });
        if (on && !noLoad && g.load) g.load();
      });
    }
    seg.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-sk]"); if (!b) return;
      show(b.getAttribute("data-sk"));
      var on = document.querySelector("[data-atab].on");
      if (on) { var ss = NAV.subs || {}; ss[on.getAttribute("data-atab")] = { root: rootId, k: b.getAttribute("data-sk") }; navSave({ subs: ss }); navPush(); }
    });
    show(cur, true);
    NAV_SUBS[rootId] = { show: show };
    return { show: show, reload: function () { show(cur); } };
  }
  // قسم يظهر وحده أول ما يصل رده: آخر نسخة محفوظة فورًا ثم التحديث. fresh = تجاهل المحفوظ (بعد اعتماد أو حفظ)
  function secLoad(key, call, render, fail, fresh) {
    var c = fresh ? null : viewCacheGet(key);
    if (c) { try { render(c, true); } catch (e) { c = null; } }
    return call().then(function (r) { viewCacheSet(key, r); render(r, false); }).catch(function (e) { if (!c) fail(e); });
  }
  function viewCacheClear() { try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf("ga-vc|") === 0) localStorage.removeItem(k); }); } catch (e) {} }
  function stampNote(id, on) {
    var el = $(id); if (!el) return;
    var n = el.parentNode.querySelector('[data-refresh="' + id + '"]');
    if (on && !n) el.insertAdjacentHTML("beforebegin", '<div class="note" data-refresh="' + id + '" style="margin:0 0 6px">⟳ جارٍ التحديث…</div>');
    if (!on && n) n.remove();
  }
  function loadEvBooked() {
    if (!$("evbList")) return;
    var c = viewCacheGet("evBooked");
    if (c && c.list) { EVB = c; renderEvBooked(); stampNote("evbList", true); }
    api("evBooked", {}).then(function (r) {
      stampNote("evbList", false);
      var same = c && JSON.stringify({ list: r.list, teachers: r.teachers }) === JSON.stringify({ list: c.list, teachers: c.teachers });
      EVB = r; viewCacheSet("evBooked", { list: r.list, teachers: r.teachers });
      if (!same) renderEvBooked();
    }).catch(function (e) {
      stampNote("evbList", false);
      if (c && c.list) showMsg("⚠ تعذّر تحديث التقييمات المحجوزة، والمعروض آخر نسخة محفوظة: " + e.message, false);
      else $("evbList").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>";
    });
  }
  function renderEvBooked() {
    var now = Date.now(), wait = EVB.list.filter(function (x) { return x.report !== "sent" && !x.cancelled; });
    var gone = EVB.list.filter(function (x) { return x.cancelled; }).slice(0, 15);
    var absent = EVB.list.filter(function (x) { return x.absent; });
    var up = wait.filter(function (x) { return !x.past; }).reverse(), late = wait.filter(function (x) { return x.past; }).slice(0, 20);
    var row = function (x) {
      return '<div class="ev-row" data-evb="' + esc(x.id) + '"><div><button type="button" class="link-btn" data-evb-registration="' +
        esc(x.id) + '" title="فتح استمارة التسجيل">' + esc(x.name) + "</button> " + (x.past ? '<span class="ev-pill warn">لم يُكتب التقرير</span>' : '<span class="ev-pill mut">قادم</span>') +
        '<div class="note">' + esc([x.age, x.gender, x.course].filter(Boolean).join(" · ")) + "</div>" +
        '<div class="note ev-basic"><b>ولي الأمر:</b> ' + esc(x.parent || "غير مسجّل") + ' · <b>الدولة:</b> ' + esc(x.country || "غير مسجّلة") + (x.heard ? ' · <b>كيف عرفونا:</b> ' + esc(x.heard) + (x.heardWho ? " (" + esc(x.heardWho) + ")" : "") : "") + "</div>" +
        '<div class="note">' + pfTeacherLink(x.teacher, x.teacher || "بلا معلم") + " — " + esc(x.slot || "بلا موعد") + (x.notified ? " · أُبلغ المعلم" : x.teacher ? " · لم يُبلَّغ بعد" : "") + "</div></div>" +
        '<div class="ev-acts" style="flex-direction:column;align-items:flex-end;gap:4px"><button type="button" class="link-btn" data-evbedit="' + esc(x.id) + '">تغيير المعلم أو الموعد</button>' +
        '<button type="button" class="link-btn btn-danger" data-evbcancel="' + esc(x.id) + '">إلغاء التقييم</button></div></div>';
    };
    var rowGone = function (x) {
      var why = String(x.bookNote || "").split("\n").filter(function (l) { return /^أُلغي/.test(l); }).pop() || "";
      return '<div class="ev-row" data-evb="' + esc(x.id) + '"><div><b>' + esc(x.name) + '</b> <span class="ev-pill mut">أُلغي</span>' +
        '<div class="note">' + pfTeacherLink(x.teacher, x.teacher || "بلا معلم") + " — " + esc(x.slot || "بلا موعد") + "</div>" + (why ? '<div class="note">' + esc(why) + "</div>" : "") + "</div>" +
        '<div class="ev-acts"><button type="button" class="link-btn" data-evbedit="' + esc(x.id) + '">إعادة الحجز</button>' +
        (ROLE === "admin" ? '<button type="button" class="link-btn" data-evb-hide="' + esc(x.id) + '">إزالة من القائمة</button>' : "") + '</div></div>';
    };
    $("evbList").innerHTML = (up.length ? up.map(row).join("") : '<div class="note">لا تقييمات قادمة.</div>') +
      (late.length ? '<h3 style="margin:14px 0 4px;font-size:15px">مرّ موعدها ولم يُكتب تقريرها</h3>' + late.map(row).join("") : "") +
      (absent.length ? '<h3>تقييمات تغيب عنها الطلاب دون اعتذار</h3>' + absent.map(function (x) {
        return '<div class="ev-row"><div><b>' + esc(x.name) + '</b><div class="note">' +
          pfTeacherLink(x.teacher) + " — " + esc(x.slot) + "</div></div></div>";
      }).join("") : "") +
      (gone.length ? '<div class="min-row" style="justify-content:space-between;flex-wrap:wrap;margin:14px 0 4px"><h3 style="margin:0;font-size:15px">تقييمات أُلغيت</h3>' +
        (ROLE === "admin" ? '<button type="button" class="ghost small" data-evb-hide-all>إزالة كل التقييمات الملغية</button>' : "") + '</div>' + gone.map(rowGone).join("") : "");
  }
  function evbRegistration(id) {
    var dialog = document.createElement("dialog");
    dialog.className = "card";
    dialog.dir = "rtl";
    dialog.style.cssText = "width:min(92vw,680px);max-height:85vh;overflow:auto;color:inherit";
    dialog.setAttribute("aria-labelledby", "evbRegistrationTitle");
    dialog.innerHTML = '<div class="min-row" style="justify-content:space-between"><h2 id="evbRegistrationTitle">استمارة التسجيل</h2>' +
      '<form method="dialog"><button class="ghost small">إغلاق</button></form></div><div role="status" class="note">جارٍ تحميل الاستمارة…</div>';
    document.body.appendChild(dialog);
    dialog.addEventListener("close", function () { dialog.remove(); });
    dialog.showModal();
    var body = dialog.querySelector('[role="status"]');
    api("evBookingForm", { id: id }).then(function (r) {
      if (!dialog.open) return;
      dialog.querySelector("h2").textContent = "استمارة تسجيل " + r.name;
      body.outerHTML = (r.fee ? '<div class="ev-fee" data-evfee="' + esc(id) + '"></div>' : "") + '<dl>' + r.fields.map(function (f) {
        return '<dt><b>' + esc(f[0]) + '</b></dt><dd dir="auto" style="margin:0 0 10px;white-space:pre-wrap;overflow-wrap:anywhere">' +
          esc(f[1] || "غير مسجّل") + '</dd>';
      }).join("") + '</dl>';
      if (r.fee) evFeeRender(dialog.querySelector("[data-evfee]"), r);
    }).catch(function (err) { if (dialog.open) body.textContent = err.message; });
  }
  // قرار رسوم التقييم: مستقل عن إجابة الأسرة عن البلد وعن تسجيل الدفعات. يُحفظ في الشيت ثم في طلب الموقع.
  function evFeeRender(box, r) {
    var f = r.fee, o = f.options || {}, decided = f.decision && f.decision !== "none";
    var siteTxt = !decided ? "" : f.site === "ok" ? "✓ حُدّث طلب الطالب في الموقع." : f.site === "none" ? (f.siteNote || "لا يوجد طلب مقابل في الموقع.") :
      f.site === "pending" ? "لم يُرسل إلى الموقع بعد." : "⚠ تعذّر تحديث الموقع: " + String(f.siteNote || "").replace(/^تعذّر:\s*/, "");
    var retry = decided && r.canDecideFee && (f.site === "fail" || f.site === "pending");
    box.innerHTML = '<div class="row2" style="align-items:start">' +
      '<div class="field"><label>إجابة الأسرة عن البلد</label><div class="note" style="margin:0">من اليمن أو فلسطين أو السودان؟ <b>' + esc(r.countryAnswer || "غير مسجّل") + '</b></div></div>' +
      '<div class="field"><label for="evFeeSel">قرار رسوم التقييم</label>' +
      (r.canDecideFee ? '<select id="evFeeSel">' + ["none", "exempt", "pay"].map(function (k) {
        return '<option value="' + k + '"' + (k === (f.decision || "none") ? " selected" : "") + (k === "none" ? " disabled" : "") + ">" + esc(o[k] || k) + "</option>"; }).join("") + "</select>"
        : '<div class="note" style="margin:0"><b>' + esc(f.label || o.none || "لم يُراجع بعد") + "</b></div>") + "</div></div>" +
      (decided ? '<div class="note">اعتمده ' + esc(f.by || "—") + " في " + esc(f.at || "—") + ".</div>" +
        '<ul class="note" style="margin:4px 0;padding-inline-start:18px"><li>✓ حُفظ في شيت «طلبات التسجيل».</li><li>' + esc(siteTxt) + "</li></ul>" : "") +
      (r.canDecideFee ? '<div class="ev-acts"><button type="button" class="primary small" data-evfeego>اعتماد القرار</button>' +
        (retry ? '<button type="button" class="ghost small" data-evfeesync>إعادة محاولة تحديث الموقع</button>' : "") + "</div>" : "") +
      '<div role="status" class="note" data-evfeemsg></div>';
    var msg = box.querySelector("[data-evfeemsg]"), go = box.querySelector("[data-evfeego]"), sync = box.querySelector("[data-evfeesync]");
    function busy(on, text) { box.querySelectorAll("button, select").forEach(function (b) { b.disabled = on; }); msg.textContent = text || ""; }
    function done(res) { r.fee = res.fee; evFeeRender(box, r); }
    if (go) go.addEventListener("click", function () {
      var k = box.querySelector("#evFeeSel").value;
      if (k !== "exempt" && k !== "pay") { msg.textContent = "اختر «" + (o.exempt || "معفى") + "» أو «" + (o.pay || "مطلوب السداد") + "» أولًا."; return; }
      if (decided && k === f.decision && f.site !== "fail" && !gaOk("هذا القرار معتمد بالفعل. هل تريد اعتماده من جديد باسمك وتاريخ اليوم؟")) return;
      busy(true, "جارٍ الحفظ في الشيت وتحديث الموقع…");
      api("evFeeDecide", { id: box.dataset.evfee, decision: k }).then(done).catch(function (err) { busy(false, "⚠ " + err.message); });
    });
    if (sync) sync.addEventListener("click", function () {
      busy(true, "جارٍ إعادة المحاولة…");
      api("evFeeSync", { id: box.dataset.evfee }).then(done).catch(function (err) { busy(false, "⚠ " + err.message); });
    });
  }
  function evbHideCancelled(button) {
    var all = button.hasAttribute("data-evb-hide-all"), id = button.dataset.evbHide;
    if (!gaOk(all ? "هل تريد إزالة كل التقييمات الملغية من القائمة؟" : "هل تريد إزالة هذا التقييم الملغى من القائمة؟")) return;
    button.disabled = true;
    api("evHideCancelled", all ? { all: true } : { id: id }).then(function (r) {
      EVB.list = EVB.list.filter(function (x) { return !x.cancelled || (!all && x.id !== id); });
      viewCacheSet("evBooked", { list: EVB.list, teachers: EVB.teachers });
      renderEvBooked();
      showMsg(r.removed ? "أُزيلت التقييمات المحددة من القائمة." : "أُزيلت هذه التقييمات من قبل.", true);
    }).catch(function (err) { button.disabled = false; showMsg(err.message, false); });
  }
  function evbCancelHtml(x) {
    return '<div class="evb-form"><b>إلغاء تقييم ' + esc(x.name) + "</b>" +
      '<div class="note">' + pfTeacherLink(x.teacher) + " — " + esc(x.slot || "") + "</div>" +
      '<div class="field"><label>سبب الإلغاء (يُكتب في الشيت ويصل إلى المعلم)</label><input id="evbWhy" maxlength="300" placeholder="مثال: الأسرة اعتذرت عن الموعد"></div>' +
      '<p class="note">يرجع الموعد متاحًا في فورم الموقع، ويُبلَّغ المعلم بالبريد.</p>' +
      '<div class="ev-acts"><button type="button" class="primary small" style="background:#b3261e;border-color:#b3261e" data-evbcancelgo="' + esc(x.id) + '">تأكيد الإلغاء</button><button type="button" class="ghost small" data-evbclose="1">تراجع</button></div></div>';
  }
  function evbFormHtml(x) {
    var tOpts = (EVB ? EVB.teachers : []).map(function (n) { return "<option" + (x && n === x.teacher ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("");
    var cur = x && x.start ? new Date(new Date(x.start).getTime() + 2 * 36e5).toISOString().slice(0, 16) : "";
    return '<div class="evb-form">' + (x ? "<b>تغيير معلم أو موعد تقييم " + esc(x.name) + "</b>" :
      '<div class="row2"><div class="field"><label>اسم الطالب</label><input id="evbName"></div><div class="field"><label>السن</label><input id="evbAge" placeholder="مثال: 8 سنوات"></div>' +
      '<div class="field"><label>النوع</label><select id="evbGender"><option value="">— اختر —</option><option>ذكر</option><option>أنثى</option></select></div>' +
      '<div class="field"><label>الدورة</label><select id="evbCourse"><option>مجالس الأدب</option><option>مجالس التأسيس</option></select></div></div>') +
      '<div class="row2"><div class="field"><label>المعلم</label><select id="evbTeacher"><option value="">— اختر —</option>' + tOpts + "</select></div>" +
      '<div class="field"><label>اليوم والساعة (بتوقيت القاهرة)</label><input id="evbStart" type="datetime-local" value="' + esc(cur) + '"></div></div>' +
      '<div class="field"><label>ملاحظة للمعلم (اختياري)</label><input id="evbNote" value="' + esc((x && x.bookNote) || "") + '"></div>' +
      '<div class="ev-acts"><button type="button" class="primary small" data-evbsave="' + esc(x ? x.id : "") + '">' + (x ? "حفظ وإبلاغ المعلم" : "حجز وإبلاغ المعلم") + '</button><button type="button" class="ghost small" data-evbclose="1">إلغاء</button></div></div>';
  }
  $("evbCard") && $("evbCard").addEventListener("click", function (e) {
    var registration = e.target.closest("[data-evb-registration]");
    if (registration) return evbRegistration(registration.dataset.evbRegistration);
    var hideCancelled = e.target.closest("[data-evb-hide], [data-evb-hide-all]");
    if (hideCancelled) return evbHideCancelled(hideCancelled);
    if (e.target.id === "evbNew") {
      if (EVB && EVB.teachers && EVB.teachers.length) { $("evbForm").innerHTML = evbFormHtml(null); return; }
      $("evbForm").innerHTML = '<div class="loading">جارٍ تحميل قائمة المعلمين…</div>';
      api("evBooked", {}).then(function (r) { EVB = r; renderEvBooked();
        $("evbForm").innerHTML = r.teachers && r.teachers.length ? evbFormHtml(null) : '<div class="note">⚠ لم تصل قائمة المعلمين من الخادم. تأكّد أن آخر نسخة من الخادم منشورة (New version).</div>'; })
        .catch(function (e2) { $("evbForm").innerHTML = '<div class="note">⚠ ' + esc(e2.message) + "</div>"; });
      return;
    }
    var ed = e.target.closest("[data-evbedit]");
    if (ed) { var x = EVB.list.filter(function (y) { return y.id === ed.getAttribute("data-evbedit"); })[0]; $("evbForm").innerHTML = evbFormHtml(x); $("evbForm").scrollIntoView({ block: "nearest" }); return; }
    if (e.target.closest("[data-evbclose]")) { $("evbForm").innerHTML = ""; return; }
    var cn = e.target.closest("[data-evbcancel]");
    if (cn) { var xc = EVB.list.filter(function (y) { return y.id === cn.getAttribute("data-evbcancel"); })[0]; if (!xc) return;
      $("evbForm").innerHTML = evbCancelHtml(xc); $("evbForm").scrollIntoView({ block: "nearest" }); $("evbWhy") && $("evbWhy").focus(); return; }
    var cg = e.target.closest("[data-evbcancelgo]");
    if (cg) {
      cg.disabled = true; cg.textContent = "جارٍ الإلغاء…";
      api("evCancel", { id: cg.getAttribute("data-evbcancelgo"), reason: ($("evbWhy") ? $("evbWhy").value.trim() : "") }).then(function (r) {
        $("evbForm").innerHTML = ""; loadEvBooked();
        showMsg("✓ أُلغي التقييم، ورجع الموعد متاحًا" + (r.mailed ? "، وأُبلغ المعلم بالبريد." : ".\n⚠ لم يُرسل البريد للمعلم (لا بريد مسجَّل له)."), r.mailed);
      }).catch(function (e2) { cg.disabled = false; cg.textContent = "تأكيد الإلغاء"; showMsg("⚠ " + e2.message, false); });
      return;
    }
    var sv = e.target.closest("[data-evbsave]"); if (!sv) return;
    var id = sv.getAttribute("data-evbsave"), g = function (k) { var el = $(k); return el ? el.value.trim() : ""; };
    var p = { id: id || "", teacher: g("evbTeacher"), start: g("evbStart"), note: g("evbNote") };
    if (!id) { p.name = g("evbName"); p.age = g("evbAge"); p.gender = g("evbGender"); p.course = g("evbCourse");
      if (!p.name) return showMsg("⚠ اكتب اسم الطالب.", false); if (!p.gender) return showMsg("⚠ اختر النوع.", false); }
    if (!p.teacher) return showMsg("⚠ اختر المعلم.", false);
    if (!p.start) return showMsg("⚠ اختر يوم التقييم وساعته.", false);
    sv.disabled = true; sv.textContent = "جارٍ الحفظ…";
    api("evBook", p).then(function (r) {
      $("evbForm").innerHTML = ""; loadEvBooked();
      showMsg("✓ " + (id ? "حُدّث موعد التقييم: " : "حُجز التقييم: ") + r.slot + (r.mailed ? "، وأُبلغ المعلم بالبريد." : ".\n⚠ لم يُرسل البريد للمعلم (لا بريد مسجَّل له)."), r.mailed);
    }).catch(function (e2) { sv.disabled = false; sv.textContent = id ? "حفظ وإبلاغ المعلم" : "حجز وإبلاغ المعلم"; showMsg("⚠ " + e2.message, false); });
  });

  (function buildReqTab() {
    var tabs = document.querySelector(".admin-tabs"), ev = tabs && tabs.querySelector('[data-atab="evals"]');
    if (!ev || !NX) return;
    ev.insertAdjacentHTML("afterend", '<button type="button" class="tab" data-atab="requests">طلبات المعلمين <span class="badge warn" id="reqBadge" hidden></span></button>');
    $("adminView").insertAdjacentHTML("beforeend", '<div id="aReq" hidden><section class="card"><h2>طلبات بانتظار الرد</h2><p class="note">الموافقة أو الرفض تصل إلى المعلم على بريده وفي «طلباتي». عند الرفض اكتب السبب.</p><div class="msg" id="reqMsg" hidden></div><div id="reqPend"><div class="loading">جارٍ التحميل…</div></div></section>' +
      '<section class="card"><h2>طلبات رُدّ عليها</h2><div id="reqDone"></div></section></div>');
    $("aReq").addEventListener("click", function (e) {
      var o = e.target.closest("[data-lc-open]"); if (!o) return;
      try { var tg = JSON.parse(o.getAttribute("data-lc-open")); PF_LC_REQ = o.getAttribute("data-lc-req"); pfOpen("s", tg.code); } catch (err) { $("reqMsg").hidden = false; $("reqMsg").className = "msg err"; $("reqMsg").textContent = "⚠ تعذّر فتح صفحة الطالب من هذا الطلب."; }
    });
    $("aReq").addEventListener("click", function (e) {
      var b = e.target.closest("[data-dec]"); if (!b) return;
      var box = b.closest(".req-act"), dec = b.getAttribute("data-dec"), reply = box.querySelector("textarea").value.trim(), m = $("reqMsg");
      if (dec === "ok" && !gaOk("هل تؤكد الموافقة على طلب المعلم؟ سيُرسل الرد إلى المعلم بعد التأكيد.")) return;
      if (dec === "no" && !reply) { m.hidden = false; m.className = "msg err"; m.textContent = "⚠ اكتب سبب الرفض في خانة الرد."; return; }
      box.querySelectorAll("button").forEach(function (x) { x.disabled = true; });
      api("reqDecide", { id: box.getAttribute("data-id"), decision: dec, reply: reply }).then(function () {
        m.hidden = false; m.className = "msg ok"; m.textContent = "✓ " + (dec === "ok" ? "تمت الموافقة" : "رُفض الطلب") + " وأُرسل الرد إلى المعلم."; loadReqAdmin();
      }).catch(function (e) { m.hidden = false; m.className = "msg err"; m.textContent = "⚠ " + e.message; box.querySelectorAll("button").forEach(function (x) { x.disabled = false; }); });
    });
  })();
  function loadReqAdmin() {
    if (!$("aReq")) return;
    api("reqList", {}).then(function (r) {
      $("reqPend").innerHTML = r.pending.length ? r.pending.map(function (x) { return reqCard(x, true); }).join("") : '<div class="note">لا طلبات بانتظار الرد.</div>';
      $("reqDone").innerHTML = r.done.length ? r.done.map(function (x) { return reqCard(x, true); }).join("") : '<div class="note">لا شيء بعد.</div>';
      $("reqBadge").hidden = !r.pending.length; $("reqBadge").textContent = r.pending.length;
    }).catch(function (e) { $("reqPend").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }

  /* ======================= التقارير الشهرية (الدفعة 5أ) ======================= */
  var MR_SK = [["rd", "القراءة", "١–٣ يتهجّى ببطء وأخطاؤه كثيرة · ٤–٦ يقرأ بأخطاء قليلة دون ضبط · ٧–٨ يقرأ بسلاسة ويضبط أغلب الكلمات · ٩–١٠ يقرأ بطلاقة وضبط صحيح وتلوين للصوت"],
    ["wr", "الكتابة", "١–٣ يكتب الحروف بصعوبة وأخطاؤه الإملائية كثيرة · ٤–٦ يكتب الكلمات بأخطاء إملائية متوسطة · ٧–٨ يكتب جملًا صحيحة بأخطاء قليلة · ٩–١٠ يكتب فقرة سليمة الإملاء والتركيب"],
    ["sp", "التحدث بالفصحى", "١–٣ لا يتحدث بالفصحى · ٤–٦ يجيب بكلمات فصيحة قليلة · ٧–٨ يتحدث بجمل فصيحة بأخطاء قليلة · ٩–١٠ يتحدث بالفصحى بطلاقة وثقة"],
    ["un", "الفهم", "١–٣ لا يفهم المعنى إلا بالشرح بالعامية · ٤–٦ يفهم المعنى العام بعد الشرح · ٧–٨ يفهم المعنى ويشرحه بأسلوبه · ٩–١٠ يفهم المعاني الدقيقة ويستنتج ويعلّق"]];
  var MR_OPT = { levels: ["ممتاز", "جيد جدًا", "جيد", "يحتاج متابعة"], inter: ["متفاعل جدًا", "متفاعل", "قليل التفاعل"], lz: ["ملتزم دائمًا", "يتأخر أحيانًا", "يتأخر كثيرًا أو يغيب"],
    pct: ["100%", "90%", "80%", "70%", "60%", "50%", "40%", "30%", "20%", "10%", "0%"] };
  function mrPill(s) {
    var c = { "معتمد": "ok", "بانتظار المراجعة": "pend", "أُعيد للمعلم": "back", "مسودة": "draft", "سُلّم خارج البورتال": "pend" }[s] || "none";
    return '<span class="mr-pill ' + c + '">' + esc(s) + "</span>";
  }
  function mrNum(n, one, two, few, many) { n = Number(n) || 0; return n === 1 ? one : n === 2 ? two : n <= 10 ? n + " " + few : n + " " + many; }
  function mrDay(k) { return k ? Number(k.slice(8, 10)) + "/" + Number(k.slice(5, 7)) : ""; }
  (function mrStyles() {
    if (!NX) return;
    document.head.insertAdjacentHTML("beforeend", "<style>" +
      ".mr-pill{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:1px 10px;background:#eee;color:#555;white-space:nowrap}.mr-pill.ok{background:#e3f3e7;color:#1e7a34}.mr-pill.pend{background:#fff4d6;color:#7a5a00}.mr-pill.back{background:#fde8e6;color:#a1261b}.mr-pill.draft{background:#e8eef9;color:#2b4c8c}" +
      ".mr-unit{border:1px solid var(--line);border-radius:14px;padding:14px;margin:0 0 14px;background:var(--card)}.mr-unit h3{margin:0 0 4px}.mr-mem{border-top:1px dashed var(--line);padding-top:12px;margin-top:12px}" +
      ".mr-f{margin:0 0 10px}.mr-f>label{display:block;font-weight:700;color:var(--green);border-inline-start:3px solid var(--orange,#E65100);padding-inline-start:7px;margin:0 0 5px}.mr-f>label i{color:var(--orange,#E65100);font-style:normal}" +
      ".mr-f textarea,.mr-f select{width:100%;box-sizing:border-box;font:inherit}.mr-f textarea{min-height:70px}.mr-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:0 12px}" +
      ".mr-guide{font-size:12px;color:var(--muted);margin:-4px 0 10px;line-height:1.6}.mr-info{background:var(--beige,#F5F0E1);border-radius:10px;padding:8px 10px;margin:0 0 10px;font-size:14px}" +
      ".mr-row{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-bottom:1px solid var(--line);padding:10px 0}.mr-row:last-child{border-bottom:0}" +
      ".mr-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.mr-kid{display:inline-block;font-size:12px;border:1px solid var(--line);border-radius:999px;padding:1px 9px;margin:2px 0 0 4px}" +
      ".mr-kid.ok{border-color:#9fd3ab;background:#eef8f0}.mr-bad{outline:2px solid #e5484d;outline-offset:1px}" +
      "html.ga-dark #mrFams .mr-kid.ok{background:#294C30;border-color:#62936B;color:#EAF4E8}" +
      ".mr-view section{border-top:1px solid var(--line);padding:10px 0}.mr-view h4{margin:8px 0 4px;color:var(--green)}.mr-view ul{margin:4px 0;padding-inline-start:20px}.mr-view p{margin:4px 0}" +
      "#mrDocWrap{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:60;overflow:auto;padding:16px}#mrDocWrap .mr-sheet{max-width:820px;margin:0 auto;background:var(--card);border-radius:14px;padding:14px}" +
      ".mr-doc{background:#fff;color:#1d2a1f;width:100%;max-width:794px;margin:0 auto;font-family:Cairo,sans-serif;line-height:1.85;border:1px solid #e2dccb}" +
      ".mr-doc .hd{background:#1B5E20;color:#fff;padding:18px 22px;display:flex;align-items:center;justify-content:space-between;gap:12px}.mr-doc .hd img{height:46px}.mr-doc .hd h2{margin:0;font-family:Kufam,Cairo,sans-serif;font-size:22px;color:#fff}.mr-doc .hd div{font-size:14px;opacity:.9}" +
      ".mr-doc .bd{padding:6px 22px 18px}.mr-doc section{border-bottom:2px solid #F5F0E1;padding:14px 0}.mr-doc section:last-child{border-bottom:0}.mr-doc h3{font-family:Kufam,Cairo,sans-serif;color:#1B5E20;margin:0;font-size:19px}" +
      ".mr-doc .sub{color:#637266;font-size:13px;margin:0 0 6px}.mr-doc h4{margin:10px 0 4px;color:#1B5E20;font-size:15px}.mr-doc ul{margin:0;padding-inline-start:20px}.mr-doc li{margin:0 0 2px}" +
      ".mr-doc .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px 0}.mr-doc .cell{background:#F5F0E1;border-radius:8px;padding:6px 8px;text-align:center}.mr-doc .cell b{display:block;color:#1B5E20;font-size:16px}.mr-doc .cell span{font-size:12px;color:#637266}" +
      ".mr-doc .sum{background:#EAF3E6;border-inline-start:4px solid #E65100;border-radius:8px;padding:8px 10px;margin-top:8px}.mr-doc .ft{text-align:center;color:#637266;font-size:12px;padding:10px;border-top:1px solid #e2dccb}" +
      ".mr-doc .student-head{border-bottom:2px solid #dce8d9;padding:0 0 8px;margin-bottom:12px}.mr-doc .council+ .council{border-top:1px solid #dce8d9;margin-top:18px;padding-top:12px}" +
      ".mr-doc .study{border-inline-start:3px solid #a0b89c;padding:2px 12px;margin:0 0 12px}.mr-doc .study p,.mr-doc .mr-personal p{margin:0;overflow-wrap:anywhere}.mr-doc .sum p{margin:0;overflow-wrap:anywhere}.mr-doc .sum h4{margin-top:0}.mr-doc .mr-personal{margin-top:6px}" +
      "</style>");
  })();

  // ---------- عرض تقرير (قراءة فقط) ----------
  function mrSkillLine(p) {
    var s = MR_SK.filter(function (k) { return p[k[0]]; }).map(function (k) { return "<b>" + k[1] + ":</b> " + esc(p[k[0]]) + " من 10"; });
    return s.length ? "<p>" + s.join(" · ") + "</p>" : "";
  }
  function mrPersonalTopics(p) {
    var fields = [["topics", "ما درسه الطالب هذا الشهر"]].concat(quranFields);
    return fields.filter(function (f) { return p[f[0]]; }).map(function (f) {
      return '<div class="mr-personal"><h4>' + f[1] + '</h4><p>' + esc(p[f[0]]).replace(/\n/g, "<br>") + '</p></div>';
    }).join("");
  }
  function mrUnitView(u, staff) {
    var g = u.members.length > 1;
    return '<div class="mr-unit mr-view"><h3>' + (g ? "مجموعة: " : "") + esc(u.title) + "</h3>" +
      (staff && u.verses ? '<p class="note">الأبيات في الشهر: ' + esc(u.verses) + "</p>" : "") +
      "<h4>ما دُرس في الشهر</h4><ul>" + String(u.ses || "").split("\n").filter(function (x) { return x.trim(); }).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
      (g && u.gl ? "<p><b>مستوى المجموعة:</b> " + esc(u.gl) + "</p>" : "") +
      u.members.map(function (m) {
        var p = m.p || {};
        return "<section><b>" + pfStu(m.code, m.name) + '</b> <span class="note">' + esc(m.code || "") + " · حضر " + mrNum(m.att, "مجلسًا واحدًا", "مجلسين", "مجالس", "مجلسًا") + "</span>" +
          "<p><b>المستوى:</b> " + esc(p.lv || "—") + (p.li ? " · <b>التفاعل:</b> " + esc(p.li) : "") + "</p>" + mrSkillLine(p) +
          "<p><b>الحفظ:</b> " + esc(p.hf || "—") + " · <b>التكليفات:</b> " + esc(p.tk || "—") + " · <b>المواعيد:</b> " + esc(p.lz || "—") + "</p>" +
          mrPersonalTopics(p) + "<p><b>خلاصة التقييم:</b> " + esc(p.sum || "—").replace(/\n/g, "<br>") + "</p>" + (p.nx ? "<p><b>للشهر القادم:</b> " + esc(p.nx).replace(/\n/g, "<br>") + "</p>" : "") + "</section>";
      }).join("") + "</div>";
  }

  // ---------- صفحة المعلم ----------
  var TMR = null, TMR_ED = null;
  // المحرر نفسه يعمل في صفحة المعلم، وفي صفحة الإدارة حين تكتب تقرير معلم سلّمه خارج البورتال
  var MR_BOX = "tMr", MR_AS = "";
  (function buildTeacherMr() {
    if (!NX || !$("tNav")) return;
    $("tNav").querySelector('[data-tv="tStu"]').insertAdjacentHTML("afterend", '<button type="button" data-tv="tMr">التقارير الشهرية</button>');
    $("tStu").insertAdjacentHTML("afterend", '<section id="tMr" hidden></section>');
    $("tMr").addEventListener("click", mrTeacherClick);
    $("tMr").addEventListener("input", mrLocalSave);
    $("tMr").addEventListener("change", mrLocalSave);
  })();
  function loadTMr(fresh) {
    var box = $("tMr"); TMR_ED = null;
    var head = '<section class="card"><h2>التقارير الشهرية</h2>';
    if (!viewCacheGet("mrt|list")) box.innerHTML = head + '<div class="loading">جارٍ التحميل…</div></section>';
    secLoad("mrt|list", function () { return api("mrMine", {}); }, function (r) {
      TMR = r;
      if (!r.months.length) { box.innerHTML = head + '<div class="note">تُفتح كتابة تقارير الشهر يوم 22 من كل شهر، وآخر موعد للإرسال يوم 28.</div></section>'; return; }
      box.innerHTML = head + '<p class="note">يجمع البورتال ما دُرس في كل مجلس من تقاريرك، فتكتب أنت المستوى والنسب وخلاصة التقييم لكل طالب، ثم ترسله إلى الإدارة للمراجعة. تقرير كل شهر يشمل المجالس من يوم 29 في الشهر السابق إلى يوم 28 منه، وآخر موعد للإرسال يوم 28.</p>' +
        r.months.map(function (m) {
          var canEdit = m.status !== "بانتظار المراجعة" && m.status !== "معتمد";
          return '<div class="mr-row"><div><b>تقرير ' + esc(m.month) + "</b> " + mrPill(m.status) +
            '<div class="note">المجالس من ' + mrDay(m.from) + " إلى " + mrDay(m.to) + " · آخر موعد " + mrDay(m.deadline) + (m.late && canEdit ? ' · <b style="color:#a1261b">تأخر الإرسال</b>' : "") + "</div></div>" +
            '<button type="button" class="' + (canEdit ? "primary" : "ghost") + '" data-mr-open="' + esc(m.month) + '">' + (m.status === "لم يبدأ" ? "كتابة التقرير" : canEdit ? "متابعة الكتابة" : "عرض") + "</button></div>";
        }).join("") + "</section>";
    }, function (e) { box.innerHTML = '<section class="card"><div class="note">⚠ ' + esc(e.message) + "</div></section>"; }, fresh);
  }
  function mrTeacherClick(e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-mr-open")) return mrOpenMonth(b.getAttribute("data-mr-open"));
    if (b.id === "mrBack") return loadTMr(true);
    if (b.id === "mrTPdf") return mrTeacherPdf(TMR_ED, b);
    if (b.id === "mrDraft" || b.id === "mrSend") return mrSubmit(b.id === "mrDraft");
    if (b.hasAttribute("data-mr-auto")) { var ta = b.closest(".mr-unit").querySelector('[data-k="ses"]'); ta.value = TMR_ED.units[+b.getAttribute("data-mr-auto")].autoSes; mrLocalSave(); return; }
    if (b.hasAttribute("data-fam")) return mrOpenFamily(TMR_ED.month, b.getAttribute("data-fam"), false);
  }
  function mrOpenMonth(month) {
    MR_BOX = "tMr"; MR_AS = "";
    var box = $("tMr");
    box.innerHTML = '<section class="card"><h2>تقرير ' + esc(month) + '</h2><div class="loading">جارٍ جمع ما دُرس من تقارير المجالس…</div></section>';
    api("mrMine", { month: month }).then(function (r) {
      TMR_ED = r.report;
      var R = r.report, canEdit = R.status !== "بانتظار المراجعة" && R.status !== "معتمد";
      if (!canEdit) {
        box.innerHTML = '<section class="card"><h2>تقرير ' + esc(R.month) + " " + mrPill(R.status) + "</h2>" +
          (R.status === "بانتظار المراجعة" ? '<p class="note">أُرسل إلى الإدارة، ويصلك بريد إن احتاج تعديلًا.</p>' : "") +
          R.units.map(function (u) { return mrUnitView(u, true); }).join("") +
          (R.families && R.families.length ? '<h3>إرسال التقارير لأولياء الأمور</h3><p class="note">سمح المدير للمعلمين بإرسال تقارير طلابهم. الملف فيه طلابك فقط.</p>' + R.families.map(function (f) {
            return '<div class="mr-row"><div><b>' + esc(f.name) + '</b><div class="note">' + esc(f.kids.join("، ")) + (f.sentAt ? " · أُرسل " + esc(f.sentAt) : "") + '</div></div><button type="button" class="ghost" data-fam="' + esc(f.fid) + '">ملف الأسرة</button></div>';
          }).join("") : "") +
          '<div class="mr-acts">' + (R.status === "معتمد" ? '<button type="button" class="primary" id="mrTPdf" style="width:auto">تنزيل PDF لتقارير الشهر كله</button>' : "") +
          '<button type="button" class="ghost" id="mrBack">رجوع</button></div>' +
          (R.status === "معتمد" ? '<p class="note">ملف واحد فيه كل طلابك في ' + esc(R.month) + "، وكل طالب في صفحة.</p>" : '<p class="note">يمكنك تنزيل الـ PDF بعد أن تعتمد الإدارة التقرير.</p>') + "</section>";
        return;
      }
      box.innerHTML = mrEditor(R);
      var restored = mrLocalLoad(R.month);
      if (restored) { var n = $("mrRestored"); if (n) n.hidden = false; }
    }).catch(function (e) { box.innerHTML = '<section class="card"><div class="note">⚠ ' + esc(e.message) + '</div><div class="mr-acts"><button type="button" class="ghost" id="mrBack">رجوع</button></div></section>'; });
  }
  function mrSel(k, label, opts, val, req, extra) {
    return '<div class="mr-f"><label>' + label + (req ? " <i>*</i>" : "") + '</label><select data-k="' + k + '"' + (extra || "") + '><option value="">اختر</option>' +
      opts.map(function (o) { return "<option" + (o === val ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select></div>";
  }
  function mrTxt(k, label, val, req, ph) {
    return '<div class="mr-f"><label>' + label + (req ? " <i>*</i>" : "") + '</label><textarea data-k="' + k + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : "") + ">" + esc(val || "") + "</textarea></div>";
  }
  function mrEditor(R) {
    var ten = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"], adm = !!MR_AS;
    return '<section class="card"><h2>تقرير ' + (adm ? esc(MR_AS) + " · " : "") + esc(R.month) + " " + mrPill(R.status) + "</h2>" +
      (adm ? '<p class="note">تكتب الإدارة هذا التقرير لأن المعلم سلّمه خارج البورتال. المجالس من ' + mrDay(R.from) + " إلى " + mrDay(R.to) + ". الخانات المعلَّمة بـ<b style=\"color:#E65100\">*</b> مطلوبة عند الاعتماد، و«حفظ مسودة» يحفظ ما كتبته لتكمله لاحقًا. عند «حفظ واعتماد» يدخل التقرير في ملفات الأسر مباشرة.</p>" :
      '<p class="note">المجالس من ' + mrDay(R.from) + " إلى " + mrDay(R.to) + " · آخر موعد للإرسال " + mrDay(R.deadline) + ". الخانات المعلَّمة بـ<b style=\"color:#E65100\">*</b> مطلوبة عند الإرسال، و«حفظ مسودة» يبقى عندك حتى ترسله.</p>") +
      (R.note ? '<div class="mr-info" style="background:#fde8e6;color:#7a1a12"><b>ملاحظة الإدارة:</b> ' + esc(R.note).replace(/\n/g, "<br>") + "</div>" : "") +
      '<div class="mr-info" id="mrRestored" hidden>استرجعنا ما كتبته على هذا الجهاز ولم يُحفظ بعد.</div>' +
      (R.units.length ? "" : '<div class="note">لا يوجد مجالس ثابتة لك في هذه الفترة (الدورات الموقوتة لا تُكتب لها تقارير شهرية).</div>') +
      R.units.map(function (u, ui) {
        var g = u.members.length > 1, diff = Object.keys(u.diff || {}).map(function (k) { return k + " " + u.diff[k]; }).join("، ");
        var kind = councilReportKind(u.cat);
        return '<div class="mr-unit" data-u="' + ui + '"><h3>' + (g ? "مجموعة: " : "") + esc(u.title) + "</h3>" +
          '<p class="note">' + esc([u.cat, u.days].filter(String).join(" · ")) + "</p>" +
          (kind === "literature" ? '<div class="mr-info">الأبيات في الشهر: <b>' + (u.verses || 0) + "</b>" + (diff ? " (" + esc(diff) + ")" : "") + ' <span class="admin-tag">للإدارة فقط</span> <span class="note">من تقارير المجالس، وصعوبتها.</span></div>' : "") +
          mrTxt("ses", "ما دُرس في المجلس هذا الشهر", u.ses, true, "اذكر المادة المدروسة فقط. اكتب تقييم كل طالب في خانته أدناه.").replace("<textarea ", '<textarea style="min-height:150px" ') +
          '<p class="note">يظهر هذا الملخص في تقارير الأسر. اكتفِ بالمادة المدروسة وتجنّب ذكر أسماء الطلاب أو تقييماتهم هنا.</p>' +
          (u.autoSes && u.autoSes !== u.ses ? '<button type="button" class="link-btn" data-mr-auto="' + ui + '" style="margin:-6px 0 8px">استرجاع ما جُمع من المجالس</button>' : "") +
          (g ? mrTxt("gl", "مستوى المجموعة (للمراجعة الداخلية)", u.gl, false, "كيف تسير المجموعة معًا هذا الشهر") : "") +
          u.members.map(function (m, mi) {
            var p = m.p || {};
            return '<div class="mr-mem" data-m="' + mi + '"><b>' + esc(m.name) + '</b> <span class="note">' + esc(m.code || "") + " · حضر " + mrNum(m.att, "مجلسًا واحدًا", "مجلسين", "مجالس", "مجلسًا") + " في الفترة</span>" +
              '<div class="mr-g" style="margin-top:8px">' + mrSel("lv", "مستوى الطالب", MR_OPT.levels, p.lv, true) + mrSel("li", "التفاعل", MR_OPT.inter, p.li, false) + "</div>" +
              (kind === "literature" ? '<p style="margin:2px 0 6px"><b>المهارات اللغوية (من 1 إلى 10)</b></p>' +
              MR_SK.map(function (k) { return mrSel(k[0], k[1], ten, p[k[0]], false) + '<div class="mr-guide">' + k[2] + "</div>"; }).join("") : "") +
              '<div class="mr-g">' + (kind === "literature" ? mrSel("hf", "نسبة الحفظ", MR_OPT.pct, p.hf, true) : "") + mrSel("tk", "نسبة أداء التكليفات", MR_OPT.pct, p.tk, true) + mrSel("lz", "الالتزام بالمواعيد", MR_OPT.lz, p.lz, true) + "</div>" +
              '<p class="note">تظهر الخانات التالية في تقرير الأسرة. اكتب عن هذا الطالب فقط.</p>' +
              (kind === "quran" ? quranFields.map(function (f, i) {
                return i ? mrTxt(f[0], f[1], p[f[0]], false) :
                  '<div class="mr-f"><label>عدد الآيات</label><input data-k="' + f[0] + '" inputmode="numeric" maxlength="6" value="' + esc(p[f[0]] || "") + '"></div>';
              }).join("") : mrTxt("topics", "ما درسه الطالب هذا الشهر (اختياري)", p.topics, false)) +
              mrTxt("sum", "خلاصة التقييم", p.sum, true, "ما تقدّم فيه الطالب هذا الشهر، وما يحتاج إليه") +
              mrTxt("nx", "للشهر القادم (اختياري)", p.nx, false) + "</div>";
          }).join("") + "</div>";
      }).join("") +
      '<div class="mr-unit">' + mrTxt("gen", "ملاحظات عامة على الشهر", R.gen, false) + '<p class="note" style="margin:-4px 0 0">تصل إلى الإدارة فقط، ولا تظهر في ملفات الأسر. الكلام عن طالب بعينه يُكتب في خانته.</p></div>' +
      '<div class="msg" id="mrMsg" hidden></div>' +
      '<div class="mr-acts">' + (R.units.length ? '<button type="button" class="primary" id="mrSend">' + (adm ? "حفظ واعتماد" : "إرسال إلى الإدارة للمراجعة") + '</button><button type="button" class="ghost" id="mrDraft">حفظ مسودة</button>' : "") + '<button type="button" class="ghost" id="mrBack">' + (adm ? "إغلاق" : "رجوع") + "</button></div></section>";
  }
  function mrCollect() {
    var R = TMR_ED, box = $(MR_BOX);
    var units = R.units.map(function (u, ui) {
      var el = box.querySelector('.mr-unit[data-u="' + ui + '"]'), v = function (sc, k) { var x = sc.querySelector('[data-k="' + k + '"]'); return x ? x.value : ""; };
      return { key: u.key, title: u.title, cat: u.cat, verses: u.verses, diff: u.diff, ses: v(el, "ses"), gl: v(el, "gl"),
        members: u.members.map(function (m, mi) {
          var me = el.querySelector('.mr-mem[data-m="' + mi + '"]'), p = {};
          ["lv", "li", "rd", "wr", "sp", "un", "hf", "tk", "lz", "sum", "nx", "topics"].concat(quranFields.map(function (f) { return f[0]; })).forEach(function (k) {
            var input = me.querySelector('[data-k="' + k + '"]');
            p[k] = input ? input.value : (m.p || {})[k] || "";
          });
          return { code: m.code, name: m.name, att: m.att, p: p };
        }) };
    });
    var g = box.querySelector('.mr-unit:not([data-u]) [data-k="gen"]');
    return { units: units, gen: g ? g.value : "" };
  }
  function mrMarkMissing() {
    var box = $(MR_BOX), first = null;
    box.querySelectorAll(".mr-bad").forEach(function (x) { x.classList.remove("mr-bad"); });
    box.querySelectorAll('[data-k="ses"],.mr-mem [data-k="lv"],[data-k="hf"],[data-k="tk"],[data-k="lz"],.mr-mem [data-k="sum"]').forEach(function (x) {
      if (!x.value.trim()) { x.classList.add("mr-bad"); if (!first) first = x; }
    });
    return first;
  }
  function mrSubmit(draft) {
    var m = $("mrMsg"), btns = $(MR_BOX).querySelectorAll(".mr-acts button"), as = MR_AS;
    if (!draft) { var miss = mrMarkMissing(); if (miss) { m.hidden = false; m.className = "msg err"; m.textContent = "⚠ أكمل الخانات المعلَّمة بالأحمر قبل الإرسال، أو اضغط «حفظ مسودة»."; miss.focus(); return; } }
    var data = mrCollect();
    btns.forEach(function (b) { b.disabled = true; });
    m.hidden = false; m.className = "msg ok"; m.textContent = draft ? "جارٍ الحفظ…" : "جارٍ الإرسال…";
    api(as ? "mrAdminSave" : "mrSave", { month: TMR_ED.month, teacher: as || undefined, draft: draft, units: data.units, gen: data.gen }).then(function (r) {
      mrLocalClear(TMR_ED.month);
      if (draft) { m.textContent = as ? "✓ حُفظت المسودة، وتكملها لاحقًا من «إدخال التقرير»." : "✓ حُفظت المسودة. لا تراها الإدارة حتى ترسلها."; TMR_ED.status = r.status; btns.forEach(function (b) { b.disabled = false; }); return; }
      if (as) { $("mrRevBox").hidden = true; mrAMsg("✓ اعتُمد تقرير " + as + " (" + mrNum(r.n, "طالب واحد", "طالبان", "طلاب", "طالبًا") + ")، ودخل في ملفات الأسر.", true); loadMrAdmin(AMR.month, true); return; }
      $("tMr").innerHTML = '<section class="card"><h2>تقرير ' + esc(TMR_ED.month) + " " + mrPill(r.status) + '</h2><div class="msg ok">✓ أُرسل التقرير إلى الإدارة للمراجعة (' + mrNum(r.n, "طالب واحد", "طالبان", "طلاب", "طالبًا") + "). يصلك بريد إن احتاج تعديلًا.</div>" +
        '<div class="mr-acts"><button type="button" class="ghost" id="mrBack">رجوع</button></div></section>';
    }).catch(function (e) { m.className = "msg err"; m.textContent = "⚠ " + e.message; btns.forEach(function (b) { b.disabled = false; }); });
  }
  // نسخة على الجهاز لما يُكتب، حتى لا يضيع إن انقطع الاتصال أو أُغلقت الصفحة
  function mrLocalKey(month) { return "ga-mr|" + month + (MR_AS ? "|" + MR_AS : ""); }
  function mrLocalSave() {
    if (previewTeacher) return;
    if (!TMR_ED || !$("mrSend") || !$(MR_BOX).contains($("mrSend"))) return;
    try { localStorage.setItem(mrLocalKey(TMR_ED.month), JSON.stringify({ at: Date.now(), d: mrCollect() })); } catch (e) {}
  }
  function mrLocalClear(month) { if (previewTeacher) return; try { localStorage.removeItem(mrLocalKey(month)); } catch (e) {} }
  function mrLocalLoad(month) {
    if (previewTeacher) return false;
    var o; try { o = JSON.parse(localStorage.getItem(mrLocalKey(month)) || "null"); } catch (e) { o = null; }
    if (!o || !o.d || Date.now() - o.at > 30 * 864e5) return false;
    var box = $(MR_BOX), changed = false;
    o.d.units.forEach(function (u) {
      var ui = TMR_ED.units.findIndex(function (x) { return x.key === u.key; }); if (ui < 0) return;
      var el = box.querySelector('.mr-unit[data-u="' + ui + '"]');
      var set = function (sc, k, v) { var x = sc && sc.querySelector('[data-k="' + k + '"]'); if (x && v != null && x.value !== v) { x.value = v; changed = true; } };
      set(el, "ses", u.ses); set(el, "gl", u.gl);
      u.members.forEach(function (m) {
        var mi = TMR_ED.units[ui].members.findIndex(function (x) { return (x.code || x.name) === (m.code || m.name); }); if (mi < 0) return;
        var me = el.querySelector('.mr-mem[data-m="' + mi + '"]');
        Object.keys(m.p || {}).forEach(function (k) { set(me, k, m.p[k]); });
      });
    });
    var g = box.querySelector('.mr-unit:not([data-u]) [data-k="gen"]'); if (g && o.d.gen != null && g.value !== o.d.gen) { g.value = o.d.gen; changed = true; }
    return changed;
  }

  // ---------- صفحة الإدارة ----------
  var AMR = null, AMR_REV = null;
  (function buildMrTab() {
    var tabs = document.querySelector(".admin-tabs"), after = tabs && (tabs.querySelector('[data-atab="requests"]') || tabs.querySelector('[data-atab="evals"]'));
    if (!after || !NX) return;
    after.insertAdjacentHTML("afterend", '<button type="button" class="tab" data-atab="mreports">التقارير الشهرية <span class="badge warn" id="mrBadge" hidden></span></button>');
    $("adminView").insertAdjacentHTML("beforeend", '<div id="aMr" hidden><section class="card"><div class="min-row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">التقارير الشهرية</h2>' +
      '<select id="mrMonth" aria-label="الشهر"></select></div><p class="note" id="mrPeriod"></p><div class="msg" id="mrAMsg" hidden></div>' +
      '<div class="seg sm" id="mrSeg"><button type="button" class="on" data-mrsec="t">مراجعة تقارير المعلمين</button><button type="button" data-mrsec="f">ملفات الأسر</button></div>' +
      '<div id="mrTeachers"><div class="loading">جارٍ التحميل…</div></div></section>' +
      '<section class="card" id="mrRevBox" hidden></section>' +
      '<section class="card" id="mrSecF" hidden><h3 style="margin-top:0">ملفات الأسر</h3><p class="note">تُجمع تقارير أبناء كل أسرة المعتمدة في ملف واحد. أرسله لولي الأمر بعد اعتماد تقارير كل أبنائه.</p><div id="mrFams"></div>' +
      '<label id="mrSendOpt" class="note" style="display:flex;gap:6px;align-items:center;margin-top:12px" hidden><input type="checkbox" id="mrTeacherSend"> السماح للمعلمين بإرسال تقارير طلابهم المعتمدة لأولياء الأمور بأنفسهم</label></section></div>');
    $("mrMonth").addEventListener("change", function () { MR_M = this.value; loadMrAdmin(this.value); });
    $("mrSeg").addEventListener("click", function (e) { var b = e.target.closest("button[data-mrsec]"); if (b) mrSection(b.getAttribute("data-mrsec")); });
    $("aMr").addEventListener("click", mrAdminClick);
    $("mrRevBox").addEventListener("input", mrLocalSave);
    $("mrRevBox").addEventListener("change", mrLocalSave);
    $("mrTeacherSend").addEventListener("change", function () {
      var cb = this; cb.disabled = true;
      api("mrSetting", { teacherSend: cb.checked }).then(function (r) { cb.checked = r.teacherSend; mrAMsg("✓ " + (r.teacherSend ? "صار بإمكان المعلمين إرسال تقارير طلابهم المعتمدة." : "الإرسال لأولياء الأمور للإدارة وحدها الآن."), true); })
        .catch(function (e) { cb.checked = !cb.checked; mrAMsg("⚠ " + e.message, false); }).then(function () { cb.disabled = false; });
    });
  })();
  function mrAMsg(t, good) { var m = $("mrAMsg"); m.hidden = !t; m.className = "msg " + (good ? "ok" : "err"); m.textContent = t; }
  var MR_SEQ = 0, MR_SEC = "t", MR_M = "";
  // زرّان: كل قسم لا يُطلب من الخادم إلا إذا فُتح
  function mrSection(sec) {
    MR_SEC = sec;
    [].forEach.call($("mrSeg").querySelectorAll("button"), function (x) { x.classList.toggle("on", x.getAttribute("data-mrsec") === sec); });
    $("mrTeachers").hidden = sec !== "t"; $("mrSecF").hidden = sec !== "f";
    if (sec !== "t") $("mrRevBox").hidden = true;
    loadMrAdmin(MR_M);
  }
  function loadMrAdmin(month, fresh) {
    if (!$("aMr")) return;
    var m = month || "", seq = ++MR_SEQ, mine = function () { return seq === MR_SEQ; };
    if (MR_SEC === "f") {
      if (fresh || !viewCacheGet("mra|f|" + m)) $("mrFams").innerHTML = '<div class="loading">جارٍ تحميل ملفات الأسر…</div>';
      secLoad("mra|f|" + m, function () { return api("mrAdmin", { month: m || undefined, part: "fams" }); },
        function (r) { if (mine()) renderMrFams(r); },
        function (e) { if (mine()) $("mrFams").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; }, fresh);
      return;
    }
    secLoad("mra|t|" + m, function () { return api("mrAdmin", { month: m || undefined, part: "teachers" }); },
      function (r) { if (mine()) { AMR = r; renderMrTeachers(r); } },
      function (e) { if (mine()) $("mrTeachers").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; }, fresh);
  }
  function mrHead(r) {
    MR_M = r.month || MR_M;
    $("mrMonth").innerHTML = r.months.map(function (m) { return "<option" + (m === r.month ? " selected" : "") + ">" + esc(m) + "</option>"; }).join("");
    $("mrPeriod").textContent = "المجالس من " + mrDay(r.from) + " إلى " + mrDay(r.to) + " · آخر موعد للمعلمين " + mrDay(r.deadline) + ".";
  }
  function renderMrTeachers(r) {
    if (!r.months.length) { $("mrTeachers").innerHTML = '<div class="note">تُفتح كتابة التقارير الشهرية يوم 22.</div>'; return; }
    mrHead(r);
    var pend = r.teachers.filter(function (t) { return t.status === "بانتظار المراجعة"; }).length;
    $("mrBadge").hidden = !pend; $("mrBadge").textContent = pend;
    var order = { "بانتظار المراجعة": 0, "أُعيد للمعلم": 1, "مسودة": 2, "لم يبدأ": 3, "معتمد": 4 };
    $("mrTeachers").innerHTML = r.teachers.slice().sort(function (a, b) { return (order[a.status] - order[b.status]) || (a.teacher < b.teacher ? -1 : 1); }).map(function (t) {
      var open = t.status !== "بانتظار المراجعة" && t.status !== "معتمد", off = t.offline && open, T = esc(t.teacher);
      var acts = (t.n && t.status !== "مسودة" && !off ? '<button type="button" class="' + (t.status === "بانتظار المراجعة" ? "primary" : "ghost") + '" data-mr-rev="' + T + '">' + (t.status === "بانتظار المراجعة" ? "مراجعة" : "عرض") + "</button>" : "") +
        (off ? '<button type="button" class="primary" data-mr-write="' + T + '">إدخال التقرير</button><button type="button" class="link-btn" data-mr-off="' + T + '" data-on="0">تراجع</button>' :
          open ? '<button type="button" class="link-btn" data-mr-off="' + T + '" data-on="1">سلّم خارج البورتال</button>' : "");
      return '<div class="mr-row"><div><b>' + pfTeacherLink(t.teacher) + "</b> " + mrPill(off ? "سُلّم خارج البورتال" : t.status) + (off && t.status !== "لم يبدأ" ? " " + mrPill(t.status) : "") + '<div class="note">' +
        (t.n ? mrNum(t.n, "طالب واحد", "طالبان", "طلاب", "طالبًا") : off ? "لم يُدخل تقريره في البورتال بعد" : "لم يكتب شيئًا بعد") + (t.byAdmin ? " · كتبته الإدارة" : t.sent ? " · أُرسل " + esc(t.sent) : "") + (t.late && !t.byAdmin ? ' · <b style="color:#a1261b">متأخر</b>' : "") + "</div></div>" +
        (acts ? '<div class="mr-acts" style="margin:0;flex-direction:column;align-items:flex-end;gap:4px">' + acts + "</div>" : "") + "</div>";
    }).join("") || '<div class="note">لا معلمين.</div>';
  }
  function renderMrFams(r) {
    if (!r.months || !r.months.length) { $("mrFams").innerHTML = '<div class="note">تُفتح كتابة التقارير الشهرية يوم 22.</div>'; return; }
    mrHead(r); if (!AMR || AMR.month !== r.month) AMR = r;
    $("mrFams").innerHTML = (r.families || []).length ? r.families.map(function (f) {
      return '<div class="mr-row"><div><b>' + pfFam(f.fid, f.name) + '</b> <span class="note">' + esc(f.fid) + "</span>" +
        (f.ready ? ' <span class="mr-pill ok">مكتمل</span>' : ' <span class="mr-pill">' + f.ok + " من " + f.any + "</span>") + (f.sentAt ? ' <span class="mr-pill pend">أُرسل</span>' : "") + "<div>" +
        f.kids.map(function (k) { return '<span class="mr-kid' + (k.state === "معتمد" ? " ok" : "") + '" title="' + esc(k.state) + '">' + esc(k.name) + (k.state === "معتمد" ? " ✓" : k.state === "لا تقرير" ? " (لا تقرير)" : "") + "</span>"; }).join("") +
        (f.sentAt ? '<div class="note">أُرسل ' + esc(f.sentAt) + "</div>" : "") + "</div></div>" +
        (f.ok ? '<button type="button" class="' + (f.ready && !f.sentAt ? "primary" : "ghost") + '" data-mr-fam="' + esc(f.fid) + '">ملف الأسرة</button>' : "") + "</div>";
    }).join("") : '<div class="note">لا تقارير بعد لهذا الشهر.</div>';
    $("mrSendOpt").hidden = ROLE !== "admin"; $("mrTeacherSend").checked = !!r.teacherSend;
  }
  function mrAdminClick(e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-mr-rev")) return mrReview(b.getAttribute("data-mr-rev"));
    if (b.hasAttribute("data-mr-fam")) return mrOpenFamily(AMR.month, b.getAttribute("data-mr-fam"), true);
    if (b.id === "mrRevClose" || (b.id === "mrBack" && $("mrRevBox").contains(b))) { $("mrRevBox").hidden = true; return; }
    if (b.hasAttribute("data-mr-off")) {
      var on = b.getAttribute("data-on") === "1", tn = b.getAttribute("data-mr-off"); b.disabled = true;
      api("mrOffline", { month: AMR.month, teacher: tn, on: on }).then(function () {
        mrAMsg(on ? "✓ عُلّم " + tn + " أنه سلّم تقرير " + AMR.month + " خارج البورتال، ولن يصله تذكير. أدخل تقريره من «إدخال التقرير» ليظهر في ملفات الأسر." : "✓ أُلغيت علامة التسليم خارج البورتال عن " + tn + ".", true);
        loadMrAdmin(AMR.month, true);
      }).catch(function (x) { b.disabled = false; mrAMsg("⚠ " + x.message, false); });
      return;
    }
    if (b.hasAttribute("data-mr-write")) return mrAdminWrite(b.getAttribute("data-mr-write"));
    if ($("mrRevBox").contains(b) && MR_BOX === "mrRevBox") {
      if (b.id === "mrDraft" || b.id === "mrSend") return mrSubmit(b.id === "mrDraft");
      if (b.hasAttribute("data-mr-auto")) { var ta = b.closest(".mr-unit").querySelector('[data-k="ses"]'); ta.value = TMR_ED.units[+b.getAttribute("data-mr-auto")].autoSes; mrLocalSave(); return; }
    }
    if (b.id === "mrOk" || b.id === "mrRet") {
      var ok = b.id === "mrOk", note = $("mrRevNote").value.trim();
      if (!ok && !note) { $("mrRevNote").classList.add("mr-bad"); $("mrRevNote").focus(); return; }
      $("mrRevBox").querySelectorAll("button").forEach(function (x) { x.disabled = true; });
      api("mrDecide", { month: AMR.month, teacher: AMR_REV, ok: ok, note: note }).then(function () {
        $("mrRevBox").hidden = true; mrAMsg("✓ " + (ok ? "اعتُمد تقرير " + AMR_REV + "، ودخل في ملفات الأسر." : "أُعيد التقرير إلى " + AMR_REV + " مع ملاحظتك، ووصله بريد."), true);
        loadMrAdmin(AMR.month, true);
      }).catch(function (x) { mrAMsg("⚠ " + x.message, false); $("mrRevBox").querySelectorAll("button").forEach(function (y) { y.disabled = false; }); });
    }
  }
  function mrAdminWrite(teacher) {
    var box = $("mrRevBox"); box.hidden = false; box.innerHTML = '<div class="loading">جارٍ جمع ما دُرس من تقارير مجالس ' + esc(teacher) + "…</div>";
    box.scrollIntoView({ behavior: "smooth", block: "start" });
    api("mrAdminLoad", { month: AMR.month, teacher: teacher }).then(function (r) {
      TMR_ED = r.report; MR_BOX = "mrRevBox"; MR_AS = teacher;
      box.innerHTML = mrEditor(r.report).replace(/^<section class="card">/, "<div>").replace(/<\/section>$/, "</div>");
      var restored = mrLocalLoad(r.report.month);
      if (restored) { var n = $("mrRestored"); if (n) n.hidden = false; }
    }).catch(function (e) { box.innerHTML = '<div class="note">⚠ ' + esc(e.message) + '</div><div class="mr-acts"><button type="button" class="ghost" id="mrRevClose">إغلاق</button></div>'; });
  }
  function mrReview(teacher) {
    MR_BOX = "tMr"; MR_AS = "";
    AMR_REV = teacher;
    var box = $("mrRevBox"); box.hidden = false; box.innerHTML = '<div class="loading">جارٍ التحميل…</div>';
    box.scrollIntoView({ behavior: "smooth", block: "start" });
    api("mrGet", { month: AMR.month, teacher: teacher }).then(function (r) {
      var pend = r.status === "بانتظار المراجعة";
      box.innerHTML = "<h2>تقرير " + pfTeacherLink(teacher) + " · " + esc(r.month) + " " + mrPill(r.status) + "</h2>" +
        (r.gen ? '<div class="mr-info admin-note"><span class="admin-tag">للإدارة فقط</span> <b>ملاحظات عامة من المعلم:</b><br>' + esc(r.gen).replace(/\n/g, "<br>") + "</div>" : "") +
        (r.note && !pend ? '<div class="mr-info" style="background:#fde8e6;color:#7a1a12"><b>ملاحظة الإعادة:</b> ' + esc(r.note) + "</div>" : "") +
        r.units.map(function (u) { return mrUnitView(u, true); }).join("") +
        (pend ? '<div class="mr-f"><label>ملاحظة للمعلم عند الإعادة</label><textarea id="mrRevNote" placeholder="ما يحتاج تعديله"></textarea></div>' +
          '<div class="mr-acts"><button type="button" class="primary" id="mrOk">اعتماد</button><button type="button" class="ghost" id="mrRet">إعادة للمعلم</button><button type="button" class="ghost" id="mrRevClose">إغلاق</button></div>' :
          '<div class="mr-acts"><button type="button" class="ghost" id="mrRevClose">إغلاق</button></div>');
    }).catch(function (e) { box.innerHTML = '<div class="note">⚠ ' + esc(e.message) + '</div><div class="mr-acts"><button type="button" class="ghost" id="mrRevClose">إغلاق</button></div>'; });
  }

  // ---------- ملف الأسرة: عرض، وPDF، ومشاركة على واتساب ----------
  var MR_FAM = null;
  function mrFamDoc(f) {
    var children = new Map();
    f.units.forEach(function (u, ui) {
      u.members.forEach(function (m, mi) {
        var key = m.code || ui + ":" + mi;
        if (!children.has(key)) children.set(key, { name: m.name, councils: [] });
        children.get(key).councils.push({ unit: u, member: m });
      });
    });
    var period = f.from && f.to ? '<div>الفترة من ' + mrDay(f.from) + ' إلى ' + mrDay(f.to) + '</div>' : "";
    return '<div id="mrDoc" class="mr-doc" dir="rtl"><div class="hd"><div><h2>تقرير شهر ' + esc(f.month) + "</h2><div>" + esc(f.name) + "</div>" + period + "</div>" +
      '<img src="' + (location.pathname.indexOf("/next/") === 0 ? "/" : "") + 'logo-white.png" alt="غراس الأدب" crossorigin="anonymous"></div><div class="bd">' +
      Array.from(children.values()).map(function (child) {
        return '<section data-mr-child><header class="student-head"><h3>' + esc(child.name) + '</h3></header>' +
        child.councils.map(function (council) {
          var u = council.unit, m = council.member;
          var p = m.p || {};
          var literature = !u.kind || u.kind === "literature";
          var cells = [["المجالس المحضورة", String(m.att || 0)], ["المستوى", p.lv], ["التفاعل", p.li],
            ["نسبة الحفظ", literature && p.hf], ["نسبة التكليفات", p.tk], ["الالتزام بالمواعيد", p.lz]];
          if (literature) MR_SK.forEach(function (k) { if (p[k[0]]) cells.push([k[1], p[k[0]] + " من 10"]); });
          var lessons = String(u.ses || "").split("\n").map(function (line) { return line.trim(); }).filter(Boolean);
          var track = u.kind === "quran" ? "القرآن" : u.kind === "literature" ? "الأدب والتأسيس" : "";
          return '<article class="council"><p class="sub">' + esc([u.teacher, track, u.group ? "مجلس جماعي" : "مجلس فردي"].filter(Boolean).join(" · ")) + '</p>' +
            (lessons.length ? '<div class="study"><h4>' + (u.group ? "ما درسته المجموعة" : "ما دُرس في المجلس") + "</h4>" +
              lessons.map(function (line) { return "<p>" + esc(line) + "</p>"; }).join("") + "</div>" : "") +
            '<h4>تقييم الطالب</h4>' +
            '<div class="grid">' + cells.filter(function (c) { return c[1]; }).map(function (c) { return '<div class="cell"><b>' + esc(c[1]) + "</b><span>" + c[0] + "</span></div>"; }).join("") + "</div>" +
            mrPersonalTopics(p) +
            (p.sum ? '<div class="sum"><h4>خلاصة التقييم</h4><p>' + esc(p.sum).replace(/\n/g, "<br>") + "</p></div>" : "") +
            (p.nx ? "<h4>للشهر القادم</h4><p>" + esc(p.nx).replace(/\n/g, "<br>") + "</p>" : "") + "</article>";
        }).join("") + "</section>";
      }).join("") + '</div><div class="ft">غراس الأدب · ghiras-adab.com</div></div>';
  }
  function mrWaText(f) { return "السلام عليكم ورحمة الله وبركاته،\nنرسل إليكم تقرير شهر " + f.month + " لأبنائكم في غراس الأدب، نسأل الله لهم التوفيق والسداد."; }
  function mrOpenFamily(month, fid, staff) {
    var w = $("mrDocWrap"); if (w) w.remove();
    document.body.insertAdjacentHTML("beforeend", '<div id="mrDocWrap"><div class="mr-sheet"><div class="loading">جارٍ تجهيز الملف…</div></div></div>');
    w = $("mrDocWrap");
    w.addEventListener("click", function (e) { if (e.target === w) w.remove(); });
    api("mrFamily", { month: month, fid: fid }).then(function (f) {
      if (!w.isConnected) return;
      MR_FAM = f; f.staff = staff;
      var canShare = !!(navigator.canShare && window.File && navigator.canShare({ files: [new File(["x"], "a.pdf", { type: "application/pdf" })] }));
      w.querySelector(".mr-sheet").innerHTML = mrFamDoc(f) +
        '<div class="msg" id="mrFMsg" hidden></div><div class="mr-acts">' +
        (canShare ? '<button type="button" class="primary" id="mrShare">مشاركة الملف على واتساب</button>' : "") +
        '<button type="button" class="' + (canShare ? "ghost" : "primary") + '" id="mrPdf">تنزيل PDF</button>' +
        (f.phone ? '<button type="button" class="ghost" id="mrWa">فتح محادثة ولي الأمر</button>' : '<span class="note">لا رقم واتساب مسجّل لهذه الأسرة.</span>') +
        '<button type="button" class="ghost" id="mrMark">علّمه مُرسلًا</button><button type="button" class="ghost" id="mrClose">إغلاق</button></div>' +
        '<p class="note">' + (canShare ? "«مشاركة» يفتح قائمة الهاتف، فاختر واتساب ثم ولي الأمر." : "نزّل الـ PDF، ثم افتح محادثة ولي الأمر واسحب الملف إليها.") + "</p>";
      w.querySelector(".mr-acts").addEventListener("click", mrFamAct);
    }).catch(function (e) { w.querySelector(".mr-sheet").innerHTML = '<div class="msg err">⚠ ' + esc(e.message) + '</div><div class="mr-acts"><button type="button" class="ghost" onclick="this.closest(\'#mrDocWrap\').remove()">إغلاق</button></div>'; });
  }
  function mrFMsg(t, good) { var m = $("mrFMsg"); if (!m) return; m.hidden = !t; m.className = "msg " + (good ? "ok" : "err"); m.textContent = t; }
  function mrFileName(f) { return ("تقرير " + f.month + " - " + f.name).replace(/[\\/:*?"<>|]/g, "") + ".pdf"; }
  function mrMarkSent(silent) {
    return api("mrFamSent", { month: MR_FAM.month, fid: MR_FAM.fid }).then(function (r) {
      if (!silent) mrFMsg("✓ عُلّم مُرسلًا (" + r.at + ").", true);
      if (MR_FAM.staff && AMR) loadMrAdmin(AMR.month, true);
    }).catch(function (e) { mrFMsg("⚠ " + e.message, false); });
  }
  function mrFamAct(e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.id === "mrClose") { $("mrDocWrap").remove(); return; }
    if (b.id === "mrMark") return mrMarkSent(false);
    if (b.id === "mrWa") { window.open("https://wa.me/" + MR_FAM.phone + "?text=" + encodeURIComponent(mrWaText(MR_FAM)), "_blank", "noopener"); mrMarkSent(true); mrFMsg("✓ فُتحت المحادثة وعُلّم الملف مُرسلًا.", true); return; }
    if (b.id === "mrPdf" || b.id === "mrShare") {
      b.disabled = true; var old = b.textContent; b.textContent = "جارٍ إنشاء الملف…";
      mrPdfBlob($("mrDoc")).then(function (blob) {
        var name = mrFileName(MR_FAM);
        if (b.id === "mrShare") {
          var file = new File([blob], name, { type: "application/pdf" });
          return navigator.share({ files: [file], title: name, text: mrWaText(MR_FAM) }).then(function () { mrMarkSent(true); mrFMsg("✓ شُورك الملف وعُلّم مُرسلًا.", true); }, function (x) { if (x && x.name !== "AbortError") throw x; });
        }
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
        mrFMsg("✓ نزل الملف. افتح محادثة ولي الأمر واسحبه إليها، ثم اضغط «علّمه مُرسلًا».", true);
      }).catch(function (x) { mrFMsg("⚠ تعذّر إنشاء الملف: " + (x && x.message || x), false); }).then(function () { b.disabled = false; b.textContent = old; });
    }
  }
  // PDF بصفحات A4: صورة للملف كما يظهر، مقسّمة على الصفحات
  function mrPdfBlob(el) {
    var holder = document.createElement("div");
    holder.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;background:#fff;direction:rtl";
    var docs = Array.from(el.querySelectorAll("[data-mr-child]"), function (child) {
      var clone = el.cloneNode(true);
      clone.removeAttribute("id");
      clone.querySelector(".bd").replaceChildren(child.cloneNode(true));
      holder.appendChild(clone);
      return clone;
    });
    if (!docs.length) return Promise.reject(new Error("لا توجد تقارير طلاب في الملف."));
    document.body.appendChild(holder);
    return mrPdfMulti(docs).finally(function () { holder.remove(); });
  }
  // عدة أجزاء في ملف واحد، وكل جزء يبدأ في صفحة جديدة (تقرير الشهر عند المعلم: طالب في كل صفحة)
  function mrPdfMulti(els) {
    var pages = [], p = gaLib("html2canvas").then(function () { return document.fonts && document.fonts.ready; });
    els.forEach(function (el) {
      p = p.then(function () {
        var rect = el.getBoundingClientRect();
        var breaks = Array.from(el.querySelectorAll(".council, .study, .grid, .mr-personal, .sum, .ft"), function (node) {
          return node.getBoundingClientRect().top - rect.top - 2;
        });
        return html2canvas(el, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false }).then(function (cv) {
          pages = pages.concat(mrCanvasPages(cv, breaks.map(function (y) { return Math.floor(y * cv.width / rect.width); })));
        });
      });
    });
    return p.then(function () { return mrPagesPdf(pages); });
  }
  var MR_PG = { W: 595.28, H: 841.89, M: 18 };
  function mrCanvasPages(cv, breaks) {
    var W = MR_PG.W, H = MR_PG.H, M = MR_PG.M, cw = W - 2 * M, pagePx = Math.floor(cv.width * (H - 2 * M) / cw);
    var pages = [], y = 0;
    while (y < cv.height) {
      var h = Math.min(pagePx, cv.height - y);
      if (y + h < cv.height) {   // نقطع عند سطر أبيض قريب حتى لا ينقسم سطر بين صفحتين
        var limit = y + h, floor = y + h * 0.72;
        var best = breaks.reduce(function (prev, point) {
          return point >= floor && point <= limit ? Math.max(prev, point) : prev;
        }, 0);
        if (!best) {
          var ctx = cv.getContext("2d"), inset = Math.floor(cv.width * 0.12);
          for (var t = limit; t >= floor; t -= 2) {
            var row = ctx.getImageData(inset, t, cv.width - 2 * inset, 1).data, white = true;
            for (var i = 0; i < row.length; i += 16) if (row[i] < 245 || row[i + 1] < 245 || row[i + 2] < 245) { white = false; break; }
            if (white) { best = t; break; }
          }
        }
        if (best) h = best - y;
      }
      var pc = document.createElement("canvas"); pc.width = cv.width; pc.height = h;
      var px = pc.getContext("2d"); px.fillStyle = "#fff"; px.fillRect(0, 0, pc.width, h); px.drawImage(cv, 0, y, cv.width, h, 0, 0, cv.width, h);
      var b64 = pc.toDataURL("image/jpeg", 0.88).split(",")[1], bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (var k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
      pages.push({ w: pc.width, h: h, jpg: bytes, ptH: h * cw / cv.width });
      y += h;
    }
    return pages;
  }
  function mrPagesPdf(pages) {
    var W = MR_PG.W, H = MR_PG.H, M = MR_PG.M, cw = W - 2 * M;
    var parts = [], off = 0, xref = [];
    var add = function (x) { var b = typeof x === "string" ? new TextEncoder().encode(x) : x; parts.push(b); off += b.length; };
    var obj = function (n, body) { xref[n] = off; add(n + " 0 obj\n"); body.forEach(add); add("\nendobj\n"); };
    add("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    var n = pages.length, kids = [];
    for (var p = 0; p < n; p++) kids.push((3 + p * 3) + " 0 R");
    obj(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
    obj(2, ["<< /Type /Pages /Count " + n + " /Kids [" + kids.join(" ") + "] >>"]);
    pages.forEach(function (pg, i) {
      var po = 3 + i * 3, co = po + 1, io = po + 2;
      var cmd = "q " + cw.toFixed(2) + " 0 0 " + pg.ptH.toFixed(2) + " " + M + " " + (H - M - pg.ptH).toFixed(2) + " cm /Im0 Do Q";
      obj(po, ["<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources << /XObject << /Im0 " + io + " 0 R >> >> /Contents " + co + " 0 R >>"]);
      obj(co, ["<< /Length " + cmd.length + " >>\nstream\n" + cmd + "\nendstream"]);
      obj(io, ["<< /Type /XObject /Subtype /Image /Width " + pg.w + " /Height " + pg.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + pg.jpg.length + " >>\nstream\n", pg.jpg, "\nendstream"]);
    });
    var total = 3 + n * 3, xo = off, s = "xref\n0 " + total + "\n0000000000 65535 f \n";
    for (var j = 1; j < total; j++) s += ("000000000" + xref[j]).slice(-10) + " 00000 n \n";
    add(s + "trailer\n<< /Size " + total + " /Root 1 0 R >>\nstartxref\n" + xo + "\n%%EOF");
    return new Blob(parts, { type: "application/pdf" });
  }

  /* ======================= صفحة الطالب وصفحة الأسرة =======================
   * اسم الطالب رابط يفتح صفحته، واسم ولي الأمر رابط يفتح صفحة أسرته (للإدارة فقط).
   * الصفحة تُفتح فوق التبويب الحالي وزر «رجوع» يعيد إليه، فلا تتغير التبويبات ولا أقسامها الفرعية.
   * البيانات تُجلب عند الضغط فقط (pfStudent / pfFamily)، فلا تؤثر في سرعة فتح البورتال. */
  var PF_STACK = [], PF_SEQ = 0, PF_STU_PANEL = null, PF_Z_PANEL = null;
  (function pfStyles() {
    document.head.insertAdjacentHTML("beforeend", "<style>" +
      "#pfWrap{position:fixed;inset:0;z-index:58;background:var(--bg);overflow:auto;padding:14px 12px 40px}#pfWrap .pf-in{max-width:760px;margin:0 auto}" +
      ".pf-back{background:none;border:0;color:var(--green);font:inherit;font-weight:700;font-size:14px;padding:4px 0;cursor:pointer;margin:0 0 6px}" +
      ".pf-h{font-family:Kufam,Cairo,sans-serif;color:var(--green);margin:0 0 2px;font-size:22px}.pf-sub{color:var(--muted);font-size:13.5px;margin:0 0 10px}" +
      ".pf-kv a{color:var(--green)}.pf-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:8px}.pf-kv div{background:var(--beige);border-radius:10px;padding:6px 10px}.pf-kv span{display:block;font-size:12px;color:var(--muted)}.pf-kv b{font-size:15px}" +
      ".pf-tag{font-size:11px;background:#fde8e6;color:#a1261b;border-radius:999px;padding:0 8px;margin-inline-start:6px;font-weight:700}" +
      ".pf-origin{background:var(--mint);border-inline-start:4px solid var(--orange,#E65100);border-radius:8px;padding:7px 10px;margin-top:10px;font-size:14px}" +
      ".pf-tl{border-inline-start:2px solid var(--line);margin:10px 4px 0;padding-inline-start:14px;font-size:13.5px}.pf-tl p{margin:0 0 8px;position:relative}.pf-tl p:before{content:'';position:absolute;inset-inline-start:-20px;top:8px;width:10px;height:10px;border-radius:50%;background:var(--orange,#E65100)}.pf-tl b{color:var(--green)}.pf-tl small{color:var(--muted)}" +
      ".pf-t{width:100%;border-collapse:collapse;font-size:13.5px}.pf-t th{background:var(--mint);color:var(--green);padding:5px 4px;font-weight:700}.pf-t td{padding:6px 4px;border-bottom:1px solid var(--line);text-align:center}.pf-t td:first-child{text-align:start;font-weight:700}" +
      ".pf-up{color:var(--ok,#1e7a34);font-weight:700}.pf-dn{color:var(--danger,#b3261e);font-weight:700}" +
      ".pf-note{background:var(--mint);border-inline-start:4px solid var(--orange,#E65100);border-radius:8px;padding:8px 10px;font-size:13.5px;margin-top:10px}" +
      ".pf-kid{border:1px solid var(--line);border-radius:12px;padding:10px;margin:0 0 8px}.pf-cr{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:13.5px;border-top:1px dashed var(--line);padding-top:4px;margin-top:4px}.pf-cr b{color:var(--green)}" +
      ".pf-rep{white-space:pre-wrap;font-size:13.5px;margin:6px 0 0}#pfHits{margin:0 0 10px}#pfHits .pf-hit{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:2px 10px;margin:3px 0 0 4px;font-size:13.5px;background:var(--card)}" +
      "</style>");
  })();
  function pfStu(code, name) { return code ? '<button type="button" class="link-btn pf-link" data-pst="' + esc(code) + '">' + esc(name) + "</button>" : esc(name); }
  function pfFam(fid, name) { return fid && ROLE !== "teacher" ? '<button type="button" class="link-btn pf-link" data-pfm="' + esc(fid) + '">' + esc(name) + "</button>" : esc(name); }
  function pfTeacherLink(name, full) {
    return ROLE !== "teacher" && name
      ? '<button type="button" class="link-btn pf-link" data-pft="' + esc(name) + '">' + esc(full || name) + "</button>"
      : esc(full || name);
  }
  function pfTeacherLinks(names) {
    return String(names || "").split(/[،,\n]+/).map(function (name) { return name.trim(); }).filter(Boolean)
      .map(function (name) { return pfTeacherLink(name); }).join("، ");
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-pst],[data-pfm],[data-pft]"); if (!a) return;
    e.preventDefault(); e.stopPropagation();
    if (a.hasAttribute("data-pst")) pfOpen("s", a.getAttribute("data-pst"));
    else if (a.hasAttribute("data-pfm")) pfOpen("f", a.getAttribute("data-pfm"));
    else pfOpen("t", a.getAttribute("data-pft"));
  }, true);
  // من صفحة المعلم (للمدير): يغلق الصفحة ويفتح جدول مجالسه، كما يفعل «فتح الجدول» في الرئيسية
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-pft-sched]"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var name = b.getAttribute("data-pft-sched");
    PF_STACK.length = 0;
    var w = $("pfWrap"); if (w) w.remove();
    document.body.style.overflow = "";
    navSave({ pf: null });
    openAs(name);
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && $("pfWrap")) pfBack(); });
  function pfOpen(kind, id, back, success) {
    if (PF_STU_PANEL) {
      if (stBusy) return;
      pfStuRestore();
    }
    if (PF_Z_PANEL) {
      if (zBusy) return;
      pfZRestore();
    }
    var seq = ++PF_SEQ;
    if (!back) PF_STACK.push([kind, id]);
    navSave({ pf: [kind, id] });
    navPush();
    var w = $("pfWrap");
    if (!w) {
      document.body.insertAdjacentHTML("beforeend", '<div id="pfWrap" role="dialog" aria-modal="true"><div class="pf-in"></div></div>');
      w = $("pfWrap");
      pfLayout();
      w.addEventListener("click", function (e) { if (e.target.closest(".pf-back")) pfBack(); });
      document.body.style.overflow = "hidden";
    }
    var inn = w.querySelector(".pf-in"), backTxt = PF_STACK.length > 1 ? "→ رجوع" : "→ رجوع إلى البورتال";
    var confirmation = success ? '<p class="op-success" role="status">✓ ' + esc(success) + '</p>' : "";
    inn.innerHTML = '<button type="button" class="pf-back">' + backTxt + '</button>' + confirmation + '<section class="card"><div class="loading">جارٍ التحميل…</div></section>';
    w.scrollTop = 0;
    var call = kind === "s" ? api("pfStudent", { code: id })
      : kind === "f" ? api("pfFamily", { fid: id }) : api("pfTeacher", { teacher: id });
    call.then(function (r) {
      if (seq !== PF_SEQ) return;
      if (kind === "s") PF_CUR = r;
      var html = kind === "s" ? pfStudentHtml(r) : kind === "f" ? pfFamilyHtml(r) : pfTeacherHtml(r);
      inn.innerHTML = '<button type="button" class="pf-back">' + backTxt + "</button>" + confirmation + html;
      if (kind === "t") pfBindTeacher(inn, r, seq);
      if (kind === "f") pfBindFamily(inn, r, seq);
      if (kind === "f" || kind === "s") pfBindEdits(inn, kind, r, seq);
      if (kind === "f" || kind === "s") pfBindReports(inn, r);
      pfBindStudentActions(inn, kind, id);
      inn.querySelector(".pf-back").focus();
    }).catch(function (x) {
      if (seq !== PF_SEQ) return;
      inn.innerHTML = '<button type="button" class="pf-back">' + backTxt + '</button><section class="card"><div class="note">⚠ ' + esc(x.message) + "</div></section>";
      inn.querySelector(".pf-back").focus();
    });
  }
  function pfBack() {
    if (PF_Z_PANEL) {
      if (zBusy) return;
      var cur = PF_STACK[PF_STACK.length - 1];
      return pfOpen(cur[0], cur[1], true);
    }
    if (PF_STU_PANEL) {
      if (stBusy) return;
      var current = PF_STACK[PF_STACK.length - 1];
      return pfOpen(current[0], current[1], true);
    }
    ++PF_SEQ;
    PF_STACK.pop();
    if (PF_STACK.length) { var p = PF_STACK[PF_STACK.length - 1]; return pfOpen(p[0], p[1], true); }
    var w = $("pfWrap"); if (w) w.remove();
    document.body.style.overflow = "";
    navSave({ pf: null });
    navPush();
  }
  function pfStuSelectFamily(family) {
    stFam = family;
    $("snFamPicked").textContent = family.name + " (" + family.id + ")";
    $("snFamPicked").hidden = false;
    if (family.price != null) $("snPrice").value = family.price;
    stPreview();
  }
  function pfBindStudentActions(inn, kind, id) {
    inn.querySelectorAll("[data-pf-z]").forEach(function (button) { button.onclick = function () { pfZOpen(inn, kind, id); }; });
    inn.querySelectorAll("[data-pf-stu-panel], [data-pf-stu-move]").forEach(function (button) {
      button.onclick = function () {
        pfStuOpen(inn, kind, id, "", null, button.hasAttribute("data-pf-stu-move") ? "move" : "add");
      };
    });
  }
  function pfStuOpen(inn, kind, id, splitTeacher, council, mode) {
    var root = $("aStu");
    if (!root || stBusy || PF_STU_PANEL) return;
    var marker = document.createComment("students");
    root.before(marker);
    var panel = { kind: kind, id: id, marker: marker, hidden: root.hidden, council: council };
    PF_STU_PANEL = panel;
    inn.querySelector(".pf-back").textContent = kind === "f" ? "→ رجوع إلى صفحة الأسرة" : "→ رجوع إلى صفحة الطالب";
    Array.from(inn.children).slice(1).forEach(function (el) { el.hidden = true; });
    inn.insertAdjacentHTML("beforeend", '<div id="pfStuMsg" role="status" hidden></div>');
    inn.appendChild(root);
    root.hidden = false;
    $("stNew").hidden = $("stUnit").hidden = $("stLeave").hidden = $("stDone").hidden = true;
    $("stSeg").parentElement.hidden = true;
    loadStu(true, function () {
      if (PF_STU_PANEL !== panel) return;
      if (kind === "f") {
        panel.family = STU.families.find(function (f) { return f.id === id; });
        if (!panel.family) return showMsg("تعذّر العثور على الأسرة.", false);
        $("snFamSeg").querySelector('[data-fk="old"]').click();
        $("snFamSeg").hidden = $("snFamQ").hidden = true;
        $("snFamRes").textContent = "";
        stMode("new");
        $("stDoneAgain").click();
      } else {
        var student = STU.students.find(function (s) { return s.code === id; });
        if (!student) return showMsg("تعذّر العثور على الطالب.", false);
        $("stSeg").querySelector('[data-stm="new"]').hidden = true;
        $("stSeg").parentElement.hidden = false;
        $("suQ").parentElement.hidden = $("lvQ").parentElement.hidden = true;
        ["suTeacher", "suFrom", "suCat", "suDays", "lvStart", "suCalTime"].forEach(function (key) { $(key).value = ""; });
        $("suCalDays").querySelectorAll("input").forEach(function (i) { i.checked = false; }); calPerReset($("suCalWrap"));
        $("suMode").value = "single"; $("suRate").value = $("lvRate").value = $("lvOther").value = 70;
        suPick(id);
        lvPick(id);
        stMode(splitTeacher ? "leave" : mode === "move" ? "move" : "add");
        if (splitTeacher) {
          $("stSeg").parentElement.hidden = true;
          $("lvTeacher").value = splitTeacher;
          $("lvTeacher").disabled = true;
          lvLoad();
        }
      }
      $("pfWrap").scrollTop = 0;
    });
  }
  // إعادة التفعيل وإلغاء الإيقاف من صفحة الطالب أو الأسرة: تُعرض بطاقة «الحالة والفحص» نفسها داخل الصفحة، مختارًا فيها الطالب أو الأسرة
  function pfZAllowed() { return !!$("aZ") && canTab("status"); }
  function pfZOpen(inn, kind, id) {
    var root = $("aZ");
    if (!root || zBusy || PF_Z_PANEL || PF_STU_PANEL) return;
    var marker = document.createComment("status");
    root.before(marker);
    var panel = { kind: kind, id: id, marker: marker, hidden: root.hidden, mode: zCur };
    PF_Z_PANEL = panel;
    inn.querySelector(".pf-back").textContent = kind === "f" ? "→ رجوع إلى صفحة الأسرة" : "→ رجوع إلى صفحة الطالب";
    Array.from(inn.children).slice(1).forEach(function (el) { el.hidden = true; });
    inn.insertAdjacentHTML("beforeend", '<div id="pfStuMsg" role="status" hidden></div>');
    inn.appendChild(root);
    root.hidden = false;
    root.classList.add("pf-z");
    $("zSeg").closest("section").hidden = true;
    $("zQ").parentElement.hidden = $("zfQ").parentElement.hidden = true;
    ["zStu", "zFamCard", "zTch", "zChk", "zFin", "zPkgCard", "zPkgFam"].forEach(function (k) { $(k).hidden = true; });
    zCur = kind === "f" ? "family" : "student"; clearMsg(); zDisarm();
    $("zLoading").hidden = false; $("zLoading").textContent = "جارٍ تحميل حالة الطلاب…";
    loadStu(true, function () {
      if (PF_Z_PANEL !== panel) return;
      $("zLoading").hidden = true;
      if (kind === "f") {
        zFSel = STU.families.filter(function (f) { return f.id === id; })[0];
        if (!zFSel) return showMsg("⚠ تعذّر العثور على الأسرة.", false);
        $("zFamCard").hidden = false; zFFam = null; zfRender(true); zfLoadMoney();
      } else {
        if (!STU.students.some(function (s) { return s.code === id; })) return showMsg("⚠ تعذّر العثور على الطالب.", false);
        $("zStu").hidden = false; zPick(id);
      }
      $("pfWrap").scrollTop = 0;
    }, function (m) { if (PF_Z_PANEL === panel) $("zLoading").textContent = "⚠ " + m; });
  }
  function pfZRestore() {
    var panel = PF_Z_PANEL, root = $("aZ");
    PF_Z_PANEL = null;
    panel.marker.replaceWith(root);
    root.hidden = panel.hidden;
    root.classList.remove("pf-z");
    $("zSeg").closest("section").hidden = false;
    $("zQ").parentElement.hidden = $("zfQ").parentElement.hidden = false;
    zSt = null; zFSel = null; zFam = null; zFFam = null;
    ["zPicked", "zMoney", "zStopBox", "zPendBox", "zResumeBox", "zfPicked", "zfMoney", "zfStopBox", "zfPendBox", "zfResumeBox"].forEach(function (k) { if ($(k)) $(k).hidden = true; });
    zMode(panel.mode);
  }
  function pfStuRestore() {
    var panel = PF_STU_PANEL, root = $("aStu");
    PF_STU_PANEL = null;
    panel.marker.replaceWith(root);
    root.hidden = panel.hidden;
    $("snFamSeg").hidden = $("snFamQ").hidden = false;
    $("suQ").parentElement.hidden = $("lvQ").parentElement.hidden = false;
    $("lvTeacher").disabled = false;
    $("stSeg").querySelector('[data-stm="new"]').hidden = $("stSeg").parentElement.hidden = false;
    $("stDone").hidden = true;
    stFam = stPick = lvPickSt = null;
    ["snFamPicked", "suPicked", "lvPicked", "lvInfo"].forEach(function (key) { $(key).hidden = true; });
    stMode("new");
  }
  function pfDate(k) { if (!k) return "—"; var p = String(k).split("-"); return p.length === 3 ? Number(p[2]) + " " + PF_MONTHS[Number(p[1]) - 1] + " " + p[0] : k; }
  var PF_MONTHS = MONTHS_AR;
  function pfAge(a) { a = String(a || "").trim(); if (!a) return "—"; var n = Number(a.replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; })); return isNaN(n) ? a : n === 1 ? "سنة واحدة" : n === 2 ? "سنتان" : n <= 10 ? n + " سنوات" : n + " سنة"; }
  function pfCourse(c) {
    var cat = c.cat || (c.missing ? "تعذّر فتح جدوله" : "—");
    return '<div class="pf-cr"><span>' + esc(cat) + (c.cat ? (c.group ? " (جماعي)" : " (فردي)") : "") + "</span><b>" + pfTeacherLink(c.teacher, c.full) + "</b>" + (c.days ? '<span class="note">' + esc(c.days) + "</span>" : "") + "</div>";
  }
  function pfLessonForm(c, code) {
    if (!c.column) return "";
    return '<details><summary>تعديل نوع المجلس وموعده' + (c.rate !== undefined ? ' وأجر المعلم' : '') + '</summary><form data-pf-lesson data-code="' + esc(code) +
      '" data-teacher="' + esc(c.teacher) + '" data-month="' + esc(c.month) + '" data-column="' + c.column + '" data-group="' + esc(c.groupKey || "") + '">' +
      '<label>نوع المجلس <input name="cat" value="' + esc(c.cat) + '" maxlength="80" required></label> ' +
      '<label>الموعد <input name="days" value="' + esc(c.days) + '" maxlength="200"></label>' +
      (c.rate !== undefined ? '<label>أجر المعلم للساعة <input name="rate" inputmode="decimal" maxlength="12" value="' + esc(c.rate) + '"></label><p class="note">يُطبّق الأجر على جدول هذا الشهر. في المجلس الجماعي يُحتسب للمجموعة كلها.</p>' : '') +
      (c.groupKey ? '<p><label><input name="confirmGroup" type="checkbox" required> تطبيق التعديل على جميع طلاب المجموعة</label></p>' : "") +
      '<div class="actions"><button class="primary">حفظ المجلس</button></div><p class="note" role="status"></p></form></details>';
  }
  function pfPackageForm(r, family, bare) {
    var info = r.packageInfo;
    return (bare ? "" : '<section class="card">') + '<details><summary>تعديل الباقة ورسوم المجلس' + (family ? " لأبناء الأسرة" : "") + '</summary>' +
      (family ? '<p class="note">يُطبّق التعديل على كل طالب نشط في الأسرة (' + r.kids.filter(function (k) { return k.active; }).length + ').</p>' :
        info ? '<p class="note">الباقة الحالية ' + esc(info.pkg) + '، ورسوم المجلس الحالية ' + esc(info.rate) + '.</p>' : "") +
      '<form data-pf-package><div class="row2"><label>عدد المجالس <input name="pkg" type="number" min="0" max="200" step="0.01"></label>' +
      '<label>رسوم المجلس <input name="price" type="number" min="0" max="10000" step="0.01"></label></div>' +
      '<p class="note">اترك الحقل فارغًا للإبقاء على قيمته الحالية.</p>' +
      '<label>نطاق التعديل <select name="scope"><option value="month">هذا الشهر فقط</option><option value="always">دائمًا</option></select></label>' +
      '<div class="actions"><button class="primary">حفظ التعديل</button></div><p class="note" role="status"></p></form></details>' + (bare ? "" : "</section>");
  }
  function pfBindEdits(inn, kind, r, seq) {
    var id = kind === "f" ? r.fid : kind === "t" ? r.teacher : r.code;
    inn.querySelectorAll("[data-pf-lesson], [data-pf-package]").forEach(function (form) {
      form.onsubmit = function (event) {
        event.preventDefault();
        var button = form.querySelector("button"), status = form.querySelector("[role=status]"), fields = form.elements;
        if (button.disabled) return;
        var lesson = form.hasAttribute("data-pf-lesson"), data;
        if (lesson) {
          data = { code: form.dataset.code, teacher: form.dataset.teacher, month: form.dataset.month, column: form.dataset.column,
            groupKey: form.dataset.group, cat: fields.cat.value, days: fields.days.value, confirmGroup: !!(fields.confirmGroup && fields.confirmGroup.checked) };
          if (fields.rate && fields.rate.value.trim() !== fields.rate.defaultValue.trim()) data.rate = fields.rate.value;
        } else {
          data = { pkg: fields.pkg.value, price: fields.price.value, scope: fields.scope.value };
          if (data.pkg === "" && data.price === "") { status.textContent = "أدخل الباقة الجديدة أو رسوم المجلس الجديدة."; return; }
          if (kind === "f") {
            if (!gaOk("هل تريد تطبيق القيم المدخلة على جميع الطلاب النشطين في هذه الأسرة؟")) return;
            data.fid = id;
          } else data.code = id;
        }
        button.disabled = true;
        status.textContent = "جارٍ الحفظ…";
        api(lesson ? "pfLessonSave" : "pfPackageSave", data).then(function (result) {
          if (seq !== PF_SEQ) return;
          if (lesson) { pfOpen(kind, id, true, "حُفظت بيانات المجلس."); return; }
          status.style.whiteSpace = "pre-line";
          status.textContent = result.results.map(function (item) { return (item.ok ? "✓ " : "⚠ ") + item.name + " — " + item.message; }).join("\n");
          status.classList.toggle("op-success", result.results.length > 0 && result.results.every(function (item) { return item.ok; }));
          if (result.results.some(function (item) { return item.ok; })) {
            STU = null;
            fields.pkg.value = fields.price.value = "";
          }
        }).catch(function (err) { status.textContent = "⚠ " + err.message; }).finally(function () { button.disabled = false; });
      };
    });
  }
  // المستوى والنسب: سهم صاعد أو نازل مقارنة بالشهر السابق
  var PF_LV = ["يحتاج متابعة", "جيد", "جيد جدًا", "ممتاز"], PF_LZ = ["يتأخر كثيرًا أو يغيب", "يتأخر أحيانًا", "ملتزم دائمًا"];
  function pfPct(v) { var n = parseFloat(String(v || "").replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; })); return isNaN(n) ? null : n; }
  function pfArrow(cur, prev, ord) {
    var a = ord ? ord.indexOf(cur) : pfPct(cur), b = ord ? ord.indexOf(prev) : pfPct(prev);
    if (a === null || b === null || a === -1 || b === -1 || a === b || prev === undefined) return { cls: "", ar: "" };
    return a > b ? { cls: "pf-up", ar: " ↑" } : { cls: "pf-dn", ar: " ↓" };
  }
  function pfProgressHtml(list, teacherView) {
    if (!list.length) return '<section class="card"><h3>ملخص التطور</h3><div class="note">لا تقارير شهرية معتمدة لهذا الطالب بعد' + (teacherView ? " عندك" : "") + ".</div></section>";
    var multiT = list.some(function (x) { return x.teacher !== list[0].teacher; });
    var cell = function (x, prev, k, ord) { var a = prev ? pfArrow(x[k], prev[k], ord) : { cls: "", ar: "" }; return '<td class="' + a.cls + '">' + esc(x[k] || "—") + a.ar + "</td>"; };
    var rows = list.map(function (x, i) {
      var prev = i ? list[i - 1] : null;
      return "<tr><td>" + esc(String(x.month).replace(/\s*\d{4}$/, "")) + (multiT ? '<br><small class="note">' + pfTeacherLink(x.teacher, x.full) + "</small>" : "") + "</td>" +
        cell(x, prev, "lv", PF_LV) + cell(x, prev, "hf") + cell(x, prev, "tk") + cell(x, prev, "lz", PF_LZ) + "</tr>";
    }).join("");
    var f = list[0], l = list[list.length - 1], lines = [];
    if (list.length > 1) {
      [["hf", "الحفظ"], ["tk", "التكليفات"]].forEach(function (k) {
        var a = pfPct(f[k[0]]), b = pfPct(l[k[0]]); if (a === null || b === null || a === b) return;
        lines.push((b > a ? "تحسّن " : "تراجع ") + k[1] + " " + Math.abs(b - a) + " نقطة");
      });
      var la = PF_LV.indexOf(f.lv), lb = PF_LV.indexOf(l.lv);
      if (la !== -1 && lb !== -1 && la !== lb) lines.push("المستوى من «" + f.lv + "» إلى «" + l.lv + "»");
    }
    var since = String(f.month).replace(/\s*\d{4}$/, "");
    return '<section class="card"><h3>ملخص التطور</h3><div style="overflow-x:auto"><table class="pf-t"><tr><th>الشهر</th><th>المستوى</th><th>الحفظ</th><th>التكليفات</th><th>الالتزام</th></tr>' + rows + "</table></div>" +
      '<div class="pf-note">' + (lines.length ? esc(lines.join("، ") + " منذ " + since + ".") + "<br>" : "") +
      "<b>آخر خلاصة (" + pfTeacherLink(l.teacher, l.full) + "، " + esc(l.month) + "):</b> " + esc(l.sum || "—").replace(/\n/g, "<br>") +
      (l.nx ? "<br><b>للشهر القادم:</b> " + esc(l.nx).replace(/\n/g, "<br>") : "") + "</div>" +
      (list.length > 1 ? '<details style="margin-top:8px"><summary class="link-btn" style="font-weight:700">خلاصة كل شهر</summary>' + list.slice().reverse().map(function (x) {
        return '<div class="pf-note"><b>' + esc(x.month) + "</b> (" + pfTeacherLink(x.teacher, x.full) + "): " + esc(x.sum || "—").replace(/\n/g, "<br>") + (x.nx ? "<br><b>للشهر القادم:</b> " + esc(x.nx).replace(/\n/g, "<br>") : "") + "</div>";
      }).join("") + "</details>" : "") +
      (list.length < 3 ? '<p class="note" style="margin:8px 0 0">يظهر الرسم البياني للتطور حين تتجمع ثلاثة أشهر من التقارير.</p>' : "") + "</section>";
  }
  function pfRecordPanels(r) {
    var panels = [];
    if (r.canReadCouncils) panels.push(["councils", "تقارير المجالس"]);
    if (r.canReadMonthly) panels.push(["monthly", "التقارير الشهرية للأسرة"]);
    if (r.canReadFinance) panels.push(["finance", r.code ? "تفاصيل رسوم الطالب" : "تفاصيل الفاتورة والأرصدة"]);
    if (!panels.length) return "";
    return '<section class="card"><h3>' + (r.code ? "أرشيف التقارير" : "التقارير وتفاصيل الحساب") + '</h3>' + panels.map(function (item) {
      return '<details data-pf-record="' + item[0] + '"><summary>' + item[1] + '</summary>' +
        (item[0] === "councils" ? '<label>عرض شهر محدد <input type="month" data-pf-council-month></label>' : '') +
        '<div class="hist-box"></div></details>';
    }).join("") + '</section>';
  }
  function pfBindReports(inn, r) {
    inn.querySelectorAll("[data-pf-record]").forEach(function (panel) {
      var loaded = false, seq = 0, box = panel.querySelector(".hist-box");
      var kind = panel.dataset.pfRecord, monthFilter = panel.querySelector("[data-pf-council-month]");
      function load() {
        if (!panel.open || loaded) return;
        loaded = true;
        var request = ++seq, month = monthFilter ? monthFilter.value : "";
        box.textContent = "جارٍ التحميل…";
        var call = kind === "finance" ? api("famFin", { familyId: r.fid }) :
          api("pfProfileReports", r.code ? { code: r.code, kind: kind, month: month } : { fid: r.fid, kind: kind, month: month });
        call.then(function (result) {
          if (request !== seq) return;
          if (kind === "monthly") {
            box.innerHTML = result.months.map(function (month) {
              return '<div><button type="button" class="link-btn" data-pf-report-month="' + esc(month) + '">فتح تقرير ' + esc(month) + '</button></div>';
            }).join("") || '<p class="note">لا تقارير شهرية معتمدة لهذه الأسرة.</p>';
          } else if (kind === "finance") {
            var currency = result.family && result.family.usd;
            var kids = r.code ? result.kids.filter(function (k) { return k.code === r.code; }) : result.kids;
            box.innerHTML = (!r.code && result.family ? '<p class="note">الرصيد السابق: ' + pmoney(result.family.prior, currency) + ' · تقدير الشهر القادم: ' +
              pmoney(result.family.nextEstimate, currency) + '</p>' : '') +
              (kids.length ? '<div class="tw"><table class="pf-t"><thead><tr><th>الطالب</th><th>الباقة</th><th>المنجَز</th><th>رسوم المجلس</th><th>الفاتورة</th></tr></thead><tbody>' +
              kids.map(function (k) { return '<tr><td>' + (r.code ? esc(k.name) : pfStu(k.code, k.name)) + '</td><td>' + esc(k.pkg) + '</td><td>' + esc(k.done) +
                '</td><td>' + pmoney(k.rate, currency) + '</td><td>' + pmoney(k.invoice, currency) + '</td></tr>'; }).join("") + '</tbody></table></div>' : '<p class="note">لا توجد بنود للفاتورة.</p>');
          } else {
            box.innerHTML = result.reports.map(function (x) {
              return '<div class="hist-item"><b>' + esc(fmtDate(x.date)) + '</b> · ' + esc([x.teacher, x.unit, x.status].filter(Boolean).join(" · ")) +
                (x.students && x.students.length ? '<div class="note">' + esc(x.students.join("، ")) + '</div>' : '') +
                reportHtml(x) + '</div>';
            }).join("") || '<p class="note">لا توجد تقارير مجالس مسجّلة.</p>';
            if (result.limit && result.reports.length === result.limit) box.insertAdjacentHTML("afterbegin", '<p class="note">أحدث ' + result.limit + ' تقريرًا.</p>');
          }
        }).catch(function (err) { if (request === seq) { loaded = false; box.textContent = "⚠ " + err.message; } });
      }
      panel.addEventListener("toggle", load);
      if (monthFilter) monthFilter.addEventListener("change", function () { loaded = false; load(); });
      box.addEventListener("click", function (event) {
        var button = event.target.closest("[data-pf-report-month]");
        if (button) mrOpenFamily(button.dataset.pfReportMonth, r.fid, true);
      });
    });
  }
  function pfMoveTxt(m) {
    var f = pfTeacherLink(m.from, m.fromFull), t = pfTeacherLink(m.to, m.toFull);
    if (m.kind === "نقل") return "نُقل من " + f + " إلى " + t;
    if (m.kind === "إضافة") return "أُضيف إلى " + t;
    if (m.kind === "تسجيل طالب جديد") return "سُجّل طالبًا جديدًا";
    if (m.kind === "إيقاف") return "أُوقف" + (f ? " (كان لدى " + f + ")" : "");
    return esc(m.kind) + (f ? " — من " + f : "") + (t ? " — إلى " + t : "");
  }
  function pfOriginTxt(o) {
    if (!o) return "";
    if (o.kind !== "move") return "طالب جديد" + (o.date ? "، أول مجلس " + pfDate(o.date) : "") + ".";
    var f = esc(o.fromFull || o.from), d = o.date ? " في " + pfDate(o.date) : "";
    if (o.fromCat && o.toCat && o.fromCat !== o.toCat)
      return (o.fromCat === "تأسيس" && o.toCat === "أدب" ? "صُعِّد من التأسيس (" + f + ") إلى الأدب" : "انتقل من " + esc(o.fromCat) + " (" + f + ") إلى " + esc(o.toCat)) + d + ".";
    return "انتقل إليك من " + f + d + ".";
  }
  function pfSetGroup(title, body) { return body ? '<div class="pf-sg"><h4>' + title + "</h4>" + body + "</div>" : ""; }
  document.head.insertAdjacentHTML("beforeend", "<style>.pf-set{margin-top:16px}.pf-set-h{margin:0 0 4px;font-size:16px}.pf-sg{border-top:1px solid var(--line);padding-top:10px;margin-top:12px}.pf-sg>h4{margin:0 0 8px;font-size:13.5px;color:var(--muted)}.pf-sg .actions{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px}.pf-sg details{margin:0 0 8px}</style>");
  function pfStudentHtml(r) {
    var teach = r.viewer === "teacher";
    var cats = r.courses.filter(function (c) { return !c.stopped; }).map(function (c) { return c.cat; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
    var first = r.firstSession ? pfDate(r.firstSession) : r.joined ? pfDate(r.joined) + ' <small class="note">(تاريخ الإضافة)</small>' : "—";
    // الإيقاف يُسجَّل «معلّقًا» حتى قفل الشهر، فيبقى «حالة الأسرة» 1 حتى ذلك الحين؛ نعرضه موقوفًا فورًا
    var stopPending = r.active && (r.moves || []).some(function (m) { return m.kind === "إيقاف" && m.state === "معلّق"; });
    var h = '<section class="card"><h2 class="pf-h">' + esc(r.name) + (teach ? archBtn(r.code, r.name, "أرشيف التقارير") : "") + (stopPending ?
      ' <span class="student-stopped">طالب موقوف</span> <small class="note">(يُغلق حسابه نهائيًا عند قفل الشهر)</small>' : r.active ?
      ' <span class="student-active">طالب نشط</span>' : ' <span class="student-stopped">طالب موقوف</span>') + "</h2>" +
      '<p class="pf-sub">' + esc(r.code) + (r.fid ? " · أسرة " + pfFam(r.fid, r.parent || r.fid) + " (" + esc(r.fid) + ")" : "") + "</p>" +
      '<div class="pf-kv"><div id="pfAgeBox"><span>السن عند الانضمام</span><b>' + esc(pfAge(r.age)) + "</b>" + (r.canAge ? ' <a class="pf-edit" data-pfa="age">تعديل</a>' : "") + "</div><div><span>أول مجلس</span><b>" + first + "</b></div>" +
      (cats.length ? "<div><span>يدرس الآن</span><b>" + esc(cats.join(" · ")) + "</b></div>" : "") +
      (!teach && r.teachers.length ? "<div><span>المعلمون الآن</span><b>" + r.teachers.map(function (t) { return pfTeacherLink(t.name, t.full); }).join("، ") + "</b></div>" : "") +
      (!teach && r.pkg ? "<div><span>الباقة الشهرية</span><b>" + esc(r.pkg) + " مجالس</b></div>" : "") + "</div>" +
      (r.courses.length && !teach ? '<div style="margin-top:8px">' + r.courses.map(function (c) {
        var target = { code: r.code, teacher: c.teacher, month: c.month, column: c.column, groupKey: c.groupKey };
        return pfCourse(c) + (c.stopped ? '<span class="student-stopped">' + (c.canResume || c.immediateStop ? "الدرس موقوف" : "انتهى الإسناد") + "</span>" : "") +
          (c.canResume ? '<button type="button" class="ghost small" data-resume-lesson="' + esc(JSON.stringify(target)) +
            '">إعادة تشغيل الدرس</button><p class="note" data-resume-status role="status"></p>' : "") +
          "";
      }).join("") + "</div>" : "") +
      (teach ? '<div class="pf-origin">' + pfOriginTxt(r.origin) + "</div>" : "");
    var lc = pfLessonChangeForm(r), lessons = lc;
    if (!lc && r.canEditLesson) lessons = r.courses.filter(function (c) { return !c.stopped; }).map(function (c) { return pfLessonForm(c, r.code); }).join("");
    var manage = r.canManageLessons ? '<div class="actions"><button type="button" class="ghost small" data-pf-stu-panel>إضافة درس أو مجلس</button>' +
      (r.teachers.length ? '<button type="button" class="ghost small" data-pf-stu-move>نقل إلى معلم آخر</button>' : "") + '</div>' : "";
    var state = (!teach && (stopPending || !r.active) && pfZAllowed() ? '<div class="actions"><button type="button" class="primary small" data-pf-z>' +
        (stopPending ? "إلغاء الإيقاف" : "إعادة التفعيل") + "</button></div>" : "") +
      (r.canStop ? pfStopForm("student", r.code, r.name, Array.from(new Set(r.courses.map(function (c) { return c.cat; }).filter(Boolean)))) : "") +
      (r.canStop && r.canEditPackage ? pfImmediateStopForm(r) : "");
    var log = r.moves ? '<details><summary class="link-btn">حركة التنقلات (' + r.moves.length + ')</summary><span class="admin-tag">للإدارة فقط</span>' +
      (r.moves.length ? '<div class="pf-tl">' + r.moves.map(function (m) { return "<p><b>" + esc(pfDate(m.date)) + "</b> " + pfMoveTxt(m) + (m.state === "معلّق" ? " <small>(معلّق)</small>" : "") + "</p>"; }).join("") + "</div>"
        : '<p class="note">لا حركات مسجّلة في «تنقلات الطلاب».</p>') + "</details>" : "";
    var settings = pfSetGroup("الدروس والمواعيد", lessons) + pfSetGroup("الباقة والرسوم", r.canEditPackage ? pfPackageForm(r, false, true) : "") +
      pfSetGroup("الإضافة والنقل", manage) + pfSetGroup("الحالة", state) + pfSetGroup("السجل", log);
    if (settings) h += '<div class="pf-set"><h3 class="pf-set-h">إعدادات الطالب</h3>' + settings + "</div>";
    h += "</section>" + pfIniHtml(r) + pfProgressHtml(r.progress || [], teach);
    return h + pfRecordPanels(r);
  }

  document.addEventListener("click", function (event) {
    var button = event.target.closest("#pfWrap [data-resume-lesson]");
    if (!button || button.disabled) return;
    if (!gaOk("هل تريد إعادة تشغيل هذا الدرس اعتبارًا من اليوم؟ تُراجع الباقة والرسوم من قسم تعديل الباقة.")) return;
    var payload = JSON.parse(button.dataset.resumeLesson);
    payload.stopToken = button.dataset.resumeToken || (button.dataset.resumeToken = stTok());
    var status = button.nextElementSibling, seq = PF_SEQ;
    button.disabled = true;
    status.textContent = "جارٍ إعادة تشغيل الدرس…";
    api("pfImmediateLessonResume", payload).then(function (result) {
      if (seq === PF_SEQ) pfOpen("s", payload.code, true, result.message);
    }).catch(function (error) {
      status.textContent = error.message;
      button.disabled = false;
    });
  });
  // ---------- التقييم المبدئي وتعديل السن ----------
  var PF_LVS = ["ممتاز", "جيد جدًا", "جيد", "يحتاج متابعة"],
    PF_INTER = ["متفاعل جدًا", "متفاعل", "قليل التفاعل"], PF_CUR = null;
  (function pfIniStyles() {
    document.head.insertAdjacentHTML("beforeend", "<style>a.pf-edit{font-size:12.5px;color:var(--green);cursor:pointer;text-decoration:underline;margin-inline-start:6px}" +
      ".pf-st{display:inline-block;border-radius:999px;padding:1px 10px;font-size:12px;font-weight:700;background:var(--mint);color:var(--green)}.pf-st.w{background:#fff3cd;color:#8a5a00}.pf-st.b{background:#fde8e6;color:#a1261b}" +
      ".pf-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:8px;margin-top:10px}.pf-form label{font-size:13px;color:var(--muted);display:block}.pf-form select,.pf-form textarea,.pf-form input{width:100%;box-sizing:border-box}.pf-form .wide{grid-column:1/-1}" +
      "#pfIniBox{margin:0 0 10px}#pfIniBox .pf-hit{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:2px 10px;margin:3px 0 0 4px;font-size:13.5px;background:var(--card)}</style>");
  })();
  function pfSel(id, opts, val, ph) { return '<select id="' + id + '"><option value="">' + ph + "</option>" + opts.map(function (o) { return "<option" + (o === val ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>"; }
  function pfSkillSel(id, val) { var o = ""; for (var i = 1; i <= 10; i++) o += "<option" + (String(i) === String(val) ? " selected" : "") + ">" + i + "</option>"; return '<select id="' + id + '"><option value="">—</option>' + o + "</select>"; }
  function pfIniHtml(r) {
    var i = r.ini, h = '<section class="card" id="pfIni" data-code="' + esc(r.code) + '"><h3>التقييم المبدئي</h3>';
    var entry = r.entry && r.entry.report ? r.entry : null;
    if (entry) {
      h += '<details><summary>تقرير تقييم الدخول' + (entry.date ? ' (' + esc(pfDate(entry.date)) + ')' : '') + '</summary>' +
        (entry.teacher ? '<p class="note">' + pfTeacherLink(entry.teacher) + '</p>' : "") +
        '<p class="pf-rep">' + esc(entry.report) + '</p></details>';
    }
    if (!i && !entry) h += '<div class="note">لم يُسجَّل تقييم مبدئي لهذا الطالب بعد.</div>';
    if (i) {
      var cls = i.status === "معتمد" ? "" : i.status === "أُعيد للمعلم" ? " b" : " w";
      h += '<p style="margin:0 0 6px"><span class="pf-st' + cls + '">' + (i.status === "معتمد" || i.status === "بانتظار المراجعة" ? "محفوظ" : esc(i.status)) + "</span> " +
        '<small class="note">كتبه ' + pfTeacherLink(i.teacher, i.full) + (i.saved ? "، " + esc(pfDate(String(i.saved).slice(0, 10))) : "") + "</small></p>" +
        (i.status === "أُعيد للمعلم" && i.note ? '<div class="pf-note"><b>ملاحظة الإدارة:</b> ' + esc(i.note).replace(/\n/g, "<br>") + "</div>" : "") +
        '<div class="pf-kv"><div><span>المستوى</span><b>' + esc(i.lv || "—") + "</b></div></div>" +
        (i.sum ? '<p class="pf-rep"><b>الخلاصة:</b> ' + esc(i.sum) + "</p>" : "");
    }
    if (r.canIni && (i || !entry)) h += '<p style="margin:10px 0 0"><button type="button" class="ghost small" data-pfa="ini-edit">' + (i ? "تعديل التقييم المبدئي" : "كتابة التقييم المبدئي") + "</button></p>";
    return h + '<div id="pfIniForm"></div><div id="pfIniMsg" class="note" role="status"></div></section>';
  }
  function pfIniForm(r) {
    var i = r.ini || {}, admin = r.viewer === "admin" || r.viewer === "sub";
    return '<div class="pf-form">' +
      "<div><label>المستوى *</label>" + pfSel("pfiLv", PF_LVS, i.lv, "اختر") + "</div>" +
      "<div><label>التفاعل</label>" + pfSel("pfiLi", PF_INTER, i.li, "—") + "</div>" +
      "<div><label>القراءة</label>" + pfSkillSel("pfiRd", i.rd) + "</div><div><label>الكتابة</label>" + pfSkillSel("pfiWr", i.wr) + "</div>" +
      "<div><label>التحدث بالفصحى</label>" + pfSkillSel("pfiSp", i.sp) + "</div><div><label>الفهم</label>" + pfSkillSel("pfiUn", i.un) + "</div>" +
      '<div class="wide"><label>خلاصة التقييم (اختياري)</label><textarea id="pfiSum" rows="4">' + esc(i.sum || "") + "</textarea></div></div>" +
      '<p style="margin:8px 0 0">' + (admin ? "" : '<button type="button" class="ghost small" data-pfa="ini-draft">حفظ مسودة</button> ') +
      '<button type="button" class="primary small" data-pfa="ini-send">' + "حفظ التقييم" + "</button></p>";
  }
  function pfStopForm(scope, id, name, categories) {
    var family = scope === "family";
    return '<details class="pf-teacher-edit"><summary class="link-btn btn-danger">' + (family ? "إيقاف كل مجالس الأسرة" : "إيقاف المجالس") + '</summary>' +
      '<form id="pfStopForm" class="pf-form" data-scope="' + scope + '" data-id="' + esc(id) + '" data-name="' + esc(name) + '">' +
      (!family ? '<label class="field">المجالس<select name="category"><option value="">كل المجالس</option>' +
        (categories.length > 1 ? categories.map(function (cat) { return '<option value="' + esc(cat) + '">' + esc(cat) + '</option>'; }).join("") : "") +
        '</select></label>' : "") +
      '<label class="field">يسري<select name="when"><option value="next">من الشهر القادم</option><option value="now">من الآن</option></select></label>' +
      '<label class="field wide">السبب (اختياري)<input name="reason" maxlength="500"></label><div class="wide"><button type="submit" class="primary small">تأكيد الإيقاف</button>' +
      '<p class="note" data-stop-result role="status" style="white-space:pre-line"></p></div></form></details>';
  }

  /* ---------- تغيير درس الطالب (الفئة والنوع والمعلم والأسعار) ---------- */
  var PF_CAL_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  function pfCalTimeAr(t) { var h = Number(t.slice(0, 2)), m = t.slice(3, 5); return (h % 12 || 12) + ":" + m + (h >= 12 ? "م" : "ص"); }
  function pfLessonChangeForm(student) {
    var teacher = student.viewer === "teacher";
    var admin = !teacher && student.canStop && student.canManageLessons && student.canEditLesson;
    if (!admin && !teacher) return "";
    var lessons = student.courses.filter(function (lesson) { return lesson.cat && lesson.column && !lesson.stopped; });
    if (!lessons.length) return "";
    var options = '<option value="">اختر درسًا</option>' + lessons.map(function (lesson) {
      var target = { code: student.code, teacher: lesson.teacher, column: lesson.column, month: lesson.month, groupKey: lesson.groupKey,
        cat: lesson.cat, days: lesson.days, group: lesson.group, rate: lesson.rate };
      var label = [lesson.cat, lesson.full || lesson.teacher, lesson.days].filter(Boolean).join(" · ");
      return '<option value="' + esc(JSON.stringify(target)) + '">' + esc(label) + '</option>';
    }).join("");
    var open = PF_LC_REQ ? " open" : "";
    if (teacher) {
      return '<details class="pf-teacher-edit"><summary class="link-btn">تعديل موعد المجلس</summary>' +
        '<form id="pfLessonSched" class="pf-form"><label class="field">الدرس<select name="lesson" required>' + options + '</select></label>' +
        '<div class="wide" data-ls-body hidden></div><p class="wide note" role="status"></p></form></details>' +
        '<details class="pf-teacher-edit"><summary class="link-btn">طلب تغيير الدرس</summary>' +
        '<form id="pfLessonAsk" class="pf-form"><label class="field">الدرس<select name="lesson" required>' + options + '</select></label>' +
        '<label class="field wide">التغيير المطلوب (الفئة أو النوع أو المعلم)<textarea name="wanted" rows="3" maxlength="1000" required></textarea></label>' +
        '<div class="wide"><button type="submit" class="primary small">إرسال الطلب إلى الإدارة</button><p class="note" role="status"></p></div></form></details>';
    }
    return '<details class="pf-teacher-edit"' + open + '><summary class="link-btn">تغيير الدرس (الفئة أو النوع أو المعلم)</summary>' +
      '<form id="pfLessonChange" class="pf-form"><label class="field">الدرس<select name="lesson" required>' + options + '</select></label>' +
      '<div class="wide" data-lc-body hidden></div><p class="wide note" role="status"></p></form></details>';
  }
  // المعلم يعدّل موعد مجلسه الثابت بنفسه (أيام وساعة ومدة)؛ تُخطَر الإدارة ولا يحتاج موافقة
  function pfLsDays(text) {
    var out = [];
    PF_CAL_DAYS.forEach(function (n, i) { if (String(text || "").indexOf(n) !== -1 || (n === "الأحد" && /(^|\s)الحد(\s|$)/.test(String(text || "")))) out.push(i); });
    return out;
  }
  document.addEventListener("change", function (event) {
    var form = event.target.form;
    if (!form || form.id !== "pfLessonSched" || event.target.name !== "lesson") return;
    var body = form.querySelector("[data-ls-body]"), status = form.querySelector("[role=status]");
    status.textContent = "";
    if (!event.target.value) { body.hidden = true; return; }
    var t = JSON.parse(event.target.value), cur = pfLsDays(t.days);
    body.innerHTML = '<p class="note">الدرس الحالي: ' + esc(t.cat) + (t.group ? " (مجموعة)" : " (فردي)") + " · " + esc(t.days || "بلا موعد") + "</p>" +
      '<div class="field cal-wrap"><label>أيام المجلس</label><div class="cal-days" data-ls-days>' + PF_CAL_DAYS.map(function (n, i) {
        return '<label><input type="checkbox" value="' + i + '"' + (cur.indexOf(i) !== -1 ? " checked" : "") + "><span>" + n + "</span></label>"; }).join("") + "</div>" +
      '<div class="row2"><div><label>الساعة</label><input name="calTime" type="time"></div><div><label>المدة</label><select name="calMin" class="date-sel">' +
      [30, 45, 60, 90].map(function (m) { return '<option value="' + m + '"' + (m === 60 ? " selected" : "") + ">" + m + " دقيقة</option>"; }).join("") + "</select></div></div>" + calPerHtml() + "</div>" +
      '<p class="note">' + (t.group ? "هذا مجلس مجموعة، فيتغيّر موعده لكل أعضائها. " : "") + "يسري التعديل فورًا في الكالندر وجدولك، وتصل الإدارة رسالة بالتغيير. لتغيير الفئة أو المعلم استعمل «طلب تغيير الدرس».</p>" +
      '<button type="submit" class="primary small">حفظ الموعد</button>';
    body.hidden = false;
  });
  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (!form || form.id !== "pfLessonSched") return;
    event.preventDefault();
    var status = form.querySelector("[role=status]"), b = form.querySelector("[type=submit]");
    if (!form.elements.lesson.value || !b || b.disabled) return;
    var t = JSON.parse(form.elements.lesson.value);
    var cd = Array.prototype.map.call(form.querySelectorAll("[data-ls-days] input:checked"), function (i) { return Number(i.value); });
    var cs = calSlots(form.querySelector(".cal-wrap"), cd, form.elements.calTime.value), ct = cs.time;
    if (!cd.length) { status.textContent = "اختر يومًا واحدًا على الأقل."; return; }
    if (!ct) { status.textContent = "اكتب ساعة المجلس."; return; }
    var text = cs.text;
    if (!gaOk("تغيير موعد «" + t.cat + "» إلى: " + text + (t.group ? " (لكل أعضاء المجموعة)" : "") + ". تصل الإدارة رسالة بذلك. متابعة؟")) return;
    b.disabled = true; status.textContent = "جارٍ حفظ الموعد…";
    api("pfLessonSchedule", { code: t.code, teacher: t.teacher, column: t.column, month: t.month, groupKey: t.groupKey, calDays: cd.join(","), calTime: ct, calTimes: cs.times,
      calMin: form.elements.calMin.value, newDays: text, changeToken: stTok() }).then(function (result) {
      STU = null;
      if (form.isConnected) pfOpen("s", t.code, true, result.message);
    }).catch(function (error) { status.textContent = error.message; b.disabled = false; });
  });
  function pfLcVal(form, name) { return form.elements[name] ? form.elements[name].value : ""; }
  document.addEventListener("change", function (event) {
    var form = event.target.form;
    if (!form || form.id !== "pfLessonChange") return;
    var body = form.querySelector("[data-lc-body]"), status = form.querySelector("[role=status]");
    if (event.target.name === "lesson") {
      form.lcPreview = null;
      status.textContent = "";
      if (!event.target.value) { body.hidden = true; return; }
      var t = JSON.parse(event.target.value);
      body.innerHTML = '<p class="note">الدرس الحالي: ' + esc(t.cat) + (t.group ? " (جماعي)" : " (فردي)") + " · " + esc(t.teacher) + " · " + esc(t.days || "بلا أيام") + (t.rate !== undefined && t.rate !== "" ? " · أجر المعلم " + esc(t.rate) : "") + '</p>' +
        '<label class="field">نوع المجلس الجديد<select name="mode" class="date-sel"><option value="keep">كما هو (تعديل في مكانه من أول الشهر)</option><option value="single">مجلس فردي</option><option value="newgroup">مجموعة جديدة</option><option value="join">الانضمام إلى مجموعة قائمة</option></select></label>' +
        '<label class="field">المعلم<select name="newTeacher" class="date-sel"><option value="' + esc(t.teacher) + '">' + esc(t.teacher) + ' (الحالي)</option></select></label>' +
        '<label class="field" data-lc-group hidden>المجموعة<select name="groupStart" class="date-sel"><option value="">— اختر —</option></select></label>' +
        '<label class="field" data-lc-start hidden>يسري التحويل<select name="start" class="date-sel"><option value="today">من اليوم</option>' +
        '<option value="month">من أول هذا الشهر</option><option value="next">من أول الشهر القادم</option></select></label>' +
        '<p class="wide note" data-lc-startnote hidden></p>' +
        '<label class="field" data-lc-f="cat">الفئة (أدب · نحو · قرآن · تأسيس…)<input name="newCategory" maxlength="80" value="' + esc(t.cat) + '"></label>' +
        '<label class="field" data-lc-f="days">الأيام والموعد<input name="newDays" maxlength="200" value="' + esc(t.days) + '"></label>' +
        '<div class="field cal-wrap wide" data-lc-f="cal"><label>موعد ثابت في الكالندر (اختياري)</label><div class="cal-days" data-lc-caldays>' + PF_CAL_DAYS.map(function (n, i) {
          return '<label><input type="checkbox" value="' + i + '"><span>' + n + "</span></label>"; }).join("") + "</div>" +
        '<div class="row2"><div><label>الساعة</label><input name="calTime" type="time"></div><div><label>المدة</label><select name="calMin" class="date-sel"><option value="30">30 دقيقة</option><option value="45">45 دقيقة</option><option value="60" selected>60 دقيقة</option><option value="90">90 دقيقة</option></select></div></div>' + calPerHtml() +
        '<div class="note">إن اخترت أيامًا وساعة يُنهى موعد الكالندر القديم لهذا الدرس ويُكتب الجديد، وتُكتب «الأيام والموعد» تلقائيًا إن تركتها كما هي. للمجموعات يُضبط الكالندر مباشرة.</div></div>' +
        '<label class="field" data-lc-f="rate">أجر المعلم للساعة<input name="newRate" inputmode="decimal" maxlength="12" value="' + esc(t.rate === undefined ? "" : t.rate) + '"></label>' +
        '<label class="field" data-lc-f="price">سعر المجلس على الأسرة (يظهر بعد المعاينة)<input name="newPrice" type="number" min="0" max="10000" step=".01" disabled></label>' +
        '<label class="field" data-lc-after hidden>مجالس هذا الشهر بالسعر الجديد<input name="priceAfter" type="number" min="0" step="1" inputmode="numeric"></label>' +
        '<p class="wide note" data-lc-pricenote hidden></p>' +
        '<label class="field wide">السبب (اختياري)<input name="reason" maxlength="500"></label>' +
        '<button type="button" class="ghost small" data-lc-preview>معاينة الأثر</button><div class="wide" data-lc-review hidden></div>';
      body.hidden = false;
      pfLcTeachers(form);
      return;
    }
    if (event.target.name === "mode" || event.target.name === "newTeacher" || event.target.name === "start") {
      form.lcPreview = null;
      form.querySelector("[data-lc-review]").hidden = true;
      pfLcStart(form);
      if (event.target.name !== "start") pfLcGroups(form);
    }
  });
  // موعد بدء التحويل: يظهر لغير «كما هو»، و«من أول هذا الشهر» للمعلم نفسه فقط
  function pfLcStart(form) {
    var f = form.elements, t = JSON.parse(f.lesson.value), keep = f.mode.value === "keep";
    var same = f.newTeacher.value === t.teacher, month = f.start.querySelector('option[value="month"]');
    form.querySelector("[data-lc-start]").hidden = keep;
    month.disabled = !same;
    month.textContent = same ? "من أول هذا الشهر" : "من أول هذا الشهر (للمعلم نفسه فقط)";
    if (!same && f.start.value === "month") f.start.value = "today";
    var sn = form.querySelector("[data-lc-startnote]");
    sn.hidden = keep;
    sn.textContent = { today: "مجالس الطالب قبل اليوم تبقى على النوع القديم وأجره، والجديد يبدأ من اليوم.",
      month: "تُنقل مجالس الطالب المسجلة هذا الشهر إلى الدرس الجديد بألوانها، فيُحسب الشهر كله للمعلم بالنوع الجديد وأجره.",
      next: "جدول هذا الشهر كما هو، والتحويل يبدأ من أول الشهر القادم." }[f.start.value] || "";
    f.newPrice.disabled = true; f.newPrice.value = "";
    form.querySelector("[data-lc-after]").hidden = true;
    form.querySelector("[data-lc-pricenote]").hidden = true;
  }
  // سعر الأسرة بحسب موعد البدء؛ في «من اليوم» يُحسب سعر هذا الشهر مرجّحًا بالسعرين
  function pfLcPriceNote(form) {
    var pv = form.lcPreview, note = form.querySelector("[data-lc-pricenote]"), f = form.elements;
    if (!pv || !pv.p.family || f.newPrice.disabled) { note.hidden = true; return; }
    var fam = pv.p.family, start = pv.p.kind === "edit" ? "" : pv.p.start, nw = Number(f.newPrice.value), old = Number(fam.price);
    var changed = f.newPrice.value !== "" && nw !== old;
    var txt = "";
    if (!changed) txt = "سعر المجلس الحالي على الأسرة: " + old + ". غيّره أعلاه إن لزم.";
    else if (!start) txt = "يصير السعر " + nw + " لهذا الشهر فقط، ويعود عند قفل الشهر.";
    else if (start === "month") txt = "يصير السعر " + nw + " من أول هذا الشهر ولما بعده.";
    else if (start === "next") txt = "يبقى سعر هذا الشهر " + old + "، ويصير " + nw + " من أول الشهر القادم.";
    else {
      var pkg = Number(fam.pkg) || 0, n = Number(f.priceAfter.value);
      if (!pkg) txt = "يصير السعر " + nw + " (لا باقة لهذا الشهر).";
      else if (f.priceAfter.value === "" || !(n >= 0 && n <= pkg) || n !== Math.floor(n)) txt = "⚠ اكتب عدد المجالس بالسعر الجديد (من 0 إلى " + pkg + ").";
      else {
        var eff = Math.round((old * (pkg - n) + nw * n) / pkg * 100) / 100;
        var exact = Math.round((old * (pkg - n) + nw * n) * 100) / 100, billed = Math.round(eff * pkg * 100) / 100;
        txt = "سعر هذا الشهر مرجّح بالسعرين: (" + (pkg - n) + " × " + old + " + " + n + " × " + nw + ") ÷ " + pkg + " = " + eff +
          "، أي قيمة الباقة " + billed + (billed !== exact ? " (والدقيق " + exact + "، والفرق تقريب)" : "") + ". والسعر " + nw + " من الشهر القادم.";
      }
    }
    form.querySelector("[data-lc-after]").hidden = !(changed && start === "today" && Number(fam.pkg) > 0);
    note.textContent = txt; note.hidden = false;
  }
  document.addEventListener("input", function (event) {
    var form = event.target.form;
    if (form && form.id === "pfLessonChange" && (event.target.name === "newPrice" || event.target.name === "priceAfter")) pfLcPriceNote(form);
  });
  function pfLcTeachers(form) {
    var select = form.elements.newTeacher, current = select.value;
    function fill() { (STU ? STU.teachers : []).forEach(function (n) { if (n !== current) select.insertAdjacentHTML("beforeend", "<option>" + esc(n) + "</option>"); }); }
    if (STU) fill(); else api("stuData", {}).then(function (d) { STU = d; if (form.isConnected) fill(); }).catch(function () {});
  }
  function pfLcGroups(form) {
    var mode = form.elements.mode.value, label = form.querySelector("[data-lc-group]"), select = form.elements.groupStart;
    var t = JSON.parse(form.elements.lesson.value);
    var join = mode === "join";
    label.hidden = !join;
    ["cat", "days", "cal", "rate"].forEach(function (k) { form.querySelector('[data-lc-f="' + k + '"]').hidden = join; });
    if (!join) return;
    select.innerHTML = '<option value="">جارٍ التحميل…</option>';
    api("stuTeacherInfo", { teacher: form.elements.newTeacher.value, code: t.code }).then(function (info) {
      if (form.elements.mode.value !== "join") return;
      select.innerHTML = '<option value="">— اختر —</option>' + info.groups.map(function (g) { return '<option value="' + g.start + '">' + esc(g.label) + "</option>"; }).join("");
    }).catch(function (error) { select.innerHTML = '<option value="">' + esc(error.message) + "</option>"; });
  }
  // رسالة انتظار تعدّ الثواني وتطمئن المستخدم بدل نص ثابت لا يتغيّر (للمعاينات التي تحسب من الشيت)
  function pfWait(el, text) {
    var t0 = Date.now(), last = text, id = setInterval(function () {
      var n = Math.round((Date.now() - t0) / 1000);
      if (!el.isConnected || el.textContent !== last) return clearInterval(id);   // تغيّر النص من مكان آخر (اختار المستخدم غير ذلك)
      last = text + " (" + n.toLocaleString("ar-EG") + " ث)" + (n >= 15 ? " — الخادم يستغرق وقتًا، ما زلنا نحاول…" : "");
      el.textContent = last;
    }, 1000);
    el.textContent = text;
    return function () { clearInterval(id); };
  }
  function pfLcInput(form) {
    var t = JSON.parse(form.elements.lesson.value), f = form.elements, join = f.mode.value === "join";
    var input = { code: t.code, teacher: t.teacher, column: t.column, month: t.month, groupKey: t.groupKey,
      newTeacher: f.newTeacher.value, mode: f.mode.value };
    if (f.mode.value !== "keep") input.start = f.start.value;
    if (join) input.groupStart = f.groupStart.value;
    else {
      input.newCategory = f.newCategory.value; input.newDays = f.newDays.value; if (f.newRate.value.trim() !== "") input.newRate = f.newRate.value;
      var cd = Array.prototype.map.call(form.querySelectorAll("[data-lc-caldays] input:checked"), function (i) { return i.value; });
      var cs = calSlots(form.querySelector('[data-lc-f="cal"]'), cd, f.calTime.value), ct = cs.time;
      if (cd.length && ct) {
        input.calDays = cd.join(","); input.calTime = ct; input.calMin = f.calMin.value;
        if (cs.times) input.calTimes = cs.times;
        if (f.newDays.value.trim() === String(t.days || "").trim()) input.newDays = cs.text;
      }
    }
    if (!f.newPrice.disabled && f.newPrice.value !== "" && f.newPrice.value !== f.newPrice.defaultValue) {
      input.newPrice = f.newPrice.value;
      if (!form.querySelector("[data-lc-after]").hidden) input.priceAfter = f.priceAfter.value;
    }
    return input;
  }
  document.addEventListener("click", function (event) {
    var button = event.target.closest("#pfLessonChange [data-lc-preview]");
    if (!button) return;
    var form = button.form, status = form.querySelector("[role=status]"), review = form.querySelector("[data-lc-review]");
    if (form.elements.mode.value === "join" && !form.elements.groupStart.value) { status.textContent = "اختر المجموعة."; return; }
    var input = pfLcInput(form);
    delete input.newPrice;
    button.disabled = true; review.hidden = true; form.lcPreview = null; var stopWait = pfWait(status, "جارٍ حساب الأثر");
    api("pfLessonChangePreview", input).then(function (data) {
      stopWait();
      var p = data.preview, kind = p.kind === "edit";
      form.lcPreview = { p: p, token: Date.now().toString(36) + Math.random().toString(36).slice(2), lesson: form.elements.lesson.value };
      var h = '<p><b>' + (kind ? "تعديل في مكانه " : "نقل ") + esc(p.effective) + '</b>' + (p.nextMonth ? " · يشمل جدول «" + esc(p.nextMonth) + "»" : "") + '</p>';
      if (kind) h += p.changes.length ? "<ul>" + p.changes.map(function (c) { return "<li>" + esc(c[0]) + ": " + esc(c[1]) + " ← <b>" + esc(c[2]) + "</b></li>"; }).join("") + "</ul>" : "<p>لا تغيير في الفئة أو الأيام أو الأجر.</p>";
      else h += '<p>القديم: ' + esc(p.old.category) + " لدى " + esc(p.old.teacher) + " (" + (p.start === "month" ? "تُنقل مجالسه المسجلة هذا الشهر (" + esc(p.moved || 0) + ") إلى الدرس الجديد بألوانها، ويُظلَّل عموده كله" :
          p.start === "next" ? "يبقى كما هو حتى آخر الشهر، ويُحذف من «" + esc(p.nextLabel) + "»" :
          "مجالسه السابقة تبقى له، ويتوقف من اليوم؛ المتبقي " + esc(p.remaining)) + ')</p>' +
        '<p>الجديد: <b>' + esc(p.newLesson.category) + "</b> لدى <b>" + esc(p.newLesson.teacher) + "</b> · " + esc(p.newLesson.days || "بلا أيام") + " · أجر " + esc(p.newLesson.rate) + (p.newLesson.group ? "<br>" + esc(p.newLesson.group) : "") + "</p>";
      (p.warnings || []).forEach(function (w) { h += '<p class="note">⚠ ' + esc(w) + "</p>"; });
      if (p.needsGroupConfirm) h += '<p><label><input name="confirmGroup" type="checkbox" required> تطبيق التعديل على جميع طلاب المجموعة</label></p>';
      if (p.family && p.canPrice) {
        form.elements.newPrice.disabled = false; form.elements.newPrice.value = form.elements.newPrice.defaultValue = p.family.price;
        // المجالس بالسعر الجديد افتراضًا: المتبقي من مواعيد الدرس، ولا يزيد على ما بقي من الباقة
        var left = Math.max(0, (Number(p.family.pkg) || 0) - (Number(p.family.done) || 0));
        form.elements.priceAfter.max = Number(p.family.pkg) || 0;
        form.elements.priceAfter.value = p.remaining !== undefined && p.remaining !== "" ? Math.min(Number(p.remaining) || 0, left) : left;
      }
      h += '<button type="submit" class="primary small">تأكيد تغيير الدرس</button>';
      review.innerHTML = h; review.hidden = false; status.textContent = "";
      pfLcPriceNote(form);
    }).catch(function (error) { stopWait(); status.textContent = "⚠ " + error.message + " — اضغط «معاينة الأثر» مرة أخرى."; }).finally(function () { button.disabled = false; });
  });
  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (form.id === "pfLessonChange") {
      event.preventDefault();
      var pv = form.lcPreview, status = form.querySelector("[role=status]");
      if (!pv || pv.lesson !== form.elements.lesson.value || form.lcSaving || !form.reportValidity()) return;
      if (!gaOk("تأكيد تغيير الدرس " + pv.p.effective + "؟")) return;
      var payload = pfLcInput(form);
      payload.revision = pv.p.revision; payload.changeToken = pv.token; payload.reason = form.elements.reason.value;
      payload.confirmGroup = !!(form.elements.confirmGroup && form.elements.confirmGroup.checked);
      if (PF_LC_REQ) payload.reqId = PF_LC_REQ;
      form.lcSaving = true; status.textContent = "جارٍ حفظ التغيير…";
      api("pfLessonChangeSave", payload).then(function (result) {
        PF_LC_REQ = ""; STU = null;
        if (form.isConnected) pfOpen("s", payload.code, true, result.message);
      }).catch(function (error) { status.textContent = error.message; }).finally(function () { form.lcSaving = false; });
    } else if (form.id === "pfLessonAsk") {
      event.preventDefault();
      var st = form.querySelector("[role=status]"), b = form.querySelector("[type=submit]");
      var t = form.elements.lesson.value ? JSON.parse(form.elements.lesson.value) : null;
      if (!t || !form.elements.wanted.value.trim() || b.disabled) return;
      b.disabled = true; st.textContent = "جارٍ الإرسال…";
      api("pfLessonChangeAsk", { code: t.code, teacher: t.teacher, column: t.column, month: t.month, groupKey: t.groupKey, wanted: form.elements.wanted.value }).then(function () {
        st.textContent = "✓ أُرسل الطلب إلى الإدارة، وسيصلك الرد في «طلباتي».";
      }).catch(function (error) { st.textContent = error.message; b.disabled = false; });
    }
  });

  function pfImmediateStopForm(student) {
    var lessons = student.courses.filter(function (lesson) { return lesson.cat && lesson.column && !lesson.stopped; });
    if (!lessons.length) return "";
    return '<details class="pf-teacher-edit"><summary class="link-btn btn-danger">إيقاف درس فورًا</summary>' +
      '<form id="pfImmediateStopForm" class="pf-form"><label class="field">الدرس<select name="lesson" required>' +
      '<option value="">اختر درسًا</option>' + lessons.map(function (lesson) {
        var target = { code: student.code, teacher: lesson.teacher, column: lesson.column, month: lesson.month, groupKey: lesson.groupKey };
        var label = [lesson.cat, lesson.full || lesson.teacher, lesson.days, "العمود " + lesson.column].filter(Boolean).join(" · ");
        return '<option value="' + esc(JSON.stringify(target)) + '">' + esc(label) + '</option>';
      }).join("") + '</select></label><button type="button" class="ghost small" data-stop-preview>معاينة الأثر المالي</button>' +
      '<div class="wide" data-stop-review hidden></div><p class="wide note" role="status"></p></form></details>';
  }

  document.addEventListener("click", function (event) {
    var button = event.target.closest("#pfImmediateStopForm [data-stop-preview]");
    if (!button) return;
    var form = button.form, select = form.elements.lesson, message = form.querySelector("[role=status]");
    if (!select.reportValidity()) return;
    var choice = select.value, target = JSON.parse(choice), review = form.querySelector("[data-stop-review]");
    button.disabled = true;
    review.hidden = true;
    form.stopPreview = null;
    var stopWait = pfWait(message, "جارٍ حساب الأثر المالي");
    api("pfImmediateStopPreview", Object.assign({}, target)).then(function (data) {
      stopWait();
      if (!form.isConnected || select.value !== choice) return;
      var p = data.preview;
      form.stopPreview = { data: p, target: target, choice: choice,
        token: Date.now().toString(36) + Math.random().toString(36).slice(2) };
      review.innerHTML = '<p>المجالس المتبقية التي ستتوقف: <b>' + esc(p.remaining) + '</b> · المستهلكة في باقة الطالب: <b>' + esc(p.done) + '</b></p>' +
        '<p>الباقة الحالية: ' + esc(p.pkg) + ' · سعر المجلس الحالي: ' + esc(p.price) + ' · فاتورة الطالب المسجّلة: ' + esc(p.invoice) + '</p>' +
        (p.family ? '<p>المدفوع للأسرة: ' + esc(p.family.paid) + ' · المتبقي على الأسرة حاليًا: ' + esc(p.family.remaining) + '</p>' : "") +
        '<label class="field">الباقة بعد الإيقاف<input name="pkg" type="number" min="' + Math.min(p.done, p.pkg) + '" max="200" step=".01" required value="' + esc(p.suggested) + '"></label>' +
        '<label class="field">سعر المجلس بعد الإيقاف<input name="price" type="number" min="0" max="10000" step=".01" required value="' + esc(p.price) + '"></label>' +
        '<label class="field">تطبيق الباقة والسعر<select name="scope"><option value="month">هذا الشهر فقط</option><option value="always">هذا الشهر والأشهر التالية</option></select></label>' +
        '<label class="field">السبب (اختياري)<input name="reason" maxlength="500"></label>' +
        '<p data-stop-total aria-live="polite"></p><button type="submit" class="primary small">تأكيد إيقاف الدرس وحفظ الحساب</button>';
      review.hidden = false;
      message.textContent = "";
      pfImmediateStopTotal(form);
    }).catch(function (error) { stopWait(); message.textContent = "⚠ " + error.message + " — اضغط «معاينة الأثر المالي» مرة أخرى."; }).finally(function () { button.disabled = false; });
  });

  document.addEventListener("change", function (event) {
    if (!event.target.matches('#pfImmediateStopForm [name="lesson"]')) return;
    var form = event.target.form;
    form.stopPreview = null;
    form.querySelector("[data-stop-review]").hidden = true;
    form.querySelector("[role=status]").textContent = "";
  });

  document.addEventListener("input", function (event) {
    if (event.target.matches('#pfImmediateStopForm :is([name="pkg"], [name="price"])')) pfImmediateStopTotal(event.target.form);
  });

  function pfImmediateStopTotal(form) {
    var p = form.stopPreview.data, fields = form.elements;
    var output = form.querySelector("[data-stop-total]");
    if (!fields.pkg.validity.valid || !fields.price.validity.valid) { output.textContent = ""; return; }
    var amount = fields.pkg.valueAsNumber * fields.price.valueAsNumber;
    var difference = amount - p.pkg * p.price;
    var format = new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 });
    output.textContent = "قيمة مجالس الباقة بعد التعديل: " + format.format(amount) +
      " · الفرق قبل الترحيل والمدفوعات: " + format.format(difference);
  }

  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (form.id !== "pfImmediateStopForm") return;
    event.preventDefault();
    var preview = form.stopPreview, fields = form.elements;
    if (!preview || preview.choice !== fields.lesson.value || form.stopSaving || !form.reportValidity()) return;
    if (!gaOk("تأكيد إيقاف الدرس المحدد الآن وحفظ الباقة وسعر المجلس؟")) return;
    var button = form.querySelector('[type="submit"]'), message = form.querySelector("[role=status]");
    var payload = Object.assign({}, preview.target, { revision: preview.data.revision, stopToken: preview.token,
      pkg: fields.pkg.value, price: fields.price.value, scope: fields.scope.value, reason: fields.reason.value });
    form.stopSaving = button.disabled = fields.lesson.disabled = true;
    form.querySelector("[data-stop-preview]").disabled = true;
    message.textContent = "جارٍ حفظ الإيقاف…";
    api("pfImmediateStopSave", payload).then(function (result) {
      if (form.isConnected) pfOpen("s", payload.code, true, result.message);
    }).catch(function (error) {
      message.textContent = error.message;
      button.disabled = false;
    }).finally(function () {
      form.stopSaving = fields.lesson.disabled = false;
      form.querySelector("[data-stop-preview]").disabled = false;
    });
  });
  document.addEventListener("change", function (e) {
    if (!e.target.matches('#pfStopForm [name="category"]')) return;
    var when = e.target.form.elements.when;
    when.options[1].disabled = !!e.target.value;
    if (e.target.value) when.value = "next";
  });
  document.addEventListener("submit", function (e) {
    var form = e.target;
    if (form.id !== "pfStopForm") return;
    e.preventDefault();
    var button = form.querySelector("button"), result = form.querySelector("[data-stop-result]");
    if (button.disabled) return;
    var family = form.dataset.scope === "family", category = form.elements.category ? form.elements.category.value : "";
    var when = form.elements.when.value, reason = form.elements.reason.value;
    var subject = family ? "كل مجالس الأسرة «" + form.dataset.name + "»" : (category || "كل المجالس") + " للطالب " + form.dataset.name;
    if (!gaOk("تأكيد إيقاف " + subject + (when === "now" ? " من الآن؟" : " من الشهر القادم؟"))) return;
    var key = JSON.stringify([category, when, reason]);
    if (form._stopKey !== key) { form._stopKey = key; form._stopToken = Date.now().toString(36) + Math.random().toString(36).slice(2); }
    button.disabled = true;
    result.textContent = "جارٍ إيقاف المجالس…";
    var payload = { when: when, reason: reason, stopToken: form._stopToken };
    if (family) payload.fid = form.dataset.id; else { payload.code = form.dataset.id; payload.category = category; }
    api(family ? "pfStopFamily" : "pfStopStudent", payload).then(function (r) {
      if (!form.isConnected) return;
      result.classList.toggle("op-success", !(r.warnings || []).length);
      result.textContent = [r.message, r.sent ? "أُرسل إشعار إلى " + r.sent + " من المعلمين." : "",
        r.missing.length ? "تعذّر إشعار: " + r.missing.join("، ") : "",
        r.warnings.length ? "راجع الجدول: " + r.warnings.join("، ") : ""].filter(Boolean).join("\n");
      if (category) {
        var select = form.elements.category;
        select.remove(select.selectedIndex);
        select.dispatchEvent(new Event("change", { bubbles: true }));
        button.disabled = false;
      }
    }).catch(function (err) {
      if (!form.isConnected) return;
      button.disabled = false;
      result.textContent = err.message;
    });
  });
  function pfRerender(r) {
    var inn = document.querySelector("#pfWrap .pf-in"); if (!inn) return;
    var back = inn.querySelector(".pf-back"), keep = back ? back.outerHTML : "";
    inn.innerHTML = keep + pfStudentHtml(r); PF_CUR = r;
    pfBindEdits(inn, "s", r, PF_SEQ);
    pfBindReports(inn, r);
    pfBindStudentActions(inn, "s", r.code);
  }
  function pfVal(id) { var e = $(id); return e ? e.value : ""; }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#pfWrap [data-pfa]"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var act = b.getAttribute("data-pfa"), sec = $("pfIni"), code = sec ? sec.getAttribute("data-code") : (PF_CUR && PF_CUR.code), msg = $("pfIniMsg"), seq0 = PF_SEQ;
    var fail = function (er) { if (seq0 !== PF_SEQ) return; b.disabled = false; if (msg) msg.textContent = "⚠ " + (er && er.message || er); else gaAlert(er && er.message || er); };
    if (act === "ini-edit") { $("pfIniForm").innerHTML = pfIniForm(PF_CUR); b.hidden = true; return; }
    if (act === "age") {
      var cur = String((PF_CUR && PF_CUR.age) || "").replace(/\D/g, "");
      $("pfAgeBox").querySelector("b").outerHTML = '<span><input id="pfAgeIn" type="number" min="1" max="80" inputmode="numeric" value="' + esc(cur) + '" style="width:72px"> <button type="button" class="link-btn" data-pfa="age-save">حفظ</button></span>';
      b.hidden = true; return;
    }
    b.disabled = true; if (msg) msg.textContent = "جارٍ الحفظ…";
    var done = function (r) { if (seq0 !== PF_SEQ) return; pfRerender(r); var m = $("pfIniMsg"); if (m) m.textContent = "✓ تم الحفظ."; };
    if (act === "age-save") { api("pfAge", { code: code, age: pfVal("pfAgeIn") }).then(done, fail); return; }
    if (act === "ini-draft" || act === "ini-send") {
      api("pfIniSave", { code: code, draft: act === "ini-draft", p: { lv: pfVal("pfiLv"), li: pfVal("pfiLi"),
        rd: pfVal("pfiRd"), wr: pfVal("pfiWr"), sp: pfVal("pfiSp"), un: pfVal("pfiUn"), sum: pfVal("pfiSum") } }).then(done, fail); return;
    }
  }, true);


  function pfFamilyHtml(r) {
    var m = r.money;
    var h = '<section class="card"><h2 class="pf-h">' + (/^أسرة/.test(r.name) ? "" : "أسرة ") + esc(r.name) + "</h2>" +
      '<p class="pf-sub">' + esc(r.fid) + (r.joined ? " · منضمة منذ " + esc(pfDate(r.joined)) : "") + "</p>" +
      '<div class="pf-kv">' + (r.phone !== undefined ? '<div><span>واتساب ولي الأمر</span><b dir="ltr">' + (r.phone ? '<a href="https://wa.me/' + esc(r.phone) + '" target="_blank" rel="noopener">+' + esc(r.phone) + "</a>" : "—") + "</b></div>" : "") +
      "<div><span>عدد الطلاب</span><b>" + r.kids.filter(function (k) { return k.active; }).length + (r.kids.some(function (k) { return !k.active; }) ? ' <small class="note">+ ' + r.kids.filter(function (k) { return !k.active; }).length + " موقوف</small>" : "") + "</b></div>" +
      (m ? "<div><span>الفاتورة" + (m.month ? " · " + esc(m.month) : "") + "</span><b>" + pmoney(m.invoice, m.usd) + "</b></div>" +
        "<div><span>المدفوع</span><b>" + pmoney(m.paid, m.usd) + "</b></div>" +
        "<div><span>المتبقي على الأسرة</span><b>" + pmoney(m.remaining, m.usd) + "</b></div>" +
        "<div><span>آخر دفعة</span><b>" + (m.lastPay ? pmoney(m.lastPay.amount, m.usd) + ' <small class="note">' + esc(m.lastPay.date || "") + "</small>" : "—") + "</b></div>" : "") +
      "</div>" + (r.moneyError ? '<p class="note">⚠ تعذّر جلب الأرقام المالية: ' + esc(r.moneyError) + "</p>" : "") + "</section>";
    var fz = r.kids.length && pfZAllowed() ? '<div class="actions"><button type="button" class="primary small" data-pf-z>' +
      (r.kids.some(function (k) { return !k.active; }) ? "إعادة تفعيل الطلاب الموقوفين أو إلغاء إيقافهم" : "إلغاء إيقاف معلّق لطلاب الأسرة") + "</button></div>" : "";
    var fset = (r.canEdit ? '<div class="pf-sg" data-fam-grp="edit"><h4>بيانات الأسرة</h4><div data-fam-slot="edit"></div></div>' : "") +
      '<div class="pf-sg" data-fam-grp="pay"><h4>الدفعات</h4><div data-fam-slot="pay"></div></div>' +
      pfSetGroup("الباقة والرسوم", r.canEditPackage ? pfPackageForm(r, true, true) : "") +
      pfSetGroup("الإضافة", r.canRegister ? '<div class="actions"><button type="button" class="ghost small" data-pf-stu-panel>إضافة طالب إلى الأسرة</button></div>' : "") +
      pfSetGroup("الحالة", fz + (r.canStop ? pfStopForm("family", r.fid, r.name) : ""));
    h = h.replace(/<\/section>$/, '<div class="pf-set"><h3 class="pf-set-h">إعدادات الأسرة</h3>' + fset + "</div></section>");
    h += '<section class="card"><h3>طلاب الأسرة</h3>' + r.kids.map(function (k) {
      return '<div class="pf-kid">' + pfStu(k.code, k.name) + ' <span class="note">· ' + esc(pfAge(k.age)) + "</span>" + (k.active ? "" : ' <span class="mr-pill back">موقوف</span>') +
        (k.courses.length ? k.courses.map(function (c) { return pfCourse(c); }).join("") : '<div class="note">' + (k.active ? "لا معلم مسجّل له الآن." : k.last ? "كان لدى " + esc(k.last) + "." : "") + "</div>") + "</div>";
    }).join("") + "</section>";
    return h + pfRecordPanels(r);
  }
  function pfBindFamily(inn, r, seq) {
    var card = inn.querySelector(".card"), m = r.money;
    if (r.canEdit) {
      (card.querySelector('[data-fam-slot="edit"]') || card).insertAdjacentHTML("beforeend", '<details><summary>تعديل بيانات الأسرة</summary><form class="pf-family-edit">' +
        '<div class="field"><label for="pfFamilyName">اسم ولي الأمر</label><input id="pfFamilyName" name="parent" required maxlength="150" value="' + esc(r.name) + '"></div>' +
        (r.phone === undefined ? "" : '<div class="field"><label for="pfFamilyPhone">رقم واتساب ولي الأمر</label><input id="pfFamilyPhone" name="phone" type="tel" dir="ltr" value="' + esc(r.phone ? "+" + r.phone : "") + '"></div>') +
        '<div class="actions"><button class="primary">حفظ البيانات</button></div><p class="note" role="status"></p></form></details>');
      var edit = card.querySelector(".pf-family-edit");
      edit.onsubmit = function (e) {
        e.preventDefault();
        var payload = { fid: r.fid, name: edit.elements.parent.value };
        var phone = edit.elements.phone;
        if (phone && phone.value.trim() !== phone.defaultValue) payload.phone = phone.value;
        save(edit, "pfFamilySave", payload);
      };
    }
    if (m && r.payment && r.payment.methods.length) {
      var months = r.payment.months.slice();
      if (m.month && months.indexOf(m.month) === -1) months.unshift(m.month);
      var options = function (values, selected) {
        return values.map(function (value) { return '<option' + (value === selected ? ' selected' : '') + '>' + esc(value) + '</option>'; }).join("");
      };
      (card.querySelector('[data-fam-slot="pay"]') || card).insertAdjacentHTML("beforeend", '<div class="actions"><button type="button" class="primary small" data-pf-payment>إضافة دفعة</button>' +
        (m.month && m.remaining > 0 ? '<button type="button" class="ghost" data-pf-payment="full">تسجيل سداد المتبقي</button>' : '') +
        '</div><form class="pf-family-pay" hidden><div class="row2">' +
        '<div class="field"><label for="pfPayAmount">المبلغ (' + (m.usd ? 'دولار' : 'جنيه') + ')</label><input id="pfPayAmount" name="amount" type="number" min="0.01" step="any" required></div>' +
        '<div class="field"><label for="pfPayMonth">الشهر</label><select id="pfPayMonth" name="month" required>' + options(months, m.month) + '</select></div></div>' +
        '<div class="row2"><div class="field"><label for="pfPayDate">تاريخ الدفع</label><input id="pfPayDate" name="date" type="date" required value="' + cairoKey() + '" max="' + cairoKey() + '"></div>' +
        '<div class="field"><label for="pfPayMethod">طريقة الدفع</label><select id="pfPayMethod" name="method" required>' + options(r.payment.methods) + '</select></div></div>' +
        '<div class="field"><label for="pfPayNotes">الملاحظات</label><input id="pfPayNotes" name="notes" maxlength="500"></div>' +
        '<div class="actions"><button class="primary">تأكيد تسجيل الدفعة</button></div><p class="note" role="status"></p></form>');
      var form = card.querySelector(".pf-family-pay"), fields = form.elements, full = false, key = "", token = "";
      card.querySelectorAll("[data-pf-payment]").forEach(function (b) {
        b.onclick = function () {
          if (form.querySelector("button").disabled) return;
          full = b.getAttribute("data-pf-payment") === "full";
          form.hidden = false;
          fields.amount.value = full ? m.remaining : "";
          fields.amount.readOnly = full;
          fields.month.value = m.month || months[0] || "";
          fields.month.disabled = full;
          (full ? fields.method : fields.amount).focus();
        };
      });
      form.onsubmit = function (e) {
        e.preventDefault();
        var amount = Number(fields.amount.value), month = fields.month.value;
        if (!gaOk("هل تريد تسجيل دفعة بقيمة " + pmoney(amount, m.usd) + " عن " + month + "؟")) return;
        var data = { familyId: r.fid, amount: amount, month: month, date: fields.date.value, method: fields.method.value, notes: fields.notes.value, full: full };
        var next = JSON.stringify(data);
        if (next !== key) { key = next; token = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10); }
        data.payToken = token;
        save(form, "pfFamilyPay", data);
      };
    }
    if (r.canReadPayments) {
      card.insertAdjacentHTML("afterend", '<section class="card"><details class="pf-family-history"><summary>سجل المدفوعات</summary><div class="note" role="status"></div></details></section>');
      var history = inn.querySelector(".pf-family-history"), loaded = false;
      history.addEventListener("toggle", function () {
        if (!history.open || loaded) return;
        loaded = true;
        var list = history.querySelector("[role=status]");
        list.textContent = "جارٍ تحميل سجل المدفوعات…";
        api("pfFamilyPayments", { fid: r.fid }).then(function (data) {
          list.innerHTML = data.payments.map(function (p) {
            return '<div class="inv-family-row"><span class="inv-fname">' + esc(/^\d{4}-\d{2}-\d{2}$/.test(p.date) ? pfDate(p.date) : p.date || "—") + ' · ' + esc(p.month) +
              (p.method ? ' · ' + esc(p.method) : '') + (p.notes ? '<br><small>' + esc(p.notes) + '</small>' : '') +
              '</span><b>' + (m ? pmoney(p.amount, m.usd) : numf(p.amount, 2)) + '</b></div>';
          }).join("") || "لا توجد دفعات مسجّلة.";
        }).catch(function (err) { loaded = false; list.textContent = "⚠ " + err.message; });
      });
    }
    function save(form, action, data) {
      var button = form.querySelector("button"), message = form.querySelector("[role=status]");
      if (button.disabled) return;
      button.disabled = true;
      message.textContent = "جارٍ الحفظ…";
      api(action, data).then(function () {
        if (seq !== PF_SEQ) return;
        pfOpen("f", r.fid, true);
        showMsg("✓ حُفظت البيانات.", true);
      }).catch(function (err) {
        message.textContent = "⚠ " + err.message;
        button.disabled = false;
      });
    }
    card.querySelectorAll("[data-fam-grp]").forEach(function (g) { if (!g.querySelector("[data-fam-slot]").children.length) g.remove(); });
  }
  function pfTeacherField(label, value) {
    return "<div><span>" + esc(label) + "</span><b>" + (value || "—") + "</b></div>";
  }
  // الصور العامة المرتبطة بالأسماء في صفحة «من نحن» على موقع غراس.
  var PF_SITE_PHOTOS = {
    "محمد يحيى الحسيني": "teacher-mohamed-yahya-pattern-p2",
    "عبد التواب عصام": "teacher-abdeltawab-pattern-p2",
    "أحمد سلطان": "teacher-ahmed-soltan-pattern-p2",
    "يوسف حماد": "teacher-youssef-hammad-p2",
    "أحمد سامح": "teacher-ahmed-sameh-p2",
    "سارة زيدان": "teacher-avatar-sara-zidan-v4",
    "تسنيم شاهين": "teacher-avatar-tasneem-shahin-v4",
    "ندى بيومي": "teacher-avatar-nada-bayoumi-v4",
    "حبيبة عثمان": "teacher-avatar-habiba-othman-v4",
    "هاجر عبد الكريم": "teacher-avatar-hagar-abdelkarim-v4",
    "فاطمة حازم": "teacher-avatar-fatma-hazem-v4",
    "مريم العفيفي": "teacher-avatar-mariam-elafifi-v4",
    "مريم خالد زكي": "teacher-avatar-mariam-khaled-v4",
    "مريم خالد": "teacher-avatar-mariam-khaled-v4"
  };
  function pfSitePhoto(name) {
    var key = String(name || "").trim().replace(/^(?:[أا]\s*[.٫/]\s*|الأستاذ(?:ة)?\s+)/, "").replace(/\s+/g, " ");
    return Object.prototype.hasOwnProperty.call(PF_SITE_PHOTOS, key)
      ? (window.PORTAL_SITE || "https://ghiras-adab.com") + "/wp-content/uploads/2026/10/" + PF_SITE_PHOTOS[key] + "-300x300.webp" : "";
  }
  function canSearchAvailability() {
    return isSession() && ["admin", "sub", "cs"].indexOf(ROLE) >= 0 && canG("evals");
  }

  function availabilitySelection(days, teacher, date) {
    var pick = days.availabilityPick;
    if (pick && pick.teacher === teacher && days.value === pick.label && (date === null || date === pick.start.slice(0, 10)))
      return { start: pick.start, second: pick.second, minutes: pick.minutes, repeat: pick.repeat };
  }

  function openAvailability(teacher, evalId, useSlot) {
    var dialog = document.createElement("dialog");
    dialog.className = "card";
    dialog.style.cssText = "width:min(92vw,650px);max-height:85vh;overflow:auto;color:inherit";
    dialog.setAttribute("dir", "rtl");
    dialog.setAttribute("aria-label", "البحث عن موعد متاح");
    dialog.innerHTML = '<div class="min-row" style="justify-content:space-between"><h2>البحث عن موعد متاح</h2>' +
      '<button type="button" class="ghost small av-close">إغلاق</button></div><p class="note av-status" role="status">جارٍ تحميل أسماء المعلمين…</p>';
    document.body.appendChild(dialog);
    dialog.addEventListener("close", function () { dialog.remove(); });
    dialog.querySelector(".av-close").onclick = function () { dialog.close(); };
    dialog.showModal();
    var status = dialog.querySelector(".av-status");
    api("teacherAvailability", { directory: true, evalId: evalId }).then(function (directory) {
      if (!dialog.open) return;
      status.textContent = "";
      status.insertAdjacentHTML("beforebegin", '<form class="av-form"><p class="note">مسار التقييم: ' + esc(directory.category) + '</p>' +
        '<label class="field">طريقة البحث<select name="mode" class="date-sel"><option value="teacher">بالمعلّم</option><option value="start">بالموعد</option></select></label>' +
        '<label class="field av-by-teacher">المعلّم<select name="teacher" class="date-sel"><option value="">اختر معلّمًا</option>' +
        directory.teachers.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join("") + '</select></label>' +
        '<label class="field av-by-start" hidden><span class="av-first-label">التاريخ والساعة</span> (' + esc(directory.tz) + ')<input name="start" type="datetime-local"></label>' +
        '<label class="field av-second" hidden>أول تاريخ للمجلس الأسبوعي الثاني وساعته<input name="second" type="datetime-local"></label>' +
        '<div class="row2"><label class="field">مدة المجلس بالدقائق<input name="minutes" type="number" min="15" max="180" value="30" required></label>' +
        '<label class="field">تكرار المجلس<select name="repeat" class="date-sel"><option value="once">مرة واحدة</option>' +
        '<option value="weekly" selected>مرة أسبوعيًا</option><option value="twice">مرتين أسبوعيًا</option></select></label></div>' +
        '<button type="submit" class="primary">بحث</button></form>');
      var form = dialog.querySelector("form"), fields = form.elements, results = document.createElement("div");
      status.after(results);
      fields.teacher.value = teacher || "";
      fields.mode.value = fields.teacher.value ? "teacher" : "start";
      function syncMode() {
        var byTeacher = fields.mode.value === "teacher", twice = fields.repeat.value === "twice";
        form.querySelector(".av-by-teacher").hidden = !byTeacher;
        form.querySelector(".av-by-start").hidden = byTeacher && !twice;
        form.querySelector(".av-first-label").textContent = fields.repeat.value === "once" ? "التاريخ والساعة" : "تاريخ بدء المجلس الأسبوعي وساعته";
        form.querySelector(".av-second").hidden = !twice;
        fields.teacher.required = byTeacher;
        fields.start.required = !byTeacher || twice;
        fields.second.required = twice;
      }
      syncMode();
      var requestId = 0;
      form.oninput = function () { requestId++; results.replaceChildren(); status.textContent = ""; };
      fields.mode.onchange = syncMode;
      fields.repeat.onchange = syncMode;
      form.onsubmit = function (e) {
        e.preventDefault();
        var n = ++requestId, byTeacher = fields.mode.value === "teacher";
        var repeat = fields.repeat.value;
        var params = { evalId: evalId, teacher: byTeacher ? fields.teacher.value : "", start: !byTeacher || repeat === "twice" ? fields.start.value : "",
          minutes: Number(fields.minutes.value), repeat: repeat };
        if (repeat === "twice") params.second = fields.second.value;
        status.textContent = "جارٍ التحقق من المواعيد…";
        results.replaceChildren();
        api("teacherAvailability", params).then(function (r) {
          if (!dialog.open || requestId !== n) return;
          status.textContent = (r.total ? "عدد النتائج: " + r.total + (r.total > r.slots.length ? "، يُعرض أول " + r.slots.length : "") : "لا توجد مواعيد مطابقة في البيانات المزامنة.") +
            " آخر مزامنة: " + r.synced + (r.checkedThrough ? " · تم التحقق حتى " + r.checkedThrough : "") +
            (r.unverified ? " · تعذّر التحقق من تقويم " + r.unverified + " من المعلّمين." : "");
          r.slots.forEach(function (slot) {
            var row = document.createElement("div");
            row.className = "min-row";
            row.style.cssText = "justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:8px";
            var label = document.createElement("span");
            label.textContent = slot.teacher + " · " + slot.day + " " + slot.start.slice(0, 10) + " · " + slot.time + " – " + slot.end +
              (r.second ? "، و" + r.second.day + " " + r.second.start.slice(0, 10) + " · " + r.second.time + " – " + r.second.end : "");
            row.appendChild(label);
            if (useSlot) {
              var pick = document.createElement("button");
              pick.type = "button";
              pick.className = "ghost small";
              pick.textContent = "استخدام هذا الموعد";
              pick.onclick = function () {
                if (useSlot(slot, params.minutes, r.second, repeat)) dialog.close();
                else status.textContent = "هذا المعلّم ليس ضمن خيارات الإسناد في النموذج الحالي.";
              };
              row.appendChild(pick);
            }
            results.appendChild(row);
          });
        }).catch(function (err) { if (dialog.open && requestId === n) status.textContent = err.message; });
      };
    }).catch(function (err) { status.textContent = err.message; });
  }

  function searchAvailabilityForEvaluation(item, form) {
    var teacher = form.querySelector(".rf-teacher"), days = form.querySelector(".rf-days");
    var date = form.querySelector(".rf-start"), firstDays = form.querySelector(".rf-pdays");
    openAvailability(teacher.value, item.dataset.id, function (slot, minutes, second, repeat) {
      if (!days.isConnected || !Array.from(teacher.options).some(function (o) { return o.value === slot.teacher; })) return false;
      teacher.value = slot.teacher;
      var timeLabel = function (item) {
        var hour = Number(item.time.slice(0, 2));
        return item.day + " " + (hour % 12 || 12) + item.time.slice(2) + (hour < 12 ? "ص" : "م");
      };
      var label = timeLabel(slot) + (second ? " و" + timeLabel(second) : "");
      if (repeat === "once") label = slot.start.slice(0, 10) + " — " + label + " (مرة واحدة)";
      days.value = label;
      if (date) date.value = slot.start.slice(0, 10);
      firstDays.value = repeat === "once" ? "" : slot.day + (second ? " و" + second.day : "");
      days.availabilityPick = { teacher: slot.teacher, start: slot.start, second: second && second.start, minutes: minutes, label: label, repeat: repeat };
      [teacher, days, date, firstDays].filter(Boolean).forEach(function (el) {
        el.dispatchEvent(new Event(el === teacher ? "change" : "input", { bubbles: true }));
      });
      return true;
    });
  }

  function pfTeacherHtml(r) {
    var d = r.details, photo = "";
    try {
      var url = new URL(d.photo || pfSitePhoto(d.name) || pfSitePhoto(r.teacher));
      if (url.protocol === "https:" && !url.username && !url.password)
        photo = '<img class="pf-teacher-photo" src="' + esc(url.href) + '" alt="صورة ' + esc(d.name) + '" referrerpolicy="no-referrer">';
    } catch (e) {}
    var h = '<section class="card"><header class="pf-teacher-head"><div class="pf-teacher-avatar">' + photo +
      '<span' + (photo ? ' hidden' : '') + ' aria-hidden="true">' + esc(d.name.split(/\s+/).map(function (n) { return n[0]; }).slice(0, 2).join("")) +
      '</span></div><div><h2 class="pf-h">' + esc(d.name) + '</h2><p class="pf-sub">' +
      (r.onLeave ? "في إجازة" : r.active ? "معلم نشط" : "معلم غير نشط") + '</p>' +
      (ROLE === "admin" ? '<button type="button" class="ghost small" data-pft-sched="' + esc(r.teacher) + '" style="margin-top:8px">فتح جدول المعلم ←</button>' : "") +
      '</div></header><div class="pf-kv">' +
      pfTeacherField("السن", d.age === null ? "" : esc(d.age + " سنة")) +
      pfTeacherField("المؤهل", esc(d.qualification)) + pfTeacherField("الانضمام إلى غراس", esc(pfDate(d.joined))) +
      pfTeacherField("رقم الهاتف", d.phone && '<bdi dir="ltr">' + esc(d.phone) + '</bdi>') +
      pfTeacherField("البريد الإلكتروني", d.email && '<bdi dir="ltr">' + esc(d.email) + '</bdi>') + "</div>";
    if (r.editable) {
      var fields = [["name", "الاسم الكامل", "text", 150], ["birth", "تاريخ الميلاد", "date"], ["qualification", "المؤهل", "text", 250],
        ["joined", "تاريخ الانضمام", "date"], ["photo", "رابط الصورة (HTTPS)", "url", 2000], ["phone", "رقم الهاتف", "tel", 32], ["email", "البريد الإلكتروني", "email", 254]];
      h += '<details class="pf-teacher-edit"><summary class="link-btn">تعديل البيانات</summary><form class="pf-teacher-form"><div class="pf-teacher-fields">' +
        fields.map(function (f) {
          return '<label class="field"><span>' + esc(f[1]) + '</span><input name="' + f[0] + '" type="' + f[2] +
            '" value="' + esc(d[f[0]]) + '"' + (f[3] ? ' maxlength="' + f[3] + '"' : "") + (f[0] === "name" ? " required" : "") + '></label>';
        }).join("") + '</div><button class="primary" type="submit">حفظ البيانات</button><p class="note" role="status" data-pft-status></p></form></details>';
    }
    h += '</section>' + pfTeacherCouncilsHtml(r) + '<section class="card"><h3>الطلاب الحاليون (' + r.students.length + ')</h3>' +
      (r.students.length ? '<ul class="pf-teacher-students">' + r.students.map(function (st) {
        return "<li>" + pfStu(st.code, st.name) + ' <small class="note">' + esc(st.code) + "</small></li>";
      }).join("") + "</ul>" : '<p class="note">لا يوجد طلاب نشطون مسجّلون لهذا المعلم.</p>') +
      '</section><section class="card"><h3>ملخص الأداء · ' + esc(r.month) + '</h3><div data-pft-stats class="note" aria-live="polite">جارٍ تحميل الملخص…</div></section>';
    return h;
  }
  document.head.insertAdjacentHTML("beforeend", "<style>.pf-cn summary{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;text-align:start;width:100%}.pf-cn summary b{font-size:14.5px}.pf-cn-m{flex:1 1 100%;font-weight:400;color:var(--ink)}.pf-cn-d{font-size:12.5px;font-weight:400;color:var(--muted)}.pf-cn-w{font-size:12px;font-weight:700;color:#8a5a00;background:#fff3cd;border-radius:999px;padding:1px 8px}</style>");
  function pfTeacherCouncilsHtml(r) {
    if (!r.councils) return "";
    return '<section class="card"><h3>المجالس · ' + esc(r.month) + '</h3>' +
      (r.councilsError ? '<p class="note">' + esc(r.councilsError) + '</p>' : [false, true].map(function (group) {
        var units = r.councils.filter(function (unit) { return unit.group === group; });
        return '<h4>' + (group ? "المجموعات" : "المجالس الفردية") + ' (' + units.length + ')</h4>' + (units.length ? units.map(function (unit) {
          var title = unit.cat || (group ? "مجموعة" : "مجلس فردي");
          var names = unit.members.map(function (m) { return m.name; }).filter(Boolean);
          var warns = [];
          if (group && names.length === 1) warns.push("مجموعة بعضو واحد");
          if (/^[\d\s.]*$/.test(String(unit.cat || "")) && unit.cat) warns.push("تحقق من الفئة");
          return '<article class="pf-kid pf-cn"><details><summary class="link-btn"><b>' + esc(title) + '</b>' +
            (names.length ? '<span class="pf-cn-m">' + esc(names.join("، ")) + '</span>' : "") +
            '<span class="pf-cn-d">' + (unit.days ? esc(unit.days) : "بلا موعد مسجّل") + (group ? " · " + names.length + " طلاب" : "") + '</span>' +
            warns.map(function (w) { return '<span class="pf-cn-w">⚠ ' + w + "</span>"; }).join("") + '</summary>' +
            '<dl class="kv"><dt>نوع المجلس</dt><dd>' + (group ? "جماعي" : "فردي") +
            '</dd><dt>الموعد المسجّل</dt><dd>' + esc(unit.days || "غير مسجّل") + '</dd>' +
            (unit.rate !== undefined ? '<dt>أجر المعلم للساعة</dt><dd>' + esc(unit.rate === "" ? "غير مسجّل" : unit.rate) + '</dd>' : '') +
            '</dl>' +
            '<ul>' + unit.members.map(function (member) {
              var attr = ' data-code="' + esc(member.code) + '" data-column="' + esc(member.column) + '" data-month="' +
                esc(unit.month) + '" data-group="' + esc(unit.groupKey) + '"';
              return '<li>' + pfStu(member.code, member.name) +
                (group && r.canSplitCouncil && member.canSplit ? ' <button type="button" class="link-btn" data-pf-council-split' + attr + '>تحويل إلى فردي</button>' : '') +
                (group && r.canStopMember ? ' <button type="button" class="link-btn btn-danger" data-pf-council-stop' + attr + '>إيقاف من هذه المجموعة</button>' : '') + '</li>';
            }).join("") + '</ul>' + (r.canEditLesson ? pfLessonForm(unit, unit.code) : '') +
            (group ? pfGroupTransferForm(r, unit) : "") +
            '<p class="note" data-pf-council-status role="status"></p></details></article>';
        }).join("") : '<p class="note">لا توجد مجالس.</p>');
      }).join("")) + '</section>';
  }
  function pfGroupTransferForm(profile, unit) {
    if (!profile.groupTransferTeachers || !profile.groupTransferTeachers.length || unit.members.length < 2) return "";
    var group = { from: profile.teacher, month: unit.month, column: unit.column, groupKey: unit.groupKey,
      members: unit.members.map(function (member) { return member.code; }) };
    return '<details><summary class="link-btn">نقل المجموعة كاملة</summary><form data-pf-group-transfer="' +
      esc(JSON.stringify(group)) + '"><label>المعلم الجديد <select name="teacher" required><option value="">اختر المعلم</option>' +
      profile.groupTransferTeachers.map(function (name) { return '<option value="' + esc(name) + '">' + esc(name) + '</option>'; }).join("") +
      '</select></label><label>تاريخ النقل <input name="date" type="date" required min="' +
      esc(profile.groupTransferDate) + '" value="' + esc(profile.groupTransferDate) + '"></label>' +
      '<p class="note">تنتقل المجموعة بأعضائها وموعدها المسجّل. تبقى المجالس المسجّلة لدى المعلم السابق.</p>' +
      '<button type="submit" class="primary small">نقل المجموعة</button><p class="note" role="status"></p></form></details>';
  }
  function pfBindTeacher(inn, r, seq) {
    pfBindEdits(inn, "t", r, seq);
    inn.querySelectorAll("[data-pf-group-transfer]").forEach(function (form) {
      form.onsubmit = function (event) {
        event.preventDefault();
        var button = form.querySelector("button"), status = form.querySelector("[role=status]");
        if (button.disabled) return;
        var target = form.elements.teacher.value, date = form.elements.date.value;
        var group = JSON.parse(form.dataset.pfGroupTransfer);
        if (!gaOk("هل تريد نقل المجموعة كاملة (" + group.members.length + ") إلى " + target + " بدءًا من " + date + "؟")) return;
        var key = target + "|" + date;
        if (form.transferKey !== key) { form.transferKey = key; form.transferToken = stTok(); }
        button.disabled = true;
        status.textContent = "جارٍ نقل المجموعة…";
        api("pfTransferGroup", Object.assign({}, group, { to: target, date: date, changeToken: form.transferToken })).then(function (result) {
          if (seq === PF_SEQ) pfOpen("t", r.teacher, true, [result.message].concat(result.warnings || []).join("\n"));
        }).catch(function (error) {
          status.textContent = error.message;
          button.disabled = false;
        });
      };
    });
    inn.querySelectorAll("[data-pf-council-split], [data-pf-council-stop]").forEach(function (button) {
      var token = stTok();
      button.onclick = function () {
        var data = button.dataset;
        if (button.hasAttribute("data-pf-council-split")) return pfStuOpen(inn, "s", data.code, r.teacher, { column: data.column, month: data.month, groupKey: data.group });
        if (!gaOk("هل تريد إيقاف الطالب من هذه المجموعة ابتداءً من الشهر القادم؟")) return;
        var status = button.closest("article").querySelector("[data-pf-council-status]");
        button.disabled = true;
        status.textContent = "جارٍ تسجيل الإيقاف…";
        api("pfStopCouncilMember", { code: data.code, teacher: r.teacher, column: data.column, month: data.month,
          groupKey: data.group, stopToken: token }).then(function (result) {
          status.textContent = result.message + (result.warnings && result.warnings.length ? " — " + result.warnings.join("، ") : "");
        }).catch(function (err) { status.textContent = err.message; button.disabled = false; });
      };
    });
    var photo = inn.querySelector(".pf-teacher-photo");
    function hidePhoto() { if (photo.nextElementSibling) photo.nextElementSibling.hidden = false; photo.remove(); }
    if (photo) {
      photo.addEventListener("error", hidePhoto, { once: true });
      if (photo.complete && !photo.naturalWidth) hidePhoto();
    }
    var stats = inn.querySelector("[data-pft-stats]");
    api("pfTeacherStats", { teacher: r.teacher }).then(function (s) {
      if (seq !== PF_SEQ) return;
      stats.innerHTML = s.available ? '<div class="pf-kv">' + pfTeacherField("المجالس", numf(s.sessions)) +
        pfTeacherField("ساعات التدريس", numf(s.hours, 1)) + pfTeacherField("التقييمات", numf(s.evaluations)) +
        '</div><small class="note">' + esc(s.month) + '</small>' : "ملخص الأداء غير متاح لهذا الشهر.";
    }).catch(function () {
      if (seq === PF_SEQ) stats.textContent = "تعذّر تحميل ملخص الأداء.";
    });
    var form = inn.querySelector(".pf-teacher-form");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var button = form.querySelector('[type="submit"]'), status = form.querySelector("[data-pft-status]"), details = {};
      if (button.disabled) return;
      new FormData(form).forEach(function (v, k) { details[k] = v; });
      button.disabled = true;
      status.textContent = "جارٍ الحفظ…";
      api("pfTeacherSave", { teacher: r.teacher, details: details }).then(function () {
        if (seq === PF_SEQ) pfOpen("t", r.teacher, true, "حُفظت بيانات المعلم.");
      }).catch(function (x) {
        if (seq !== PF_SEQ) return;
        button.disabled = false;
        status.textContent = x.message;
      });
    });
  }
  // نتائج الطلاب والأسر أعلى البحث في الأرشيف (والبحث العلوي يمر عليه)
  function pfFindHits(q, isCurrent) {
    if (ROLE === "teacher") return;
    var box = $("pfHits");
    if (!box) { $("aResults").insertAdjacentHTML("beforebegin", '<div id="pfHits"></div>'); box = $("pfHits"); }
    box.innerHTML = "";
    api("pfFind", { q: q }).then(function (r) {
      if (!isCurrent()) return;
      var s = r.students.map(function (x) { return '<span class="pf-hit">' + pfStu(x.code, x.name) + ' <small class="note">' + esc(x.code) + (x.active ? "" : " · موقوف") + "</small></span>"; }).join("");
      var f = r.families.map(function (x) { return '<span class="pf-hit">أسرة ' + pfFam(x.fid, x.name) + ' <small class="note">' + esc(x.fid) + "</small></span>"; }).join("");
      box.innerHTML = s || f ? (s ? '<div class="note" style="margin-top:6px"><b>الطلاب:</b></div>' + s : "") + (f ? '<div class="note" style="margin-top:6px"><b>الأسر:</b></div>' + f : "") : "";
    }).catch(function () {});
  }

  // قائمة نتائج تنزل تحت البحث العلوي للمدير: طلاب وأسر ومعلمون بنقرة واحدة، وآخرها بحث في تقارير المجالس
  (function globalSearchMenu() {
    var input = $("gSearch"); if (!input) return;
    var menu = document.createElement("div"); menu.id = "gsMenu"; menu.hidden = true; menu.setAttribute("role", "listbox");
    document.body.appendChild(menu);
    var st = document.createElement("style");
    st.textContent = "#gsMenu{position:fixed;z-index:60;background:var(--card,#fff);color:var(--ink,#222);border:1px solid var(--line,#ddd);border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.18);max-height:70vh;overflow:auto;padding:6px}" +
      "#gsMenu .gs-h{font-size:12px;color:var(--muted,#777);margin:6px 8px 2px}#gsMenu .gs-i{display:flex;align-items:center;gap:8px;width:100%;text-align:right;background:none;border:0;border-radius:8px;padding:8px;font:inherit;font-size:14px;color:inherit;cursor:pointer}" +
      "#gsMenu .gs-i:hover,#gsMenu .gs-i:focus{background:rgba(46,125,50,.12);outline:0}#gsMenu .gs-i small{color:var(--muted,#777);margin-inline-start:auto}#gsMenu .gs-n{padding:8px;font-size:13px;color:var(--muted,#777)}";
    document.head.appendChild(st);
    var timer = 0, rev = 0, names = null;
    function place() {
      var r = input.getBoundingClientRect(), w = Math.max(r.width, 280);
      menu.style.width = Math.min(w, window.innerWidth - 16) + "px";
      menu.style.top = (r.bottom + 6) + "px";
      menu.style.left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)) + "px";
    }
    function hide() { menu.hidden = true; rev++; }
    function norm(x) { return String(x || "").replace(/[\u064B-\u065F\u0670]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").toLowerCase(); }
    function teachers() {
      if (names) return Promise.resolve(names);
      // الاسم الثنائي إن وُجد، وإلا اسم المعلم كما في عمود «المعلمون» الأول: فلا يغيب معلم بلا اسم ثنائي عن البحث
      return api("pfNames", {}).catch(function () { return {}; }).then(function (r) {
        var m = {}; Object.keys(r.names || {}).forEach(function (k) { m[k] = r.names[k]; });
        ((AD && AD.teachers) || []).forEach(function (t) { if (t && t.name && !m[t.name]) m[t.name] = ""; });
        names = m; return m;
      });
    }
    function item(attr, id, label, small) { return '<button type="button" class="gs-i" role="option" ' + attr + '="' + esc(id) + '"><span>' + esc(label) + "</span>" + (small ? "<small>" + esc(small) + "</small>" : "") + "</button>"; }
    function run() {
      var q = input.value.trim(), my = ++rev;
      if (q.length < 2) { menu.hidden = true; return; }
      menu.innerHTML = '<div class="gs-n">جارٍ البحث…</div>'; place(); menu.hidden = false;
      Promise.all([api("pfFind", { q: q }).catch(function () { return { students: [], families: [] }; }), teachers()]).then(function (res) {
        if (my !== rev) return;
        var r = res[0], nm = res[1], w = norm(q).split(/\s+/).filter(Boolean);
        var tl = Object.keys(nm).filter(function (k) { var t = norm(k + " " + nm[k]); return w.every(function (x) { return t.indexOf(x) !== -1; }); }).slice(0, 6);
        var html = "";
        if (r.students.length) html += '<div class="gs-h">الطلاب</div>' + r.students.slice(0, 8).map(function (x) { return item("data-pst", x.code, x.name, x.code + (x.active ? "" : " · موقوف")); }).join("");
        if (r.families.length) html += '<div class="gs-h">الأسر</div>' + r.families.slice(0, 6).map(function (x) { return item("data-pfm", x.fid, "أسرة " + x.name, x.fid); }).join("");
        if (tl.length) html += '<div class="gs-h">المعلمون</div>' + tl.map(function (k) { return item("data-pft", k, nm[k] || k, ""); }).join("");
        if (!html) html = '<div class="gs-n">لا طالب ولا أسرة ولا معلم بهذا الاسم.</div>';
        html += '<div class="gs-h">وفي التقارير</div><button type="button" class="gs-i" data-gs-arch="1">ابحث في تقارير المجالس عن «' + esc(q) + "»</button>";
        menu.innerHTML = html; place();
      });
    }
    input.addEventListener("input", function (e) { if (e.isComposing) return; clearTimeout(timer); timer = setTimeout(run, 250); });
    input.addEventListener("compositionend", function () { clearTimeout(timer); timer = setTimeout(run, 250); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" && !menu.hidden) { var f = menu.querySelector(".gs-i"); if (f) { e.preventDefault(); f.focus(); } }
      else if (e.key === "Escape") { hide(); }
      else if (e.key === "Enter") { clearTimeout(timer); hide(); }
    });
    menu.addEventListener("keydown", function (e) {
      var all = [].slice.call(menu.querySelectorAll(".gs-i")), i = all.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); (all[i + 1] || all[0]).focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (i <= 0) input.focus(); else all[i - 1].focus(); }
      else if (e.key === "Escape") { hide(); input.focus(); }
    });
    menu.addEventListener("click", function (e) {
      var a = e.target.closest("[data-gs-arch]");
      if (a) { hide(); input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); return; }
      if (e.target.closest(".gs-i")) { hide(); input.value = ""; }
    });
    document.addEventListener("click", function (e) { if (!menu.hidden && e.target !== input && !menu.contains(e.target)) hide(); });
    window.addEventListener("resize", function () { if (!menu.hidden) place(); });
    document.addEventListener("keydown", function (e) {
      if ((e.key === "/" || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey))) && input.offsetParent) {
        var t = e.target, tag = t && t.tagName;
        if (e.key === "/" && (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable))) return;
        e.preventDefault(); input.focus(); input.select();
      }
    });
  })();

  // ---------- PDF تقرير الشهر كاملًا عند المعلم (بعد اعتماد الإدارة) ----------
  function pfTeacherFull() {
    var n = (typeof D !== "undefined" && D && D.teacher) || "";
    return api("pfNames", {}).then(function (r) { return (r.names || {})[n] || n; }, function () { return n; });
  }
  function mrTeacherPdf(R, btn) {
    var old = btn.textContent; btn.disabled = true; btn.textContent = "جارٍ إنشاء الملف…";
    pfTeacherFull().then(function (full) {
      var docs = [];
      R.units.forEach(function (u) {
        u.members.forEach(function (m) {
          docs.push(mrFamDoc({ month: R.month, from: R.from, to: R.to, name: full, units: [{ teacher: full, kind: councilReportKind(u.cat), group: u.members.length > 1, ses: u.ses, members: [m] }] }).replace(' id="mrDoc"', ""));
        });
      });
      if (!docs.length) throw new Error("لا طلاب في هذا التقرير.");
      var holder = document.createElement("div"); holder.style.cssText = "position:fixed;left:-10000px;top:0;width:794px";
      holder.innerHTML = docs.join(""); document.body.appendChild(holder);
      var els = [].slice.call(holder.children);
      return mrPdfMulti(els).then(function (blob) {
        holder.remove();
        var name = ("تقارير " + R.month + " - " + full).replace(/[\\/:*?"<>|]/g, "") + ".pdf";
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
        showMsg("✓ نزل ملف تقارير " + R.month + " (" + docs.length + " " + (docs.length === 1 ? "طالب" : docs.length === 2 ? "طالبان" : docs.length <= 10 ? "طلاب" : "طالبًا") + "، كل طالب في صفحة).", true);
      }, function (x) { holder.remove(); throw x; });
    }).catch(function (x) { showMsg("⚠ تعذّر إنشاء الملف: " + (x && x.message || x), false); }).then(function () { btn.disabled = false; btn.textContent = old; });
  }

  /* ======================= رسائل الإدارة إلى المعلمين (ملف الخادم Messages.gs) ======================= */
  var MSG = null;
  var MSG_TPL = [
    { k: "rec", l: "تذكير بتسجيل المجالس وتقاريرها", s: "تذكير: تسجيل المجالس وكتابة تقاريرها",
      b: "السلام عليكم ورحمة الله {الاسم}،\n\nنرجو تسجيل المجالس الماضية وكتابة تقاريرها في البورتال أولًا بأول، فمهلة تسجيل المجلس اثنتا عشرة ساعة من موعده.\n\nجزاكم الله خيرًا." },
    { k: "hol", l: "تنبيه بعطلة", s: "تنبيه: عطلة رسمية",
      b: "السلام عليكم ورحمة الله {الاسم}،\n\nنحيطكم علمًا بأن يوم (اكتب التاريخ) عطلة رسمية، فلا مجالس فيه، ويُسجَّل في الجدول «عطلة عامة».\n\nجزاكم الله خيرًا." },
    { k: "gen", l: "إعلان عام", s: "إعلان من إدارة غراس الأدب", b: "السلام عليكم ورحمة الله {الاسم}،\n\n(اكتب الإعلان هنا)\n\nجزاكم الله خيرًا." }
  ];
  function msgCount(n) { return n === 1 ? "معلم واحد" : n === 2 ? "معلمَين" : n >= 3 && n <= 10 ? n + " معلمين" : n + " معلمًا"; }
  (function buildMsgTab() {
    var tabs = document.querySelector(".admin-tabs"), after = tabs && (tabs.querySelector('[data-atab="mreports"]') || tabs.querySelector('[data-atab="requests"]'));
    if (!after || !NX) return;
    after.insertAdjacentHTML("afterend", '<button type="button" class="tab" data-atab="messages">رسائل المعلمين</button>');
    $("adminView").insertAdjacentHTML("beforeend", '<div id="aMsg" hidden><section class="card"><h2>رسالة إلى المعلمين</h2>' +
      '<p class="note">تصل بالبريد باسم «غراس الأدب»، ويصل رد المعلم إلى بريد غراس. اكتب {الاسم} ليُوضع مكانها اسم كل معلم.</p><div class="msg" id="msgMsg" hidden></div>' +
      '<div class="field"><label for="msgTpl">قالب</label><select id="msgTpl"><option value="">— بلا قالب —</option>' + MSG_TPL.map(function (x) { return '<option value="' + x.k + '">' + esc(x.l) + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label for="msgSubj">العنوان</label><input id="msgSubj" maxlength="150"></div>' +
      '<div class="field"><label for="msgBody">الرسالة</label><textarea id="msgBody" rows="7" maxlength="5000"></textarea></div>' +
      '<div class="field"><label>المستلمون <span class="note" id="msgCnt"></span></label><div class="actions" style="justify-content:flex-start;flex-wrap:wrap;gap:6px;margin:4px 0 8px">' +
      '<button type="button" class="ghost small" data-msgsel="all">تحديد الكل</button><button type="button" class="ghost small" data-msgsel="none">إلغاء التحديد</button>' +
      '<button type="button" class="ghost small" data-msgsel="late" id="msgLateBtn" hidden>من لم يسجّل منذ يومين</button></div><div id="msgTo" class="msg-to"><div class="loading">جارٍ التحميل…</div></div></div>' +
      '<label class="note" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><input type="checkbox" id="msgBoard" checked> اعرضها أيضًا إعلانًا في رئيسية المعلم بالبورتال لمدة <input id="msgDays" type="number" min="1" max="30" value="7" style="width:64px"> أيام</label>' +
      '<div class="actions" style="justify-content:flex-start;gap:8px;margin-top:12px"><button type="button" class="ghost" id="msgPrev">معاينة</button><button type="button" class="primary" id="msgSend" style="width:auto">إرسال</button></div>' +
      '<div id="msgPreview" hidden></div><p class="note" id="msgQuota"></p></section>' +
      '<section class="card"><h2>الرسائل المرسلة</h2><div id="msgLog"></div></section></div>');
    document.head.insertAdjacentHTML("beforeend", "<style>.msg-to{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,190px),1fr));gap:4px 12px}" +
      ".msg-to label,#aMsg label.note{display:flex;gap:6px;align-items:center;font-weight:400;margin:0;border:0;padding:0;color:var(--ink);font-size:14px}#msgSubj{width:100%;box-sizing:border-box}.msg-pv{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-top:12px;background:var(--bg)}" +
      ".msg-pv .s{font-weight:800;margin-bottom:6px}.msg-log{border-top:1px solid var(--line);padding:10px 0}.msg-log:first-child{border-top:0}.msg-log .b{white-space:pre-wrap;margin:6px 0}" +
      "#tAnn{grid-column:1/-1}#tAnn .ann{border-inline-start:4px solid var(--warn);padding:8px 12px;margin:8px 0;background:var(--bg);border-radius:10px}#tAnn .ann .b{white-space:pre-wrap}</style>");
    var A = $("aMsg");
    $("msgTpl").addEventListener("change", function () {
      var x = MSG_TPL.filter(function (t) { return t.k === this.value; }, this)[0]; if (!x) return;
      var dirty = ($("msgSubj").value.trim() || $("msgBody").value.trim()) && !MSG_TPL.some(function (t) { return t.s === $("msgSubj").value && t.b === $("msgBody").value; });
      if (dirty && !gaOk("سيُستبدل ما كتبته بنص القالب. هل تتابع؟", { prep: (function (sel, v) { return function () { sel.value = v; }; })(this, this.value) })) { this.value = ""; return; }
      $("msgSubj").value = x.s; $("msgBody").value = x.b; $("msgPreview").hidden = true;
    });
    A.addEventListener("change", function (e) { if (e.target.closest("#msgTo")) msgCnt(); });
    A.addEventListener("input", function (e) { if (/^msg(Subj|Body)$/.test(e.target.id)) $("msgPreview").hidden = true; });
    A.addEventListener("click", function (e) {
      var s = e.target.closest("[data-msgsel]");
      if (s) {
        var k = s.getAttribute("data-msgsel"), late = msgLate();
        A.querySelectorAll("#msgTo input").forEach(function (c) { c.checked = k === "all" ? true : k === "none" ? false : late.indexOf(c.getAttribute("data-name")) !== -1; });
        return msgCnt();
      }
      var re = e.target.closest("[data-msgre]");
      if (re) {
        var x = MSG && MSG.log.filter(function (m) { return m.id === re.getAttribute("data-msgre"); })[0]; if (!x) return;
        $("msgTpl").value = ""; $("msgSubj").value = x.subject; $("msgBody").value = x.body;
        A.querySelectorAll("#msgTo input").forEach(function (c) { c.checked = x.names.indexOf(c.getAttribute("data-name")) !== -1; });
        msgCnt(); $("msgPreview").hidden = true; A.scrollIntoView({ behavior: "smooth" });
      }
    });
    $("msgPrev").addEventListener("click", function () { msgShowPreview(); });
    $("msgSend").addEventListener("click", msgSendNow);
  })();
  function msgSay(t, ok) { var m = $("msgMsg"); m.hidden = false; m.className = "msg " + (ok ? "ok" : "err"); m.textContent = t; }
  function msgPicked() { return [].slice.call(document.querySelectorAll("#msgTo input:checked")).map(function (c) { return { email: c.value, name: c.getAttribute("data-name") }; }); }
  function msgCnt() { var n = msgPicked().length; $("msgCnt").textContent = n ? "(" + msgCount(n) + ")" : "(لم يُحدَّد أحد)"; }
  // من لم يسجّل منذ يومين أو أكثر، من أرقام الإحصاءات إن كانت محمّلة
  function msgLate() {
    if (!OV || !OV.teachers || !OV.isCurrent) return [];
    return OV.teachers.filter(function (t) { return t.ok && !t.onLeave && (!t.lastRecord || daysBetween(t.lastRecord, OV.today) >= 2); }).map(function (t) { return t.name; });
  }
  function loadMsgAdmin() {
    if (!$("aMsg")) return;
    secLoad("msg", function () { return api("msgInit", {}); }, function (r) { MSG = r; renderMsg(); }, function (e) { $("msgTo").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
  }
  function renderMsg() {
    var r = MSG, keep = {}, had = document.querySelectorAll("#msgTo input").length;
    document.querySelectorAll("#msgTo input").forEach(function (c) { keep[c.value] = c.checked; });
    $("msgTo").innerHTML = r.teachers.length ? r.teachers.map(function (t) {
      var on = had ? !!keep[t.email] : !t.onLeave;
      return '<label><input type="checkbox" value="' + esc(t.email) + '" data-name="' + esc(t.name) + '"' + (on ? " checked" : "") + "> " + esc(t.name) + (t.onLeave ? ' <span class="note">(إجازة)</span>' : "") + "</label>";
    }).join("") : '<div class="note">لا توجد حسابات معلمين نشطة في «الحسابات».</div>';
    $("msgLateBtn").hidden = !(OV && OV.teachers && OV.isCurrent);
    msgCnt();
    $("msgQuota").textContent = r.quota == null ? "" : "حصة البريد المتبقية اليوم: " + r.quota + " رسالة.";
    renderNtAdmin();
    $("msgLog").innerHTML = r.log.length ? r.log.map(function (x) {
      return '<div class="msg-log"><div class="min-row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><b>' + esc(x.subject) + '</b><span class="note"><bdi>' + esc(x.time) + "</bdi> · " + esc(x.by || x.role) + "</span></div>" +
        '<div class="note">أُرسلت إلى ' + msgCount(x.sent) + (x.board ? " · إعلان في البورتال حتى " + esc(fmtDate(x.until)) : "") + (x.failed.length ? ' · <span style="color:var(--warn)">تعذّر: ' + esc(x.failed.join("، ")) + "</span>" : "") + "</div>" +
        '<details><summary class="link-btn">النص والمستلمون</summary><div class="b">' + esc(x.body) + '</div><div class="note">' + esc(x.names.join("، ")) + "</div></details>" +
        '<button type="button" class="ghost small" data-msgre="' + esc(x.id) + '" style="margin-top:6px">استخدامها في رسالة جديدة</button></div>';
    }).join("") : '<div class="note">لم تُرسل رسائل بعد.</div>';
  }
  function msgCheck() {
    var s = $("msgSubj").value.trim(), b = $("msgBody").value.trim(), to = msgPicked();
    if (!s) return "اكتب عنوان الرسالة.";
    if (!b) return "اكتب نص الرسالة.";
    if (/\(اكتب [^)]*\)/.test(s + b)) return "أكمل الأجزاء المكتوب فيها «(اكتب …)» في القالب.";
    if (!to.length) return "اختر معلمًا واحدًا على الأقل.";
    return "";
  }
  function msgShowPreview() {
    var bad = msgCheck(); if (bad) { msgSay("⚠ " + bad, false); return false; }
    $("msgMsg").hidden = true;
    var to = msgPicked(), nm = to[0].name, fill = function (t) { return t.replace(/\{\s*الاسم\s*\}/g, nm); };
    $("msgPreview").innerHTML = '<div class="msg-pv"><div class="note">معاينة كما تصل إلى ' + esc(nm) + (to.length > 1 ? " (ومثلها إلى " + msgCount(to.length - 1) + " غيره)" : "") + '، من «غراس الأدب»:</div>' +
      '<div class="s">' + esc(fill($("msgSubj").value.trim())) + '</div><div style="white-space:pre-wrap">' + esc(fill($("msgBody").value.trim())) + "</div>" +
      ($("msgBoard").checked ? '<div class="note" style="margin-top:8px">وتظهر إعلانًا في رئيسية البورتال ' + Math.min(Math.max(+$("msgDays").value || 7, 1), 30) + " أيام.</div>" : "") + "</div>";
    $("msgPreview").hidden = false;
    return true;
  }
  function msgSendNow() {
    if (!msgShowPreview()) return;
    var to = msgPicked(), btn = $("msgSend");
    if (!gaOk("إرسال الرسالة بالبريد إلى " + msgCount(to.length) + "؟ لا يمكن التراجع بعد الإرسال.")) return;
    btn.disabled = true; btn.textContent = "جارٍ الإرسال…";
    api("msgSend", { subject: $("msgSubj").value.trim(), body: $("msgBody").value.trim(), to: to.map(function (x) { return x.email; }), board: $("msgBoard").checked, days: +$("msgDays").value || 7 }).then(function (r) {
      msgSay("✓ أُرسلت الرسالة إلى " + msgCount(r.sent) + (r.until ? "، وتظهر إعلانًا في البورتال حتى " + fmtDate(r.until) : "") + "." + (r.failed && r.failed.length ? "\n⚠ تعذّر الإرسال إلى: " + r.failed.join("، ") : ""), !(r.failed && r.failed.length));
      $("msgTpl").value = ""; $("msgSubj").value = ""; $("msgBody").value = ""; $("msgPreview").hidden = true;
      return api("msgInit", {}).then(function (x) { MSG = x; viewCacheSet("msg", x); renderMsg(); });
    }).catch(function (e) { msgSay("⚠ " + e.message, false); }).then(function () { btn.disabled = false; btn.textContent = "إرسال"; });
  }
  // إعلانات الإدارة في رئيسية المعلم
  function loadTAnn() {
    var home = $("tHome"); if (!home || !(isSession() && ROLE === "teacher")) return;
    var box = $("tAnn");
    if (!box) { home.insertAdjacentHTML("beforebegin", '<section class="card" id="tAnn" hidden></section>'); box = $("tAnn"); box.addEventListener("click", tAnnHide); }
    NT_AT = Date.now();
    apiCalm("msgMine", {}).then(function (r) { annApply(r); ntApply(r.nt || { list: [] }); }).catch(function () {});
  }
  function annApply(r) {
    var box = $("tAnn"); if (!box) return;
    ANN_SUBJ = (r.list || []).map(function (x) { return x.subject; });
    {
      var l = r.list || []; box.hidden = !l.length; if (!l.length) return;
      box.innerHTML = '<h2 style="margin:0 0 4px">إعلانات من الإدارة</h2>' + l.map(function (x) {
        return '<div class="ann"><div class="min-row" style="justify-content:space-between;gap:6px;flex-wrap:wrap"><b>' + esc(x.subject) + '</b><button type="button" class="link-btn" data-annx="' + esc(x.id) + '">إخفاء</button></div>' +
          '<div class="b">' + esc(x.body) + '</div><div class="note"><bdi>' + esc(x.time) + "</bdi></div></div>";
      }).join("");
    }
    if ($("tNtHome") && box.nextElementSibling !== $("tNtHome")) box.after($("tNtHome"));
  }
  function tAnnHide(e) {
    var b = e.target.closest("[data-annx]"); if (!b) return;
    var it = b.closest(".ann"), subj = (it.querySelector("b") || {}).textContent || ""; it.remove();
    // إخفاء الإعلان يعلّم نسخته في الإشعارات مقروءة
    var dup = NT ? NT.list.filter(function (x) { return x.kind === "msg" && !x.read && x.subject === subj; }).map(function (x) { return x.id; }) : [];
    ANN_SUBJ = ANN_SUBJ.filter(function (x) { return x !== subj; });
    if (dup.length) ntMark(dup);
    if (!$("tAnn").querySelector(".ann")) $("tAnn").hidden = true;
    api("msgHide", { id: b.getAttribute("data-annx") }).catch(function () {});
  }

  // ---------- إشعارات المعلم: نسخة من كل بريد يصله من البورتال (الجرس وصفحة الإشعارات وتنبيهات الرئيسية) ----------
  var ANN_SUBJ = [], NT = null, NT_AT = 0, NT_F = "all", NT_TIMER = null;
  var NT_KIND = { stu: ["الطلاب", "tStu", "students"], eval: ["التقييمات", "tEval", "evals"], mr: ["التقارير الشهرية", "tMr", "mreports"], req: ["الطلبات", "tReq", "requests"], evg: ["المجموعات", "tEvg", "evals"], msg: ["رسالة من الإدارة", "", ""], other: ["عام", "", ""] };
  var NT_PUSH = { state: "load", msg: "" }, NT_HASH = false;
  (function buildNt() {
    if (!NX || !$("tNav")) return;
    document.head.insertAdjacentHTML("beforeend", "<style>" +
      "#ntBell{position:relative;--ic:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9'/%3E%3Cpath d='M10.3 21a1.94 1.94 0 0 0 3.4 0'/%3E%3C/svg%3E\")}" +
      "#ntDot{position:absolute;top:0;inset-inline-start:calc(50% + 4px);min-width:18px;height:18px;box-sizing:border-box;padding:0 5px;border-radius:999px;background:var(--danger);color:var(--card);font:700 11px/18px Cairo,system-ui,sans-serif;text-align:center}" +
      "#tNtHome{grid-column:1/-1}.nt-item{border:1px solid var(--line);border-inline-start:4px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 10px;background:var(--card)}" +
      ".nt-item.unread{border-inline-start-color:var(--green)}.nt-item.unread.imp{border-inline-start-color:var(--orange-text)}" +
      ".nt-h{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px}.nt-h .badge{margin:0}.nt-h b{flex:1 1 220px;min-width:0;overflow-wrap:anywhere;color:var(--ink)}.nt-item:not(.unread) .nt-h b{font-weight:600}" +
      ".nt-t{white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0 0;color:var(--ink)}.nt-t.clip{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}" +
      ".nt-act{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 0}.nt-act button{min-height:38px}.nt-new{color:var(--ok);font-weight:700;font-size:12.5px}" +
      ".nt-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}.nt-top h2{margin:0}" +
      ".nt-push{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 12px;background:var(--card)}.nt-push b{color:var(--ink)}.nt-push .nt-act{margin-top:6px}.nt-push .ok{color:var(--ok);font-weight:700}.nt-push .bad{color:var(--danger);font-weight:700}" +
      ".nt-adm{border-top:1px solid var(--line);padding:8px 0}.nt-adm:first-child{border-top:0}.nt-adm .r-ok{color:var(--ok);font-weight:700}.nt-adm .r-no{color:var(--muted)}#ntAdmT{width:100%;min-width:0;max-width:320px}" +
      "</style>");
    $("refresh").insertAdjacentHTML("beforebegin", '<button type="button" class="icon-btn" id="ntBell" title="الإشعارات" aria-label="الإشعارات" data-l="الإشعارات" hidden>🔔<span id="ntDot" hidden></span></button>');
    $("tStu").insertAdjacentHTML("beforebegin", '<section id="tNt" hidden></section>');
    // للمدير والمساعد وخدمة العملاء: تبويب «الإشعارات» في اليوم، ويفتحه الجرس
    var atabs = document.querySelector(".admin-tabs"), today = atabs && atabs.querySelector('[data-atab="today"]');
    if (atabs && $("adminView")) {
      (today || atabs.firstElementChild).insertAdjacentHTML(today ? "afterend" : "beforebegin", '<button type="button" class="tab" data-atab="notifs">الإشعارات</button>');
      $("adminView").insertAdjacentHTML("beforeend", '<div id="aNt" hidden></div>');
      $("aNt").addEventListener("click", ntClick);
    }
    $("ntBell").addEventListener("click", ntOpen);
    $("tNt").addEventListener("click", ntClick);
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", function (e) { if (e.data && e.data.type === "nt-open") { ntLoad(); ntOpen(); } });
    document.addEventListener("visibilitychange", function () { if (!document.hidden && ntOn() && Date.now() - NT_AT > 120000) ntLoad(); });
  })();
  function ntOn() { return NX && !!$("ntBell") && isSession() && !previewTeacher; }
  function ntTeacherUi() { return !!($("tNav") && !$("tNav").hidden); }
  function ntBox() { return ntTeacherUi() ? $("tNt") : $("aNt"); }
  function ntOpen() {
    if (ntTeacherUi()) tShow("tNt");
    else { var b = document.querySelector('.admin-tabs [data-atab="notifs"]'); if (b) b.click(); }
    window.scrollTo(0, 0);
  }
  // يُستدعى بعد تحميل الحساب (معلم ومدير ومساعد وخدمة عملاء): يظهر الجرس، ويحدّث الإشعارات كل 5 دقائق ما دامت الصفحة ظاهرة
  function ntShow(on) {
    if (!$("ntBell")) return;
    $("ntBell").hidden = !on;
    if (NT_TIMER) { clearInterval(NT_TIMER); NT_TIMER = null; }
    if (!on) return;
    NT_TIMER = setInterval(function () { if (!document.hidden && ntOn()) ntLoad(); }, 300000);
    if (!NT) { var c = viewCacheGet("nt"); if (c) ntApply(c, true); }
    if (ROLE !== "teacher") ntLoad();   // المعلم يحمّلها مع رئيسيته
  }
  function ntLoad() {
    NT_AT = Date.now();
    // المعلم: إعلانات الإدارة وإشعاراته في طلب واحد؛ غيره: إشعاراته فقط
    return apiCalm(ROLE === "teacher" ? "msgMine" : "msgNtMine", {}).then(function (r) { if (ROLE === "teacher") annApply(r); ntApply(r.nt || { list: [] }); }).catch(function () { if (!NT) ntApply({ list: [] }, true); });
  }
  function ntApply(nt, fromCache) {
    if (!nt || !nt.list) return;
    NT = nt; if (!fromCache) viewCacheSet("nt", nt);
    var n = nt.list.filter(function (x) { return !x.read; }).length, dot = $("ntDot");
    if (dot) { dot.hidden = !n; dot.textContent = n > 99 ? "99+" : String(n); }
    if ($("ntBell")) { var l = n ? "الإشعارات (" + n + " غير مقروءة)" : "الإشعارات"; $("ntBell").title = l; $("ntBell").setAttribute("aria-label", l); }
    var bx = ntBox(); if (bx && !bx.hidden) renderNt();
    ntHome();
    // الفتح من إشعار المتصفح (#notifications): تُفتح الصفحة مرة واحدة
    if (!NT_HASH && /^#notifications$/.test(location.hash || "")) { NT_HASH = true; if (ntTeacherUi()) ntOpen(); }
  }
  // وجهة زر «فتح الصفحة»: صفحة المعلم أو تبويب المدير بحسب الواجهة الظاهرة، وفقط إن كانت متاحة له
  function ntGoId(k) {
    if (ntTeacherUi()) return k[1] && $(k[1]) ? k[1] : "";
    var b = k[2] && document.querySelector('.admin-tabs [data-atab="' + k[2] + '"]');
    return b && !b.hidden ? k[2] : "";
  }
  function ntItem(x, home) {
    var k = NT_KIND[x.kind] || NT_KIND.other, long = x.text.length > 180 || x.text.split("\n").length > 3;
    return '<div class="nt-item' + (x.read ? "" : " unread") + (x.imp ? " imp" : "") + '" data-ntid="' + esc(x.id) + '"><div class="nt-h">' +
      '<span class="badge' + (x.imp ? " warn" : "") + '">' + esc(k[0]) + "</span><b>" + esc(x.subject) + "</b>" + (x.read ? "" : '<span class="nt-new">جديد</span>') +
      '<span class="note"><bdi>' + esc(x.time) + "</bdi></span></div>" +
      (x.text ? '<div class="nt-t' + (long ? " clip" : "") + '">' + esc(x.text) + "</div>" : "") +
      '<div class="nt-act">' + (long ? '<button type="button" class="link-btn" data-ntmore>عرض كاملًا</button>' : "") +
      (ntGoId(k) ? '<button type="button" class="link-btn" data-ntgo="' + ntGoId(k) + '">فتح صفحة ' + esc(k[0]) + "</button>" : "") +
      (x.read ? "" : '<button type="button" class="link-btn" data-ntread>تمّت القراءة</button>') + "</div></div>";
  }
  function renderNt() {
    var box = ntBox(); if (!box) return;
    if (!NT) { box.innerHTML = '<section class="card"><h2>الإشعارات</h2><div class="loading">جارٍ التحميل…</div></section>'; ntLoad(); return; }
    var l = NT.list.filter(function (x) { return NT_F === "unread" ? !x.read : NT_F === "imp" ? x.imp : true; }), n = NT.list.filter(function (x) { return !x.read; }).length;
    box.innerHTML = '<section class="card"><div class="nt-top"><h2>الإشعارات</h2>' + (n ? '<button type="button" class="link-btn" data-ntreadall>تعليم الكل مقروءًا (' + n + ")</button>" : "") + "</div>" +
      '<p class="note">نسخة من كل ما يصلك بالبريد من البورتال، حتى لا يفوتك شيء إن تأخر البريد أو لم يصل. تُحفظ ستين يومًا.</p>' +
      '<div class="nt-push" id="ntPushBox"></div>' +
      '<div class="seg sm" id="ntSeg">' + [["all", "الكل"], ["unread", "غير المقروءة"], ["imp", "المهمة"]].map(function (f) { return '<button type="button" data-ntf="' + f[0] + '"' + (NT_F === f[0] ? ' class="on"' : "") + ">" + f[1] + "</button>"; }).join("") + "</div>" +
      (l.length ? l.map(function (x) { return ntItem(x, false); }).join("") : '<div class="note">' + (NT.list.length ? "لا إشعارات هنا." : "لا إشعارات في آخر ستين يومًا.") + "</div>") + "</section>";
    ntPushPaint(); ntPushCheck();
  }
  // المهم غير المقروء في رئيسية المعلم، تحت إعلانات الإدارة
  function ntHome() {
    var home = $("tHome"); if (!home || !ntOn() || ROLE !== "teacher") return;
    var box = $("tNtHome");
    if (!box) { home.insertAdjacentHTML("beforebegin", '<section class="card" id="tNtHome" hidden></section>'); box = $("tNtHome"); box.addEventListener("click", ntClick); }
    // رسالة الإدارة الظاهرة إعلانًا فوق لا تتكرر هنا
    var l = NT ? NT.list.filter(function (x) { return x.imp && !x.read && !(x.kind === "msg" && ANN_SUBJ.indexOf(x.subject) !== -1); }) : [];
    box.hidden = !l.length; if (!l.length) { box.innerHTML = ""; return; }
    box.innerHTML = '<div class="nt-top"><h2>تنبيهات مهمة</h2><button type="button" class="link-btn" data-ntall>كل الإشعارات' + (l.length > 4 ? " (و" + (l.length - 4) + " غيرها)" : "") + "</button></div>" +
      '<div style="margin-top:8px">' + l.slice(0, 4).map(function (x) { return ntItem(x, true); }).join("") + "</div>";
  }
  function ntMark(ids, all) {
    if (!NT) return;
    NT.list.forEach(function (x) { if (all || ids.indexOf(x.id) !== -1) x.read = true; });
    ntApply(NT);
    api("msgNtRead", all ? { all: true } : { ids: ids }).catch(function () {});
  }
  function ntClick(e) {
    var b = e.target.closest("button"); if (!b) return;
    var it = b.closest("[data-ntid]"), id = it && it.getAttribute("data-ntid");
    if (b.hasAttribute("data-ntf")) { NT_F = b.getAttribute("data-ntf"); renderNt(); return; }
    if (b.hasAttribute("data-ntreadall")) { ntMark([], true); return; }
    if (b.hasAttribute("data-ntpush")) { ntPushAct(b.getAttribute("data-ntpush")); return; }
    if (b.hasAttribute("data-ntall")) { ntOpen(); return; }
    if (!it) return;
    if (b.hasAttribute("data-ntmore")) { var t = it.querySelector(".nt-t"); t.classList.toggle("clip"); b.textContent = t.classList.contains("clip") ? "عرض كاملًا" : "عرض أقل"; if (it.classList.contains("unread")) ntMark([id]); return; }
    if (b.hasAttribute("data-ntread")) { ntMark([id]); return; }
    if (b.hasAttribute("data-ntgo")) { var v = b.getAttribute("data-ntgo"); if (it.classList.contains("unread")) ntMark([id]); if (ntTeacherUi()) tShow(v); else { var tb = document.querySelector('.admin-tabs [data-atab="' + v + '"]'); if (tb) tb.click(); } window.scrollTo(0, 0); }
  }

  // ---------- إشعارات المتصفح: تصل إلى الجهاز حتى والبورتال مغلق ----------
  function ntPushSupported() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
  function ntKeyBytes(b64) { var s = String(b64).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; var bin = atob(s), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
  function ntPushPaint() {
    var box = $("ntPushBox"); if (!box) return;
    var st = NT_PUSH, h = "<b>تنبيهات على هذا الجهاز</b>", act = "";
    if (window.PORTAL_DEMO) h += '<div class="note">غير متاحة في النسخة التجريبية.</div>';
    else if (!ntPushSupported()) {
      var ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      h += '<div class="note">' + (ios ? "على الآيفون: افتح البورتال من Safari، واضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»، وافتحه من الأيقونة، ثم عد إلى هنا وفعّل التنبيهات." : "هذا المتصفح لا يدعم تنبيهات المتصفح. جرّب Chrome أو Edge أو Firefox.") + "</div>";
    } else if (st.state === "load") h += '<div class="note">جارٍ الفحص…</div>';
    else if (st.state === "denied") h += '<div class="note bad">التنبيهات محجوبة لهذا الموقع في إعدادات المتصفح. اسمح بها من إعدادات الموقع ثم أعد المحاولة.</div>';
    else if (st.state === "on") { h += '<div class="note"><span class="ok">مفعّلة</span> على هذا الجهاز: يصلك تنبيه فور وصول أي إشعار جديد، ولو كان البورتال مغلقًا.</div>'; act = '<button type="button" class="link-btn" data-ntpush="test">تجربة تنبيه</button><button type="button" class="link-btn btn-danger" data-ntpush="off">إيقاف التنبيهات على هذا الجهاز</button>'; }
    else { h += '<div class="note">فعّلها ليصلك تنبيه فوري على هذا الجهاز بكل ما يصلك من البورتال، حتى لا يفوتك شيء. لكل جهاز تفعيله.</div>'; act = '<button type="button" class="primary" data-ntpush="on">تفعيل التنبيهات على هذا الجهاز</button>'; }
    if (st.busy) act = "";
    box.innerHTML = h + (st.msg ? '<div class="note' + (st.bad ? " bad" : "") + '" role="status">' + esc(st.msg) + "</div>" : "") + (act ? '<div class="nt-act">' + act + "</div>" : "");
  }
  // هل هذا الجهاز مشترك فعلًا؟
  function ntPushCheck() {
    if (window.PORTAL_DEMO || !ntPushSupported()) return;
    if (Notification.permission === "denied") { NT_PUSH.state = "denied"; ntPushPaint(); return; }
    navigator.serviceWorker.getRegistration("/sw.js").then(function (reg) { return reg ? reg.pushManager.getSubscription() : null; })
      .then(function (sub) { NT_PUSH.state = sub ? "on" : "off"; ntPushPaint(); }).catch(function () { NT_PUSH.state = "off"; ntPushPaint(); });
  }
  function ntPushSay(msg, bad) { NT_PUSH.msg = msg || ""; NT_PUSH.bad = !!bad; ntPushPaint(); }
  function ntPushAct(kind) {
    if (!ntPushSupported() || NT_PUSH.busy) return;
    NT_PUSH.busy = true; ntPushSay("");
    var job;
    if (kind === "on") {
      job = Notification.requestPermission().then(function (p) {
        if (p !== "granted") throw new Error(p === "denied" ? "رُفض الإذن. اسمح بالتنبيهات من إعدادات الموقع ثم أعد المحاولة." : "لم يُمنح الإذن.");
        return navigator.serviceWorker.register("/sw.js");
      }).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
        return api("msgPushKey", {}).then(function (k) { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ntKeyBytes(k.key) }); });
      }).then(function (sub) { return api("msgPushSub", { sub: sub.toJSON(), ua: navigator.userAgent }); })
        .then(function () { NT_PUSH.state = "on"; ntPushSay("تم التفعيل. اضغط «تجربة تنبيه» للتأكد."); });
    } else if (kind === "off") {
      job = navigator.serviceWorker.getRegistration("/sw.js").then(function (reg) { return reg ? reg.pushManager.getSubscription() : null; }).then(function (sub) {
        if (!sub) return null; var ep = sub.endpoint; return sub.unsubscribe().then(function () { return api("msgPushOff", { endpoint: ep }); });
      }).then(function () { NT_PUSH.state = "off"; ntPushSay("أُوقفت التنبيهات على هذا الجهاز."); });
    } else {
      job = api("msgPushTest", {}).then(function (r) { ntPushSay(r.sent ? "أُرسل تنبيه تجريبي، وسيصل خلال ثوانٍ." : "لم يقبل المتصفح التنبيه. أوقف التنبيهات ثم فعّلها من جديد.", !r.sent); });
    }
    job.catch(function (e) { ntPushSay(String((e && e.message) || e).split(" (")[0] || "تعذّر الإجراء.", true); }).then(function () { NT_PUSH.busy = false; ntPushPaint(); });
  }
  // للإدارة في تبويب «رسائل المعلمين»: ما وصل كل معلم في البورتال وهل قرأه
  (function buildNtAdmin() {
    if (!$("aMsg")) return;
    $("aMsg").insertAdjacentHTML("beforeend", '<section class="card"><h2>إشعارات المعلمين في البورتال</h2>' +
      '<p class="note">كل بريد يخرج من البورتال إلى معلم يُحفظ له إشعارًا في البورتال (الجرس أعلى الصفحة)، ويظهر هنا هل قرأه. يُحذف الأقدم من ستين يومًا.</p>' +
      '<div class="field"><label for="ntAdmT">المعلم</label><select id="ntAdmT"><option value="">كل المعلمين</option></select></div><div id="ntAdm"><div class="loading">جارٍ التحميل…</div></div></section>');
    $("ntAdmT").addEventListener("change", renderNtAdmin);
  })();
  function renderNtAdmin() {
    var box = $("ntAdm"); if (!box || !MSG) return;
    var all = MSG.nt || [], sel = $("ntAdmT"), cur = sel.value, names = [];
    all.forEach(function (x) { if (names.indexOf(x.name) === -1) names.push(x.name); });
    names.sort();
    sel.innerHTML = '<option value="">كل المعلمين</option>' + names.map(function (n) { return '<option value="' + esc(n) + '"' + (n === cur ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("");
    var l = all.filter(function (x) { return !sel.value || x.name === sel.value; }).slice(0, 60);
    box.innerHTML = l.length ? l.map(function (x) {
      var k = NT_KIND[x.kind] || NT_KIND.other;
      return '<div class="nt-adm"><div class="nt-h"><span class="badge' + (x.imp ? " warn" : "") + '">' + esc(k[0]) + "</span><b>" + esc(x.subject) + "</b></div>" +
        '<div class="note"><bdi>' + esc(x.time) + "</bdi> · " + esc(x.name) + " · " + (x.read ? '<span class="r-ok">قُرئ <bdi>' + esc(x.read) + "</bdi></span>" : '<span class="r-no">لم يُقرأ بعد</span>') + "</div>" +
        (x.text ? '<details><summary class="link-btn">النص</summary><div class="nt-t">' + esc(x.text) + "</div></details>" : "") + "</div>";
    }).join("") : '<div class="note">لا إشعارات بعد. تظهر هنا مع أول بريد يخرج إلى معلم بعد تحديث الخادم.</div>';
  }

  document.querySelectorAll("[data-atab]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = b.getAttribute("data-atab");
      if (NAV_DONE) navSave({ tab: t });
      if ($("pfWrap") && !NAV_APPLY) pfCloseAll();
      document.querySelectorAll("[data-atab]").forEach(function (x) { x.classList.toggle("on", x === b); });
      var own = t === "arch" || t === "evals" || t === "invoices" || t === "holidays" || t === "payments" || t === "students" || t === "status" || t === "waitlist" || t === "accounts" || t === "requests" || t === "mreports" || t === "messages" || t === "courses" || t === "handwriting" || t === "library" || t === "notifs";
      if ($("aNt")) $("aNt").hidden = t !== "notifs";
      if (t === "notifs") renderNt();
      $("aSum").hidden = own; $("aArch").hidden = t !== "arch"; $("aEvals").hidden = t !== "evals"; $("aInvoices").hidden = t !== "invoices"; $("aHol").hidden = t !== "holidays";
      if ($("aPay")) $("aPay").hidden = t !== "payments";
      if (t === "holidays") loadHolidays();
      if (t === "payments") loadPay();
      if ($("aStu")) $("aStu").hidden = t !== "students";
      if (t === "students") loadStu();
      if ($("aZ")) $("aZ").hidden = t !== "status";
      if (t === "status") loadZ();
      if ($("aWl")) $("aWl").hidden = t !== "waitlist";
      if (t === "waitlist") loadWait();
      if ($("aAcc")) $("aAcc").hidden = t !== "accounts";
      if (t === "accounts") loadAccTab();
      if ($("aReq")) $("aReq").hidden = t !== "requests";
      if (t === "requests") loadReqAdmin();
      if ($("aMr")) $("aMr").hidden = t !== "mreports";
      if (t === "mreports") loadMrAdmin(AMR && AMR.month);
      if ($("aMsg")) $("aMsg").hidden = t !== "messages";
      if (t === "messages") loadMsgAdmin();
      if ($("aHandwriting")) {
        $("aHandwriting").hidden = t !== "handwriting";
        if(t==="handwriting") window.openHandwriting($("aHandwriting"),api);
      }
      if ($("aLib")) $("aLib").hidden = t !== "library";
      if (t === "library" && typeof window.openTeacherLibrary === "function") window.openTeacherLibrary($("aLib"), getToken(), !!window.PORTAL_DEMO);
      if ($("aTc")) $("aTc").hidden = t !== "courses";
      if (t === "courses") loadTc();
      $("aMonth").hidden = own; $("aFresh").hidden = own;
      if (t === "evals") { if (EVSUB) EVSUB.reload(); else { loadEvals(); loadEvBooked(); loadEvg(); } }
      if (t === "today" && AD) loadAHome();
      if (t === "pay" || t === "money") finLoad(t);
      finStatus();
      if (t === "invoices") { loadInvoices(); loadReady(); }
      document.querySelectorAll("[data-sec]").forEach(function (x) { x.hidden = x.getAttribute("data-sec") !== t; });
      if (t === "arch") $("aQ").focus();
      navPush();
    });
  });
  // تحديث تلقائي للقوائم التي تتغير من خارج الصفحة (تفعيل الحسابات، طلبات المعلمين، التقييمات المحجوزة)
  (function liveLists() {
    if (!NX) return;
    var busy = false;
    var tick = function () {
      if (busy || document.hidden) return;
      var on = document.querySelector("[data-atab].on"), t = on && on.getAttribute("data-atab"), job = null;
      if (t === "accounts" && $("aAcc") && !$("aAcc").hidden) job = api("accList", {}).then(function (r) { ACC = r; renderAcc(); });
      else if (t === "requests" && $("aReq") && !$("aReq").hidden) {
        var typing = [].some.call($("aReq").querySelectorAll("textarea"), function (x) { return x.value.trim() || x === document.activeElement; });
        if (!typing) job = Promise.resolve(loadReqAdmin());
      } else if (t === "evals" && $("evbList") && !$("aEvals").hidden) job = api("evBooked", {}).then(function (r) { EVB = r; renderEvBooked(); });
      if (!job) return;
      busy = true; var safe = setTimeout(function () { busy = false; }, 60000);
      job.catch(function () {}).then(function () { clearTimeout(safe); busy = false; });
    };
    setInterval(tick, 30000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
  })();

  // تقييمات الطلاب الجدد وتوزيعهم
  var EV = null;
  function loadEvals() {
    var c = viewCacheGet("evals");
    if (c && c.evals) { EV = c; renderEvals(); stampNote("evList", true); }
    else $("evList").innerHTML = '<div class="loading">جارٍ التحميل…</div>';
    api("evals", {}).then(function (r) {
      stampNote("evList", false);
      var same = c && JSON.stringify({ evals: r.evals, teachers: r.teachers }) === JSON.stringify({ evals: c.evals, teachers: c.teachers });
      EV = r; viewCacheSet("evals", { evals: r.evals, teachers: r.teachers });
      var busy = document.activeElement && $("evList").contains(document.activeElement);   // لا نمسح ما يكتبه المدير الآن
      if (!same && !busy) renderEvals();
      else if (!same) showMsg("⟳ وصلت بيانات أحدث للتقييمات، وستظهر عند فتح التبويب مرة أخرى.", true);
    }).catch(function (e) {
      stampNote("evList", false);
      if (c && c.evals) showMsg("⚠ تعذّر تحديث التقييمات، والمعروض آخر نسخة محفوظة: " + e.message, false);
      else $("evList").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>";
    });
  }
  function renderEvals() {
    var f = $("evFilter").value;
    var list = EV.evals.filter(function (x) { return !f || x.status === f; });
    var opts = function (sel) { return '<option value="">— المعلم —</option>' + EV.teachers.map(function (n) { return "<option" + (n === sel ? " selected" : "") + ">" + esc(n) + "</option>"; }).join(""); };
    var expanded = new Set(Array.from($("evList").querySelectorAll(".ev-item[open]"), function (el) { return el.dataset.id; }));
    $("evList").innerHTML = list.length ? list.map(function (x) {
      return '<details class="ev-item" data-id="' + esc(x.id) + '"' + (expanded.has(String(x.id)) ? " open" : "") + '>' +
        '<summary class="ev-report-name">' + esc(x.name) + (x.category ? ' <span class="badge ev-sum-cat">' + esc(x.category) + "</span>" : "") + (x.teacher ? ' <span class="ev-sum-t">مع ' + esc(x.teacher) + "</span>" : "") +
        '<span class="ev-sum-basic"><span><b>الدولة:</b> ' + esc(x.country || "غير مسجّلة") + '</span>' + (x.heard ? '<span><b>كيف عرفونا:</b> ' + esc(x.heard) + (x.heardWho ? " (" + esc(x.heardWho) + ")" : "") + "</span>" : "") + '<span><b>ولي الأمر:</b> ' + esc(x.parent || "غير مسجّل") + "</span></span></summary>" + '<div class="ev-report-body"><div class="hd"><span class="badge">' + esc(x.gender) + "</span>" +
        (x.age ? ' <span class="badge">' + esc(x.age) + "</span>" : "") + ' <span class="badge">' + esc(x.category) + "</span>" +
        ' <span class="badge' + (x.status === "جديد" ? " warn" : "") + '">' + esc(x.status) + (x.assigned ? ": " + esc(x.assigned) : "") + "</span></div>" +
        '<div class="note">قيّمه ' + pfTeacherLink(x.teacher) + " — " + esc(fmtDate(x.date)) + "</div>" +
        '<div class="note"><b>ولي الأمر:</b> ' + esc(x.parent || "غير مسجّل") +
        (x.parentPhone ? ' · ' + (waBad(x.parentPhone) ? esc(x.parentPhone) : '<a target="_blank" rel="noopener" href="https://wa.me/' + waNorm(x.parentPhone) + '">واتساب <bdi>' + esc(x.parentPhone) + '</bdi></a>') : ' · رقم التواصل غير مسجّل') + '</div>' +
        '<div class="rep">' + esc(x.report) + '</div><div data-evg-line>' + evgLine(x) + "</div>" +
        '<div class="asg"><select class="date-sel evT">' + opts(x.assigned) + '</select><input class="evN" placeholder="ملاحظة (اختياري)" value="' + esc(x.assignNote || "") + '" style="flex:1;min-width:120px">' +
        (x.report && x.status !== "وُزّع" && canSearchAvailability() ? '<button type="button" class="ghost small" data-av-eval>البحث عن موعد متاح</button>' : "") +
        (x.status !== "وُزّع" ? '<button type="button" class="primary small" data-reg="1">➕ تسجيله وإضافته إلى معلم</button>' : "") +
        '<button type="button" class="ghost small" data-ev="وُزّع">توزيع فقط</button><button type="button" class="ghost small" data-ev="لم يلتحق">لم يلتحق</button>' +
        (x.status !== "جديد" ? '<button type="button" class="ghost small" data-ev="جديد">إعادة إلى الجديد</button>' : "") + "</div></div></details>";
    }).join("") : '<div class="note">لا توجد تقييمات في هذا التصنيف.</div>';
  }
  $("evFilter").addEventListener("change", function () { if (EV) renderEvals(); });

  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
      !/^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(e.key)) return;
    var el = e.target;
    if (!el.matches || el.isContentEditable || el.matches("input, textarea, select")) return;
    var group = el.closest(".admin-tabs, .seg, #evList, [role=tablist]");
    if (!group) return;
    var reports = group.id === "evList", horizontal = e.key === "ArrowLeft" || e.key === "ArrowRight";
    if (reports && horizontal) return;
    var selector = reports ? ".ev-report-name" : "button";
    if (!el.matches(selector)) return;
    var controls = Array.from(group.querySelectorAll(selector)).filter(function (control) {
      return !control.disabled && control.getAttribute("aria-disabled") !== "true" &&
        !control.closest("[hidden]") && control.getClientRects().length && getComputedStyle(control).visibility === "visible";
    });
    var index = controls.indexOf(el);
    if (index === -1 || controls.length < 2) return;
    var step = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 1;
    if (horizontal && getComputedStyle(group).direction === "rtl") step = -step;
    var next = controls[index + step];
    if (next) { e.preventDefault(); next.focus(); }
  });

  // نموذج تسجيل الطالب المقيَّم وإضافته إلى معلم
  var EVS = null;
  function regForm(x) {
    var cat = x.category === "تأسيس" ? "مجلس تأسيس" : "مجلس فردي";
    return '<div class="reg-form card">' +
      '<div class="row2"><div class="field"><label>اسم الطالب</label><input class="rf-name" value="' + esc(x.name) + '"></div>' +
      '<div class="field"><label>العمر</label><input class="rf-age" value="' + esc(x.age || "") + '"></div></div>' +
      '<div class="field"><label>ولي الأمر</label><input class="rf-parent" list="rfFamilies" placeholder="اكتب اسم ولي الأمر أو اختر أسرة مسجَّلة">' +
      '<label class="chk"><input type="checkbox" class="rf-new"> أسرة جديدة</label></div>' +
      '<div class="field"><label>رقم واتساب ولي الأمر (مطلوب للأسرة الجديدة)</label><input class="rf-wa" inputmode="tel" placeholder="مثال: 201012345678"></div>' +
      '<div class="row2"><div class="field"><label>الباقة الشهرية (عدد المجالس)</label><input class="rf-pkg" inputmode="decimal"></div>' +
      '<div class="field"><label>سعر المجلس</label><input class="rf-price" inputmode="decimal" placeholder="0 = تطوّع"></div></div>' +
      '<div class="row2"><div class="field"><label>تاريخ أول مجلس</label><input class="rf-start" type="date" value="' + esc((AD && AD.today) || "") + '"></div>' +
      '<div class="field"><label>أيام الدرس</label><input class="rf-pdays" placeholder="مثال: الأحد والأربعاء"></div></div>' +
      '<div class="note rf-prev">اكتب الباقة وتاريخ أول مجلس وأيام الدرس، فيُحسب عدد مجالس هذا الشهر وفاتورته. اترك التاريخ فارغًا لتسجيل الباقة كاملة.</div>' +
      '<div class="field"><label>المعلم</label><select class="rf-teacher date-sel"><option value="">— اختر —</option>' + (EVS ? EVS.teachers.map(function (n) { return "<option>" + esc(n) + "</option>"; }).join("") : "") + "</select></div>" +
      '<div class="field"><label>طريقة الإضافة</label><select class="rf-mode date-sel"><option value="single">مجلس فردي</option><option value="newgroup">مجموعة جديدة</option>' +
      '<option value="join">إلى مجموعة موجودة</option><option value="pair">مع طالب فردي ليصيرا مجموعة</option></select>' +
      '<select class="rf-target date-sel" hidden></select></div>' +
      '<div class="rf-new-unit"><div class="row2"><div class="field"><label>فئة المجلس</label><input class="rf-cat" value="' + esc(cat) + '" data-single="' + esc(cat) + '" data-group="مجموعة ' + esc(x.category) + '"></div>' +
      '<div class="field"><label>المواعيد</label><input class="rf-days" placeholder="مثال: الأحد والأربعاء 5:00م"></div></div>' +
      '<div class="field"><label>أجر الساعة للمعلم (اختياري)</label><input class="rf-rate" inputmode="decimal"></div></div>' +
      '<div class="actions"><button type="button" class="primary small" data-regsave="1">تسجيل الطالب وإضافته</button> <button type="button" class="ghost small" data-regclose="1">إلغاء</button></div></div>';
  }
  function setupReady(cb) {
    if (EVS) return cb();
    api("evalSetup", {}).then(function (r) {
      EVS = r;
      var dl = document.getElementById("rfFamilies") || document.body.appendChild(Object.assign(document.createElement("datalist"), { id: "rfFamilies" }));
      dl.innerHTML = r.families.map(function (f) { return '<option value="' + esc(f.name) + '">' + esc(f.id) + "</option>"; }).join("");
      cb();
    }).catch(function (e) { showMsg("⚠ " + e.message, false); });
  }
  function rfModeUI(f) {
    var mode = f.querySelector(".rf-mode").value, tg = f.querySelector(".rf-target"), info = f._info;
    tg.hidden = !(mode === "join" || mode === "pair");
    f.querySelector(".rf-new-unit").hidden = mode === "join";
    f.querySelector(".rf-days").closest(".field").hidden = mode === "pair";
    var cat = f.querySelector(".rf-cat");
    cat.value = mode === "single" ? cat.getAttribute("data-single") : cat.getAttribute("data-group");
    if (!tg.hidden) {
      var items = !info ? [] : mode === "join" ? info.groups.map(function (g) { return [g.start, g.label]; }) : info.singles.map(function (x) { return [x.code, x.label]; });
      tg.innerHTML = info ? (items.length ? items.map(function (i) { return '<option value="' + esc(i[0]) + '">' + esc(i[1]) + "</option>"; }).join("") : "<option value=''>لا يوجد</option>") : "<option value=''>اختر المعلم أولًا</option>";
    }
  }
  $("evList").addEventListener("change", function (e) {
    var f = e.target.closest(".reg-form"); if (!f) return;
    if (e.target.classList.contains("rf-mode")) rfModeUI(f);
    if (e.target.classList.contains("rf-teacher")) {
      f._info = null; rfModeUI(f);
      if (!e.target.value) return;
      api("evalTeacherInfo", { teacher: e.target.value }).then(function (r) { f._info = r; rfModeUI(f); })
        .catch(function (e2) { showMsg("⚠ " + e2.message, false); });
    }
  });
  // معاينة عدد مجالس هذا الشهر وفاتورته أثناء الكتابة
  var rfPrevT = null;
  function rfPreview(f) {
    var q = function (c) { return f.querySelector(c).value.trim(); }, box = f.querySelector(".rf-prev");
    var pick = availabilitySelection(f.querySelector(".rf-days"), q(".rf-teacher"), q(".rf-start"));
    if (pick && pick.repeat === "once") { box.textContent = "الموعد لمرة واحدة. تُسجَّل الباقة دون احتساب جدول أسبوعي من هذا الموعد."; return; }
    var pkg = digits(q(".rf-pkg"));
    if (pkg === "" || isNaN(Number(pkg))) { box.textContent = "اكتب الباقة الشهرية أولًا."; return; }
    var start = q(".rf-start"), days = q(".rf-pdays") || q(".rf-days");
    if (!start || !days) { box.textContent = "دون تاريخ بدء وأيام درس تُسجَّل الباقة كاملة (" + pkg + ")."; return; }
    box.textContent = "جارٍ الحساب…";
    api("evalPreview", { package: pkg, price: digits(q(".rf-price")), startDate: start, firstDays: days })
      .then(function (r) { box.textContent = r.message || ""; })
      .catch(function (e) { box.textContent = "⚠ " + e.message; });
  }
  $("evList").addEventListener("input", function (e) {
    var f = e.target.closest(".reg-form"); if (!f || !/rf-(pkg|price|start|pdays|days)/.test(e.target.className)) return;
    clearTimeout(rfPrevT); rfPrevT = setTimeout(function () { rfPreview(f); }, 500);
  });
  $("evList").addEventListener("click", function (e) {
    var rg = e.target.closest("[data-reg], [data-av-eval]");
    if (rg) {
      var item = rg.closest(".ev-item"), search = rg.hasAttribute("data-av-eval");
      var x0 = EV.evals.filter(function (y) { return y.id === item.getAttribute("data-id"); })[0];
      return setupReady(function () {
        if (!item.isConnected || !x0) return;
        var form = item.querySelector(".reg-form");
        if (!form) { item.insertAdjacentHTML("beforeend", regForm(x0)); form = item.querySelector(".reg-form"); rfModeUI(form); }
        if (!search) return;
        if (["join", "pair"].indexOf(form.querySelector(".rf-mode").value) >= 0)
          return showMsg("اختر مجلسًا فرديًا أو مجموعة جديدة للبحث عن موعد متاح.", false);
        searchAvailabilityForEvaluation(item, form);
      });
    }
    if (e.target.closest("[data-regclose]")) return e.target.closest(".reg-form").remove();
    var sv = e.target.closest("[data-regsave]");
    if (sv) return regSave(sv);
    var b = e.target.closest("[data-ev]"); if (!b) return;
    var it = b.closest(".ev-item"), st = b.getAttribute("data-ev"), teacher = it.querySelector(".evT").value;
    if (st === "وُزّع" && !teacher) return showMsg("⚠ اختر المعلم الذي يُوزَّع إليه الطالب.", false);
    b.disabled = true;
    api("assignEval", { id: it.getAttribute("data-id"), status: st, teacher: st === "جديد" ? "" : teacher, note: it.querySelector(".evN").value }).then(function () {
      var x = EV.evals.filter(function (y) { return y.id === it.getAttribute("data-id"); })[0];
      x.status = st; x.assigned = st === "جديد" ? "" : teacher; x.assignNote = it.querySelector(".evN").value;
      renderEvals(); showMsg("✓ " + (st === "وُزّع" ? "وُزّع " + x.name + " إلى " + teacher + ". ثم أضِف الطالب إلى جدول المعلم من صفحة الإدارة بعد تسجيله." : "حُدّثت حالة " + x.name + "."), true);
    }).catch(function (e2) { b.disabled = false; showMsg("⚠ " + e2.message, false); });
  });

  function regSave(btn) {
    var f = btn.closest(".reg-form"), it = btn.closest(".ev-item"), q = function (c) { return f.querySelector(c).value.trim(); };
    var mode = q(".rf-mode"), p = { id: it.getAttribute("data-id"), name: q(".rf-name"), age: q(".rf-age"), parent: q(".rf-parent"),
      newFamily: f.querySelector(".rf-new").checked, package: q(".rf-pkg"), price: q(".rf-price"), teacher: q(".rf-teacher"), mode: mode,
      category: q(".rf-cat"), days: q(".rf-days"), rate: q(".rf-rate"), note: it.querySelector(".evN").value,
      startDate: q(".rf-start"), firstDays: q(".rf-pdays"), waPhone: waNorm(q(".rf-wa")) };
    if (mode === "join") p.groupStart = q(".rf-target");
    if (mode === "pair") p.pairCode = q(".rf-target");
    if (mode === "single" || mode === "newgroup") p.availability = availabilitySelection(f.querySelector(".rf-days"), p.teacher, p.startDate);
    if (!p.parent) return showMsg("⚠ اكتب اسم ولي الأمر.", false);
    if (p.newFamily && waBad(p.waPhone)) return showMsg("⚠ " + waBad(p.waPhone), false);
    if (p.price === "") return showMsg("⚠ اكتب سعر المجلس (0 إن كان تطوّعًا).", false);
    if (!p.teacher) return showMsg("⚠ اختر المعلم.", false);
    if (p.package !== "" && p.startDate && !(p.firstDays || p.days)) return showMsg("⚠ اكتب أيام الدرس لحساب مجالس هذا الشهر، أو أفرغ تاريخ أول مجلس لتسجيل الباقة كاملة.", false);
    if ((mode === "join" && !p.groupStart) || (mode === "pair" && !p.pairCode)) return showMsg("⚠ اختر " + (mode === "join" ? "المجموعة" : "الطالب الفردي") + ".", false);
    btn.disabled = true; btn.textContent = "جارٍ البحث عن طالب مسجَّل بالاسم نفسه…";
    var reset = function () { btn.disabled = false; btn.textContent = "تسجيل الطالب وإضافته"; };
    dupCheck({ name: p.name, parent: p.parent, waPhone: p.waPhone, evalId: p.id }, "ربطه بالطالب المسجَّل المختار", function (c) {
    if (c && c.link) { p.linkCode = c.link; p.code = c.link; }
    if (c && c.fresh) p.dupOk = 1;
    btn.textContent = "جارٍ فحص أعمدة المعلم…";
    fillCheck(p, function () {
    btn.textContent = "جارٍ التسجيل… قد يستغرق ذلك دقيقة";
    api("evalRegister", p).then(function (r) {
      var x = EV.evals.filter(function (y) { return y.id === p.id; })[0];
      x.status = "وُزّع"; x.assigned = p.teacher; x.assignNote = "الكود " + r.code;
      renderEvals();
      var fmTxt = r.firstMonth && r.firstMonth.applies ? "\nمجالس هذا الشهر: " + r.firstMonth.sessions + " من " + r.firstMonth.monthly + " (فاتورته " + r.firstMonth.total + ")" +
        (r.firstMonth.sessions < r.firstMonth.monthly ? "، وتعود الباقة الشهرية كاملة بعد قفل الشهر." : "") : "";
      showMsg("✓ " + (r.linked ? "رُبط الطلب بالطالب المسجَّل " + r.code + " في الأسرة " + r.familyId + "، ولم يُنشأ كود جديد" : r.existed ? "كان مسجَّلًا من قبل بالكود " + r.code + (r.filled.length ? "، وأُكملت بياناته: " + r.filled.join("، ") : "") : "سُجّل " + p.name + " بالكود " + r.code + " في الأسرة " + r.familyId) + ".\n" + r.message + fmTxt + (r.wa ? "\n" + waNote(r.wa) : ""), true);
    }).catch(function (e) { reset(); showMsg("⚠ " + e.message, false); });
    }, reset);
    }, reset);
  }

  /* ---------- طلاب يبحثون عن مجموعة (الإدارة: المدير وخدمة العملاء) ---------- */
  var EVG = null, EVG_BY = {}, evgLoading = null;
  (function buildEvgCard() {
    if (!NX || !$("aEvals")) return;
    var host = $("evbCard");
    var html = '<section class="card" id="evgCard"><div class="min-row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">طلاب يبحثون عن مجموعة</h2>' +
      '<button type="button" class="ghost small" id="evgTeachBtn">نوع معلمي الأدب</button></div>' +
      '<p class="note">من تقييم أي طالب أدب اضغط «اطلب اقتراح مجموعة»، فيصل تقريره إلى معلمي الأدب من نوعه، بلا اسم ولي الأمر ولا هاتفه. تظهر اقتراحاتهم هنا، فتتفق مع ولي الأمر ثم تختار اقتراحًا فيُغلق الطلب ويُبلَّغ المعلم.</p>' +
      '<div id="evgTeach" hidden></div><div id="evgForm"></div><div id="evgList"><div class="loading">جارٍ التحميل…</div></div></section>';
    if (host) host.insertAdjacentHTML("afterend", html); else $("aEvals").insertAdjacentHTML("afterbegin", html);
    $("evgCard").addEventListener("click", evgAdminClick);
  })();
  function loadEvg() {
    if (!$("evgList")) return Promise.resolve(false);
    if (evgLoading) return evgLoading;
    evgLoading = api("evgList", {}).then(function (r) {
      EVG = r; EVG_BY = {}; r.list.forEach(function (x) { EVG_BY[x.id] = x; });
      evgAdminRender();
      if (EV) {
        var reports = new Map(EV.evals.map(function (x) { return [String(x.id), x]; }));
        $("evList").querySelectorAll(".ev-item [data-evg-line]").forEach(function (line) {
          var x = reports.get(line.closest(".ev-item").dataset.id);
          if (x) {
            var markup = evgLine(x);
            if (line.innerHTML !== markup) line.innerHTML = markup;
          }
        });
      }
      return true;
    }).catch(function (e) {
      $("evgList").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>";
      return false;
    }).finally(function () { evgLoading = null; });
    return evgLoading;
  }
  var EVSUB = null;
  (function buildEvSub() {
    if (!NX || !$("aEvals") || !$("evList")) return;
    $("evList").closest("section").id = "evNewCard";
    EVSUB = subTabs("aEvals", [
      { k: "booked", label: "التقييمات المحجوزة", ids: ["evbCard"], load: loadEvBooked },
      { k: "new", label: "تقارير التقييمات المنتهية", ids: ["evNewCard"], load: function () { loadEvals(); loadEvg(); } },
      { k: "evg", label: "طلاب يبحثون عن مجموعة", ids: ["evgCard"], load: loadEvg }
    ], "booked");
  })();
  // سطر الحالة وزر الطلب داخل بطاقة التقييم
  function evgLine(x) {
    if (x.category !== "أدب") return "";
    var r = EVG_BY[x.id];
    if (r && r.status === "open") return '<div class="note" style="margin:6px 0">📣 أُرسل إلى ' + r.to.length + " من المعلمين · " + (r.props.length ? "<b>" + r.props.length + " اقتراح</b>" : "لا اقتراحات بعد") +
      ' <button type="button" class="link-btn" data-evgshow="' + esc(x.id) + '">عرض الاقتراحات</button></div>';
    if (r && r.chosen) return '<div class="note" style="margin:6px 0">✓ اختير اقتراح ' + pfTeacherLink(r.chosen.teacher) + ": " + esc(evgPropTxt(r.chosen)) + "</div>";
    if (x.status !== "جديد") return "";
    return '<div style="margin:6px 0"><button type="button" class="ghost small" data-evgask="' + esc(x.id) + '">📣 اطلب اقتراح مجموعة من معلمي الأدب</button></div>';
  }
  function evgSexKey(g) { return g === "ذكر" ? "m" : g === "أنثى" ? "f" : ""; }
  function evgAskHtml(x) {
    var r = EVG_BY[x.id], sent = r && r.status === "open" ? r.to : [], sk = evgSexKey(x.gender), T = EVG.teach || {};
    var fit = [], other = [];
    EVG.teachers.forEach(function (n) { if (sent.indexOf(n) !== -1) return; var s = T[n] || {}; (s.adab && s.g === sk ? fit : other).push(n); });
    var box = function (n, on) { var s = T[n] || {}; return '<label class="chk" style="display:inline-flex;margin:3px 10px 3px 0"><input type="checkbox" class="evg-to" style="width:auto" value="' + esc(n) + '"' + (on ? " checked" : "") + "> " + esc(n) +
      (s.g ? "" : ' <span class="note">(لم يُحدَّد نوعه)</span>') + "</label>"; };
    return '<div class="evb-form"><b>اطلب اقتراح مجموعة للطالب: ' + esc(x.name) + "</b>" +
      '<div class="note">' + esc([x.age, x.gender].filter(Boolean).join(" · ")) + (sent.length ? " · أُرسل من قبل إلى: " + esc(sent.join("، ")) : "") + "</div>" +
      '<div style="margin:10px 0 4px"><b>معلمو الأدب من نوعه</b><div>' + (fit.length ? fit.map(function (n) { return box(n, true); }).join("") : '<span class="note">لا أحد. حدّد نوع المعلمين من «نوع معلمي الأدب».</span>') + "</div></div>" +
      (other.length ? '<details><summary class="link-btn">معلمون آخرون</summary><div>' + other.map(function (n) { return box(n, false); }).join("") + "</div></details>" : "") +
      '<div class="field"><label>ملاحظة للمعلمين (اختياري)</label><input id="evgNote" maxlength="500" placeholder="مثال: الأسرة تفضّل المساء بعد 6"></div>' +
      '<p class="note">يصل إلى كل معلم بريد فيه تقرير التقييم والسن والنوع، دون اسم ولي الأمر ولا هاتفه ولا «ملاحظات للإدارة».</p>' +
      '<div class="ev-acts"><button type="button" class="primary small" data-evgsend="' + esc(x.id) + '">إرسال للمعلمين</button><button type="button" class="ghost small" data-evgclose="1">إلغاء</button></div></div>';
  }
  function evgAdminRender() {
    var open = EVG.list.filter(function (x) { return x.status === "open"; }), done = EVG.list.filter(function (x) { return x.status !== "open"; }).slice(0, 10);
    var item = function (x) {
      var waiting = x.to.filter(function (n) { return !x.props.some(function (p) { return p.teacher === n; }); });
      return '<div class="ev-row" style="display:block" id="evg-' + esc(x.id) + '"><div class="min-row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><div><b>' + esc(x.name) + "</b> " +
        '<span class="ev-pill' + (x.props.length ? "" : " mut") + '">' + (x.props.length ? x.props.filter(function (p) { return p.kind !== "none"; }).length + " اقتراح" : "لا اقتراحات بعد") + "</span>" +
        '<div class="note">' + esc([x.age, x.gender].filter(Boolean).join(" · ")) + " · أرسله " + esc(x.by) + " " + esc(x.at) + "</div>" + (x.note ? '<div class="note">ملاحظتك: ' + esc(x.note) + "</div>" : "") + "</div>" +
        '<div class="ev-acts" style="margin:0;flex-direction:column;align-items:flex-end;gap:4px"><button type="button" class="link-btn" data-evgmore="' + esc(x.id) + '">إرسال لمعلمين آخرين</button>' +
        '<button type="button" class="link-btn" style="color:#b3261e" data-evgend="' + esc(x.id) + '">إغلاق الطلب بلا اختيار</button></div></div>' +
        x.props.map(function (p) {
          return '<div class="evb-form" style="margin:6px 0;padding:8px 12px"><div class="min-row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><div><b>' + pfTeacherLink(p.teacher) + "</b>" +
            '<div>' + esc(evgPropTxt(p)) + '</div><div class="note">' + esc(p.at) + "</div></div>" +
            (p.kind === "none" ? "" : '<button type="button" class="primary small" style="width:auto" data-evgpick="' + esc(x.id) + '" data-t="' + esc(p.teacher) + '">اختيار هذا الاقتراح</button>') + "</div></div>";
        }).join("") +
        (waiting.length ? '<div class="note">لم يرد بعد: ' + esc(waiting.join("، ")) + "</div>" : "") + "</div>";
    };
    var itemDone = function (x) {
      return '<div class="ev-row"><div><b>' + esc(x.name) + "</b> " + (x.chosen ? '<span class="ev-pill">اختير ' + pfTeacherLink(x.chosen.teacher) + "</span>" : '<span class="ev-pill mut">أُغلق بلا اختيار</span>') +
        (x.chosen ? '<div class="note">' + esc(evgPropTxt(x.chosen)) + "</div>" : "") + '<div class="note">' + esc(x.closedBy) + " " + esc(x.closedAt) + "</div></div>" +
        '<button type="button" class="link-btn" data-evgmore="' + esc(x.id) + '">إرسال مرة أخرى</button></div>';
    };
    $("evgList").innerHTML = (open.length ? open.map(item).join("") : '<div class="note">لا طلبات مفتوحة.</div>') +
      (done.length ? '<h3 style="margin:14px 0 4px;font-size:15px">طلبات أُغلقت</h3>' + done.map(itemDone).join("") : "");
  }
  function evgTeachHtml() {
    var T = EVG.teach || {};
    return '<div class="evb-form"><b>نوع معلمي الأدب</b><p class="note">يُختار المعلمون تلقائيًا لكل طالب بحسب هذا الجدول: معلمو الأدب من نوع الطالب نفسه. ويمكنك تعديل الاختيار قبل كل إرسال.</p>' +
      EVG.teachers.map(function (n) { var s = T[n] || {};
        return '<div class="min-row evg-tr" data-n="' + esc(n) + '" style="gap:10px;flex-wrap:wrap;margin:4px 0"><span style="min-width:150px">' + esc(n) + "</span>" +
          '<select class="date-sel evg-g"><option value="">— النوع —</option><option value="m"' + (s.g === "m" ? " selected" : "") + '>معلم</option><option value="f"' + (s.g === "f" ? " selected" : "") + ">معلمة</option></select>" +
          '<label class="chk"><input type="checkbox" class="evg-a" style="width:auto"' + (s.adab ? " checked" : "") + "> يدرّس الأدب</label></div>"; }).join("") +
      '<div class="ev-acts"><button type="button" class="primary small" data-evgteachsave="1">حفظ</button><button type="button" class="ghost small" data-evgteachclose="1">إغلاق</button></div></div>';
  }
  function evgOpenAsk(x) {
    if (EVSUB && $("evgCard").hidden) EVSUB.show("evg", true);
    var form = $("evgForm");
    form.innerHTML = evgAskHtml(x);
    form.scrollIntoView({ block: "nearest" });
  }
  function evgAdminClick(e) {
    if (e.target.id === "evgTeachBtn") { if (!EVG) return; var tb = $("evgTeach"); tb.hidden = !tb.hidden; if (!tb.hidden) tb.innerHTML = evgTeachHtml(); return; }
    if (e.target.closest("[data-evgteachclose]")) { $("evgTeach").hidden = true; return; }
    var ts = e.target.closest("[data-evgteachsave]");
    if (ts) {
      var map = {}; $("evgTeach").querySelectorAll(".evg-tr").forEach(function (r) { map[r.getAttribute("data-n")] = { g: r.querySelector(".evg-g").value, adab: r.querySelector(".evg-a").checked }; });
      ts.disabled = true;
      api("evgTeach", { map: map }).then(function (r) { EVG.teach = r.teach; $("evgTeach").hidden = true; showMsg("✓ حُفظ نوع معلمي الأدب.", true); })
        .catch(function (e2) { ts.disabled = false; showMsg("⚠ " + e2.message, false); });
      return;
    }
    if (e.target.closest("[data-evgclose]")) { $("evgForm").innerHTML = ""; return; }
    var mo = e.target.closest("[data-evgmore]");
    if (mo) { var r0 = EVG_BY[mo.getAttribute("data-evgmore")]; if (r0) evgOpenAsk({ id: r0.id, name: r0.name, age: r0.age, gender: r0.gender }); return; }
    var sd = e.target.closest("[data-evgsend]");
    if (sd) {
      var to = []; $("evgForm").querySelectorAll(".evg-to:checked").forEach(function (c) { to.push(c.value); });
      if (!to.length) return showMsg("⚠ اختر معلمًا واحدًا على الأقل.", false);
      sd.disabled = true; sd.textContent = "جارٍ الإرسال…";
      api("evgSend", { id: sd.getAttribute("data-evgsend"), to: to, note: $("evgNote") ? $("evgNote").value.trim() : "" }).then(function (r) {
        $("evgForm").innerHTML = ""; loadEvg();
        showMsg("✓ أُرسل الطلب إلى " + r.sent + " من المعلمين" + (r.mailed < r.sent ? ".\n⚠ لم يصل البريد إلى " + (r.sent - r.mailed) + " منهم (لا بريد مسجَّل)، لكنهم يرونه في البورتال." : "، ووصلهم بريد."), r.mailed === r.sent);
      }).catch(function (e2) { sd.disabled = false; sd.textContent = "إرسال للمعلمين"; showMsg("⚠ " + e2.message, false); });
      return;
    }
    var pk = e.target.closest("[data-evgpick]");
    if (pk) {
      pk.disabled = true; pk.textContent = "جارٍ الحفظ…";
      api("evgPick", { id: pk.getAttribute("data-evgpick"), teacher: pk.getAttribute("data-t") }).then(function (r) {
        loadEvg(); showMsg("✓ اختير اقتراح " + pk.getAttribute("data-t") + "، وأُغلق الطلب عند باقي المعلمين" + (r.mailed ? "، وأُبلغ المعلم بالبريد." : ".\n⚠ لم يُرسل البريد للمعلم (لا بريد مسجَّل له).") +
          "\nأضِف الطالب إلى جدوله من «➕ تسجيله وإضافته إلى معلم».", r.mailed);
      }).catch(function (e2) { pk.disabled = false; pk.textContent = "اختيار هذا الاقتراح"; showMsg("⚠ " + e2.message, false); });
      return;
    }
    var en = e.target.closest("[data-evgend]");
    if (en) {
      en.disabled = true;
      api("evgClose", { id: en.getAttribute("data-evgend") }).then(function () { loadEvg(); showMsg("✓ أُغلق الطلب.", true); })
        .catch(function (e2) { en.disabled = false; showMsg("⚠ " + e2.message, false); });
    }
  }
  $("evList") && $("evList").addEventListener("click", function (e) {
    var ak = e.target.closest("[data-evgask]");
    if (ak) {
      var x = EV.evals.find(function (y) { return String(y.id) === ak.dataset.evgask; });
      if (!x) return;
      if (EVG && !evgLoading) { evgOpenAsk(x); return; }
      var card = ak.closest(".ev-item");
      var label = ak.textContent;
      ak.disabled = true;
      ak.textContent = "جارٍ تحميل قائمة المعلمين…";
      loadEvg().then(function (loaded) {
        if (!card.isConnected || !card.open || !$("aEvals") || $("aEvals").hidden ||
            ($("evNewCard") && $("evNewCard").hidden)) return;
        if (!loaded) {
          ak.disabled = false;
          ak.textContent = label;
          return showMsg("تعذّر تحميل قائمة المعلمين. اضغط الزر للمحاولة مرة أخرى.", false);
        }
        var request = EVG_BY[x.id];
        if (request && (request.status === "open" || request.chosen)) {
          showMsg("يوجد طلب اقتراح مسجّل لهذا الطالب.", true);
          return;
        }
        evgOpenAsk(x);
      });
      return;
    }
    var sh = e.target.closest("[data-evgshow]");
    if (sh) { if (EVSUB) EVSUB.show("evg", true); var el = document.getElementById("evg-" + sh.getAttribute("data-evgshow")); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); }
  });

  /* ======================= الصفحة الرئيسية: ملخص الشهر فوق، وشغل اليوم تحته =======================
   * المعلم: ملخص مجالسه وأجره وتنبيهات المتأخر، ثم مجالس اليوم كما هي.
   * الإدارة (كل منصب): الكروت التي تسمح بها صلاحياته فقط، تظهر من آخر نسخة محفوظة ثم تتحدث في الخلفية. */
  function canG(g) { return ROLE === "admin" || !ROLE || !!(PERMS && PERMS[g]); }
  (function homeStyle() {
    document.head.insertAdjacentHTML("beforeend", "<style>" +
      ":root{--dz1:#2E7D32;--dz2:#5B7FD6;--dz3:#E89B2D;--dz4:#8E6CC0;--dz5:#D1495B;--dz0:#DFE5DA}" +
      "html.ga-dark{--dz1:#4CAF50;--dz2:#7B9BE8;--dz3:#D08A20;--dz4:#A88BD8;--dz5:#E36B7A;--dz0:#2B3A2D}" +
      ".home-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:12px;margin-bottom:12px}" +
      ".home-grid>.card{margin:0}.home-grid h3{margin:0 0 8px;font-size:15.5px}" +
      ".dz{display:flex;gap:14px;align-items:center;flex-wrap:wrap}.dz svg{width:136px;height:136px;flex:none;overflow:visible}" +
      ".dz path{stroke:var(--card);stroke-width:2;transition:opacity .15s}.dz svg:hover path{opacity:.55}.dz svg path:hover{opacity:1}" +
      ".dz .c1{fill:var(--dz1)}.dz .c2{fill:var(--dz2)}.dz .c3{fill:var(--dz3)}.dz .c4{fill:var(--dz4)}.dz .c5{fill:var(--dz5)}.dz .c0{fill:var(--dz0)}" +
      ".dz-t{font:800 22px Cairo,sans-serif;fill:var(--ink)}.dz-s{font:600 11.5px Cairo,sans-serif;fill:var(--muted)}" +
      ".dz-leg{list-style:none;margin:0;padding:0;flex:1;min-width:150px;font-size:13.5px}.dz-leg li{display:flex;align-items:center;gap:7px;padding:2px 0}" +
      ".dz-leg i{width:11px;height:11px;border-radius:3px;flex:none}.dz-leg i.c1{background:var(--dz1)}.dz-leg i.c2{background:var(--dz2)}.dz-leg i.c3{background:var(--dz3)}.dz-leg i.c4{background:var(--dz4)}.dz-leg i.c5{background:var(--dz5)}" +
      ".dz-leg b{margin-inline-start:auto;font-weight:700}.dz-leg span.p{color:var(--muted);font-size:12px;min-width:34px;text-align:left}" +
      ".hk{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}.hk div{background:var(--bg);border-radius:10px;padding:6px 10px}.hk .k{font-size:12px;color:var(--muted)}.hk .v{font-weight:800;font-size:17px}" +
      ".task{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 0;border-top:1px solid var(--line)}.task:first-of-type{border-top:0}.task .n{font-weight:800;font-size:18px;min-width:28px;text-align:center}" +
      ".task.warn .n{color:var(--warn)}.task .d{flex:1}.task .d .note{margin:0}" +
      "#tHome{grid-column:1/-1}@media(max-width:860px){.layout.picked #tHome{display:none}}</style>");
  })();
  // جراف دائري: segs = [{l: الاسم, v: القيمة, c: 1..5}]
  function donut(segs, center, sub) {
    var tot = segs.reduce(function (a, s) { return a + (Number(s.v) || 0); }, 0), R = 64, r = 40, a0 = -Math.PI / 2, paths = "";
    var pt = function (rad, a) { return (70 + rad * Math.cos(a)).toFixed(2) + " " + (70 + rad * Math.sin(a)).toFixed(2); };
    if (!tot) paths = '<path class="c0" d="M ' + pt(R, 0) + " A " + R + " " + R + " 0 1 1 " + pt(R, Math.PI) + " A " + R + " " + R + " 0 1 1 " + pt(R, 0) + " M " + pt(r, 0) + " A " + r + " " + r + " 0 1 0 " + pt(r, Math.PI) + " A " + r + " " + r + " 0 1 0 " + pt(r, 0) + ' Z" fill-rule="evenodd"/>';
    else segs.forEach(function (s) {
      var v = Number(s.v) || 0; if (!v) return;
      if (v === tot) {   // قسم واحد يملأ الدائرة: نصفان حتى لا يمتلئ الثقب
        var t1 = esc(s.l + ": " + numf(v) + " (100%)");
        paths += [[a0, a0 + Math.PI], [a0 + Math.PI, a0 + Math.PI * 2]].map(function (q) { return '<path class="c' + s.c + '" d="M ' + pt(R, q[0]) + " A " + R + " " + R + " 0 0 1 " + pt(R, q[1]) + " L " + pt(r, q[1]) + " A " + r + " " + r + " 0 0 0 " + pt(r, q[0]) + ' Z" style="stroke:none"><title>' + t1 + "</title></path>"; }).join("");
        return;
      }
      var a1 = a0 + v / tot * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0;
      paths += '<path class="c' + s.c + '" d="M ' + pt(R, a0) + " A " + R + " " + R + " 0 " + big + " 1 " + pt(R, a1) + " L " + pt(r, a1) + " A " + r + " " + r + " 0 " + big + " 0 " + pt(r, a0) + ' Z"><title>' +
        esc(s.l + ": " + numf(v) + " (" + Math.round(v * 100 / tot) + "%)") + "</title></path>";
      a0 = a1;
    });
    return '<div class="dz"><svg viewBox="0 0 140 140" role="img" aria-label="' + esc(segs.map(function (s) { return s.l + " " + s.v; }).join("، ")) + '">' + paths +
      '<text class="dz-t" x="70" y="72" text-anchor="middle">' + esc(center) + '</text><text class="dz-s" x="70" y="92" text-anchor="middle">' + esc(sub || "") + "</text></svg>" +
      '<ul class="dz-leg">' + segs.map(function (s) { var v = Number(s.v) || 0;
        return '<li><i class="c' + s.c + '"></i>' + esc(s.l) + "<b>" + numf(v) + '</b><span class="p">' + (tot ? Math.round(v * 100 / tot) + "%" : "") + "</span></li>"; }).join("") + "</ul></div>";
  }
  var DZ_ST = [["done", "حضر", 1], ["makeup", "تعويض", 2], ["pTeacher", "تأجيل من المعلم", 3], ["pStudent", "تأجيل من الطالب", 4], ["absent", "غياب دون تنبيه", 5]];
  function hk(list) { return '<div class="hk">' + list.map(function (x) { return '<div><div class="k">' + x[0] + '</div><div class="v">' + x[1] + "</div></div>"; }).join("") + "</div>"; }
  function cairoKey(d) { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d || new Date()); } catch (e) { return (d || new Date()).toISOString().slice(0, 10); } }
  function cairoTime(iso) {
    try { return new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso)).replace("AM", "ص").replace("PM", "م"); } catch (e) { return ""; }
  }
  function taskRow(n, title, sub, go, warn, goAttr) {
    return '<div class="task' + (warn && n ? " warn" : "") + '"><div class="n">' + n + '</div><div class="d"><b>' + title + "</b>" + (sub ? '<div class="note">' + sub + "</div>" : "") + "</div>" +
      (go ? '<button type="button" class="link-btn" ' + (goAttr || "data-go") + '="' + go + '">فتح ←</button>' : "") + "</div>";
  }

  // ---------- المعلم ----------
  var THM = null;
  // طلبات التنبيهات ثانوية: تنتظر حتى يفرغ المعلم من طلباته (نقرة أو حفظ أو طلب في الطابور) بحد أقصى 8 ث
  function apiCalm(action, payload, maxWait) {
    var t0 = Date.now();
    return new Promise(function (res) {
      (function chk() { if ((!apiWaitFg.length && Date.now() >= apiFgUntil && apiBusy < 2 && !saving) || Date.now() - t0 > (maxWait || 8000)) res(); else setTimeout(chk, 250); })();
    }).then(function () { return api(action, payload); });
  }
  // رئيسية المعلم: كل قسم يظهر أول ما تصل بياناته، وخطؤه (مهلة أو انقطاع) يُعرض داخل القسم نفسه مع «أعد المحاولة»
  function thmSave(me, ck) { if (THM !== me) return; me.at = Date.now(); viewCacheSet(ck, me); }
  function tStats(me, ck) {
    me.sErr = "";
    if (!me.stats) renderTHome(false);
    return api("stats", { month: me.month }).then(function (r) { me.stats = r.stats; me.sErr = ""; }, function (e) { me.sErr = String((e && e.message) || e).split(" (")[0]; })
      .then(function () { if (THM !== me) return; thmSave(me, ck); renderTHome(false); PERF.mark(me.sErr ? "tstats-err" : "tstats"); });
  }
  function tAlerts(me, ck) {
    me.alState = "load"; me.alErr = "";
    if (me.ev !== undefined || me.stats) renderTHome(!!me.at);
    var bad = 0, fail = function (e) { bad++; me.alErr = String((e && e.message) || e).split(" (")[0]; };
    var jobs = [
      apiCalm("evMine", {}).then(function (r) { me.ev = (r.list || []).map(function (x) { return { s: x.state, st: x.start, n: x.name }; }); }),
      apiCalm("evgMine", {}).then(function (r) { me.evg = (r.list || []).filter(function (x) { return x.open && !x.mine; }).length; }),
      apiCalm("mrMine", {}).then(function (r) { me.mr = r.months || []; })
    ].map(function (p) { return p.catch(fail); });
    return Promise.all(jobs).then(function () { if (THM !== me) return; me.alState = bad ? "err" : "ok"; thmSave(me, ck); renderTHome(false); PERF.mark(bad ? "talerts-err" : "talerts"); });
  }
  function loadTHome() {
    var box = $("tHome"); if (!box || !D) return;
    if (!(isSession() && ROLE === "teacher")) { box.hidden = true; return; }
    box.hidden = false;
    var ck = "tHome|" + D.teacher + "|" + D.month, c = viewCacheGet(ck);
    var me = c || { month: D.month };
    me.month = D.month; me.sErr = ""; me.alState = "load"; me.alErr = "";
    THM = me;
    renderTHome(!!c);
    THM.retry = function (what) { if (THM !== me) return; if (what === "s") tStats(me, ck); else tAlerts(me, ck); };
    tStats(me, ck).then(function () { return tAlerts(me, ck); });
    loadTAnn();
  }
  function renderTHome(stale) {
    var box = $("tHome"), t = THM.stats, h = '<div class="min-row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h2 style="margin:0">ملخص الشهر — ' + esc(THM.month || "") + "</h2>" +
      (stale ? '<span class="note">⟳ جارٍ التحديث… (آخر نسخة ' + esc(THM.at ? fmtAge(THM.at) : "") + ")</span>" : "") + "</div>";
    var retryBtn = function (w) { return ' <button type="button" class="link-btn" data-tretry="' + w + '">أعد المحاولة</button>'; };
    if (!t) { box.innerHTML = h + (THM.sErr ? '<div class="note">⚠ تعذّر تحميل ملخص الشهر (' + esc(THM.sErr) + ")." + retryBtn("s") + "</div>" : '<div class="loading">جارٍ التحميل…</div>'); return; }
    if (!t.ok) { box.innerHTML = h + '<div class="note">⚠ ' + esc(t.error || "") + "</div>"; return; }
    var segs = DZ_ST.map(function (s) { return { l: s[1], v: t.counts ? t.counts[s[0]] || 0 : 0, c: s[2] }; });
    var alerts = [], now = Date.now();
    var lateEv = (THM.ev || []).filter(function (x) { return x.s !== "أُرسل" && x.st && new Date(x.st).getTime() < now; });
    if (lateEv.length) alerts.push(taskRow(lateEv.length, "تقرير تقييم لم يُكتب", lateEv.map(function (x) { return x.n; }).join("، "), "tEval", true, "data-tgo"));
    if (THM.evg) alerts.push(taskRow(THM.evg, "طلاب يبحثون عن مجموعة ينتظرون اقتراحك", "", "tEvg", true, "data-tgo"));
    (THM.mr || []).forEach(function (m) {
      if (m.status === "بانتظار المراجعة" || m.status === "معتمد") return;
      var left = Math.ceil((new Date(m.deadline + "T23:59:00+02:00").getTime() - now) / 864e5);
      if (m.late || left <= 6) alerts.push(taskRow("!", "التقرير الشهري لـ" + esc(m.month) + (m.status === "أُعيد للمعلم" ? " أُعيد إليك للتعديل" : " لم يُرسل بعد"),
        m.late || left < 0 ? "فات آخر موعد (" + esc(fmtDate(m.deadline)) + ")" : "آخر موعد " + esc(fmtDate(m.deadline)) + (left <= 1 ? " — غدًا أو اليوم" : " — بعد " + left + " أيام"), "tMr", true, "data-tgo"));
    });
    recLockedAlerts().forEach(function (x) { alerts.push(x); });
    mkAlerts().forEach(function (x) { alerts.push(x); });
    var alHtml = alerts.length ? '<h3 style="margin:14px 0 2px;font-size:15.5px">يحتاج انتباهك</h3>' + alerts.join("") : "";
    if (THM.alState === "load" && !alerts.length) alHtml = '<div class="note" style="margin-top:12px">⏳ جارٍ تحميل التنبيهات…</div>';
    if (THM.alState === "err") alHtml += '<div class="note" style="margin-top:10px">⚠ تعذّر تحميل بعض التنبيهات' + (THM.alErr ? " (" + esc(THM.alErr) + ")" : "") + "." + retryBtn("a") + "</div>";
    box.innerHTML = h + '<div class="home-grid" style="margin:10px 0 0"><div>' + donut(segs, numf(t.sessions), "مجلسًا") + "</div><div>" +
      hk([["ساعات التدريس", numf(t.hours, 1)], ["التقييمات", numf(t.evaluations)], ["المرتب حتى الآن", money(t.salary)], [t.bonus > 0 ? "حافز الإنترنت" : "يبقى للحافز", t.bonus > 0 ? money(t.bonus) : (t.bonusLimit ? sessionsWord(Math.max(t.bonusLimit - t.sessions, 0)) : "—")]]) +
      "</div></div>" + alHtml;
  }
  (function buildTHome() {
    if (!$("app")) return;
    $("app").insertAdjacentHTML("afterbegin", '<section class="card" id="tHome" hidden></section>');
    $("tHome").addEventListener("click", function (e) { var r = e.target.closest("[data-tretry]"); if (r && THM && THM.retry) { THM.retry(r.getAttribute("data-tretry")); return; } var g = e.target.closest("[data-tgo]"); if (g && typeof tShow === "function") tShow(g.getAttribute("data-tgo")); });
  })();

  // ---------- الإدارة ----------
  var HM = {};
  (function buildAHome() {
    if (!$("aSum")) return;
    $("aSum").insertAdjacentHTML("beforebegin", '<div id="aHome" data-sec="today"></div>');
    var tb = document.querySelector('.admin-tabs [data-atab="today"]'); if (tb) tb.firstChild.nodeValue = "الرئيسية";
    $("aHome").addEventListener("click", function (e) {
      var g = e.target.closest("[data-go]"); if (!g) return;
      var b = document.querySelector('.admin-tabs [data-atab="' + g.getAttribute("data-go") + '"]'); if (b) b.click();
    });
  })();
  function loadAHome() {
    if (!$("aHome")) return;
    HM = viewCacheGet("aHome") || {};
    renderAHome(true);
    var jobs = [];
    if (canG("evals")) {
      jobs.push(api("evBooked", {}).then(function (r) { HM.ev = r.list.map(function (x) { return { n: x.name, t: x.teacher, st: x.start, rep: x.report, c: !!x.cancelled }; }); }));
      jobs.push(api("evgList", {}).then(function (r) { HM.evg = r.list.filter(function (x) { return x.status === "open"; }).map(function (x) { return { n: x.name, p: x.props.length }; }); }));
    }
    if (canG("requests")) jobs.push(api("reqList", {}).then(function (r) { HM.req = r.pending.length; }));
    if (canG("mreports")) jobs.push(api("mrAdmin", { part: "teachers" }).then(function (r) { HM.mr = { month: r.month, deadline: r.deadline, t: (r.teachers || []).map(function (x) { return { n: x.teacher, s: x.status, late: x.late, off: x.offline }; }) }; }));
    Promise.all(jobs.map(function (p) { return p.catch(function () {}); })).then(function () { viewCacheSet("aHome", HM); renderAHome(false); });
  }
  function renderAHome(stale) {
    var box = $("aHome"); if (!box) return;
    var cards = [], tasks = [], o = canG("overview") ? OV : null, today = cairoKey(), mk = today.slice(0, 7);
    if (o && o.teachers) {
      var tot = { s: 0, h: 0, e: 0, n: 0 }, cn = {};
      o.teachers.forEach(function (t) { if (!t.ok) return; tot.n++; tot.s += t.sessions || 0; tot.h += t.hours || 0; tot.e += t.evaluations || 0; DZ_ST.forEach(function (s) { cn[s[0]] = (cn[s[0]] || 0) + cnt(t, s[0]); }); });
      cards.push('<section class="card"><h3>المجالس — ' + esc(o.month) + "</h3>" + donut(DZ_ST.map(function (s) { return { l: s[1], v: cn[s[0]] || 0, c: s[2] }; }), numf(tot.s), "مجلسًا") +
        hk([["ساعات التدريس", numf(tot.h, 1)], ["التقييمات", numf(tot.e)], ["المعلمون", numf(tot.n)], ["آخر قراءة", esc(String(o.updated || "").slice(11) || "—")]]) + "</section>");
      var fm = o.money && o.money.families && o.money.families.egp;
      if (fm && canG("money")) cards.push('<section class="card"><h3>تحصيل فواتير الشهر</h3>' +
        donut([{ l: "المدفوع", v: fm.paid, c: 1 }, { l: "المتبقي على الأسر", v: fm.due, c: 3 }], (fm.invoices ? Math.round(fm.paid * 100 / fm.invoices) : 0) + "%", "حُصّل") +
        hk([["فواتير الشهر", money(fm.invoices)], ["لم تدفع", numf(fm.unpaid) + " أسرة"], ["دفعت جزءًا", numf(fm.partial) + " أسرة"], ["أرصدة مقدّمة", money(fm.credit)]]) + "</section>");
    }
    if (HM.ev && canG("evals")) {
      var now = Date.now(), mon = HM.ev.filter(function (x) { return x.st && cairoKey(new Date(x.st)).slice(0, 7) === mk; });
      var g = { sent: 0, up: 0, late: 0, c: 0 };
      mon.forEach(function (x) { if (x.c) g.c++; else if (x.rep === "sent") g.sent++; else if (new Date(x.st).getTime() > now) g.up++; else g.late++; });
      cards.push('<section class="card"><h3>تقييمات الشهر</h3>' + donut([{ l: "كُتب تقريرها", v: g.sent, c: 1 }, { l: "قادمة", v: g.up, c: 2 }, { l: "لم يُكتب تقريرها", v: g.late, c: 3 }, { l: "أُلغيت", v: g.c, c: 4 }], numf(mon.length), "تقييمًا") + "</section>");
      var td = HM.ev.filter(function (x) { return !x.c && x.st && cairoKey(new Date(x.st)) === today; }).sort(function (a, b) { return a.st < b.st ? -1 : 1; });
      tasks.push(taskRow(td.length, "تقييمات اليوم", td.map(function (x) { return esc(cairoTime(x.st) + " " + x.n) + " — " + pfTeacherLink(x.t, x.t || "بلا معلم"); }).join("<br>"), "evals"));
      var lateAll = HM.ev.filter(function (x) { return !x.c && x.rep !== "sent" && x.st && new Date(x.st).getTime() < now; });
      if (lateAll.length) tasks.push(taskRow(lateAll.length, "تقييمات مرّ موعدها ولم يُكتب تقريرها", lateAll.slice(0, 6).map(function (x) { return esc(x.n) + (x.t ? " (" + pfTeacherLink(x.t) + ")" : ""); }).join("، "), "evals", true));
    }
    if (HM.evg && canG("evals")) {
      var withP = HM.evg.filter(function (x) { return x.p; }).length;
      tasks.push(taskRow(HM.evg.length, "طلاب يبحثون عن مجموعة", HM.evg.length ? (withP ? withP + " منهم وصلت لهم اقتراحات تنتظر اختيارك" : "لم تصل اقتراحات بعد") : "", "evals", withP > 0));
    }
    if (typeof HM.req === "number" && canG("requests")) tasks.push(taskRow(HM.req, "طلبات معلمين بانتظار الرد", "", "requests", true));
    if (HM.mr && canG("mreports")) {
      var T = HM.mr.t, st = function (s) { return T.filter(function (x) { return x.s === s; }).length; };
      var notYet = T.length - st("معتمد") - st("بانتظار المراجعة") - st("أُعيد للمعلم") - st("مسودة");
      cards.push('<section class="card"><h3>التقارير الشهرية — ' + esc(HM.mr.month || "") + "</h3>" +
        donut([{ l: "معتمد", v: st("معتمد"), c: 1 }, { l: "بانتظار المراجعة", v: st("بانتظار المراجعة"), c: 2 }, { l: "مسودة أو أُعيد للمعلم", v: st("مسودة") + st("أُعيد للمعلم"), c: 3 }, { l: "لم يبدأ", v: notYet, c: 5 }], numf(T.length), "معلمًا") + "</section>");
      var late = T.filter(function (x) { return x.late && !x.off && x.s !== "معتمد" && x.s !== "بانتظار المراجعة"; });
      if (st("بانتظار المراجعة")) tasks.push(taskRow(st("بانتظار المراجعة"), "تقارير شهرية تنتظر مراجعتك", "", "mreports", true));
      if (late.length) tasks.push(taskRow(late.length, "تقارير شهرية متأخرة", late.map(function (x) { return pfTeacherLink(x.n); }).join("، "), "mreports", true));
    }
    box.innerHTML = (cards.length ? '<h2 style="margin:0 0 8px">ملخص الشهر' + (stale && (HM.ev || HM.mr) ? ' <span class="note" style="font-weight:400">⟳ جارٍ التحديث…</span>' : "") + '</h2><div class="home-grid">' + cards.join("") + "</div>" : "") +
      (tasks.length ? '<section class="card"><h2>شغل اليوم</h2>' + tasks.join("") + "</section>" : "");
  }

  /* ---------- مهلة تسجيل المجلس: 12 ساعة من موعده في الكالندر، أو حتى 12 ظهر اليوم التالي ----------
   * الخادم هو الذي يمنع؛ الواجهة تُظهر المجلس مقفولًا مع «اطلب من الإدارة فتحه»، والمدير يفتحه من جدول المعلم. */
  function cairoMs(dk, hm) {
    var p = dk.split("-").map(Number), t = hm.split(":").map(Number), wall = Date.UTC(p[0], p[1] - 1, p[2], t[0], t[1]);
    try {
      var f = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
      var g = wall - 2 * 36e5, q = {}; f.formatToParts(new Date(g)).forEach(function (x) { q[x.type] = Number(x.value); });
      var off = Date.UTC(q.year, q.month - 1, q.day, q.hour % 24, q.minute) - g;
      return wall - off;
    } catch (e) { return wall - 2 * 36e5; }
  }
  // قفل الشهر: لا يُسجَّل أي مجلس بعد الساعة 2 صباح أول يوم في الشهر التالي، إلا بفتح من الإدارة
  function recDeadline(u, dk) { return Math.min(recDeadlineRaw(u, dk), mkMonthCap(dk)); }
  function recDeadlineRaw(u, dk) {
    var p = dk.split("-").map(Number), nk = new Date(Date.UTC(p[0], p[1] - 1, p[2] + 1)).toISOString().slice(0, 10), best = 0;
    var hhmm = function (t) { var m = String(t || "").match(/^(\d{1,2}):(\d{2})/); return m ? ("0" + m[1]).slice(-2) + ":" + m[2] : ""; };
    (dayEvents(dk) || []).forEach(function (e) {
      if (e.unitKey !== u.key) return;
      var to = hhmm(e.to), from = hhmm(e.from); if (!to) return;
      // موعد ينتهي عند منتصف الليل أو بعده (مثل 11 م ← 12 ص): نهايته في اليوم التالي
      var end = cairoMs(from && to <= from ? nk : dk, to);
      if (end > best) best = end;
    });
    if (best) return best + ((D && D.recLimitH) || 12) * 36e5;
    return cairoMs(nk, "12:00");
  }
  function recLocked(u, dk) {
    if (!D || !D.recLimitH || !u || !dk || dk > D.today) return false;
    if (((D.recOpen || {})[dk + "|" + u.key] || 0) > Date.now()) return false;
    var mx = mkFor(u, dk); if (mx && Date.now() <= mkDeadline(mx)) return false;
    if (mx && Date.now() > mkMonthCap(dk)) return true;   // بعد الساعة 2 صباح أول الشهر الجديد: بموافقة الإدارة   // تعويض مجدول: حتى نهاية يوم 27 أو 12 ساعة بعد موعده
    return Date.now() > recDeadline(u, dk);
  }
  function recTag(u) {
    if (!recLocked(u, dateKey)) return "";
    return ' <span class="badge warn">🔒 ' + (D.admin ? "انتهت مهلة المعلم" : "انتهت مهلة التسجيل") + "</span>";
  }
  (function buildRecLock() {
    if (!$("empty")) return;
    $("empty").insertAdjacentHTML("afterend", '<div id="recLock" class="empty-state" hidden></div>');
    $("form").insertAdjacentHTML("afterbegin", '<div id="recAdminBar" class="note" hidden style="background:var(--warn-bg,#FBEFD8);border-radius:10px;padding:8px 12px;margin-bottom:10px"></div>');
    document.addEventListener("click", function (e) {
      var ask = e.target.closest("[data-recask]");
      if (ask) {
        var u = D && D.units.filter(function (x) { return x.key === ask.getAttribute("data-u"); })[0], dk = ask.getAttribute("data-recask");
        if (!u) return;
        // سبب فوات التسجيل إلزامي: من تنبيه الرئيسية نفتح شاشة المجلس المقفول وفيها خانة السبب
        if (!($("recNote") && ask.closest("#recLock"))) {
          mkOpenUnitOn(u, dk);
          if ($("recNote")) { $("recNote").focus(); showMsg("اكتب سبب فوات تسجيل المجلس، ثم اضغط «اطلب من الإدارة فتحه».", true); }
          return;
        }
        var note = $("recNote").value.trim();
        if (note.length < 5) { $("recNote").focus(); return gaAlert("اكتب سبب فوات تسجيل المجلس، فلا يُرسل الطلب بدونه."); }
        ask.disabled = true; ask.textContent = "جارٍ الإرسال…";
        api("recAsk", { date: dk, unitKey: u.key, title: u.title, note: note }).then(function () {
          ask.textContent = "✓ أُرسل الطلب"; showMsg("✓ وصل طلب فتح المجلس إلى الإدارة. ستصلك الموافقة على بريدك وفي «طلباتي».", true);
        }).catch(function (e2) { ask.disabled = false; ask.textContent = "اطلب من الإدارة فتحه"; showMsg("⚠ " + e2.message, false); });
        return;
      }
      var op = e.target.closest("[data-recopen]");
      if (op && unit) {
        op.disabled = true;
        api("recOpen", { date: dateKey, unitKey: unit.key }).then(function (r) {
          D.recOpen = D.recOpen || {}; D.recOpen[r.date + "|" + r.unitKey] = r.until;
          $("recAdminBar").innerHTML = "✓ فُتح هذا المجلس للمعلم 24 ساعة."; renderUnits();
        }).catch(function (e2) { op.disabled = false; showMsg("⚠ " + e2.message, false); });
      }
    });
  })();
  function showRecLock(u) {
    unit = u; clearMsg();
    $("app").classList.add("picked");
    $("empty").hidden = true; $("form").hidden = true; $("evalForm").hidden = true;
    var dl = new Date(recDeadline(u, dateKey));
    $("recLock").innerHTML = '<div class="empty-icon">🔒</div><p><b>' + esc(u.title) + "</b> — " + esc(weekdayOf(dateKey) + " " + fmtDate(dateKey)) + "</p>" +
      "<p>انتهت مهلة تسجيل هذا المجلس (" + (recDeadline(u, dateKey) < recDeadlineRaw(u, dateKey) ? "تُقفل مجالس الشهر الساعة 2 صباح أول يوم في الشهر التالي" : ((D && D.recLimitH) || 12) + " ساعة من موعده") + "، وانتهت " + esc(cairoTime(dl.toISOString())) + " " + esc(fmtDate(cairoKey(dl))) + "). يسجّله المدير، أو يفتحه لك 24 ساعة.</p>" +
      '<div class="field" style="max-width:420px;margin:8px auto"><label for="recNote" style="display:block;text-align:start">سبب فوات تسجيل المجلس <span class="req">*</span></label><input id="recNote" placeholder="مثلًا: انقطع الإنترنت بعد المجلس" maxlength="300" required></div>' +
      '<button type="button" class="primary small" style="width:auto" data-recask="' + esc(dateKey) + '" data-u="' + esc(u.key) + '">اطلب من الإدارة فتحه</button>' +
      ' <button type="button" class="ghost small" id="recBack">رجوع</button>';
    var mkh = mkHereHtml(u, dateKey);   // تأجيل هذا اليوم: تحديد تعويضه لا يحتاج فتح المجلس
    if (mkh) $("recLock").insertAdjacentHTML("beforeend", '<div class="note mk-here mk-here-lock">' + mkh + "</div>");
    $("recLock").hidden = false;
    $("recBack").onclick = function () { $("recLock").hidden = true; closeUnit(); };
    document.querySelectorAll("#unitsToday li, #unitsOther li").forEach(function (li) { li.classList.toggle("sel", li.getAttribute("data-key") === u.key); });
  }
  // تنبيهات الصفحة الرئيسية: مجالس الأيام الثلاثة الأخيرة المقفولة ولم تُسجَّل
  function recLockedAlerts() {
    if (!D || !D.recLimitH || D.admin) return [];
    var out = [];
    D.dates.filter(function (d) { return d.key <= D.today; }).slice(-3).forEach(function (d) {
      D.units.forEach(function (u) {
        if (!isUnitToday(u, d.key) || unitRecorded(u, d.key) || !recLocked(u, d.key)) return;
        out.push('<div class="task warn"><div class="n">🔒</div><div class="d"><b>' + esc(u.title) + '</b><div class="note">' + esc(d.weekday + " " + fmtDate(d.key)) + " — لم يُسجَّل وانتهت مهلته</div></div>" +
          '<button type="button" class="link-btn" data-recask="' + esc(d.key) + '" data-u="' + esc(u.key) + '">اطلب فتحه</button></div>');
      });
    });
    return out;
  }
  /* ---------- دورات المعلمين: حضور الدورة الموقوتة والمعلم يُحاسَب عند اكتمال عدد مجالسها ----------
   * الخادم (Courses.gs) يحفظ الدورات في «دورات المعلمين» والحضور في «حضور الدورات».
   * المجلس يُحسب إن حضر طالب أو غاب دون تنبيه، ولا يُحسب إن أجّله المعلم أو اعتذر الطلاب كلهم. */
  var TC_MARKS = ["حضور", "غياب دون تنبيه", "اعتذار"], tcCur = "";
  (function tcStyle() {
    var st = document.createElement("style"); st.id = "tcStyle";
    st.textContent = ".tc-prog{height:10px;border-radius:999px;background:var(--line);overflow:hidden;margin:6px 0 4px}.tc-prog>i{display:block;height:100%;background:var(--green);border-radius:999px}" +
      ".tc-big{font-size:22px;font-weight:800;color:var(--ink);font-variant-numeric:tabular-nums}.tc-sub{color:var(--muted);font-size:13.5px}" +
      ".tc-st{display:grid;grid-template-columns:minmax(90px,auto) minmax(0,1fr);gap:8px 10px;align-items:center;margin:10px 0}.tc-st>b{color:var(--ink);font-size:15px}.tc-st .seg{margin:0}.tc-st .seg button{padding:7px 6px;font-size:13.5px}" +
      ".tc-chk{display:flex;gap:8px;align-items:center;margin:10px 0;font-size:14.5px;color:var(--ink)}.tc-chk input{width:18px;height:18px;margin:0;flex:none}" +
      ".tc-hint{margin:8px 0;font-size:14px;font-weight:600}.tc-hint.yes{color:var(--ok)}.tc-hint.no{color:var(--orange-text)}" +
      ".tc-rec{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:8px 2px;border-top:1px dashed var(--line);cursor:pointer}.tc-rec:hover{background:var(--beige)}.tc-rec small{color:var(--muted)}" +
      ".tc-tag{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:1px 9px;margin-inline-start:6px;border:1px solid currentColor}.tc-tag.yes{color:var(--ok)}.tc-tag.no{color:var(--orange-text)}" +
      ".field .cal-days label,.field .cal-per-row{border-inline-start:0;padding-inline-start:0}" +
      ".cal-per{display:grid;gap:6px;margin:4px 0 6px}.cal-per-row{display:flex;align-items:center;gap:8px;margin:0;font-weight:400}.cal-per-row span{min-width:72px;font-weight:600;color:var(--ink)}.cal-per-row input{max-width:170px;margin:0}.cal-per-btn{margin:2px 0 6px}" +
      "#aTc .row2{grid-template-columns:repeat(2,minmax(0,1fr))}#aTc input:not([type=checkbox]),#aTc select,#aTc textarea{width:100%;box-sizing:border-box}" +
      "#aTc .tc-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;padding:10px 4px;border-top:1px dashed var(--line);align-items:center}#aTc .tc-row small{color:var(--muted)}#aTc .tc-row .tc-prog{max-width:260px}" +
      "#aTc .tc-act{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}#aTc .tc-row>div:first-child{min-width:0;overflow-wrap:anywhere}#aTc .tc-row .pf-link{white-space:normal}@media(max-width:720px){#aTc .tc-row{grid-template-columns:minmax(0,1fr)}#aTc .tc-act{justify-content:flex-start}}";
    document.head.appendChild(st);
  })();
  function tcList() { return (D && D.tcourses) || []; }
  function tcFind(id) { return tcList().filter(function (c) { return c.id === id; })[0] || null; }
  function tcWd(key) { var p = key.split("-"); return CAL_DAYS[new Date(+p[0], +p[1] - 1, +p[2]).getDay()]; }
  function tcBar(c) { var pct = c.total ? Math.min(100, Math.round(c.done * 100 / c.total)) : 0; return '<div class="tc-prog" role="progressbar" aria-valuemin="0" aria-valuemax="' + c.total + '" aria-valuenow="' + c.done + '"><i style="width:' + pct + '%"></i></div>'; }
  function tcCounts(marks) { return Object.keys(marks).some(function (k) { return marks[k] === "حضور" || marks[k] === "غياب دون تنبيه"; }); }
  function tcRecText(r) { return r.postponed ? "أجّل المعلم المجلس" : Object.keys(r.marks || {}).map(function (k) { return k + ": " + r.marks[k]; }).join("، "); }
  // مطابقة موعد كالندر عنوانه فيه «دورة» بدورة من دورات المعلم
  function tcMatch(title) {
    var t = norm(title || "");
    return tcList().filter(function (c) { var n = norm(c.title).replace(/^دوره\s*/, "").trim(); return n && t.indexOf(n) !== -1; })[0] || null;
  }
  (function tcBuild() {
    if (!$("unitsToday") || !$("panel")) return;
    $("unitsToday").insertAdjacentHTML("afterend", '<h2 id="tcHead" hidden>الدورات</h2><ul id="unitsCourses" class="units"></ul>');
    $("panel").insertAdjacentHTML("beforeend", '<div id="tcPanel" hidden></div>');
    if ($("tNav")) {
      $("tNav").querySelector('[data-tv="tCalendar"]').insertAdjacentHTML("afterend",
        '<button type="button" data-tv="tCourses">الدورات</button>');
      $("tCalendar").insertAdjacentHTML("afterend",
        '<section id="tCourses" hidden><div id="tcListCard" class="card"><h2>الدورات</h2></div></section>');
    }
    $("unitsCourses").addEventListener("click", function (e) { var li = e.target.closest("li[data-tc]"); if (li) tcOpen(li.getAttribute("data-tc")); });
    ["click", "keydown"].forEach(function (type) {
      $("unitsToday").addEventListener(type, function (e) {
        var li = e.target.closest("li[data-tc-ev]");
        if (!li || (type === "keydown" && e.key !== "Enter")) return;
        e.stopPropagation();
        if (tcInTab()) tShow("tCourses");
        tcOpen(li.getAttribute("data-tc-ev"));
      });
    });
    $("unitsCourses").addEventListener("keydown", function (e) { if (e.key === "Enter") { var li = e.target.closest("li[data-tc]"); if (li) tcOpen(li.getAttribute("data-tc")); } });
    // أي اختيار آخر في القائمة يغلق لوحة الدورة
    document.addEventListener("click", function (e) {
      if (!$("tcPanel") || $("tcPanel").hidden) return;
      if (e.target.closest("#unitsToday li[data-key], #unitsOther li, #unitsRecent li, #evalOpen, .cal-ev[data-eval]")) tcHide();
    }, true);
    $("tcPanel").addEventListener("click", tcPanelClick);
    $("tcPanel").addEventListener("change", tcPanelChange);
  })();
  function tcInTab() { return $("tcPanel").parentElement === $("tCourses"); }
  function tcPlace(inTab) {
    var tab = $("tCourses"), panel = $("tcPanel");
    if (!tab || !panel || inTab === tcInTab()) return;
    tcHide();
    if (inTab) {
      $("tcHead").hidden = true;
      $("tcListCard").appendChild($("unitsCourses"));
      tab.appendChild(panel);
    } else {
      tab.hidden = true;
      $("tcHead").insertAdjacentElement("afterend", $("unitsCourses"));
      $("panel").appendChild(panel);
    }
    panel.classList.toggle("card", inTab);
  }
  function tcRender() {
    var box = $("unitsCourses"); if (!box || !D) return;
    var l = tcList();
    var inTab = tcInTab();
    $("tcHead").hidden = inTab || !l.length;
    if (tcCur && !tcFind(tcCur)) tcHide();
    box.innerHTML = l.map(function (c) {
      var rec = (c.recs || []).some(function (r) { return r.date === dateKey; });
      return '<li tabindex="0" data-tc="' + esc(c.id) + '"' + (tcCur === c.id && !$("tcPanel").hidden ? ' class="sel"' : "") + '><div><div class="nm">' + esc(c.title) + '</div><div class="mt"><b class="tm">' + numf(c.done) + " من " + numf(c.total) + "</b> — " +
        esc(c.students.join("، ")) + (c.state === "انتهت" ? " — ✓ اكتملت" : "") + (c.days ? " — " + esc(c.days) : "") + '</div></div><span class="dot' + (rec ? " done" : "") + '" title="' + (rec ? "مسجَّل في هذا اليوم" : "غير مسجَّل في هذا اليوم") + '"></span></li>';
    }).join("") || (inTab ? '<li class="empty">لا توجد دورات مسندة إليك.</li>' : "");
  }
  function tcHide() {
    if ($("tcPanel")) $("tcPanel").hidden = true;
    if ($("tcListCard")) $("tcListCard").hidden = false;
    tcCur = "";
    document.querySelectorAll("#unitsCourses li").forEach(function (li) { li.classList.remove("sel"); });
  }
  function tcOpen(id, date) {
    var c = tcFind(id); if (!c) return;
    tcCur = id; clearMsg();
    if (tcInTab()) {
      $("tcListCard").hidden = true;
    } else {
      unit = null;
      $("app").classList.add("picked");
      $("empty").hidden = true; $("form").hidden = true; $("evalForm").hidden = true; if ($("recLock")) $("recLock").hidden = true;
      document.querySelectorAll("#unitsToday li, #unitsOther li").forEach(function (li) { li.classList.remove("sel"); });
    }
    document.querySelectorAll("#unitsCourses li").forEach(function (li) { li.classList.toggle("sel", li.getAttribute("data-tc") === id); });
    var today = D.today || cairoKey(), d = date || (dateKey && dateKey <= today ? dateKey : today);
    var minD = (function () { var p = today.split("-").map(Number), x = new Date(Date.UTC(p[0], p[1] - 1, p[2] - 14)); return x.toISOString().slice(0, 10); })();
    var ended = c.state === "انتهت", left = Math.max(c.total - c.done, 0);
    var p = $("tcPanel");
    p.innerHTML = '<div class="unit-head"><div><div class="unit-cat">دورة' + (c.days ? " · " + esc(c.days) : "") + '</div><h1 class="unit-title">' + esc(c.title) + '</h1></div><button type="button" class="link-btn" data-tcx>→ رجوع</button></div>' +
      '<div class="tc-big">' + numf(c.done) + " من " + numf(c.total) + ' مجلسًا</div>' + tcBar(c) +
      '<div class="tc-sub">' + (ended ? "✓ اكتملت الدورة، ويُضاف مستحقها " + money(c.amount) + " إلى راتب " + esc(c.endMonth || "شهر انتهائها") + "." :
        "بقي " + numf(left) + " — ويُضاف المستحق (" + numf(c.total) + " × " + money(c.rate) + " = " + money(c.amount) + ") إلى الراتب عند اكتمالها.") +
      (c.before ? " منها " + numf(c.before) + " قبل البورتال." : "") + "</div>" +
      '<form id="tcForm" novalidate style="margin-top:14px">' +
      '<div class="field"><label for="tcDate">تاريخ المجلس</label><input id="tcDate" type="date" min="' + esc(D.admin ? "" : minD) + '" max="' + esc(today) + '" value="' + esc(d) + '"></div>' +
      '<label class="tc-chk"><input type="checkbox" id="tcPost"> أجّلتُ المجلس (لا يُحسب حتى يُعوَّض)</label>' +
      '<div id="tcMarks">' + c.students.map(function (n) {
        return '<div class="tc-st"><b>' + esc(n) + '</b><div class="seg" data-tcs="' + esc(n) + '">' + TC_MARKS.map(function (m) { return '<button type="button" data-v="' + esc(m) + '">' + esc(m) + "</button>"; }).join("") + "</div></div>";
      }).join("") + "</div>" +
      '<div class="field"><label for="tcNote">ملاحظة أو ما دُرس (اختياري)</label><textarea id="tcNote" rows="2" maxlength="500" placeholder="مثال: غزوة بدر"></textarea></div>' +
      '<div class="tc-hint" id="tcHint" aria-live="polite"></div>' +
      '<div class="actions"><button type="submit" class="primary" id="tcSave"' + (previewTeacher ? " disabled" : "") + '>حفظ الحضور</button></div>' +
      '<div class="note">الحضور للمتابعة فقط ولا دقائق فيه. يُحسب المجلس إن حضر طالب واحد أو غاب دون تنبيه، ولا يُحسب إن أجّلته أو اعتذر الطلاب كلهم.</div></form>' +
      '<h3 style="margin:16px 0 4px;font-size:15.5px">آخر التسجيلات</h3><div id="tcRecs">' + ((c.recs || []).length ? c.recs.map(function (r) {
        return '<div class="tc-rec" data-tcd="' + esc(r.date) + '"><div><b>' + esc(tcWd(r.date) + " " + fmtDate(r.date)) + '</b><span class="tc-tag ' + (r.counted ? "yes" : "no") + '">' + (r.counted ? "يُحسب" : "لا يُحسب") + "</span><br><small>" + esc(tcRecText(r)) + (r.note ? " · " + esc(r.note) : "") + "</small></div>" +
          '<button type="button" class="ghost small btn-danger" data-tcdel="' + esc(r.id) + '"' + (previewTeacher ? " disabled" : "") + '>حذف</button></div>';
      }).join("") : '<div class="note">لا تسجيلات بعد.</div>') + "</div>";
    p.hidden = false;
    tcFill(c, d);
    if (window.innerWidth <= 860) window.scrollTo({ top: 0 });
  }
  function tcFill(c, d) {
    var r = (c.recs || []).filter(function (x) { return x.date === d; })[0];
    $("tcPost").checked = !!(r && r.postponed);
    $("tcNote").value = r ? r.note || "" : "";
    $("tcMarks").querySelectorAll("[data-tcs]").forEach(function (seg) {
      var v = r && !r.postponed ? r.marks[seg.getAttribute("data-tcs")] || "" : "";
      seg.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-v") === v); });
    });
    $("tcSave").textContent = r ? "حفظ التعديل" : "حفظ الحضور";
    tcHint();
  }
  function tcRead() {
    var marks = {}, miss = "";
    $("tcMarks").querySelectorAll("[data-tcs]").forEach(function (seg) { var on = seg.querySelector("button.on"); if (on) marks[seg.getAttribute("data-tcs")] = on.getAttribute("data-v"); else if (!miss) miss = seg.getAttribute("data-tcs"); });
    return { marks: marks, miss: miss, postponed: $("tcPost").checked };
  }
  function tcHint() {
    var c = tcFind(tcCur), x = tcRead(), h = $("tcHint"); if (!c || !h) return;
    $("tcMarks").hidden = x.postponed;
    var d = $("tcDate").value, old = (c.recs || []).filter(function (r) { return r.date === d; })[0];
    var base = c.done - (old && old.counted ? 1 : 0);
    if (x.postponed) { h.className = "tc-hint no"; h.textContent = "لا يُحسب: أجّلتَ المجلس. سجّل يوم التعويض حين يُعقد."; return; }
    if (x.miss) { h.className = "tc-hint"; h.textContent = "حدّد حالة كل طالب."; return; }
    if (tcCounts(x.marks)) { h.className = "tc-hint yes"; h.textContent = base >= c.total ? "اكتملت مجالس الدورة (" + c.total + ")؛ لزيادة العدد تواصل مع الإدارة." : "✓ يُحسب هذا المجلس: " + numf(base + 1) + " من " + numf(c.total) + "."; }
    else { h.className = "tc-hint no"; h.textContent = "لا يُحسب: اعتذر الطلاب كلهم."; }
  }
  function tcPanelChange(e) {
    if ($("tcPanel").hidden) return;
    if (e.target.id === "tcDate") { var c = tcFind(tcCur); if (c && e.target.value) tcFill(c, e.target.value); }
    if (e.target.id === "tcPost") tcHint();
  }
  function tcAfter(r, msg) {
    var c = r.course;
    D.tcourses = tcList().filter(function (x) { return x.id !== c.id; }).concat([c]);
    tcRender();
    if (tcCur === c.id) tcOpen(c.id, $("tcDate").value);
    showMsg(msg, true);
    if (r.finished) gaAlert("✓ اكتملت مجالس «" + c.title + "» (" + c.total + " مجلسًا)، ويُضاف مستحقها " + money(c.amount) + " إلى راتب " + (c.endMonth || "هذا الشهر") + ".");
  }
  function tcPanelClick(e) {
    if ($("tcPanel").hidden) return;
    var t = e.target;
    if (t.closest("[data-tcx]")) {
      tcHide();
      if (!tcInTab()) { $("app").classList.remove("picked"); $("empty").hidden = false; }
      return;
    }
    var sb = t.closest("[data-tcs] button");
    if (sb) { sb.parentNode.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b === sb); }); tcHint(); return; }
    var del = t.closest("[data-tcdel]");
    if (del) {
      e.stopPropagation();
      if (!gaOk("حذف هذا التسجيل من حضور الدورة؟")) return;
      del.disabled = true;
      api("tcRecDel", { rec: del.getAttribute("data-tcdel") }).then(function (r) { tcAfter(r, "✓ حُذف التسجيل."); }).catch(function (err) { del.disabled = false; gaAlert("⚠ " + err.message); });
      return;
    }
    var rec = t.closest(".tc-rec[data-tcd]");
    if (rec) { $("tcDate").value = rec.getAttribute("data-tcd"); tcFill(tcFind(tcCur), rec.getAttribute("data-tcd")); $("tcDate").focus(); }
  }
  document.addEventListener("submit", function (e) {
    if (!e.target || e.target.id !== "tcForm") return;
    e.preventDefault();
    var c = tcFind(tcCur), x = tcRead(), b = $("tcSave"); if (!c || b.disabled) return;
    var d = $("tcDate").value;
    if (!d) return gaAlert("اختر تاريخ المجلس.");
    if (!x.postponed && x.miss) return gaAlert("حدّد حالة " + x.miss + ".");
    b.disabled = true; b.textContent = "جارٍ الحفظ…";
    api("tcRec", { course: c.id, date: d, marks: x.postponed ? {} : x.marks, postponed: x.postponed, note: $("tcNote").value }).then(function (r) {
      tcAfter(r, "✓ حُفظ حضور «" + c.title + "» ليوم " + fmtDate(d) + ".");
    }).catch(function (err) { b.disabled = false; b.textContent = "حفظ الحضور"; gaAlert("⚠ " + err.message); });
  });

  /* ---------- مواعيد التعويض: بعد تسجيل «تأجيل» يحدّد المعلم موعد تعويضه ----------
   * الخادم (Makeup.gs) يحفظه في «مواعيد التعويض» ويضعه في كالندر المعلم، ويظهر هنا في يومه بحالة «تعويض».
   * يُحدَّد حتى يوم 27 من الشهر ويكون قبل منتصف ليل آخر يوم فيه؛ تحديده بعد يوم 27 أو في الشهر التالي يحتاج موافقة الإدارة.
   * تسجيله مفتوح حتى نهاية يوم 27 أو 12 ساعة بعد موعده إن كان أبعد، ولا يتجاوز الساعة 2 صباح أول الشهر الجديد. */
  var MK_ON = "مجدول", MK_WAIT = "بانتظار موافقة الإدارة", MK_NO = "رفضته الإدارة";
  function mkList() { return (D && D.makeups) || []; }
  function mkOn(key) { return mkList().filter(function (x) { return x.state === MK_ON && x.date === key; }); }
  function mkFor(u, key) { return u ? mkOn(key).filter(function (x) { return x.unitKey === u.key; })[0] || null : null; }
  function mkEnd(x) { var p = String(x.time).split(":"), m = +p[0] * 60 + +p[1] + (Number(x.mins) || 60); return ("0" + (Math.floor(m / 60) % 24)).slice(-2) + ":" + ("0" + (m % 60)).slice(-2); }
  function mkLastDay() { return (D && D.mkLastDay) || 27; }
  function mkDeadline(x) {
    var a = cairoMs(x.date.slice(0, 8) + mkLastDay(), "23:59"), b = cairoMs(x.date, x.time) + ((Number(x.mins) || 60) + 720) * 6e4;
    return Math.min(Math.max(a, b), mkMonthCap(x.date));
  }
  // قفل نهائي لتعويضات الشهر: الساعة 2 صباح أول يوم في الشهر الجديد، وبعدها بموافقة الإدارة وحدها
  function mkMonthCap(dateKey) {
    var p = dateKey.split("-").map(Number), n = new Date(Date.UTC(p[0], p[1], 1));
    return cairoMs(n.toISOString().slice(0, 10), "02:00");
  }
  function mkCode(m) { return m.code || ("#" + m.name); }
  function mkWeekday(key) { var p = key.split("-"); return ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"][new Date(+p[0], +p[1] - 1, +p[2]).getDay()]; }
  function mkDayLabel(key) { return mkWeekday(key) + " " + fmtDate(key); }
  // في الجدول خانة واحدة لكل يوم: يوم فيه مجلس عادي لهذا المجلس لا يصلح للتعويض
  function mkBusy(u, date) {
    if (dateIdx(date) === -1) return false;
    if (D.schedule) return (D.schedule[date] || []).some(function (e) { return e.unitKey === u.key && e.kind !== "makeup"; });
    var wd = weekdayOf(date); return !!(wd && u.days) && variants(wd).some(function (v) { return norm(u.days).indexOf(v) !== -1; });
  }
  // يوم مضى: للمعلم ما دامت مهلة تسجيله باقية، ولا فوق تسجيل قائم للطالب في ذلك اليوم (إلا «تعويض» مسجَّل)
  function mkPastIssue(u, d, ov) {
    if (!d) return "";
    var j = dateIdx(d), codes = u.type === "group" ? [].map.call(ov.querySelectorAll(".chks input:checked"), function (c) { return c.value; }) : null;
    var hit = j === -1 ? null : u.members.filter(function (m) {
      if (codes && codes.indexOf(mkCode(m)) === -1) return false;
      var s = (m.cells[j] || [])[1]; return s && s !== "outsideAssignment" && s !== "makeup";
    })[0];
    if (hit && !mkBusy(u, d)) return "لـ" + hit.name + " تسجيل في يوم " + mkDayLabel(d) + " من قبل، وفي الجدول خانة واحدة لكل يوم. اختر يومًا آخر للتعويض.";
    if (d >= D.today || D.admin) return "";
    var t = ov.querySelector("#mkTime").value || "00:00", mins = digits(ov.querySelector("#mkMins").value) || 60;
    return Date.now() > mkDeadline({ date: d, time: t, mins: mins }) ? "مضت مهلة تسجيل التعويض في يوم " + mkDayLabel(d) + ". لتسجيله تواصل مع الإدارة." : "";
  }
  // في صفحة المجلس (للمعلم والمدير): تأجيل هذا اليوم بلا تعويض، أو موعد تعويضه القائم
  function mkHere(u, key) {
    var box = $("mkHere");
    if (!box) { $("existing").insertAdjacentHTML("afterend", '<div id="mkHere" class="note mk-here" hidden></div>'); box = $("mkHere"); }
    var html = mkHereHtml(u, key);
    box.innerHTML = html; box.hidden = !html;
  }
  function mkHereHtml(u, key) {
    var pp = mkPostponed(u, key), xs = mkList().filter(function (x) { return x.unitKey === u.key && x.postDate === key && (x.state === MK_ON || x.state === MK_WAIT); });
    var row = function (txt, btn) { return '<div class="mk-here-row"><span>' + txt + "</span>" + btn + "</div>"; };
    var html = xs.map(function (x) {
      return row("تعويض " + esc(x.names) + ": " + esc(mkDayLabel(x.date) + " الساعة " + fmtTime(x.time)) + (x.state === MK_WAIT ? " — بانتظار موافقة الإدارة" : ""),
        '<button type="button" class="link-btn" data-mkedit="' + esc(x.id) + '">تعديل موعد التعويض</button>');
    }).join("") + (pp.length ? row("تأجيل " + esc(pp.map(function (m) { return m.name; }).join("، ")) + " في هذا اليوم لم يُحدَّد موعد تعويضه.",
      '<button type="button" class="link-btn" data-mkset="' + esc(key) + '" data-u="' + esc(u.key) + '">حدّد موعد التعويض</button>') : "");
    var part = mkPartialBig(u, key);
    if (part.length) html += row("لا يُعوَّض مجلس " + esc(part.map(function (m) { return m.name; }).join("، ")) + ": في المجموعة أكثر من طالبين، فيُعوَّض المجلس للمجموعة كلها فقط إذا أُجِّل للجميع.", "");
    return html;
  }
  // يحتاج موافقة الإدارة: تحديده بعد يوم 27 من الشهر، أو تعويض في الشهر التالي
  function mkLate(postDate, date) { return date.slice(0, 7) !== postDate.slice(0, 7) || (D.today.slice(0, 7) === postDate.slice(0, 7) && Number(D.today.slice(8)) > mkLastDay()); }
  // ينتهي التعويض قبل منتصف ليل يومه (فلا يمتد إلى اليوم التالي ولا إلى الشهر الجديد)
  function mkPastMidnight(time, mins) { var p = String(time || "").split(":"); return p.length === 2 && +p[0] * 60 + +p[1] + (Number(mins) || 60) > 1440; }
  function mkDeadlineLabel(x) { var dl = new Date(mkDeadline(x)); return fmtDate(cairoKey(dl)) + " الساعة " + cairoTime(dl.toISOString()); }
  // من أُجّل مجلسه في هذا اليوم ولم يُحدَّد له تعويض (مجدول أو بانتظار الموافقة)
  function mkPostponed(u, key) {
    var i = dateIdx(key); if (i === -1) return [];
    var taken = {};
    mkList().forEach(function (x) { if (x.unitKey === u.key && x.postDate === key && (x.state === MK_ON || x.state === MK_WAIT)) (x.codes || []).forEach(function (c) { taken[c] = 1; }); });
    var pp = u.members.filter(function (m) { var s = (m.cells[i] || [])[1]; return s === "pTeacher" || s === "pStudent"; });
    // مجموعة من أكثر من طالبين: يُعوَّض المجلس للمجموعة كلها فقط، ولا يُعوَّض لطالب غاب وحده
    if (mkBigGroup(u, key) && pp.length < mkAssigned(u, key).length) return [];
    return pp.filter(function (m) { return !taken[mkCode(m)]; });
  }
  function mkAssigned(u, key) { var i = dateIdx(key); return u.members.filter(function (m) { return assignedOn(m, i); }); }
  function mkBigGroup(u, key) { return u.type === "group" && mkAssigned(u, key).length > 2; }
  function mkPartialBig(u, key) {   // في المجموعة الكبيرة تأجيل لبعض الطلاب لا كلهم: لا تعويض
    var i = dateIdx(key); if (i === -1 || !mkBigGroup(u, key)) return [];
    var pp = u.members.filter(function (m) { var s = (m.cells[i] || [])[1]; return s === "pTeacher" || s === "pStudent"; });
    return pp.length && pp.length < mkAssigned(u, key).length ? pp : [];
  }
  function mkPostponedAll() {
    if (!D || dateIdx(D.today) === -1) return [];
    var out = [];
    D.dates.forEach(function (d) {
      if (d.key > D.today) return;
      D.units.forEach(function (u) { var ms = mkPostponed(u, d.key); if (ms.length) out.push({ u: u, key: d.key, ms: ms }); });
    });
    return out;
  }
  function mkParentText(x) {
    return "السلام عليكم ورحمة الله وبركاته،\n" +
      "نؤكد لكم موعد مجلس التعويض لـ" + x.names + " عن مجلس يوم " + mkDayLabel(x.postDate) + " المؤجَّل، وذلك يوم " + mkDayLabel(x.date) + " الساعة " + fmtTime(x.time) + " إن شاء الله.\n" +
      "جزاكم الله خيرًا.\n" + (D ? D.teacher + " — غراس الأدب" : "غراس الأدب");
  }
  function mkAfterChange() {
    renderUnits();
    if (THM && $("tHome") && !$("tHome").hidden) { try { renderTHome(false); } catch (e) { warnQuiet("renderTHome", e); } }
    if (unit && !$("form").hidden && $("sendBox").hidden) openUnit(unit, true);
  }
  // نافذة تحديد الموعد أو تعديله. o = { u, postDate, x (موعد قائم للتعديل) }
  function mkDialog(o) {
    var u = o.u, x = o.x || null, postDate = x ? x.postDate : o.postDate, group = u.type === "group";
    var cand = x ? u.members.filter(function (m) { return (x.codes || []).indexOf(mkCode(m)) !== -1 || mkPostponed(u, postDate).indexOf(m) !== -1; }) : mkPostponed(u, postDate);
    if (!cand.length) return showMsg("⚠ لا يوجد في هذا اليوم تأجيل بلا موعد تعويض.", false);
    var ev = ((D.schedule || {})[postDate] || []).filter(function (e) { return e.unitKey === u.key && e.kind !== "makeup"; })[0];
    var i = dateIdx(postDate), m0 = cand[0];
    var mins = x ? x.mins : (ev && ev.mins) || Number(lastMinutes(m0, postDate)) || 60;
    var maxD = (function () { var p = D.today.split("-").map(Number), e = new Date(Date.UTC(p[0], p[1] + 1, 0)); return e.toISOString().slice(0, 10); })();
    if (!document.getElementById("mkStyle")) {
      var st = document.createElement("style"); st.id = "mkStyle";
      st.textContent = "#mkDlg{position:fixed;inset:0;z-index:3000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}" +
        "#mkDlg .ga-box{background:var(--card,#fff);color:var(--ink,#222);border-radius:16px;max-width:440px;width:100%;padding:18px 18px 14px;box-shadow:0 12px 40px rgba(0,0,0,.3);border:1px solid var(--line,#ddd)}" +
        "#mkDlg h3{margin:0 0 6px;font-size:17px;color:var(--green,#1B5E20)}#mkDlg .field{margin:10px 0 0}#mkDlg .field input{width:100%;min-width:0}" +
        "#mkDlg .mk-row{display:flex;gap:8px}#mkDlg .mk-row .field{flex:1;min-width:0}#mkDlg .chks label{display:flex;gap:8px;align-items:center;justify-content:flex-start;margin:6px 0;border:0;padding:0;font-weight:400;color:inherit;font-size:15px}#mkDlg .chks input{width:auto;min-height:0;margin:0}" +
        "#mkDlg .ga-act{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}#mkDlg .ga-act button{width:auto;min-width:96px;min-height:38px}";
      document.head.appendChild(st);
    }
    var ov = document.createElement("div"); ov.id = "mkDlg"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
    var big = group && mkBigGroup(u, postDate);
    ov.innerHTML = '<div class="ga-box"><h3>' + (x ? "تعديل موعد التعويض" : "تحديد موعد التعويض") + "</h3>" +
      '<p class="note" style="margin:0">' + esc(u.title) + " — تأجيل يوم " + esc(mkDayLabel(postDate)) + "</p>" +
      (group ? '<div class="field"><label>الطلاب الذين يُعوَّض لهم</label><div class="chks">' + cand.map(function (m) {
        var on = x ? (x.codes || []).indexOf(mkCode(m)) !== -1 : true;
        return '<label><input type="checkbox" value="' + esc(mkCode(m)) + '"' + (on || big ? " checked" : "") + (big ? " disabled" : "") + "> " + esc(m.name) + "</label>";
      }).join("") + "</div>" + (big ? '<div class="note">في المجموعة أكثر من طالبين، فيُعوَّض المجلس للمجموعة كلها.</div>' : "") + "</div>" : "") +
      '<div class="field"><label for="mkDate">يوم التعويض</label><input id="mkDate" type="date" min="' + esc(postDate) + '" max="' + esc(maxD) + '" value="' + esc(x ? x.date : "") + '"></div>' +
      '<div class="mk-row"><div class="field"><label for="mkTime">الساعة</label><input id="mkTime" type="time" value="' + esc(x ? x.time : (ev ? ("0" + ev.from).slice(-5) : "")) + '"></div>' +
      '<div class="field"><label for="mkMins">المدة (دقيقة)</label><input id="mkMins" type="text" inputmode="numeric" value="' + esc(mins) + '"></div></div>' +
      '<div class="note" id="mkHint" style="margin-top:8px"></div>' +
      '<div class="ga-act"><button type="button" class="primary" data-mk="save">حفظ الموعد</button><button type="button" class="ghost" data-mk="close">رجوع</button>' +
      (x ? '<button type="button" class="ghost btn-danger" data-mk="cancel">إلغاء الموعد</button>' : "") + "</div></div>";
    ovHost().appendChild(ov);
    var hint = function () {
      var d = ov.querySelector("#mkDate").value;
      var bad = d && mkPastIssue(u, d, ov), tm = ov.querySelector("#mkTime").value, mn = digits(ov.querySelector("#mkMins").value);
      if (!bad && tm && mkPastMidnight(tm, mn)) bad = "ينتهي التعويض بعد منتصف الليل. اختر ساعة ينتهي فيها المجلس قبل الساعة 12 ليلًا.";
      ov.querySelector("#mkHint").textContent = bad ? "⚠ " + bad : d && mkBusy(u, d) ? "⚠ لهذا المجلس موعد عادي يوم " + mkDayLabel(d) + "، وفي الجدول خانة واحدة لكل يوم. اختر يومًا آخر للتعويض." : !d ? "يُضاف الموعد إلى كالندرك، ويظهر في جدولك يومه بحالة «تعويض». يُحدَّد الموعد حتى يوم " + mkLastDay() + " من الشهر، ويكون التعويض قبل نهاية الشهر. وإن كنت عوّضت المجلس قبل اليوم فاختر يومه الذي مضى." :
        mkLate(postDate, d) && !D.admin ? "⚠ " + (d.slice(0, 7) !== postDate.slice(0, 7) ? "هذا اليوم في الشهر التالي" : "مضى يوم " + mkLastDay() + "، آخر يوم لتحديد مواعيد التعويض") + "، فيُرسل طلبًا إلى الإدارة ولا يُعتمد إلا بموافقتها." :
        d < D.today ? "يوم مضى: يُحفظ التعويض في يوم " + mkDayLabel(d) + "، وتُفتح لك صفحته لتسجّل تقريره" + (D.admin ? "." : "، ويبقى تسجيله مفتوحًا حتى " + mkDeadlineLabel({ date: d, time: tm || "00:00", mins: mn || 60 }) + ".") :
        "يُضاف الموعد إلى كالندرك، ويظهر في جدولك يوم " + mkDayLabel(d) + " بحالة «تعويض».";
    };
    ov.querySelector("#mkDate").addEventListener("input", hint); ov.querySelector("#mkTime").addEventListener("input", hint);
    [].forEach.call(ov.querySelectorAll(".chks input"), function (c) { c.addEventListener("change", hint); }); hint();
    var close = function () { document.removeEventListener("keydown", onKey, true); ov.remove(); };
    var onKey = function (e) { if (e.key === "Escape") { e.preventDefault(); close(); } };
    document.addEventListener("keydown", onKey, true);
    ov.querySelector("#mkDate").focus();
    ov.addEventListener("click", function (e) {
      if (e.target === ov) return close();
      var b = e.target.closest("[data-mk]"); if (!b) return;
      var a = b.getAttribute("data-mk");
      if (a === "close") return close();
      if (a === "cancel") {
        b.disabled = true;
        return api("mkCancel", { id: x.id }).then(function () {
          D.makeups = mkList().filter(function (y) { return y.id !== x.id; });
          close(); mkAfterChange(); showMsg("✓ أُلغي موعد التعويض وسيُحذف من كالندرك خلال دقائق.", true);
        }).catch(function (err) { b.disabled = false; gaAlert("⚠ " + err.message); });
      }
      var codes = group ? [].map.call(ov.querySelectorAll(".chks input:checked"), function (c) { return c.value; }) : [mkCode(m0)];
      var p = { id: x ? x.id : "", unitKey: u.key, postDate: postDate, codes: codes, date: ov.querySelector("#mkDate").value, time: ov.querySelector("#mkTime").value, mins: digits(ov.querySelector("#mkMins").value) };
      if (!codes.length) return gaAlert("اختر الطالب الذي يُعوَّض.");
      if (!p.date || !p.time) return gaAlert("اختر يوم التعويض وساعته.");
      if (p.date < postDate) return gaAlert("يوم التعويض قبل يوم التأجيل.");
      if (mkPastMidnight(p.time, p.mins)) return gaAlert("ينتهي التعويض بعد منتصف الليل. اختر ساعة ينتهي فيها المجلس قبل الساعة 12 ليلًا.");
      var bad = mkPastIssue(u, p.date, ov); if (bad) return gaAlert(bad);
      if (mkBusy(u, p.date)) return gaAlert("لهذا المجلس موعد عادي يوم " + mkDayLabel(p.date) + ". اختر يومًا آخر للتعويض.");
      b.disabled = true; b.textContent = "جارٍ الحفظ…";
      api("mkSet", p).then(function (r) {
        D.makeups = mkList().filter(function (y) { return y.id !== r.makeup.id; }).concat([r.makeup]);
        close(); mkAfterChange();
        if (r.needsApproval) gaAlert("أُرسل موعد التعويض إلى الإدارة لأنه " + (r.makeup.date.slice(0, 7) !== r.makeup.postDate.slice(0, 7) ? "في الشهر التالي" : "حُدِّد بعد يوم " + mkLastDay()) + ". يظهر في جدولك بعد الموافقة، وستصلك على بريدك وفي «طلباتي».");
        else if (r.makeup.date < D.today) {
          mkOpenUnitOn(u, r.makeup.date);
          showMsg("✓ حُفظ التعويض في يوم " + mkDayLabel(r.makeup.date) + ". سجّل حالته وتقريره الآن.", true);
        } else gaCopyBox("رسالة تأكيد الموعد لولي الأمر", mkParentText(r.makeup));
      }).catch(function (err) { b.disabled = false; b.textContent = "حفظ الموعد"; gaAlert("⚠ " + err.message); });
    });
  }
  function mkOpenUnitOn(u, key) {
    if (typeof tShow === "function" && $("tNav") && !$("tNav").hidden) tShow("app");
    if (dateIdx(key) !== -1) setDate(key);
    openUnit(u);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-mkset],[data-mkedit],[data-mkgo]"); if (!b || !D) return;
    if (b.hasAttribute("data-mkset")) {
      var u = D.units.filter(function (y) { return y.key === b.getAttribute("data-u"); })[0];
      if (u) mkDialog({ u: u, postDate: b.getAttribute("data-mkset") });
      return;
    }
    var x = mkList().filter(function (y) { return y.id === (b.getAttribute("data-mkedit") || b.getAttribute("data-mkgo")); })[0];
    var u2 = x && D.units.filter(function (y) { return y.key === x.unitKey; })[0];
    if (!u2) return showMsg("⚠ لم نجد هذا المجلس في جدول الشهر المعروض.", false);
    if (b.hasAttribute("data-mkedit")) mkDialog({ u: u2, x: x }); else mkOpenUnitOn(u2, x.date);
  });
  // تنبيهات الرئيسية: تأجيلات بلا تعويض، وتعويضات قادمة أو لم تُسجَّل، وطلبات الاستثناء
  function mkAlerts() {
    if (!D || D.admin) return [];
    var out = [], row = function (ic, title, sub, btn) { return '<div class="task warn"><div class="n">' + ic + '</div><div class="d"><b>' + title + '</b><div class="note">' + sub + "</div></div>" + btn + "</div>"; };
    mkPostponedAll().forEach(function (p) {
      out.push(row("↺", esc(p.u.type === "group" ? p.ms.map(function (m) { return m.name; }).join("، ") : p.u.title), "تأجيل يوم " + esc(mkDayLabel(p.key)) + " لم يُحدَّد موعد تعويضه",
        '<button type="button" class="link-btn" data-mkset="' + esc(p.key) + '" data-u="' + esc(p.u.key) + '">حدّد موعد التعويض</button>'));
    });
    mkList().slice().sort(function (a, b) { return (a.date + a.time) < (b.date + b.time) ? -1 : 1; }).forEach(function (x) {
      var u = D.units.filter(function (y) { return y.key === x.unitKey; })[0];
      var rec = u && dateIdx(x.date) !== -1 && u.members.some(function (m) { return (x.codes || []).indexOf(mkCode(m)) !== -1 && m.cells[dateIdx(x.date)] && m.cells[dateIdx(x.date)][1] && m.cells[dateIdx(x.date)][1] !== "outsideAssignment"; });
      var when = esc(mkDayLabel(x.date) + " الساعة " + fmtTime(x.time));
      if (x.state === MK_WAIT) out.push(row("⏳", "تعويض " + esc(x.names), when + " — بانتظار موافقة الإدارة", '<button type="button" class="link-btn" data-mkedit="' + esc(x.id) + '">تعديل</button>'));
      else if (x.state === MK_NO) {
        if (!mkList().some(function (y) { return y.id !== x.id && y.unitKey === x.unitKey && y.postDate === x.postDate && (y.state === MK_ON || y.state === MK_WAIT); }) && u && dateIdx(x.postDate) !== -1)
          out.push(row("✕", "رفضت الإدارة موعد تعويض " + esc(x.names), when, '<button type="button" class="link-btn" data-mkset="' + esc(x.postDate) + '" data-u="' + esc(x.unitKey) + '">حدّد موعدًا آخر</button>'));
      } else if (x.state === MK_ON && !rec) {
        if (x.date >= D.today) out.push(row("📅", "تعويض " + esc(x.names), when + (x.date === D.today ? " — اليوم" : ""), '<button type="button" class="link-btn" data-mkedit="' + esc(x.id) + '">تعديل</button>'));
        else if (Date.now() <= mkDeadline(x)) out.push(row("✎", "تعويض لم يُسجَّل بعد: " + esc(x.names), when + " — يبقى تسجيله مفتوحًا حتى " + mkDeadlineLabel(x), '<button type="button" class="link-btn" data-mkgo="' + esc(x.id) + '">سجّله الآن</button>'));
      }
    });
    return out;
  }


  var archTimer, archRevision = 0;
  function archSearch(immediate) {
    clearTimeout(archTimer);
    var revision = ++archRevision;
    var q = $("aQ").value.trim();
    if ($("pfHits")) $("pfHits").innerHTML = "";
    if (q.length < 2) {
      $("aResults").innerHTML = "";
      if (immediate) showMsg("⚠ اكتب حرفين على الأقل للبحث.", false);
      return;
    }
    clearMsg();
    $("aResults").innerHTML = '<div class="note">جارٍ البحث…</div>';
    function isCurrent() { return revision === archRevision; }
    function run() {
      pfFindHits(q, isCurrent);
      api("search", { q: q }).then(function (res) {
        if (!isCurrent()) return;
      $("aResults").innerHTML = res.reports.length ? res.reports.map(function (r) {
        return '<div class="arch-item"><div class="hd">' + esc(fmtDate(r.date)) + " — " + esc(r.unit) + "</div>" +
          '<div class="note">' + pfTeacherLink(r.teacher) + " — " + esc(r.status) + (r.minutes ? " — " + esc(r.minutes) + " د" : "") + (r.by === "المدير" ? " — سجّله المدير" : "") + "</div>" + reportHtml(r) + "</div>";
      }).join("") : '<div class="note">لا توجد تقارير مطابقة.</div>';
      }).catch(function (e) {
        if (isCurrent()) $("aResults").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>";
      });
    }
    if (immediate) run();
    else archTimer = setTimeout(run, 300);
  }
  $("aGo").addEventListener("click", function () { archSearch(true); });
  $("aQ").addEventListener("input", function (event) { if (!event.isComposing) archSearch(false); });
  $("aQ").addEventListener("compositionend", function () { archSearch(false); });
  $("aQ").addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); archSearch(true); }
  });

  /* ======================= الفواتير ======================= */
  var INV = null; // بيانات قائمة الأسر (invoiceList)
  var invOnlyCodes = null; // عند التحديد من «فواتير جاهزة»: أكواد الأسر المعروضة وحدها
  var invIsNextMode = false;
  var currentInvoicesLoaded = [];
  var INSTAPAY_URL = "https://ipn.eg/S/omarsharafalex/instapay/88hGU7";
  var VODAFONE_NUM = "01080306228";

  function loadInvoices(force) {
    if (INV && !force) return Promise.resolve(renderInvoiceList());
    $("invFamilyList").innerHTML = '<div class="loading">جارٍ تحميل قائمة الأسر…</div>';
    return api("invoiceList", { isNext: invIsNextMode }).then(function (r) {
      INV = r;
      var curName = r.currentMonth || r.month || "";
      var nextName = r.nextMonth || "";
      var tabCur = $("invTabCur"), tabNext = $("invTabNext");
      if (tabCur) {
        tabCur.textContent = "📅 " + (curName || "الحالي");
        if (!invIsNextMode) tabCur.classList.add("active"); else tabCur.classList.remove("active");
      }
      if (tabNext) {
        tabNext.textContent = "⏭️ " + (nextName || "القادم");
        if (invIsNextMode) tabNext.classList.add("active"); else tabNext.classList.remove("active");
      }
      $("invMonth").textContent = invIsNextMode ? ("فواتير استباقية لشهر: " + (nextName || r.month)) : (curName || r.month || "");
      renderInvoiceList();
    }).catch(function (e) {
      $("invFamilyList").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>";
    });
  }

  // التبديل بين الشهر الحالي والقادم
  var tabCurBtn = $("invTabCur"), tabNextBtn = $("invTabNext");
  if (tabCurBtn) tabCurBtn.addEventListener("click", function () {
    if (!invIsNextMode) return;
    invIsNextMode = false; invOnlyCodes = null; invSentOnly = false;
    loadInvoices(true);
  });
  if (tabNextBtn) tabNextBtn.addEventListener("click", function () {
    if (invIsNextMode) return;
    invIsNextMode = true; invOnlyCodes = null; invSentOnly = false;
    loadInvoices(true);
  });

  // توحيد شكل أزرار شريط الفواتير (docs/ui-rules.md): زر أساسي واحد أخضر ممتلئ، وكل ما عداه ثانوي بإطار أخضر
  (function () {
    var st = document.createElement("style");
    st.textContent =
      "#invGenerate,#invSentMark,#invPayMark,#invZipBulk,#invSelAll,#invSelDue,#invSentOnly{width:auto!important;font:inherit!important;font-size:14px!important;font-weight:700!important;padding:6px 14px!important;min-height:38px;border-radius:12px!important;border:1.5px solid var(--green)!important;background:transparent!important;color:var(--green)!important;cursor:pointer;box-shadow:none!important;line-height:1.4}" +
      "#invSelAll:hover,#invSelDue:hover,#invSentMark:hover,#invPayMark:hover,#invZipBulk:hover,#invSentOnly:hover{background:var(--mint)!important}" +
      "#invGenerate{background:var(--btn-primary)!important;border-color:var(--btn-primary)!important;color:#fff!important}" +
      "#invGenerate:hover{background:var(--btn-primary-hover)!important}" +
      "#invSentOnly.on{background:var(--btn-primary)!important;border-color:var(--btn-primary)!important;color:#fff!important}" +
      "#invGenerate:disabled,#invSentMark:disabled,#invPayMark:disabled,#invZipBulk:disabled{opacity:.55;cursor:default}";
    document.head.appendChild(st);
  })();

  // البحث في الأسر
  var invSearchInput = $("invSearch");
  if (invSearchInput) invSearchInput.addEventListener("input", renderInvoiceList);
  // الأسر التي أُرسلت فواتيرها تُخفى افتراضيًا، ويُظهرها هذا الخيار
  var invShowSentChk = $("invShowSent");
  if (invShowSentChk) invShowSentChk.addEventListener("change", renderInvoiceList);
  // زر «إظهار المرسلة فقط»: يعرض الأسر المرسلة وحدها
  var invSentOnly = false, invSentOnlyBtn = null;
  if (invShowSentChk) {
    invSentOnlyBtn = document.createElement("button");
    invSentOnlyBtn.type = "button"; invSentOnlyBtn.id = "invSentOnly"; invSentOnlyBtn.className = "small";
    invSentOnlyBtn.textContent = "إظهار المرسلة فقط";
    invShowSentChk.closest("label").insertAdjacentElement("afterend", invSentOnlyBtn);
    invSentOnlyBtn.addEventListener("click", function () { invSentOnly = !invSentOnly; renderInvoiceList(); });
  }

  // ترتيب قائمة الفواتير: لم تُرسل (عليها مبلغ) ثم أُرسلت ولم تُسدَّد ثم المسدَّدة، وفي كل قسم أبجديًا دون «أ. »
  var INV_RANK_LBL = ["لم تُرسل", "أُرسلت ولم تُسدَّد", "مسدَّدة"];
  function invRank(f) { return !(f.remaining > 0) ? 2 : (f.sent ? 1 : 0); }
  function invKey(n) { return String(n || "").replace(/^\s*(أ|د|م)\s*\.\s*/, "").replace(/[أإآٱ]/g, "ا").trim(); }
  function renderInvoiceList() {
    if (!INV || !INV.families) return;
    var q = invSearchInput ? invSearchInput.value.trim() : "";
    var only = invOnlyCodes;
    var showSent = !!(invShowSentChk && invShowSentChk.checked), hiddenSent = 0;
    if (invSentOnlyBtn) invSentOnlyBtn.classList.toggle("on", invSentOnly);
    var sentTotal = 0;
    INV.families.forEach(function (f) { if (f.sent) sentTotal++; });
    var html = INV.families.filter(function (f) {
      if (invSentOnly) return f.sent && (!q || String(f.name).indexOf(q) !== -1);
      if (f.sent && !showSent) { hiddenSent++; return false; }
      if (only && only.indexOf(String(f.code)) === -1) return false;
      return !q || String(f.name).indexOf(q) !== -1;
    }).sort(function (a, b) {
      var d = invRank(a) - invRank(b);
      return d || invKey(a.name).localeCompare(invKey(b.name), "ar");
    }).map(function (f, i, arr) {
      var cr = f.remaining < 0;
      var head = !i || invRank(arr[i - 1]) !== invRank(f) ? '<div class="note" style="font-weight:700;margin-top:8px">' + INV_RANK_LBL[invRank(f)] + "</div>" : "";
      var amt = f.remaining
        ? '<span class="inv-rem"' + (cr ? ' style="color:var(--ok)"' : '') + '>' + (cr ? "لها " : "عليها ") + fmt(Math.abs(f.remaining)) + ' ' + esc(f.currency || "ج") + '</span>'
        : '<span class="inv-rem" style="color:var(--muted)">مسدّد</span>';
      var sentTag = f.sent ? ' <span class="note">✔ أُرسلت</span> <button type="button" class="link-btn inv-unsent" data-code="' + esc(f.code) + '">إلغاء</button>' : "";
      return head + '<label class="inv-family-row due">' +
        '<input type="checkbox" class="inv-chk" data-code="' + esc(f.code) + '" data-rem="' + Number(f.remaining || 0) + '"> ' +
        '<span class="inv-fname">' + esc(f.name) + sentTag + '</span>' +
        amt + ' <button type="button" class="link-btn inv-payone" data-code="' + esc(f.code) + '">💳 دفعة</button>' +
        '</label>';
    }).join("");
    var banner = invSentOnly
      ? '<div class="note">المعروض: الأسر المرسلة فقط (' + sentTotal.toLocaleString("ar-EG") + ') <button type="button" class="link-btn" id="invSentOnlyOff">عرض الكل</button></div>'
      : only
      ? '<div class="note">المعروض: الفواتير الجاهزة فقط (' + only.length + ') <button type="button" class="link-btn" id="invShowAll">عرض كل الأسر</button></div>'
      : "";
    if (hiddenSent && !invSentOnly) banner += '<div class="note">أُخفيت ' + hiddenSent + ' أسرة أُرسلت فواتيرها (تظهر بخيار «إظهار المرسلة»).</div>';
    $("invFamilyList").innerHTML = banner + (html || '<div class="note">لا توجد أسر مطابقة.</div>');
    if (invSentOnly) $("invSentOnlyOff").addEventListener("click", function () { invSentOnly = false; renderInvoiceList(); });
    else if (only) $("invShowAll").addEventListener("click", function () { invOnlyCodes = null; renderInvoiceList(); });
    updInvSel();
  }

  // عدّاد الفواتير المحدَّدة
  function updInvSel() {
    var n = document.querySelectorAll(".inv-chk:checked").length;
    var b = $("invSelBadge");
    if (!b) {
      var g = $("invGenerate");
      if (!g) return;
      b = document.createElement("span");
      b.id = "invSelBadge"; b.className = "note";
      b.style.cssText = "font-weight:700;padding:0 8px;white-space:nowrap";
      g.parentNode.insertBefore(b, g.parentNode.firstChild);
    }
    b.textContent = n ? "المحدَّد: " + n.toLocaleString("ar-EG") + " فاتورة" : "لم تُحدَّد فواتير";
  }
  $("invFamilyList").addEventListener("change", function (e) { if (e.target && e.target.classList && e.target.classList.contains("inv-chk")) updInvSel(); });

  function fmt(n) {
    if (n == null || n === "" || isNaN(Number(n))) return "—";
    return Number(n).toLocaleString("ar-EG", { maximumFractionDigits: 2 });
  }

  // تسجيل الأسر المحدَّدة على أنها أُرسلت فواتيرها فتختفي من القائمة
  var invSentBtn = $("invSentMark");
  if (invSentBtn) invSentBtn.addEventListener("click", function () {
    var codes = [];
    document.querySelectorAll(".inv-chk:checked").forEach(function (c) { codes.push(c.getAttribute("data-code")); });
    if (!codes.length) return showMsg("⚠ حدّد أسرة واحدة على الأقل.", false);
    if (!gaOk("تسجيل " + codes.length + " أسرة على أنها أُرسلت فواتيرها؟ ستختفي من القائمة.")) return;
    var fams = (INV.families || []).filter(function (f) { return codes.indexOf(String(f.code)) !== -1; })
      .map(function (f) { return { code: f.code, name: f.name }; });
    invSentBtn.disabled = true;
    api("sentMark", { month: INV.month, isNext: invIsNextMode, families: fams }).then(function () {
      (INV.families || []).forEach(function (f) { if (codes.indexOf(String(f.code)) !== -1) f.sent = true; });
      invSentBtn.disabled = false;
      renderInvoiceList();
      showMsg("✓ سُجّلت " + fams.length + " أسرة مرسلة.", true);
    }).catch(function (e) { invSentBtn.disabled = false; showMsg("⚠ " + e.message, false); });
  });
  // إلغاء حالة «أُرسلت» لأسرة (عند الخطأ)
  $("invFamilyList").addEventListener("click", function (e) {
    var b = e.target.closest(".inv-unsent"); if (!b) return;
    e.preventDefault();
    var code = b.getAttribute("data-code");
    api("sentUnmark", { month: INV.month, isNext: invIsNextMode, codes: [code] }).then(function () {
      (INV.families || []).forEach(function (f) { if (String(f.code) === code) f.sent = false; });
      renderInvoiceList();
    }).catch(function (err) { showMsg("⚠ " + err.message, false); });
  });

  // تحديد / إلغاء الكل
  $("invSelAll").addEventListener("click", function () {
    var chks = document.querySelectorAll(".inv-chk");
    var anyUnchecked = Array.prototype.some.call(chks, function (c) { return !c.checked; });
    chks.forEach(function (c) { c.checked = anyUnchecked; });
    updInvSel();
  });

  // تحديد المستحقين فقط
  var invSelDueBtn = $("invSelDue");
  if (invSelDueBtn) invSelDueBtn.addEventListener("click", function () {
    var chks = document.querySelectorAll(".inv-chk");
    chks.forEach(function (c) {
      var rem = Number(c.getAttribute("data-rem") || 0);
      c.checked = rem > 0;
    });
    updInvSel();
  });

  // نافذة منبثقة تعرض الفواتير (تُنشأ عند أول فتح، وتنتقل إليها منطقة العرض invOutput)
  function invModal() {
    var m = $("invModal");
    if (m) return m;
    m = document.createElement("div");
    m.id = "invModal";
    m.style.cssText = "position:fixed;top:0;right:0;bottom:0;left:0;z-index:1000;background:rgba(0,0,0,.55);display:none;overflow:auto;padding:16px;-webkit-overflow-scrolling:touch";
    m.innerHTML = '<div id="invModalBox" style="max-width:480px;margin:0 auto;background:var(--bg,#fff);border-radius:14px;padding:10px 10px 2px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>الفواتير المحددة</b> <small style="opacity:.5">نسخة 202610261535</small>' +
      '<button type="button" class="ghost small" id="invModalClose">✕ إغلاق</button></div></div>';
    document.body.appendChild(m);
    $("invModalBox").appendChild($("invOutput"));
    m.addEventListener("click", function (e) { if (e.target === m) closeInvModal(); });
    $("invModalClose").addEventListener("click", closeInvModal);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeInvModal(); });
    return m;
  }
  function openInvModal() { invModal().style.display = "block"; document.body.style.overflow = "hidden"; $("invModal").scrollTop = 0; }
  function closeInvModal() {
    var m = $("invModal");
    if (m) { m.style.display = "none"; document.body.style.overflow = ""; }
  }

  // عرض الفواتير المحددة
  $("invGenerate").addEventListener("click", function () {
    var codes = [];
    document.querySelectorAll(".inv-chk:checked").forEach(function (c) { codes.push(c.getAttribute("data-code")); });
    if (!codes.length) return showMsg("⚠ حدّد أسرة واحدة على الأقل.", false);
    $("invOutput").innerHTML = '<div class="loading">جارٍ تحميل بيانات الفواتير…</div>';
    openInvModal();
    api("invoiceData", { families: codes, isNext: invIsNextMode }).then(function (r) {
      currentInvoicesLoaded = roundInvUp(r.invoices || []);
      renderInvoices(currentInvoicesLoaded);
    }).catch(function (e) {
      $("invOutput").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>";
    });
  });

  /* ---------- تسجيل دفعات الأسر المحدَّدة دفعة واحدة ---------- */
  (function () {
    var btn = $("invPayMark");
    if (!btn) return;
    var rows = [], busy = false;
    function todayStr() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
    function modal() {
      var m = $("invPayModal");
      if (m) return m;
      m = document.createElement("div");
      m.id = "invPayModal";
      m.style.cssText = "position:fixed;top:0;right:0;bottom:0;left:0;z-index:1000;background:rgba(0,0,0,.55);display:none;overflow:auto;padding:16px;-webkit-overflow-scrolling:touch";
      m.innerHTML = '<div style="max-width:520px;margin:0 auto;background:var(--bg,#fff);border-radius:14px;padding:12px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b id="ipTitle">تسجيل دفعات الأسر المحدَّدة</b>' +
        '<button type="button" class="ghost small" id="ipClose">✕ إغلاق</button></div><div id="ipBody"></div></div>';
      document.body.appendChild(m);
      m.addEventListener("click", function (e) { if (e.target === m && !busy) close(); });
      $("ipClose").addEventListener("click", function () { if (!busy) close(); });
      return m;
    }
    function close() { var m = $("invPayModal"); if (m) { m.style.display = "none"; document.body.style.overflow = ""; } }
    function methodOpts(list, sel) { return list.map(function (x) { return "<option" + (x === sel ? " selected" : "") + ">" + esc(x) + "</option>"; }).join(""); }
    function build(methods) {
      var def = methods.indexOf("إنستاباي") !== -1 ? "إنستاباي" : methods[0];
      $("ipBody").innerHTML =
        '<div class="note">الدفعات عن شهر <b>' + esc(INV.month) + "</b>، وتُسجَّل في «سجل المدفوعات» ثم تُعلَّم الأسرة «أُرسلت» وتختفي من القائمة.</div>" +
        '<div class="row2"><div class="field"><label for="ipMethod">طريقة الدفع للجميع</label><select id="ipMethod" class="date-sel" style="width:100%">' + methodOpts(methods, def) + "</select></div>" +
        '<div class="field"><label for="ipDate">تاريخ الدفع</label><input id="ipDate" type="date" value="' + todayStr() + '" max="' + todayStr() + '" style="width:100%"></div></div>' +
        rows.map(function (r, i) {
          return '<div class="inv-family-row" style="cursor:default;flex-wrap:wrap;gap:6px" data-i="' + i + '"><span class="inv-fname"><b>' + esc(r.name) + "</b><br><small>" + esc(r.code) + '</small><div class="note" data-st="' + i + '" style="margin:2px 0 0"></div></span>' +
            '<input type="text" inputmode="decimal" class="ip-amt" data-i="' + i + '" value="' + r.amount + '" style="width:90px"> <small>' + esc(r.cur) + "</small>" +
            '<select class="date-sel ip-m" data-i="' + i + '" style="width:110px">' + methodOpts(methods, def) + "</select></div>";
        }).join("") +
        '<div class="actions"><button type="button" class="primary" id="ipGo">تسجيل ' + rows.length.toLocaleString("ar-EG") + " دفعة</button></div>";
      if (rows.length === 1) {
        // أسرة واحدة: خانة طريقة الدفع الواحدة تكفي
        document.querySelectorAll(".ip-m").forEach(function (m) { m.style.display = "none"; });
        var ml = document.querySelector('label[for="ipMethod"]'); if (ml) ml.textContent = "طريقة الدفع";
      }
      $("ipMethod").addEventListener("change", function () {
        document.querySelectorAll(".ip-m").forEach(function (s) { s.value = $("ipMethod").value; });
      });
      $("ipGo").addEventListener("click", run);
    }
    function setSt(i, t, ok) { var e = document.querySelector('[data-st="' + i + '"]'); if (e) { e.textContent = t; e.style.color = ok === false ? "var(--danger,#c62828)" : ok ? "var(--ok,#2e7d32)" : ""; } }
    function run() {
      if (busy) return;
      var date = $("ipDate").value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return showMsg("⚠ اختر تاريخ الدفع.", false);
      var jobs = [];
      for (var i = 0; i < rows.length; i++) {
        var a = parseFloat(digits(document.querySelector('.ip-amt[data-i="' + i + '"]').value));
        if (!(a > 0)) return showMsg("⚠ مبلغ «" + rows[i].name + "» غير صحيح.", false);
        jobs.push({ i: i, amount: a, method: document.querySelector('.ip-m[data-i="' + i + '"]').value });
      }
      if (!gaOk("تسجيل " + jobs.length + " دفعة بتاريخ " + date + "؟")) return;
      busy = true; $("ipGo").disabled = true; $("ipGo").textContent = "جارٍ التسجيل…";
      var done = [], skipped = 0, failed = 0, month = INV.month, isNext = invIsNextMode;
      (function next(k) {
        if (k >= jobs.length) return finish();
        var j = jobs[k], r = rows[j.i];
        setSt(j.i, "جارٍ التسجيل…");
        var tok = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
        (function attempt(n) {
          api("paySave", { familyId: r.code, amount: j.amount, month: month, method: j.method, notes: "", payToken: tok, date: date }).then(function () {
            done.push(r); setSt(j.i, "✓ سُجّلت", true); next(k + 1);
          }).catch(function (e) {
            var m = String(e.message || e);
            if (m.indexOf("BUSY:") === 0 && n < 4) return setTimeout(function () { attempt(n + 1); }, 6000);
            if (m.indexOf("DUP:") === 0) { skipped++; setSt(j.i, "تخطّيت: توجد دفعة بالمبلغ نفسه عن الشهر نفسه " + m.slice(4), false); }
            else { failed++; setSt(j.i, "⚠ " + m.replace(/^BUSY:\s*/, ""), false); }
            next(k + 1);
          });
        })(1);
      })(0);
      function finish() {
        var msg = "✓ سُجّلت " + done.length + " دفعة" + (skipped ? "، وتُخطّيت " + skipped + " مكررة" : "") + (failed ? "، وفشلت " + failed : "") + ".";
        function end() {
          busy = false; $("ipGo").disabled = false; $("ipGo").textContent = "إغلاق";
          var g = $("ipGo").cloneNode(true); $("ipGo").replaceWith(g); g.addEventListener("click", close);
          showMsg((failed ? "⚠ " : "") + msg, !failed);
          renderInvoiceList();
        }
        if (!done.length) return end();
        var fams = done.map(function (r) { return { code: r.code, name: r.name }; });
        api("sentMark", { month: month, isNext: isNext, families: fams }).then(function () {
          (INV.families || []).forEach(function (f) { if (done.some(function (r) { return String(r.code) === String(f.code); })) f.sent = true; });
          end(); loadInvoices(true);   // إعادة قراءة المتبقي بعد الدفع
        }).catch(function (e) { msg += " لكن تعذّر تعليمها «أُرسلت»: " + e.message; end(); loadInvoices(true); });
      }
    }
    function openPay(codes, single) {
      if (busy || !INV) return;
      rows = [];
      var skip = 0;
      codes.forEach(function (code) {
        var f = (INV.families || []).filter(function (x) { return String(x.code) === String(code); })[0];
        if (!f) return;
        if (!(f.remaining > 0) && !single) { skip++; return; }
        rows.push({ code: f.code, name: f.name, amount: f.remaining > 0 ? Math.round(f.remaining * 100) / 100 : "", cur: f.currency || "ج" });
      });
      if (!rows.length) return showMsg(skip ? "⚠ الأسر المحدَّدة لا مستحق عليها." : "⚠ حدّد أسرة واحدة على الأقل.", false);
      modal().style.display = "block"; document.body.style.overflow = "hidden";
      $("ipTitle").textContent = single ? "تسجيل دفعة: " + rows[0].name : "تسجيل دفعات الأسر المحدَّدة";
      $("ipBody").innerHTML = '<div class="loading">جارٍ التحميل…</div>';
      var go = PAY && PAY.methods ? Promise.resolve(PAY) : api("payInit", {}).then(function (d) { PAY = d; return d; });
      go.then(function (d) { build(d.methods || ["إنستاباي"]); if (skip) $("ipBody").insertAdjacentHTML("afterbegin", '<div class="note">استُبعدت ' + skip + " أسرة لا مستحق عليها.</div>"); })
        .catch(function (e) { $("ipBody").innerHTML = '<div class="note">⚠ ' + esc(e.message) + "</div>"; });
    }
    btn.addEventListener("click", function () {
      var codes = [];
      document.querySelectorAll(".inv-chk:checked").forEach(function (c) { codes.push(c.getAttribute("data-code")); });
      openPay(codes, false);
    });
    // زر «دفعة» في صف كل أسرة بقائمة الفواتير يفتح النافذة نفسها لأسرة واحدة
    $("invFamilyList").addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".inv-payone"); if (!b) return;
      e.preventDefault(); openPay([b.getAttribute("data-code")], true);
    });
  })();

  /* ---------- الفواتير الجاهزة (تُسجَّل تلقائيًا في تبويب «فواتير جاهزة») ---------- */
  var READY = [];
  function loadReady() {
    api("readyList", {}).then(function (r) { READY = r.ready || []; renderReady(); }).catch(function () {});
  }
  function renderReady() {
    var host = $("invReady");
    if (!host) {
      // على الشاشات العريضة تصير الفواتير الجاهزة عمودًا جانبيًا على يسار الصفحة، وعلى الجوال بطاقة عادية
      if (!document.getElementById("readyCss")) {
        var st = document.createElement("style"); st.id = "readyCss";
        st.textContent = "#invReady .inv-family-row{flex-wrap:wrap}#invReady .inv-rem{margin-inline-start:0}#invReady .actions{margin-top:8px}" +
          "@media (min-width:1100px){#aInvoices:not([hidden]){display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:14px;align-items:start}" +
          "#aInvoices>#invReady{grid-column:2;grid-row:1/span 3;position:sticky;top:10px;max-height:calc(100vh - 20px);overflow:auto;margin-bottom:0}" +
          "#aInvoices>#invOutput,#aInvoices>section.card:not(#invReady){grid-column:1}}" +
          "@media (max-width:1099px){#invReady{max-height:45vh;overflow:auto}}";
        document.head.appendChild(st);
      }
      $("aInvoices").insertAdjacentHTML("afterbegin", '<section class="card" id="invReady" hidden></section>'); host = $("invReady");
    }
    var tb = document.querySelector('[data-atab="invoices"]');
    if (tb) tb.textContent = "الفواتير" + (READY.length ? " (" + READY.length + ")" : "");
    host.hidden = !READY.length;
    if (!READY.length) { host.innerHTML = ""; return; }
    host.innerHTML = "<h2>فواتير جاهزة للإرسال (" + READY.length + ")</h2>" +
      '<div class="note">سُجّلت تلقائيًا عند انتهاء مجالس الأسرة أو بعد انتهاء الشهر. اضغط «تحديدها» لتظهر محدَّدة في القائمة، ثم اعرضها أو حمّلها صورًا.</div>' +
      READY.map(function (x) {
        return '<div class="inv-family-row"><span class="inv-fname">' + esc(x.name) + '</span><span class="note">' + esc(x.reason) + " — " + esc(x.month) + '</span><span class="inv-rem">' +
          (x.due > 0 ? "المطلوب " + fmt(x.due) + " " + esc(x.currency || "ج") : "لا مبلغ مستحق") + "</span></div>";
      }).join("") +
      '<div class="actions"><button type="button" class="primary small" id="readySel">تحديدها في القائمة</button> <button type="button" class="ghost small" id="readyDone">تم إرسالها</button></div>';
    $("readySel").addEventListener("click", function () {
      invIsNextMode = READY[READY.length - 1].mode === "next";
      var codes = READY.filter(function (x) { return x.mode === READY[READY.length - 1].mode; }).map(function (x) { return x.code; });
      // تظهر الأسر الجاهزة وحدها ومحدَّدة كلها
      invOnlyCodes = codes.map(String);
      loadInvoices(true).then(function () {
        document.querySelectorAll(".inv-chk").forEach(function (c) { c.checked = true; });
        updInvSel();
        $("invFamilyList").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    $("readyDone").addEventListener("click", function () {
      var ids = READY.map(function (x) { return x.id; });
      var sentCodes = READY.filter(function (x) { return (x.mode === "next") === invIsNextMode; }).map(function (x) { return String(x.code); });
      api("readyMark", { ids: ids }).then(function () {
        READY = []; renderReady();
        if (INV && INV.families) { INV.families.forEach(function (f) { if (sentCodes.indexOf(String(f.code)) !== -1) f.sent = true; }); invOnlyCodes = null; renderInvoiceList(); }
        showMsg("✓ سُجّلت الفواتير على أنها أُرسلت وأُخفيت من القائمة.", true);
      })
        .catch(function (e) { showMsg("⚠ " + e.message, false); });
    });
  }

  // أرقام الفاتورة كلها أعداد صحيحة: المبالغ المستحقة (قيمة الباقة والمتأخرات) تُقرَّب لأعلى،
  // وما هو لصالح الأسرة (الرصيد السابق والمدفوع والمتبقي من الباقة) يُقرَّب لأسفل حتى لا تزيد عليهم الحسبة.
  // المطلوب دفعه يُعاد حسابه من الأرقام الظاهرة فيجمع الكارت صحيحًا. الفاتورة ذات المبلغ اليدوي تبقى كما هي.
  function roundInvUp(list) {
    var r2 = function (x) { return Math.round((Number(x) || 0) * 100) / 100; };
    var up = function (x) { return Math.ceil(r2(x)); };
    var down = function (x) { return Math.floor(r2(x)); };
    (list || []).forEach(function (inv) {
      var sm = inv && inv.summary;
      if (!sm || sm.manual || sm.roundedUp) return;
      var sum = 0;
      (inv.students || []).forEach(function (st) { st.amount = up(st.amount); sum += st.amount; });
      // الشهر الحالي: إجمالي الفاتورة من الشيت (يشمل خصم المجالس المرحّلة) فلا يُستبدل بمجموع الباقات
      sm.total = (inv.isNext && sum > 0) ? sum : up(sm.total);
      var prev = Number(sm.prevCredit) || 0;
      sm.prevCredit = prev < 0 ? -down(-prev) : up(prev);
      sm.arrears = up(sm.arrears);
      sm.paid = down(sm.paid);
      sm.unusedValue = down(sm.unusedValue);
      // مجالس الشهر السابق: موجب = لم تُؤخذ (يُخصم ويُقرَّب لأسفل)، سالب = زائدة (تُضاف وتُقرَّب لأعلى)
      var car = Number(sm.carriedValue) || 0;
      sm.carriedValue = car < 0 ? -up(-car) : down(car);
      var due = sm.total - sm.carriedValue + sm.prevCredit + sm.arrears - sm.paid;
      sm.due = inv.isNext ? Math.max(0, due) : due;
      sm.roundedUp = true;
    });
    return list;
  }

  function renderInvoices(invoices) {
    if (!invoices.length) { $("invOutput").innerHTML = '<div class="note">لا توجد بيانات.</div>'; return; }
    $("invOutput").innerHTML = invoices.map(function (inv, idx) { return buildInvoiceCard(inv, idx); }).join("");
    // توليد الـ QR Codes بعد بناء العناصر
    invoices.forEach(function (inv, idx) {
      generateInvQRs(idx);
    });
  }

  function generateInvQRs(idx) {
    if (typeof QRCode === "undefined") return gaLib("qrcode").then(function () { return generateInvQRs(idx); }, function () {});
    var ipnEl = $("qr_ipn_" + idx);
    var vdfEl = $("qr_vdf_" + idx);
    if (ipnEl && !ipnEl.hasChildNodes()) {
      new QRCode(ipnEl, { text: INSTAPAY_URL, width: 70, height: 70, correctLevel: QRCode.CorrectLevel.M });
    }
    if (vdfEl && !vdfEl.hasChildNodes()) {
      new QRCode(vdfEl, { text: "tel:" + VODAFONE_NUM, width: 70, height: 70, correctLevel: QRCode.CorrectLevel.M });
    }
  }

  function buildInvoiceCard(inv, idx) {
    idx = idx || 0;
    var cur = esc(inv.currency || "جنيه");
    var sm = inv.summary || {};

    // صفوف الطلاب
    var studRows = (inv.students || []).map(function (s) {
      return "<tr>" +
        "<td class='iname'>" + esc(s.name) + "</td>" +
        "<td class='inum'>" + (s.sessions || "—") + "</td>" +
        "<td class='inum'>" + (s.done != null ? s.done : "—") + "</td>" +
        "<td class='iamt'>" + fmt(s.amount) + " " + cur + "</td>" +
        "</tr>";
    }).join("");

    // ملخص مالي
    var prevRow = sm.prevCredit && sm.prevCredit !== 0
      ? '<div class="isum-row muted"><span>' + (sm.prevCredit < 0 ? "مبلغ لكم من مدفوعات سابقة" : "مبلغ متبقٍّ عليكم من فواتير سابقة") + '</span><span class="inum-val ' + (sm.prevCredit < 0 ? "credit" : "") + '">' + (sm.prevCredit < 0 ? "−" : "") + fmt(Math.abs(sm.prevCredit)) + " " + cur + '</span></div>'
      : "";
    var arrRow = sm.arrears && sm.arrears > 0
      ? '<div class="isum-row muted"><span>مبلغ متأخر عليكم</span><span class="inum-val">' + fmt(sm.arrears) + " " + cur + '</span></div>'
      : "";
    var discRow = sm.discount && sm.discount > 0
      ? '<div class="isum-row muted"><span>خصم</span><span class="inum-val">−' + fmt(sm.discount) + " " + cur + '</span></div>'
      : "";
    var adjRow = sm.adjust
      ? '<div class="isum-row muted"><span>تعديل</span><span class="inum-val">' + (sm.adjust < 0 ? "−" : "+") + fmt(Math.abs(sm.adjust)) + " " + cur + '</span></div>'
      : "";
    var carRow = sm.carriedValue && sm.carriedValue !== 0 && sm.carriedCount
      ? '<div class="isum-row muted"><span>' + (sm.carriedValue > 0 ? "مجالس " + prevMonthName(inv.month) + " لم تُؤخذ (قيمتها لكم): " : "مجالس " + prevMonthName(inv.month) + " زائدة (قيمتها عليكم): ") + sessionsWord(Math.abs(sm.carriedCount)) + '</span><span class="inum-val ' + (sm.carriedValue > 0 ? "credit" : "") + '">' + (sm.carriedValue > 0 ? "−" : "+") + fmt(Math.abs(sm.carriedValue)) + " " + cur + '</span></div>'
      : "";
    var paidRow = sm.paid > 0
      ? '<div class="isum-row muted"><span>المدفوع</span><span class="inum-val credit">−' + fmt(sm.paid) + " " + cur + '</span></div>'
      : "";

    return '<div class="inv-card" id="invCard_' + idx + '" style="max-width:440px;width:100%">' +
      // هيدر بلوجو
      '<div class="inv-card-head">' +
        '<div class="inv-head-logo">' +
          '<img src="' + (window.PORTAL_SITE || "https://ghiras-adab.com") + '/wp-content/uploads/2026/10/ghiras-adab-logo-cropped.png" alt="غراس الأدب" class="inv-logo-img" style="transform:translateY(-6px);">' +
        '</div>' +
        '<div class="inv-head-divider"></div>' +
        '<div class="inv-head-info" style="padding-top:14px;">' +
          '<div class="inv-card-title">' + esc(inv.name) + '</div>' +
          '<div class="inv-card-meta">' + esc(inv.month || "") + '</div>' +
        '</div>' +
      '</div>' +
      // شريط الاستهلاك
      '<div class="inv-meta-strip">' +
        '<span class="inv-meta-lbl">تفاصيل المجالس</span>' +
      '</div>' +
      // جدول الطلاب
      '<div class="inv-card-body">' +
        '<table class="inv-tbl">' +
          '<thead><tr><th>الطالب</th><th>الباقة</th><th>المنتهية</th><th>قيمة الباقة</th></tr></thead>' +
          '<tbody>' + (studRows || '<tr><td colspan="4" class="inv-empty">لا توجد مجالس</td></tr>') + '</tbody>' +
        '</table>' +
        // ملخص
        '<div class="inv-summary-box">' +
          '<div class="isum-row"><span>إجمالي الفاتورة</span><span class="inum-val">' + fmt(sm.manual ? sm.due : sm.total) + " " + cur + '</span></div>' +
          (sm.manual ? "" : carRow + prevRow + arrRow + discRow + paidRow + adjRow) +
          (sm.due > 0
            ? '<div class="isum-row total"><span>المطلوب دفعه</span><span class="inum-val">' + fmt(sm.due) + " " + cur + '</span></div>'
            : sm.due < 0
              ? '<div class="isum-row total credit"><span>رصيد لصالحكم</span><span class="inum-val">' + fmt(Math.abs(sm.due)) + " " + cur + '</span></div>'
              : '<div class="isum-row total credit"><span>المطلوب دفعه</span><span class="inum-val">تم السداد</span></div>'
          ) +
          (sm.unusedCount > 0 && sm.due <= 0
            ? '<div class="isum-row muted"><span>متبقٍ من باقتكم السابقة: ' + sessionsWord(sm.unusedCount) + '</span><span class="inum-val">' + fmt(sm.unusedValue) + " " + cur + '</span></div>'
            : "") +
        '</div>' +
        // وسائل الدفع التفاعلية مع QR Codes
        '<div class="inv-pay-box">' +
          '<div class="inv-pay-title">وسائل الدفع المتاحة <span>(باسم: عمر شرف)</span></div>' +
          '<div class="inv-qr-row">' +
            '<div class="inv-qr-item ipn">' +
              '<div class="inv-qr-code" id="qr_ipn_' + idx + '"></div>' +
              '<div class="inv-qr-label">⚡ إنستاباي</div>' +
              '<div class="inv-qr-sub">امسح للدفع</div>' +
            '</div>' +
            '<div class="inv-qr-item vdf">' +
              '<div class="inv-qr-code" id="qr_vdf_' + idx + '"></div>' +
              '<div class="inv-qr-label">📱 فودافون كاش</div>' +
              '<div class="inv-qr-sub">' + VODAFONE_NUM + '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      // فوتر
      '<div class="inv-card-foot">' +
        '<span class="inv-foot-note">جزاكم الله خيراً على ثقتكم</span>' +
        '<div class="inv-foot-actions">' +
          '<button type="button" class="wa-inv-btn" onclick="copyAndSendWa(' + idx + ', this)"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.117.554 4.103 1.523 5.828L0 24l6.336-1.498A11.95 11.95 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.818 9.818 0 01-5.015-1.378l-.36-.213-3.732.882.913-3.636-.234-.373A9.818 9.818 0 1112 21.818z"/></svg> نسخ وإرسال واتساب</button>' +
          '<button type="button" class="inv-btn-img" onclick="downloadCardImg(' + idx + ', this)">🖼️ حفظ صورة</button>' +
          '<button type="button" class="inv-print-btn" onclick="printInvCard(this)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6v-8z"/></svg> طباعة</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  // إرسال الفاتورة بالواتساب: تُنسخ الصورة للحافظة (حاسوبًا وموبايلًا) ثم تُفتح محادثة الأسرة لتلصقها،
  // وإن منع المتصفح النسخ فقائمة المشاركة ثم حفظ الصورة.
  window.copyAndSendWa = async function (idx, btn) {
    var inv = currentInvoicesLoaded[idx];
    if (!inv) return;
    var card = $("invCard_" + idx);
    var oldText = btn.innerHTML;
    var sm = inv.summary || {};
    var waMsg = "السلام عليكم ورحمة الله،\nمرفق فاتورة غراس الأدب لشهر " + (inv.month || "") + ".\nالمطلوب دفعه: " + fmt(Math.max(sm.due, 0)) + " " + (inv.currency || "جنيه") +
      "\n\nطرق الدفع (باسم عمر شرف):\n- إنستاباي: " + INSTAPAY_URL + "\n- فودافون كاش: " + VODAFONE_NUM;
    var waUrl = "https://wa.me/" + String(inv.waPhone || "").replace(/\D/g, "") + "?text=" + encodeURIComponent(waMsg);
    function done(txt) { btn.innerHTML = txt; setTimeout(function () { btn.innerHTML = oldText; }, 4500); }
    function openWa() { var w = window.open(waUrl, "_blank"); if (!w) location.href = waUrl; }
    btn.innerHTML = "⏳ جاري تجهيز الصورة…";
    // الصورة تُسلَّم للحافظة كوعد (Promise) داخل نفس نقرة المستخدم، فيقبلها سفاري وكروم على الموبايل أيضًا
    var blobP = gaLib("html2canvas").then(function () { return html2canvas(card, { scale: 2, useCORS: true, backgroundColor: "#ffffff" }); }).then(function (canvas) {
      return new Promise(function (res, rej) { canvas.toBlob(function (b) { b ? res(b) : rej(new Error("تعذّر إنشاء الصورة")); }, "image/png"); });
    });
    var clipP = null;
    if (navigator.clipboard && window.ClipboardItem) {
      try { clipP = navigator.clipboard.write([new ClipboardItem({ "image/png": blobP })]); } catch (err) { clipP = null; }
    }
    try {
      var blob = await blobP;
      var file = new File([blob], "فاتورة - " + inv.name + " - " + (inv.month || "") + ".png", { type: "image/png" });
      var copied = false;
      if (clipP) { try { await clipP; copied = true; } catch (err) { copied = false; } }
      if (copied) {
        openWa();
        return done("✅ نُسخت الصورة: الصقها في المحادثة");
      }
      // لم ينجح النسخ: على الموبايل قائمة المشاركة (صورة ونص)، وإلا تُحفظ الصورة وتُفتح المحادثة
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: waMsg });
          return done("✅ تمت المشاركة");
        } catch (err) {
          if (err && err.name === "AbortError") return done(oldText);
        }
      }
      try { await gaLib("filesaver"); saveAs(blob, file.name); } catch (err) { warnQuiet("saveAs", err); }
      openWa();
      done("⚠ لم تُنسخ الصورة، فحُفظت في جهازك. أرفقها من المعرض");
    } catch (e) {
      gaAlert("تعذّر تجهيز الصورة: " + e.message);
      btn.innerHTML = oldText;
    }
  };

  // حفظ الفاتورة الفردية كصورة PNG
  window.downloadCardImg = async function (idx, btn) {
    var inv = currentInvoicesLoaded[idx];
    if (!inv) return;
    var card = $("invCard_" + idx);
    var oldText = btn.innerHTML;
    btn.innerHTML = "⏳ جاري التجهيز…";
    try {
      await gaLib("html2canvas", "filesaver");
      var canvas = await html2canvas(card, { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
      canvas.toBlob(function (blob) {
        if (typeof saveAs !== "undefined") {
          saveAs(blob, "فاتورة - " + inv.name + " - " + (inv.month || "") + ".png");
        }
        btn.innerHTML = oldText;
      });
    } catch (e) {
      btn.innerHTML = oldText;
    }
  };

  // تحميل كل الفواتير المحددة في ملف مضغوط ZIP
  var invZipBulkBtn = $("invZipBulk");
  if (invZipBulkBtn) invZipBulkBtn.addEventListener("click", async function () {
    var codes = [];
    document.querySelectorAll(".inv-chk:checked").forEach(function (c) { codes.push(c.getAttribute("data-code")); });
    if (!codes.length) return showMsg("⚠ حدّد أسرة واحدة على الأقل للتحميل.", false);

    var btn = invZipBulkBtn;
    var oldText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = "⏳ جلب الفواتير…";

    try {
      var r = await api("invoiceData", { families: codes, isNext: invIsNextMode });
      var invoices = roundInvUp(r.invoices || []);
      if (!invoices.length) throw new Error("لا توجد فواتير لتنزيلها");

      await gaLib("jszip", "filesaver", "html2canvas", "qrcode");
      var zip = new JSZip();
      var temp = document.createElement("div");
      temp.style.position = "fixed"; temp.style.left = "-9999px"; temp.style.top = "0";
      document.body.appendChild(temp);

      for (var i = 0; i < invoices.length; i++) {
        var inv = invoices[i];
        btn.innerHTML = "⏳ تجهيز صورة (" + (i + 1) + "/" + invoices.length + ")…";
        temp.innerHTML = buildInvoiceCard(inv, "zip_" + i);
        await generateInvQRs("zip_" + i);

        var cardEl = temp.querySelector(".inv-card");
        var canvas = await html2canvas(cardEl, { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
        var blob = await new Promise(function (resolve) { canvas.toBlob(resolve, "image/png"); });
        var safeName = (inv.name || inv.code).replace(/[/\\?%*:|"<>]/g, "_");
        zip.file("فاتورة - " + safeName + " - " + (inv.month || "") + ".png", blob);
      }

      document.body.removeChild(temp);
      btn.innerHTML = "⏳ ضغط ملفات ZIP…";
      var zipContent = await zip.generateAsync({ type: "blob" });
      saveAs(zipContent, "فواتير_غراس_الأدب_" + (r.month || "شهر") + ".zip");
      btn.innerHTML = oldText;
      btn.disabled = false;
      showMsg("✅ تم تنزيل ملف ZIP بنجاح!", true);
    } catch (e) {
      gaAlert("خطأ أثناء إنشاء ملف ZIP: " + e.message);
      btn.innerHTML = oldText;
      btn.disabled = false;
    }
  });

  /* ---------------- طباعة الفاتورة ---------------- */
  window.printInvCard = function printInvCard(btn) {
    var card = btn.closest(".inv-card");
    if (!card) return;
    // جمع كل الـ CSS
    var css = "";
    Array.from(document.styleSheets).forEach(function(sheet) {
      try { Array.from(sheet.cssRules || []).forEach(function(r){ css += r.cssText + "\n"; }); } catch(e) {}
    });
    // نسخة من الكارد بدون فوتر
    var clone = card.cloneNode(true);
    var foot = clone.querySelector(".inv-card-foot");
    if (foot) foot.remove();
    // iframe مخفي في نفس الصفحة (لا popup blocker)
    var old = document.getElementById("__inv_print_frame");
    if (old) old.remove();
    var iframe = document.createElement("iframe");
    iframe.id = "__inv_print_frame";
    iframe.style.cssText = "position:fixed;top:-9999px;left:-9999px;width:720px;height:900px;border:0;visibility:hidden;";
    document.body.appendChild(iframe);
    var doc = iframe.contentDocument || iframe.contentWindow.document;
    doc.open();
    doc.write(
      '<!DOCTYPE html><html lang="ar" dir="rtl"><head>' +
      '<meta charset="utf-8">' +
      '<style>' + css + '</style>' +
      '<style>' +
      'body{margin:0;padding:24px;background:#fff;}' +
      '.inv-card{max-width:100%!important;box-shadow:none!important;margin:0!important;}' +
      '@page{margin:10mm; size: A4;}' +
      '</style>' +
      '</head><body>' + clone.outerHTML + '</body></html>'
    );
    doc.close();
    setTimeout(function() {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    }, 300);
  }

    /* ---------- أقسام فرعية داخل التبويبات الإدارية (شريط صغير في أعلى كل تبويب) ---------- */
  ;(function buildAdminSubs() {
    var cs = $("crsCard"), ms = $("aMoneySec");
    var xc = $("xCard"), ss = $("aSalSec"); if (xc && ss && xc.parentNode !== ss) ss.appendChild(xc);
    if (cs && ms) ms.appendChild(cs);   // رسوم الدورات تحت «المالية» لا «الرواتب»
    function grp(k, label, ids, load) { var g = { k: k, label: label, ids: ids.filter(function (i) { return $(i); }) }; if (load) g.load = load; return g; }
    function secId(inner, id) { var e = $(inner), sec = e && e.closest("section"); if (sec && !sec.id) sec.id = id; return id; }
    subTabs("aMoneySec", [grp("sum", "الملخص", ["mSumBox"]), grp("late", "التحصيل والمتأخرون", ["crCard"]), grp("ledger", "فحص سجل المدفوعات", ["lgCard"]), grp("crs", "رسوم الدورات", ["crsCard"])], "sum");
    subTabs("aSalSec", [grp("t", "المعلمون", ["sTeachBox"]), grp("s", "الموظفون والمصروفات", ["xCard"])], "t");
    subTabs("aStatSec", [grp("k", "المؤشرات", ["sKpis"]), grp("t", "جدول المعلمين", ["sTblBox"])], "k");
    if ($("accList")) subTabs("aAcc", [grp("a", "الحسابات", [secId("accList", "accSecA")]), grp("p", "صلاحيات المناصب", [secId("permBox", "accSecP")]), grp("l", "سجل التعديلات", [(function () { var p = $("accSecP"), n = p && p.nextElementSibling; if (n && !n.id) n.id = "accSecL"; return n ? n.id : ""; })()])], "a");
    if ($("reqPend")) subTabs("aReq", [grp("p", "بانتظار الرد", [secId("reqPend", "reqSecP")]), grp("d", "رُدّ عليها", [secId("reqDone", "reqSecD")])], "p");
  })();

  // «الحالة والفحص» و«تسجيل ونقل»: تنبيه بأن إجراءات الطالب متاحة أيضًا من صفحته (ما زالت هنا كما هي)
  ;(function studentPageHints() {
    var html = '<div class="note pf-hint" style="margin:0 0 8px">💡 إيقاف الطالب ونقله وتعديل باقته وتغيير درسه متاحة أيضًا من <b>صفحة الطالب</b>: ابحث عنه في خانة البحث العلوية أو اضغط اسمه في أي قائمة.</div>';
    ["aZ", "aStu"].forEach(function (id) { var sec = $(id) && $(id).querySelector("section.card"); if (sec) sec.insertAdjacentHTML("afterbegin", html); });
  })();

/* ---------------- البدء ---------------- */
  takeTokenFromUrl();
  if (!window.PORTAL_DEMO && (!window.PORTAL_API || window.PORTAL_API.indexOf("http") !== 0)) {
    $("loading").hidden = true; $("gate").hidden = false;
    $("gateText").textContent = "البوابة قيد الإعداد. يرجى المحاولة لاحقًا.";
  } else if (window.PORTAL_LOGIN && !window.PORTAL_DEMO && (!getToken() || /[?&]set=/.test(location.search))) {
    showLogin();   // البورتال الجديد: الدخول بالبريد وكلمة السر
  } else if (!getToken() && !window.PORTAL_DEMO) {
    $("loading").hidden = true; $("gate").hidden = false;
  } else {
    load("");
  }
})();
