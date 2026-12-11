(function () {
  "use strict";

  var endpoint = "https://ghiras-adab.com/wp-admin/admin-post.php";
  var dialog, frame, feedback, openButton, sessionStarted = false, launchSequence = 0;

  function closeReview() {
    launchSequence++;
    if (frame) frame.src = "about:blank";
  }

  function showReview(launch) {
    var sequence = ++launchSequence;
    feedback.textContent = "جارٍ فتح طلبات تقديم المعلمين…";
    feedback.hidden = false;
    dialog.showModal();
    launch().then(function (result) {
      if (!dialog.open || sequence !== launchSequence) return;
      if (!result || typeof result.ticket !== "string" || !result.ticket) {
        throw new Error("تعذّر بدء جلسة المراجعة.");
      }

      var form = document.createElement("form");
      form.hidden = true;
      form.action = endpoint + "?action=ghta_portal_connect";
      form.method = "post";
      form.target = frame.name;

      var input = document.createElement("input");
      input.type = "hidden";
      input.name = "ticket";
      input.value = result.ticket;
      form.appendChild(input);
      dialog.appendChild(form);
      form.submit();
      form.remove();
      sessionStarted = true;
      feedback.hidden = true;
    }).catch(function (error) {
      if (dialog.open && sequence === launchSequence) {
        feedback.textContent = error.message || "تعذّر فتح طلبات تقديم المعلمين.";
      }
    });
  }

  window.ghirasMountTeacherApplications = function (tools, launch) {
    if (!tools || openButton) return;

    var style = document.createElement("style");
    style.textContent =
      ".ghta-portal-dialog{box-sizing:border-box;width:min(72rem,calc(100% - 1rem));max-width:100%;max-height:calc(100% - 1rem);padding:.75rem;border:1px solid var(--green);border-radius:12px;background:var(--card,Canvas);color:var(--ink,CanvasText)}" +
      ".ghta-portal-dialog::backdrop{background:rgb(0 0 0 / .35)}" +
      ".ghta-portal-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.5rem}" +
      ".ghta-portal-bar h2{margin:0;font-size:1.15rem}.ghta-portal-frame{display:block;width:100%;height:76vh;border:0}" +
      ".ghta-portal-open{max-width:100%;min-height:38px}";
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
    dialog.addEventListener("close", closeReview);
    document.body.appendChild(dialog);

    openButton = document.createElement("button");
    openButton.type = "button";
    openButton.className = "link-btn ghta-portal-open";
    openButton.textContent = "طلبات تقديم المعلمين";
    openButton.addEventListener("click", function () { showReview(launch); });
    tools.appendChild(openButton);
  };

  window.ghirasLogoutTeacherApplications = function () {
    if (dialog && dialog.open) dialog.close();
    if (!sessionStarted || !navigator.sendBeacon) return;
    navigator.sendBeacon(endpoint + "?action=ghta_portal_logout", new URLSearchParams({ logout: "1" }));
    sessionStarted = false;
  };
}());

