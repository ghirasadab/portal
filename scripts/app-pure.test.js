// اختبار دوال app.js الخالصة (التنسيق والتطبيع) دون تعديل app.js ودون متصفح:
// تُستخرج كل دالة من المصدر بمطابقة الأقواس ثم تُنفَّذ في معزل vm.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");

function grab(name) {
  const m = new RegExp("^  function " + name + "\\(", "m").exec(src);
  assert(m, "الدالة غير موجودة في app.js: " + name);
  let i = src.indexOf("{", m.index), depth = 0, q = null, esc = false;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (!q && c === "/" && src[j + 1] !== "/" && src[j + 1] !== "*" && /[(,=:[!&|?{;]/.test(src.slice(0, j).trimEnd().slice(-1))) {
      let cls = false; j++;
      for (; j < src.length; j++) { const d = src[j]; if (d === "\\") j++; else if (d === "[") cls = true; else if (d === "]") cls = false; else if (d === "/" && !cls) break; }
      continue;
    }
    if (q) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return src.slice(m.index, j + 1);
  }
  throw new Error("لم تُغلق الدالة: " + name);
}
const mon = /^  var MONTHS_AR = (\[.*?\]);/m.exec(src);
assert(mon, "MONTHS_AR غير موجودة");
const names = ["esc", "norm", "waNorm", "fmtDate", "prevMonthName", "sessionsWord", "pfDate", "pfAge", "fmtAge"];
const code = "var MONTHS_AR = " + mon[1] + ";\nvar PF_MONTHS = MONTHS_AR;\n" + names.map(grab).join("\n") +
  "\nthis.api = { " + names.join(", ") + " };";
const ctx = { Date, Math, String, Number, isNaN };
vm.createContext(ctx);
vm.runInContext(code, ctx);
const f = ctx.api;

let n = 0;
const t = (title, fn) => { fn(); n++; console.log("✓ " + title); };

t("esc يهرّب الرموز الخطرة ويتحمّل null", () => {
  assert.strictEqual(f.esc('<a href="x">&</a>'), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  assert.strictEqual(f.esc(null), ""); assert.strictEqual(f.esc(undefined), ""); assert.strictEqual(f.esc(5), "5");
});
t("norm يوحّد الهمزات والتاء المربوطة والياء والتشكيل والأرقام الهندية", () => {
  assert.strictEqual(f.norm("  أَحمد   إبراهيم "), "احمد ابراهيم");
  assert.strictEqual(f.norm("فاطمة"), "فاطمه");
  assert.strictEqual(f.norm("مصطفى"), "مصطفي");
  assert.strictEqual(f.norm("طالب ٣"), "طالب 3");
  assert.strictEqual(f.norm(null), "");
});
t("waNorm يحوّل 01xxxxxxxxx إلى 201xxxxxxxxx ويحذف 00 والفواصل", () => {
  assert.strictEqual(f.waNorm("01012345678"), "201012345678");
  assert.strictEqual(f.waNorm("٠١٠١٢٣٤٥٦٧٨"), "201012345678");
  assert.strictEqual(f.waNorm("0020 101 234 5678"), "201012345678");
  assert.strictEqual(f.waNorm("+966 50 123 4567"), "966501234567");
  assert.strictEqual(f.waNorm(""), "");
});
t("fmtDate يعرض يوم/شهر/سنة بلا أصفار", () => assert.strictEqual(f.fmtDate("2026-12-05"), "5/12/2026"));
t("prevMonthName يرجع الشهر السابق ويلتف حول يناير", () => {
  assert.strictEqual(f.prevMonthName("ديسمبر 2026"), "نوفمبر");
  assert.strictEqual(f.prevMonthName("يناير 2027"), "ديسمبر");
  assert.strictEqual(f.prevMonthName("غير معروف"), "الشهر السابق");
  assert.strictEqual(f.prevMonthName(""), "الشهر السابق");
});
t("sessionsWord يطابق العدد والمعدود", () => {
  assert.strictEqual(f.sessionsWord(1), "مجلس واحد");
  assert.strictEqual(f.sessionsWord(2), "مجلسان");
  assert.strictEqual(f.sessionsWord(3), "3 مجالس");
  assert.strictEqual(f.sessionsWord(10), "10 مجالس");
  assert.strictEqual(f.sessionsWord(11), "11 مجلسًا");
});
t("pfDate يكتب اسم الشهر ويتحمّل الفراغ والقيم الغريبة", () => {
  assert.strictEqual(f.pfDate("2026-12-05"), "5 ديسمبر 2026");
  assert.strictEqual(f.pfDate(""), "—");
  assert.strictEqual(f.pfDate("غير تاريخ"), "غير تاريخ");
});
t("pfAge يطابق السن والمعدود", () => {
  assert.strictEqual(f.pfAge("1"), "سنة واحدة");
  assert.strictEqual(f.pfAge("٢"), "سنتان");
  assert.strictEqual(f.pfAge("7"), "7 سنوات");
  assert.strictEqual(f.pfAge("12"), "12 سنة");
  assert.strictEqual(f.pfAge(""), "—");
  assert.strictEqual(f.pfAge("4 سنوات و8 شهور"), "4 سنوات و8 شهور");
});
t("fmtAge يعطي «الآن» و«قبل N دقيقة/ساعة/يومًا»", () => {
  const now = Date.now();
  assert(f.fmtAge(now).startsWith("الآن"));
  assert(f.fmtAge(now - 5 * 60000).startsWith("قبل 5 دقيقة"));
  assert(f.fmtAge(now - 3 * 3600000).startsWith("قبل 3 ساعة"));
  assert(f.fmtAge(now - 2 * 86400000).startsWith("قبل 2 يومًا"));
});
console.log("نجح " + n + " اختبارًا");
