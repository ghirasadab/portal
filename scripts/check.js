// فحص آلي بسيط للبوابة: بناء الجافاسكربت، وملفات الصفحات الموجودة، ثم فتح الوضع التجريبي دون أخطاء.
const fs = require("fs"), path = require("path"), http = require("http"), cp = require("child_process");
const root = path.join(__dirname, "..");
let bad = 0;
const fail = (m) => { console.error("✗ " + m); bad++; };
const ok = (m) => console.log("✓ " + m);

// 1) بناء كل ملفات الجافاسكربت
const js = ["app.js", "demo.js", "perf.js", "config.js", "next/shell.js", "next/keys.js"].filter((f) => fs.existsSync(path.join(root, f)));
for (const f of js) {
  try { cp.execFileSync(process.execPath, ["--check", path.join(root, f)], { stdio: "pipe" }); ok("syntax " + f); }
  catch (e) { fail("syntax " + f + "\n" + String(e.stderr || e.message).slice(0, 400)); }
}

// 2) كل ملف تشير إليه الصفحتان موجود
for (const page of ["index.html", "next/index.html"]) {
  const html = fs.readFileSync(path.join(root, page), "utf8");
  for (const m of html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"#?]+)(?:\?[^"]*)?"/g)) {
    const u = m[1];
    if (/^(https?:)?\/\//.test(u) || u.startsWith("data:")) continue;
    const f = u.startsWith("/") ? path.join(root, u) : path.join(root, path.dirname(page), u);
    if (!fs.existsSync(f)) fail(page + " يشير إلى ملف غير موجود: " + u);
  }
  ok("refs " + page);
}

