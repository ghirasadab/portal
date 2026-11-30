/* لوحة القياس: تُحمَّل عند الحاجة فقط (من app.js) ولا تؤثر على المستخدمين العاديين.
   تُفتح بالنقر على شارة «قياس» أو Ctrl+Alt+P. تُفعَّل الشارة بفتح ?perf=1 */
(function () {
  "use strict";
  var P = window.gaPerf;
  if (!P) return;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function pct(a, p) { a = a.filter(function (x) { return typeof x === "number" && isFinite(x); }).sort(function (x, y) { return x - y; }); if (!a.length) return null; return a[Math.min(a.length - 1, Math.floor(p * a.length))]; }
  function f(x) { return x == null ? "—" : x >= 1000 ? (Math.round(x / 100) / 10) + "ث" : Math.round(x) + "م"; }
  var host = null, pingRows = [], build = null, hostInfo = "";

  function groups() {
    var g = {};
    P.recs.forEach(function (r) { if (r.o !== "left") (g[r.a] = g[r.a] || []).push(r); });
    return Object.keys(g).map(function (a) {
      var rs = g[a], col = function (k) { return rs.map(function (r) { return r[k]; }); };
      return { a: a, n: rs.length, to: rs.filter(function (r) { return r.o === "to"; }).length, bad: rs.filter(function (r) { return r.o === "err" || r.o === "net"; }).length,
        q50: pct(col("q"), .5), q90: pct(col("q"), .9), b50: pct(col("b"), .5), b90: pct(col("b"), .9), s50: pct(col("s"), .5), s90: pct(col("s"), .9),
        tmos: tmoText(rs), gap50: pct(col("gap"), .5), j50: pct(col("j"), .5),
        authMiss: rs.filter(function (r) { return r.ac === "miss" || r.ap === "link-miss"; }).length, authN: rs.filter(function (r) { return r.ap; }).length,
        icHit: rs.filter(function (r) { return r.ic === "hit"; }).length, icN: rs.filter(function (r) { return r.ic; }).length };
    }).sort(function (x, y) { return y.n - x.n; });
  }

  // مهلات المحاولات التي انتهت بمهلة فعلًا، كما سجّلتها كل محاولة (لا قيمة واحدة للإجراء كله)
  function tmoText(rs) {
    var m = {}, k;
    rs.forEach(function (r) { if (r.o === "to") { k = r.tmo ? Math.round(r.tmo / 1000) + "ث" : "؟"; m[k] = (m[k] || 0) + 1; } });
    var a = Object.keys(m).map(function (x) { return x + "×" + m[x]; });
    return a.length ? a.join("، ") : "—";
  }
  var OUT = { ok: "نجح", to: "مهلة", net: "انقطاع", err: "خطأ خادم" };
  function callsText() {
    var cs = (P.calls || []).slice(-60);
    if (!cs.length) return "لا استدعاءات مسجلة بعد.";
    return cs.map(function (c) {
      var ats = P.recs.filter(function (r) { return c.rid && r.rid && r.rid.replace(/\.\d+$/, "") === c.rid.replace(/\.\d+$/, ""); }).map(function (r) { return "#" + r.at + " " + (OUT[r.o] || r.o) + " " + f(r.b) + (r.o === "to" && r.tmo ? " (مهلة " + Math.round(r.tmo / 1000) + "ث)" : "") + (r.s != null ? " خادم " + f(r.s) : ""); });
      return new Date(c.t).toLocaleTimeString("ar-EG") + " | " + c.a + (c.fg ? " [نقرة]" : "") + " | النتيجة النهائية: " + (OUT[c.fin] || c.fin) + " | من دخول الطابور: " + f(c.tot) + " (طابور " + f(c.q) + ") | المحاولات: " + (ats.length ? ats.join("، ") : c.at);
    }).join("\n");
  }
  // الجدول المطلوب: لكل شبكة وإجراء، زمن الاستدعاء كاملًا (من دخول الطابور حتى النهاية بعد الإعادات) ونسبة الفشل بعد الإعادة،
  // بجانب زمن المحاولات الناجحة وحدها ونسبة فشل المحاولة الأولى.
  function statsText() {
    var cs = P.calls || [], key = {}, L = [];
    cs.forEach(function (c) { var k = (c.nw || "—") + " | " + c.a; (key[k] = key[k] || []).push(c); });
    Object.keys(key).sort().forEach(function (k) {
      var arr = key[k], nw = k.split(" | ")[0], a = k.split(" | ")[1];
      var okc = arr.filter(function (c) { return c.fin === "ok"; });
      var at = P.recs.filter(function (r) { return r.a === a && (r.nw || "—") === nw && r.o !== "left"; });
      var first = at.filter(function (r) { return r.at === 1; }), firstBad = first.filter(function (r) { return r.o !== "ok"; }).length;
      var okAt = at.filter(function (r) { return r.o === "ok"; }).map(function (r) { return r.b; });
      var allT = arr.map(function (c) { return c.tot; }), bad = arr.length - okc.length;
      L.push(k + " | استدعاءات " + arr.length + " | الزمن كاملًا p50/p90: " + f(pct(allT, .5)) + "/" + f(pct(allT, .9)) + " | الناجحة وحدها: " + f(pct(okc.map(function (c) { return c.tot; }), .5)) + "/" + f(pct(okc.map(function (c) { return c.tot; }), .9)) +
        " | فشل بعد الإعادة: " + bad + "/" + arr.length + " (" + (100 * bad / arr.length).toFixed(0) + "%) | فشل المحاولة الأولى: " + firstBad + "/" + first.length + " (" + (first.length ? (100 * firstBad / first.length).toFixed(0) : 0) + "%) | زمن المحاولة الناجحة p50/p90: " + f(pct(okAt, .5)) + "/" + f(pct(okAt, .9)));
    });
    var left = P.recs.filter(function (r) { return r.o === "left"; }).length;
    if (left) L.push("محاولات قُطعت بإغلاق الصفحة أو إعادة تحميلها (لا تُعدّ مهلات): " + left);
    return L.length ? L.join("\n") : "لا استدعاءات مسجلة بعد.";
  }
  var rounding = false;
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function runRound() {
    if (rounding) return Promise.resolve();
    rounding = true;
    var seq = [], i;
    for (i = 0; i < 10; i++) seq.push("ping");
    for (i = 0; i < 5; i++) seq.push("invoiceList");
    var p = Promise.resolve();
    seq.forEach(function (a) { p = p.then(function () { return window.gaApi(a, {}).then(function (res) { if (a === "ping" && res && res.build) build = res; }, function () {}); }).then(function () { return sleep(1500); }); });
    return p.then(ridCheck).then(function () { rounding = false; }, function () { rounding = false; });
  }
  function pending() {
    var now = Date.now();
    return Object.keys(P.pend || {}).map(function (k) { var r = P.pend[k]; return { a: r.a, s: r.s, wait: now - r.t, run: r.t2 ? now - r.t2 : 0, at: r.at || 1, ta: r.ta ? now - r.ta : 0, fg: r.fg }; });
  }
  function pendText() {
    var a = pending();
    return a.length ? a.map(function (r) { return r.a + (r.fg ? " [نقرة]" : "") + (r.s === "q" ? " (ينتظر في الطابور " + f(r.wait) + ")" : " (المحاولة " + r.at + "، تعمل منذ " + f(r.ta || r.run || r.wait) + "، المجموع " + f(r.wait) + ")"); }).join("، ") : "لا شيء";
  }

  function recVer() {
    var m = {}; P.recs.forEach(function (r) { if (r.v) m[r.v] = 1; });
    return Object.keys(m).join("، ");
  }
  function report() {
    var c = P.cnt, L = [];
    L.push("تقرير قياس بوابة غراس — " + new Date().toLocaleString("ar-EG"));
    L.push("الصفحة: " + location.origin + location.pathname + " | الواجهة تُخدَّم من: " + (hostInfo || "لم يُفحص"));
    L.push("الخادم المستعمل: " + (P.api ? "اختبار " + P.api.slice(-14) : "الأساسي") + " | الإصدار: " + "واجهة " + (P.cv || "؟") + " | خادم " + (build ? build.build + " (كاش الفتح: " + build.initCache + "، الدور: " + build.role + ")" : "لم يُفحص — اضغط ping ×5") + (recVer() ? " | إصدار الخادم في السجلات: " + recVer() : ""));
    L.push("الجهاز: " + navigator.userAgent.slice(0, 90) + " | الشبكة: " + ((navigator.connection && (navigator.connection.effectiveType + " rtt=" + navigator.connection.rtt)) || "؟"));
    L.push("منذ " + c.since + ": إجمالي المحاولات " + c.n + "، مهلات " + c.to + " (" + (c.n ? (100 * c.to / c.n).toFixed(1) : 0) + "%)، انقطاع " + c.net + "، أخطاء خادم " + c.err);
    L.push("المسار: " + (P.px ? "عبر وسيط Cloudflare (/gas)" : "مباشر إلى Apps Script") + " | الشبكة الموسومة: " + (P.nw || "غير مسماة") + " | الهدف: " + (P.api ? "اختبار …" + P.api.slice(-14) : "الأساسي"));
    L.push("طلبات جارية وقت التقرير: " + pendText());
    if (ridRows) { L.push("فحص المحاولات الضائعة مع الخادم:"); L.push(ridText()); }
    L.push("");
    L.push("الإجراء | عدد | مهلات | مهلة كل محاولة منتهية | انتظار الطابور p50/p90 | زمن المتصفح p50/p90 | زمن doPost p50/p90 | الفرق p50 | تحليل الرد p50 | مصادقة بلا كاش | كاش الفتح");
    groups().forEach(function (g) {
      L.push([g.a, g.n, g.to, g.tmos, f(g.q50) + "/" + f(g.q90), f(g.b50) + "/" + f(g.b90), f(g.s50) + "/" + f(g.s90), f(g.gap50), f(g.j50), g.authMiss + "/" + g.authN, g.icN ? g.icHit + "/" + g.icN + " إصابة" : "—"].join(" | "));
    });
    if (pingRows.length) {
      L.push(""); L.push("ping (طلب خفيف بنفس الحساب): المتصفح | doPost | المصادقة | مسار المصادقة | كاش الحساب | قراءات المعلمين");
      pingRows.forEach(function (r, i) { L.push((i + 1) + ") " + f(r.b) + " | " + f(r.s) + " | " + f(r.sa) + " | " + (r.ap || "—") + " | " + (r.ac || "—") + " | " + (r.tr == null ? "—" : r.tr)); });
    }
    L.push(""); L.push("زمن الاستدعاء كاملًا ونسبة الفشل بعد الإعادة (حسب الشبكة والإجراء):"); L.push(statsText());
    L.push(""); L.push("النتيجة النهائية لكل استدعاء (بعد كل المحاولات):"); L.push(callsText());
    if ((P.marks || []).length) {
      L.push(""); L.push("علامات الواجهة (ms من بدء تحميل الصفحة؛ sched-cache: ظهور الجدول من الكاش، sched-server: من الخادم، tstats/talerts: البطاقات والتنبيهات، save: زمن الحفظ ونتيجته):");
      P.marks.slice(-40).forEach(function (m) { L.push(new Date(m.t).toLocaleTimeString("ar-EG") + " | " + m.k + " | " + f(m.ms) + (m.age != null ? " | عمر الكاش " + f(m.age) : "") + (m.o ? " | " + m.o : "") + (m.k === "save" ? " | زمن الحفظ " + f(m.ms) : "") + " | " + (m.nw || "")); });
    }
    L.push(""); L.push("السجل الخام (آخر 120):"); L.push(JSON.stringify(P.recs.slice(-120)));
    return L.join("\n");
  }

  function hostCheck() {
    return fetch(location.pathname, { method: "HEAD", cache: "no-store" }).then(function (r) {
      var h = function (k) { return r.headers.get(k) || ""; };
      var who = h("cf-ray") ? "Cloudflare" + (h("cf-cache-status") ? " (كاش " + h("cf-cache-status") + ")" : "") : h("x-github-request-id") ? "GitHub Pages" : (h("server") || "غير معروف");
      if (h("cf-ray") && /github/i.test(h("server") + h("via"))) who += " أمام GitHub";
      hostInfo = who + (h("server") ? " | server=" + h("server") : "");
    }).catch(function () { hostInfo = "تعذّر الفحص"; });
  }

  function runPing(n) {
    pingRows = [];
    var i = 0, post = window.gaApi;
    function one() {
      if (i >= n) return Promise.resolve();
      i++;
      return post("ping", {}).then(function (res) {
        var last = P.recs[P.recs.length - 1] || {}; pingRows.push(last);
        if (res && res.build) build = res;
      }, function (e) { pingRows.push({ b: null, n: String(e && e.message || e) }); build = build || { build: "غير مدعوم (الخادم المنشور لا يحتوي ping)", initCache: "؟", role: "؟" }; }).then(one);
    }
    return one();
  }

  var ridRows = null;
  function ridCheck() {
    var lost = P.recs.filter(function (r) { return r.rid && (r.o === "to" || r.o === "net"); }).slice(-40);
    if (!lost.length) { ridRows = []; return Promise.resolve(); }
    return window.gaApi("ridCheck", { rids: lost.map(function (r) { return r.rid; }) }).then(function (res) {
      ridRows = lost.map(function (r) { var s = res.seen && res.seen[r.rid]; return { rid: r.rid, a: r.a, at: r.at, b: r.b, o: r.o, tmo: r.tmo, seen: !!s, ms: s ? s.ms : null, tin: s ? s.t : null, tout: s ? s.t2 : null, sv: s ? s.b : null }; });
    }, function (e) { ridRows = [{ err: String(e && e.message || e) }]; });
  }
  function ridText() {
    if (!ridRows) return "";
    if (!ridRows.length) return "لا محاولات ضائعة مسجلة.";
    if (ridRows[0].err) return "تعذّر الفحص (الخادم لا يدعم ridCheck بعد؟): " + ridRows[0].err;
    return ridRows.map(function (r) { return r.a + " #" + r.at + " (" + r.rid + ") " + (OUT[r.o] || r.o) + (r.tmo ? " بعد " + Math.round(r.tmo / 1000) + "ث" : "") + ": " + (r.seen ? "دخل الخادم " + new Date(r.tin).toLocaleTimeString("ar-EG") + (r.ms == null ? " ولم يخرج" : " وخرج " + new Date(r.tout).toLocaleTimeString("ar-EG") + " (نُفّذ في " + f(r.ms) + ") والرد لم يصل") + (r.sv ? " [" + r.sv + "]" : "") : "لم يصل الخادم أصلًا"); }).join("\n");
  }
  function render() {
    var d = $("gaPerfP"); if (!d) return;
    var c = P.cnt, gs = groups();
    var rows = gs.map(function (g) { return "<tr><td>" + esc(g.a) + "</td><td>" + g.n + "</td><td>" + g.to + "</td><td>" + esc(g.tmos) + "</td><td>" + f(g.q50) + "/" + f(g.q90) + "</td><td>" + f(g.b50) + "/" + f(g.b90) + "</td><td>" + f(g.s50) + "/" + f(g.s90) + "</td><td>" + f(g.gap50) + "</td></tr>"; }).join("");
    d.innerHTML = '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b>لوحة القياس</b><button data-a="x" style="margin-inline-start:auto">إغلاق</button></div>' +
      '<div style="margin:8px 0;font-size:12.5px">الخادم: <b>' + (P.api ? "اختبار …" + esc(P.api.slice(-14)) : "الأساسي") + "</b> · الإصدار: <b>" + esc(build ? build.build : "لم يُفحص") + "</b> · كاش الفتح: <b>" + esc(build ? build.initCache : "؟") + "</b><br>الواجهة من: <b>" + esc(hostInfo || "…") + "</b><br>المحاولات: <b>" + c.n + "</b> · مهلات: <b>" + c.to + "</b> (" + (c.n ? (100 * c.to / c.n).toFixed(1) : 0) + "%) · انقطاع: " + c.net + " · أخطاء: " + c.err + "</div>" +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0"><input id="gaPerfNw" placeholder="اسم الشبكة (مثل: واي فاي البيت)" value="' + esc(P.nw || "") + '" style="flex:1;min-width:150px"><button data-a="round">جولة نظيفة (ping×10 + فواتير×5)</button><button data-a="ping">ping ×5</button><button data-a="rid">فحص الطلبات الضائعة</button><button data-a="rep">تقرير للنسخ</button><button data-a="px">' + (P.px ? "إيقاف الوسيط" : "تشغيل الوسيط") + '</button><button data-a="api">عنوان خادم الاختبار</button><button data-a="reset">تصفير</button><button data-a="off">إيقاف القياس</button></div>' +
      '<div style="border:1px dashed #b3261e;border-radius:8px;padding:6px 8px;margin:6px 0"><b>المراقبة الليلية</b> (ping مباشر + عبر /gas كل دقيقة، مهلة واحدة بلا إعادة)<div id="gaPerfMon" style="font-size:12.5px;margin:4px 0">' + monStatus() + '</div><div style="display:flex;gap:6px;flex-wrap:wrap"><button data-a="mstart">' + (st.on ? "ابدأ من جديد (يمسح سجل المراقبة)" : "ابدأ المراقبة (سجل نظيف)") + '</button><button data-a="mstop">أوقف المراقبة</button><button data-a="mrep">تقرير المراقبة</button></div></div>' +
      '<div style="font-size:12.5px;margin:4px 0">قيد التنفيذ الآن: <b>' + esc(pendText()) + '</b> <button data-a="ref">تحديث</button></div><div style="overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:12px" border="1" cellpadding="3"><tr><th>الإجراء</th><th>عدد</th><th>مهلات</th><th>مهلة كل محاولة</th><th>طابور</th><th>متصفح</th><th>doPost</th><th>الفرق</th></tr>' + rows + "</table></div>" +
      '<textarea id="gaPerfT" readonly style="width:100%;height:140px;margin-top:8px;font:11px monospace;direction:ltr" hidden></textarea>';
  }


  /* ===== المراقبة الليلية (mon1): زوج ping كل دقيقة، واحد مباشر وواحد عبر /gas، مهلة واحدة وبلا إعادة،
     بمعزل عن طابور البوابة ومحاولاتها، ويُحفظ سجلها على الجهاز بمعزل عن سجل القياس الأساسي ===== */
  var MON_V = "mon1", MK = "ga-perf-mon", MS = "ga-perf-mon-st";
  var MON_EVERY = 60000, MON_GAP = 1500, MON_TMO = 12000, MON_LATE = 90000, MON_MAX = 2500;
  var mon = { run: false, timer: null, hb: null, next: 0, wl: null, confirmAt: 0 }, M = { probes: [], gaps: [], t0: null }, st = { on: 0, i: 0 }, monRids = null;
  function lsg(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lss(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function monLoad() { try { M = JSON.parse(lsg(MK) || "null") || M; } catch (e) {} M.probes = M.probes || []; M.gaps = M.gaps || []; try { st = JSON.parse(lsg(MS) || "null") || st; } catch (e) {} }
  function monSave() { if (M.probes.length > MON_MAX) M.probes = M.probes.slice(-MON_MAX); lss(MK, JSON.stringify(M)); lss(MS, JSON.stringify(st)); }
  function tm(iso) { return new Date(iso).toLocaleTimeString("ar-EG"); }
  function monProbe(k, pair, ord, lt) {
    var target = P.api || window.PORTAL_API;
    var url = k === "x" ? "/gas?u=" + encodeURIComponent(target) : target;
    var rid = "mon-" + Date.now().toString(36) + "-" + pair + k, tok = "";
    try { tok = localStorage.getItem("ga-portal-token") || ""; } catch (e) {}
    var rec = { p: pair, k: k, ord: ord, ts: new Date().toISOString(), rid: rid, vis: document.visibilityState === "visible" ? 1 : 0, lt: lt || 0 };
    var t0 = Date.now(), ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, MON_TMO);
    return fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "ping", token: tok, perf: 1, rid: rid }), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        rec.h = Date.now() - t0;
        if (k === "x") { rec.pp = r.headers.get("x-gas-post"); rec.pe = r.headers.get("x-gas-echo"); rec.pa = r.headers.get("x-gas-ea"); if (r.status === 504) rec.x504 = 1; }
        return r.json();
      })
      .then(function (res) {
        clearTimeout(timer); rec.b = Date.now() - t0;
        if (res && res._m) { rec.s = res._m.ms; rec.v = res._m.build; }
        rec.o = rec.x504 ? "x504" : res && res.ok ? "ok" : "err";
        if (rec.o !== "ok") rec.e = String(res && res.error || "").slice(0, 60);
      }, function (e) {
        clearTimeout(timer); rec.b = Date.now() - t0;
        rec.o = e && e.name === "AbortError" ? "to" : "net"; rec.e = String(e && e.message || e).slice(0, 60);
      })
      .then(function () { M.probes.push(rec); monSave(); return rec; });
  }
  function monPair(lt) {
    var i = ++st.i, first = i % 2 ? "d" : "x", second = first === "d" ? "x" : "d";
    var a = monProbe(first, i, 1, lt);
    var b = new Promise(function (r) { setTimeout(r, MON_GAP); }).then(function () { return monProbe(second, i, 2, lt); });
    return Promise.all([a, b]);
  }
  function monTick() {
    if (!mon.run) return;
    var now = Date.now(), late = Math.max(0, now - mon.next);
    if (late > MON_LATE) { M.gaps.push({ from: new Date(mon.next).toISOString(), to: new Date(now).toISOString(), why: "تأخر المؤقت (نام الجهاز أو جُمّد التبويب)" }); mon.next = now; late = 0; }
    monPair(late);
    mon.next += MON_EVERY;
    mon.timer = setTimeout(monTick, Math.max(1000, mon.next - Date.now()));
  }
  function monWake() { try { if (navigator.wakeLock && mon.run && document.visibilityState === "visible" && !(mon.wl && !mon.wl.released)) navigator.wakeLock.request("screen").then(function (l) { mon.wl = l; }, function () {}); } catch (e) {} }
  document.addEventListener("visibilitychange", function () { monWake(); });
  function monBeat() { st.hb = Date.now(); monSave(); }
  function monGo() {
    mon.run = true; mon.next = Date.now(); monWake();
    if (!mon.hb) mon.hb = setInterval(monBeat, 10000);
    monTick();
  }
  function monStart() {
    M = { probes: [], gaps: [], t0: new Date().toISOString() }; monRids = null;
    st = { on: 1, i: 0, start: new Date().toISOString(), hb: Date.now(), nw: P.nw || "", ver: MON_V }; monSave(); monGo();
  }
  function monResume() {
    monLoad(); if (mon.run || !st.on) return;
    var now = Date.now(); if (st.hb && now - st.hb > 90000) { M.gaps.push({ from: new Date(st.hb).toISOString(), to: new Date(now).toISOString(), why: "الصفحة أُغلقت أو أُعيد تحميلها أو نام الجهاز" }); }
    monSave(); monGo();
  }
  function monStop() { mon.run = false; clearTimeout(mon.timer); st.on = 0; st.stop = new Date().toISOString(); monSave(); try { if (mon.wl) mon.wl.release(); } catch (e) {} }
  function monStat(ps) {
    var ok = ps.filter(function (r) { return r.o === "ok"; });
    var c = function (o) { return ps.filter(function (r) { return r.o === o; }).length; };
    return { n: ps.length, ok: ok.length, to: c("to"), net: c("net"), err: c("err"), x504: c("x504"), b50: pct(ok.map(function (r) { return r.b; }), .5), b90: pct(ok.map(function (r) { return r.b; }), .9), s50: pct(ok.map(function (r) { return r.s; }), .5) };
  }
  function statLine(name, s) {
    return name + ": " + s.n + " محاولة | نجح " + s.ok + " (" + (s.n ? (100 * s.ok / s.n).toFixed(1) : 0) + "%) | مهلة " + s.to + " | انقطاع " + s.net + " | خطأ خادم " + s.err + (s.x504 ? " | 504 من الوسيط " + s.x504 : "") + " | زمن الناجحة p50/p90 " + f(s.b50) + "/" + f(s.b90) + " | doPost p50 " + f(s.s50);
  }
  function monPairs() {
    var m = {}; M.probes.forEach(function (r) { (m[r.p] = m[r.p] || {})[r.k] = r; });
    return Object.keys(m).map(function (p) { return { p: +p, d: m[p].d, x: m[p].x }; }).sort(function (a, b) { return a.p - b.p; });
  }
  function monStatus() {
    var ps = M.probes, last = ps[ps.length - 1], bad = ps.filter(function (r) { return r.o !== "ok"; }).length;
    var el = st.start ? Math.round(((st.on ? Date.now() : (Date.parse(st.stop) || Date.now())) - Date.parse(st.start)) / 60000) : 0;
    return (mon.run ? "<b style='color:#1b7f3b'>تعمل</b>" : "<b>متوقفة</b>") + " · منذ " + el + " دقيقة · أزواج: " + st.i + " · محاولات: " + ps.length + " · فاشلة: " + bad + " · فجوات: " + M.gaps.length +
      " · آخر محاولة: " + (last ? esc(tm(last.ts) + " " + (last.k === "d" ? "مباشر" : "وسيط") + " " + last.o + " " + f(last.b)) : "—") + " · منع نوم الشاشة: " + (mon.wl && !mon.wl.released ? "فعّال" : navigator.wakeLock ? "غير فعّال (يلزم أن يكون التبويب ظاهرًا)" : "غير مدعوم") + (document.visibilityState === "visible" ? "" : " · <b style='color:#b3261e'>التبويب مخفي</b>");
  }
  function monRidCheck() {
    var lost = M.probes.filter(function (r) { return r.o !== "ok"; }).slice(-40);
    if (!lost.length) { monRids = []; return Promise.resolve(); }
    return window.gaApi("ridCheck", { rids: lost.map(function (r) { return r.rid; }) }).then(function (res) {
      monRids = lost.map(function (r) { var s = res.seen && res.seen[r.rid]; return { r: r, seen: !!s, ms: s ? s.ms : null, tin: s ? s.t : null, tout: s ? s.t2 : null }; });
    }, function (e) { monRids = [{ err: String(e && e.message || e) }]; });
  }
  function monReport() {
    var L = [], ps = M.probes.slice().sort(function (a, b) { return a.ts < b.ts ? -1 : 1; }), D = ps.filter(function (r) { return r.k === "d"; }), X = ps.filter(function (r) { return r.k === "x"; });
    var pairs = monPairs(), full = pairs.filter(function (q) { return q.d && q.x; }), part = pairs.length - full.length;
    var bothOk = full.filter(function (q) { return q.d.o === "ok" && q.x.o === "ok"; }), dOnly = full.filter(function (q) { return q.d.o !== "ok" && q.x.o === "ok"; }), xOnly = full.filter(function (q) { return q.d.o === "ok" && q.x.o !== "ok"; }), both = full.filter(function (q) { return q.d.o !== "ok" && q.x.o !== "ok"; });
    var from = M.t0 || (ps[0] && ps[0].ts), to = st.on ? new Date().toISOString() : (st.stop || (ps.length && ps[ps.length - 1].ts));
    var mins = from && to ? Math.round((Date.parse(to) - Date.parse(from)) / 60000) : 0;
    L.push("تقرير المراقبة الليلية (" + MON_V + ") — " + new Date().toLocaleString("ar-EG"));
    L.push("المدة: من " + (from ? new Date(from).toLocaleString("ar-EG") : "—") + " إلى " + (to ? new Date(to).toLocaleString("ar-EG") : "—") + " (" + Math.floor(mins / 60) + " ساعة و" + (mins % 60) + " دقيقة) | الحالة: " + (mon.run ? "تعمل" : "متوقفة"));
    L.push("الصفحة: " + location.origin + location.pathname + " | واجهة " + (P.cv || "؟") + " | الهدف: " + (P.api ? "اختبار …" + P.api.slice(-14) : "الأساسي") + " | الشبكة الموسومة: " + (st.nw || P.nw || "غير مسماة") + " | الجهاز: " + navigator.userAgent.slice(0, 70));
    L.push("الإعداد: ping كل " + MON_EVERY / 1000 + " ث، الفاصل بين الاثنين " + MON_GAP + " م، مهلة واحدة " + MON_TMO / 1000 + " ث، بلا إعادة، والبادئ يتبدّل كل زوج");
    L.push("");
    L.push("الأزواج: مكتملة " + full.length + "، ناقصة " + part + " | الفجوات: " + M.gaps.length);
    L.push("نجح فيها الاثنان: " + bothOk.length + " | فشل المباشر وحده: " + dOnly.length + " | فشل الوسيط وحده: " + xOnly.length + " | فشل الاثنان: " + both.length);
    L.push(statLine("المباشر", monStat(D))); L.push(statLine("الوسيط", monStat(X)));
    var f1 = ps.filter(function (r) { return r.ord === 1; }), f2 = ps.filter(function (r) { return r.ord === 2; });
    var fr = function (a) { return a.length ? (100 * a.filter(function (r) { return r.o !== "ok"; }).length / a.length).toFixed(1) + "% من " + a.length : "—"; };
    L.push("أثر الترتيب: فشل المرسَل أولًا " + fr(f1) + " | فشل المرسَل ثانيًا " + fr(f2) + " | المخفي (التبويب غير ظاهر): " + ps.filter(function (r) { return !r.vis; }).length + " محاولة");
    var hrs = {}; full.forEach(function (q) { var h = new Date(q.d.ts).getHours(); var o = hrs[h] = hrs[h] || { n: 0, a: 0, d: 0, x: 0, b: 0 }; o.n++; if (q.d.o === "ok" && q.x.o === "ok") o.a++; else if (q.d.o !== "ok" && q.x.o === "ok") o.d++; else if (q.d.o === "ok") o.x++; else o.b++; });
    L.push(""); L.push("كل ساعة (الساعة | أزواج | الاثنان نجحا | المباشر وحده فشل | الوسيط وحده فشل | الاثنان فشلا):");
    Object.keys(hrs).sort(function (a, b) { return a - b; }).forEach(function (h) { var o = hrs[h]; L.push(String(h).padStart(2, "0") + ":00 | " + o.n + " | " + o.a + " | " + o.d + " | " + o.x + " | " + o.b); });
    L.push(""); L.push("الفجوات في القياس:");
    L.push(M.gaps.length ? M.gaps.map(function (g) { return "من " + new Date(g.from).toLocaleString("ar-EG") + " إلى " + new Date(g.to).toLocaleString("ar-EG") + " — " + g.why; }).join("\n") : "لا فجوات.");
    var badPairs = pairs.filter(function (q) { return (q.d && q.d.o !== "ok") || (q.x && q.x.o !== "ok"); });
    var one = function (r, n) { return r ? (n + " " + r.o + " " + f(r.b) + (r.s != null ? " خادم " + f(r.s) : "") + (r.pp ? " [وسيط " + r.pp + "/" + r.pe + "]" : "") + (r.e ? " (" + r.e + ")" : "")) : n + " —"; };
    L.push(""); L.push("كل زوج فيه فشل (" + badPairs.length + ") — وقت الإرسال | الزوج | البادئ | مباشر | وسيط:");
    L.push(badPairs.length ? badPairs.map(function (q) { var a = q.d || q.x; var firstK = q.d && q.x ? (q.d.ord === 1 ? "مباشر" : "وسيط") : "؟"; return tm(a.ts) + " | #" + q.p + " | " + firstK + " | " + one(q.d, "مباشر") + " | " + one(q.x, "وسيط") + ((q.d && q.d.lt > 5000) || (q.x && q.x.lt > 5000) ? " | مؤقت متأخر" : ""); }).join("\n") : "لا شيء.");
    if (monRids) {
      L.push(""); L.push("فحص الخادم للمحاولات الفاشلة (آخر 40):");
      if (monRids[0] && monRids[0].err) L.push("تعذّر الفحص: " + monRids[0].err);
      else if (!monRids.length) L.push("لا محاولات فاشلة.");
      else monRids.forEach(function (q) { var r = q.r; L.push(tm(r.ts) + " | " + (r.k === "d" ? "مباشر" : "وسيط") + " " + r.o + " (" + r.rid + "): " + (q.seen ? "دخل الخادم " + tm(q.tin) + (q.ms == null ? " ولم يخرج" : " وخرج " + tm(q.tout) + " (نُفّذ في " + f(q.ms) + ") والرد لم يصل") : "لم يصل الخادم أصلًا")); });
    } else { L.push(""); L.push("(لم يُفحص ما وصل الخادم من الفاشلة بعد: اضغط «تقرير المراقبة» مرة أخرى بعد نهاية الاختبار.)"); }
    L.push(""); L.push("السجل الخام للمحاولات الفاشلة (آخر 60):"); L.push(JSON.stringify(ps.filter(function (r) { return r.o !== "ok"; }).slice(-60)));
    return L.join("\n");
  }

  function open() {
    var old = $("gaPerfP"); if (old) { old.remove(); return; }
    var d = document.createElement("div"); d.id = "gaPerfP"; d.dir = "rtl";
    d.style.cssText = "position:fixed;inset:auto 10px 10px 10px;max-height:78vh;overflow:auto;z-index:100000;background:#fff;color:#222;border:2px solid #b3261e;border-radius:10px;padding:12px;font:13px/1.6 sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35)";
    document.body.appendChild(d);
    d.addEventListener("click", function (e) {
      var a = e.target.getAttribute && e.target.getAttribute("data-a"); if (!a) return;
      if (a === "x") d.remove();
      else if (a === "round") { var nwv = $("gaPerfNw"); P.setNw(nwv ? nwv.value.trim() : ""); e.target.disabled = true; e.target.textContent = "تعمل الجولة… لا تعيد تحميل الصفحة"; runRound().then(function () { render(); var t = $("gaPerfT"); if (t) { t.hidden = false; t.value = report(); } }); }
      else if (a === "ping") { e.target.disabled = true; e.target.textContent = "جارٍ…"; runPing(5).then(render); }
      else if (a === "rep") { var t = $("gaPerfT"); t.hidden = false; t.value = report(); t.focus(); t.select(); try { navigator.clipboard.writeText(t.value).catch(function () {}); } catch (x) {} }
      else if (a === "api") { var u = prompt("ألصق رابط نشر الاختبار (ينتهي بـ /exec). اتركه فارغًا للرجوع للأساسي:", P.api || ""); if (u !== null) { u = u.trim(); if (!u || /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)) { P.setApi(u); build = null; location.reload(); } else alert("الرابط غير صالح."); } }
      else if (a === "px") { P.setPx(!P.px); location.reload(); }
      else if (a === "mstart") {
        if (st.on && Date.now() - mon.confirmAt > 6000) { mon.confirmAt = Date.now(); e.target.textContent = "اضغط مرة ثانية للتأكيد (سيُمسح السجل الحالي)"; return; }
        var nw2 = $("gaPerfNw"); P.setNw(nw2 ? nw2.value.trim() : ""); if (mon.run) monStop(); monStart(); render();
      }
      else if (a === "mstop") { monStop(); render(); }
      else if (a === "mrep") { e.target.disabled = true; e.target.textContent = "جارٍ فحص الخادم…"; monRidCheck().then(function () { render(); var t = $("gaPerfT"); t.hidden = false; t.value = monReport(); t.focus(); t.select(); try { navigator.clipboard.writeText(t.value).catch(function () {}); } catch (x) {} }); }
      else if (a === "ref") render();
      else if (a === "rid") { e.target.disabled = true; e.target.textContent = "جارٍ الفحص…"; ridCheck().then(function () { render(); var t = $("gaPerfT"); t.hidden = false; t.value = ridText(); }); }
      else if (a === "reset") { P.reset(); render(); }
      else if (a === "off") { try { localStorage.removeItem("ga-perf-on"); } catch (x) {} location.reload(); }
    });
    monResume();
    render();
    hostCheck().then(render);
    var mt = setInterval(function () { var el = $("gaPerfMon"); if (!el) { clearInterval(mt); return; } el.innerHTML = monStatus(); }, 5000);
  }
  window.gaPerfPanel = open;
  document.addEventListener("keydown", function (e) { if (e.ctrlKey && e.altKey && (e.key === "p" || e.key === "P")) open(); });
})();
