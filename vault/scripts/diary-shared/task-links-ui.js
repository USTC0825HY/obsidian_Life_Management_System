// The form owns the draft, including File references. Only patch() copies files.
async function patch(draft, date) {
  if (!draft.linksDirty) return {};
  const links = draft.links || [];
  if (!links.length) return { links: [] };
  return { links: await api.prepare(links, draft.linkFolder || api.defaultFolder(date), date) };
}

function mount(form, draft, { date, sourcePath }) {
  const doc = form.ownerDocument;
  const links = draft.links ??= [];
  const fields = draft.linkFields ??= {};
  const defaultFolder = api.defaultFolder(date);
  const folder = () => draft.linkFolder || defaultFolder;
  const display = link => api.name(link) || link.file?.name || link.target;
  let replacing = null, previous, finishPicker;

  function make(parent, tag, cls, text = "") {
    const el = doc.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function button(parent, text, action, cls = "", title = "") {
    const b = make(parent, "button", cls, text);
    b.type = "button";
    if (title) {
      b.title = title;
      b.setAttribute("aria-label", title);
    }
    b.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      try { action(); }
      catch (err) { report(err.message, true); }
    });
    return b;
  }

  function input(parent, label, value, onInput, onEnter) {
    const el = make(parent, "input", "hy-tl-input");
    el.type = "text";
    el.autocomplete = "off";
    el.value = value || "";
    el.placeholder = label;
    el.setAttribute("aria-label", label);
    el.addEventListener("input", () => onInput(el.value));
    el.addEventListener("keydown", event => {
      if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      event.stopPropagation();
      try { onEnter?.(); }
      catch (err) { report(err.message, true); }
    });
    return el;
  }

  const host = make(form, "div", "hy-tl-editor");
  const bar = make(host, "div", "hy-tl-bar");
  const toggle = button(bar, "📎 关联资料", () => open(), "hy-tl-toggle");
  toggle.setAttribute("aria-haspopup", "dialog");
  toggle.title = "管理资料，也可把文件拖到待办框或直接粘贴截图";
  const quick = make(bar, "div", "hy-tl-quick");
  const summary = make(host, "div", "hy-tl-summary");
  const panel = make(host, "dialog", "hy-tl-panel");
  panel.setAttribute("aria-label", "关联资料");
  const header = make(panel, "div", "hy-tl-head");
  const heading = make(header, "strong", "");
  const controls = make(header, "div", "hy-tl-actions");
  button(controls, "取消更改", cancel);
  button(controls, "完成", close, "hy-tl-primary");
  const body = make(panel, "div", "hy-tl-body");
  const tools = make(body, "div", "hy-tl-actions");
  const picker = make(body, "div", "hy-tl-picker");
  const message = make(body, "div", "hy-tl-message");
  message.setAttribute("role", "status");
  const path = make(body, "div", "hy-tl-path");
  const entries = make(body, "div", "hy-tl-entries");
  make(body, "div", "hy-tl-hint", "可拖入文件或粘贴截图。提交待办时才复制文件，文件会随仓库同步。解除关联会保留原文件。");

  function report(text, error = false) {
    message.textContent = text;
    message.dataset.tone = error ? "error" : "ok";
    if (error) message.scrollIntoView?.({ block: "nearest" });
  }

  function open(mode = "", target = null) {
    if (form.inert) return;
    if (!panel.open) {
      previous = {
        links: links.map(link => ({ ...link })),
        folder: draft.linkFolder, dirty: draft.linksDirty, fields: { ...fields }
      };
      renderEntries();
      if (panel.showModal) panel.showModal();
      else panel.open = true;
    }
    replacing = target;
    finishPicker = null;
    body.scrollTop = 0;
    picker.replaceChildren();
    report("");
    if (mode === "search") chooseFile();
    if (mode === "url") addUrl();
    if (mode === "folder") chooseFolder();
  }

  function close() {
    finishPicker?.();
    for (const link of links) api.validate(link);
    dismiss();
  }

  function cancel() {
    if (!previous) return;
    links.splice(0, links.length, ...previous.links);
    draft.linkFolder = previous.folder;
    draft.linksDirty = previous.dirty;
    for (const field of Object.keys(fields)) delete fields[field];
    Object.assign(fields, previous.fields);
    dismiss();
  }

  function dismiss() {
    previous = replacing = finishPicker = null;
    if (panel.close) panel.close();
    else panel.open = false;
    entries.replaceChildren();
    picker.replaceChildren();
    refreshSummary();
  }

  function refreshSummary() {
    heading.textContent = "关联资料" + (links.length ? " · " + links.length : "");
    toggle.textContent = "📎 " + heading.textContent;
    summary.replaceChildren();
    if (!links.length) return;
    const names = links.slice(0, 3).map(display);
    if (links.length > 3) names.push("+" + (links.length - 3));
    button(summary, names.join(" · "), () => open(), "hy-tl-preview", "编辑关联资料");
    if (links.some(link => link.kind === "upload")) {
      button(summary, "待保存到 " + folder(), () => open("folder"), "hy-tl-preview", "更改本次保存目录");
    }
  }

  function changed() {
    draft.linksDirty = true;
    renderEntries();
    refreshSummary();
  }

  function renderEntries() {
    path.replaceChildren();
    button(path, "保存目录", () => open("folder"));
    make(path, "span", "", folder());
    entries.replaceChildren();
    links.forEach((link, index) => {
      const row = make(entries, "div", "hy-tl-entry");
      const missing = link.kind === "file" && !api.exists(link, sourcePath);
      const original = link.kind === "upload" ? (link.file.name || "粘贴的图片") : link.target;
      if (link.kind === "url") {
        const url = input(row, "网址", original, value => {
          link.target = value.trim();
          draft.linksDirty = true;
        });
        url.inputMode = "url";
      } else {
        const hint = link.kind === "upload" ? "待复制 · " : missing ? "文件失效 · " : "";
        make(row, "span", missing ? "hy-tl-missing" : "hy-tl-original", hint + original);
      }
      const name = input(row, "显示名（可选）", link.alias, value => {
        link.alias = value;
        draft.linksDirty = true;
      });
      name.setAttribute("aria-label", "第 " + (index + 1) + " 项显示名");
      const actions = make(row, "div", "hy-tl-actions");
      const move = step => {
        const other = index + step;
        if (other < 0 || other >= links.length) return;
        [links[index], links[other]] = [links[other], links[index]];
        changed();
      };
      button(actions, "↑", () => move(-1), "", "上移").disabled = !index;
      button(actions, "↓", () => move(1), "", "下移").disabled = index === links.length - 1;
      if (link.kind === "file") button(actions, "重新关联", () => open("search", link));
      button(actions, "解除", () => {
        links.splice(index, 1);
        if (replacing === link) open();
        changed();
      }, "hy-tl-remove", "解除关联，保留原文件");
    });
  }

  function insert(link) {
    const index = links.indexOf(replacing);
    if (index >= 0 && replacing.alias) link.alias = replacing.alias;
    const item = api.validate(link);
    if (links.some((other, i) => i !== index && other.kind === item.kind && other.target === item.target)) {
      throw new Error("这项资料已在列表中。");
    }
    if (index >= 0) {
      links[index] = item;
      open();
    } else {
      links.push(item);
    }
    changed();
    report(index >= 0 ? "已重新关联。" : "已添加 " + display(item));
  }

  function chooseFile() {
    if (replacing) make(picker, "div", "hy-tl-hint", "重新关联 · " + display(replacing));
    const box = input(picker, "搜索已有笔记或文件，支持路径", fields.query, query => {
      fields.query = query;
      search();
    });
    const results = make(picker, "div", "hy-tl-results");
    function search() {
      results.replaceChildren();
      const files = api.search(box.value.trim());
      if (!files.length) make(results, "span", "hy-tl-hint", "没有找到匹配项。");
      for (const link of files) {
        button(results, link.target, () => insert({ ...link }));
      }
    }
    search();
    box.focus();
  }

  function addUrl() {
    function add() {
      insert({ kind: "url", target: url.value.trim(), alias: alias.value.trim() });
      fields.url = fields.alias = url.value = alias.value = "";
      url.focus();
    }
    const url = input(picker, "https://…", fields.url, value => { fields.url = value; }, add);
    url.inputMode = "url";
    const row = make(picker, "div", "hy-tl-actions");
    const alias = input(row, "显示名（可选）", fields.alias, value => { fields.alias = value; }, add);
    button(row, "添加", add, "hy-tl-primary");
    finishPicker = () => { if (url.value.trim()) add(); };
    url.focus();
  }

  function chooseFolder() {
    function use(value) {
      draft.linkFolder = api.validateFolder(value);
      fields.folderQuery = fields.newFolder = "";
      open();
      renderEntries();
      refreshSummary();
      report("仅本次上传使用这个目录。");
    }
    make(picker, "span", "hy-tl-hint", "这次上传保存到");
    make(picker, "div", "hy-tl-original", folder());
    const actions = make(picker, "div", "hy-tl-actions");
    button(actions, "恢复默认", () => use(defaultFolder));
    button(actions, "新建文件夹", () => {
      nested.replaceChildren();
      const create = () => use(name.value.trim());
      const name = input(nested, "库内文件夹路径", fields.newFolder || folder() + "/", value => { fields.newFolder = value; }, create);
      button(nested, "使用新目录", create, "hy-tl-primary");
      make(nested, "span", "hy-tl-hint", "可填写完整的库内路径，如「资料/阅读」。提交待办并上传文件时创建。");
      finishPicker = () => { if (name.value !== folder() + "/") create(); };
      name.focus();
      name.setSelectionRange?.(name.value.length, name.value.length);
    });
    const nested = make(picker, "div", "hy-tl-actions");
    const recent = api.recentFolders();
    if (recent.length) {
      make(picker, "span", "hy-tl-hint", "最近目录");
      const list = make(picker, "div", "hy-tl-results");
      for (const value of recent) button(list, value, () => use(value));
    }
    const box = input(picker, "搜索库内目录", fields.folderQuery, query => {
      fields.folderQuery = query;
      search();
    });
    const results = make(picker, "div", "hy-tl-results");
    function search() {
      results.replaceChildren();
      const folders = api.folders(box.value.trim());
      for (const value of folders) button(results, value, () => use(value));
      if (!folders.length) make(results, "span", "hy-tl-hint", "没有找到匹配目录。");
    }
    search();
  }

  function addFiles(files) {
    if (!files.length || form.inert) return;
    open();
    const errors = [];
    for (const file of files) {
      const link = { kind: "upload", file, alias: "" };
      try {
        api.validate(link);
        links.push(link);
      } catch (err) { errors.push(err.message); }
    }
    if (files.length > errors.length) changed();
    if (errors.length) report(errors.join(" "), true);
  }

  function fileInput(photos = false) {
    const el = make(panel, "input", "hy-tl-file");
    el.type = "file";
    el.multiple = true;
    el.hidden = true;
    if (photos) el.accept = "image/*";
    el.addEventListener("change", () => {
      addFiles(Array.from(el.files || []));
      el.value = "";
    });
    return el;
  }

  const files = fileInput();
  const photos = fileInput(true);
  for (const group of [quick, tools]) {
    button(group, "＋ 添加文件", () => files.click());
    if (group === tools) button(group, "相册", () => photos.click(), "hy-tl-photos");
    button(group, "关联笔记", () => open("search"), "", "搜索库内已有笔记和文件");
    button(group, "添加网址", () => open("url"));
  }

  function capture(event) {
    event.preventDefault();
    event.stopPropagation();
  }
  // Keep Obsidian's default paste/drop handler from copying the same file into
  // the active note. Text and non-file drag actions pass through unchanged.
  form.addEventListener("dragover", event => {
    if (!Array.from(event.dataTransfer?.types || []).includes("Files")) return;
    capture(event);
    host.classList.add("is-dragging");
  }, true);
  form.addEventListener("dragleave", event => {
    if (!form.contains?.(event.relatedTarget)) host.classList.remove("is-dragging");
  });
  form.addEventListener("drop", event => {
    host.classList.remove("is-dragging");
    const dropped = Array.from(event.dataTransfer?.files || []);
    if (!dropped.length) return;
    capture(event);
    addFiles(dropped);
  }, true);
  form.addEventListener("paste", event => {
    const data = event.clipboardData;
    const images = Array.from(data?.files || []).filter(file => file.type.startsWith("image/"));
    if (!images.length) {
      for (const item of Array.from(data?.items || [])) {
        if (item.kind !== "file" || !item.type.startsWith("image/")) continue;
        const file = item.getAsFile();
        if (file) images.push(file);
      }
    }
    if (!images.length) return;
    capture(event);
    addFiles(images);
  }, true);
  panel.addEventListener("cancel", event => {
    event.preventDefault();
    cancel();
  });
  refreshSummary();
}

return { mount, patch };
