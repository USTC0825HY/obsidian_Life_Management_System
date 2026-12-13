// Render the controls for a dated entry or for its module note.
return (async () => {
  const app = dv.app;
  const helper = app.vault.getAbstractFileByPath("scripts/diary-plan/data.js");
  if (!helper) throw new Error("缺少日记模块脚本 data.js");
  const dataStamp = helper.stat ? `${helper.stat.mtime || 0}:${helper.stat.size || 0}` : "";
  const dataFnSym = Symbol.for("diaryos.diary.plan.dataFn.v1");
  let dataFactory = dataStamp && app[dataFnSym]?.stamp === dataStamp ? app[dataFnSym].fn : null;
  if (!dataFactory) {
    dataFactory = new Function("app", await app.vault.cachedRead(helper));
    if (dataStamp) app[dataFnSym] = { stamp: dataStamp, fn: dataFactory };
  }
  const api = dataFactory(app);
  await api.ensureSharedConfig?.();
  const uiFile = app.vault.getAbstractFileByPath("scripts/diary-shared/tag-ui.js");
  const uiSym = Symbol.for("diaryos.diary.sharedTagUi.v1");
  if (uiFile && !app[uiSym]) {
    app[uiSym] = new Function("app", await app.vault.cachedRead(uiFile))(app);
  }
  const tagUi = app[uiSym] || null;
  const owner = dv.currentFilePath || dv.current()?.file?.path || "";
  const date = owner.match(/\/(\d{4}-\d{2}-\d{2})(?: [^/]+)?\.md$/)?.[1];
  if (!api.validDate(date)) {
    dv.paragraph("请在按日期命名的日记或子模块中使用该视图。");
    return;
  }

  const mount = dv.container;
  const format = value => value == null ? "—" : value.toLocaleString("zh-CN", {maximumFractionDigits: 2});
  const truncate = (str, max = 56) => {
    const clean = String(str ?? "").trim();
    return clean.length > max ? clean.slice(0, max - 1) + "…" : clean;
  };

  function el(parent, tag, text, className) {
    const node = parent.ownerDocument.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null && text !== "") node.textContent = text;
    parent.appendChild(node);
    return node;
  }

  function button(parent, label, fn, className = "") {
    const b = el(parent, "button", label, className);
    b.type = "button";
    b.addEventListener("click", async event => {
      event.stopPropagation();
      b.disabled = true;
      try { await fn(); }
      catch (error) { el(parent, "p", "操作未完成：" + error.message, "diary-inline-error"); }
      finally { b.disabled = false; }
    });
    return b;
  }

  function table(parent, headers, rows, className = "diary-clean-table") {
    const tbl = el(parent, "table", "", className);
    const tr = el(el(tbl, "thead"), "tr");
    for (const header of headers) el(tr, "th", header);
    const body = el(tbl, "tbody");
    for (const row of rows) {
      const r = el(body, "tr");
      for (const value of row) el(r, "td", value === "" || value == null ? "—" : String(value));
    }
    return tbl;
  }

  function statStrip(parent, items) {
    const grid = el(parent, "div", "", "diary-stat-strip");
    for (const {label, value, meta, tone} of items) {
      const card = el(grid, "div", "", "diary-stat-card" + (tone ? " is-" + tone : ""));
      el(card, "div", label, "diary-stat-label");
      el(card, "div", String(value ?? "—"), "diary-stat-value");
      if (meta) el(card, "div", meta, "diary-stat-meta");
    }
  }

  function drawCheckGlyph(st) {
    if (st === "done") return '<svg viewBox="0 0 18 18" class="diary-check-svg" aria-hidden="true"><rect x="1.8" y="1.8" width="14.4" height="14.4" rx="4.6" class="dc-fill"/><path d="M5.1 9.4 L7.8 12.1 L13.1 6.2" class="dc-tick"/></svg>';
    if (st === "partial") return '<svg viewBox="0 0 18 18" class="diary-check-svg" aria-hidden="true"><rect x="1.8" y="1.8" width="14.4" height="14.4" rx="4.6" class="dc-frame"/><path d="M2.6 13.8 L2.6 5.2 A2.6 2.6 0 0 1 5.2 2.6 L13.8 2.6 Z" class="dc-half"/></svg>';
    return '<svg viewBox="0 0 18 18" class="diary-check-svg" aria-hidden="true"><rect x="1.8" y="1.8" width="14.4" height="14.4" rx="4.6" class="dc-frame"/></svg>';
  }

  // ==================== INTERACTIVE THREE-STAGE DAILY SCHEDULE ====================
  if (input?.view === "schedule") {
    if (owner !== api.dailyPath(date)) return;
    const dailyFile = app.vault.getAbstractFileByPath(owner);
    if (!dailyFile) return;

    const uiStore = app[Symbol.for("diaryos.diary.schedule.ui.v23")] ??= new WeakMap();
    if (!uiStore.has(mount)) {
      uiStore.set(mount, {
        editor: null, // { period, col, editIdx: null | number, refText: "" }
        domainByPeriod: {上午: "work", 下午: "work", 晚上: "sport"},
        draftDomain: "work",
        draftSubtype: "",
        selectedTags: [{domain: "work", subtype: ""}],
        selectedHashTags: [],
        focusedDomain: "work",
        multiTagMode: false,
        manageOpen: false,
        customMode: false,
        draftText: "",
        focusInput: false,
        toast: ""
      });
    }
    const ui = uiStore.get(mount);
    const rootWrap = el(mount, "section", "", "diary-schedule-section");
    const toastEl = el(rootWrap, "p", ui.toast || "", "diary-schedule-toast");
    const boardHost = el(rootWrap, "div", "", "diary-schedule-shell");

    let scheduleData = {periods: [], map: {}};
    let todayTodos = [];
    let sourcesById = new Map();
    let linkApi = null;
    let request = 0;
    let busy = false;

    const setToast = (msg, isError = false) => {
      ui.toast = msg || "";
      toastEl.textContent = ui.toast;
      toastEl.dataset.tone = isError ? "error" : "ok";
    };

    const loadAndDraw = async () => {
      if (!mount.isConnected) return;
      const revision = ++request;
      const prevH = boardHost.offsetHeight || 0;
      if (boardHost.style && prevH > 0) boardHost.style.minHeight = `${prevH}px`;
      try {
        // Resolve both columns and attachments from one canonical note snapshot.
        const [rawMd, tasks, links] = await Promise.all([
          app.vault.read(dailyFile),
          api.taskData().catch(() => null),
          api.ensureTaskLinks()
        ]);
        if (!mount.isConnected || revision !== request) return;
        linkApi = links;
        scheduleData = api.parseSchedule(rawMd);
        todayTodos = tasks?.parse({path: owner, date}, rawMd, api.dailyLayout(dailyFile, rawMd)) || [];
        sourcesById = tasks ? new Map() : null;
        for (const todo of todayTodos) {
          if (todo.taskId) sourcesById.set(todo.taskId, sourcesById.has(todo.taskId) ? null : todo);
        }
        drawSchedule();
      } finally {
        if (revision === request && boardHost.style) boardHost.style.minHeight = "";
      }
    };

    const extStore = app[Symbol.for("diaryos.diary.schedule.extListeners.v1")] ??= new WeakMap();
    const prevExt = extStore.get(mount);
    if (prevExt && typeof window !== "undefined" && typeof window.removeEventListener === "function") {
      window.removeEventListener("diaryos-schedule-updated", prevExt);
    }
    const onExternalUpdate = event => {
      if (!mount.isConnected) {
        if (typeof window !== "undefined") window.removeEventListener("diaryos-schedule-updated", onExternalUpdate);
        extStore.delete(mount);
        return;
      }
      const active = mount.ownerDocument?.activeElement;
      if (ui.editor && active && mount.contains?.(active) && ["TEXTAREA", "INPUT"].includes(active.tagName)) {
        return;
      }
      if (!event?.detail?.date || event.detail.date === date) {
        loadAndDraw().catch(err => setToast(err.message, true));
      }
    };
    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      extStore.set(mount, onExternalUpdate);
      window.addEventListener("diaryos-schedule-updated", onExternalUpdate);
    }

    function openComposer(period, col, opts = {}) {
      const defDom = opts.domain !== undefined ? opts.domain : (ui.domainByPeriod[period] || "work");
      const sub = opts.subtype || "";
      const initTags = Array.isArray(opts.tags) && opts.tags.length
        ? opts.tags.map(t => ({ domain: t.domain, subtype: t.subtype || "" }))
        : (defDom ? [{ domain: defDom, subtype: sub }] : []);
      ui.editor = {
        period,
        col,
        editIdx: opts.editIdx ?? null,
        refText: opts.refText || "",
        sourceTaskId: opts.sourceTaskId || "",
        originalText: opts.text || ""
      };
      ui.draftDomain = initTags[0]?.domain || "";
      ui.draftSubtype = initTags[0]?.subtype || "";
      ui.selectedTags = initTags;
      ui.selectedHashTags = [...(opts.hashTags || [])];
      ui.focusedDomain = initTags[0]?.domain || ui.domainByPeriod[period] || "work";
      ui.multiTagMode = initTags.length > 1;
      ui.manageOpen = false;
      ui.customMode = false;
      ui.draftText = opts.text || "";
      ui.focusInput = true;
      drawSchedule();
    }

    function closeComposer() {
      ui.editor = null;
      ui.draftText = "";
      ui.focusInput = false;
      drawSchedule();
    }

    function renderTypeSelector(parent) {
      if (tagUi?.renderMultiTagPicker && api.sharedConfig?.()) {
        tagUi.renderMultiTagPicker(parent, api.sharedConfig(), ui, {
          allowEmpty: true,
          showPriority: false,
          showProjects: false,
          showHashTags: true,
          onDomainChange: domId => {
            if (ui.editor?.period && domId) ui.domainByPeriod[ui.editor.period] = domId;
          },
          onConfigSaved: () => api.ensureSharedConfig?.(),
          onRedraw: () => drawSchedule()
        });
        return;
      }
      const picker = el(parent, "div", "", "diary-type-picker");
      const domRow = el(picker, "div", "", "diary-type-row");
      el(domRow, "span", "大类", "diary-type-label");
      const domGroup = el(domRow, "div", "", "diary-type-chips");
      for (const dom of api.taskDomains) {
        const active = ui.selectedTags?.some(t => t.domain === dom.id);
        const chip = el(domGroup, "button", dom.label, `diary-type-chip is-${dom.tone}${active ? " is-active" : ""}`);
        chip.type = "button";
        chip.addEventListener("click", () => {
          ui.draftDomain = dom.id;
          ui.selectedTags = [{ domain: dom.id, subtype: "" }];
          drawSchedule();
        });
      }
    }

    function renderComposer(parent, period, col, items) {
      const isEdit = ui.editor?.editIdx !== null && ui.editor?.editIdx !== undefined;
      const form = el(parent, "form", "", "diary-sched-composer");
      const banner = el(form, "div", "", "diary-sched-editor-banner");
      el(
        banner,
        "span",
        isEdit
          ? `✎ 正在修改「${period} · ${col === "plan" ? "计划安排" : "实际推进"}」第 ${ui.editor.editIdx + 1} 项`
          : `+ 新增「${period} · ${col === "plan" ? "计划安排" : "实际推进"}」第 ${items.length + 1} 项`,
        "diary-sched-editor-title"
      );
      const headClose = el(banner, "button", isEdit ? "取消 ×" : "收起 ×", "diary-ghost-btn is-xs");
      headClose.type = "button";
      headClose.addEventListener("click", () => closeComposer());
      const selectedTags = (ui.selectedTags || []).filter(t => t.domain);
      const selectedHashTags = ui.selectedHashTags || [];
      const firstTag = selectedTags[0] || { domain: "", subtype: "" };

      if (ui.editor?.refText && !isEdit) {
        const refBar = el(form, "div", "", "diary-sched-refbar");
        el(refBar, "span", `对照计划：${truncate(ui.editor.refText, 38)}`, "diary-sched-reftext");
        const quickDone = el(refBar, "button", "✓ 按原计划完成", "diary-sched-quickdone");
        quickDone.type = "button";
        quickDone.addEventListener("click", async () => {
          if (busy) return;
          busy = true;
          try {
            const added = await api.addScheduleItem(date, period, "actual", {
              sourceTaskId: ui.editor.sourceTaskId,
              once: true,
              tags: selectedTags,
              hashTags: selectedHashTags,
              domain: firstTag.domain,
              subtype: firstTag.subtype,
              text: "按计划完成：" + ui.editor.refText
            });
            if (ui.editor) {
              ui.editor.refText = "";
              ui.editor.sourceTaskId = "";
            }
            ui.draftText = "";
            setToast(added ? `已记录「${period} · 实际推进」` : "已记录过本次完成");
            await loadAndDraw();
          } catch (err) {
            setToast(err.message, true);
          } finally {
            busy = false;
          }
        });
      }

      renderTypeSelector(form);

      // Quick import from today's unscheduled todos (in plan mode)
      if (!isEdit && col === "plan" && todayTodos.length) {
        const scheduledIds = new Set((scheduleData.map[period]?.plan || []).map(it => it.sourceTaskId).filter(Boolean));
        const candidates = todayTodos.filter(t => !t.resolved && !scheduledIds.has(t.taskId));
        if (candidates.length) {
          const impRow = el(form, "div", "", "diary-sched-import-row");
          el(impRow, "span", "待办快入", "diary-type-label");
          const impChips = el(impRow, "div", "", "diary-type-chips");
          for (const todo of candidates.slice(0, 6)) {
            const tagTxt = todo.tags?.length
              ? todo.tags.map(t => (t.subtype ? `${t.domainLabel}·${t.subtype}` : t.domainLabel)).join(" ")
              : (todo.subtype ? `${todo.domainLabel}·${todo.subtype}` : todo.domainLabel);
            const cBtn = el(impChips, "button", `+ [${tagTxt}] ${truncate(todo.label, 20)}`, "diary-import-chip");
            cBtn.type = "button";
            cBtn.title = `一键排入${period}计划：${todo.label}`;
            cBtn.addEventListener("click", async () => {
              if (busy) return;
              busy = true;
              try {
                const {added} = await api.scheduleTask(date, period, todo);
                setToast(added ? `已将待办排入「${period} · 计划安排」` : "此待办已排入该时段");
                ui.focusInput = true;
                await loadAndDraw();
              } catch (err) {
                setToast(err.message, true);
              } finally {
                busy = false;
              }
            });
          }
        }
      }

      const nextNo = isEdit ? ui.editor.editIdx + 1 : items.length + 1;
      const previewTag = api.formatScheduleTags
        ? (api.formatScheduleTags(selectedTags, selectedHashTags) ? api.formatScheduleTags(selectedTags, selectedHashTags) + " " : "")
        : (firstTag.domain ? api.formatTypeToken(firstTag.domain, firstTag.subtype) + " " : "");
      const placeholder = isEdit
        ? `修改第 ${nextNo} 项内容…`
        : `第 ${nextNo} 项 ${previewTag}${col === "plan" ? "计划内容" : "实际推进/偏差"}（支持长文本自动折行与增高 · Enter 直接提交）`;

      let submitBtn;
      const submitComposer = async () => {
        if (busy) return;
        const clean = String(textInput.value ?? "").replace(/[\r\n]+/g, " ").trim();
        if (!clean) {
          textInput.focus();
          return;
        }
        busy = true;
        if (submitBtn) submitBtn.disabled = true;
        try {
          if (isEdit) {
            const editor = ui.editor;
            const idx = editor.editIdx;
            await api.mutateSchedule(date, map => {
              const target = map[period]?.[col]?.[idx];
              if (!target || target.text !== editor.originalText || (target.sourceTaskId || "") !== editor.sourceTaskId) {
                throw new Error("原条目已变动，请刷新后重试");
              }
              const cleanedItem = api.parseSchedule(`## 今日日程\n| a | b |\n| --- | --- |\n| **上午** · ${clean.replace(/\|/g, "\\|")} | |`).map["上午"].plan[0];
              const finalTags = selectedTags.map(t => ({
                domain: t.domain,
                domainLabel: api.domainInfo(t.domain)?.label || "",
                tone: api.domainInfo(t.domain)?.tone || "other",
                subtype: t.subtype || ""
              }));
              target.tags = finalTags;
              target.hashTags = [...selectedHashTags];
              target.domain = finalTags[0]?.domain || "";
              target.domainLabel = finalTags[0]?.domainLabel || "";
              target.subtype = finalTags[0]?.subtype || "";
              target.text = cleanedItem?.text || clean;
            });
            ui.editor = null;
            ui.draftText = "";
            setToast(`已更新「${period}」第 ${idx + 1} 项`);
          } else {
            await api.addScheduleItem(date, period, col, {
              sourceTaskId: ui.editor?.sourceTaskId || "",
              tags: selectedTags,
              hashTags: selectedHashTags,
              domain: firstTag.domain,
              subtype: firstTag.subtype,
              text: clean
            });
            ui.draftText = "";
            if (ui.editor) {
              ui.editor.refText = "";
              ui.editor.sourceTaskId = "";
            }
            ui.focusInput = true;
            setToast(`已自动编号写入「${period} · ${col === "plan" ? "计划安排" : "实际推进"}」`);
          }
          await loadAndDraw();
        } catch (err) {
          setToast(err.message, true);
        } finally {
          busy = false;
          if (submitBtn) submitBtn.disabled = false;
        }
      };

      const textInput = tagUi?.createAutoTextarea
        ? tagUi.createAutoTextarea(form, {
            value: ui.draftText || "",
            placeholder,
            rows: 2,
            onInput: val => { ui.draftText = val; },
            onSubmit: () => submitComposer(),
            onEscape: () => closeComposer()
          })
        : (() => {
            const ta = el(form, "textarea", "", "diary-sched-textarea");
            ta.rows = 2;
            ta.placeholder = placeholder;
            ta.value = ui.draftText || "";
            ta.addEventListener("input", () => { ui.draftText = ta.value; });
            return ta;
          })();

      const inputRow = el(form, "div", "", "diary-sched-input-row is-textarea-actions");
      el(inputRow, "span", "Enter 提交 · Shift+Enter 换行 · Esc 收起", "diary-sched-editor-hint");
      const btnGroup = el(inputRow, "div", "", "diary-sched-action-btns");
      submitBtn = el(btnGroup, "button", isEdit ? "保存" : `+ 写入 #${nextNo}`, "diary-primary-btn is-compact");
      submitBtn.type = "submit";
      const cancelBtn = el(btnGroup, "button", isEdit ? "取消" : "收起", "diary-ghost-btn");
      cancelBtn.type = "button";
      cancelBtn.addEventListener("click", () => closeComposer());

      form.addEventListener("submit", async event => {
        event.preventDefault();
        await submitComposer();
      });

      if (ui.focusInput) {
        ui.focusInput = false;
        setTimeout(() => {
          if (!textInput.isConnected) return;
          if (tagUi?.focusEnd) tagUi.focusEnd(textInput);
          else textInput.focus({ preventScroll: true });
        }, 0);
      }
    }

    function renderCell(parent, period, col, items) {
      const isPlan = col === "plan";
      const cell = el(parent, "div", "", `diary-sched-cell is-${col}`);
      const head = el(cell, "div", "", "diary-sched-cell-head");
      const titleGroup = el(head, "div", "", "diary-sched-cell-title");

      if (isPlan) {
        el(titleGroup, "span", period, "diary-sched-period-badge");
        el(titleGroup, "span", items.length ? `${items.length} 项计划` : "暂无计划", "diary-sched-count");
      } else {
        el(titleGroup, "span", items.length ? `已记 ${items.length} 项` : "待记录推进", "diary-sched-count");
      }

      const isAddingHere = ui.editor?.period === period && ui.editor?.col === col && ui.editor?.editIdx === null;
      const addBtn = el(
        head,
        "button",
        isAddingHere ? "收起" : (isPlan ? "+ 插入计划" : "+ 记录推进"),
        isAddingHere ? "diary-ghost-btn is-active" : "diary-sched-add-btn"
      );
      addBtn.type = "button";
      addBtn.addEventListener("click", () => {
        if (isAddingHere) closeComposer();
        else openComposer(period, col);
      });

      if (items.length) {
        // A synchronised insert, deletion or reordering invalidates indices,
        // even when two entries have identical titles. Check this column of
        // this period inside vault.process, preserving unrelated edits.
        const snapshot = JSON.stringify(items);
        const changeItems = async (mutate, message = "") => {
          if (busy) return;
          busy = true;
          const stale = new Error("这一栏日程已变动，未执行操作。请核对后重试。");
          try {
            await api.mutateSchedule(date, map => {
              const live = map[period]?.[col];
              if (JSON.stringify(live) !== snapshot) throw stale;
              mutate(live);
            });
            setToast(message);
            await loadAndDraw();
          } catch (err) {
            setToast(err.message, true);
            if (err === stale) await loadAndDraw().catch(e => setToast(e.message, true));
          } finally {
            busy = false;
          }
        };
        const list = el(cell, "ol", "", "diary-sched-list");
        items.forEach((item, idx) => {
          const isEditingThis = ui.editor?.period === period && ui.editor?.col === col && ui.editor?.editIdx === idx;
          const li = el(list, "li", "", isEditingThis ? "diary-sched-item is-being-edited" : "diary-sched-item");

          el(li, "span", String(idx + 1), "diary-sched-num");
          const body = el(li, "div", "", "diary-sched-body");
          const itemTags = Array.isArray(item.tags) && item.tags.length
            ? item.tags
            : (item.domain ? [{ domain: item.domain, domainLabel: item.domainLabel, subtype: item.subtype || "" }] : []);
          const openEditThis = () => openComposer(period, col, {
            editIdx: idx,
            sourceTaskId: item.sourceTaskId,
            tags: itemTags,
            hashTags: item.hashTags || [],
            domain: item.domain,
            subtype: item.subtype,
            text: item.text
          });
          for (const tg of itemTags) {
            const tone = tg.tone || tg.domain || "other";
            const domLbl = tg.domainLabel || api.domainInfo(tg.domain)?.label || tg.domain;
            const badgeText = tg.subtype ? `${domLbl} · ${tg.subtype}` : domLbl;
            const badge = el(body, "button", badgeText, `diary-badge is-${tone} is-clickable`);
            badge.type = "button";
            badge.title = "点击修改任务类型标签（支持多标签）";
            badge.addEventListener("click", openEditThis);
          }
          for (const ht of (item.hashTags || [])) {
            const hb = el(body, "button", `#${ht}`, "diary-hash-badge is-clickable");
            hb.type = "button";
            hb.title = "点击修改标签";
            hb.addEventListener("click", openEditThis);
          }
          const inline = item.text.includes("📎") ? linkApi?.parse(item.text) : null;
          const caption = inline?.links?.length ? inline.title : item.text;
          el(body, "span", caption, "diary-sched-text");
          if (inline?.links?.length) linkApi.render(body, inline.links, {sourcePath: owner, limit: 3});
          if (item.sourceTaskId) {
            const source = sourcesById?.get(item.sourceTaskId);
            if (!source) {
              const hint = !sourcesById ? "来源待办暂时不可用" :
                sourcesById.has(item.sourceTaskId) ? "来源待办 ID 重复" : "来源待办已删除";
              el(body, "span", hint, "diary-badge is-other");
            } else if (source.links?.length) {
              linkApi?.render(body, source.links, {sourcePath: source.path, limit: 3});
            }
          }

          const actions = el(li, "div", "", "diary-sched-actions");
          if (isPlan) {
            const toActual = el(actions, "button", "→实", "diary-sched-icon-btn is-accent");
            toActual.type = "button";
            toActual.title = "对照该项记录右侧「实际推进与偏差」";
            toActual.addEventListener("click", () => {
              openComposer(period, "actual", {
                tags: itemTags.length ? itemTags : [{ domain: ui.domainByPeriod[period] || "work", subtype: "" }],
                hashTags: item.hashTags || [],
                domain: item.domain || ui.domainByPeriod[period] || "work",
                subtype: item.subtype || "",
                sourceTaskId: item.sourceTaskId,
                refText: item.text
              });
            });
          }

          if (items.length > 1 && idx > 0) {
            const upBtn = el(actions, "button", "↑", "diary-sched-icon-btn");
            upBtn.type = "button";
            upBtn.title = "上移并自动重排编号";
            upBtn.addEventListener("click", () => changeItems(arr => {
              [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
            }));
          }

          if (items.length > 1 && idx < items.length - 1) {
            const downBtn = el(actions, "button", "↓", "diary-sched-icon-btn");
            downBtn.type = "button";
            downBtn.title = "下移并自动重排编号";
            downBtn.addEventListener("click", () => changeItems(arr => {
              [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
            }));
          }

          const editBtn = el(actions, "button", isEditingThis ? "取消" : "✎", isEditingThis ? "diary-sched-icon-btn is-active" : "diary-sched-icon-btn");
          editBtn.type = "button";
          editBtn.title = isEditingThis ? "关闭编辑区" : "在下方全宽编辑区修改类型或内容";
          editBtn.addEventListener("click", () => {
            if (isEditingThis) {
              closeComposer();
              return;
            }
            const itemTags = Array.isArray(item.tags) && item.tags.length
              ? item.tags
              : (item.domain ? [{ domain: item.domain, subtype: item.subtype || "" }] : []);
            openComposer(period, col, {
              editIdx: idx,
              sourceTaskId: item.sourceTaskId,
              tags: itemTags,
              hashTags: item.hashTags || [],
              domain: item.domain,
              subtype: item.subtype,
              text: item.text
            });
          });

          const delBtn = el(actions, "button", "×", "diary-sched-icon-btn is-danger");
          delBtn.type = "button";
          delBtn.title = "删除该条并自动重排后续序号";
          delBtn.addEventListener("click", () => changeItems(
            arr => arr.splice(idx, 1),
            "已删除「" + period + "」第 " + (idx + 1) + " 项，序号已自动重排"
          ));
        });
      } else if (!isAddingHere) {
        const emptyHint = el(
          cell,
          "button",
          isPlan ? "点击插入本时段计划（自动编号 · 可选具体类型）" : "点击记录实际推进与偏差…",
          "diary-sched-empty-trigger"
        );
        emptyHint.type = "button";
        emptyHint.addEventListener("click", () => openComposer(period, col));
      }
    }

    function drawSchedule() {
      boardHost.replaceChildren();
      const totalPlan = scheduleData.periods.reduce((s, p) => s + p.plan.length, 0);
      const totalActual = scheduleData.periods.reduce((s, p) => s + p.actual.length, 0);

      const board = el(boardHost, "div", "", "diary-schedule-board");
      const header = el(board, "div", "", "diary-schedule-header");
      const leftH = el(header, "div", "", "diary-schedule-col-title");
      el(leftH, "span", "时段 · 计划安排");
      el(leftH, "span", `共 ${totalPlan} 项`, "diary-sched-head-pill");

      const rightH = el(header, "div", "", "diary-schedule-col-title");
      el(rightH, "span", "实际推进与偏差");
      el(rightH, "span", `已记 ${totalActual} 项`, "diary-sched-head-pill");
      const syncBtn = el(rightH, "button", "↻", "diary-sched-icon-btn diary-sched-sync-btn");
      syncBtn.type = "button";
      syncBtn.title = "手动同步日程源码表（若刚直接修改了下方源码）";
      syncBtn.addEventListener("click", () => loadAndDraw());

      for (const row of scheduleData.periods) {
        const tr = el(board, "div", "", "diary-schedule-row");
        renderCell(tr, row.period, "plan", row.plan);
        renderCell(tr, row.period, "actual", row.actual);
        if (ui.editor?.period === row.period) {
          const activeCol = ui.editor.col === "actual" ? "actual" : "plan";
          const activeItems = activeCol === "actual" ? row.actual : row.plan;
          const editorDock = el(tr, "div", "", "diary-sched-row-editor");
          renderComposer(editorDock, row.period, activeCol, activeItems);
        }
      }
    }

    await loadAndDraw();
    return;
  }

  // ==================== MAIN DIARY MODULE BENTO GRID ====================
  if (input?.view === "modules") {
    if (owner !== api.dailyPath(date)) return;
    const modUiStore = app[Symbol.for("diaryos.diary.modules.ui.v1")] ??= new WeakMap();
    if (!modUiStore.has(mount)) {
      modUiStore.set(mount, {
        builderOpen: false,
        editId: "",
        name: "",
        tone: "study",
        badge: "自定义",
        description: "",
        schemaType: "bullets",
        sectionTitle: "",
        columnsText: "项目, 记录内容, 备注",
        msg: "",
        err: false
      });
    }
    const modUi = modUiStore.get(mount);
    const wrap = el(mount, "section", "", "diary-modules-section");
    const header = el(wrap, "div", "", "diary-modules-header");
    const titleBox = el(header, "div", "", "diary-modules-head-left");
    el(titleBox, "span", "子模块联动台", "diary-modules-title");
    el(titleBox, "span", "核心四维联动 · 支持按需求扩展自定义记录模块", "diary-modules-subtitle");
    const headActions = el(header, "div", "", "diary-modules-head-actions");

    const openModule = async (key) => {
      const file = await api.ensureModule(date, key);
      await app.workspace.getLeaf(false).openFile(file);
    };

    const grid = el(wrap, "div", "", "diary-bento-grid");
    const builderHost = el(wrap, "div");

    const drawModulesArea = async () => {
      const day = await api.readDay(date);
      grid.replaceChildren();

      // 1. Work Card (Primary)
      const wDone = day.workTasks.filter(t => t.completed).length;
      const wTotal = day.workTasks.length;
      const hasWorkMemory = day.workLinks.length > 0 || day.workFieldLines.length > 0 || day.workNextItems.length > 0;
      const workCard = el(grid, "div", "", "diary-bento-card is-work is-featured");
      workCard.tabIndex = 0;
      workCard.setAttribute("role", "button");
      const wHead = el(workCard, "div", "", "diary-bento-head");
      el(wHead, "span", "工作 · 工作与工程现场", "diary-bento-name");
      el(wHead, "span",
        hasWorkMemory ? "已沉淀" : wTotal ? `待办 ${wDone}/${wTotal}` : "待记录",
        hasWorkMemory ? "diary-badge is-work" : "diary-badge is-muted"
      );

      if (day.workLinks.length || wTotal) {
        const chips = el(workCard, "div", "", "diary-bento-chips");
        if (wTotal) el(chips, "span", `待办 ${wDone}/${wTotal}`, "diary-mini-chip");
        for (const link of day.workLinks.slice(0, 3)) {
          el(chips, "span", link.label, "diary-mini-chip is-accent");
        }
      }

      const wSummary = day.workFieldLines.length
        ? truncate(day.workFieldLines.join(" · "), 76)
        : wTotal
          ? "今日主项：" + truncate(day.workTasks[0].label, 52)
          : "记录核心工作推进、关键结论、问题与明日待办";
      el(workCard, "p", wSummary, "diary-bento-desc");

      const wFoot = el(workCard, "div", "", "diary-bento-foot");
      if (day.workNextPending.length) {
        el(wFoot, "span", `待验证 / 接续备忘 ${day.workNextPending.length} 项`, "diary-bento-hint is-warn");
      } else {
        el(wFoot, "span", hasWorkMemory ? "查看或补充工程记录" : "进入工作记忆台", "diary-bento-hint");
      }
      el(wFoot, "span", "→", "diary-bento-arrow");
      workCard.addEventListener("click", () => openModule("work"));
      workCard.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openModule("work"); } });

      // 2. Sport Card (Primary)
      const sDone = day.sportTasks.filter(t => t.completed).length;
      const sTotal = day.sportTasks.length;
      const hasSport = day.activities.length > 0 || day.sportNoteLines.length > 0;
      const sportCard = el(grid, "div", "", "diary-bento-card is-sport is-featured");
      sportCard.tabIndex = 0;
      sportCard.setAttribute("role", "button");
      const sHead = el(sportCard, "div", "", "diary-bento-head");
      el(sHead, "span", "运动 · 专项训练与体感", "diary-bento-name");
      el(sHead, "span",
        day.activities.length ? `已训 ${day.activities.length} 项` : sTotal ? `计划 ${sDone}/${sTotal}` : "待记录",
        day.activities.length ? "diary-badge is-sport" : "diary-badge is-muted"
      );

      if (day.activities.length) {
        const chips = el(sportCard, "div", "", "diary-bento-chips");
        if (day.activityMinutes != null) el(chips, "span", `${format(day.activityMinutes)} min`, "diary-mini-chip is-accent");
        if (day.avgHr != null) el(chips, "span", `${format(day.avgHr)} bpm`, "diary-mini-chip");
        if (day.avgRpe != null) el(chips, "span", `RPE ${format(day.avgRpe)}`, "diary-mini-chip");
        if (day.exerciseKcal != null) el(chips, "span", `${format(day.exerciseKcal)} kcal`, "diary-mini-chip");
      }

      const sSummary = day.activities.length
        ? truncate(day.activities.map(a => a.name).join(" + "), 72)
        : sTotal
          ? "今日计划：" + truncate(day.sportTasks[0].label, 52)
          : "记录球类运动、力量、跑步骑行负荷及身体恢复反馈";
      el(sportCard, "p", sSummary, "diary-bento-desc");

      const sFoot = el(sportCard, "div", "", "diary-bento-foot");
      el(sFoot, "span",
        day.sportNoteLines.length ? truncate(day.sportNoteLines[0], 34) : (hasSport ? "查看训练与体感详情" : "进入运动训练台"),
        "diary-bento-hint"
      );
      el(sFoot, "span", "→", "diary-bento-arrow");
      sportCard.addEventListener("click", () => openModule("activity"));
      sportCard.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openModule("activity"); } });

      // 3. Calories Card (Compact)
      const calCard = el(grid, "div", "", "diary-bento-card is-calories");
      calCard.tabIndex = 0;
      calCard.setAttribute("role", "button");
      const cHead = el(calCard, "div", "", "diary-bento-head");
      el(cHead, "span", "热量 · 餐次摄入", "diary-bento-name");
      el(cHead, "span", day.mealCount ? `${day.mealCount} 餐` : "未记录", day.mealCount ? "diary-badge is-ok" : "diary-badge is-muted");
      const cDesc = day.mealCount
        ? `摄入 ${format(day.intake)} kcal` + (day.exerciseKcal != null ? `  ·  运动消耗 ${format(day.exerciseKcal)} kcal` : "")
        : "按餐次轻量估算当日热量摄入";
      el(calCard, "p", cDesc, "diary-bento-desc");
      const cFoot = el(calCard, "div", "", "diary-bento-foot");
      el(cFoot, "span", "打开饮食热量台", "diary-bento-hint");
      el(cFoot, "span", "→", "diary-bento-arrow");
      calCard.addEventListener("click", () => openModule("calories"));
      calCard.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openModule("calories"); } });

      // 4. Finance Card (Compact)
      const fin = day.finance;
      const finPending = fin ? (Number(fin.unclassified || 0) + Number(fin.largePending || 0)) : 0;
      const finCard = el(grid, "div", "", "diary-bento-card is-finance");
      finCard.tabIndex = 0;
      finCard.setAttribute("role", "button");
      const fHead = el(finCard, "div", "", "diary-bento-head");
      el(fHead, "span", "财务 · 自动账本", "diary-bento-name");
      el(fHead, "span",
        !fin ? "待导入" : finPending > 0 ? `待核对 ${finPending}` : "已核对",
        !fin ? "diary-badge is-muted" : finPending > 0 ? "diary-badge is-p3" : "diary-badge is-ok"
      );
      const fDesc = fin
        ? `支出 ¥${format(fin.expense)}  ·  收入 ¥${format(fin.income)}`
        : "账本导入后自动展示当日收支与流水";
      el(finCard, "p", fDesc, "diary-bento-desc");
      const fFoot = el(finCard, "div", "", "diary-bento-foot");
      el(fFoot, "span", "查看当日账单明细", "diary-bento-hint");
      el(fFoot, "span", "→", "diary-bento-arrow");
      finCard.addEventListener("click", () => openModule("finance"));
      finCard.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openModule("finance"); } });

      // 5. Extensible User-Built Custom Module Cards
      for (const modDef of (api.customModuleDefs?.() || []).filter(m => m.enabled !== false)) {
        const modState = day.customModules?.[modDef.id] || { count: 0, done: 0, partial: 0, summaryText: "", exists: false };
        const card = el(grid, "div", "", `diary-bento-card is-custom is-${modDef.tone || "study"}`);
        card.tabIndex = 0;
        card.setAttribute("role", "button");
        const cH = el(card, "div", "", "diary-bento-head");
        el(cH, "span", `${modDef.name} · ${modDef.badge || "自定义"}`, "diary-bento-name");
        const statusTxt = modDef.schemaType === "checklist"
          ? (modState.count ? `完成 ${modState.done}/${modState.count}` : "待打卡")
          : (modState.count ? `已记 ${modState.count} 条` : (modState.exists ? "已建页" : "未建页"));
        el(cH, "span", statusTxt, modState.count ? `diary-badge is-${modDef.tone || "study"}` : "diary-badge is-muted");
        el(card, "p", modState.summaryText ? truncate(modState.summaryText, 68) : modDef.description, "diary-bento-desc");
        const cF = el(card, "div", "", "diary-bento-foot");
        el(cF, "span", modState.exists ? `打开 ${modDef.name} 记录页` : `新建当日 ${modDef.name}`, "diary-bento-hint");
        el(cF, "span", "→", "diary-bento-arrow");
        card.addEventListener("click", () => openModule(modDef.id));
        card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openModule(modDef.id); } });
      }
    };

    const drawModuleBuilder = () => {
      builderHost.replaceChildren();
      if (!modUi.builderOpen) return;
      const sc = api.sharedConfig?.();
      if (!sc) {
        el(builderHost, "p", "配置中心未就绪，无法编辑模块。", "diary-inline-error");
        return;
      }
      const box = el(builderHost, "div", "", "diary-custom-mod-builder");
      const bHead = el(box, "div", "", "diary-tag-mgr-head");
      el(bHead, "strong", modUi.editId ? "编辑自定义日记模块" : "构建可扩展自定义日记模块", "diary-tag-mgr-title");
      const closeB = el(bHead, "button", "收起", "diary-ghost-btn is-mini");
      closeB.type = "button";
      closeB.addEventListener("click", () => { modUi.builderOpen = false; drawModuleBuilder(); });

      const existing = api.customModuleDefs?.() || [];
      if (existing.length) {
        const listWrap = el(box, "div", "", "diary-tag-mgr-box");
        el(listWrap, "div", "已构建自定义模块（删除配置不会删掉已写入的历史笔记文件）", "diary-tag-mgr-subhead");
        const pills = el(listWrap, "div", "", "diary-tag-mgr-pills");
        for (const mod of existing) {
          const pill = el(pills, "span", "", "diary-mgr-pill");
          el(pill, "span", `${mod.name} (${mod.schemaType === "table" ? "表格" : mod.schemaType === "checklist" ? "清单" : "要点"})`);
          const toggleB = el(pill, "button", mod.enabled !== false ? "停用" : "启用", "diary-mgr-pill-act");
          toggleB.type = "button";
          toggleB.addEventListener("click", async () => {
            await sc.upsertCustomModule({ ...mod, enabled: mod.enabled === false });
            await drawModulesArea();
            drawModuleBuilder();
          });
          const editB = el(pill, "button", "✎", "diary-mgr-pill-act");
          editB.type = "button";
          editB.addEventListener("click", () => {
            Object.assign(modUi, {
              editId: mod.id,
              name: mod.name,
              tone: mod.tone || "study",
              badge: mod.badge || "自定义",
              description: mod.description || "",
              schemaType: mod.schemaType || "bullets",
              sectionTitle: mod.sectionTitle || "",
              columnsText: (mod.columns || []).join(" | ")
            });
            drawModuleBuilder();
          });
          const delB = el(pill, "button", "×", "diary-mgr-pill-act is-danger");
          delB.type = "button";
          delB.addEventListener("click", async () => {
            await sc.removeCustomModule(mod.id);
            if (modUi.editId === mod.id) modUi.editId = "";
            modUi.msg = `已从模块台移除「${mod.name}」`;
            modUi.err = false;
            await drawModulesArea();
            drawModuleBuilder();
          });
        }
      }

      if (modUi.msg) el(box, "p", modUi.msg, modUi.err ? "diary-schedule-toast is-error" : "diary-schedule-toast");

      const form = el(box, "div", "", "diary-custom-mod-form");
      const r1 = el(form, "div", "", "diary-tag-mgr-add-row");
      const nameIn = el(r1, "input", "", "diary-sched-input");
      nameIn.type = "text";
      nameIn.placeholder = "模块名称（如：睡眠作息 / 工作实验 / 英语输出）";
      nameIn.value = modUi.name;
      nameIn.addEventListener("input", () => { modUi.name = nameIn.value; });

      const toneSel = el(r1, "select", "", "diary-select");
      for (const t of sc.TONE_OPTIONS) {
        const o = el(toneSel, "option", t.label);
        o.value = t.id;
      }
      toneSel.value = modUi.tone || "study";
      toneSel.addEventListener("change", () => { modUi.tone = toneSel.value; });

      const schemaSel = el(r1, "select", "", "diary-select");
      for (const s of sc.SCHEMA_OPTIONS) {
        const o = el(schemaSel, "option", s.label);
        o.value = s.id;
      }
      schemaSel.value = modUi.schemaType || "bullets";
      schemaSel.addEventListener("change", () => { modUi.schemaType = schemaSel.value; drawModuleBuilder(); });

      const r2 = el(form, "div", "", "diary-tag-mgr-add-row");
      const descIn = el(r2, "input", "", "diary-sched-input");
      descIn.type = "text";
      descIn.placeholder = "卡片简介（如：记录每次讨论的要点和结论）";
      descIn.value = modUi.description;
      descIn.addEventListener("input", () => { modUi.description = descIn.value; });

      const badgeIn = el(r2, "input", "", "diary-subtype-custom-input");
      badgeIn.type = "text";
      badgeIn.placeholder = "角标，如：工作 / 每日";
      badgeIn.value = modUi.badge;
      badgeIn.addEventListener("input", () => { modUi.badge = badgeIn.value; });

      if (modUi.schemaType === "table") {
        const rCols = el(form, "div", "", "diary-tag-mgr-add-row");
        const colIn = el(rCols, "input", "", "diary-sched-input");
        colIn.type = "text";
        colIn.placeholder = "自定义表格列名（用 | 或逗号分隔，如：时段 | 事项 | 结果 | 备注）";
        colIn.value = modUi.columnsText;
        colIn.addEventListener("input", () => { modUi.columnsText = colIn.value; });
      }

      const foot = el(form, "div", "", "diary-tag-mgr-add-row");
      const saveB = el(foot, "button", modUi.editId ? "保存模块修改" : "+ 立即创建模块", "diary-primary-btn is-compact");
      saveB.type = "button";
      saveB.addEventListener("click", async () => {
        try {
          await sc.upsertCustomModule({
            id: modUi.editId || undefined,
            name: modUi.name,
            tone: modUi.tone,
            badge: modUi.badge,
            description: modUi.description,
            schemaType: modUi.schemaType,
            sectionTitle: modUi.sectionTitle,
            columns: modUi.columnsText
          });
          modUi.msg = `${modUi.editId ? "已更新" : "已新增"}自定义模块「${modUi.name.trim()}」，点击上方卡片即可生成今日模块页`;
          modUi.err = false;
          modUi.editId = "";
          modUi.name = "";
          modUi.description = "";
          await drawModulesArea();
          drawModuleBuilder();
        } catch (err) {
          modUi.msg = err.message;
          modUi.err = true;
          drawModuleBuilder();
        }
      });
      if (modUi.editId) {
        const cancelEdit = el(foot, "button", "取消编辑", "diary-ghost-btn is-mini");
        cancelEdit.type = "button";
        cancelEdit.addEventListener("click", () => {
          Object.assign(modUi, { editId: "", name: "", description: "", sectionTitle: "" });
          drawModuleBuilder();
        });
      }
    };

    const toggleBuilderBtn = el(headActions, "button", "⚙ 自定义扩展模块", "diary-ghost-btn");
    toggleBuilderBtn.type = "button";
    toggleBuilderBtn.addEventListener("click", () => {
      modUi.builderOpen = !modUi.builderOpen;
      drawModuleBuilder();
    });

    const toggleSrcBtn = el(headActions, "button", "👁 阅读显隐源码", "diary-ghost-btn");
    toggleSrcBtn.type = "button";
    toggleSrcBtn.title = "仅阅读模式下临时切换待办/日程源码抽屉显示状态";
    toggleSrcBtn.addEventListener("click", () => {
      const hostView = mount.closest?.(".markdown-preview-view, .diary-plan, .workspace-leaf-content");
      if (hostView?.classList?.toggle) {
        const shown = hostView.classList.toggle("is-show-source-callouts");
        toggleSrcBtn.textContent = shown ? "🙈 隐藏源码抽屉" : "👁 阅读显隐源码";
      }
    });

    await drawModulesArea();
    drawModuleBuilder();

    // Daily Here·Yonder Memo integration widget (counts + inline preview + quick capture for this date)
    const memoDataFile = app.vault.getAbstractFileByPath("scripts/diary-memo/data.js");
    if (memoDataFile) {
      try {
        const memoApi = new Function("app", await app.vault.cachedRead(memoDataFile))(app);
        const mBox = el(wrap, "section", "", "dm-diary-daily-box");
        const mHead = el(mBox, "div", "", "dm-diary-daily-head");
        const mTitle = el(mHead, "span", `✦ 今日随心记（${date}）`, "dm-diary-daily-title");
        const mActs = el(mHead, "div", "", "dm-diary-daily-actions");

        const quickPlugin = app.plugins?.plugins?.["quick-memo"];
        if (quickPlugin?.openQuickCaptureModal) {
          const capBtn = el(mActs, "button", "⚡ 弹窗速记", "diary-ghost-btn");
          capBtn.type = "button";
          capBtn.addEventListener("click", () => quickPlugin.openQuickCaptureModal());
        }
        const openWbBtn = el(mActs, "button", "随心记工作台 ↗", "diary-ghost-btn");
        openWbBtn.type = "button";
        openWbBtn.addEventListener("click", async () => {
          if (quickPlugin?.openWorkbenchView) {
            await quickPlugin.openWorkbenchView("tab");
            return;
          }
          const wb = app.vault.getAbstractFileByPath(memoApi.WORKBENCH_PATH);
          if (wb) await app.workspace.getLeaf(false).openFile(wb);
        });

        const listHost = el(mBox, "div", "", "dm-diary-memo-list");
        const drawDailyMemos = async () => {
          const allMemos = await memoApi.listMemos();
          const daily = memoApi.summarizeMemos(allMemos, memoApi.periodRange("daily", date, date));
          const weekly = memoApi.summarizeMemos(allMemos, memoApi.periodRange("weekly", "", date));
          mTitle.textContent = `✦ 今日随心记（${date}）：${daily.total} 条（🌱${daily.inbox} / 🌿${daily.growing} / 🌲${daily.archived}） · 本周累计 ${weekly.total} 条`;
          listHost.replaceChildren();
          if (!daily.items.length) {
            el(listHost, "p", "今日暂无随心记，下方可顺手记一条自动归入当月灵感流。", "diary-task-empty");
            return;
          }
          for (const item of daily.items) {
            const row = el(listHost, "div", "", "dm-diary-memo-row");
            el(row, "span", item.time, "dm-diary-memo-time");
            const stMeta = memoApi.STATUS_META[item.status] || memoApi.STATUS_META.inbox;
            el(row, "span", stMeta.token, "diary-mini-chip");
            if (item.tags?.length) el(row, "span", item.tags.map(t => "#" + t).join(" "), "diary-mini-chip is-accent");
            const preview = truncate(String(item.content || "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " "), 72);
            el(row, "span", preview + (item.threads?.length ? `（+${item.threads.length} 追记）` : ""));
          }
        };

        const qForm = el(mBox, "form", "", "dm-diary-quick-form");
        const qIn = el(qForm, "input", "", "dm-diary-quick-input");
        qIn.type = "text";
        qIn.placeholder = `顺手记一条 ${date} 的随心记（直接写进当月流并联动日/周/月/季/年统计）…`;
        const qBtn = el(qForm, "button", "+ 记入随心记", "diary-primary-btn");
        qBtn.type = "submit";
        qForm.addEventListener("submit", async ev => {
          ev.preventDefault();
          const val = qIn.value.trim();
          if (!val || qBtn.disabled) return;
          qBtn.disabled = true;
          try {
            const today = memoApi.nowParts().date;
            const stamp = date === today ? new Date() : new Date(`${date}T12:00:00`);
            await memoApi.addMemo({ content: val, tags: ["随感"], now: stamp });
            qIn.value = "";
            app.workspace?.trigger?.("quick-memo:updated");
            await drawDailyMemos();
        if (app.workspace?.on && app.workspace?.offref) {
          const memoSubSym = Symbol.for("diaryos.diary.dailyMemo.wsListeners.v1");
          const memoSubStore = app[memoSubSym] ??= new WeakMap();
          const prevRef = memoSubStore.get(mount);
          if (prevRef) app.workspace.offref(prevRef);
          const ref = app.workspace.on("quick-memo:updated", () => {
            if (!mount.isConnected) return;
            const active = mount.ownerDocument?.activeElement;
            if (active === qIn) return;
            drawDailyMemos().catch(() => {});
          });
          memoSubStore.set(mount, ref);
        }
          } finally {
            qBtn.disabled = false;
          }
        });

        await drawDailyMemos();
        if (app.workspace?.on && app.workspace?.offref) {
          const memoSubSym = Symbol.for("diaryos.diary.dailyMemo.wsListeners.v1");
          const memoSubStore = app[memoSubSym] ??= new WeakMap();
          const prevRef = memoSubStore.get(mount);
          if (prevRef) app.workspace.offref(prevRef);
          const ref = app.workspace.on("quick-memo:updated", () => {
            if (!mount.isConnected) return;
            const active = mount.ownerDocument?.activeElement;
            if (active === qIn) return;
            drawDailyMemos().catch(() => {});
          });
          memoSubStore.set(mount, ref);
        }
      } catch (err) {
        el(wrap, "p", "今日随心记联动暂不可用：" + (err?.message || err), "diary-inline-error");
      }
    }

    // Upgrade historical period views if needed
    const upgradeFile = app.vault.getAbstractFileByPath("scripts/diary-period/upgrade.js");
    if (upgradeFile) {
      try {
        const upgrade = new Function(await app.vault.cachedRead(upgradeFile))();
        await upgrade(app, api, date, owner);
      } catch (error) {
        el(wrap, "p", "本日计划已就绪；周期页未自动升级：" + error.message, "diary-inline-error");
      }
    }
    return;
  }

  // ==================== SUBMODULE DETAIL VIEWS ====================
  const key = api.moduleKeyForPath(date, owner);
  if (input?.view !== "detail" || !key) return;
  const day = await api.readDay(date, {finance: key === "finance", tasks: true});

  if (key === "work") {
    const carryover = await api.previousWorkCarryover(date);
    if (carryover?.items?.length) {
      const carryCard = el(mount, "div", "", "diary-carryover-card");
      const head = el(carryCard, "div", "", "diary-carryover-head");
      const tw = el(head, "div", "", "diary-carryover-title-wrap");
      el(tw, "span", "前序待验证接续", "diary-carryover-kicker");
      el(tw, "strong", carryover.date, "diary-carryover-date");
      button(head, "打开前序工作页 →", async () => {
        const f = app.vault.getAbstractFileByPath(carryover.path);
        if (f) await app.workspace.getLeaf(false).openFile(f);
      }, "diary-ghost-btn");
      const ul = el(carryCard, "ul", "", "diary-carryover-list");
      for (const item of carryover.items) {
        const li = el(ul, "li", "", "diary-carryover-item");
        if (item.checkbox) {
          const lbl = el(li, "div", "", "diary-carryover-check");
          let curSt = item.status || (item.completed ? "done" : "todo");
          const cb = el(lbl, "button", "", `diary-check-btn is-${curSt}`);
          cb.type = "button";
          cb.title = "点击切换状态：未开始 → 阶段完成 → 已完成";
          cb.innerHTML = drawCheckGlyph(curSt);
          const span = el(lbl, "span", item.text, curSt === "done" ? "diary-task-completed" : "");
          const pBadge = curSt === "partial" ? el(lbl, "span", "阶段完成", "diary-badge is-partial") : null;
          cb.addEventListener("click", async e => {
            cb.disabled = true;
            const nextSt = e.shiftKey ? (curSt === "done" ? "todo" : "done") : (curSt === "todo" ? "partial" : curSt === "partial" ? "done" : "todo");
            try {
              await api.setWorkNextCompleted(carryover.date, item, nextSt);
              curSt = nextSt;
              cb.className = `diary-check-btn is-${curSt}`;
              cb.innerHTML = drawCheckGlyph(curSt);
              span.className = curSt === "done" ? "diary-task-completed" : "";
              if (pBadge) pBadge.style.display = curSt === "partial" ? "" : "none";
            } finally {
              cb.disabled = false;
            }
          });
        } else {
          el(li, "span", "· " + item.text, "diary-carryover-plain");
        }
      }
    }

    const toolBox = el(mount, "section", "", "diary-quick-box");
    const head = el(toolBox, "div", "", "diary-quick-head");
    el(head, "span", "快捷挂接工作课题与文献库", "diary-quick-title");
    button(head, "切换编辑模式填写现场笔记", async () => {
      const file = app.vault.getAbstractFileByPath(owner);
      if (file) await app.workspace.getLeaf(false).openFile(file, {state: {mode: "source"}});
    }, "diary-ghost-btn");

    const chipRow = el(toolBox, "div", "", "diary-chip-row");
    const feedback = el(toolBox, "p", "", "diary-quick-feedback");
    const activeTargets = new Set(day.workLinks.map(l => l.target));
    for (const proj of api.workProjects) {
      const isActive = activeTargets.has(proj.target);
      const chip = button(chipRow, (isActive ? "✓ " : "+ ") + proj.label, async () => {
        const added = await api.toggleWorkProject(date, proj);
        feedback.textContent = (added ? "已挂接：" : "已移除：") + proj.label;
      }, isActive ? "diary-chip is-active" : "diary-chip");
      chip.title = proj.target;
    }

    await dv.view("scripts/diary-tasks", {view: "work", date});
    return;
  }

  if (key === "activity") {
    statStrip(mount, [
      {label: "今日训练项", value: day.activities.length ? `${day.activities.length} 项` : "未记录", meta: day.activities.map(a => a.category).slice(0, 2).join(" · ") || "点击下方专项快捷录入", tone: day.activities.length ? "ok" : "muted"},
      {label: "训练总时长", value: day.activityMinutes != null ? `${format(day.activityMinutes)} min` : "—", meta: "累计有效训练时长", tone: day.activityMinutes ? "ok" : "muted"},
      {label: "心率 / 主观强度", value: day.avgHr != null ? `${format(day.avgHr)} bpm` : (day.avgRpe != null ? `RPE ${format(day.avgRpe)}` : "—"), meta: day.avgHr != null && day.avgRpe != null ? `平均 RPE ${format(day.avgRpe)} / 5` : "支持记录平均心率与 RPE", tone: day.avgHr || day.avgRpe ? "ok" : "muted"},
      {label: "运动总消耗", value: day.exerciseKcal != null ? `${format(day.exerciseKcal)} kcal` : "—", meta: "自动同步至热量与周期汇总", tone: day.exerciseKcal ? "ok" : "muted"}
    ]);

    const box = el(mount, "section", "", "diary-quick-box");
    const head = el(box, "div", "", "diary-quick-head");
    el(head, "span", "快捷记训台（点选专项自动带出分类与训练提示）", "diary-quick-title");
    button(head, "编辑体感与技术复盘", async () => {
      const file = app.vault.getAbstractFileByPath(owner);
      if (file) await app.workspace.getLeaf(false).openFile(file, {state: {mode: "source"}});
    }, "diary-ghost-btn");

    const chipRow = el(box, "div", "", "diary-chip-row");
    const form = el(box, "form", "", "diary-sport-form");

    const makeField = (label, opts = {}) => {
      const wrap = el(form, "label", "", "diary-form-field" + (opts.wide ? " is-wide" : ""));
      el(wrap, "span", label, "diary-form-label");
      const inp = el(wrap, "input");
      inp.type = opts.numeric ? "number" : "text";
      if (opts.numeric) {
        inp.min = opts.min ?? "0";
        if (opts.max) inp.max = opts.max;
        inp.step = opts.step ?? "any";
      }
      if (opts.placeholder) inp.placeholder = opts.placeholder;
      if (opts.required) inp.required = true;
      return inp;
    };

    const catInput = makeField("专项分类", {placeholder: "如：球类运动 / 力量训练", required: true});
    const detailInput = makeField("训练内容（动作 / 组数 / 距离配速）", {placeholder: "如：专项倒地扑救 3×15 + 对墙传球 10min", wide: true});
    const minInput = makeField("时长 (min)", {numeric: true, placeholder: "选填"});
    const hrInput = makeField("平均心率 (bpm)", {numeric: true, placeholder: "选填"});
    const rpeInput = makeField("RPE (1-5)", {numeric: true, min: "1", max: "5", step: "0.5", placeholder: "1~5"});
    const kcalInput = makeField("消耗 (kcal)", {numeric: true, placeholder: "选填"});

    const actions = el(form, "div", "", "diary-form-actions");
    const submit = el(actions, "button", "写入训练记录", "diary-primary-btn");
    submit.type = "submit";
    const status = el(actions, "span", "", "diary-quick-feedback");

    const presetButtons = [];
    for (const preset of api.sportPresets) {
      const chip = el(chipRow, "button", preset.label, "diary-chip");
      chip.type = "button";
      chip.addEventListener("click", () => {
        catInput.value = preset.category;
        detailInput.placeholder = preset.hint;
        for (const b of presetButtons) b.classList.toggle("is-active", b === chip);
        detailInput.focus();
      });
      presetButtons.push(chip);
    }

    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (submit.disabled || !form.reportValidity()) return;
      const values = [catInput, detailInput, minInput, hrInput, rpeInput, kcalInput].map(i => i.value.trim());
      if (!values[0] && !values[1]) {
        status.textContent = "请至少填写专项分类或训练内容。";
        return;
      }
      submit.disabled = true;
      try {
        await api.addRow(date, "activity", values);
        form.reset();
        for (const b of presetButtons) b.classList.remove("is-active");
        status.textContent = "已写入 " + date + " 的训练记录表。";
      } catch (error) {
        status.textContent = "保存失败：" + error.message;
      } finally {
        submit.disabled = false;
      }
    });

    await dv.view("scripts/diary-tasks", {view: "sport", date});
    return;
  }

  if (key === "calories") {
    statStrip(mount, [
      {label: "已记餐次", value: day.mealCount ? `${day.mealCount} 餐` : "未记录", meta: "按估算值记录即可", tone: day.mealCount ? "ok" : "muted"},
      {label: "当日总摄入", value: day.intake != null ? `${format(day.intake)} kcal` : "—", meta: "自动汇总上方餐次表", tone: day.intake ? "ok" : "muted"},
      {label: "当日运动消耗", value: day.exerciseKcal != null ? `${format(day.exerciseKcal)} kcal` : "未记录", meta: "自动读取当日运动模块", tone: day.exerciseKcal ? "ok" : "muted"}
    ]);

    const box = el(mount, "section", "", "diary-quick-box");
    el(el(box, "div", "", "diary-quick-head"), "span", "快捷记一餐", "diary-quick-title");
    const chipRow = el(box, "div", "", "diary-chip-row");
    const form = el(box, "form", "", "diary-meal-form");

    const mealWrap = el(form, "label", "", "diary-form-field");
    el(mealWrap, "span", "餐次", "diary-form-label");
    const mealInput = el(mealWrap, "input");
    mealInput.type = "text";
    mealInput.placeholder = "早餐 / 午餐 / 晚餐 / 加餐";
    mealInput.required = true;

    const kcalWrap = el(form, "label", "", "diary-form-field");
    el(kcalWrap, "span", "估算热量 (kcal)", "diary-form-label");
    const kcalInput = el(kcalWrap, "input");
    kcalInput.type = "number";
    kcalInput.min = "0";
    kcalInput.step = "any";
    kcalInput.placeholder = "如：550";

    const foodWrap = el(form, "label", "", "diary-form-field is-wide");
    el(foodWrap, "span", "食物内容（选填）", "diary-form-label");
    const foodInput = el(foodWrap, "input");
    foodInput.type = "text";
    foodInput.placeholder = "如：全麦面包 + 鸡蛋 + 牛奶";

    const actions = el(form, "div", "", "diary-form-actions");
    const submit = el(actions, "button", "保存餐次", "diary-primary-btn");
    submit.type = "submit";
    const status = el(actions, "span", "", "diary-quick-feedback");

    for (const label of ["早餐", "午餐", "练前加餐", "晚餐", "练后补充"]) {
      const chip = el(chipRow, "button", label, "diary-chip");
      chip.type = "button";
      chip.addEventListener("click", () => {
        mealInput.value = label;
        kcalInput.focus();
      });
    }

    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (submit.disabled || !form.reportValidity()) return;
      const values = [mealInput.value.trim(), kcalInput.value.trim(), foodInput.value.trim()];
      if (!values[0] || (!values[1] && !values[2])) {
        status.textContent = "请填写餐次，并至少提供热量或食物内容。";
        return;
      }
      submit.disabled = true;
      try {
        await api.addRow(date, "calories", values);
        form.reset();
        status.textContent = "已保存到 " + date + " 的餐次表。";
      } catch (error) {
        status.textContent = "保存失败：" + error.message;
      } finally {
        submit.disabled = false;
      }
    });
    return;
  }

  if (key === "finance") {
    const nav = el(mount, "div", "", "diary-finance-nav");
    dv.paragraph(
      (day.layout ? `[[日记/日记/${date}|← 返回当日主日记]]` : `[[日记/00_日记中心|← 返回日记中心]]`) +
      `  ·  [[日记/财务分析/04_视图/今日待核对清单|打开财务待核对清单]]`
    );
    void nav;
    const finance = day.finance;
    if (finance) {
      statStrip(mount, [
        {label: "当日支出", value: `¥${format(finance.expense)}`, tone: "ok"},
        {label: "当日收入", value: `¥${format(finance.income)}`, tone: "muted"},
        {label: "净流出", value: `¥${format(finance.net)}`, tone: "muted"},
        {label: "待处理项", value: `${format((finance.unclassified || 0) + (finance.largePending || 0))} 笔`, meta: `未分类 ${format(finance.unclassified)} · 大额 ${format(finance.largePending)}`, tone: ((finance.unclassified || 0) + (finance.largePending || 0)) > 0 ? "warn" : "ok"}
      ]);
    } else {
      el(mount, "p", "该日期暂无已导入的账单数据。", "diary-task-empty");
    }
    const rows = await api.transactions(date);
    if (rows.length) {
      const details = el(mount, "details", "", "diary-finance-details");
      details.open = rows.length <= 12;
      el(details, "summary", `当日账单流水明细（共 ${rows.length} 笔）`);
      const dirs = {expense: "支出", income: "收入", transfer: "转账", neutral: "中性"};
      table(details, ["时间", "收支", "金额", "交易对方", "说明", "分类"], rows.map(r => [
        r.tx_time?.slice(11, 16), dirs[r.direction] || r.direction, r.amount, r.counterparty, r.item, r.category_effective
      ]));
    }
    return;
  }

  // ==================== CUSTOM MODULE DETAIL VIEW ====================
  const customDef = api.customModuleDef?.(key);
  if (customDef) {
    const drawCustomDetail = () => {
      mount.replaceChildren();
      const modState = day.customModules?.[customDef.id] || { rows: [], items: [], bullets: [], count: 0, done: 0, partial: 0 };
      statStrip(mount, [
        { label: "模块名称", value: customDef.name, meta: customDef.schemaType === "table" ? "结构化表格" : customDef.schemaType === "checklist" ? "四态打卡清单" : "要点记录", tone: "ok" },
        { label: "今日记录数", value: `${modState.count} 条`, meta: modState.count ? "已自动汇总回主日记卡片" : "填写后自动同步主日记", tone: modState.count ? "ok" : "muted" },
        ...(customDef.schemaType === "checklist" ? [{ label: "完成进度", value: `${modState.done}/${modState.count}`, meta: modState.partial ? `另 ${modState.partial} 项阶段完成` : "支持四态勾选", tone: modState.done && modState.done === modState.count ? "ok" : "muted" }] : [])
      ]);

      const box = el(mount, "section", "", "diary-quick-box");
      const head = el(box, "div", "", "diary-quick-head");
      el(head, "span", `${customDef.name} · 快捷录入台`, "diary-quick-title");
      button(head, "切换编辑模式自由书写", async () => {
        const file = app.vault.getAbstractFileByPath(owner);
        if (file) await app.workspace.getLeaf(false).openFile(file, { state: { mode: "source" } });
      }, "diary-ghost-btn");

      const statusMsg = el(box, "p", "", "diary-quick-feedback");

      if (customDef.schemaType === "table") {
        const cols = customDef.columns?.length ? customDef.columns : ["项目", "记录内容", "备注"];
        const form = el(box, "form", "", "diary-sport-form");
        const inputs = cols.map((col, idx) => {
          const wrap = el(form, "label", "", "diary-form-field" + (idx === 1 ? " is-wide" : ""));
          el(wrap, "span", col, "diary-form-label");
          const inp = el(wrap, "input");
          inp.type = "text";
          inp.placeholder = `填写${col}…`;
          return inp;
        });
        const act = el(form, "div", "", "diary-form-actions");
        const submit = el(act, "button", "+ 添加一行记录", "diary-primary-btn");
        submit.type = "submit";
        form.addEventListener("submit", async ev => {
          ev.preventDefault();
          if (submit.disabled) return;
          submit.disabled = true;
          try {
            await api.addCustomModuleEntry(date, customDef.id, inputs.map(i => i.value.trim()));
            for (const i of inputs) i.value = "";
            const nextDay = await api.readDay(date, { finance: false, tasks: false });
            Object.assign(day, nextDay);
            drawCustomDetail();
          } catch (err) {
            statusMsg.textContent = "保存失败：" + err.message;
          } finally {
            submit.disabled = false;
          }
        });
        if (modState.rows.length) {
          table(box, cols, modState.rows);
        }
      } else if (customDef.schemaType === "checklist") {
        if (modState.items.length) {
          const ul = el(box, "ul", "", "diary-carryover-list");
          for (const item of modState.items) {
            const li = el(ul, "li", "", "diary-carryover-item");
            const lbl = el(li, "div", "", "diary-carryover-check");
            let curSt = item.status;
            const cb = el(lbl, "button", "", `diary-check-btn is-${curSt}`);
            cb.type = "button";
            cb.innerHTML = drawCheckGlyph(curSt);
            const span = el(lbl, "span", item.text, curSt === "done" ? "diary-task-completed" : "");
            cb.addEventListener("click", async e => {
              cb.disabled = true;
              const nextSt = e.shiftKey ? (curSt === "done" ? "todo" : "done") : (curSt === "todo" ? "partial" : curSt === "partial" ? "done" : "todo");
              try {
                await api.toggleCustomModuleItem(date, customDef.id, item, nextSt);
                curSt = nextSt;
                cb.className = `diary-check-btn is-${curSt}`;
                cb.innerHTML = drawCheckGlyph(curSt);
                span.className = curSt === "done" ? "diary-task-completed" : "";
              } finally {
                cb.disabled = false;
              }
            });
          }
        }
      } else {
        if (modState.bullets.length) {
          const ul = el(box, "ul", "", "diary-carryover-list");
          for (const b of modState.bullets) el(ul, "li", b, "diary-carryover-item");
        }
      }

      const addPlaceholder = modState.kind === "checklist"
        ? `添加「${customDef.name}」清单项…`
        : `记录一条「${customDef.name}」要点…`;
      const addBtnText = modState.kind === "checklist" ? "+ 添加清单项" : "+ 添加要点";
      const form = el(box, "form", "", "diary-sched-composer");
      let sub;
      const submitCustomEntry = async () => {
        const clean = String(inp.value ?? "").replace(/[\r\n]+/g, " ").trim();
        if (!clean || sub.disabled) return;
        sub.disabled = true;
        try {
          await api.addCustomModuleEntry(date, customDef.id, clean);
          const nextDay = await api.readDay(date, { finance: false, tasks: false });
          Object.assign(day, nextDay);
          drawCustomDetail();
        } catch (err) {
          statusMsg.textContent = "保存失败：" + err.message;
        } finally {
          sub.disabled = false;
        }
      };
      const inp = tagUi?.createAutoTextarea
        ? tagUi.createAutoTextarea(form, {
            placeholder: addPlaceholder,
            rows: 2,
            onSubmit: () => submitCustomEntry()
          })
        : (() => {
            const ta = el(form, "textarea", "", "diary-sched-textarea");
            ta.rows = 2;
            ta.placeholder = addPlaceholder;
            return ta;
          })();
      const actRow = el(form, "div", "", "diary-sched-input-row is-textarea-actions");
      el(actRow, "span", "Enter 添加 · Shift+Enter 换行", "diary-sched-editor-hint");
      const btnWrap = el(actRow, "div", "", "diary-sched-action-btns");
      sub = el(btnWrap, "button", addBtnText, "diary-primary-btn is-compact");
      sub.type = "submit";
      form.addEventListener("submit", async ev => {
        ev.preventDefault();
        await submitCustomEntry();
      });
    };
    drawCustomDetail();
  }
})();
