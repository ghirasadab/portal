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
      '<div style="font-size:12.5px;margin:4px 0">قيد التنفيذ الآن: <b>' + esc(pendText()) + '</b> <button data-a="ref">تحديث</button></div><div style="overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:12px" border="1" cellpadding="3"><tr><th>الإجراء</th><th>عدد</th><th>مهلات</th><th>مهلة كل محاولة</th><th>طابور</th><th>متصفح</th><th>doPost</th><th>الفرق</th></tr>' + rows + "</table></div>" +
      '<textarea id="gaPerfT" readonly style="width:100%;height:140px;margin-top:8px;font:11px monospace;direction:ltr" hidden></textarea>';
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
      else if (a === "ref") render();
      else if (a === "rid") { e.target.disabled = true; e.target.textContent = "جارٍ الفحص…"; ridCheck().then(function () { render(); var t = $("gaPerfT"); t.hidden = false; t.value = ridText(); }); }
      else if (a === "reset") { P.reset(); render(); }
      else if (a === "off") { try { localStorage.removeItem("ga-perf-on"); } catch (x) {} location.reload(); }
    });
    render();
    hostCheck().then(render);
  }
  window.gaPerfPanel = open;
  document.addEventListener("keydown", function (e) { if (e.ctrlKey && e.altKey && (e.key === "p" || e.key === "P")) open(); });
})();
