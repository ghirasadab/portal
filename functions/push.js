/* إرسال إشعارات المتصفح (Web Push) من خادم البورتال (Apps Script) إلى أجهزة المستخدمين.
   لماذا هنا؟ Apps Script لا يوقّع ES256 ولا يشفّر بتشفير Web Push، أما Cloudflare فيملك WebCrypto كاملًا.
   الدالة بلا حالة ولا أسرار: مفتاح VAPID يحفظه Apps Script في خصائصه ويرسله مع كل طلب عبر https،
   ولا تقبل إلا نقاط نهاية خدمات الدفع المعروفة (جوجل وموزيلا وأبل ومايكروسوفت)، فلا تصلح لإرسال شيء إلى مواقع أخرى.
   المسارات:
     GET  /push?gen=1  ← يولّد زوج مفاتيح VAPID جديدًا (يُستعمل مرة واحدة من إعداد الخادم)
     POST /push        ← { vapid:{pub,priv}, subs:[{endpoint,keys:{p256dh,auth}}], payload:{title,body,url,tag} }
                          يرد { ok:true, results:[{status}] }؛ الحالة 404 أو 410 تعني أن الاشتراك انتهى فيُحذف. */
const ALLOWED_HOSTS = [/(^|\.)googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
const MAX_SUBS = 60, MAX_BODY = 200000, SUBJECT = "https://portal.ghiras-adab.com";
const enc = new TextEncoder();

const b64u = (buf) => { let s = ""; new Uint8Array(buf).forEach((c) => { s += String.fromCharCode(c); }); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const unb64u = (s) => { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const bin = atob(s), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; };
const cat = (...a) => { const n = a.reduce((t, x) => t + x.length, 0), o = new Uint8Array(n); let p = 0; a.forEach((x) => { o.set(x, p); p += x.length; }); return o; };

function reply(obj, status) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

async function genKeys() {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  return { publicKey: b64u(pub), privateKey: jwk.d };
}

// توقيع VAPID: JWT بـ ES256 لنطاق خدمة الدفع
async function vapidHeader(endpoint, vapid) {
  const pub = unb64u(vapid.pub);
  const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), d: vapid.priv, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + body)));
  return "vapid t=" + head + "." + body + "." + b64u(sig) + ", k=" + vapid.pub;
}

// تشفير الحمولة بـ aes128gcm (RFC 8291)
async function encrypt(sub, text) {
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const secret = await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256);
  const hk = async (salt, ikm, info, bits) => {
    const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, bits));
  };
  const ikm = await hk(auth, new Uint8Array(secret), cat(enc.encode("WebPush: info\0"), uaPub, asPub), 256);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hk(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 128);
  const nonce = await hk(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 96);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const data = cat(enc.encode(text), new Uint8Array([2]));   // 2 = آخر سجل
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, data));
  const rs = new Uint8Array([0, 0, 16, 0]);   // حجم السجل 4096
  return cat(salt, rs, new Uint8Array([65]), asPub, ct);
}

async function sendOne(sub, payload, vapid) {
  try {
    const u = new URL(sub.endpoint);
    if (u.protocol !== "https:" || !ALLOWED_HOSTS.some((r) => r.test(u.hostname))) return { status: 400, error: "نقطة نهاية غير مسموحة" };
    if (!sub.keys || !sub.keys.p256dh || !sub.keys.auth) return { status: 400, error: "اشتراك ناقص" };
    const body = await encrypt(sub, payload);
    const r = await fetch(sub.endpoint, {
      method: "POST", body,
      headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "normal", Authorization: await vapidHeader(sub.endpoint, vapid) }
    });
    return { status: r.status };
  } catch (e) { return { status: 0, error: String((e && e.message) || e).slice(0, 80) }; }
}

export async function onRequestGet(ctx) {
  if (new URL(ctx.request.url).searchParams.get("gen")) return reply(Object.assign({ ok: true }, await genKeys()));
  return reply({ ok: true, service: "web-push", note: "يقبل POST من خادم البورتال" });
}

export async function onRequestPost(ctx) {
  const text = await ctx.request.text();
  if (text.length > MAX_BODY) return reply({ ok: false, error: "الطلب كبير" }, 413);
  let req; try { req = JSON.parse(text); } catch (e) { return reply({ ok: false, error: "طلب غير صالح" }, 400); }
  const v = req.vapid || {}, subs = Array.isArray(req.subs) ? req.subs.slice(0, MAX_SUBS) : [];
  if (!v.pub || !v.priv || !subs.length || !req.payload) return reply({ ok: false, error: "طلب ناقص" }, 400);
  const p = req.payload, payload = JSON.stringify({ title: String(p.title || "").slice(0, 120), body: String(p.body || "").slice(0, 300), url: String(p.url || "/"), tag: String(p.tag || "") });
  const results = await Promise.all(subs.map((s) => sendOne(s, payload, v)));
  return reply({ ok: true, results });
}

