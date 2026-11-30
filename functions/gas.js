/* وسيط تجريبي بين المتصفح وتطبيق Apps Script (Cloudflare Pages Function، المسار /gas).
   لا تستعمله الواجهة إلا في وضع القياس (?perf=1&proxy=1)، فلا يتأثر المستخدمون العاديون.
   الفكرة: القياس أثبت أن الرد يضيع أحيانًا بين المتصفح وخادم جوجل (الطلب `echo` الثاني يعلق بلا رد)
   مع أن التنفيذ انتهى. هنا يتصل Cloudflare بجوجل ويتتبع التحويل، ويعيد جلب الرد (قراءة آمنة التكرار) إن علق.
   لا يعيد إرسال الطلب نفسه (POST) أبدًا، فلا تتكرر كتابة. لا يسجّل رمز الجلسة ولا محتوى الطلب. */
const ALLOW = ["NOZUWhJWZ", "gGvwHe5ELM"];   // نهايات معرّفات التطبيقين المسموحين: الاختبار والأساسي
const MAX_BODY = 1500000;
const POST_MS = 40000;
const ECHO_MS = [2500, 2500, 4000];

function reply(obj, status, h) {
  return new Response(typeof obj === "string" ? obj : JSON.stringify(obj), {
    status: status || 200,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, h || {})
  });
}

// فحص سريع: فتح /gas في المتصفح يكتب رسالة قصيرة إن كان الوسيط منشورًا (وإلا تظهر صفحة البوابة).
export async function onRequestGet() {
  return reply({ ok: true, service: "gas-proxy", note: "للقياس فقط؛ يقبل POST" });
}

export async function onRequestPost(ctx) {
  const t0 = Date.now(), req = ctx.request;
  const u = new URL(req.url).searchParams.get("u") || "";
  const m = u.match(/^https:\/\/script\.google\.com\/macros\/s\/([\w-]+)\/exec$/);
  if (!m || !ALLOW.some(function (t) { return m[1].endsWith(t); })) return reply({ ok: false, error: "وجهة غير مسموحة" }, 403);
  const body = await req.text();
  if (body.length > MAX_BODY) return reply({ ok: false, error: "الطلب كبير" }, 413);
  let r;
  try {
    r = await fetch(u, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: body, redirect: "manual", signal: AbortSignal.timeout(POST_MS) });
  } catch (e) {
    return reply({ ok: false, error: "تعذّر الوصول إلى الخادم" }, 504, { "x-gas-post": String(Date.now() - t0), "x-gas-ea": "0" });
  }
  const tp = Date.now() - t0, loc = r.headers.get("location");
  const hdr = function (te, ea) { return { "x-gas-post": String(tp), "x-gas-echo": String(te), "x-gas-ea": String(ea) }; };
  if (!(r.status >= 300 && r.status < 400 && loc)) {   // رد مباشر بلا تحويل
    let tx = ""; try { tx = await r.text(); } catch (e) {}
    return reply(tx || { ok: false, error: "رد فارغ" }, tx ? 200 : 502, hdr(0, 0));
  }
  if (!/^https:\/\/script\.googleusercontent\.com\//.test(loc)) return reply({ ok: false, error: "تحويل غير متوقع" }, 502, hdr(0, 0));
  for (let i = 0; i < ECHO_MS.length; i++) {
    const t1 = Date.now();
    try {
      const e = await fetch(loc, { redirect: "follow", signal: AbortSignal.timeout(ECHO_MS[i]) });
      const tx = await e.text();
      if (e.ok && tx && tx.charAt(0) === "{") return reply(tx, 200, hdr(Date.now() - t1, i + 1));
    } catch (e) { /* مهلة أو انقطاع: نعيد الجلب */ }
  }
  return reply({ ok: false, error: "لم يصل رد جوجل" }, 504, hdr(0, ECHO_MS.length));
}
