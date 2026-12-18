/* فحص صحة بورتال غراس لخدمة مراقبة خارجية (مثل UptimeRobot): GET /health
   يتصل فعلًا بتطبيق Apps Script ويطلب منه ping، فلا يكفي أن تكون صفحة Cloudflare تعمل.
   يرد 200 إن رد الخادم بصيغة JSON (حتى لو رفض الطلب لعدم وجود رمز، فالمهم أنه حي)، و503 إن تعذّر أو تأخر.
   لا يرسل أي رمز ولا بيانات، ولا يقرأ شيئًا من الشيتات. */
const GAS = "https://script.google.com/macros/s/AKfycbz_QkR8KfWQhhJNJZBVhUAnAemhYj87oOUsdN8J4RqxQQ4I9ZeOQa5g9gGvwHe5ELM/exec";
const TIMEOUT_MS = 20000;

function reply(obj, status) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function onRequestGet() {
  const t0 = Date.now();
  try {
    const r = await fetch(GAS, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "ping" }), redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) });
    const tx = await r.text();
    const ms = Date.now() - t0;
    if (tx.charAt(0) === "{") return reply({ ok: true, ms: ms });
    return reply({ ok: false, error: "رد غير متوقع من الخادم", status: r.status, ms: ms }, 503);
  } catch (e) {
    return reply({ ok: false, error: "تعذّر الوصول إلى الخادم أو تأخر", ms: Date.now() - t0 }, 503);
  }
}
