/* وضع العرض التجريبي: يعمل عند فتح البوابة بـ ?demo=1، ببيانات وهمية لا تتصل بأي شيت. */
(function () {
  if (!/[?&]demo=(1|admin|sub|cs)/.test(location.search)) return;
  var ADMIN_DEMO = /[?&]demo=(admin|sub|cs)/.test(location.search);
  var DEMO_ROLE = (/[?&]demo=(admin|sub|cs)/.exec(location.search) || [0, ""])[1];   // admin | sub | cs
  var DEMO_PERMS = { sub: { overview: true, salaries: false, money: false, evals: true, archive: true, holidays: true, students: true, waitlist: true, requests: true, mreports: true, messages: true },
    cs: { overview: false, salaries: false, money: false, evals: true, archive: true, holidays: false, students: false, waitlist: true, requests: true, mreports: false, messages: true } };
  var demoProfilePermissions = ["familyPhone", "familyEdit", "familyPay", "familyHistory", "familyRegister", "studentLessons", "studentLessonDetails", "studentLessonRate", "studentPackage", "familyPackage"];
  Object.keys(DEMO_PERMS).forEach(function (role) {
    demoProfilePermissions.forEach(function (key) { DEMO_PERMS[role][key] = true; });
  });
  var today = new Date(), y = today.getFullYear(), mo = today.getMonth();
  var months = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  var wds = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  function key(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  var n = new Date(y, mo + 1, 0).getDate(), dates = [];
  for (var i = 1; i <= n; i++) { var d = new Date(y, mo, i); dates.push({ key: key(d), weekday: wds[d.getDay()] }); }
  var tw = wds[today.getDay()];
  function cells(pattern) { return dates.map(function (d, i) { return i < today.getDate() - 1 && pattern(i) ? [pattern(i), "done"] : ["", ""]; }); }
  var EVALS = [{ id: "ت.1", date: "2026-10-18", teacher: "أ. معلمة تجريبية", name: "طالبة مقيَّمة", gender: "أنثى", age: "10 سنوات", category: "أدب", report: "تقرأ قراءة جيدة مع أخطاء قليلة في الضبط.\nيُقترح لها مجموعة الأدب المتوسطة.", status: "جديد" }];
  var DATA = { hasEval: true, evals: {},
    teacher: "أ. معلم تجريبي", onLeave: false, today: key(today), todayWeekday: tw,
    months: [months[mo] + " " + y], month: months[mo] + " " + y, dates: dates,
    statuses: [
      { key: "done", label: "حضر", minutes: true, color: "" },
      { key: "makeup", label: "تعويض", minutes: true, color: "#69db7b" },
      { key: "absent", label: "غياب دون تنبيه", minutes: true, color: "#ff6b6b" },
      { key: "pTeacher", label: "تأجيل من المعلم", minutes: false, color: "#ffa94d" },
      { key: "pStudent", label: "تأجيل من الطالب", minutes: false, color: "#74c0fc" },
      { key: "holiday", label: "عطلة عامة", minutes: false, color: "#adb5bd" },
      { key: "ended", label: "انتهت مجالس الشهر", minutes: false, color: "#b096fb" }
    ],
    units: [
      { type: "single", cat: "مجلس فردي", days: tw, key: "S:ط.9001", title: "طالب تجريبي أول",
        members: [{ col: 4, name: "طالب تجريبي أول", code: "ط.9001", parent: "ولي أمر تجريبي", cells: cells(function (i) { return i % 7 === 2 ? 60 : 0; }) }] },
      { type: "group", cat: "مجموعة أدب", days: tw + " والخميس", key: "G:ط.9002+ط.9003+ط.9004", title: "طالبة أولى، طالبة ثانية، طالبة ثالثة",
        members: [
          { col: 5, name: "طالبة أولى", code: "ط.9002", parent: "أسرة تجريبية", cells: cells(function (i) { return i % 7 === 3 ? 30 : 0; }) },
          { col: 6, name: "طالبة ثانية", code: "ط.9003", parent: "أسرة تجريبية", cells: cells(function (i) { return i % 7 === 3 ? 20 : 0; }) },
          { col: 7, name: "طالبة ثالثة", code: "ط.9004", parent: "أسرة ثانية", cells: cells(function (i) { return i % 7 === 3 ? 10 : 0; }) }] },
      { type: "single", cat: "مجلس تأسيس", days: "السبت", key: "S:ط.9005", title: "طالب تأسيس",
        members: [{ col: 8, name: "طالب تأسيس", code: "ط.9005", parent: "أسرة ثالثة", cells: cells(function (i) { return i % 7 === 6 ? 45 : 0; }) }] },
      { type: "single", cat: "مجلس قرآن", days: tw, key: "S:ط.9006", title: "طالب القرآن",
        members: [{ col: 9, name: "طالب القرآن", code: "ط.9006", parent: "ولي أمر تجريبي", cells: cells(function (i) { return i % 7 === 1 ? 45 : 0; }) }] }
    ],
    lastReports: { "S:ط.9001": { date: dates[0].key, studied: "قصيدة «الأطلال» — الأبيات الخمسة الأولى.", performance: "", notes: "", homework: "حفظ الأبيات الخمسة.", individual: "" } }
  };
  var reports = {};
  function fmt(d) { return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear(); }
  var PAYS = { fams: [
      { id: "س.0001", name: "ولي أمر تجريبي", invoice: 600, previous: 0, paid: 0, remaining: 600, status: "لم يدفع", usd: false, payments: [] },
      { id: "س.0002", name: "أسرة تجريبية", invoice: 900, previous: 50, paid: 400, remaining: 550, status: "دفع جزئي", usd: false, payments: [{ date: "05/10/2026", amount: 400, month: DATA.month, method: "فودافون كاش", notes: "" }] },
      { id: "س.0003", name: "أسرة ثانية", invoice: 40, previous: 0, paid: 0, remaining: 40, status: "لم يدفع", usd: true, payments: [] }],
    find: function (id) { return PAYS.fams.filter(function (f) { return f.id === id; })[0]; },
    status: function (id) { var f = PAYS.find(id); return { ok: true, id: id, found: true, name: f.name, invoice: f.invoice, paid: f.paid, remaining: f.remaining, previous: f.previous, status: f.status, usd: f.usd, payments: f.payments.slice(0, 5) }; } };
  // قوائم الانتظار (وهمية)
  var WLD = { n: 3, courses: [{ id: "d1", name: "دورة العروض للكبار", state: "مفتوحة", note: "تبدأ حين يكتمل العدد 8" }, { id: "d2", name: "دورة الخط العربي", state: "مفتوحة", note: "" }, { id: "d3", name: "دورة الإلقاء (الصيف)", state: "مغلقة", note: "" }],
    entries: [
      { id: "w1", name: "يوسف أحمد", phone: "201012345678", courseId: "d1", course: "دورة العروض للكبار", status: "منتظر", date: "2026-11-02", paid: 200, out: 0, currency: "ج", family: "", note: "يفضّل المساء", age: "12 سنة",
        moves: [{ id: "m1", month: "نوفمبر 2026", date: "2026-11-02", kind: "حجز", amount: 200, currency: "ج", method: "فودافون كاش", note: "" }] },
      { id: "w2", name: "مريم خالد", phone: "201112223333", courseId: "d1", course: "دورة العروض للكبار", status: "تم التواصل", date: "2026-11-05", paid: 0, out: 0, currency: "ج", family: "", note: "", moves: [] },
      { id: "w3", name: "عمر سامي", phone: "966501234567", courseId: "d2", course: "دورة الخط العربي", status: "منتظر", date: "2026-11-10", paid: 20, out: 0, currency: "$", family: "", note: "",
        moves: [{ id: "m2", month: "نوفمبر 2026", date: "2026-11-10", kind: "حجز", amount: 20, currency: "$", method: "تحويل بنكي", note: "" }] }] };
  WLD.find = function (id) { var e = WLD.entries.filter(function (x) { return x.id === id; })[0]; if (!e) throw new Error("غير موجود"); return e; };
  WLD.recalc = function (e) { e.paid = 0; e.out = 0; e.moves.forEach(function (m) { if (m.amount > 0) e.paid += m.amount; else e.out -= m.amount; }); };
  WLD.call = function (p) {
    var c, e;
    if (p.action === "wlInit") return { ok: true, warning: "", courses: WLD.courses, entries: WLD.entries, statuses: ["منتظر", "تم التواصل", "حُوِّل إلى طالب", "انسحب"], courseStates: ["مفتوحة", "مغلقة"],
      currencies: ["ج", "$"], methods: ["تحويل بنكي", "فودافون كاش", "إنستاباي", "نقدي", "أخرى"], today: key(today), families: PAYS.fams.map(function (f) { return { id: f.id, name: f.name }; }) };
    if (p.action === "wlCourseSave") {
      if (!String(p.name || "").trim()) throw new Error("اكتب اسم الدورة.");
      if (p.id) { c = WLD.courses.filter(function (x) { return x.id === p.id; })[0]; c.name = p.name; c.state = p.state; c.note = p.note; WLD.entries.forEach(function (x) { if (x.courseId === c.id) x.course = c.name; }); }
      else { c = { id: "d" + (++WLD.n), name: p.name, state: p.state, note: p.note }; WLD.courses.push(c); }
      return { ok: true, course: c };
    }
    if (p.action === "wlCourseDelete") {
      if (WLD.entries.some(function (x) { return x.courseId === p.id; })) throw new Error("في هذه الدورة طلاب في قائمة الانتظار. اجعلها «مغلقة» بدل حذفها.");
      WLD.courses = WLD.courses.filter(function (x) { return x.id !== p.id; }); return { ok: true };
    }
    if (p.action === "wlSave") {
      if (!String(p.name || "").trim()) throw new Error("اكتب اسم الطالب.");
      if (!String(p.phone || "").replace(/\D/g, "")) throw new Error("اكتب رقم الهاتف.");
      c = WLD.courses.filter(function (x) { return x.id === p.courseId; })[0];
      if (p.id) { e = WLD.find(p.id); e.name = p.name; e.phone = String(p.phone).replace(/\D/g, ""); e.courseId = c.id; e.course = c.name; e.status = p.status; e.date = p.date; e.note = p.note; e.age = p.age; return { ok: true, entry: e }; }
      e = { id: "w" + (++WLD.n), name: p.name, phone: String(p.phone).replace(/\D/g, "").replace(/^01/, "201"), courseId: c.id, course: c.name, status: "منتظر", date: p.date, paid: 0, out: 0, currency: "ج", family: "", note: p.note || "", age: p.age || "", moves: [] };
      if (p.deposit && Number(p.deposit.amount) > 0) { e.currency = p.deposit.currency; e.moves.push({ id: "m" + (++WLD.n), month: "نوفمبر 2026", date: p.deposit.date, kind: "حجز", amount: Number(p.deposit.amount), currency: e.currency, method: p.deposit.method, note: "" }); WLD.recalc(e); }
      WLD.entries.push(e); return { ok: true, entry: e, warning: "" };
    }
    if (p.action === "wlDelete") { WLD.entries = WLD.entries.filter(function (x) { return x.id !== p.id; }); return { ok: true }; }
    if (p.action === "wlPay") {
      e = WLD.find(p.id); var a = Number(p.amount);
      if (p.kind === "استرداد" && a > e.paid - e.out) throw new Error("لا يصح استرداد أكثر من المتبقي من الحجز.");
      e.currency = p.currency; e.moves.push({ id: "m" + (++WLD.n), month: "نوفمبر 2026", date: p.date, kind: p.kind, amount: p.kind === "حجز" ? a : -a, currency: e.currency, method: p.method, note: p.note }); WLD.recalc(e);
      if (p.kind === "استرداد" && e.paid - e.out <= 0) e.status = "انسحب";
      return { ok: true, entry: e, warning: "" };
    }
    if (p.action === "wlPayDelete") { WLD.entries.forEach(function (x) { x.moves = x.moves.filter(function (m) { return m.id !== p.moveId; }); WLD.recalc(x); }); return { ok: true }; }
    if (p.action === "wlConvert") {
      e = WLD.find(p.id); var net = e.paid - e.out;
      if (p.transfer && net > 0) e.moves.push({ id: "m" + (++WLD.n), month: "نوفمبر 2026", date: key(today), kind: "نقل إلى رصيد الأسرة", amount: -net, currency: e.currency, method: "رصيد الأسرة", note: p.family });
      WLD.recalc(e); e.status = "حُوِّل إلى طالب"; e.family = p.family;
      return { ok: true, entry: e, warning: "", transferred: p.transfer ? net : 0 };
    }
    throw new Error("عملية غير معروفة");
  };
  var DEMO_PUB, DEMO_PT, DEMO_REQ = null;
  // الدفعة الرابعة: تقييمات محجوزة من فورم الموقع
  var DEMO_EV = [
    { id: "ق.031", name: "يوسف علي", age: "9 سنوات", gender: "ذكر", course: "مجالس الأدب", cat: "أدب", slot: "اليوم، 6:30 م – 7:00 م (بتوقيت القاهرة)", start: new Date(Date.now() + 36e5).toISOString(), country: "مصر", hobbies: "كرة القدم", arabic: "يقرأ ويكتب", bookNote: "", state: "", sentAt: "", form: null, teacher: "أ. معلم تجريبي", notified: "2026-11-27 10:00" },
    { id: "ق.028", name: "حفصة محمود", age: "5 سنوات و4 أشهر", gender: "أنثى", course: "مجالس التأسيس", cat: "تأسيس", slot: "الخميس، 26 نوفمبر، 6:00 م – 6:30 م (بتوقيت القاهرة)", start: "2026-11-26T16:00:00.000Z", country: "مصر", hobbies: "الرسم", arabic: "تعرف الحروف", bookNote: "خجولة قليلًا", state: "مسودة", sentAt: "", form: { mind: "جيد جدًا", rd: "3" }, teacher: "أ. معلم تجريبي", notified: "2026-11-24 09:00" },
    { id: "ق.033", unconfirmed: true, name: "مالك حسن", age: "11 سنة", gender: "ذكر", course: "مجالس الأدب", cat: "أدب", slot: "الإثنين، 30 نوفمبر، 7:00 م – 7:30 م (بتوقيت القاهرة)", start: new Date(Date.now() + 2 * 864e5).toISOString(), country: "السعودية", hobbies: "", arabic: "", bookNote: "", state: "", sentAt: "", form: null, teacher: "أ. معلمة تجريبية", notified: "" }
  ];
  // الدفعة 5أ: التقارير الشهرية
  var MRD = { teacherSend: false, st: "لم يبدأ", note: "", gen: "", sentFam: {}, saved: null,
    units: [
      { key: "S:ط.9001", title: "طالب تجريبي أول", type: "single", cat: "أدب", days: "الأحد والأربعاء", verses: 18, diff: { "سهل": 10, "متوسط": 8 },
        autoSes: "المجلس 1 (02/11): لامية العرب، الأبيات 1–5\nالمجلس 2 (05/11): شرح المفردات وإعراب البيت الثالث\nالمجلس 3 (09/11): الأبيات 6–10", members: [{ code: "ط.9001", name: "طالب تجريبي أول", att: 7, fam: "س.0001" }] },
      { key: "G:ط.9002+ط.9003", title: "طالبة أولى، طالبة ثانية", type: "group", cat: "مجموعة أدب", days: "الاثنين", verses: 9, diff: { "سهل": 9 },
        autoSes: "المجلس 1 (03/11): قصيدة «أمي»\nالمجلس 2 (10/11): مسابقة في الحفظ", members: [{ code: "ط.9002", name: "طالبة أولى", att: 4, fam: "س.0001" }, { code: "ط.9003", name: "طالبة ثانية", att: 3, fam: "س.0002" }] }] };
  function DEMO_MR(p) {
    var R = function () { return { month: "نوفمبر 2026", from: "2026-11-01", to: "2026-11-28", deadline: "2026-12-01", status: MRD.st, note: MRD.note, gen: MRD.gen,
      units: MRD.units.map(function (u) { var sv = MRD.saved && MRD.saved.filter(function (x) { return x.key === u.key; })[0];
        return { key: u.key, title: u.title, type: u.type, cat: u.cat, days: u.days, verses: u.verses, diff: u.diff, autoSes: u.autoSes, ses: sv ? sv.ses : u.autoSes, gl: sv ? sv.gl : "",
          members: u.members.map(function (m, i) { return { code: m.code, name: m.name, att: m.att, p: sv ? sv.members[i].p : {} }; }) }; }) }; };
    var months = [{ month: "نوفمبر 2026", from: "2026-11-01", to: "2026-11-28", deadline: "2026-12-01", status: MRD.st, late: false }];
    var fams = function () { return [["س.0001", "أسرة ولي أمر تجريبي", "201012345678"], ["س.0002", "أسرة تجريبية ثانية", "966500000000"]].map(function (f) {
      var kids = []; MRD.units.forEach(function (u) { u.members.forEach(function (m) { if (m.fam === f[0]) kids.push({ code: m.code, name: m.name, state: MRD.saved ? (MRD.st === "معتمد" ? "معتمد" : MRD.st) : "لا تقرير" }); }); });
      var okN = kids.filter(function (k) { return k.state === "معتمد"; }).length, any = MRD.saved ? kids.length : 0;
      return { fid: f[0], name: f[1], phone: f[2], kids: kids, ok: okN, any: any, ready: any > 0 && okN === any, sentAt: MRD.sentFam[f[0]] || "" }; }); };
    if (p.action === "mrMine") { var o = { months: months, teacherSend: MRD.teacherSend }; if (p.month) { o.report = R(); if (MRD.teacherSend && MRD.st === "معتمد") o.report.families = fams().map(function (f) { return { fid: f.fid, name: f.name, phone: f.phone, kids: f.kids.map(function (k) { return k.name; }), sentAt: f.sentAt }; }); } return o; }
    if (p.action === "mrSave") {
      if (MRD.st === "بانتظار المراجعة" || MRD.st === "معتمد") throw new Error("التقرير بانتظار المراجعة أو معتمد.");
      if (!p.draft) { var miss = []; p.units.forEach(function (u) { u.members.forEach(function (m) { if (!m.p.lv || !m.p.hf || !m.p.tk || !m.p.lz || !m.p.sum) miss.push(m.name); }); }); if (miss.length) throw new Error("أكمل الخانات المطلوبة قبل الإرسال:\n" + miss.join("\n")); }
      MRD.saved = p.units; MRD.gen = p.gen; MRD.st = p.draft ? "مسودة" : "بانتظار المراجعة"; if (!p.draft) MRD.note = "";
      return { saved: true, status: MRD.st, n: 3 };
    }
    if (p.action === "mrOffline") { MRD.off = MRD.off || {}; MRD.off[p.teacher] = !!p.on; return { teacher: p.teacher, offline: !!p.on }; }
    if (p.action === "mrAdminLoad") { var ar = R(); ar.teacher = p.teacher; ar.status = MRD.st2 || "لم يبدأ"; ar.units.forEach(function (u) { u.members.forEach(function (m) { m.p = {}; }); }); return { report: ar }; }
    if (p.action === "mrAdminSave") {
      if (!p.draft) { var miss2 = []; p.units.forEach(function (u) { u.members.forEach(function (m) { if (!m.p.lv || !m.p.hf || !m.p.tk || !m.p.lz || !m.p.sum) miss2.push(m.name); }); }); if (miss2.length) throw new Error("أكمل الخانات المطلوبة قبل الإرسال:\n" + miss2.join("\n")); }
      MRD.st2 = p.draft ? "مسودة" : "معتمد"; return { saved: true, status: MRD.st2, n: 3 };
    }
    if (p.action === "mrAdmin") return { today: key(today), months: ["نوفمبر 2026"], month: "نوفمبر 2026", from: "2026-11-01", to: "2026-11-28", deadline: "2026-12-01", teacherSend: MRD.teacherSend,
      teachers: [{ teacher: "أ. معلم تجريبي", status: MRD.st, n: MRD.saved ? 3 : 0, sent: MRD.st === "لم يبدأ" || MRD.st === "مسودة" ? "" : key(today) + " 18:20", late: false, offline: !!(MRD.off || {})["أ. معلم تجريبي"] },
        { teacher: "أ. معلمة تجريبية", status: MRD.st2 || "لم يبدأ", n: MRD.st2 ? 3 : 0, sent: "", late: false, offline: !!(MRD.off || {})["أ. معلمة تجريبية"], byAdmin: MRD.st2 === "معتمد" }],
      families: fams().filter(function (f) { return f.any; }) };
    if (p.action === "mrGet") { var r = R(); return { month: r.month, teacher: p.teacher, status: MRD.st, gen: MRD.gen, note: MRD.note, units: r.units.map(function (u) { return { key: u.key, title: u.title, ses: u.ses, gl: u.gl, verses: u.verses + " (" + Object.keys(u.diff).map(function (k) { return k + " " + u.diff[k]; }).join("، ") + ")", members: u.members }; }) }; }
    if (p.action === "mrDecide") { if (!p.ok && !p.note) throw new Error("اكتب للمعلم ما يحتاج تعديله."); MRD.st = p.ok ? "معتمد" : "أُعيد للمعلم"; MRD.note = p.ok ? "" : p.note; return { done: true, status: MRD.st }; }
    if (p.action === "mrSetting") { MRD.teacherSend = !!p.teacherSend; return { teacherSend: MRD.teacherSend }; }
    if (p.action === "mrFamSent") { MRD.sentFam[p.fid] = key(today) + " 18:40 · المدير"; return { marked: 2, at: MRD.sentFam[p.fid] }; }
    if (p.action === "mrFamily") {
      var viewer = ADMIN_DEMO && !p.as ? DEMO_ROLE : "teacher";
      if (!demoPermit(viewer, "mreports") && !(viewer === "teacher" && MRD.teacherSend)) throw new Error("ليست لديك صلاحية عرض تقرير الأسرة.");
      var family = demoFamily(p.fid), rr = R();
      return { month: rr.month, from: rr.from, to: rr.to, fid: family.id, name: family.name, phone: viewer === "teacher" ? "" : family.phone,
        units: demoFamilyKids(family.id).filter(function (s) { return s.courses.length; }).map(function (s) {
          var course = s.courses[0], quran = /قرآن/.test(course.cat);
          return { teacher: course.teacher, kind: quran ? "quran" : "adab", group: !!course.group,
            ses: quran ? "مراجعة سورة الملك." : "التدريب على القراءة ومراجعة المحفوظ.",
            members: [{ code: s.code, name: s.name, att: 4, p: { lv: "جيد جدًا", sum: "أظهر تقدمًا في المجالس.", nx: "مراجعة ما دُرس." } }] };
        }) };
    }
    throw new Error("غير متاح في التجربة.");
  }
  // طلاب يبحثون عن مجموعة
  var EVGD = { teach: { "أ. معلم تجريبي": { g: "m", adab: true }, "أ. معلمة تجريبية": { g: "f", adab: true } }, list: [
    { id: "ق.020", name: "عمر خالد", age: "9 سنوات", gender: "ذكر", evaluator: "أ. معلم تجريبي", note: "الأسرة تفضّل المساء", at: key(today) + " 17:10", by: "المدير", to: ["أ. معلم تجريبي"], status: "open", chosen: null,
      report: "الاسم: عمر خالد\nالعمر: 9 سنوات (الرابع)\nالمستوى الذهني: جيد جدًا\nالقراءة: 7 من 10\nالكتابة: 6 من 10\nالتحدث بالفصحى: 5 من 10\nالفهم: 8 من 10\nتفاعله: متفاعل\nمجموعة أم فردي: مجموعة في نفس مستواه\nالنصوص التي نبدأ منها: نصوص قصيرة من بيتين\n\nما جرى في مجلس التقييم:\nتعارف ثم قراءة أبيات من «أمي».",
      props: ADMIN_DEMO ? [{ teacher: "أ. معلم تجريبي", kind: "group", group: "طالبة أولى، طالبة ثانية، طالبة ثالثة", days: "الأحد والخميس", time: "5:00 م", note: "مستواهم قريب منه", at: key(today) + " 18:02" }] : [] }] };
  function DEMO_EVG(p) {
    var me = "أ. معلم تجريبي", find = function (id) { return EVGD.list.filter(function (x) { return x.id === id; })[0]; };
    if (p.action === "evgList") return { list: JSON.parse(JSON.stringify(EVGD.list)), teach: EVGD.teach, teachers: ["أ. معلم تجريبي", "أ. معلمة تجريبية"] };
    if (p.action === "evgTeach") { EVGD.teach = p.map; return { teach: p.map }; }
    if (p.action === "evgSend") {
      if (!p.to || !p.to.length) throw new Error("اختر معلمًا واحدًا على الأقل.");
      var r = find(p.id), ev = EVALS.filter(function (x) { return x.id === p.id; })[0];
      if (r && r.status === "open") { var fr = p.to.filter(function (n) { return r.to.indexOf(n) === -1; }); if (!fr.length) throw new Error("أُرسل هذا الطلب إلى هؤلاء المعلمين من قبل."); r.to = r.to.concat(fr); return { sent: fr.length, mailed: fr.length }; }
      if (r) { r.status = "open"; r.chosen = null; r.props = []; r.to = p.to; return { sent: p.to.length, mailed: p.to.length }; }
      EVGD.list.unshift({ id: p.id, name: ev.name, age: ev.age, gender: ev.gender, evaluator: ev.teacher, note: p.note, at: key(today) + " 19:00", by: "المدير", to: p.to, status: "open", chosen: null, report: ev.report, props: [] });
      return { sent: p.to.length, mailed: p.to.length };
    }
    if (p.action === "evgPick") { var r2 = find(p.id); r2.status = "closed"; r2.chosen = r2.props.filter(function (x) { return x.teacher === p.teacher; })[0]; r2.closedAt = key(today) + " 19:05"; r2.closedBy = "المدير"; return { closed: true, mailed: true }; }
    if (p.action === "evgClose") { var r3 = find(p.id); r3.status = "closed"; r3.chosen = null; r3.closedAt = key(today) + " 19:05"; r3.closedBy = "المدير"; return { closed: true }; }
    if (p.action === "evgMine") return { list: EVGD.list.filter(function (x) { return x.to.indexOf(me) !== -1 && (x.status === "open" || (x.chosen && x.chosen.teacher === me)); }).map(function (x) {
      return { id: x.id, name: x.name, age: x.age, gender: x.gender, report: x.report, evaluator: x.evaluator, note: x.note, at: x.at, open: x.status === "open", picked: !!(x.chosen && x.chosen.teacher === me),
        mine: x.props.filter(function (q) { return q.teacher === me; })[0] || null }; }) };
    if (p.action === "evgReply") {
      var r4 = find(p.id); if (!r4 || r4.status !== "open") throw new Error("أُغلق هذا الطلب.");
      r4.props = r4.props.filter(function (q) { return q.teacher !== me; });
      if (p.withdraw) return { saved: true, mine: null };
      if (p.kind === "new" && (!p.days || !p.time)) throw new Error("اكتب الأيام والساعة المقترحة للمجلس الجديد.");
      var m = { teacher: me, kind: p.kind, group: p.group, days: p.days, time: p.time, note: p.note, at: key(today) + " 19:01" }; r4.props.push(m); return { saved: true, mine: m };
    }
    throw new Error("غير متاح في التجربة.");
  }
  // صفحة الطالب وصفحة الأسرة (وهمية)
  var PF_INI_DEMO = null, PF_AGE = null, PF_TD = {};
  var demoTeachers = ["أ. معلم تجريبي", "أ. معلمة تجريبية"];
  var demoMethods = ["فودافون كاش", "إنستاباي", "تحويل بنكي", "نقدًا"];
  var demoStudents = DATA.units.flatMap(function (unit) {
    return unit.members.map(function (member) {
      var fid = member.parent === "أسرة تجريبية" ? "س.0002" : member.parent === "أسرة ثانية" || member.parent === "أسرة ثالثة" ? "س.0003" : "س.0001";
      return { code: member.code, name: member.name, age: "9", fid: fid, active: true, pkg: 8, price: 100,
        courses: [{ teacher: demoTeachers[0], cat: unit.cat, days: unit.days, rate: unit.type === "group" ? 130 : 70, group: unit.type === "group", groupKey: unit.type === "group" ? unit.key : "", column: member.col, month: DATA.month }] };
    });
  });
  var demoSequence = 9100;
  PAYS.fams.forEach(function (family) { family.phone = "201012345678"; });
  function demoPermit(viewer, permission) {
    return viewer === "admin" || !!(DEMO_PERMS[viewer] && DEMO_PERMS[viewer][permission]);
  }
  function demoStudent(code) {
    var student = demoStudents.find(function (item) { return item.code === code; });
    if (!student) throw new Error("الطالب غير موجود في التجربة.");
    return student;
  }
  function demoFamily(fid) {
    var family = PAYS.find(fid);
    if (!family) throw new Error("الأسرة غير موجودة في التجربة.");
    return family;
  }
  function demoFamilyKids(fid) { return demoStudents.filter(function (student) { return student.fid === fid; }); }
  function demoCourses(student, viewer) {
    return student.active ? student.courses.map(function (course) {
      var result = Object.assign({}, course);
      if (!demoPermit(viewer, "salaries")) delete result.rate;
      return result;
    }) : [];
  }
  function demoProfileAction(p, viewer) {
    var staff = viewer !== "teacher", manage = demoPermit(viewer, "students");
    var finance = demoPermit(viewer, "money"), family, students, student;
    if (p.action === "pfProfileReports") {
      if (p.kind === "monthly") {
        if (!demoPermit(viewer, "mreports")) throw new Error("ليست لديك صلاحية عرض التقارير الشهرية للأسرة.");
        demoFamily(p.fid);
        return { months: ["نوفمبر 2026"] };
      }
      if ((!staff && p.fid) || (staff && !demoPermit(viewer, "archive"))) throw new Error("ليست لديك صلاحية عرض التقارير.");
      students = p.fid ? demoFamilyKids(p.fid) : [demoStudent(p.code)];
      var councilReports = students.filter(function (s) { return s.courses.length; }).map(function (s) {
        var course = s.courses[0];
        return { date: "2026-11-18", teacher: course.teacher, unit: course.cat, students: p.fid ? [s.name] : [], status: "حضر",
          studied: /قرآن/.test(course.cat) ? "مراجعة سورة الملك." : "مراجعة المادة السابقة والتدريب على القراءة.", homework: "مراجعة ما دُرس." };
      });
      var codes = new Set(students.map(function (s) { return s.code; }));
      var savedReports = DATA.units.filter(function (u) { return u.members.some(function (m) { return codes.has(m.code); }); }).flatMap(function (u) {
        return (reports[u.key] || []).map(function (r) { return Object.assign({ teacher: DATA.teacher, unit: u.cat }, r); });
      });
      return { reports: savedReports.concat(councilReports).filter(function (r) { return !p.month || r.date.slice(0, 7) === p.month; }) };
    }
    if (p.action === "pfFamilySave") {
      if (!demoPermit(viewer, "familyEdit")) throw new Error("ليست لديك صلاحية تعديل الأسرة.");
      family = demoFamily(p.fid);
      var name = String(p.name || "").trim(), phone = p.phone === undefined ? family.phone : String(p.phone).replace(/\D/g, "");
      if (!name || !/^\d{10,15}$/.test(phone)) throw new Error("راجع الاسم ورقم واتساب.");
      family.name = name; family.phone = phone;
      return { saved: true };
    }
    if (p.action === "pfFamilyPayments" || p.action === "pfFamilyPay" || p.action === "famFin") {
      if (!finance) throw new Error("ليست لديك صلاحية الماليات.");
      family = demoFamily(p.fid || p.familyId);
      if (p.action === "pfFamilyPayments") return { payments: family.payments.slice() };
      if (p.action === "famFin") return { family: { usd: family.usd, prior: family.previous, nextEstimate: family.invoice }, kids: demoFamilyKids(family.id).map(function (s) {
        return { code: s.code, name: s.name, pkg: s.pkg, rate: s.price, done: s.active ? 3 : 0, invoice: s.active ? s.pkg * s.price : 0 };
      }) };
      var amount = Number(p.amount);
      if (!(amount > 0) || (p.full && (amount !== family.remaining || p.month !== DATA.month))) throw new Error("راجع مبلغ الدفعة والرصيد المتبقي.");
      family.paid += amount; family.remaining = Math.max(0, family.invoice + family.previous - family.paid);
      family.payments.unshift({ date: p.date, amount: amount, month: p.month, method: p.method, notes: p.notes });
      return { saved: true };
    }
    if (p.action === "pfLessonSchedule") {
      var sc = demoStudent(p.code).courses.find(function (c) { return c.column === Number(p.column) && c.teacher === p.teacher; });
      if (!sc) throw new Error("تغيّر الدرس. أعد فتح ملف الطالب.");
      demoStudents.forEach(function (s) { s.courses.forEach(function (c) { if (c.teacher === sc.teacher && (c === sc || (sc.groupKey && c.groupKey === sc.groupKey))) c.days = p.newDays; }); });
      return { message: "عُدّل موعد الدرس إلى «" + p.newDays + "» وكُتب في الكالندر. أُخطرت الإدارة.", changed: true };
    }
    if (p.action === "pfLessonChangePreview" || p.action === "pfLessonChangeSave") {
      if (!manage) throw new Error("تغيير الدرس للمدير والمساعد بصلاحية إدارة الطلاب.");
      var lc = demoStudent(p.code), lcc = lc.courses.find(function (c) { return c.column === Number(p.column) && c.teacher === p.teacher; });
      if (!lcc) throw new Error("تغيّر الدرس. أعد فتح ملف الطالب.");
      var lcKeep = (p.mode || "keep") === "keep", lcSame = (p.newTeacher || p.teacher) === p.teacher, lcStart = lcKeep ? "" : (p.start || "today");
      if (lcStart === "month" && !lcSame) throw new Error("«من أول الشهر» للمعلم نفسه فقط، لأن مجالس هذا الشهر أدّاها المعلم الحالي.");
      var lcEff = lcKeep ? "من أول الشهر" : lcStart === "month" ? "من أول الشهر 2026-12-01" : lcStart === "next" ? "من أول الشهر القادم (يناير 2027)" : "من اليوم 2026-12-09";
      if (p.action === "pfLessonChangeSave") return { message: "غُيّر الدرس " + lcEff + " (تجريبي).", changed: true };
      var lcCat = p.mode === "newgroup" ? "مجموعة " + (p.newCategory || "أدب").replace(/مجموعة\s*/g, "") : p.mode === "single" ? (p.newCategory || "").replace(/مجموعة\s*/g, "").trim() || "مجلس فردي" : p.newCategory || lcc.cat;
      return { preview: { kind: lcKeep ? "edit" : "move", effective: lcEff, start: lcStart, nextLabel: "يناير 2027", nextMonth: "يناير 2027",
        old: { teacher: p.teacher, category: lcc.cat, type: lcc.group ? "group" : "single", rate: lcc.rate }, changes: [], remaining: 6, moved: 3,
        newLesson: { teacher: p.newTeacher || p.teacher, category: lcCat, days: p.newDays || lcc.days, rate: p.newRate || lcc.rate, group: "" },
        warnings: lcStart && lcStart !== "next" ? ["في «يناير 2027» يُحذف عمود الدرس القديم ويبقى الجديد فقط."] : [],
        family: { price: lc.price || 100, pkg: lc.pkg || 8, done: 2 }, canPrice: demoPermit(viewer, "students"), revision: "demo" } };
    }
    if (!/^(pfFamilyRegister|pfStudentLesson|pfLessonSave|pfPackageSave|pfStopStudent|pfStopFamily|pfStopCouncilMember)$/.test(p.action)) return null;
    if (!manage) throw new Error("ليست لديك صلاحية إدارة الطلاب.");
    if (p.action === "pfStopCouncilMember") {
      var course = demoStudent(p.code).courses.find(function (c) { return c.teacher === p.teacher && c.groupKey && c.groupKey === p.groupKey && c.column === Number(p.column); });
      if (!course) throw new Error("تعذّر تحديد المجموعة.");
      if (course.stopPending) throw new Error("إيقاف الطالب مجدول بالفعل.");
      course.stopPending = true;
      return { message: "جُدول إيقاف الطالب من المجموعة ابتداءً من الشهر القادم.", warnings: [] };
    }
    if (p.action === "pfFamilyRegister") {
      family = demoFamily(p.fid);
      student = { code: "ط." + (++demoSequence), name: p.name, age: p.age, fid: family.id, active: true, pkg: Number(p.package) || 0,
        price: Number(p.price), courses: p.teacher ? [{ teacher: p.teacher, cat: p.category || "مجلس فردي", days: p.days || "", rate: Number(p.rate) || 0, column: demoSequence, month: DATA.month }] : [] };
      demoStudents.push(student);
      return { reg: { code: student.code, name: student.name, parent: family.name, familyId: family.id, price: student.price }, message: p.teacher ? "أُضيف الطالب إلى المعلم." : "" };
    }
    students = p.fid ? demoFamilyKids(p.fid).filter(function (s) { return s.active; }) : [demoStudent(p.code)];
    if (p.action === "pfPackageSave") {
      return { results: students.map(function (s) {
        if (p.pkg !== "") s.pkg = Number(p.pkg);
        if (p.price !== "") s.price = Number(p.price);
        return { name: s.name, ok: true, message: "حُفظت الباقة والرسوم." };
      }) };
    }
    if (/^pfStop/.test(p.action)) {
      students.forEach(function (s) { if (p.when === "now") s.active = false; });
      return { message: p.when === "now" ? "أُوقفت المجالس." : "جُدول إيقاف المجالس للشهر القادم.", warnings: [], sent: 0, missing: [] };
    }
    student = students[0];
    if (p.action === "pfLessonSave") {
      var rate;
      if (p.rate !== undefined) {
        if (!demoPermit(viewer, "salaries") || !demoPermit(viewer, "studentLessonRate")) throw new Error("ليست لديك صلاحية تعديل أجر المعلم.");
        var rateText = String(p.rate).trim().replace(/[٠-٩]/g, function (digit) { return digit.charCodeAt(0) - 0x0660; }).replace("٫", ".");
        if (!/^\d+(?:\.\d{1,2})?$/.test(rateText) || Number(rateText) > 10000) throw new Error("أدخل أجرًا صحيحًا للساعة من 0 إلى 10000.");
        rate = Number(rateText);
      }
      var selected = student.courses.find(function (course) { return course.column === Number(p.column) && course.teacher === p.teacher; });
      if (!selected || (selected.group && !p.confirmGroup)) throw new Error("اختر مجلسًا وأكّد تعديل المجموعة.");
      demoStudents.forEach(function (s) { s.courses.forEach(function (course) {
        if (course === selected || (selected.groupKey && selected.groupKey === course.groupKey)) {
          course.cat = p.cat; course.days = p.days;
          if (rate !== undefined) course.rate = rate;
        }
      }); });
      return { saved: true };
    }
    if (p.operation === "stuMove") student.courses = student.courses.filter(function (course) { return course.teacher !== p.fromTeacher; });
    if (p.operation === "stuLeave") {
      student.courses = student.courses.filter(function (course) { return course.teacher !== p.teacher || !course.group; });
    }
    student.courses.push({ teacher: p.teacher, cat: p.category || "مجلس فردي", days: p.days || "", rate: Number(p.rate) || 0, column: ++demoSequence, month: DATA.month });
    return { message: "حُفظ تعديل دروس الطالب." };
  }
  function DEMO_PF(p) {
    var names = { "أ. معلم تجريبي": "معلم تجريبي أحمد", "أ. معلمة تجريبية": "معلمة تجريبية سالم" };
    var viewer = ADMIN_DEMO && !p.as ? DEMO_ROLE : "teacher";
    var action = demoProfileAction(p, viewer);
    if (action) return action;
    if (p.action === "pfTeacher") {
      if (viewer === "teacher") throw new Error("ملف المعلم للإدارة.");
      var tn = p.teacher, nm = names[tn] || tn;
      if (!PF_TD[tn]) PF_TD[tn] = tn === "أ. معلمة تجريبية" ? { name: nm, birth: "", age: null, qualification: "", joined: "", photo: "https://broken.invalid/x.png", phone: "", email: "" }
        : { name: nm, birth: "1990-05-01", age: 36, qualification: "ليسانس لغة عربية", joined: "2024-02-10", photo: "", phone: "201012345678", email: "t@example.com" };
      var students = [], councils = Object.create(null), manage = demoPermit(viewer, "students");
      demoStudents.forEach(function (student) {
        var lessons = demoCourses(student, viewer).filter(function (c) { return c.teacher === tn; });
        if (lessons.length) students.push({ code: student.code, name: student.name });
        var groupCount = lessons.filter(function (c) { return c.groupKey; }).length;
        lessons.forEach(function (c) {
          var key = c.groupKey || String(c.column);
          var unit = councils[key] || (councils[key] = Object.assign({}, c, { code: student.code, group: !!c.groupKey, members: [] }));
          unit.members.push({ code: student.code, name: student.name, column: c.column, canSplit: groupCount === 1 });
        });
      });
      return { teacher: tn, details: PF_TD[tn], editable: viewer === "admin", active: true, onLeave: false, month: DATA.month,
        students: students, councils: Object.keys(councils).map(function (key) { return councils[key]; }),
        canEditLesson: manage, canSplitCouncil: manage, canStopMember: manage };
    }
    if (p.action === "pfTeacherStats") return { available: true, month: "نوفمبر 2026", sessions: 46, hours: 34, evaluations: 2 };
    if (p.action === "pfTeacherSave") {
      if (viewer !== "admin") throw new Error("تعديل ملف المعلم للمدير وحده.");
      var d = p.details || {}; if (!String(d.name || "").trim()) throw new Error("الاسم مطلوب.");
      if (d.phone) d.phone = String(d.phone).replace(/^'?\+/, "");
      PF_TD[p.teacher] = Object.assign({}, PF_TD[p.teacher], d); names[p.teacher] = d.name; return { saved: true };
    }
    if (p.action === "pfNames") return { names: names };
    if (p.action === "pfFind") {
      if (viewer === "teacher") throw new Error("البحث العام للإدارة.");
      var q = String(p.q || "").trim();
      return { students: demoStudents.filter(function (s) { return (s.name + s.code + demoFamily(s.fid).name).indexOf(q) >= 0; }).map(function (s) {
        return { code: s.code, name: s.name, parent: demoFamily(s.fid).name, fid: s.fid, active: s.active };
      }), families: PAYS.fams.filter(function (f) { return (f.name + f.id + demoFamilyKids(f.id).map(function (s) { return s.name; }).join(" ")).indexOf(q) >= 0; }).map(function (f) {
        return { fid: f.id, name: f.name, kids: demoFamilyKids(f.id).map(function (s) { return s.name; }) };
      }) };
    }
    if (p.action === "pfIniList") return { list: PF_INI_DEMO && PF_INI_DEMO.status === "بانتظار المراجعة" ? [{ code: "ط.9002", name: "طالبة أولى", teacher: "أ. معلم تجريبي" }] : [] };
    if (p.action === "pfAge") { PF_AGE = String(p.age || ""); return DEMO_PF({ action: "pfStudent", code: p.code, as: p.as }); }
    if (p.action === "pfIniSave") {
      if (!PF_INI_DEMO && (p.code === "ط.9001" || p.code === "ط.9002")) throw new Error("تقرير تقييم الدخول محفوظ بالفعل ضمن التقييم المبدئي.");
      var q = p.p || {}, adm = viewer === "admin" || viewer === "sub";
      if (viewer === "cs") throw new Error("هذه العملية للمعلم والإدارة.");
      if (!p.draft && (!q.lv || !q.hf || !q.tk || !q.lz || !String(q.sum || "").trim())) throw new Error("أكمل الخانات المطلوبة.");
      PF_INI_DEMO = Object.assign({ teacher: "أ. معلم تجريبي", full: names["أ. معلم تجريبي"], saved: "2026-11-30 17:00" }, q, { status: p.draft ? "مسودة" : adm ? "معتمد" : "بانتظار المراجعة" });
      return DEMO_PF({ action: "pfStudent", code: p.code, as: p.as });
    }
    if (p.action === "pfIniDecide") {
      if (viewer !== "admin" && viewer !== "sub") throw new Error("اعتماد التقييم المبدئي للمدير والمدير المساعد.");
      if (!p.ok && !p.note) throw new Error("اكتب ملاحظة للمعلم عند إعادة التقييم.");
      PF_INI_DEMO.status = p.ok ? "معتمد" : "أُعيد للمعلم"; PF_INI_DEMO.note = p.ok ? "" : p.note;
      return DEMO_PF({ action: "pfStudent", code: p.code, as: p.as });
    }
    if (p.action === "pfStudent") {
      var s = demoStudent(p.code), parent = demoFamily(s.fid);
      var r = { viewer: viewer, code: p.code, name: p.code === "ط.9001" ? "طالب تجريبي أول" : "طالبة أولى", age: "9", active: true, firstSession: "2026-09-12", joined: "2026-09-10",
        teachers: [{ name: "أ. معلم تجريبي", full: names["أ. معلم تجريبي"] }, { name: "أ. معلمة تجريبية", full: names["أ. معلمة تجريبية"] }],
        courses: [{ teacher: "أ. معلم تجريبي", full: names["أ. معلم تجريبي"], cat: "مجموعة أدب", group: true, days: "الاثنين والخميس" }, { teacher: "أ. معلمة تجريبية", full: names["أ. معلمة تجريبية"], cat: "قرآن", group: false, days: "السبت" }],
        progress: [
          { month: "أكتوبر 2026", teacher: "أ. معلمة تجريبية", full: names["أ. معلمة تجريبية"], lv: "جيد", hf: "60%", tk: "70%", lz: "يتأخر أحيانًا", sum: "يحفظ جيدًا ويحتاج إلى ضبط الحركات.", nx: "" },
          { month: "نوفمبر 2026", teacher: "أ. معلم تجريبي", full: names["أ. معلم تجريبي"], lv: "جيد جدًا", hf: "80%", tk: "70%", lz: "ملتزم دائمًا", sum: "تقدّم واضح في الإلقاء، ويحتاج إلى مراجعة الأبيات القديمة.", nx: "مراجعة لامية العرب كاملة." }],
        entry: { date: "2026-09-08", teacher: "أ. معلم تجريبي", report: "يقرأ قراءة جيدة مع أخطاء في الضبط، ويحفظ بسرعة، وخجول في الإلقاء.\nيُقترح له مجموعة الأدب المتوسطة." } };
      r.name = s.name; r.age = s.age; r.active = s.active; r.courses = demoCourses(s, viewer);
      r.teachers = Array.from(new Set(r.courses.map(function (course) { return course.teacher; }))).map(function (name) { return { name: name, full: names[name] }; });
      if (viewer !== "teacher") { r.parent = parent.name; r.fid = parent.id; r.pkg = s.pkg; }
      r.canManageLessons = r.canEditLesson = r.canStop = s.active && demoPermit(viewer, "students");
      r.canEditPackage = demoPermit(viewer, "students");
      if (r.canEditPackage) r.packageInfo = { pkg: s.pkg, rate: s.price };
      r.canReadFinance = demoPermit(viewer, "money");
      r.canReadCouncils = viewer === "teacher" || demoPermit(viewer, "archive");
      if (p.code !== "ط.9001" && p.code !== "ط.9002") r.entry = null;
      if (p.code === "ط.9006") {
        r.progress = [{ month: "نوفمبر 2026", teacher: demoTeachers[0], lv: "جيد جدًا", hf: "80%", tk: "90%", lz: "ملتزم دائمًا", sum: "أتقن قراءة سورة الملك وراجع الآيات العشر الأولى.", nx: "متابعة حفظ السورة." }];
        r.entry = null;
      }
      if (viewer === "admin" || viewer === "sub") {
        r.moves = [{ date: "2026-09-10", kind: "تسجيل طالب جديد" }, { date: "2026-09-10", kind: "إضافة", to: "أ. معلمة تجريبية", toFull: names["أ. معلمة تجريبية"] },
          { date: "2026-10-03", kind: "نقل", from: "أ. معلمة تجريبية", fromFull: names["أ. معلمة تجريبية"], to: "أ. معلم تجريبي", toFull: names["أ. معلم تجريبي"] }, { date: "2026-10-20", kind: "إضافة", to: "أ. معلمة تجريبية", toFull: names["أ. معلمة تجريبية"] }]; }
      else r.origin = { kind: "move", date: "2026-10-03", from: "أ. معلمة تجريبية", fromFull: names["أ. معلمة تجريبية"], fromCat: "تأسيس", toCat: "أدب" };
      if (PF_AGE !== null) r.age = PF_AGE;
      r.canAge = viewer !== "cs";
      var ini = PF_INI_DEMO && !(viewer === "cs") ? Object.assign({}, PF_INI_DEMO) : null;
      if (ini) { r.ini = ini; if (ini.status === "معتمد") r.progress.unshift({ month: "التقييم المبدئي", teacher: ini.teacher, full: ini.full, lv: ini.lv, hf: ini.hf, tk: ini.tk, lz: ini.lz, sum: ini.sum, nx: ini.nx, init: true }); }
      r.canIni = viewer === "admin" || viewer === "sub" || (viewer === "teacher" && (!ini || ini.status !== "معتمد"));
      r.canDecide = (viewer === "admin" || viewer === "sub") && !!ini && ini.status === "بانتظار المراجعة";
      return r;
    }
    if (p.action === "pfFamily") {
      if (viewer === "teacher") throw new Error("صفحة الأسرة للإدارة.");
      var f = demoFamily(p.fid), finance = demoPermit(viewer, "money"), manage = demoPermit(viewer, "students");
      var fam = { viewer: viewer, fid: f.id, name: f.name, joined: "2026-09-10", canEdit: demoPermit(viewer, "familyEdit"),
        canReadCouncils: demoPermit(viewer, "archive"), canReadMonthly: demoPermit(viewer, "mreports"), canReadFinance: finance, canReadPayments: finance,
        canRegister: manage, canEditPackage: manage, canEditLesson: manage, canStop: manage && demoFamilyKids(f.id).some(function (s) { return s.active; }),
        kids: demoFamilyKids(f.id).map(function (s) { return Object.assign({}, s, { courses: demoCourses(s, viewer) }); }) };
      if (demoPermit(viewer, "familyPhone")) fam.phone = f.phone;
      if (finance) {
        fam.money = Object.assign(PAYS.status(f.id), { month: DATA.month, lastPay: f.payments[0] || null });
        fam.payment = { months: DATA.months, methods: demoMethods };
      }
      return fam;
    }
    throw new Error("غير متاح في التجربة.");
  }
  // رسائل الإدارة إلى المعلمين
  var DEMO_MSGS = [{ id: "ر.0001", time: key(today) + " 09:15", by: "المدير", role: "المدير", subject: "تذكير: تسجيل المجالس وكتابة تقاريرها", body: "السلام عليكم ورحمة الله {الاسم}،\n\nنرجو تسجيل المجالس الماضية وكتابة تقاريرها في البورتال أولًا بأول.\n\nجزاكم الله خيرًا.", names: ["أ. معلم تجريبي", "أ. معلمة تجريبية"], sent: 2, failed: [], board: true, until: key(new Date(Date.now() + 6 * 864e5)), hidden: [] }];
  // إشعارات المعلم (نسخة من بريده)
  var DEMO_NT = [
    { id: "ن.1", time: key(today) + " 08:40", kind: "stu", imp: true, subject: "طالب جديد عندك: يوسف أحمد", text: "السلام عليكم أ. معلم تجريبي،\nأُضيف إلى جدولك طالب جديد:\nالطالب: يوسف أحمد (ط.0412)\nالموعد: الأحد والأربعاء 17:00\nنوع المجلس: مجلس فردي أدب\nيبدأ من: الأحد القادم", read: "" },
    { id: "ن.2", time: key(today) + " 09:15", kind: "msg", imp: true, subject: "تذكير: تسجيل المجالس وكتابة تقاريرها", text: "السلام عليكم ورحمة الله أ. معلم تجريبي،\nنرجو تسجيل المجالس الماضية وكتابة تقاريرها في البورتال أولًا بأول.\nجزاكم الله خيرًا.", read: "" },
    { id: "ن.3", time: key(new Date(Date.now() - 864e5)) + " 20:05", kind: "mr", imp: false, subject: "تذكير: تقرير نوفمبر", text: "بقي ثلاثة أيام على موعد التقارير الشهرية.", read: "" },
    { id: "ن.4", time: key(new Date(Date.now() - 3 * 864e5)) + " 14:30", kind: "eval", imp: true, subject: "تقييم جديد عندك: مريم علي — السبت 18:00", text: "حُجز عندك مجلس تقييم:\nالطالب: مريم علي\nالعمر: 9\nالموعد: السبت 18:00", read: key(new Date(Date.now() - 3 * 864e5)) + " 15:00" },
    { id: "ن.5", time: key(new Date(Date.now() - 5 * 864e5)) + " 11:10", kind: "req", imp: true, subject: "تمت الموافقة على طلبك: إجازة", text: "تمت الموافقة على طلب الإجازة يوم الخميس.", read: key(new Date(Date.now() - 5 * 864e5)) + " 12:00" }
  ];
  function demoNt() { var l = DEMO_NT.map(function (x) { return Object.assign({}, x, { read: !!x.read }); }); return { list: l, unread: l.filter(function (x) { return !x.read; }).length }; }
  function DEMO_MSG(p) {
    var teachers = [{ name: "أ. معلم تجريبي", email: "t1@example.com" }, { name: "أ. معلمة تجريبية", email: "t2@example.com", onLeave: true }, { name: "أ. معلم ثالث", email: "t3@example.com" }];
    if (p.action === "msgInit") { if (!ADMIN_DEMO) throw new Error("هذه الصفحة للإدارة."); return { teachers: teachers, log: DEMO_MSGS.slice().reverse(), quota: 96,
      nt: DEMO_NT.map(function (x) { return { time: x.time, name: "أ. معلم تجريبي", kind: x.kind, imp: x.imp, subject: x.subject, text: x.text, read: x.read }; }).concat([{ time: key(today) + " 07:50", name: "أ. معلم ثالث", kind: "stu", imp: true, subject: "إيقاف مجالس الطالب: سلمى خالد", text: "أُوقفت مجالس الطالبة سلمى خالد من أول الشهر القادم.", read: "" }]) }; }
    if (p.action === "msgSend") {
      if (!ADMIN_DEMO) throw new Error("هذه الصفحة للإدارة.");
      var to = teachers.filter(function (t) { return (p.to || []).indexOf(t.email) !== -1; });
      if (!to.length) throw new Error("اختر معلمًا واحدًا على الأقل.");
      var until = p.board ? key(new Date(Date.now() + (p.days || 7) * 864e5)) : "";
      DEMO_MSGS.push({ id: "ر.000" + (DEMO_MSGS.length + 1), time: key(today) + " 10:00", by: "المدير", role: "المدير", subject: p.subject, body: p.body, names: to.map(function (t) { return t.name; }), sent: to.length, failed: [], board: !!p.board, until: until, hidden: [] });
      return { saved: true, sent: to.length, failed: [], until: until };
    }
    if (p.action === "msgMine") return { list: DEMO_MSGS.filter(function (m) { return m.board && m.names.indexOf("أ. معلم تجريبي") !== -1 && m.hidden.indexOf("me") === -1; }).reverse().map(function (m) { return { id: m.id, time: m.time, by: m.by, subject: m.subject.replace(/\{\s*الاسم\s*\}/g, "أ. معلم تجريبي"), body: m.body.replace(/\{\s*الاسم\s*\}/g, "أ. معلم تجريبي") }; }), nt: demoNt() };
    if (p.action === "msgNtMine") return { nt: demoNt() };
    if (/^msgPush/.test(p.action)) throw new Error("غير متاح في التجربة.");
    if (p.action === "msgNtRead") { DEMO_NT.forEach(function (x) { if (!x.read && (p.all || (p.ids || []).indexOf(x.id) !== -1)) x.read = key(today) + " 10:00"; }); return { saved: true }; }
    if (p.action === "msgHide") { DEMO_MSGS.forEach(function (m) { if (m.id === p.id) m.hidden.push("me"); }); return { saved: true }; }
    throw new Error("غير متاح في التجربة.");
  }
  var DEMO_RECOPEN = {}; var DEMO_LINK = "";
  // مواعيد التعويض (وهمية): تأجيل من المعلم قبل ثلاثة أيام بلا موعد تعويض
  var DEMO_MK = [];
  // دورات المعلمين (Courses.gs): عدد مجالس ثابت، وطلاب بلا أكواد، والأجر عند الانتهاء
  var DEMO_TC = (function () {
    var me = "أ. معلم تجريبي", d0 = function (n) { var x = new Date(today.getFullYear(), today.getMonth(), today.getDate() - n); return key(x); };
    var C = [
      { id: "c1", teacher: me, title: "دورة السيرة", students: ["تالية", "خديجة"], total: 16, rate: 130, before: 9, state: "جارية", endMonth: "", days: "السبت 1:00م", note: "", created: d0(40) },
      { id: "c2", teacher: "أ. معلمة تجريبية", title: "دورة الخط", students: ["سلمى", "ريم", "جنى"], total: 8, rate: 150, before: 8, state: "انتهت", endMonth: DATA.month, days: "الأربعاء 5:00م", note: "", created: d0(60) }
    ];
    var A = [
      { id: "a1", course: "c1", date: d0(7), marks: { "تالية": "حضور", "خديجة": "حضور" }, postponed: false, counted: true, note: "" },
      { id: "a2", course: "c1", date: d0(3), marks: { "تالية": "حضور", "خديجة": "اعتذار" }, postponed: false, counted: true, note: "غزوة بدر" }
    ];
    function pub(c) {
      var recs = A.filter(function (a) { return a.course === c.id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      var done = c.before + recs.filter(function (a) { return a.counted; }).length;
      return { id: c.id, teacher: c.teacher, title: c.title, students: c.students.slice(), total: c.total, rate: c.rate, before: c.before, done: done, state: c.state, endMonth: c.endMonth,
        amount: c.total * c.rate, days: c.days, note: c.note, created: c.created, recs: JSON.parse(JSON.stringify(recs)) };
    }
    function recalc(c) {
      if (c.state === "ملغاة") return;
      var done = pub(c).done;
      if (done >= c.total) { c.state = "انتهت"; c.endMonth = DATA.month; } else { c.state = "جارية"; c.endMonth = ""; }
    }
    function find(id) { var c = C.filter(function (x) { return x.id === id; })[0]; if (!c) throw new Error("الدورة غير موجودة."); return c; }
    return {
      mine: function () { return C.filter(function (c) { return c.teacher === me && c.state !== "ملغاة"; }).map(pub); },
      pay: function () { var o = {}; C.forEach(function (c) { if (c.state === "انتهت" && c.endMonth === DATA.month) (o[c.teacher] = o[c.teacher] || []).push({ id: c.id, title: c.title, total: c.total, rate: c.rate, amount: c.total * c.rate }); }); return o; },
      call: function (p) {
        if (p.action === "tcList") return { courses: C.map(pub), teachers: [me, "أ. معلمة تجريبية"] };
        if (p.action === "tcSave") {
          var st = String(p.students || "").split(/[،,\n]+/).map(function (x) { return x.trim(); }).filter(String);
          if (!p.teacher || !String(p.title || "").trim() || !st.length || !(Number(p.total) > 0)) throw new Error("أكمل بيانات الدورة.");
          var c = p.id ? find(p.id) : { id: "c" + Date.now(), state: "جارية", endMonth: "", created: key(today) };
          Object.assign(c, { teacher: p.teacher, title: String(p.title).trim(), students: st, total: Number(p.total), rate: Number(p.rate) || 0, before: Number(p.before) || 0, days: p.days || "", note: p.note || "" });
          if (!p.id) C.push(c); recalc(c); return { saved: true, id: c.id, warning: "" };
        }
        if (p.action === "tcDelete") { var dc = find(p.id); if (A.some(function (a) { return a.course === dc.id; })) { dc.state = "ملغاة"; dc.endMonth = ""; return { saved: true, cancelled: true }; } C = C.filter(function (x) { return x !== dc; }); return { saved: true, deleted: true }; }
        if (p.action === "tcRecDel") { var ra = A.filter(function (a) { return a.id === p.rec; })[0]; if (!ra) throw new Error("التسجيل غير موجود."); A = A.filter(function (a) { return a !== ra; }); var rc = find(ra.course); recalc(rc); return { saved: true, course: pub(rc) }; }
        if (p.action === "tcRec") {
          var c2 = find(p.course);
          if (!p.date) throw new Error("اختر تاريخ المجلس.");
          var marks = {}; if (!p.postponed) c2.students.forEach(function (n) { if (!p.marks || !p.marks[n]) throw new Error("حدّد حالة " + n + "."); marks[n] = p.marks[n]; });
          var counted = !p.postponed && Object.keys(marks).some(function (k) { return marks[k] !== "اعتذار"; });
          var old = A.filter(function (a) { return a.course === c2.id && a.date === p.date; })[0];
          var doneNow = c2.before + A.filter(function (a) { return a.course === c2.id && a.counted && a !== old; }).length;
          if (counted && doneNow >= c2.total) throw new Error("اكتملت مجالس الدورة (" + c2.total + "). لزيادة العدد تواصل مع الإدارة.");
          var rec = old || { id: "a" + Date.now(), course: c2.id, date: p.date }; Object.assign(rec, { marks: marks, postponed: !!p.postponed, counted: counted, note: p.note || "" });
          if (!old) A.push(rec);
          var was = c2.state; recalc(c2);
          return { saved: true, course: pub(c2), finished: was !== "انتهت" && c2.state === "انتهت" };
        }
        throw new Error("عملية غير معروفة");
      }
    };
  })();
  // للتجربة بصفة معلم من حسابه: رمز يبدأ بـ S1. في localStorage
  function demoSessionTeacher() { try { return !ADMIN_DEMO && String(localStorage.getItem("ga-portal-token") || "").indexOf("S1.") === 0; } catch (e) { return false; } }
  (function () { var i = today.getDate() - 4; if (i >= 0) { DATA.units[0].members[0].cells[i] = ["", "pTeacher"]; DATA.units[1].members[1].cells[i] = ["", "pStudent"]; } })();
  window.PORTAL_DEMO = function (p) {
    return new Promise(function (ok) {
      setTimeout(function () {
        if (/^pf[A-Z]/.test(p.action)) { try { return ok(Object.assign({ ok: true }, DEMO_PF(p))); } catch (e) { return ok(Promise.reject(e)); } }
        if (p.action === "famFin") { try { return ok(demoProfileAction(p, ADMIN_DEMO && !p.as ? DEMO_ROLE : "teacher")); } catch (e) { return ok(Promise.reject(e)); } }
        if (/^mr[A-Z]/.test(p.action)) { try { return ok(Object.assign({ ok: true }, DEMO_MR(p))); } catch (e) { return ok(Promise.reject(e)); } }
        if (/^evg[A-Z]/.test(p.action)) { try { return ok(Object.assign({ ok: true }, DEMO_EVG(p))); } catch (e) { return ok(Promise.reject(e)); } }
        if (/^msg[A-Z]/.test(p.action)) { try { return ok(Object.assign({ ok: true }, DEMO_MSG(p))); } catch (e) { return ok(Promise.reject(e)); } }
        if (/^tc[A-Z]/.test(p.action)) { try { return ok(Object.assign({ ok: true }, DEMO_TC.call(p))); } catch (e) { return ok(Promise.reject(e)); } }
        if (p.action === "salList") return ok({ ok: true, month: p.month, rows: {}, courses: DEMO_TC.pay() });
        if (ADMIN_DEMO && !p.as) {
          if (p.action === "init") return ok({ ok: true, admin: true, adminHome: true, role: DEMO_ROLE, perms: DEMO_PERMS[DEMO_ROLE] || null, user: { admin: "المدير", sub: "المدير المساعد", cs: "خدمة العملاء" }[DEMO_ROLE], today: key(today), todayWeekday: tw, months: [DATA.month],
            teachers: [{ name: "أ. معلم تجريبي", allowWrite: true }, { name: "أ. معلمة تجريبية", allowWrite: true, onLeave: true }] });
          if (p.action === "overview") return ok({ ok: true, month: DATA.month, isCurrent: true, today: key(today), todayWeekday: tw, updated: key(today) + " 18:40",
            money: { label: DATA.month, financialMonth: DATA.month,
              report: { income: 146638, salaries: 40628, expenses: 40628, familiesCredit: 76034, net: 29975, incomeUsd: 50, familiesCreditUsd: 50 },
              families: { egp: { invoices: 168000, paid: 144838, due: 23162, credit: 9100, families: 176, unpaid: 21, partial: 6 },
                usd: { invoices: 75, paid: 50, due: 25, credit: 0, families: 3, unpaid: 1, partial: 0 } } },
            teachers: [
              { name: "أ. معلم تجريبي", ok: true, sessions: 46, hours: 34, evaluations: 2, bonus: 0, salary: 2380, beforeBonus: 2380, bonusLimit: 60, bonusValue: 250, counts: { done: 40, makeup: 4, absent: 2, pTeacher: 1, pStudent: 3 }, lastRecord: key(today), today: { scheduled: 3, recorded: 2, extra: 0, pending: ["طالب تأسيس"] } },
              { name: "أ. معلمة تجريبية", ok: true, onLeave: true, sessions: 29, hours: 31.08, evaluations: 0, bonus: 250, salary: 3435.83, beforeBonus: 3185.83, bonusLimit: 25, bonusValue: 250, counts: { done: 27, makeup: 2, absent: 0, pTeacher: 0, pStudent: 1 }, lastRecord: dates[Math.max(0, today.getDate() - 9)].key, today: { scheduled: 2, recorded: 0, extra: 0, pending: ["مجموعة أدب: طالبة أولى، طالبة ثانية", "طالبة رابعة"] } },
              { name: "أ. معلم ثالث", ok: false, error: "لا يوجد تبويب «" + DATA.month + "»" }
            ] });
          if (p.action === "evBooked") return ok({ ok: true, teachers: ["أ. معلم تجريبي", "أ. معلمة تجريبية"], list: DEMO_EV.map(function (x) { return { id: x.id, name: x.name, age: x.age, gender: x.gender, course: x.course, teacher: x.teacher, slot: x.slot, start: x.start, bookNote: x.bookNote, notified: x.notified, confirmed: x.unconfirmed ? false : true, report: x.state === "أُرسل" ? "sent" : "none", past: !x.cancelled && new Date(x.start).getTime() < Date.now(), cancelled: !!x.cancelled }; }) });
          if (p.action === "evBookingForm") { var fx = DEMO_EV.filter(function (x) { return x.id === p.id; })[0]; if (!fx) return ok({ ok: false, error: "هذه الاستمارة غير متاحة." });
            var FO = { none: "لم يُراجع بعد", exempt: "معفى من رسوم التقييم", pay: "مطلوب سداد الرسوم" }; fx.fee = fx.fee || { decision: "none", label: FO.none, by: "", at: "", site: "", siteNote: "", siteId: fx.id === "ق.033" ? "" : "1" + fx.id.slice(-3) };
            fx.fee.options = FO; return ok({ ok: true, name: fx.name, countryAnswer: fx.id === "ق.031" ? "نعم" : "لا", fee: fx.fee, canDecideFee: true,
              fields: [["اسم الطالب الثلاثي", fx.name], ["السن", fx.age], ["بلد الإقامة", fx.country], ["الدورة المختارة", fx.course], ["من اليمن أو فلسطين أو السودان؟ (إجابة الأسرة)", fx.id === "ق.031" ? "نعم" : "لا"], ["موعد التقييم الحالي", fx.slot], ["رقم الطلب في الموقع", fx.fee.siteId]] }); }
          if (p.action === "evFeeDecide" || p.action === "evFeeSync") { var dx = DEMO_EV.filter(function (x) { return x.id === p.id; })[0]; if (!dx || !dx.fee) return ok({ ok: false, error: "افتح الاستمارة أولًا." });
            if (p.action === "evFeeDecide") { if (p.decision !== "exempt" && p.decision !== "pay") return ok({ ok: false, error: "اختر قرارًا." }); dx.fee.decision = p.decision; dx.fee.label = dx.fee.options[p.decision]; dx.fee.by = "مستخدم تجريبي"; dx.fee.at = "الآن"; dx.feeTries = 0; }
            dx.feeTries = (dx.feeTries || 0) + 1;
            if (!dx.fee.siteId) { dx.fee.site = "none"; dx.fee.siteNote = "لا يوجد طلب مقابل في الموقع (سُجّل الطالب من البورتال لا من فورم الموقع)"; }
            else if (dx.feeTries === 1) { dx.fee.site = "fail"; dx.fee.siteNote = "تعذّر: رد الموقع 503 (تجربة)"; } else { dx.fee.site = "ok"; dx.fee.siteNote = "تم الآن"; }
            return ok({ ok: true, saved: true, fee: dx.fee }); }
          if (p.action === "evConfirm") { var qx = DEMO_EV.filter(function (x) { return x.id === p.id; })[0]; if (!qx) return ok({ ok: false, error: "التقييم غير موجود." }); qx.unconfirmed = false; qx.notified = "الآن"; return ok({ ok: true, confirmed: true, id: p.id, mailed: true }); }
          if (p.action === "evCancel") { var cx = DEMO_EV.filter(function (x) { return x.id === p.id; })[0]; if (!cx) return ok({ ok: false, error: "التقييم غير موجود." }); cx.cancelled = true; cx.bookNote = (cx.bookNote ? cx.bookNote + "\n" : "") + "أُلغي الآن" + (p.reason ? " — السبب: " + p.reason : ""); return ok({ ok: true, cancelled: true, mailed: true }); }
          if (p.action === "evBook") { var slot = p.start.replace("T", " ") + " (بتوقيت القاهرة)"; if (p.id) { var bx = DEMO_EV.filter(function (x) { return x.id === p.id; })[0]; bx.cancelled = false; bx.teacher = p.teacher; bx.slot = slot; bx.start = new Date(p.start + ":00+02:00").toISOString(); bx.notified = "الآن"; bx.unconfirmed = false; return ok({ ok: true, saved: true, id: p.id, slot: slot, mailed: true }); }
            var nid = "ق.0" + (40 + DEMO_EV.length); DEMO_EV.unshift({ id: nid, name: p.name, age: p.age, gender: p.gender, course: p.course, cat: /التأسيس/.test(p.course) ? "تأسيس" : "أدب", slot: slot, start: new Date(p.start + ":00+02:00").toISOString(), bookNote: p.note, state: "", form: null, teacher: p.teacher, notified: "الآن" }); return ok({ ok: true, saved: true, id: nid, slot: slot, mailed: true }); }
          if (p.action === "evals") return ok({ ok: true, teachers: ["أ. معلم تجريبي", "أ. معلمة تجريبية"], evals: EVALS });
          if (p.action === "evalSetup") return ok({ ok: true, families: [{ id: "س.0001", name: "ولي أمر تجريبي" }], teachers: ["أ. معلم تجريبي", "أ. معلمة تجريبية"] });
          if (p.action === "evalTeacherInfo") return ok({ ok: true, groups: [{ start: 6, label: "مجموعة أدب: طالبة أولى، طالبة ثانية" }], singles: [{ code: "ط.9001", label: "طالب تجريبي أول (ط.9001) — مجلس فردي" }] });
          if (p.action === "evalRegister" && p.linkCode) return ok({ ok: true, code: p.linkCode, familyId: "س.0001", existed: true, linked: true, filled: [], message: "✓ أُضيف إلى " + p.teacher });
          if (p.action === "evalRegister") return ok({ ok: true, code: "ط.9100", familyId: "س.0002", existed: false, filled: [], message: "✓ " + p.name + " أُضيف إلى " + p.teacher + "\n\"" + DATA.month + "\": أُضيف في العمود H" });
          if (p.action === "assignEval") return ok({ ok: true, saved: true });
          if (p.action === "collectReport") return ok({ ok: true, month: DATA.month, today: key(today), payments: 280,
            late: [{ id: "س.0001", name: "أ. ولي أمر تجريبي", invoice: 600, paid: 0, remaining: 600, previous: 0, usd: false, phone: "201000000001", lastDate: "", lastAmount: 0, daysSince: null },
              { id: "س.0002", name: "أ. أسرة تجريبية", invoice: 900, paid: 400, remaining: 550, previous: 50, usd: false, phone: "201000000002", lastDate: "2026-10-05", lastAmount: 400, daysSince: 23 },
              { id: "س.0003", name: "أ. أسرة ثانية", invoice: 40, paid: 0, remaining: 40, previous: 0, usd: true, phone: "", lastDate: "2026-10-20", lastAmount: 25, daysSince: 8 }],
            health: { unknown: [{ row: 12, name: "أ. اسم غير مطابق", amount: 500, month: DATA.month }], duplicates: [{ row: 301, firstRow: 300, name: "أ. أسرة تجريبية", amount: 500, month: DATA.month, date: key(today) }], future: [] } });
          if (p.action === "stCall") {
            var a = p.arg || {};
            if (p.fn === "getTeacherStatusData") return ok({ ok: true, result: { month: DATA.month, teachers: [{ name: "أ. معلم تجريبي", state: "active", students: ["طالب تجريبي أول"] }, { name: "أ. معلمة تجريبية", state: "leave", students: ["طالبة أولى", "طالبة ثانية"] }] } });
            if (p.fn === "inspectStudent") return ok({ ok: true, result: { verdict: { level: "green", text: "نشط ويحضر بانتظام", curAttended: 4 }, mainActive: true, month: DATA.month, pkg: 8,
              warnings: [], places: [{ teacher: "أ. معلم تجريبي", month: DATA.month, days: "الأحد", attended: 4, last: "26/10" }], events: [{ date: "26/10", kind: "حضر", note: "", teacher: "أ. معلم تجريبي", minutes: 60 }],
              log: [], scope: "quick", checked: 1, total: 2, failed: [] } });
            return ok({ ok: true, result: { message: "✓ تم (" + p.fn + ") " + (a.code || a.fid || a.name || "") } });
          }
          if (p.action === "stuData") return ok({ ok: true, month: DATA.month, teachers: demoTeachers,
            families: PAYS.fams.map(function (f) { return { id: f.id, name: f.name, price: 100 }; }),
            students: demoStudents.map(function (s) { return Object.assign({}, s, { parent: demoFamily(s.fid).name, teachers: s.courses.map(function (c) { return c.teacher; }).join("، "), used: 3 }); }) });
          if (p.action === "stuCheck" && p.dup) {   // فحص الطالب المكرر: الاسم الأول نفسه عند طالب تجريبي
            var w0 = String(p.name || "").trim().split(/\s+/)[0];
            return ok({ ok: true, dups: demoStudents.filter(function (s) { return w0 && String(s.name).split(/\s+/)[0] === w0; }).slice(0, 3).map(function (s) {
              return { code: s.code, name: s.name, parent: demoFamily(s.fid).name, fid: s.fid, teachers: s.courses.map(function (c) { return c.teacher; }).join("، "), active: true, why: "الأسرة نفسها", strong: false }; }) });
          }
          if (p.action === "stuCheck") return ok({ ok: true, candidates: [] });
          if (p.action === "stuLeaveInfo") {
            var member = demoStudents.find(function (s) { return s.code === p.code; });
            var group = member && member.courses.find(function (c) { return c.teacher === p.teacher && c.group; });
            return ok({ ok: true, inGroup: !!group, groupLabel: group && group.cat, hasSessions: false, others: [], stopped: [], defaultCategory: "مجلس فردي", reason: "الطالب ليس في مجموعة لدى هذا المعلم." });
          }
          if (p.action === "stuTeacherInfo") return ok({ ok: true, hasStudent: p.code === "ط.9001" && p.teacher === "أ. معلم تجريبي", groups: [{ start: 6, label: "مجموعة أدب: طالبة أولى، طالبة ثانية" }], singles: [{ code: "ط.9001", label: "طالب تجريبي أول (ط.9001) — مجلس فردي" }] });
          if (p.action === "stuRegister") return ok({ ok: true, reg: { code: "ط.9100", name: p.name, parent: p.newFamily ? "أ. " + p.parent : p.parent, familyId: p.newFamily ? "س.0300" : "س.0002", price: p.price,
            firstMonth: p.startDate && p.firstDays ? { applies: true, sessions: 3, monthly: Number(p["package"]), total: 3 * Number(p.price) } : null, evalFee: p.evalFee ? Number(p.evalFee) : 0 },
            message: p.teacher ? "✓ " + p.name + " أُضيف إلى " + p.teacher + "\n\"" + DATA.month + "\": أُضيف في العمود H" : "" });
          if (p.action === "stuAdd" || p.action === "stuMove") return ok({ ok: true, message: "✓ تم: " + p.code + (p.action === "stuMove" ? " نُقل من " + p.fromTeacher : " أُضيف") + " إلى " + p.teacher });
          if (p.action === "payInit") return ok({ ok: true, currentMonth: DATA.month, firstMonthNote: false, months: [DATA.month], methods: ["فودافون كاش", "إنستاباي", "تحويل بنكي", "نقدًا"],
            families: [{ id: "س.0001", name: "ولي أمر تجريبي", kids: "طالب تجريبي أول" }, { id: "س.0002", name: "أسرة تجريبية", kids: "طالبة أولى، طالبة ثانية" }, { id: "س.0003", name: "أسرة ثانية", kids: "طالبة ثالثة" }] });
          if (p.action === "payDue") return ok({ ok: true, list: PAYS.fams.filter(function (f) { return f.remaining > 0; }).map(function (f) { return { id: f.id, name: f.name, invoice: f.invoice, paid: f.paid, remaining: f.remaining, previous: f.previous, status: f.status, none: f.paid === 0, usd: f.usd }; }) });
          if (p.action === "invoiceList") return ok({ ok: true, month: DATA.month, currentMonth: DATA.month, nextMonth: "", families: PAYS.fams.map(function (f) { return { code: f.id, name: f.name, remaining: f.remaining, currency: f.usd ? "$" : "ج", sent: false }; }) });
          if (p.action === "sentMark") return ok({ ok: true });
          if (p.action === "payStatus") return ok(PAYS.status(p.familyId));
          if (p.action === "paySave" && !p.force && PAYS.find(p.familyId).payments.some(function (x) { return x.month === p.month && x.amount === Number(p.amount); })) return ok(Promise.reject(new Error("DUP:بتاريخ 05/10/2026")));
          if (p.action === "paySave") { var pf = PAYS.find(p.familyId); pf.paid += Number(p.amount); pf.remaining = Math.max(0, pf.invoice + pf.previous - pf.paid); pf.status = pf.remaining ? "دفع جزئي" : "تم السداد";
            pf.payments.unshift({ date: fmt(today), amount: Number(p.amount), month: p.month, method: p.method, notes: p.notes }); return ok(PAYS.status(p.familyId)); }
          if (/^wl/.test(p.action)) { try { return ok(WLD.call(p)); } catch (err) { return ok(Promise.reject(err)); } }
          if (p.action === "search") return ok({ ok: true, reports: [{ date: key(today), teacher: "أ. معلم تجريبي", unit: "طالب تجريبي أول", status: "حضر", minutes: "60", studied: "قصيدة الأطلال.", homework: "حفظ خمسة أبيات.", by: "المعلم" }] });
        }
        if (p.action === "calLink") { DEMO_LINK = p.unitKey || ""; return ok({ ok: true, linked: true }); }
        if (p.action === "init") {
          var sch = {}; sch[key(today)] = [{ from: "17:00", to: "18:00", mins: 60, title: DATA.units[1].title, kind: "session", unitKey: DATA.units[1].key },
            { from: "15:00", to: "15:45", mins: 45, title: DATA.units[0].title, kind: "session", unitKey: DATA.units[0].key },
            { from: "18:30", to: "19:00", mins: 30, title: "تقييم يوسف علي", kind: "eval", name: "يوسف علي" },
            { from: "19:00", to: "19:45", mins: 45, title: "مجلس قرآن — " + DATA.units[3].title, kind: "session", unitKey: DATA.units[3].key },
            { from: "20:00", to: "20:45", mins: 45, title: "مجلس محمد الزواوي", kind: "session", unitKey: DEMO_LINK || undefined }];
          var d2 = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 2); sch[key(d2)] = [{ from: "16:00", to: "17:00", mins: 60, title: DATA.units[2] ? DATA.units[2].title : DATA.units[0].title, kind: "session", unitKey: (DATA.units[2] || DATA.units[0]).key }];
          var nf = {}, nm = new Date(today.getFullYear(), today.getMonth() + 1, 6); nf[DATA.units[1].key] = key(nm);
          return ok(JSON.parse(JSON.stringify(Object.assign({ ok: true, admin: ADMIN_DEMO, schedule: sch, nextFirst: nf, recLimitH: 12, recOpen: DEMO_RECOPEN, makeups: DEMO_MK, mkLastDay: 27, tcourses: DEMO_TC.mine() }, DATA, demoSessionTeacher() ? { role: "teacher" } : {}, ADMIN_DEMO ? { teacher: p.as } : {}))));
        }
        if (p.action === "stats") return ok({ ok: true, stats: { ok: true, name: p.as || "أ. معلم تجريبي", month: DATA.month, sessions: 46, hours: 34, evaluations: 2, absentExcluded: { sessions: 2, hours: 3.5 }, salary: 2380, bonus: 0, bonusLimit: 60,
          counts: { done: 40, makeup: 4, absent: 2, pTeacher: 1, pStudent: 3 },
          list: [{ name: "طالب تجريبي أول", code: "ط.9001", done: 8, makeup: 1, absent: 0, pTeacher: 0, pStudent: 1, minutes: 540, last: key(today) },
            { name: "طالبة ثانية", code: "ط.9003", done: 5, makeup: 0, absent: 2, pTeacher: 1, pStudent: 2, minutes: 300, last: dates[Math.max(0, today.getDate() - 6)].key },
            { name: "طالب تأسيس", code: "ط.9005", done: 0, makeup: 0, absent: 0, pTeacher: 0, pStudent: 0, minutes: 0, last: "" },
            { name: "طالب القرآن", code: "ط.9006", done: 3, makeup: 0, absent: 0, pTeacher: 0, pStudent: 0, minutes: 135, last: key(today) }] } });
        if (p.action === "evaluation") { DATA.evals = DATA.evals || {}; DATA.evals[p.date] = Number(p.count) || ""; return ok({ ok: true, saved: true, date: p.date, count: Number(p.count) || 0 }); }
        if (p.action === "addEval") { DATA.evals[p.date] = (Number(DATA.evals[p.date]) || 0) + 1; EVALS.unshift({ id: "ت." + Date.now(), date: p.date, teacher: "أ. معلم تجريبي", name: p.name, gender: p.gender, age: p.age, category: p.category, report: p.report, status: "جديد" }); return ok({ ok: true, saved: true, count: DATA.evals[p.date] }); }
        if (p.action === "history") return ok({ ok: true, reports: reports[p.unitKey] || [] });
        // الدفعة الثالثة: حسابي وطلابي وطلباتي
        if (p.action === "me") return ok({ ok: true, me: { name: "أ. معلم تجريبي", email: "teacher@example.com", role: "معلم", tags: ["أدب", "تأسيس"], tfa: false }, sal: { paid: false, extra: 100, deduct: 50, note: "تأخر في تسجيل مجلسين" } });
        if (p.action === "holidayList" || p.action === "pubEventAdd" || p.action === "pubEventRemove" || p.action === "pubTeacherGroups") {
          DEMO_PT = DEMO_PT || [{ name: "أ. معلم تجريبي", groups: ["أدب رجال", "تأسيس رجال"] }, { name: "أ. معلمة تجريبية", groups: ["أدب نساء"] }];
          if (p.action === "pubTeacherGroups") DEMO_PT.forEach(function (t) { if (t.name === p.name) t.groups = p.groups; });
          DEMO_PUB = DEMO_PUB || [{ id: "g1", audience: "كل المعلمين", name: "لقاء غراس", date: key(today), time: "20:00", minutes: 60 }];
          if (p.action === "pubEventAdd") DEMO_PUB.unshift({ id: "g" + Date.now(), audience: p.audience, name: p.name, date: p.date, time: p.time, minutes: Number(p.minutes) || 60 });
          if (p.action === "pubEventRemove") DEMO_PUB = DEMO_PUB.filter(function (x) { return x.id !== p.id; });
          return ok({ ok: true, saved: true, teachers: 12, holidays: [], events: DEMO_PUB, teachers: DEMO_PT, audiences: [{ label: "كل المعلمين", teachers: 12 }, { label: "معلمو الأدب", teachers: 5 }, { label: "معلمات الأدب", teachers: 7 }, { label: "معلمو التأسيس", teachers: 0 }, { label: "معلمات التأسيس", teachers: 2 }] });
        }
        if (p.action === "tfaStart") return ok({ ok: true, challenge: "demo", to: "te•••@example.com" });
        if (p.action === "tfaConfirm") return ok(p.code === "123456" ? { ok: true, on: true, device: "D1.demo.x" } : Promise.reject(new Error("الرمز غير صحيح. (في التجربة: 123456)")));
        if (p.action === "tfaOff") return ok(p.password === "demo1234" ? { ok: true, on: false } : Promise.reject(new Error("كلمة السر غير صحيحة.")));
        if (p.action === "pwChange") return ok(p.old === "demo1234" ? { ok: true, done: true } : Promise.reject(new Error("كلمة السر الحالية غير صحيحة.")));
        if (p.action === "stuReports") { var all = [].concat.apply([], Object.keys(reports).map(function (k) { return reports[k]; })); return ok({ ok: true, reports: all.slice(0, 5) }); }
        if (p.action === "evMine") return ok({ ok: true, list: DEMO_EV.filter(function (x) { return x.teacher === "أ. معلم تجريبي"; }) });
        if (p.action === "evSave") { var ex = DEMO_EV.filter(function (x) { return x.id === p.id; })[0]; ex.form = p.form; ex.state = p.draft ? "مسودة" : "أُرسل"; if (!p.draft) ex.sentAt = key(today) + " 07:00"; return ok({ ok: true, saved: true, item: ex, warn: "" }); }
        if (p.action === "reqMine" || p.action === "reqList") { DEMO_REQ = DEMO_REQ || []; return ok(p.action === "reqMine" ? { ok: true, list: DEMO_REQ.slice().reverse() } : { ok: true, pending: DEMO_REQ.filter(function (x) { return x.state === "بانتظار الرد"; }), done: DEMO_REQ.filter(function (x) { return x.state !== "بانتظار الرد"; }) }); }
        if (p.action === "reqSave") {
          DEMO_REQ = DEMO_REQ || [];
          if (!p.type || (p.type === "إجازة" && !p.from) || (p.type === "اعتذار عن طالب" && !String(p.details || "").trim())) return ok(Promise.reject(new Error("أكمل بيانات الطلب.")));
          var rq = { id: String(DEMO_REQ.length + 1), time: key(today) + " 06:00", teacher: "أ. معلم تجريبي", type: p.type, about: p.about || "", scope: p.scope || "", date: p.type === "إجازة" ? p.from + (p.to && p.to !== p.from ? " إلى " + p.to : "") : (p.scope === "مرة واحدة" ? p.date : ""), newTime: p.newTime || "", details: p.details || "", state: "بانتظار الرد", reply: "", replyTime: "", replyBy: "" };
          DEMO_REQ.push(rq); return ok({ ok: true, saved: true, req: rq });
        }
        if (p.action === "recAsk" && String(p.note || "").trim().length < 5) return ok(Promise.reject(new Error("اكتب سبب فوات تسجيل المجلس.")));
        if (p.action === "recAsk") { DEMO_REQ = DEMO_REQ || []; var ra = { id: String(DEMO_REQ.length + 1), time: key(today) + " 06:00", teacher: "أ. معلم تجريبي", type: "فتح تسجيل مجلس", about: p.title || "", scope: "مرة واحدة", date: p.date, newTime: p.unitKey, details: "انتهت مهلة تسجيل المجلس (12 ساعة من موعده)." + (p.note ? "\n" + p.note : ""), state: "بانتظار الرد", reply: "", replyTime: "", replyBy: "" }; DEMO_REQ.push(ra); return ok({ ok: true, saved: true, req: ra }); }
        if (p.action === "mkSet") {
          var late = p.date.slice(0, 7) !== p.postDate.slice(0, 7) || (key(today).slice(0, 7) === p.postDate.slice(0, 7) && today.getDate() > 27);
          var mu = DATA.units.filter(function (u) { return u.key === p.unitKey; })[0];
          var mx = { id: p.id || "m" + Date.now(), unitKey: p.unitKey, title: mu.title, names: mu.members.filter(function (m) { return p.codes.indexOf(m.code) !== -1; }).map(function (m) { return m.name; }).join("، "),
            codes: p.codes, postDate: p.postDate, kind: "تأجيل من المعلم", date: p.date, time: p.time, mins: Number(p.mins) || 60, state: late && !ADMIN_DEMO ? "بانتظار موافقة الإدارة" : "مجدول" };
          DEMO_MK = DEMO_MK.filter(function (x) { return x.id !== mx.id; }).concat([mx]);
          return ok({ ok: true, saved: true, makeup: mx, needsApproval: mx.state !== "مجدول" });
        }
        if (p.action === "mkCancel") { DEMO_MK = DEMO_MK.filter(function (x) { return x.id !== p.id; }); return ok({ ok: true, saved: true, id: p.id }); }
        if (p.action === "recOpen") { var until = Date.now() + 24 * 36e5; DEMO_RECOPEN[p.date + "|" + p.unitKey] = until; return ok({ ok: true, date: p.date, unitKey: p.unitKey, until: until }); }
        if (p.action === "reqDecide") { var rr = (DEMO_REQ || []).filter(function (x) { return x.id === p.id; })[0]; rr.state = p.decision === "ok" ? "موافق عليه" : "مرفوض"; rr.reply = p.reply || ""; rr.replyTime = key(today) + " 06:05"; rr.replyBy = "المدير"; if (rr.type === "فتح تسجيل مجلس" && p.decision === "ok") DEMO_RECOPEN[rr.date + "|" + rr.newTime] = Date.now() + 24 * 36e5; return ok({ ok: true, saved: true, req: rr }); }
        if (p.action === "save") {
          var colors = {}; DATA.statuses.forEach(function (s) { colors[s.key] = s; });
          var out = {};
          p.members.forEach(function (m) { out[m.col] = [colors[m.status].minutes ? Number(m.minutes) : "", m.status]; });
          if (p.report) (reports[p.unitKey] = reports[p.unitKey] || []).unshift(Object.assign({ date: p.date, status: "حضر" }, p.report, { images: [], imagesN: (p.report.images || []).length }));
          return ok({ ok: true, saved: true, cells: out, reportSaved: !!p.report && Object.keys(p.report).some(function (k) { return String(p.report[k] || "").trim(); }) });
        }
      }, 300);
    });
  };
})();
