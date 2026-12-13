return (async () => {
  const app = dv.app;
  const view = input?.view;
  const source = tasks.sourceForPath(dv.currentFilePath ?? "");
  const date = view === "daily" ? source?.date
    : view === "home" ? window.moment().format("YYYY-MM-DD") : input?.date;
  if (!date || !["daily", "home", "work", "sport"].includes(view)) return;

  const cfgSym = Symbol.for("diaryos.diary.sharedConfig.api.v1");
  const uiSym = Symbol.for("diaryos.diary.sharedTagUi.v1");
  if (!app[cfgSym] && app.vault.getAbstractFileByPath("scripts/diary-shared/config.js")) {
    const cf = app.vault.getAbstractFileByPath("scripts/diary-shared/config.js");
    app[cfgSym] = new Function("app", await app.vault.cachedRead(cf))(app);
    await app[cfgSym].loadConfig();
  }
  if (!app[uiSym] && app.vault.getAbstractFileByPath("scripts/diary-shared/tag-ui.js")) {
    const uf = app.vault.getAbstractFileByPath("scripts/diary-shared/tag-ui.js");
    app[uiSym] = new Function("app", await app.vault.cachedRead(uf))(app);
  }
  const configApi = app[cfgSym] || null;
  const tagUi = app[uiSym] || null;
  let linkApi, linkUi;
  if (diary?.ensureTaskLinks) {
    try {
      linkApi = await diary.ensureTaskLinks();
      const file = app.vault.getAbstractFileByPath("scripts/diary-shared/task-links-ui.js");
      if (file && linkApi) {
        linkUi = new Function("app", "api", await app.vault.cachedRead(file))(app, linkApi);
      }
    } catch {
      // Keep the original task editor available during an incomplete upgrade.
    }
  }

  const states = app[Symbol.for("diaryos.diary.task.controls.v23")] ??= new WeakMap();
  if (!states.has(dv.container)) {
    const defDom = view === "sport" ? "sport" : "work";
    states.set(dv.container, {
      scope: "全部",
      addDomain: defDom,
      addSubtype: "",
      addCustomMode: false,
      addPriority: "",
      addProject: "",
      addSchedulePeriod: "",
      addPicker: {
        selectedTags: [{ domain: defDom, subtype: "" }],
        selectedHashTags: [],
        focusedDomain: defDom,
        multiTagMode: false,
        priority: "",
        project: "",
        manageOpen: false
      },
      draft: "",
      focusAddInput: false,
      editingKey: null,
      editDraft: null
    });
  }
  const state = states.get(dv.container);
  state.addLinks ??= {};
  state.editors ??= new Map();
  const panel = make(dv.container, "section", "", "diary-task-panel");
  const status = make(panel, "p", state.message || "", "diary-task-status");
  status.setAttribute("role", "status");
  if (diary?.ensureTaskLinks && !linkUi) showMessage("关联资料暂不可用，请检查 diary-shared 里的两个 task-links 脚本。", true);
  const content = make(panel, "div");
  const pageSize = 12;
  let rows = [];
  let carryover = null;
  let weekFocus = null;
  let generation = 0;

  function make(parent, tag, text, className) {
    const el = parent.ownerDocument.createElement(tag);
    if (text !== undefined && text !== null && text !== "") el.textContent = text;
    if (className) el.className = className;
    parent.appendChild(el);
    return el;
  }

  function showMessage(text, isError = false) {
    state.message = text;
    status.textContent = text;
    status.dataset.tone = isError ? "error" : "ok";
  }

  function taskKey(task) {
    // A copied checkbox may have retained another row's ID. Drafts belong to
    // the exact source row captured by the editor, including its original text.
    return `${task.path}:${task.line}:${task.sameTextRows ?? ""}:${task.raw}`;
  }

  function canEdit(task) {
    if (!task.taskId || !rows.some(row => row.path === task.path &&
        row.taskId === task.taskId && row.line !== task.line)) return true;
    showMessage("这篇日记有重复的待办块 ID，请先在源码中修正，再刷新待办。", true);
    return false;
  }

  function finishEdit() {
    state.editors.delete(state.editingKey);
    state.editingKey = null;
    state.editDraft = null;
  }

  async function reload() {
    const current = ++generation;
    const prevH = content.offsetHeight || 0;
    if (content.style && prevH > 0) content.style.minHeight = `${prevH}px`;
    try {
      const [next, prevCarry, wkFocus] = await Promise.all([
        tasks.list(tasks.sources(day => day <= date)),
        view === "daily" && diary?.previousWorkCarryover ? diary.previousWorkCarryover(date) : Promise.resolve(null),
        view === "daily" && diary?.weekFocusForDate ? diary.weekFocusForDate(date) : Promise.resolve(null)
      ]);
      if (current !== generation || !panel.parentElement) return;
      rows = next.sort(tasks.compare);
      carryover = prevCarry;
      weekFocus = wkFocus;
      draw();
    } finally {
      if (content.style) content.style.minHeight = "";
    }
  }

  const STATUS_META = {
    todo: { label: "待办", title: "当前：未开始｜单击切为「阶段完成」；Shift+单击直接标为已完成" },
    partial: { label: "阶段完成", title: "当前：阶段完成｜单击标为「已完成」；Shift+单击同样标为已完成" },
    done: { label: "已完成", title: "当前：已完成｜单击恢复为「未开始」" },
    canceled: { label: "已略过", title: "当前：已略过｜单击恢复为「未开始」" }
  };

  function checkSvgMarkup(status) {
    if (status === "done") {
      return '<svg viewBox="0 0 18 18" class="diary-check-svg" aria-hidden="true"><rect x="1.8" y="1.8" width="14.4" height="14.4" rx="4.6" class="dc-fill"/><path d="M5.1 9.4 L7.8 12.1 L13.1 6.2" class="dc-tick"/></svg>';
    }
    if (status === "partial") {
      return '<svg viewBox="0 0 18 18" class="diary-check-svg" aria-hidden="true"><rect x="1.8" y="1.8" width="14.4" height="14.4" rx="4.6" class="dc-frame"/><path d="M2.6 13.8 L2.6 5.2 A2.6 2.6 0 0 1 5.2 2.6 L13.8 2.6 Z" class="dc-half"/></svg>';
    }
    if (status === "canceled") {
      return '<svg viewBox="0 0 18 18" class="diary-check-svg" aria-hidden="true"><rect x="1.8" y="1.8" width="14.4" height="14.4" rx="4.6" class="dc-frame"/><path d="M5.4 9 L12.6 9" class="dc-dash"/></svg>';
    }
    return '<svg viewBox="0 0 18 18" class="diary-check-svg" aria-hidden="true"><rect x="1.8" y="1.8" width="14.4" height="14.4" rx="4.6" class="dc-frame"/></svg>';
  }

  function makeCheckButton(parent, status, onSelect) {
    const st = STATUS_META[status] ? status : "todo";
    const meta = STATUS_META[st];
    const btn = make(parent, "button", "", `diary-check-btn is-${st}`);
    btn.type = "button";
    btn.dataset.status = st;
    btn.setAttribute("aria-label", meta.label);
    btn.title = meta.title;
    btn.innerHTML = checkSvgMarkup(st);
    btn.addEventListener("click", async event => {
      event.preventDefault();
      event.stopPropagation();
      if (btn.disabled) return;
      const next = tasks.nextStatus ? tasks.nextStatus(st, { shiftKey: Boolean(event.shiftKey) }) : (st === "done" ? "todo" : "done");
      btn.disabled = true;
      try {
        await onSelect(next);
      } finally {
        btn.disabled = false;
      }
    });
    return btn;
  }

  function nextTriStatus(cur, shiftKey = false) {
    if (shiftKey) return cur === "done" ? "todo" : "done";
    if (cur === "todo") return "partial";
    if (cur === "partial") return "done";
    return "todo";
  }

  function openNote(path, line, rawLine) {
    const file = app.vault.getAbstractFileByPath(path);
    if (!file) throw new Error("找不到目标笔记：" + path);
    const leaf = app.workspace.getLeaf(false);
    return leaf.openFile(file, line != null ? {state: {mode: "source"}} : undefined).then(() => {
      if (line == null) return;
      const editor = leaf.view?.editor;
      if (!editor || (rawLine && editor.getLine(line) !== rawLine)) return;
      const pos = {line, ch: 0};
      editor.setCursor(pos);
      editor.scrollIntoView({from: pos, to: pos}, true);
    });
  }

  function renderTypeBadge(parent, domain, domainLabel, subtype, clickable = false, onClick = null) {
    const tone = domain || "other";
    const base = domainLabel || tasks.domainInfo?.(tone)?.label || "其他";
    const text = subtype ? `${base} · ${subtype}` : base;
    if (clickable && onClick) {
      const btn = make(parent, "button", text, `diary-badge is-${tone} is-clickable`);
      btn.type = "button";
      btn.title = "点击切换任务分类或具体类型标签";
      btn.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      });
      return btn;
    }
    return make(parent, "span", text, `diary-badge is-${tone}`);
  }

  function renderTaskBadges(parent, task, showDomain, clickable = false, onClick = null) {
    const tagList = Array.isArray(task.tags) && task.tags.length
      ? task.tags
      : [{ domain: task.domain || "other", domainLabel: task.domainLabel, subtype: task.subtype || "" }];
    const rendered = showDomain ? tagList : tagList.filter(t => t.subtype);
    for (const tg of rendered) {
      renderTypeBadge(parent, tg.domain, tg.domainLabel, tg.subtype, clickable, onClick);
    }
    for (const ht of (task.hashTags || [])) {
      if (clickable && onClick) {
        const hb = make(parent, "button", `#${ht}`, "diary-hash-badge is-clickable");
        hb.type = "button";
        hb.title = "点击修改标签";
        hb.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); onClick(); });
      } else {
        make(parent, "span", `#${ht}`, "diary-hash-badge");
      }
    }
  }

  function startEditTask(task) {
    if (state.saving || !canEdit(task)) return;
    const rawTags = Array.isArray(task.tags) && task.tags.length
      ? task.tags.map(t => ({
        domain: t.domain === "other" ? "life" : (t.domain || "work"),
        subtype: t.subtype || ""
      }))
      : [{ domain: task.domain === "other" ? "life" : (task.domain || "work"), subtype: task.subtype || "" }];
    const domId = rawTags[0].domain;
    state.editingKey = taskKey(task);
    state.editDraft = state.editors.get(state.editingKey) ?? {
      links: (task.links || []).map(link => ({ ...link })),
      status: task.status || (task.completed ? "done" : "todo"),
      domain: domId,
      subtype: rawTags[0].subtype,
      selectedTags: rawTags,
      selectedHashTags: [...(task.hashTags || [])],
      focusedDomain: domId,
      multiTagMode: rawTags.length > 1,
      priority: task.priority || "",
      project: task.project || "",
      manageOpen: false,
      title: task.label || ""
    };
    state.editors.set(state.editingKey, state.editDraft);
    draw();
  }

  function renderInlineTaskEditor(container, task) {
    const draft = state.editDraft;
    if (!draft) return;
    const editor = make(container, "form", "", "diary-task-inline-editor");

    // 0. Status row (4 states direct select)
    const statusRow = make(editor, "div", "", "diary-type-row");
    make(statusRow, "span", "状态", "diary-type-label");
    const statusWrap = make(statusRow, "div", "", "diary-type-chips");
    for (const [val, txt] of [["todo", "未开始"], ["partial", "◐ 阶段完成"], ["done", "✓ 已完成"], ["canceled", "— 已略过"]]) {
      const sAct = draft.status === val;
      const sb = make(statusWrap, "button", txt, `diary-subtype-chip is-status-${val}${sAct ? " is-active" : ""}`);
      sb.type = "button";
      sb.addEventListener("click", () => {
        draft.status = val;
        draw();
      });
    }

    if (tagUi?.renderMultiTagPicker && configApi) {
      tagUi.renderMultiTagPicker(editor, configApi, draft, {
        fixedDomain: view === "work" ? "work" : view === "sport" ? "sport" : "",
        showPriority: true,
        showProjects: true,
        showHashTags: true,
        onConfigSaved: () => {},
        onRedraw: draw
      });
    }

    // 4. Full-width Title textarea + Save / Cancel
    let saveBtn;
    const submitEdit = async () => {
      if (state.saving || !canEdit(task)) return;
      const cleanTitle = String(inputEl.value ?? "").replace(/[\r\n]+/g, " ").trim();
      if (!cleanTitle) {
        inputEl.focus();
        return;
      }
      state.saving = true;
      editor.inert = true;
      if (saveBtn) saveBtn.disabled = true;
      try {
        const finalTags = tagUi?.normalizeSelectedTags
          ? tagUi.normalizeSelectedTags(draft.selectedTags, false, draft.domain || "work")
          : [{ domain: draft.domain || "work", subtype: draft.subtype || "" }];
        const hasWorkTag = finalTags.some(t => t.domain === "work");
        await tasks.updateTask(task, {
          status: draft.status,
          title: cleanTitle,
          tags: finalTags,
          hashTags: draft.selectedHashTags || [],
          domain: finalTags[0]?.domain,
          subtype: finalTags[0]?.subtype || "",
          priority: draft.priority,
          project: hasWorkTag ? draft.project : "",
          ...await linkUi?.patch(draft, task.date)
        });
        finishEdit();
        showMessage("已更新待办。");
        await reload();
      } catch (err) {
        showMessage(err.message, true);
      } finally {
        state.saving = false;
        editor.inert = false;
        if (saveBtn) saveBtn.disabled = false;
      }
    };

    const inputEl = tagUi?.createAutoTextarea
      ? tagUi.createAutoTextarea(editor, {
          value: draft.title || "",
          placeholder: "修改待办内容（支持长文本折行与自动增高 · Enter 保存）",
          rows: 2,
          required: true,
          onInput: val => { draft.title = val; },
          onSubmit: () => submitEdit(),
          onEscape: () => {
            finishEdit();
            draw();
          }
        })
      : (() => {
          const ta = make(editor, "textarea", "", "diary-sched-textarea");
          ta.rows = 2;
          ta.value = draft.title || "";
          ta.required = true;
          ta.addEventListener("input", () => { draft.title = ta.value; });
          return ta;
        })();

    linkUi?.mount(editor, draft, { date: task.date, sourcePath: task.path });
    const inputRow = make(editor, "div", "", "diary-sched-input-row is-textarea-actions");
    make(inputRow, "span", "Enter 保存 · Shift+Enter 换行 · Esc 取消", "diary-sched-editor-hint");
    const btnGroup = make(inputRow, "div", "", "diary-sched-action-btns");
    saveBtn = make(btnGroup, "button", "保存", "diary-primary-btn is-compact");
    saveBtn.type = "submit";
    const cancelBtn = make(btnGroup, "button", "取消", "diary-ghost-btn");
    cancelBtn.type = "button";
    cancelBtn.addEventListener("click", () => {
      finishEdit();
      draw();
    });

    editor.addEventListener("submit", async event => {
      event.preventDefault();
      await submitEdit();
    });
  }

  function renderCarryover(parent, data) {
    if (!data?.items?.length) return;
    const card = make(parent, "div", "", "diary-carryover-card");
    const head = make(card, "div", "", "diary-carryover-head");
    const titleWrap = make(head, "div", "", "diary-carryover-title-wrap");
    make(titleWrap, "span", "前序工作接续", "diary-carryover-kicker");
    make(titleWrap, "strong", data.date, "diary-carryover-date");
    for (const link of (data.links || []).slice(0, 3)) {
      make(titleWrap, "span", link.label, "diary-badge is-project");
    }
    const jump = make(head, "button", "查看原记录 →", "diary-ghost-btn");
    jump.type = "button";
    jump.addEventListener("click", () => {
      openNote(data.path).catch(err => showMessage(err.message, true));
    });

    const list = make(card, "ul", "", "diary-carryover-list");
    for (const item of data.items) {
      const li = make(list, "li", "", "diary-carryover-item");
      const row = make(li, "div", "", "diary-carryover-row");
      if (item.checkbox && diary?.setWorkNextCompleted) {
        const label = make(row, "div", "", "diary-carryover-check");
        const curSt = item.status || (item.completed ? "done" : "todo");
        makeCheckButton(label, curSt, async nextSt => {
          try {
            await diary.setWorkNextCompleted(data.date, item, nextSt);
            showMessage(`已更新 ${data.date} 的待验证备忘状态（${STATUS_META[nextSt]?.label || nextSt}）。`);
            await reload();
          } catch (err) {
            showMessage(err.message, true);
          }
        });
        const span = make(label, "span", item.text, curSt === "done" ? "diary-task-completed" : "");
        if (curSt === "partial") make(label, "span", "阶段完成", "diary-badge is-partial");
        void span;
      } else {
        make(row, "span", "· " + item.text, "diary-carryover-plain");
      }

      if (view === "daily" && tasks.addTask) {
        const importBtn = make(row, "button", "+ 转今日待办", "diary-ghost-btn is-mini");
        importBtn.type = "button";
        importBtn.addEventListener("click", async () => {
          importBtn.disabled = true;
          try {
            await tasks.addTask(date, {
              title: item.text,
              domain: "work",
              subtype: "核心开发"
            });
            showMessage("已将前序待验证项加入今日待办。");
            await reload();
          } catch (err) {
            showMessage(err.message, true);
          } finally {
            importBtn.disabled = false;
          }
        });
      }
    }
  }

  function listing(parent, items, options = {}) {
    const list = make(parent, "ul", "", "diary-task-list");
    for (const task of items) {
      const isEditing = options.editable && state.editingKey === taskKey(task);
      const item = make(list, "li", "", [
        "diary-task-item",
        task.subtask ? "is-subtask" : "",
        isEditing ? "is-editing" : ""
      ].filter(Boolean).join(" "));

      if (isEditing) {
        renderInlineTaskEditor(item, task);
        continue;
      }

      const label = make(item, "div", "", "diary-task-main");
      const taskStatus = task.status || (task.completed ? "done" : "todo");
      makeCheckButton(label, taskStatus, async nextSt => {
        showMessage("");
        try {
          if (tasks.setStatus) await tasks.setStatus(task, nextSt);
          else await tasks.setCompleted(task, nextSt === "done");
          await reload();
        } catch (error) {
          showMessage(error.message, true);
          await reload().catch(err => showMessage(err.message, true));
        }
      });
      if (task.subtask) make(label, "span", "↳", "diary-task-submark");

      renderTaskBadges(
        label,
        task,
        options.showDomain !== false,
        Boolean(options.editable && tasks.updateTask),
        () => startEditTask(task)
      );

      const title = make(label, "span", task.label, "diary-task-title");
      if (taskStatus === "done") title.classList.add("diary-task-completed");
      else if (taskStatus === "partial") title.classList.add("diary-task-partial");
      else if (taskStatus === "canceled") title.classList.add("diary-task-canceled");

      if (taskStatus === "partial") {
        const pBadge = make(label, "button", "阶段完成", "diary-badge is-partial is-clickable");
        pBadge.type = "button";
        pBadge.title = "当前处于阶段完成，点击直接标为「已完成」";
        pBadge.addEventListener("click", async e => {
          e.stopPropagation();
          pBadge.disabled = true;
          try {
            if (tasks.setStatus) await tasks.setStatus(task, "done");
            else await tasks.setCompleted(task, true);
            await reload();
          } catch (err) {
            showMessage(err.message, true);
          } finally {
            pBadge.disabled = false;
          }
        });
      } else if (taskStatus === "canceled") {
        make(label, "span", "已略过", "diary-badge is-muted");
      }

      if (task.links?.length) linkApi?.render(label, task.links, { sourcePath: task.path, limit: 3 });
      const meta = make(item, "span", "", "diary-task-meta");
      if (task.project) make(meta, "span", task.project, "diary-badge is-project");
      if (task.priority) {
        make(meta, "span", task.priority, "diary-badge is-" + task.priority.toLowerCase());
      }

      if (taskStatus === "todo" && (tasks.setStatus || tasks.setCompleted)) {
        const quickDone = make(meta, "button", "✓", "diary-sched-icon-btn is-quick-done");
        quickDone.type = "button";
        quickDone.title = "一键直接标为已完成";
        quickDone.addEventListener("click", async () => {
          quickDone.disabled = true;
          try {
            if (tasks.setStatus) await tasks.setStatus(task, "done");
            else await tasks.setCompleted(task, true);
            await reload();
          } catch (err) {
            showMessage(err.message, true);
          } finally {
            quickDone.disabled = false;
          }
        });
      }

      if (options.schedulable && diary?.scheduleTask) {
        const schedGroup = make(meta, "span", "", "diary-task-sched-btns");
        for (const [shortLbl, fullPeriod] of [["+早", "上午"], ["+午", "下午"], ["+晚", "晚上"]]) {
          const sBtn = make(schedGroup, "button", shortLbl, "diary-sched-icon-btn is-accent");
          sBtn.type = "button";
          sBtn.title = `排入今日日程 · ${fullPeriod}（计划安排）`;
          sBtn.addEventListener("click", async () => {
            sBtn.disabled = true;
            try {
              const { added } = await diary.scheduleTask(date, fullPeriod, task);
              showMessage(added ? `已自动编号排入「${fullPeriod} · 计划安排」` : `这项待办已在${fullPeriod}的计划中。`);
              await reload();
            } catch (err) {
              showMessage(err.message, true);
            } finally {
              sBtn.disabled = false;
            }
          });
        }
      }

      if (options.editable && tasks.updateTask) {
        const editBtn = make(meta, "button", "✎", "diary-sched-icon-btn");
        editBtn.type = "button";
        editBtn.title = "编辑待办、标签和关联资料";
        editBtn.addEventListener("click", () => startEditTask(task));
      }

      if (options.editable && tasks.removeTask) {
        const delBtn = make(meta, "button", "×", "diary-sched-icon-btn is-danger");
        delBtn.type = "button";
        delBtn.title = "删除该条待办";
        delBtn.addEventListener("click", async () => {
          delBtn.disabled = true;
          try {
            await tasks.removeTask(task);
            state.editors.delete(taskKey(task));
            showMessage("已删除待办事项。");
            await reload();
          } catch (err) {
            showMessage(err.message, true);
          } finally {
            delBtn.disabled = false;
          }
        });
      }

      if (options.showDate !== false) {
        const sourceName = task.path.split("/").pop().replace(/\.md$/, "");
        const link = make(meta, "a", sourceName, "diary-task-source");
        link.href = "#";
        link.title = "定位原日记中的待办";
        link.addEventListener("click", event => {
          event.preventDefault();
          openNote(task.path, task.line, task.raw).catch(error => showMessage(error.message, true));
        });
      }
    }
  }

  function limitToggle(parent, total, key) {
    if (total <= pageSize) return;
    const toggle = make(parent, "button", state[key] ? "收起列表" : "展开全部 " + total + " 项", "diary-ghost-btn");
    toggle.type = "button";
    toggle.addEventListener("click", () => {
      state[key] = !state[key];
      draw();
      content.querySelector('[data-task-limit="' + key + '"]')?.focus({preventScroll: true});
    });
    toggle.dataset.taskLimit = key;
  }

  function history(parent, items, domain = "all") {
    const workCount = items.filter(task => task.work).length;
    const sportCount = items.filter(task => task.sport).length;
    const otherCount = items.length - workCount - sportCount;
    const summaryText = domain === "work"
      ? `历史未完成工作待办（${workCount} 项）`
      : domain === "sport"
        ? `历史未完成运动待办（${sportCount} 项）`
        : `历史未完成待办 ${items.length} 项  ·  工作 ${workCount}  ·  运动 ${sportCount}${otherCount ? `  ·  学习/阅读/生活 ${otherCount}` : ""}`;

    const drawer = make(parent, "details", "", "diary-task-history");
    drawer.open = Boolean(state.historyOpen);
    drawer.addEventListener("toggle", () => {
      if (drawer.isConnected) state.historyOpen = drawer.open;
    });
    make(drawer, "summary", summaryText);
    if (!items.length) {
      make(drawer, "p", "当前没有遗留的历史待办。", "diary-task-empty");
    } else {
      listing(drawer, items.slice(0, state.allHistory ? undefined : pageSize), {
        showDomain: domain === "all",
        showDate: true
      });
      limitToggle(drawer, items.length, "allHistory");
    }
  }

  function renderWeekFocus(parent, data) {
    if (!data) return;
    const createOrOpenWeek = async () => {
      let file = app.vault.getAbstractFileByPath(data.path);
      if (!file) {
        const tpl = app.vault.getAbstractFileByPath("模板/周记模板.md");
        if (!tpl) throw new Error("缺少模板/周记模板.md");
        if (!app.vault.getAbstractFileByPath("日记/周记")) await app.vault.createFolder("日记/周记");
        const [yr, wk] = data.weekKey.split("-W");
        const content = (await app.vault.read(tpl))
          .replace(/\{\{date:YYYYMMDDHHmmss\}\}/g, window.moment().format("YYYYMMDDHHmmss"))
          .replace(/\{\{date:GGGG\}\}/g, yr)
          .replace(/\{\{date:WW\}\}/g, wk);
        file = await app.vault.create(data.path, content);
      }
      await app.workspace.getLeaf(false).openFile(file);
    };

    const card = make(parent, "div", "", "diary-goal-cascade is-compact");
    const head = make(card, "div", "", "diary-goal-cascade-head");
    const tw = make(head, "div", "", "diary-carryover-title-wrap");
    make(tw, "span", "本周焦点", "diary-goal-kicker");
    make(tw, "strong", data.weekKey, "diary-goal-title");
    if (!data.exists || !data.items.length) {
      make(tw, "span", data.exists ? "尚未设定本周焦点目标" : "本周周记尚未创建", "diary-goal-subhint");
    }
    const btn = make(head, "button", data.exists ? (data.items.length ? "查看周记 →" : "去设定焦点 →") : "创建本周周记 →", "diary-ghost-btn");
    btn.type = "button";
    btn.addEventListener("click", () => createOrOpenWeek().catch(err => showMessage(err.message, true)));

    if (data.items.length) {
      const ul = make(card, "ul", "", "diary-goal-list");
      for (const item of data.items) {
        const li = make(ul, "li", "", "diary-goal-item");
        const lbl = make(li, "div", "", "diary-goal-check");
        const curSt = item.status || (item.completed ? "done" : "todo");
        makeCheckButton(lbl, curSt, async nextSt => {
          try {
            await diary.togglePeriodGoalItem(data.path, item, nextSt);
            await reload();
          } catch (err) {
            showMessage(err.message, true);
          }
        });
        if (item.domain && item.domain !== "general") {
          renderTypeBadge(lbl, item.domain, item.domainLabel, item.subtype);
        }
        const gTxt = make(lbl, "span", item.text, curSt === "done" ? "diary-task-completed" : curSt === "canceled" ? "diary-task-canceled" : "");
        if (curSt === "partial") make(lbl, "span", "阶段完成", "diary-badge is-partial");
        void gTxt;
      }
    }
  }

  function renderTodoComposer(parent, opts = {}) {
    if (!app.vault.getAbstractFileByPath("日记/日记/" + date + ".md")) {
      make(parent, "p", "先从日历创建当日主日记后，即可在此点选标签录入待办。", "diary-task-empty");
      return;
    }

    const lockedDomain = opts.fixedDomain || null;
    const picker = state.addPicker;
    const form = make(parent, "form", "", "diary-todo-composer");

    if (tagUi?.renderMultiTagPicker && configApi) {
      tagUi.renderMultiTagPicker(form, configApi, picker, {
        fixedDomain: lockedDomain || "",
        showPriority: true,
        showProjects: true,
        showHashTags: true,
        onConfigSaved: () => {},
        onRedraw: draw
      });
    }

    if (opts.allowScheduleSync && diary?.scheduleTask) {
      const syncRow = make(form, "div", "", "diary-type-row");
      make(syncRow, "span", "排程", "diary-type-label");
      const syncChips = make(syncRow, "div", "", "diary-type-chips");
      for (const [val, txt] of [["", "仅待办"], ["上午", "↗上午"], ["下午", "↗下午"], ["晚上", "↗晚上"]]) {
        const sSel = state.addSchedulePeriod === val;
        const sb = make(syncChips, "button", txt, `diary-subtype-chip${sSel ? " is-active" : ""}`);
        sb.type = "button";
        sb.addEventListener("click", () => {
          state.addSchedulePeriod = val;
          state.focusAddInput = true;
          draw();
        });
      }
    }

    const finalTagsPreview = tagUi?.normalizeSelectedTags
      ? tagUi.normalizeSelectedTags(picker.selectedTags, false, lockedDomain || "work")
      : [{ domain: lockedDomain || "work", subtype: "" }];
    const tagPreview = tasks.formatTaskTags
      ? tasks.formatTaskTags(finalTagsPreview, picker.selectedHashTags)
      : (tasks.formatTypeToken ? tasks.formatTypeToken(finalTagsPreview[0]?.domain, finalTagsPreview[0]?.subtype) : "[工作]");

    // Full-width auto-growing textarea + Submit row
    const syncHint = opts.allowScheduleSync && state.addSchedulePeriod ? `（同步排入${state.addSchedulePeriod}计划）` : "";
    const todoPlaceholder = `输入 ${tagPreview} 待办内容${syncHint}，支持长文本自动折行，按 Enter 直接添加…`;
    let submitBtn;
    const submitTodo = async () => {
      if (state.saving) return;
      const clean = String(inputEl.value ?? "").replace(/[\r\n]+/g, " ").trim();
      if (!clean) {
        inputEl.focus();
        return;
      }
      state.saving = true;
      form.inert = true;
      if (submitBtn) submitBtn.disabled = true;
      showMessage("");
      try {
        const finalTags = tagUi?.normalizeSelectedTags
          ? tagUi.normalizeSelectedTags(picker.selectedTags, false, lockedDomain || "work")
          : [{ domain: lockedDomain || "work", subtype: "" }];
        const hasWork = finalTags.some(t => t.domain === "work");
        const syncedPeriod = opts.allowScheduleSync ? state.addSchedulePeriod : "";
        await tasks.addTask(date, {
          title: clean,
          tags: finalTags,
          hashTags: picker.selectedHashTags || [],
          domain: finalTags[0]?.domain || "work",
          subtype: finalTags[0]?.subtype || "",
          priority: picker.priority || "",
          project: hasWork ? (picker.project || "") : "",
          schedulePeriod: syncedPeriod,
          ...await linkUi?.patch(state.addLinks, date)
        });
        state.addLinks = {};
        state.draft = "";
        state.focusAddInput = true;
        showMessage(syncedPeriod ? `已添加待办并自动编号排入「${syncedPeriod} · 计划安排」` : `已添加 ${tagPreview} 待办事项`);
        await reload();
      } catch (error) {
        showMessage(error.message, true);
      } finally {
        state.saving = false;
        form.inert = false;
        if (submitBtn) submitBtn.disabled = false;
      }
    };

    const inputEl = tagUi?.createAutoTextarea
      ? tagUi.createAutoTextarea(form, {
          value: state.draft || "",
          placeholder: todoPlaceholder,
          rows: 2,
          onInput: val => { state.draft = val; },
          onSubmit: () => submitTodo()
        })
      : (() => {
          const ta = make(form, "textarea", "", "diary-sched-textarea");
          ta.rows = 2;
          ta.placeholder = todoPlaceholder;
          ta.value = state.draft || "";
          ta.addEventListener("input", () => { state.draft = ta.value; });
          return ta;
        })();

    linkUi?.mount(form, state.addLinks, { date, sourcePath: "日记/日记/" + date + ".md" });
    const row4 = make(form, "div", "", "diary-sched-input-row is-textarea-actions");
    make(row4, "span", "Enter 添加 · Shift+Enter 换行", "diary-sched-editor-hint");
    const btnGroup = make(row4, "div", "", "diary-sched-action-btns");
    submitBtn = make(btnGroup, "button", state.addSchedulePeriod && opts.allowScheduleSync ? `+ 添加并排入${state.addSchedulePeriod}` : "+ 添加待办", "diary-primary-btn is-compact");
    submitBtn.type = "submit";

    form.addEventListener("submit", async event => {
      event.preventDefault();
      await submitTodo();
    });

    if (state.focusAddInput) {
      state.focusAddInput = false;
      setTimeout(() => {
        if (!inputEl.isConnected) return;
        if (tagUi?.focusEnd) tagUi.focusEnd(inputEl);
        else inputEl.focus({ preventScroll: true });
      }, 0);
    }
  }

  function dailyView(today, earlier) {
    if (configApi?.identity) {
      // In reading mode reuse the date block. Do not modify CodeMirror's document.
      const page = dv.container.closest?.(".markdown-preview-view.diary-plan");
      const nav = page?.querySelector?.('.callout[data-callout="summary"]');
      const caption = make(content, "div", configApi.identity.verse.daily, "yonder-verse yonder-day");
      if (nav && !nav.closest(".markdown-embed") && nav.parentElement) {
        const old = nav.parentElement.querySelector(":scope > .yonder-day");
        if (old) old.remove();
        nav.after(caption);
      }
    }
    const strip = make(content, "div", "", "diary-daily-pill-strip");
    if (today.length) {
      const activeToday = today.filter(t => !t.canceled);
      const done = activeToday.filter(t => t.completed).length;
      const partialCount = activeToday.filter(t => t.partial).length;
      const skippedCount = today.length - activeToday.length;
      const baseDenom = activeToday.length || today.length;
      make(strip, "span", `今日进度 ${done}/${baseDenom}`, activeToday.length && done === activeToday.length ? "diary-pill is-done" : "diary-pill");
      if (partialCount) make(strip, "span", `阶段完成 ${partialCount}`, "diary-pill is-partial");
      if (skippedCount) make(strip, "span", `已略过 ${skippedCount}`, "diary-pill");
      for (const dom of [...(tasks.getDomains?.() || tasks.domains || []), {id: "other", label: "其他", tone: "other"}]) {
        const scoped = activeToday.filter(t => tasks.hasDomain ? tasks.hasDomain(t, dom.id) : t.domain === dom.id);
        if (!scoped.length) continue;
        const sDone = scoped.filter(t => t.completed).length;
        const sPart = scoped.filter(t => t.partial).length;
        const suffix = sPart ? ` (◐${sPart})` : "";
        make(
          strip,
          "span",
          `${dom.label} ${sDone}/${scoped.length}${suffix}`,
          sDone === scoped.length ? "diary-pill is-done" : `diary-pill is-${dom.tone}`
        );
      }
    } else {
      make(strip, "span", "今日待办 0 项 · 点选下方标签即可快速录入", "diary-pill");
    }
    const syncTaskBtn = make(strip, "button", "↻", "diary-sched-icon-btn diary-task-sync-btn");
    syncTaskBtn.type = "button";
    syncTaskBtn.title = "手动同步待办清单源码（若刚直接修改了下方待办源码）";
    syncTaskBtn.addEventListener("click", () => reload());

    // Render interactive today task list when stored inside > [!todo]- callout (or whenever present)
    const allInCallout = today.every(t => t.inCallout);
    if (today.length && allInCallout) {
      const board = make(content, "div", "", "diary-today-board");
      listing(board, today, {showDomain: true, showDate: false, editable: true, schedulable: true});
    } else if (today.length) {
      // Legacy plain-checkbox notes: provide a collapsible tag & schedule action drawer to avoid visual duplication
      const legacyDrawer = make(content, "details", "", "diary-task-history is-today-manage");
      legacyDrawer.open = Boolean(state.legacyManageOpen);
      legacyDrawer.addEventListener("toggle", () => {
        if (legacyDrawer.isConnected) state.legacyManageOpen = legacyDrawer.open;
      });
      make(legacyDrawer, "summary", `管理今日 ${today.length} 项待办（改标签 / 一键排入早·午·晚日程）`);
      listing(legacyDrawer, today, {showDomain: true, showDate: false, editable: true, schedulable: true});
    }

    renderTodoComposer(content, {allowScheduleSync: true});
    renderWeekFocus(content, weekFocus);
    renderCarryover(content, carryover);
    history(content, earlier, "all");
  }

  function homeView(today, earlier) {
    const strip = make(content, "div", "", "diary-home-task-head");
    make(strip, "span", `今日未清 ${today.length} 项  ·  历史积压 ${earlier.length} 项`, "diary-task-count");
    const filterBar = make(strip, "div", "", "diary-scope-tabs");
    const domList = tasks.getDomains?.() || tasks.domains || [];
    const scopeNames = ["全部", ...domList.map(d => d.label)];
    for (const name of scopeNames) {
      const btn = make(filterBar, "button", name, state.scope === name ? "diary-scope-tab is-active" : "diary-scope-tab");
      btn.type = "button";
      btn.addEventListener("click", () => {
        state.scope = name;
        draw();
      });
    }
    const matches = task => {
      if (state.scope === "全部") return true;
      const targetDom = domList.find(d => d.label === state.scope);
      if (targetDom && tasks.hasDomain) {
        if (targetDom.id === "life" && task.domain === "other") return true;
        return tasks.hasDomain(task, targetDom.id);
      }
      if (state.scope === "生活") return task.domain === "life" || task.domain === "other";
      return task.domainLabel === state.scope;
    };
    const groups = [["今日待完成", today.filter(matches)], ["历史未完成", earlier.filter(matches)]];
    const total = groups.reduce((sum, [, items]) => sum + items.length, 0);
    let remaining = state.allHome ? total : pageSize;
    if (!total) make(content, "p", "该分类下暂无未完成待办。", "diary-task-empty");
    for (const [name, items] of groups) {
      if (!items.length || remaining <= 0) continue;
      make(content, "h4", `${name}（${items.length}）`, "diary-task-group-title");
      const visible = items.slice(0, remaining);
      listing(content, visible, {showDomain: state.scope === "全部", showDate: true, editable: true});
      remaining -= visible.length;
    }
    limitToggle(content, total, "allHome");
  }

  function workView(today, earlier) {
    const box = make(content, "div", "", "diary-submodule-tasks");
    const head = make(box, "div", "", "diary-submodule-task-head");
    make(head, "h3", "当日工作待办联动");
    const completed = today.filter(task => task.completed).length;
    const pills = make(head, "div", "", "diary-daily-pill-strip");
    make(pills, "span", `完成 ${completed}/${today.length}`, completed === today.length && today.length > 0 ? "diary-pill is-done" : "diary-pill");
    for (const p of ["P1", "P2", "P3"]) {
      const scoped = today.filter(t => t.priority === p);
      if (scoped.length) {
        make(pills, "span", `${p} ${scoped.filter(t => t.completed).length}/${scoped.length}`, "diary-pill");
      }
    }
    if (today.length) {
      listing(box, today, {showDomain: false, showDate: false, editable: true, schedulable: true});
    } else {
      make(box, "p", "今日主日记尚无工作待办，可在下方点选具体类型直接新增。", "diary-task-empty");
    }
    renderTodoComposer(box, {fixedDomain: "work", allowScheduleSync: true});
    history(box, earlier, "work");
  }

  function sportView(today, earlier) {
    const box = make(content, "div", "", "diary-submodule-tasks");
    const head = make(box, "div", "", "diary-submodule-task-head");
    make(head, "h3", "当日运动计划联动");
    const completed = today.filter(task => task.completed).length;
    if (today.length) {
      make(head, "span", `完成 ${completed}/${today.length}`, completed === today.length ? "diary-pill is-sport-done" : "diary-pill is-sport");
      listing(box, today, {showDomain: false, showDate: false, editable: true, schedulable: true});
    } else {
      make(box, "p", "今日主日记暂无运动待办，可直接记录上方训练表或在下方点选类型新增。", "diary-task-empty");
    }
    renderTodoComposer(box, {fixedDomain: "sport", allowScheduleSync: true});
    if (earlier.length) history(box, earlier, "sport");
  }

  function draw() {
    content.replaceChildren();
    const isUnfinished = task => !(task.resolved || task.completed || task.canceled);
    const today = rows.filter(task => task.date === date);
    const earlier = rows.filter(task => task.date < date && isUnfinished(task))
      .sort((a, b) => Number(b.partial) - Number(a.partial) || tasks.compare(a, b));
    if (view === "daily") dailyView(today, earlier);
    else if (view === "home") homeView(today.filter(isUnfinished), earlier);
    else if (view === "work") workView(today.filter(task => task.work), earlier.filter(task => task.work));
    else if (view === "sport") sportView(today.filter(task => task.sport), earlier.filter(task => task.sport));
  }

  await reload();
})();
