/* عامل الخدمة لإشعارات بورتال غراس: يعرض الإشعار الواصل من الخادم، وعند الضغط عليه يفتح البورتال.
   لا يخزّن أي صفحة ولا ملف، فلا يغيّر شيئًا في تحميل البورتال. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: "بورتال غراس", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "بورتال غراس", {
    body: d.body || "", tag: d.tag || undefined, renotify: !!d.tag, dir: "rtl", lang: "ar",
    icon: "/icon-192.png", badge: "/icon-32.png", data: { url: d.url || "/next/" }
  }));
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || "/next/", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.indexOf(self.location.origin) === 0 && "focus" in list[i]) return list[i].focus().then(function (c) { if (c && "navigate" in c) { try { c.postMessage({ type: "nt-open" }); } catch (x) {} } return c; });
    }
    return self.clients.openWindow(url);
  }));
});
