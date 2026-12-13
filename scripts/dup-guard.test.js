// اختبار منطقي لمطابقة الطالب المكرر (DupGuard.gs) بلا شيت: يُحمَّل الملف في vm مع دوال Api.gs التي يحتاجها.
// التشغيل: node scripts/dup-guard.test.js <مسار DupGuard.gs>
const fs = require("fs"), vm = require("vm"), assert = require("assert");
const file = process.argv[2] || require("path").join(__dirname, "..", "deployment-patches", "DupGuard.gs");
const ctx = {};
vm.createContext(ctx);
vm.runInContext(`
function arabicDigitsToLatin_(s) { return String(s).replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); }); }
function normalizeText_(s) { if (s == null) return ""; return arabicDigitsToLatin_(String(s)).replace(/[ً-ٰٟ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/\\s+/g, "").toLowerCase(); }
function waNorm_(v) { var d = String(v == null ? "" : v).replace(/\\D/g, "").replace(/^00/, ""); return /^01\\d{9}$/.test(d) ? "2" + d : d; }
function nearWord_(a, b) {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  var i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  var l = a.length > b.length ? a : b, sh = a.length > b.length ? b : a;
  return l.slice(i + 1) === sh.slice(i);
}
` + fs.readFileSync(file, "utf8"), ctx);

const S = [
  { code: "ط.0340", name: "سلمى حسن مجدي\n6 سنوات", parent: "أ. فاطمة الشحات", fid: "س.0236", teachers: "أ. تقى شمس الدين", status: 1 },
  { code: "ط.0337", name: "سلمى أحمد\n4 سنوات و8 شهور", parent: "أ. عبير مجدي", fid: "س.0210", teachers: "أ. تقى شمس الدين", status: 1 },
  { code: "ط.0330", name: "مريم أحمد\n12 سنة", parent: "أ. عبير مجدي", fid: "س.0210", teachers: "أ. تسنيم شاهين", status: 1 },
  { code: "ط.0345", name: "عبد التواب\n24", parent: "أ. عمر شرف الدين", fid: "س.0107", teachers: "", status: 1 },
  { code: "ط.0100", name: "يوسف خالد", parent: "أ. منى علي", fid: "س.0050", teachers: "", status: 0 },
];
const phones = { "س.0236": "111485239" };
const codes = (q) => JSON.parse(JSON.stringify(ctx.dupMatch_(S, phones, q).map((d) => d.code)));
let n = 0;
const t = (title, fn) => { fn(); n++; console.log("✓ " + title); };

t("حالة 12/12: «سلمى مجد» في أسرة أ. فاطمة الشحات تطابق ط.0340", () => assert.deepStrictEqual(codes({ name: "سلمى مجد", parent: "أ. فاطمة الشحات" }), ["ط.0340"]));
t("بالكود (صفحة الأسرة)", () => assert.deepStrictEqual(codes({ name: "سلمى", parent: "", fid: "س.0236" }), ["ط.0340"]));
t("طلب الموقع: ولي الأمر «فاطمة» فقط وأسرة جديدة", () => assert.deepStrictEqual(codes({ name: "سلمى", parent: "فاطمة" }), ["ط.0340"]));
t("برقم واتساب الأسرة وحده (اسم ولي أمر مختلف)", () => assert.deepStrictEqual(codes({ name: "سلمي", parent: "أم سلمى", phone: "01111485239" }), ["ط.0340"]));
t("اسم ولي الأمر من طلب التسجيل (hints)", () => assert.deepStrictEqual(codes({ name: "سلمى", parent: "أسرة جديدة", hints: ["فاطمة الشحات"] }), ["ط.0340"]));
t("الأخت في الأسرة نفسها باسم مختلف لا تُعدّ مكررة", () => assert.deepStrictEqual(codes({ name: "ريم مجدي", parent: "أ. فاطمة الشحات" }), []));
t("الاسم نفسه في أسرة أخرى لا يُعدّ مكررًا", () => assert.deepStrictEqual(codes({ name: "سلمى", parent: "أ. هبة علي" }), []));
t("«عبدالتواب» و«عبد التواب» واحد", () => assert.deepStrictEqual(codes({ name: "عبدالتواب محمد", parent: "عمر شرف الدين" }), ["ط.0345"]));
t("الطالب المتوقف يظهر موسومًا غير نشط", () => { const r = ctx.dupMatch_(S, phones, { name: "يوسف", parent: "منى علي" }); assert.strictEqual(r.length, 1); assert.strictEqual(r[0].active, false); });
t("اسم فارغ لا يرجع شيئًا", () => assert.deepStrictEqual(codes({ name: "", parent: "أ. فاطمة الشحات" }), []));
t("الأسرة بأختين باسم أول واحد: كلتاهما تظهران", () => assert.deepStrictEqual(codes({ name: "مريم", parent: "أ. عبير مجدي" }), ["ط.0330"]));
console.log("نجح " + n + " اختبارًا");
