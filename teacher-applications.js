(function () {
  "use strict";

  var site = window.PORTAL_SITE || "https://ghiras-adab.com";
  var endpoint = site + "/wp-admin/admin-post.php";
  var source = site;
  var dialog, frame, feedback, openButton, sessionStarted = false, launchSequence = 0;
  var frameTimeout, accessPending = false, lastAccessCheck = 0;

  function connect(launch, mode) {
    return launch().then(function (result) {
      if (!result || typeof result.ticket !== "string" || !result.ticket) {
        throw new Error("تعذّر بدء جلسة المراجعة.");
      }
      return fetch(endpoint + "?action=ghta_portal_connect", {
        method: "POST",
        credentials: "include",
        body: new URLSearchParams({ ticket: result.ticket, format: "json", mode: mode })
      });
    }).then(function (response) {
      return response.json().then(function (reply) {
        if (!response.ok || !reply.success) {
          throw new Error(reply.data && reply.data.message || "تعذّر الاتصال بمراجعة الطلبات.");
        }
        return reply.data;
      });
    });
  }

  function refreshAccess(launch) {
    if (accessPending || Date.now() - lastAccessCheck < 10000) return;
    lastAccessCheck = Date.now();
    accessPending = true;
    connect(launch, "probe").then(function (result) {
      openButton.hidden = !result || result.allowed !== true;
    }).catch(function () {
      openButton.hidden = true;
    }).finally(function () {
      accessPending = false;
    });
  }

  function closeReview() {
    launchSequence++;
    clearTimeout(frameTimeout);
    if (frame) frame.src = "about:blank";
  }

  function showReview(launch) {
    var sequence = ++launchSequence;
    feedback.textContent = "جارٍ فتح طلبات تقديم المعلمين…";
    feedback.hidden = false;
    dialog.showModal();
    connect(launch, "session").then(function () {
      if (!dialog.open || sequence !== launchSequence) return;
      sessionStarted = true;
      frame.src = endpoint + "?action=ghta_portal_review";
      frameTimeout = setTimeout(function () {
        feedback.textContent = "تعذّر عرض الطلبات. أغلق النافذة وافتحها مرة أخرى.";
      }, 12000);
    }).catch(function (error) {
      if (dialog.open && sequence === launchSequence) {
        feedback.textContent = error.message || "تعذّر فتح طلبات تقديم المعلمين.";
      }
    });
  }

  // Sends the portal's light/dark choice and palette to the review page, so it does not follow the device setting.
  function sendTheme() {
    if (!frame || !frame.contentWindow || !dialog || !dialog.open) return;
    var root = document.documentElement, css = getComputedStyle(root), vars = {};
    ["green", "btn-primary", "btn-primary-hover", "mint", "card", "ink", "muted", "line"].forEach(function (name) {
      var value = css.getPropertyValue("--" + name).trim();
      if (value) vars[name] = value;
    });
    frame.contentWindow.postMessage({ type: "ghta-theme", dark: root.classList.contains("ga-dark"), vars: vars }, source);
  }

  function placeButton(menu) {
    if (openButton.parentElement === menu) return;
    var neighbor = menu.querySelector('[data-atab="courses"], [data-tv="tCourses"], [data-legacy-tab="app"]');
    if (neighbor) neighbor.after(openButton);
    else menu.appendChild(openButton);
  }

  window.ghirasMountTeacherApplications = function (menu, launch) {
    if (!menu) return;
    if (openButton) {
      placeButton(menu);
      refreshAccess(launch);
      return;
    }

    var style = document.createElement("style");
    style.textContent =
      ".ghta-portal-dialog{box-sizing:border-box;width:min(72rem,calc(100% - 1rem));max-width:100%;max-height:calc(100% - 1rem);padding:.75rem;border:1px solid var(--green);border-radius:12px;background:var(--card,Canvas);color:var(--ink,CanvasText)}" +
      ".ghta-portal-dialog::backdrop{background:rgb(0 0 0 / .35)}" +
      ".ghta-portal-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.5rem}" +
      ".ghta-portal-bar h2{margin:0;font-size:1.15rem}.ghta-portal-frame{display:block;width:100%;height:76vh;border:0;border-radius:8px;background:var(--card,Canvas)}" +
      ".ghta-portal-dialog [role=status]:not([hidden]){margin:0 0 .5rem;color:var(--muted,GrayText)}" +
      "@media (max-width:720px){.ghta-portal-dialog{width:100%;max-height:100%;height:100%;margin:0;padding:.5rem .5rem 0;border-radius:0;border:0}" +
      ".ghta-portal-dialog[open]{display:flex;flex-direction:column}.ghta-portal-frame{flex:1;height:auto;min-height:0}}";
    document.head.appendChild(style);

    dialog = document.createElement("dialog");
    dialog.className = "ghta-portal-dialog";
    dialog.dir = "rtl";
    dialog.setAttribute("aria-labelledby", "ghta-portal-title");
    dialog.innerHTML =
      '<div class="ghta-portal-bar"><h2 id="ghta-portal-title">طلبات تقديم المعلمين</h2>' +
      '<form method="dialog"><button type="submit" class="link-btn">إغلاق</button></form></div>' +
      '<p role="status"></p><iframe class="ghta-portal-frame" name="ghta-portal-review" title="مراجعة طلبات تقديم المعلمين" referrerpolicy="no-referrer"></iframe>';
    frame = dialog.querySelector("iframe");
    feedback = dialog.querySelector('[role="status"]');
    window.addEventListener("message", function (event) {
      if (event.origin !== source || event.source !== frame.contentWindow || event.data !== "ghta-portal-ready") return;
      clearTimeout(frameTimeout);
      feedback.hidden = true;
      sendTheme();
    });
    new MutationObserver(sendTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    dialog.addEventListener("close", closeReview);
    document.body.appendChild(dialog);

    openButton = document.createElement("button");
    openButton.type = "button";
    openButton.className = "ghta-portal-open";
    openButton.textContent = "طلبات التقديم";
    openButton.title = "طلبات تقديم المعلمين";
    openButton.setAttribute("aria-label", openButton.title);
    openButton.setAttribute("aria-haspopup", "dialog");
    openButton.hidden = true;
    openButton.addEventListener("click", function () { showReview(launch); });
    placeButton(menu);
    refreshAccess(launch);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) refreshAccess(launch);
    });
  };

  window.ghirasLogoutTeacherApplications = function () {
    if (dialog && dialog.open) dialog.close();
    if (!sessionStarted || !navigator.sendBeacon) return;
    navigator.sendBeacon(endpoint + "?action=ghta_portal_logout", new URLSearchParams({ logout: "1" }));
    sessionStarted = false;
  };
}());