// 2ب) لا نوافذ المتصفح الأصلية (confirm/alert/prompt) في البوابة؛ تُستعمل نوافذ غراس gaOk وgaAlert وgaCopyBox
{
  const src = fs.readFileSync(path.join(root, "app.js"), "utf8");
  const hit = src.split("\n").map((l, i) => [i + 1, l]).filter(([, l]) => /(^|[^\w.])(window\.)?(confirm|alert|prompt)\(/.test(l));
  if (hit.length) fail("app.js فيه نوافذ متصفح أصلية (سطر " + hit[0][0] + ")؛ استعمل gaOk/gaAlert/gaCopyBox"); else ok("لا نوافذ متصفح أصلية في app.js");
}

// 3) المكتبات الثقيلة لا تعود إلى الصفحة (تُحمَّل عند الحاجة من app.js)
for (const page of ["index.html", "next/index.html"]) {
  if (/src="\/?vendor\//.test(fs.readFileSync(path.join(root, page), "utf8"))) fail(page + ": مكتبة من vendor/ عادت إلى الصفحة مباشرة؛ حمّلها عبر gaLib في app.js");
}

// 4) فتح الوضع التجريبي دون أخطاء في الصفحة
async function smoke() {
  let chromium;
  try { chromium = require("playwright").chromium; } catch (e) { console.log("- تخطّي الفتح التجريبي (playwright غير مثبّت)"); return; }
  const mt = { ".html": "text/html;charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".json": "application/json" };
  const srv = http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split("?")[0]); if (u.endsWith("/")) u += "index.html";
    const f = path.join(root, u);
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": mt[path.extname(f)] || "application/octet-stream" }); r.end(d); });
  }).listen(0);
  const port = srv.address().port;
  const b = await chromium.launch();
  for (const mode of ["admin", "sub", "1"]) {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    const errs = [], vend = [];
    p.on("pageerror", (e) => errs.push(e.message));
    p.on("request", (r) => { if (r.url().includes("/vendor/")) vend.push(r.url()); });
    await p.goto(`http://localhost:${port}/?demo=${mode}`, { waitUntil: "networkidle" });
    await p.waitForTimeout(1200);
    if (errs.length) fail(`demo=${mode}: ${errs[0]}`); else ok(`demo=${mode} بلا أخطاء`);
    if (vend.length) fail(`demo=${mode}: حُمّلت مكتبات vendor عند الفتح`);
    if (mode === "admin") {
      const g = await p.evaluate(() => { const t = document.querySelector(".admin-tabs"); let head = null, orphan = 0, heads = 0; for (const e of t.children) { if (e.classList.contains("nav-grp")) { head = e; heads++; } else if (e.hasAttribute("data-atab") && !head) orphan++; } return { heads, orphan }; });
      if (g.heads < 5 || g.orphan) fail(`تبويبات المدير: ${g.heads} مجموعات و${g.orphan} تبويبًا بلا مجموعة`); else ok("تبويبات المدير في مجموعات بأسماء");
      // الرجوع والتقدّم والتحديث يعيدون المدير إلى مكانه
      const tab = () => p.evaluate(() => document.querySelector("[data-atab].on").dataset.atab);
      await p.click('[data-atab="invoices"]'); await p.click('[data-atab="evals"]'); await p.waitForTimeout(300);
      await p.goBack(); await p.waitForTimeout(400);
      const back = await tab(); await p.goForward(); await p.waitForTimeout(400);
      const fwd = await tab(); await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(1500);
      const rel = await tab();
      if (back !== "invoices" || fwd !== "evals" || rel !== "evals") fail(`التنقل: رجوع=${back} تقدّم=${fwd} تحديث=${rel}`); else ok("الرجوع والتقدّم والتحديث تحفظ المكان");
    }
    if (mode === "admin") {
      // نافذة التأكيد بتصميم غراس: الإلغاء لا يسجّل شيئًا، والتأكيد يكمل الفعل
      await p.click('[data-atab="invoices"]'); await p.waitForSelector(".inv-chk", { timeout: 8000 });
      await p.check(".inv-chk"); await p.click("#invSentMark");
      const shown = await p.waitForSelector("#gaDlg", { timeout: 3000 }).then(() => true, () => false);
      if (!shown) fail("نافذة التأكيد لم تظهر"); else {
        await p.click('#gaDlg [data-ga="0"]'); await p.waitForTimeout(200);
        const still = await p.$$eval(".inv-chk", (e) => e.length);
        await p.click("#invSentMark"); await p.waitForSelector("#gaDlg"); await p.click('#gaDlg [data-ga="1"]'); await p.waitForTimeout(600);
        const after = await p.$$eval(".inv-chk", (e) => e.length), dlg = await p.$("#gaDlg");
        if (dlg || after >= still) fail(`التأكيد لم يكمل الفعل (قبل=${still} بعد=${after})`); else ok("نافذة التأكيد: الإلغاء يوقف والتأكيد يكمل");
      }
    }
    await p.close();
  }
  // قاعدة المحاذاة (docs/ui-rules.md): في كل تبويب للمدير، لا يتجاوز زر أو حقل حدود الحاوية التي هو فيها، ولا تظهر مرورة أفقية
  for (const w of [420, 1200]) {
    const p = await b.newPage({ viewport: { width: w, height: 800 } });
    await p.goto(`http://localhost:${port}/next/?demo=admin`, { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
    const tabs = await p.$$eval(".portal-drawer [data-atab]", (e) => e.map((t) => t.getAttribute("data-atab")));
    const bad2 = [];
    for (const t of tabs) {
      await p.evaluate((t) => document.querySelector('[data-atab="' + t + '"]').click(), t); await p.waitForTimeout(450);
      const r = await p.evaluate(() => {
        const out = [];
        document.querySelectorAll("#adminView button, #adminView select, #adminView input").forEach((e) => {
          if (!e.offsetParent || e.type === "checkbox" || e.type === "radio" || e.closest(".portal-drawer, .gdlg, [hidden]")) return;
          const p = e.parentElement, r = e.getBoundingClientRect(), pr = p.getBoundingClientRect();
          if (r.width > 40 && (r.left < pr.left - 1 || r.right > pr.right + 1)) out.push((e.id || e.className || e.tagName).toString().slice(0, 30));
        });
        return out.slice(0, 3);
      });
      if (r.length) bad2.push(`${t}: ${r.join("، ")}`);
    }
    const sw = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (bad2.length || sw > 2) fail(`محاذاة (${w}px): ${bad2.join(" | ")}${sw > 2 ? " | مرورة أفقية " + sw : ""}`); else ok(`محاذاة كل التبويبات بعرض ${w}px`);
    await p.close();
  }
  await b.close(); srv.close();
}
smoke().then(() => { if (bad) { console.error(bad + " فحص فشل"); process.exit(1); } console.log("كل الفحوص نجحت"); }, (e) => { console.error(e); process.exit(1); });
