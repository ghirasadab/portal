/* ======================= منع تكرار كود الطالب عند التسجيل =======================
 * قبل إنشاء كود طالب جديد (توزيع طلب تسجيل أو تقييم، أو «تسجيل طالب» من صفحة الإدارة أو صفحة الأسرة)
 * يُبحث في «الأسر والطلاب» عن طالب بالاسم الأول نفسه في الأسرة نفسها، فإن وُجد عُرض على المدير ليختار:
 * الربط بالكود الموجود، أو التسجيل طالبًا جديدًا رغم ذلك.
 * سبب الملف: يوم 12/12 سُجّلت «سلمى مجد» ط.0353 في أسرة أ. فاطمة الشحات س.0236 وهي نفسها «سلمى حسن مجدي» ط.0340،
 * لأن فحص الشيت الرئيسي يطابق الاسم كاملًا حرفًا بحرف.
 * الملف يعمل مع سكريبت خادم البوابة (Api.gs) في المشروع نفسه، ويستعمل منه normalizeText_ وnormalizeCode_ وnearWord_ وteacherKey_ وwaNorm_. */

var DUP_TITLES = /^(أ|ا|د|م|ش|أستاذ|أستاذة|استاذ|استاذة|الأستاذ|الأستاذة|الاستاذ|الاستاذة|دكتور|دكتورة|الدكتور|الدكتورة|م\/|ش\/)$/;

