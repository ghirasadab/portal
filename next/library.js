/* مكتبة المعلّمين — ينقل المتصفح الملفات مباشرة بين البورتال وووردبريس. */
window.openTeacherLibrary = function (box, token, demo) {
  if (box.library && box.library.token === token) { box.library.refresh(); return; }
  const levels = ["مبتدئ", "متوسط", "صعب"], allLevels = "كل المستويات", sections = ["أدب", "تأسيس"];
  const kinds = ["صورة", "كتاب", "عرض تقديمي", "رابط فيديو"];
  const accepts = { "صورة": ".jpg,.jpeg,.png,.webp", "كتاب": ".pdf", "عرض تقديمي": ".ppt,.pptx,.pdf" };
  const demoItems = [], demoFiles = new Map();
  let items = [], maxBytes = 150 * 1024 * 1024, sequence = 0, requestKey = "";
  box.innerHTML = '<div class="card"><h2>مكتبة المعلّمين</h2><div class="t-grid">' +
    '<label class="field">بحث في المكتبة<input data-el="search" type="search" placeholder="عنوان، استخدام، عمر، معلّم أو عدد الأبيات"></label>' +
    '<label class="field">القسم<select data-el="sections"></select></label><label class="field">المستوى<select data-el="levels"></select></label><label class="field">نوع المادة<select data-el="kinds"></select></label>' +
    '<label class="field">المرحلة العمرية<select data-el="ages"></select></label><label class="field">الوسم<select data-el="tagsel"></select></label></div>' +
    '<p data-el="status" role="status"></p><div data-el="results"></div></div>' +
    '<details class="card"><summary>إضافة مادة</summary><form><div class="t-grid">' +
    '<label class="field">عنوان المادة<input name="title" required maxlength="180"></label>' +
    '<label class="field">نوع المادة<select name="kind"></select></label>' +
    '<label class="field">القسم<select name="section"></select></label>' +
    '<label class="field">المستوى<select name="level"></select></label>' +
    '<label class="field">المرحلة العمرية<input name="age" required maxlength="90" placeholder="مثل ٧–١٠ سنوات" list="library-age-options"><datalist id="library-age-options"></datalist></label></div>' +
    '<label class="field">الوسوم (وسم واحد على الأقل)<input name="tags" required maxlength="200" placeholder="مثل #تأسيس-أول #أدب_بيتين" autocomplete="off"><small>افصل بين الوسوم بمسافة. حروف وأرقام وشرطة فقط.</small><span data-el="tagHints" style="display:flex;flex-wrap:wrap;gap:6px"></span></label>' +
    '<label class="field">كيف تستخدم هذه المادة مع الطلاب؟<textarea name="usage" rows="3" required maxlength="1800"></textarea></label>' +
    '<label class="field">الملف<input name="file" type="file"><small data-el="limit"></small></label>' +
    '<label class="field">رابط الفيديو<input name="url" type="url" dir="ltr" placeholder="https://"></label>' +
    '<label><input name="poem" type="checkbox"> عرض لأبيات شعرية</label>' +
    '<label class="field">عدد الأبيات<input name="verses" type="number" min="1" max="99999" step="1"></label>' +
    '<div class="actions"><button class="primary" type="submit">حفظ المادة</button></div><p data-el="saveStatus" role="status"></p></form></details>';
  const form = box.querySelector("form"), f = form.elements;
  const ui = Object.fromEntries(Array.from(box.querySelectorAll("[data-el]"), el => [el.dataset.el, el]));
  function options(select, values, first) {
    const value = select.value;
    select.replaceChildren();
    if (first) select.add(new Option(first, ""));
    values.forEach(v => select.add(new Option(v, v)));
    if (values.includes(value)) select.value = value;
  }
  options(f.level, levels.concat(allLevels)); options(f.kind, kinds); options(f.section, sections);
  options(ui.levels, levels, "كل المستويات"); options(ui.kinds, kinds, "كل الأنواع"); options(ui.tagsel, [], "كل الوسوم"); options(ui.sections, sections, "كل الأقسام");
  function visible(input, on, required) {
    input.closest("label").hidden = !on;
    input.disabled = !on; input.required = on && required;
  }
  function fields() {
    const video = f.kind.value === kinds[3], slides = f.kind.value === kinds[2];
    visible(f.file, !video, true); visible(f.url, video, true);
    visible(f.poem, slides, false); visible(f.verses, slides && f.poem.checked, true);
    f.file.accept = accepts[f.kind.value] || "";
    ui.limit.textContent = (f.file.accept || "") + " · حتى " + Math.floor(maxBytes / 1048576) + " م.ب.";
  }
  f.kind.onchange = fields; f.poem.onchange = fields; fields();
  function normalized(s) {
    return String(s || "").toLowerCase().replace(/[\u064b-\u065f\u0670ـ]/g, "").replace(/[أإآ]/g, "ا")
      .replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632));
  }
  async function call(op, data) {
    data = data || new FormData();
    data.set("action", "ghiras_library"); data.set("op", op); data.set("token", token);
    const r = await fetch((window.PORTAL_SITE || "https://ghiras-adab.com") + "/wp-admin/admin-ajax.php", { method: "POST", body: data, credentials: "omit", cache: "no-store" });
    if (r.ok && op === "file" && (r.headers.get("Content-Type") || "").startsWith("application/octet-stream")) return r.blob();
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || typeof j !== "object" || j.error || op === "file") throw new Error(j && j.error || "تعذّر الاتصال بمكتبة الموقع.");
    return j;
  }
  // «#تأسيس-أول #أدب_بيتين» أو بفواصل ← ["تأسيس-أول", "أدب_بيتين"]
  function parseTags(text) {
    const out = [];
    String(text || "").split(/[\s,،#]+/u).map(t => t.replace(/^[-_]+|[-_]+$/g, "")).filter(Boolean).forEach(t => { if (!out.includes(t)) out.push(t); });
    return out;
  }
  function node(tag, value) {
    const el = document.createElement(tag); el.textContent = value; return el;
  }
  async function download(item, button) {
    button.disabled = true;
    try {
      const data = new FormData(); data.set("id", item.id);
      const blob = demo ? demoFiles.get(item.id) : await call("file", data);
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = item.filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) { ui.status.textContent = err.message; }
    finally { button.disabled = false; }
  }
  // الضغطة الأولى تطلب التأكيد، والثانية (خلال ٦ ثوانٍ) تحذف
  async function remove(item, button) {
    if (button.dataset.sure !== "1") {
      button.dataset.sure = "1"; button.textContent = "تأكيد الحذف";
      setTimeout(() => { if (button.isConnected) { button.dataset.sure = ""; button.textContent = "حذف"; } }, 6000);
      return;
    }
    button.disabled = true;
    try {
      if (demo) { const i = demoItems.findIndex(y => y.id === item.id); if (i !== -1) demoItems.splice(i, 1); demoFiles.delete(item.id); }
      else { const data = new FormData(); data.set("id", item.id); await call("delete", data); }
      ui.status.textContent = "حُذفت المادة.";
      await refresh();
    } catch (err) { ui.status.textContent = err.message; button.disabled = false; }
  }
  // تعديل وسوم مادة قائمة (لصاحبها وللمدير)
  function editTags(item, row) {
    if (row.querySelector(".tag-edit")) return;
    const wrap = document.createElement("div"); wrap.className = "tag-edit"; wrap.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px";
    const sel = document.createElement("select"); sel.setAttribute("aria-label", "القسم");
    if (!item.section) sel.add(new Option("— بلا قسم —", ""));
    sections.forEach(v => sel.add(new Option(v, v))); sel.value = item.section || "";
    const input = document.createElement("input"); input.value = (item.tags || []).map(t => "#" + t).join(" "); input.maxLength = 200;
    input.setAttribute("aria-label", "الوسوم"); input.style.cssText = "flex:1 1 220px;min-width:0";
    const ok = node("button", "حفظ الوسوم"); ok.type = "button"; ok.className = "primary";
    const no = node("button", "إلغاء"); no.type = "button"; no.className = "ghost"; no.onclick = () => wrap.remove();
    ok.onclick = async () => {
      const tags = parseTags(input.value);
      if (!tags.length) { ui.status.textContent = "أضف وسمًا واحدًا على الأقل."; input.focus(); return; }
      ok.disabled = true;
      try {
        if (demo) { item.tags = tags; item.section = sel.value || item.section; }
        else { const data = new FormData(); data.set("id", item.id); data.set("tags", tags.join(" ")); data.set("section", sel.value); await call("retag", data); }
        ui.status.textContent = "حُدّث القسم والوسوم.";
        await refresh();
      } catch (err) { ui.status.textContent = err.message; ok.disabled = false; }
    };
    wrap.append(sel, input, ok, no); row.append(wrap); input.focus();
  }
  function draw() {
    const words = normalized(ui.search.value).trim().split(/\s+/);
    const matches = items.filter(x => (!ui.sections.value || x.section === ui.sections.value) && (!ui.levels.value || x.level === ui.levels.value || x.level === allLevels) &&
      (!ui.kinds.value || x.kind === ui.kinds.value) && (!ui.ages.value || x.age === ui.ages.value) && (!ui.tagsel.value || (x.tags || []).includes(ui.tagsel.value)) &&
      words.every(w => normalized([x.title,x.usage,x.age,x.teacher,x.kind,x.level,x.section,x.verses].concat((x.tags || []).map(t => "#" + t + " " + t)).join(" ")).includes(w)));
    ui.status.textContent = matches.length ? "عدد المواد المعروضة: " + matches.length : items.length ? "لا توجد مواد تطابق البحث." : "المكتبة فارغة. يمكنك إضافة أول مادة.";
    ui.results.replaceChildren();
    matches.forEach(x => {
      const row = node("article", ""); row.className = "req-item";
      row.append(node("h3", x.title), node("p", x.usage), node("p", [x.section,x.kind,x.level,x.age,x.teacher,x.verses && "عدد الأبيات: " + x.verses].filter(Boolean).join(" · ")));
      if ((x.tags || []).length) {
        const wrap = document.createElement("div"); wrap.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-block:6px";
        x.tags.forEach(t => {
          const c = node("button", "#" + t); c.type = "button"; c.className = "ghost small"; c.title = "عرض مواد هذا الوسم";
          c.onclick = () => { ui.tagsel.value = t; draw(); };
          wrap.append(c);
        });
        row.append(wrap);
      }
      if (x.url && /^https:\/\//i.test(x.url)) {
        const a = node("a", "فتح الفيديو"); a.href = x.url; a.target = "_blank"; a.rel = "noopener noreferrer"; row.append(a);
      } else {
        const b = node("button", "تنزيل الملف"); b.type = "button"; b.className = "ghost"; b.onclick = () => download(x, b); row.append(b);
      }
      if (x.canDelete) {
        const d = node("button", "حذف"); d.type = "button"; d.className = "ghost"; d.style.marginInlineStart = "8px";
        d.onclick = () => remove(x, d); row.append(d);
        const e = node("button", "تعديل القسم والوسوم"); e.type = "button"; e.className = "ghost"; e.style.marginInlineStart = "8px";
        e.onclick = () => editTags(x, row); row.append(e);
      }
      ui.results.append(row);
    });
  }
  async function refresh() {
    const seq = ++sequence; ui.status.textContent = "جارٍ تحميل المكتبة…";
    try {
      const r = demo ? { items: demoItems, maxBytes } : await call("list");
      if (seq !== sequence) return;
      items = r.items; maxBytes = r.maxBytes; fields();
      const ages = [...new Set(items.map(x => x.age))].sort((a,b) => a.localeCompare(b, "ar"));
      options(ui.ages, ages, "كل الأعمار");
      box.querySelector("datalist").replaceChildren(...ages.map(a => new Option(a, a)));
      const counts = new Map();
      items.forEach(x => (x.tags || []).forEach(t => counts.set(t, (counts.get(t) || 0) + 1)));
      const all = [...counts.keys()].sort((a, b) => a.localeCompare(b, "ar"));
      options(ui.tagsel, all, "كل الوسوم");
      const common = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ar")).slice(0, 12).map(e => e[0]);
      ui.tagHints.replaceChildren(...common.map(t => {
        const c = node("button", "#" + t); c.type = "button"; c.className = "ghost small";
        c.onclick = () => { if (!parseTags(f.tags.value).includes(t)) f.tags.value = (f.tags.value.trim() + " #" + t).trim(); f.tags.dispatchEvent(new Event("input", { bubbles: true })); };
        return c;
      }));
      draw();
    } catch (err) { if (seq === sequence) ui.status.textContent = err.message; }
  }
  ui.search.oninput = draw; [ui.sections,ui.kinds,ui.levels,ui.ages,ui.tagsel].forEach(el => { el.onchange = draw; });
  form.oninput = () => { requestKey = ""; };
  form.onsubmit = async event => {
    event.preventDefault();
    const data = new FormData(form), file = f.file.files[0], video = f.kind.value === kinds[3];
    if (video && !/^https:\/\//i.test(f.url.value)) { ui.saveStatus.textContent = "أدخل رابط فيديو يبدأ بـ https."; return; }
    if (!video && (!file || !file.size || file.size > maxBytes)) { ui.saveStatus.textContent = "اختر ملفًا غير فارغ ضمن الحد المتاح."; return; }
    if (!parseTags(f.tags.value).length) { ui.saveStatus.textContent = "أضف وسمًا واحدًا على الأقل مثل #تأسيس-أول."; return; }
    data.set("tags", parseTags(f.tags.value).join(" "));
    if (!requestKey) requestKey = crypto.randomUUID();
    data.set("request", requestKey);
    const controls = Array.from(f).filter(el => !el.disabled);
    controls.forEach(el => { el.disabled = true; }); ui.saveStatus.textContent = "جارٍ حفظ المادة…";
    try {
      if (demo) {
        const item = Object.fromEntries(data); item.id = requestKey; item.teacher = "معلّم تجريبي"; item.canDelete = true; item.tags = parseTags(item.tags);
        if (!video) { item.filename = file.name; demoFiles.set(item.id, file); }
        demoItems.unshift(item);
      } else {
        if (!video) {
          data.delete("file");
          const size = 1048576, total = Math.ceil(file.size / size);
          for (let i = 0; i < total; i++) {
            ui.saveStatus.textContent = "جارٍ رفع الملف… " + Math.round(i / total * 100) + "٪";
            for (let tries = 1; ; tries++) {
              try {
                const part = new FormData();
                part.set("request", requestKey); part.set("index", i); part.set("total", total);
                part.set("chunk", file.slice(i * size, (i + 1) * size), "part");
                await call("chunk", part); break;
              } catch (err) {
                if (tries >= 3) throw err;
                await new Promise(ok => setTimeout(ok, 1500 * tries));
              }
            }
          }
          data.set("chunks", total); data.set("filename", file.name);
          ui.saveStatus.textContent = "جارٍ حفظ المادة…";
        }
        await call("save", data);
      }
      form.reset(); requestKey = ""; ui.saveStatus.textContent = demo ? "حُفظت المادة في هذه المعاينة المؤقتة." : "حُفظت المادة في المكتبة.";
      await refresh();
    } catch (err) { ui.saveStatus.textContent = err.message; }
    finally { controls.forEach(el => { el.disabled = false; }); fields(); }
  };
  box.library = { token, refresh }; refresh();
};
