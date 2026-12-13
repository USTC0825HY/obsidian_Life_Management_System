return (async () => {
  const {kind, section} = input;
  const app = dv.app;
  const currentKey = dv.current()?.file?.name || "";
  await api.ensureSharedConfig?.();
  const cfgFile = app.vault.getAbstractFileByPath("scripts/diary-shared/config.js");
  const cfgSym = Symbol.for("diaryos.diary.sharedConfig.api.v1");
  if (!app[cfgSym] && cfgFile) {
    app[cfgSym] = new Function("app", await app.vault.cachedRead(cfgFile))(app);
    await app[cfgSym].loadConfig();
  }
  const uiFile = app.vault.getAbstractFileByPath("scripts/diary-shared/tag-ui.js");
  const uiSym = Symbol.for("diaryos.diary.sharedTagUi.v1");
  if (!app[uiSym] && uiFile) {
    app[uiSym] = new Function("app", await app.vault.cachedRead(uiFile))(app);
  }
  const configApi = api.sharedConfig?.() || app[cfgSym] || null;
  const tagUi = app[uiSym] || null;

  const doc = dv.container.ownerDocument;
  const el = (parent, tag, text, cls) => {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text != null && text !== "") node.textContent = text;
    parent.appendChild(node);
    return node;
  };

  const openOrCreatePeriod = async (targetKind, targetKey) => {
    const cfg = {
      weekly: {folder: "日记/周记", tpl: "模板/周记模板.md"},
      quarterly: {folder: "日记/季记", tpl: "模板/季记模板.md"},
      yearly: {folder: "日记/年记", tpl: "模板/年记模板.md"}
    }[targetKind];
    if (!cfg) return;
    const path = `${cfg.folder}/${targetKey}.md`;
    let file = app.vault.getAbstractFileByPath(path);
    if (!file) {
      const tplFile = app.vault.getAbstractFileByPath(cfg.tpl);
      if (!tplFile) throw new Error("缺少模板文件：" + cfg.tpl);
      if (!app.vault.getAbstractFileByPath(cfg.folder)) {
        await app.vault.createFolder(cfg.folder);
      }
      let content = await app.vault.read(tplFile);
      const nowStamp = window.moment().format("YYYYMMDDHHmmss");
      content = content.replace(/\{\{date:YYYYMMDDHHmmss\}\}/g, nowStamp);
      if (targetKind === "weekly") {
        const wm = model.weekMeta(targetKey);
        content = content
          .replace(/\{\{date:GGGG\}\}/g, String(wm?.year ?? targetKey.slice(0, 4)))
          .replace(/\{\{date:WW\}\}/g, targetKey.slice(-2));
      } else if (targetKind === "quarterly") {
        const qm = model.quarterMeta(targetKey);
        content = content
          .replace(/\{\{date:YYYY\}\}/g, String(qm?.year ?? targetKey.slice(0, 4)))
          .replace(/\{\{date:Q\}\}/g, String(qm?.quarter ?? targetKey.slice(-1)))
          .replace(/\{\{DATE:YYYY-\[Q\]Q\}\}/g, targetKey);
      } else if (targetKind === "yearly") {
        content = content.replace(/\{\{date:YYYY\}\}/g, targetKey.slice(0, 4));
      }
      file = await app.vault.create(path, content);
    }
    await app.workspace.getLeaf(false).openFile(file);
  };

  // ==================== DYNAMIC NAVIGATION RIBBON ====================
  // The historical monthly template has no dynamic navigation block.
  if (configApi?.identity && (kind === "monthly" ? section === "tasks" : section === "nav")) {
    el(dv.container, "div", configApi.identity.verse.review, "yonder-verse yonder-review");
  }
  if (section === "nav") {
    const bar = el(dv.container, "div", "", "diary-period-nav");
    const addLink = (label, path, fallbackCreate = null) => {
      const exists = app.vault.getAbstractFileByPath(path);
      const btn = el(bar, "a", label, exists ? "diary-nav-pill" : "diary-nav-pill is-pending");
      btn.href = "#";
      btn.title = exists ? path : `点击创建并打开 ${path}`;
      btn.addEventListener("click", async e => {
        e.preventDefault();
        if (exists) await app.workspace.getLeaf(false).openFile(exists);
        else if (fallbackCreate) await fallbackCreate();
      });
    };

    if (kind === "weekly") {
      const wm = model.weekMeta(currentKey);
      if (wm) {
        el(bar, "span", `${wm.start} ~ ${wm.end}`, "diary-nav-range");
        addLink(`← ${wm.prevKey}`, `日记/周记/${wm.prevKey}.md`, () => openOrCreatePeriod("weekly", wm.prevKey));
        addLink(`所属季记 ${wm.quarterKey}`, `日记/季记/${wm.quarterKey}.md`, () => openOrCreatePeriod("quarterly", wm.quarterKey));
        addLink(`${wm.yearKey} 年记`, `日记/年记/${wm.yearKey}.md`, () => openOrCreatePeriod("yearly", wm.yearKey));
        addLink("日记中心", "日记/00_日记中心.md");
        addLink(`${wm.nextKey} →`, `日记/周记/${wm.nextKey}.md`, () => openOrCreatePeriod("weekly", wm.nextKey));
      }
    } else if (kind === "quarterly") {
      const qm = model.quarterMeta(currentKey);
      if (qm) {
        el(bar, "span", `${qm.start} ~ ${qm.end}（共 ${qm.weeks.length} 周）`, "diary-nav-range");
        addLink(`← ${qm.prevKey}`, `日记/季记/${qm.prevKey}.md`, () => openOrCreatePeriod("quarterly", qm.prevKey));
        addLink(`${qm.yearKey} 年记`, `日记/年记/${qm.yearKey}.md`, () => openOrCreatePeriod("yearly", qm.yearKey));
        addLink("日记中心", "日记/00_日记中心.md");
        addLink("工作总入口", "00_工作与项目/00_工作总入口.md");
        addLink(`${qm.nextKey} →`, `日记/季记/${qm.nextKey}.md`, () => openOrCreatePeriod("quarterly", qm.nextKey));
      }
    } else if (kind === "yearly") {
      const y = Number(currentKey);
      if (Number.isFinite(y)) {
        addLink(`← ${y - 1} 年记`, `日记/年记/${y - 1}.md`, () => openOrCreatePeriod("yearly", String(y - 1)));
        for (const q of [1, 2, 3, 4]) {
          const qKey = `${y}-Q${q}`;
          addLink(`Q${q} 季记`, `日记/季记/${qKey}.md`, () => openOrCreatePeriod("quarterly", qKey));
        }
        addLink("日记中心", "日记/00_日记中心.md");
        addLink(`${y + 1} 年记 →`, `日记/年记/${y + 1}.md`, () => openOrCreatePeriod("yearly", String(y + 1)));
      }
    }
    return;
  }

  // ==================== DOWNWARD GOAL CASCADE ====================
  if (section === "parentGoals") {
    let parentKind = null;
    let parentKey = null;
    let parentPath = null;
    let title = "";
    if (kind === "weekly") {
      const wm = model.weekMeta(currentKey);
      if (!wm) return;
      parentKind = "quarterly";
      parentKey = wm.quarterKey;
      parentPath = `日记/季记/${parentKey}.md`;
      title = `本季核心战役透视 · ${parentKey}`;
    } else if (kind === "quarterly") {
      const qm = model.quarterMeta(currentKey);
      if (!qm) return;
      parentKind = "yearly";
      parentKey = qm.yearKey;
      parentPath = `日记/年记/${parentKey}.md`;
      title = `年度主线透视 · ${parentKey}`;
    } else {
      return;
    }

    const goalData = await model.readNoteGoals(app, parentPath);
    const card = el(dv.container, "div", "", "diary-goal-cascade");
    const head = el(card, "div", "", "diary-goal-cascade-head");
    const tw = el(head, "div", "", "diary-carryover-title-wrap");
    el(tw, "span", kind === "weekly" ? "季度对齐" : "年度对齐", "diary-goal-kicker");
    el(tw, "strong", title, "diary-goal-title");

    const actionBtn = el(head, "button", goalData.exists ? `打开 ${parentKey} →` : `创建 ${parentKey} 设定目标 →`, "diary-ghost-btn");
    actionBtn.type = "button";
    actionBtn.addEventListener("click", () => openOrCreatePeriod(parentKind, parentKey));

    if (!goalData.exists) {
      el(card, "p", `尚未创建 ${parentKey}，点击右上角即可一键生成并设定上级阶段目标。`, "diary-goal-empty");
      return;
    }
    if (!goalData.items.length) {
      el(card, "p", `${parentKey} 中暂未填写具体目标条目，点击右上角补充后将在此自动透视对齐。`, "diary-goal-empty");
      return;
    }

    const checkSvg = st => {
      if (st === "done") return '<svg viewBox="0 0 18 18" class="diary-check-svg" aria-hidden="true"><rect x="1.8" y="1.8" width="14.4" height="14.4" rx="4.6" class="dc-fill"/><path d="M5.1 9.4 L7.8 12.1 L13.1 6.2" class="dc-tick"/></svg>';
      if (st === "partial") return '<svg viewBox="0 0 18 18" class="diary-check-svg" aria-hidden="true"><rect x="1.8" y="1.8" width="14.4" height="14.4" rx="4.6" class="dc-frame"/><path d="M2.6 13.8 L2.6 5.2 A2.6 2.6 0 0 1 5.2 2.6 L13.8 2.6 Z" class="dc-half"/></svg>';
      if (st === "canceled") return '<svg viewBox="0 0 18 18" class="diary-check-svg" aria-hidden="true"><rect x="1.8" y="1.8" width="14.4" height="14.4" rx="4.6" class="dc-frame"/><path d="M5.4 9 L12.6 9" class="dc-dash"/></svg>';
      return '<svg viewBox="0 0 18 18" class="diary-check-svg" aria-hidden="true"><rect x="1.8" y="1.8" width="14.4" height="14.4" rx="4.6" class="dc-frame"/></svg>';
    };

    const ul = el(card, "ul", "", "diary-goal-list");
    for (const item of goalData.items) {
      const li = el(ul, "li", "", "diary-goal-item");
      const lbl = el(li, "div", "", "diary-goal-check");
      let curSt = item.status || (item.completed ? "done" : "todo");
      const cb = el(lbl, "button", "", `diary-check-btn is-${curSt}`);
      cb.type = "button";
      cb.innerHTML = checkSvg(curSt);
      cb.title = "点击流转：未开始 → 阶段完成 → 已完成（Shift+点击直接完成）";
      const gTags = Array.isArray(item.tags) && item.tags.length
        ? item.tags
        : (item.domain && item.domain !== "general"
          ? [{ domain: item.domain, domainLabel: item.domainLabel || "工作", tone: item.domain, subtype: item.subtype || "" }]
          : []);
      for (const tg of gTags) {
        const bTxt = tg.subtype ? `${tg.domainLabel || "工作"} · ${tg.subtype}` : (tg.domainLabel || "工作");
        el(lbl, "span", bTxt, `diary-badge is-${tg.tone || tg.domain || "work"}`);
      }
      for (const ht of (item.hashTags || [])) {
        el(lbl, "span", `#${ht}`, "diary-hash-badge");
      }
      const txt = el(lbl, "span", item.text, curSt === "done" ? "diary-task-completed" : curSt === "canceled" ? "diary-task-canceled" : "");
      const pBadge = curSt === "partial" ? el(lbl, "span", "阶段完成", "diary-badge is-partial") : null;
      cb.addEventListener("click", async e => {
        cb.disabled = true;
        const nextSt = e.shiftKey ? (curSt === "done" ? "todo" : "done") : (curSt === "todo" ? "partial" : curSt === "partial" ? "done" : "todo");
        try {
          await model.toggleNoteGoal(app, parentPath, item, nextSt);
          curSt = nextSt;
          cb.className = `diary-check-btn is-${curSt}`;
          cb.innerHTML = checkSvg(curSt);
          txt.className = curSt === "done" ? "diary-task-completed" : curSt === "canceled" ? "diary-task-canceled" : "";
          if (pBadge) pBadge.style.display = curSt === "partial" ? "" : "none";
        } finally {
          cb.disabled = false;
        }
      });
    }
    return;
  }

  const renderMemoPeriodPanel = async (compactFallback = false) => {
    const mFile = app.vault.getAbstractFileByPath("scripts/diary-memo/data.js");
    if (!mFile) return;
    if (compactFallback) {
      const cPath = dv.currentFilePath || dv.current()?.file?.path || "";
      if (cPath && app.vault.getAbstractFileByPath(cPath)) {
        const rawCur = await dv.io.load(cPath);
        if (/"memos"/.test(rawCur)) return;
      }
    }
    const memoApi = new Function("app", await app.vault.cachedRead(mFile))(app);
    const st = await memoApi.listMemosByPeriod(kind, currentKey);
    const wbLink = "[[00_Inbox_收集箱/个人随记/00_随心记工作台|打开随心记工作台 ↗]]";

    const headline = st.total
      ? `本周期共记录 **${st.total}** 条随心记（🌱 闪念 ${st.inbox} · 🌿 延伸中 ${st.growing} · 🌲 已归档 ${st.archived}） · 延伸追记 **${st.threadsCount}** 次 · 升格/归档 **${st.promotedCount}** 条 · 活跃 **${st.activeDays}** 天  ｜  ${wbLink}`
      : `本周期暂无随心记记录。  ｜  ${wbLink}`;

    const subKeyOf = m => {
      if (kind === "weekly") return m.date;
      if (kind === "yearly") return memoApi.periodKey(m.date, "quarterly");
      return memoApi.periodKey(m.date, "weekly");
    };
    const subColTitle = kind === "weekly" ? "日期" : kind === "yearly" ? "季度" : "周次";
    const subMap = new Map();
    for (const m of st.items) {
      const k = subKeyOf(m) || m.date;
      if (!subMap.has(k)) subMap.set(k, []);
      subMap.get(k).push(m);
    }

    if (compactFallback) {
      const det = el(dv.container, "details", "", "diary-finance-details");
      el(det, "summary", `✦ 本周期随心记统计（共 ${st.total} 条 · 🌱${st.inbox} / 🌿${st.growing} / 🌲${st.archived} · 延伸+${st.threadsCount} · 升格${st.promotedCount}）`);
      if (!st.total) {
        el(det, "p", "本周期暂未录入随心记。", "diary-task-empty");
        return;
      }
      const ul = el(det, "ul", "", "diary-carryover-list");
      for (const m of st.items.slice(0, 18)) {
        const stMeta = memoApi.STATUS_META[m.status] || memoApi.STATUS_META.inbox;
        const preview = String(m.content || "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").slice(0, 72);
        el(ul, "li", `${m.date} ${m.time} · ${stMeta.token} · ${preview}`, "diary-carryover-item");
      }
      return;
    }

    dv.paragraph(headline);
    if (!st.total) return;

    if (st.topTags.length) {
      dv.paragraph("**高频灵感标签**：" + st.topTags.slice(0, 8).map(t => `\`#${t.tag}\` (${t.count})`).join(" · "));
    }

    const tableRows = [...subMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, list]) => {
        const sub = memoApi.summarizeMemos(list);
        const labelNode = kind === "weekly"
          ? (app.vault.getAbstractFileByPath(`日记/日记/${k}.md`) ? dv.fileLink(`日记/日记/${k}`, false, k) : k)
          : kind === "yearly"
            ? (app.vault.getAbstractFileByPath(`日记/季记/${k}.md`) ? dv.fileLink(`日记/季记/${k}`, false, k) : k)
            : (app.vault.getAbstractFileByPath(`日记/周记/${k}.md`) ? dv.fileLink(`日记/周记/${k}`, false, k) : k);
        const tagsTxt = sub.topTags.slice(0, 3).map(t => "#" + t.tag).join(" ") || "—";
        return [
          labelNode,
          String(sub.total),
          `🌱${sub.inbox} / 🌿${sub.growing} / 🌲${sub.archived}`,
          String(sub.threadsCount),
          kind === "weekly" ? tagsTxt : String(sub.promotedCount)
        ];
      });
    dv.table(
      [subColTitle, "条数", "闪念 / 延伸 / 归档", "追记次数", kind === "weekly" ? "涉及标签" : "升格/归档数"],
      tableRows
    );

    const det = el(dv.container, "details", "", "diary-finance-details");
    el(det, "summary", `展开本周期随心记明细（共 ${st.total} 条）`);
    const ul = el(det, "ul", "", "diary-carryover-list");
    for (const m of st.items) {
      const stMeta = memoApi.STATUS_META[m.status] || memoApi.STATUS_META.inbox;
      const preview = String(m.content || "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").slice(0, 88);
      const extra = [];
      if (m.threads?.length) extra.push(`↳${m.threads.length}条延伸`);
      if (m.links?.length) extra.push(`↗${m.links.length}处归档`);
      el(ul, "li", `${m.date} ${m.time} · ${stMeta.token}${m.tags?.length ? " " + m.tags.map(t => "#" + t).join(" ") : ""}｜${preview}${extra.length ? " （" + extra.join(" / ") + "）" : ""}`, "diary-carryover-item");
    }
  };

  if (section === "memos") {
    await renderMemoPeriodPanel(false);
    return;
  }

  // ==================== UPWARD DATA AGGREGATION ====================
  const rows = await model.periodRows(dv, app, api, kind);
  const groupKind = kind === "yearly" ? "quarterly" : "weekly";
  const keyOf = date => kind === "weekly" ? date : model.periodKey(date, groupKind);
  const label = kind === "weekly" ? "日期" : kind === "yearly" ? "季度" : "周次";
  const groups = new Map();
  for (const row of rows) {
    const key = keyOf(row.date);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const dateLink = date => dv.fileLink("日记/日记/" + date, false, date);
  const moduleLink = (date, modKey, text) => {
    const file = api.resolveModuleFile?.(date, modKey);
    return file ? dv.fileLink(file.path, false, text || date) : (text || date);
  };
  const groupLabel = (key, items) => {
    if (kind === "weekly") return items.some(item => item.hasDiary) ? dateLink(key) : key;
    if (groupKind === "weekly") {
      return app.vault.getAbstractFileByPath(`日记/周记/${key}.md`) ? dv.fileLink(`日记/周记/${key}`, false, key) : key;
    }
    if (groupKind === "quarterly") {
      return app.vault.getAbstractFileByPath(`日记/季记/${key}.md`) ? dv.fileLink(`日记/季记/${key}`, false, key) : key;
    }
    return key;
  };
  const number = value => value == null ? "—" : Number(value.toFixed(2)).toLocaleString("zh-CN");
  const money = n => n == null ? "未记录" : "¥" + n.toFixed(2);
  const by = (items, get) => model.measured(items.map(get));
  const metric = (items, key) => by(items, row => row[key]);
  const show = (headers, entries, empty) => entries.length ? dv.table(headers, entries) : dv.paragraph(empty);
  const has = value => value !== undefined && value !== null;
  const checked = tasks => tasks.filter(task => task.completed).length;

  if (section === "tasks") {
    // Quick stage-goal multi-tag composer for Weekly / Quarterly / Yearly notes
    const ownerPath = dv.currentFilePath || dv.current()?.file?.path || "";
    if (["weekly", "quarterly", "yearly"].includes(kind) && ownerPath && model.addNoteGoal && api.taskDomains) {
      const gStore = app[Symbol.for("diaryos.diary.period.goal.v23")] ??= new WeakMap();
      if (!gStore.has(dv.container)) {
        gStore.set(dv.container, {
          open: false,
          domain: "work",
          subtype: "",
          selectedTags: [{domain: "work", subtype: ""}],
          selectedHashTags: [],
          focusedDomain: "work",
          multiTagMode: false,
          manageOpen: false,
          text: "",
          msg: ""
        });
      }
      const gs = gStore.get(dv.container);
      const stageName = kind === "weekly" ? "本周焦点目标" : kind === "quarterly" ? "本季核心战役" : "年度主线里程碑";
      const drawer = el(dv.container, "details", "", "diary-task-history is-period-goal-adder");
      drawer.open = Boolean(gs.open);
      drawer.addEventListener("toggle", () => { if (drawer.isConnected) gs.open = drawer.open; });
      el(drawer, "summary", `+ 快速插入${stageName}（支持多标签叠选 & 自行管理标签 · 免手写格式）`);

      const formHost = el(drawer, "div");
      const drawGoalAdder = () => {
        formHost.replaceChildren();
        const form = el(formHost, "form", "", "diary-sched-composer");
        if (tagUi?.renderMultiTagPicker && configApi) {
          tagUi.renderMultiTagPicker(form, configApi, gs, {
            allowEmpty: false,
            showPriority: false,
            showProjects: false,
            showHashTags: true,
            onConfigSaved: () => api.ensureSharedConfig?.(),
            onRedraw: drawGoalAdder
          });
        } else {
          const domObj = api.domainInfo?.(gs.domain) || api.taskDomains[0];
          const r1 = el(form, "div", "", "diary-type-row");
          el(r1, "span", "分类", "diary-type-label");
          const dChips = el(r1, "div", "", "diary-type-chips");
          for (const dom of api.taskDomains) {
            const act = gs.domain === dom.id;
            const b = el(dChips, "button", dom.label, `diary-type-chip is-${dom.tone}${act ? " is-active" : ""}`);
            b.type = "button";
            b.addEventListener("click", () => {
              gs.domain = dom.id;
              gs.selectedTags = [{ domain: dom.id, subtype: "" }];
              if (!dom.subtypes.includes(gs.subtype)) gs.subtype = "";
              drawGoalAdder();
            });
          }
        }

        const finalTags = tagUi?.normalizeSelectedTags
          ? tagUi.normalizeSelectedTags(gs.selectedTags, false, gs.domain || "work")
          : [{ domain: gs.domain || "work", subtype: gs.subtype || "" }];
        const tagToken = api.formatScheduleTags
          ? api.formatScheduleTags(finalTags, gs.selectedHashTags || [])
          : (api.formatTypeToken ? api.formatTypeToken(gs.domain, gs.subtype) : "[工作]");
        const goalPlaceholder = `输入 ${tagToken} ${stageName}内容，支持长文本自动折行，按 Enter 直接插入上方目标区…`;

        let subBtn;
        const submitGoal = async () => {
          const clean = String(inp.value ?? "").replace(/[\r\n]+/g, " ").trim();
          if (!clean) return;
          if (subBtn) subBtn.disabled = true;
          try {
            const resolvedTags = finalTags.map(t => ({
              domain: t.domain,
              domainLabel: api.domainInfo?.(t.domain)?.label || t.domain,
              subtype: t.subtype || ""
            }));
            await model.addNoteGoal(app, ownerPath, {
              tags: resolvedTags,
              hashTags: gs.selectedHashTags || [],
              domain: resolvedTags[0]?.domain || gs.domain,
              domainLabel: resolvedTags[0]?.domainLabel || "工作",
              subtype: resolvedTags[0]?.subtype || "",
              text: clean
            });
            gs.text = "";
            gs.msg = `已写入上方「${stageName}」：${tagToken} ${clean}`;
            drawGoalAdder();
          } catch (err) {
            gs.msg = "写入失败：" + err.message;
            drawGoalAdder();
          } finally {
            if (subBtn) subBtn.disabled = false;
          }
        };

        const inp = tagUi?.createAutoTextarea
          ? tagUi.createAutoTextarea(form, {
              value: gs.text || "",
              placeholder: goalPlaceholder,
              rows: 2,
              onInput: val => { gs.text = val; },
              onSubmit: () => submitGoal()
            })
          : (() => {
              const ta = el(form, "textarea", "", "diary-sched-textarea");
              ta.rows = 2;
              ta.placeholder = goalPlaceholder;
              ta.value = gs.text || "";
              ta.addEventListener("input", () => { gs.text = ta.value; });
              return ta;
            })();

        const r3 = el(form, "div", "", "diary-sched-input-row is-textarea-actions");
        el(r3, "span", "Enter 插入目标 · Shift+Enter 换行", "diary-sched-editor-hint");
        const btnGroup = el(r3, "div", "", "diary-sched-action-btns");
        subBtn = el(btnGroup, "button", `+ 插入目标`, "diary-primary-btn is-compact");
        subBtn.type = "submit";

        if (gs.msg) el(form, "p", gs.msg, "diary-schedule-toast");

        form.addEventListener("submit", async e => {
          e.preventDefault();
          await submitGoal();
        });
      };
      drawGoalAdder();
    }

    const all = rows.flatMap(row => row.todoTasks || []);
    const work = rows.flatMap(row => row.workTasks || []);
    const sport = rows.flatMap(row => row.sportTasks || []);
    if (!all.length) {
      dv.paragraph("本周期尚无已记录的待办事项。");
      return;
    }
    const active = list => list.filter(t => !t.canceled);
    const partialCount = list => list.filter(t => t.partial).length;
    const allActive = active(all);
    const allPart = partialCount(all);
    const parts = [`总待办完成 **${checked(allActive)}/${allActive.length}** 项${allPart ? `（另 **${allPart}** 项阶段完成中）` : ""}`];
    if (work.length) {
      const wAct = active(work);
      parts.push(`工作完成 **${checked(wAct)}/${wAct.length}** 项`);
    }
    if (sport.length) {
      const sAct = active(sport);
      parts.push(`运动完成 **${checked(sAct)}/${sAct.length}** 项`);
    }
    dv.paragraph(parts.join("  ·  "));

    if (kind === "weekly") {
      dv.table(["日期", "类型标签", "状态", "待办事项"], rows.flatMap(row =>
        (row.todoTasks || []).map(task => {
          const tagParts = Array.isArray(task.tags) && task.tags.length
            ? task.tags.map(t => (t.subtype ? `${t.domainLabel || t.domain} · ${t.subtype}` : (t.domainLabel || t.domain)))
            : [task.subtype ? `${task.domainLabel || "其他"} · ${task.subtype}` : (task.domainLabel || (task.work ? "工作" : task.sport ? "运动" : "日常"))];
          for (const ht of (task.hashTags || [])) tagParts.push(`#${ht}`);
          const domainTxt = tagParts.join(" + ");
          const prefix = task.subtask ? "↳ " : "";
          const badge = task.priority ? `[${task.priority}] ` : "";
          const stTxt = task.completed ? "✓ 已完成" : task.partial ? "◐ 阶段完成" : task.canceled ? "— 已略过" : "待推进";
          return [dv.fileLink(task.path, false, row.date), domainTxt, stTxt, prefix + badge + task.label];
        })
      ));
    } else {
      dv.table([label, "总待办完成", "工作待办完成", "运动待办完成"], [...groups].map(([key, items]) => {
        const a = active(items.flatMap(item => item.todoTasks || []));
        const w = active(items.flatMap(item => item.workTasks || []));
        const s = active(items.flatMap(item => item.sportTasks || []));
        const ap = partialCount(a);
        return a.length ? [
          groupLabel(key, items),
          `${checked(a)} / ${a.length}${ap ? ` (+${ap}阶段)` : ""}`,
          w.length ? `${checked(w)} / ${w.length}` : "—",
          s.length ? `${checked(s)} / ${s.length}` : "—"
        ] : null;
      }).filter(Boolean));
    }

    // Group one resource with all its originating tasks, including skipped
    // items. Work/sport lists overlap with todoTasks; never merge them again.
    const links = app[Symbol.for("diaryos.diary.taskLinks.v1")];
    if (!links?.render || !links.unique) return;
    const resources = new Map();
    for (const task of all) {
      if (!task.links?.length) continue;
      for (const link of links.unique(task.links)) {
        const key = link.kind + ":" + link.target;
        if (!resources.has(key)) resources.set(key, {link, sources: []});
        resources.get(key).sources.push(task);
      }
    }
    if (!resources.size) return;
    const det = el(dv.container, "details", "", "diary-finance-details diary-period-task-links");
    el(det, "summary", "关联资料（" + resources.size + " 项）");
    // Keep large annual summaries cheap. Only resolve a destination when
    // its list is visible, and refresh missing-file states on each re-open.
    const list = el(det, "ul", "", "diary-carryover-list");
    det.addEventListener("toggle", () => {
      list.replaceChildren();
      if (!det.open) return;
      for (const {link, sources} of resources.values()) {
        const item = el(list, "li", "", "diary-carryover-item");
        links.render(item, [link], {sourcePath: sources[0].path, limit: 3});
        for (const task of sources) {
          const line = el(item, "div");
          const source = el(line, "a", task.date);
          source.href = "#";
          source.title = "打开来源日记";
          source.addEventListener("click", async e => {
            e.preventDefault();
            const file = app.vault.getAbstractFileByPath(task.path);
            if (!file || file.children) {
              source.textContent = task.date + "（来源已移动）";
              return;
            }
            try {
              await app.workspace.getLeaf(e.ctrlKey || e.metaKey ? "tab" : false).openFile(file);
            } catch {
              source.textContent = task.date + "（未能打开来源）";
            }
          });
          el(line, "span", " · " + task.label);
        }
      }
    });
    return;
  }

  if (section === "work") {
    const workDays = rows.filter(r => (r.workFieldLines?.length || r.workLinks?.length || r.workNextPending?.length || r.workNote));
    const projectMap = new Map();
    for (const r of rows) {
      for (const link of (r.workLinks || [])) {
        const k = link.target || link.label;
        const entry = projectMap.get(k) || {link, count: 0};
        entry.count++;
        projectMap.set(k, entry);
      }
    }
    const pendingNext = rows.flatMap(r => (r.workNextPending || []).map(item => ({date: r.date, text: item.text})));
    const hourMetric = metric(rows, "workMinutes");

    const summaryPieces = [];
    if (workDays.length) summaryPieces.push(`沉淀工程/工作记录 **${workDays.length}** 天`);
    if (projectMap.size) {
      const projLinks = [...projectMap.values()].map(({link, count}) =>
        (link.target ? `[[${link.target}|${link.label}]]` : link.label) + ` (${count}d)`
      );
      summaryPieces.push(`关联课题：${projLinks.join(" · ")}`);
    }
    if (pendingNext.length) summaryPieces.push(`待验证备忘 **${pendingNext.length}** 项`);
    if (hourMetric.count > 0) summaryPieces.push(`历史记录工时 **${number(hourMetric.sum)}** 分钟`);

    if (summaryPieces.length) dv.paragraph(summaryPieces.join("  ｜  "));
    else dv.paragraph("本周期尚无工作现场沉淀记录。");

    if (kind === "weekly") {
      if (workDays.length) {
        dv.table(["日期", "关联课题", "实验推进与关键结论", "待验证 / 接续备忘"], workDays.map(row => [
          moduleLink(row.date, "work", row.date),
          (row.workLinks || []).map(l => l.target ? dv.fileLink(l.target, false, l.label) : l.label).join("、") || "—",
          row.workFieldLines?.length ? row.workFieldLines.join("；") : (row.workNote || "—"),
          row.workNextPending?.length ? row.workNextPending.map(x => x.text).join("；") : "—"
        ]));
      }
    } else if (workDays.length || hourMetric.count > 0) {
      const periodEntries = [...groups].map(([key, items]) => {
        const dCount = items.filter(r => r.workFieldLines?.length || r.workLinks?.length || r.workNote).length;
        const projs = [...new Set(items.flatMap(r => (r.workLinks || []).map(l => l.label)))];
        const nextCount = items.reduce((sum, r) => sum + (r.workNextPending?.length || 0), 0);
        const mins = metric(items, "workMinutes");
        if (!dCount && !mins.count && !nextCount) return null;
        const cols = [groupLabel(key, items), `${dCount} 天`, projs.join("、") || "—", nextCount ? `${nextCount} 项` : "—"];
        if (hourMetric.count > 0) cols.push(mins.count ? number(mins.sum) + " min" : "—");
        return cols;
      }).filter(Boolean);
      const headers = [label, "工程记录天数", "涉及课题", "待验证余量"];
      if (hourMetric.count > 0) headers.push("记录工时");
      if (periodEntries.length) dv.table(headers, periodEntries);

      if (kind === "quarterly" && pendingNext.length) {
        const details = el(dv.container, "details", "", "diary-finance-details");
        el(details, "summary", `展开本季尚未核销的待验证备忘（${pendingNext.length} 项）`);
        const ul = el(details, "ul", "", "diary-carryover-list");
        for (const p of pendingNext) {
          el(ul, "li", `${p.date} · ${p.text}`, "diary-carryover-item");
        }
      }
    }
    return;
  }

  if (section === "activity") {
    const logged = rows.filter(row => row.activities?.length);
    const allActs = logged.flatMap(row => row.activities.map(a => ({...a, date: row.date, hasDiary: row.hasDiary})));
    const minM = metric(rows, "activityMinutes");
    const kcalM = metric(rows, "exerciseKcal");
    const hrM = by(allActs, a => a.hr);
    const rpeM = by(allActs, a => a.rpe);

    if (!logged.length) {
      dv.paragraph("本周期尚无已记录的运动训练。");
      return;
    }

    const headline = [`训练 **${logged.length}** 天（共 **${allActs.length}** 项）`];
    if (minM.count) headline.push(`总时长 **${number(minM.sum)}** min`);
    if (hrM.count) headline.push(`均心率 **${number(hrM.sum / hrM.count)}** bpm`);
    if (rpeM.count) headline.push(`均强度 **RPE ${number(rpeM.sum / rpeM.count)}**`);
    if (kcalM.count) headline.push(`总消耗 **${number(kcalM.sum)}** kcal`);
    dv.paragraph(headline.join("  ·  "));

    const byCat = new Map();
    for (const act of allActs) {
      const cat = act.category || act.name || "日常运动";
      const cur = byCat.get(cat) || {count: 0, mins: [], hrs: [], kcals: []};
      cur.count++;
      if (Number.isFinite(act.minutes)) cur.mins.push(act.minutes);
      if (Number.isFinite(act.hr) && act.hr > 0) cur.hrs.push(act.hr);
      if (Number.isFinite(act.kcal)) cur.kcals.push(act.kcal);
      byCat.set(cat, cur);
    }
    if (byCat.size) {
      const catRows = [...byCat.entries()]
        .map(([cat, s]) => {
          const mSum = model.measured(s.mins).sum;
          const hAvg = s.hrs.length ? model.measured(s.hrs).sum / s.hrs.length : null;
          const kSum = model.measured(s.kcals).sum;
          return {cat, count: s.count, mSum, hAvg, kSum};
        })
        .sort((a, b) => (b.mSum || 0) - (a.mSum || 0) || b.count - a.count);
      dv.table(["专项分类", "训练频次", "累计时长 (min)", "平均心率 (bpm)", "累计消耗 (kcal)"],
        catRows.map(r => [r.cat, `${r.count} 次`, number(r.mSum), number(r.hAvg), number(r.kSum)])
      );
    }

    if (kind === "weekly") {
      dv.table(["日期", "专项分类", "训练内容", "时长 (min)", "心率 (bpm)", "RPE", "消耗 (kcal)"],
        logged.flatMap(row => row.activities.map(item => [
          moduleLink(row.date, "activity", row.date),
          item.category || item.name,
          item.detail || "—",
          number(item.minutes),
          number(item.hr),
          number(item.rpe),
          number(item.kcal)
        ]))
      );
      const sportNotes = rows.filter(r => r.sportNote);
      if (sportNotes.length) {
        dv.table(["日期", "身体体感与技术复盘"], sportNotes.map(r => [moduleLink(r.date, "activity", r.date), r.sportNote]));
      }
    } else {
      const visible = [...groups].filter(([, items]) => items.some(item => item.activities?.length || has(item.activityMinutes) || has(item.exerciseKcal)));
      if (visible.length) {
        dv.table([label, "训练天数", "训练时长 (min)", "平均心率 (bpm)", "运动消耗 (kcal)"], visible.map(([key, items]) => {
          const hrs = by(items.flatMap(i => i.activities || []), a => a.hr);
          return [
            groupLabel(key, items),
            `${items.filter(i => i.activities?.length).length} 天`,
            number(metric(items, "activityMinutes").sum),
            hrs.count ? number(hrs.sum / hrs.count) : "—",
            number(metric(items, "exerciseKcal").sum)
          ];
        }));
      }
    }
    return;
  }

  if (section === "calories") {
    const metrics = [["intake","已记摄入（kcal）"],["exerciseKcal","已记运动消耗（kcal）"],["netKcal","历史净热量（kcal）"]];
    const summary = metrics.map(([key,title]) => {
      const m = metric(rows, key);
      return [title, number(m.sum), m.count, m.count ? number(m.sum / m.count) : "—"];
    });
    dv.table(["指标", "合计", "记录天数", "记录日均值"], summary);
    const visible = [...groups].filter(([,items]) => items.some(item => metrics.some(([key]) => has(item[key]))));
    if (visible.length) dv.table([label,...metrics.map(([,title]) => title)], visible.map(([key, items]) =>
      [groupLabel(key, items), ...metrics.map(([field]) => number(metric(items,field).sum))]));
    return;
  }

  if (section === "reflections") {
    const reflections = rows.filter(row => row.reflection?.trim());
    show(["日期", "当日认知反思"], reflections.map(row => [dateLink(row.date), row.reflection]), "本周尚无已填写的认知反思。");
    await renderMemoPeriodPanel(true);
    return;
  }

  if (section === "periodReviews") {
    const extractReviewSummary = (rawText) => {
      const text = rawText.replace(/\r\n?/g, "\n")
        .replace(/^```[^\n]*\n[\s\S]*?^```[^\n]*$/gm, "")
        .replace(/<!--[\s\S]*?-->/g, "");
      const lines = text.split("\n");
      const idx = lines.findIndex(line => /^##\s+(?:\d+[.、]?\s*)?(?:每|本|季|年)?(?:周|月|季度?|年度?|周期)复盘(?:与校准)?\s*$/.test(line.trim()));
      const summary = [];
      if (idx >= 0) {
        for (const line of lines.slice(idx + 1)) {
          if (/^## /.test(line)) break;
          if (/^###\s+.*(?:每日反思|复盘联动|周记串联|季记串联)/.test(line)) continue;
          if (line.startsWith("|")) {
            const cells = line.split("|").slice(1, -1).map(s => s.trim());
            if (cells[1] && cells[1] !== "内容" && !/^:?-+:?$/.test(cells[1])) {
              summary.push(cells[0] + "：" + cells[1]);
            }
          } else if (line.trim() && !/^(?:#|> \[!|---|[-*] *$)/.test(line.trim())) {
            summary.push(line.trim());
          }
        }
      }
      return summary.length ? summary.join("　").slice(0, 160) : "尚未填写复盘内容";
    };

    if (kind === "quarterly") {
      const qm = model.quarterMeta(currentKey);
      const entries = [];
      for (const wk of (qm?.weeks || [])) {
        const file = app.vault.getAbstractFileByPath(`日记/周记/${wk}.md`);
        if (!file) continue;
        const text = await dv.io.load(file.path);
        entries.push([dv.fileLink(file.path, false, wk), extractReviewSummary(text)]);
      }
      show(["周记", "周复盘核心摘要"], entries, "本季度尚无已创建的周记。");
      await renderMemoPeriodPanel(true);
      return;
    }

    if (kind === "monthly") {
      const keys = new Set();
      for (let d = 1; d <= 31; d++) {
        const date = currentKey + "-" + String(d).padStart(2, "0");
        if (api.validDate(date)) keys.add(model.periodKey(date, "weekly"));
      }
      const entries = [];
      for (const wk of keys) {
        const file = app.vault.getAbstractFileByPath(`日记/周记/${wk}.md`);
        if (!file) continue;
        const text = await dv.io.load(file.path);
        entries.push([dv.fileLink(file.path, false, wk), extractReviewSummary(text)]);
      }
      show(["周记", "周复盘摘要"], entries, "本月尚无对应周记。");
      await renderMemoPeriodPanel(true);
      return;
    }

    if (kind === "yearly") {
      const entries = [];
      for (const q of [1, 2, 3, 4]) {
        const qKey = `${currentKey}-Q${q}`;
        const qFile = app.vault.getAbstractFileByPath(`日记/季记/${qKey}.md`);
        if (qFile) {
          const text = await dv.io.load(qFile.path);
          entries.push([dv.fileLink(qFile.path, false, qKey), extractReviewSummary(text)]);
          continue;
        }
        // Fallback to legacy monthly notes if this historical quarter has no quarterly note yet
        const qm = model.quarterMeta(qKey);
        const legacyParts = [];
        for (const mKey of (qm?.months || [])) {
          const mFile = app.vault.getAbstractFileByPath(`日记/月记/${mKey}.md`);
          if (!mFile) continue;
          const summary = extractReviewSummary(await dv.io.load(mFile.path));
          if (summary !== "尚未填写复盘内容") legacyParts.push(`${mKey}：${summary}`);
          else legacyParts.push(`[[日记/月记/${mKey}|${mKey}]]`);
        }
        if (legacyParts.length) {
          entries.push([`${qKey}（历史月记归档）`, legacyParts.join(" ｜ ").slice(0, 160)]);
        }
      }
      show(["季度", "季度复盘联动摘要"], entries, "本年度尚无已创建的季记。");
      await renderMemoPeriodPanel(true);
      return;
    }
  }

  // ==================== FINANCE & EVENTS ====================
  const financeRows = rows.filter(row => row.finance);
  const categories = model.categories;
  const adjustments = rows.flatMap(row => row.adjustments || []);
  const adjust = model.measured(adjustments.map(item => item.amount)).sum ?? 0;
  const moneyFields = (items, field) => by(items, row => row.finance?.[field]);
  const ledgerNumber = (row, field) => {
    const value = row.finance?.raw?.[field];
    return value == null || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
  };

  if (section === "finance") {
    const expense = moneyFields(financeRows,"expense"), income = moneyFields(financeRows,"income");
    const budgetKey = {weekly:"week_budget", quarterly:"quarter_budget", monthly:"month_budget", yearly:"year_budget"}[kind];
    let budget = Number(dv.current()?.[budgetKey] || 0);
    if (!(budget > 0) && budgetKey) {
      try {
        const cfg = JSON.parse((await dv.io.load("日记/财务分析/02_规则配置/budget_config.yaml")) || "{}");
        budget = Number(cfg[budgetKey] || 0);
      } catch { /* ignore */ }
    }
    const amounts = [
      ["已记总支出", money(expense.sum)],
      ["已记总收入", money(income.sum)],
      ["净流出", income.sum != null && expense.sum != null ? money(expense.sum - income.sum) : "未记录"],
      ["日均支出（有支出天数）", expense.count ? money(expense.sum / expense.count) : "未记录"],
      ["账本覆盖天数", `${financeRows.length} 天`],
      ["待核对流水（未分类 / 大额）", `${number(moneyFields(financeRows,"unclassified").sum)} / ${number(moneyFields(financeRows,"largePending").sum)}`],
    ];
    if (adjustments.length) amounts.push(["历史手动差额修正", money(adjust)]);
    if (budget > 0) {
      amounts.push(["周期预算", money(budget)]);
      amounts.push(["预算结余", expense.sum != null ? money(budget - expense.sum - adjust) : "未计算"]);
    }
    dv.table(["财务指标", "数值"], amounts);
    return;
  }

  if (section === "trend") {
    const entries = [...groups].filter(([,items]) => items.some(row => row.finance)).map(([key,items]) => {
      const exp = moneyFields(items, "expense").sum;
      const inc = moneyFields(items, "income").sum;
      const net = exp != null && inc != null ? money(exp - inc) : "—";
      return [groupLabel(key, items), money(exp), money(inc), net];
    });
    show([label, "支出", "收入", "净流出"], entries, "本周期尚无账本趋势记录。");
    return;
  }

  const ledgerRows = financeRows.filter(row => row.finance.raw);
  const datedTransactions = await Promise.all(ledgerRows.map(async row =>
    [row.date, row.legacyTransactions ?? await api.transactions(row.date)]));

  if (section === "spend") {
    const cats = [];
    for (const [bucket, title] of Object.entries(categories)) {
      const auto = by(ledgerRows, row => ledgerNumber(row,bucket + "_auto"));
      const manual = model.measured(adjustments.filter(item => item.category === title).map(item => item.amount));
      if (!auto.sum && !manual.sum) continue;
      const total = (auto.sum || 0) + (manual.sum || 0);
      cats.push([title, money(auto.sum), manual.count ? money(manual.sum) : "—", total]);
    }
    cats.sort((a,b) => b[3]-a[3]);
    if (adjustments.length) {
      show(["分类","账本金额","手动修正","合计金额"], cats.map(([c,a,m,t]) => [c,a,m,money(t)]), "暂无分类支出数据。");
    } else {
      show(["消费分类","支出金额"], cats.map(([c,a]) => [c,a]), "暂无分类支出数据。");
    }

    const merchants = new Map();
    for (const [, transactions] of datedTransactions) {
      for (const tx of transactions.filter(tx => tx.direction === "expense")) {
        const name = tx.counterparty || "未注明";
        merchants.set(name, (merchants.get(name) || 0) + Number(tx.amount));
      }
    }
    if (merchants.size) {
      dv.table(["Top 5 消费对象","累计支出"], [...merchants].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([m,t])=>[m,money(t)]));
    }
    if (kind === "quarterly" || kind === "monthly") {
      const topDays = financeRows.filter(row => row.finance.expense > 0).sort((a,b) => b.finance.expense - a.finance.expense).slice(0,5);
      if (topDays.length) {
        dv.table(["高支出日期 Top 5","当日支出"], topDays.map(row => [row.hasDiary ? dateLink(row.date) : row.date, money(row.finance.expense)]));
      }
    }
    return;
  }

  if (section === "large") {
    const large = by(ledgerRows, row => ledgerNumber(row,"large_expense_total"));
    const count = by(ledgerRows, row => ledgerNumber(row,"large_expense_count"));
    if (!count.sum) {
      dv.paragraph("本周期无超过阈值的大额支出记录。");
      return;
    }
    dv.paragraph(`大额支出合计 **${money(large.sum)}**，共 **${number(count.sum)}** 笔。`);
    const entries = [];
    for (const [key,items] of groups) {
      const n = by(items, row => ledgerNumber(row, "large_expense_count"));
      if (n.sum > 0) entries.push([groupLabel(key,items), `${n.sum} 笔`, money(by(items,row => ledgerNumber(row,"large_expense_total")).sum)]);
    }
    if (entries.length && kind !== "weekly") dv.table([label,"大额笔数","大额总额"],entries);

    const configPath = "日记/财务分析/02_规则配置/budget_config.yaml";
    const config = await dv.io.load(configPath);
    const threshold = Number(JSON.parse(config || "{}").large_expense_threshold ?? 100);
    const details = [], buckets = new Map();
    for (const [date, transactions] of datedTransactions) {
      for (const tx of transactions.filter(tx => tx.direction === "expense" && Number(tx.amount) > threshold)) {
        const category = tx.category_effective || "未分类";
        const stat = buckets.get(category) || {count:0,sum:0};
        stat.count++; stat.sum += Number(tx.amount); buckets.set(category,stat);
        details.push([date, tx.counterparty, tx.item, category, money(Number(tx.amount))]);
      }
    }
    if (buckets.size) {
      dv.table(["大额分类","笔数","金额"], [...buckets].sort((a,b)=>b[1].sum - a[1].sum).map(([name,stat])=>[name,`${stat.count} 笔`,money(stat.sum)]));
    }
    if (kind === "weekly" && details.length) {
      dv.table(["日期","交易对方","说明","分类","金额"], details);
    }
    return;
  }

  if (section === "events") {
    const eventStats = new Map();
    for (const row of rows) {
      for (const id of (row.eventRefs || [])) {
        const cur = eventStats.get(id) || {days: 0, txAmount: 0};
        cur.days++;
        eventStats.set(id, cur);
      }
    }
    for (const [, transactions] of datedTransactions) {
      for (const tx of transactions) {
        const eid = String(tx.event_id || "").trim();
        if (!eid) continue;
        const cur = eventStats.get(eid) || {days: 0, txAmount: 0};
        if (tx.direction === "expense") cur.txAmount += Number(tx.amount || 0);
        eventStats.set(eid, cur);
      }
    }
    if (!eventStats.size) return;

    const bookPath = "日记/财务分析/05_事件账本/大件开销事件账本.md";
    const bookText = app.vault.getAbstractFileByPath(bookPath) ? await dv.io.load(bookPath) : "";
    const meta = {};
    for (const line of String(bookText || "").split(/\r?\n/)) {
      if (!line.trim().startsWith("|")) continue;
      const cols = line.split("|").slice(1, -1).map(v => v.trim());
      if (cols.length >= 7 && cols[0] && cols[0] !== "event_id" && !/^:?-+:?$/.test(cols[0])) {
        meta[cols[0]] = {name: cols[1], budget: cols[4], actual: cols[5], status: cols[6]};
      }
    }
    const details = el(dv.container, "details", "", "diary-finance-details");
    el(details, "summary", `关联大件开销事件（${eventStats.size} 项）`);
    const tbl = el(details, "table", "", "diary-clean-table");
    const tr = el(el(tbl, "thead"), "tr");
    for (const h of ["事件ID", "事件名称", "事件预算", "本周期流水累计", "状态"]) el(tr, "th", h);
    const tbody = el(tbl, "tbody");
    for (const [id, st] of [...eventStats.entries()].sort((a,b) => a[0].localeCompare(b[0]))) {
      const r = el(tbody, "tr");
      for (const c of [id, meta[id]?.name || id, meta[id]?.budget || "—", st.txAmount ? money(st.txAmount) : (meta[id]?.actual || "—"), meta[id]?.status || "进行中"]) {
        el(r, "td", String(c));
      }
    }
    return;
  }

  throw new Error("未知周期统计项目：" + section);
})();