// كلمات الاسم بعد التطبيع: تُحذف الألقاب (أ. د. أستاذة…)، و«عبد» تُلصق بما بعدها، و«ال» في أول الكلمة لا تفرّق
function dupWords_(s) {
  var raw = String(s || "").split("\n")[0].replace(/[.\/،,_\-–—()«»"']/g, " ").split(/\s+/).filter(String);
  while (raw.length && DUP_TITLES.test(raw[0])) raw.shift();
  var out = [];
  for (var i = 0; i < raw.length; i++) {
    var w = normalizeText_(raw[i]);
    if (!w) continue;
    if ((w === "عبد" || w === "ابو" || w === "ام") && i + 1 < raw.length) { w += normalizeText_(raw[++i]); }
    out.push(w.replace(/^ال(?=...)/, ""));
  }
  return out;
}
// الرقم: آخر 9 أرقام تكفي للمطابقة (سواء كُتب بالرمز الدولي أو بدونه أو بالصفر)
function dupPhone_(v) { var d = String(waNorm_(v) || ""); return d.length >= 9 ? d.slice(-9) : ""; }

// كلمات الاسم الأقصر تبدأ بها كلمات الأطول («فاطمة» و«فاطمة الشحات»)
function dupPrefix_(a, b) {
  if (!a.length || !b.length) return false;
  var s = a.length <= b.length ? a : b, l = a.length <= b.length ? b : a;
  return s.every(function (w, i) { return w === l[i]; });
}

/* المطابقة نفسها (دالة خالصة بلا شيت، ليسهل اختبارها):
 * students: [{ code, name, parent, fid, teachers, status }]   phones: { fid: "آخر 9 أرقام" }
 * q: { name, parent, fid, phone, hints: [أسماء أولياء أمور إضافية مثل الاسم في طلب التسجيل] }
 * يرجع الطلاب المرشحين: الاسم الأول نفسه (أو مقارب بحرف) وفي الأسرة نفسها. */
function dupMatch_(students, phones, q) {
  var nw = dupWords_(q.name);
  if (!nw.length) return [];
  var parents = [q.parent].concat(q.hints || []).map(dupWords_).filter(function (x) { return x.length; });
  var phone = dupPhone_(q.phone), fid = String(q.fid || "").trim();
  var out = [];
  students.forEach(function (s) {
    var sw = dupWords_(s.name);
    if (!sw.length) return;
    var first = sw[0] === nw[0] || nearWord_(sw[0], nw[0]);
    if (!first) return;
    var pw = dupWords_(s.parent), why = "";
    if (fid && String(s.fid).trim() === fid) why = "الأسرة نفسها";
    else if (parents.some(function (p) { return p.join(" ") === pw.join(" "); })) why = "ولي الأمر نفسه";
    else if (phone && phones && phones[s.fid] && phones[s.fid] === phone) why = "رقم واتساب الأسرة نفسه";
    else if (parents.some(function (p) { return dupPrefix_(p, pw); })) why = "اسم ولي الأمر متقارب";
    if (!why) return;
    // كل كلمات الاسم الأقصر في الأطول = تطابق قوي، وإلا فالاسم الأول وحده
    var strong = dupPrefix_(nw, sw) || nw.every(function (w) { return sw.indexOf(w) !== -1; }) || sw.every(function (w) { return nw.indexOf(w) !== -1; });
    out.push({ code: s.code, name: String(s.name).split("\n")[0].trim(), parent: s.parent, fid: s.fid, teachers: s.teachers || "",
      active: String(s.status).trim() !== "0", why: why, strong: strong });
  });
  // النشط أولًا، ثم التطابق القوي
  return out.sort(function (a, b) { return (b.active - a.active) || (b.strong - a.strong); });
}

// قراءة الشيت ثم المطابقة. req = { name, parent, fid, waPhone, evalId }
function dupCheck_(req) {
  var name = String(req.name || "").trim();
  if (!name) return { dups: [] };
  var ss = mainSS_(), sh = ss.getSheetByName("الأسر والطلاب");
  if (!sh || sh.getLastRow() < 2) return { dups: [] };
  var students = [];
  sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues().forEach(function (r) {
    var code = normalizeCode_(r[0]);
    if (!code || !String(r[1] || "").trim()) return;
    students.push({ code: code, name: String(r[1]), parent: String(r[2] || "").trim(), fid: String(r[3] || "").trim(), teachers: String(r[9] || ""), status: r[11] });
  });
  // أرقام الأسر: «أرقام واتساب الأسر» بالاسم ← كود الأسرة
  var phones = {}, byParent = {};
  students.forEach(function (s) { byParent[normalizeText_(s.parent)] = s.fid; });
  var ph = ss.getSheetByName("أرقام واتساب الأسر");
  if (ph && ph.getLastRow() > 1) ph.getRange(2, 1, ph.getLastRow() - 1, 2).getDisplayValues().forEach(function (r) {
    var f = byParent[normalizeText_(r[0])], p = dupPhone_(r[1]);
    if (f && p) phones[f] = p;
  });
  var q = { name: name, parent: req.parent, fid: req.fid, phone: req.waPhone, hints: [] };
  if (req.evalId) {   // طلب التسجيل نفسه: اسم ولي الأمر ورقمه كما كتبهما في الموقع
    var e = evAllRows_(true).filter(function (x) { return x.id === req.evalId; })[0];
    if (e) { q.hints.push(e.parent); if (!q.phone) q.phone = e.parentPhone; if (!name) q.name = e.name; }
  }
  return { dups: dupMatch_(students, phones, q).slice(0, 5) };
}

// حارس الخادم قبل إنشاء كود جديد: إن لم تختر الواجهة (ربطًا أو تسجيلًا جديدًا) ووُجد مرشح يُرفض الطلب برسالة واضحة.
// يحمي من نسخة قديمة من البورتال في متصفح لم يُحدَّث.
function dupGuard_(req, evalRow) {
  if (req.dupOk || req.linkCode) return;
  var r = dupCheck_({ name: req.name || (evalRow && evalRow.name), parent: req.parent, fid: req.fid, waPhone: req.waPhone, evalId: evalRow ? evalRow.id : "" });
  var act = r.dups.filter(function (d) { return d.active; });
  if (!act.length) return;
  throw new Error("يوجد طالب مسجَّل يشبهه في الأسرة نفسها: " + act.map(function (d) { return d.code + " " + d.name + " (" + d.parent + ")"; }).join("، ") +
    ". حدّث الصفحة ثم أعد المحاولة، فيظهر لك اختيار الربط بالكود الموجود أو التسجيل طالبًا جديدًا.");
}

// ربط طلب التسجيل أو التقييم بطالب مسجَّل بدل إنشاء كود جديد، ثم إضافته إلى المعلم إن لم يكن عنده
function evalLink_(req, e) {
  var code = normalizeCode_(req.linkCode);
  var r = dupCheck_({ name: req.name || e.name, parent: req.parent, waPhone: req.waPhone, evalId: e.id });
  var s = null, sh = mainSS_().getSheetByName("الأسر والطلاب");
  sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues().some(function (x) {
    if (normalizeCode_(x[0]) !== code) return false;
    s = { code: code, name: String(x[1]).split("\n")[0].trim(), parent: String(x[2] || "").trim(), fid: String(x[3] || "").trim(), teachers: String(x[9] || ""), status: String(x[11]).trim() };
    return true;
  });
  if (!s) throw new Error("الكود " + code + " غير موجود في «الأسر والطلاب».");
  var already = s.teachers.split(/[،,\n]+/).some(function (t) { return t.trim() && teacherKey_(t) === teacherKey_(req.teacher); });
  var msg = "";
  if (already) msg = "✓ " + s.name + " عند " + req.teacher + " بالفعل، فلم يُضَف عمود جديد.";
  else msg = Main.addStudentFromManager({ code: code, teacher: req.teacher, mode: req.mode || "single", groupStart: req.groupStart,
    pairCode: req.pairCode, category: req.category, rate: req.rate, days: req.days, fillCol: req.fillCol });
  if (s.status === "0") msg += "\n⚠ الطالب متوقف (0) في «الأسر والطلاب»، ففعّله من تبويب «الحالة» إن عاد.";
  evWriteStatus_(e, "وُزّع", req.teacher, "الكود " + code + " — رُبط بطالب مسجَّل" + (req.note ? " — " + clean_(req.note) : ""));
  var known = r.dups.some(function (d) { return d.code === code; });
  return { code: code, familyId: s.fid, existed: true, linked: true, filled: [], message: msg + (known ? "" : "\n⚠ هذا الكود لم يكن ضمن المرشحين، فتأكد أنه الطالب نفسه."),
    noMail: already, firstMonth: null };
}
