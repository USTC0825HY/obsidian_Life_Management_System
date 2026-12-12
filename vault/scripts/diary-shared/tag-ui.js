// Shared UI helpers for multi-tag selection, multi-badge rendering, and persistent tag management.
// Evaluate with: new Function("app", src)(app)

function createEl(parent, tag, text = "", cls = "") {
  const doc = parent?.ownerDocument || (typeof document !== "undefined" ? document : null);
  if (!doc) throw new Error("No document available for UI rendering");
  const node = doc.createElement(tag);
  if (cls) node.className = cls;
  if (text !== "" && text !== null && text !== undefined) node.textContent = String(text);
  if (parent) parent.appendChild(node);
  return node;
}

function renderTagBadgeStrip(parent, item, options = {}) {
  const showEmptyOther = options.showEmptyOther !== false;
  const tagList = Array.isArray(item?.tags) && item.tags.length
    ? item.tags
    : (item?.domain && (showEmptyOther || item.domain !== "other")
      ? [{
        domain: item.domain,
        domainLabel: item.domainLabel || item.domain,
        tone: item.tone || item.domain,
        subtype: item.subtype || ""
      }]
      : []);

  for (const tg of tagList) {
    if (!showEmptyOther && tg.domain === "other" && !tg.subtype) continue;
    const text = tg.subtype ? `${tg.domainLabel || tg.domain} · ${tg.subtype}` : (tg.domainLabel || tg.domain);
    const tone = tg.tone || tg.domain || "other";
    createEl(parent, "span", text, `diary-badge is-${tone}`);
  }

  for (const ht of (item?.hashTags || [])) {
    createEl(parent, "span", `#${ht}`, "diary-hash-badge");
  }
}

function normalizeSelectedTags(selectedTags = [], allowEmpty = false, fallbackDomain = "work") {
  const out = [];
  const seen = new Set();
  for (const t of (selectedTags || [])) {
    if (!t || !t.domain) continue;
    const sub = String(t.subtype || "").trim();
    const key = `${t.domain}::${sub}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ domain: t.domain, subtype: sub });
  }
  if (!out.length && !allowEmpty && fallbackDomain) {
    out.push({ domain: fallbackDomain, subtype: "" });
  }
  return out;
}

function renderEditablePillList(container, items, {
  formatLabel = x => x,
  editingItem,
  onStartEdit,
  onCancelEdit,
  onRename,
  onDelete
}) {
  const wrap = createEl(container, "div", "", "diary-tag-mgr-pills");
  for (const item of items) {
    if (editingItem === item) {
      const box = createEl(wrap, "div", "", "diary-inline-rename-form");
      const inp = createEl(box, "input", "", "diary-subtype-custom-input");
      inp.type = "text";
      inp.value = item;
      const save = async () => {
        const val = inp.value;
        await onRename(item, val);
      };
      const okBtn = createEl(box, "button", "保存", "diary-primary-btn is-compact");
      okBtn.type = "button";
      okBtn.addEventListener("click", save);
      const escBtn = createEl(box, "button", "取消", "diary-ghost-btn is-mini");
      escBtn.type = "button";
      escBtn.addEventListener("click", onCancelEdit);
      inp.addEventListener("keydown", e => {
        if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); save(); }
        else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onCancelEdit(); }
      });
    } else {
      const pill = createEl(wrap, "span", "", "diary-mgr-pill");
      createEl(pill, "span", formatLabel(item));
      const ren = createEl(pill, "button", "✎", "diary-mgr-pill-act");
      ren.type = "button";
      ren.title = "重命名";
      ren.addEventListener("click", () => onStartEdit(item));
      const del = createEl(pill, "button", "×", "diary-mgr-pill-act is-danger");
      del.type = "button";
      del.title = "从预设删除";
      del.addEventListener("click", () => onDelete(item));
    }
  }
  return wrap;
}

function bindEnterClick(inputEl, triggerFn) {
  inputEl.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      triggerFn();
    }
  });
}

function renderTagManagerPanel(host, configApi, stateObj, opts = {}) {
  const onRedraw = opts.onRedraw || (() => {});
  const showDomainsTab = opts.showDomains !== false;
  const showProjectsTab = Boolean(opts.showProjects);
  const showMemoTagsTab = opts.showMemoTags !== false;

  const panel = createEl(host, "div", "", "diary-tag-manager");
  const cfg = configApi.getConfig();
  if (!stateObj._mgrTab) {
    stateObj._mgrTab = showDomainsTab ? "domains" : "memoTags";
  }

  const head = createEl(panel, "div", "", "diary-tag-mgr-head");
  createEl(head, "strong", "标签与分类库管理（自动保存至日记配置，电脑/手机同步生效）", "diary-tag-mgr-title");
  const closeBtn = createEl(head, "button", "完成收起", "diary-ghost-btn is-mini");
  closeBtn.type = "button";
  closeBtn.addEventListener("click", () => {
    stateObj.manageOpen = false;
    onRedraw();
  });

  const tabs = createEl(panel, "div", "", "diary-tag-mgr-tabs");
  const addTab = (id, label) => {
    const b = createEl(tabs, "button", label, `diary-scope-tab${stateObj._mgrTab === id ? " is-active" : ""}`);
    b.type = "button";
    b.addEventListener("click", () => {
      stateObj._mgrTab = id;
      onRedraw();
    });
  };
  if (showDomainsTab) addTab("domains", "分类与具体类型");
  if (showMemoTagsTab) addTab("memoTags", "#通用 / 随心记标签");
  if (showProjectsTab) addTab("projects", "关联工作课题");

  if (stateObj._mgrMsg) {
    createEl(panel, "p", stateObj._mgrMsg, stateObj._mgrErr ? "diary-schedule-toast is-error" : "diary-schedule-toast");
  }

  const setNotice = (msg, isErr = false) => {
    stateObj._mgrMsg = msg;
    stateObj._mgrErr = isErr;
    if (isErr) onRedraw();
  };

  if (stateObj._mgrTab === "domains" && showDomainsTab) {
    const domains = cfg.taskDomains || [];
    if (!stateObj._mgrDomId || !domains.some(d => d.id === stateObj._mgrDomId)) {
      stateObj._mgrDomId = stateObj.focusedDomain || domains[0]?.id || "work";
    }
    const domRow = createEl(panel, "div", "", "diary-type-row");
    createEl(domRow, "span", "选择分类", "diary-type-label");
    const domChips = createEl(domRow, "div", "", "diary-type-chips");
    for (const d of domains) {
      const act = stateObj._mgrDomId === d.id;
      const b = createEl(domChips, "button", d.label, `diary-type-chip is-${d.tone}${act ? " is-active" : ""}`);
      b.type = "button";
      b.addEventListener("click", () => {
        stateObj._mgrDomId = d.id;
        stateObj._mgrEditingSub = null;
        onRedraw();
      });
    }

    const activeDom = domains.find(d => d.id === stateObj._mgrDomId) || domains[0];
    if (activeDom) {
      const box = createEl(panel, "div", "", "diary-tag-mgr-box");
      const metaRow = createEl(box, "div", "", "diary-tag-mgr-row");
      createEl(metaRow, "span", `「${activeDom.label}」下属具体类型：`, "diary-type-label");
      if (!["work", "sport"].includes(activeDom.id)) {
        const delDomBtn = createEl(metaRow, "button", "删除此分类", "diary-ghost-btn is-mini is-danger");
        delDomBtn.type = "button";
        delDomBtn.addEventListener("click", async () => {
          try {
            await configApi.removeDomain(activeDom.id);
            stateObj._mgrDomId = cfg.taskDomains[0]?.id || "work";
            setNotice(`已移除分类「${activeDom.label}」`);
            await opts.onConfigSaved?.();
            onRedraw();
          } catch (e) { setNotice(e.message, true); }
        });
      }

      renderEditablePillList(box, activeDom.subtypes || [], {
        editingItem: stateObj._mgrEditingSub,
        onStartEdit: sub => { stateObj._mgrEditingSub = sub; onRedraw(); },
        onCancelEdit: () => { stateObj._mgrEditingSub = null; onRedraw(); },
        onRename: async (oldSub, nextVal) => {
          try {
            await configApi.renameSubtype(activeDom.id, oldSub, nextVal);
            stateObj._mgrEditingSub = null;
            setNotice(`已重命名为「${nextVal.trim()}」`);
            await opts.onConfigSaved?.();
            onRedraw();
          } catch (err) { setNotice(err.message, true); }
        },
        onDelete: async sub => {
          try {
            await configApi.removeSubtype(activeDom.id, sub);
            setNotice(`已从「${activeDom.label}」删除「${sub}」`);
            await opts.onConfigSaved?.();
            onRedraw();
          } catch (err) { setNotice(err.message, true); }
        }
      });

      const addSubRow = createEl(box, "div", "", "diary-tag-mgr-add-row");
      const subInp = createEl(addSubRow, "input", "", "diary-sched-input");
      subInp.type = "text";
      subInp.placeholder = `给「${activeDom.label}」添加新具体类型，如：${activeDom.id === "life" ? "obsidian开发" : "新类型"}…`;
      const doAddSub = async () => {
        const val = subInp.value.trim();
        if (!val) return;
        try {
          await configApi.addSubtype(activeDom.id, val);
          setNotice(`已永久添加「${activeDom.label}·${val}」`);
          await opts.onConfigSaved?.();
          onRedraw();
        } catch (err) { setNotice(err.message, true); }
      };
      bindEnterClick(subInp, doAddSub);
      const addSubBtn = createEl(addSubRow, "button", "+ 添加具体类型", "diary-primary-btn is-compact");
      addSubBtn.type = "button";
      addSubBtn.addEventListener("click", doAddSub);
    }

    const newDomBox = createEl(panel, "div", "", "diary-tag-mgr-box");
    createEl(newDomBox, "div", "新增顶级大分类", "diary-tag-mgr-subhead");
    const newDomRow = createEl(newDomBox, "div", "", "diary-tag-mgr-add-row");
    const nameIn = createEl(newDomRow, "input", "", "diary-sched-input");
    nameIn.type = "text";
    nameIn.placeholder = "分类名，如：工作实验 / Obsidian开发…";
    const subsIn = createEl(newDomRow, "input", "", "diary-sched-input");
    subsIn.type = "text";
    subsIn.placeholder = "初始细分类型（逗号分隔，可选）";
    const toneSel = createEl(newDomRow, "select", "", "diary-select");
    for (const t of configApi.TONE_OPTIONS) {
      const opt = createEl(toneSel, "option", t.label);
      opt.value = t.id;
    }
    toneSel.value = "study";
    const doCreateDom = async () => {
      try {
        await configApi.upsertDomain({
          label: nameIn.value,
          tone: toneSel.value,
          subtypes: subsIn.value
        });
        setNotice(`已新建大分类「${nameIn.value.trim()}」`);
        await opts.onConfigSaved?.();
        onRedraw();
      } catch (err) { setNotice(err.message, true); }
    };
    bindEnterClick(nameIn, doCreateDom);
    bindEnterClick(subsIn, doCreateDom);
    const createDomBtn = createEl(newDomRow, "button", "+ 新建分类", "diary-accent-btn");
    createDomBtn.type = "button";
    createDomBtn.addEventListener("click", doCreateDom);
  } else if (stateObj._mgrTab === "memoTags") {
    const box = createEl(panel, "div", "", "diary-tag-mgr-box");
    createEl(box, "div", "随心记 & 任务通用 #标签库（点击修改或删除）", "diary-tag-mgr-subhead");
    renderEditablePillList(box, cfg.memoPresetTags || [], {
      formatLabel: tag => `#${tag}`,
      editingItem: stateObj._mgrEditingHash,
      onStartEdit: tag => { stateObj._mgrEditingHash = tag; onRedraw(); },
      onCancelEdit: () => { stateObj._mgrEditingHash = null; onRedraw(); },
      onRename: async (oldTag, nextVal) => {
        try {
          await configApi.renameMemoPresetTag(oldTag, nextVal);
          stateObj._mgrEditingHash = null;
          setNotice(`已更新标签 #${nextVal.trim()}`);
          await opts.onConfigSaved?.();
          onRedraw();
        } catch (err) { setNotice(err.message, true); }
      },
      onDelete: async tag => {
        try {
          await configApi.removeMemoPresetTag(tag);
          setNotice(`已移除 #${tag}`);
          await opts.onConfigSaved?.();
          onRedraw();
        } catch (err) { setNotice(err.message, true); }
      }
    });
    const addHashRow = createEl(box, "div", "", "diary-tag-mgr-add-row");
    const hashIn = createEl(addHashRow, "input", "", "diary-sched-input");
    hashIn.type = "text";
    hashIn.placeholder = "输入新 #标签 名，例如：阅读灵感 / 选书清单…";
    const doAddHash = async () => {
      const val = hashIn.value.trim();
      if (!val) return;
      try {
        await configApi.addMemoPresetTag(val);
        setNotice(`已永久添加标签 #${val.replace(/^#+/, "")}`);
        await opts.onConfigSaved?.();
        onRedraw();
      } catch (err) { setNotice(err.message, true); }
    };
    bindEnterClick(hashIn, doAddHash);
    const addHashBtn = createEl(addHashRow, "button", "+ 添加标签", "diary-primary-btn is-compact");
    addHashBtn.type = "button";
    addHashBtn.addEventListener("click", doAddHash);
  } else if (stateObj._mgrTab === "projects" && showProjectsTab) {
    const box = createEl(panel, "div", "", "diary-tag-mgr-box");
    createEl(box, "div", "关联工作课题列表", "diary-tag-mgr-subhead");
    const listWrap = createEl(box, "div", "", "diary-tag-mgr-pills");
    for (const proj of (cfg.workProjects || [])) {
      const pill = createEl(listWrap, "span", "", "diary-mgr-pill");
      createEl(pill, "span", proj.label);
      const del = createEl(pill, "button", "×", "diary-mgr-pill-act is-danger");
      del.type = "button";
      del.addEventListener("click", async () => {
        try {
          await configApi.removeWorkProject(proj.id);
          setNotice(`已移除课题「${proj.label}」`);
          await opts.onConfigSaved?.();
          onRedraw();
        } catch (err) { setNotice(err.message, true); }
      });
    }
    const addProjRow = createEl(box, "div", "", "diary-tag-mgr-add-row");
    const pName = createEl(addProjRow, "input", "", "diary-sched-input");
    pName.type = "text";
    pName.placeholder = "课题名称…";
    const pTarget = createEl(addProjRow, "input", "", "diary-sched-input");
    pTarget.type = "text";
    pTarget.placeholder = "关联笔记路径（可选）";
    const doAddProj = async () => {
      try {
        await configApi.upsertWorkProject({ label: pName.value, target: pTarget.value });
        setNotice(`已添加课题「${pName.value.trim()}」`);
        await opts.onConfigSaved?.();
        onRedraw();
      } catch (err) { setNotice(err.message, true); }
    };
    bindEnterClick(pName, doAddProj);
    bindEnterClick(pTarget, doAddProj);
    const addProjBtn = createEl(addProjRow, "button", "+ 添加课题", "diary-primary-btn is-compact");
    addProjBtn.type = "button";
    addProjBtn.addEventListener("click", doAddProj);
  }
}

function renderMultiTagPicker(host, configApi, stateObj, options = {}) {
  const onRedraw = options.onRedraw || (() => {});
  const allowEmpty = Boolean(options.allowEmpty);
  const fixedDomain = options.fixedDomain || "";
  const showPriority = Boolean(options.showPriority);
  const showProjects = Boolean(options.showProjects);
  const showHashTags = options.showHashTags !== false;
  const cfg = configApi.getConfig();
  const domains = cfg.taskDomains || [];

  // Initialize normalized multi-tag array while staying compatible with single-tag fields
  if (!Array.isArray(stateObj.selectedTags)) {
    stateObj.selectedTags = stateObj.domain
      ? [{ domain: stateObj.domain, subtype: stateObj.subtype || "" }]
      : (allowEmpty ? [] : [{ domain: fixedDomain || domains[0]?.id || "work", subtype: "" }]);
  }
  if (fixedDomain) {
    stateObj.selectedTags = stateObj.selectedTags.filter(t => t.domain === fixedDomain);
    if (!stateObj.selectedTags.length && !allowEmpty) {
      stateObj.selectedTags.push({ domain: fixedDomain, subtype: "" });
    }
    stateObj.focusedDomain = fixedDomain;
  } else if (!stateObj.focusedDomain || !domains.some(d => d.id === stateObj.focusedDomain)) {
    stateObj.focusedDomain = stateObj.selectedTags[0]?.domain || domains[0]?.id || "work";
  }
  if (!Array.isArray(stateObj.selectedHashTags)) {
    stateObj.selectedHashTags = [];
  }
  if (stateObj.selectedTags.length > 1) {
    stateObj.multiTagMode = true;
  }

  const wrap = createEl(host, "div", "", "diary-type-picker");

  // 1. Selected Tags Summary Bar (allows removing any tag cleanly & multi-tag toggle)
  if (stateObj.selectedTags.length > 0 || stateObj.selectedHashTags.length > 0 || stateObj.multiTagMode) {
    const selRow = createEl(wrap, "div", "", "diary-type-row diary-selected-tags-row");
    createEl(selRow, "span", "已选标签", "diary-type-label");
    const pills = createEl(selRow, "div", "", "diary-type-chips");
    if (!stateObj.selectedTags.length && !stateObj.selectedHashTags.length) {
      createEl(pills, "span", "未选标签（点下方标签可叠选多个）", "diary-type-hint");
    }
    stateObj.selectedTags.forEach((tg, idx) => {
      const domObj = configApi.domainInfo(tg.domain, domains) || { id: tg.domain, label: tg.domain, tone: "other" };
      const label = tg.subtype ? `${domObj.label}·${tg.subtype}` : domObj.label;
      const chip = createEl(pills, "button", `${label} ×`, `diary-selected-pill is-${domObj.tone}`);
      chip.type = "button";
      chip.title = "点击移除该标签";
      chip.addEventListener("click", () => {
        if (stateObj.selectedTags.length <= 1 && !allowEmpty && !stateObj.multiTagMode) return;
        stateObj.selectedTags.splice(idx, 1);
        onRedraw();
      });
    });
    stateObj.selectedHashTags.forEach((ht, idx) => {
      const chip = createEl(pills, "button", `#${ht} ×`, "diary-selected-pill is-hash");
      chip.type = "button";
      chip.title = "点击移除该 #标签";
      chip.addEventListener("click", () => {
        stateObj.selectedHashTags.splice(idx, 1);
        onRedraw();
      });
    });
  }

  // 2. Top-level Category Row (unless fixedDomain)
  if (!fixedDomain) {
    const row1 = createEl(wrap, "div", "", "diary-type-row");
    createEl(row1, "span", "分类", "diary-type-label");
    const chips = createEl(row1, "div", "", "diary-type-chips");

    if (allowEmpty) {
      const noneBtn = createEl(chips, "button", "不打标签", `diary-type-chip${!stateObj.selectedTags.length ? " is-active" : ""}`);
      noneBtn.type = "button";
      noneBtn.addEventListener("click", () => {
        stateObj.selectedTags = [];
        onRedraw();
      });
    }

    for (const dom of domains) {
      const hasThis = stateObj.selectedTags.some(t => t.domain === dom.id);
      const isFocused = stateObj.focusedDomain === dom.id;
      const cls = `diary-type-chip is-${dom.tone}${hasThis ? " is-active" : ""}${isFocused && stateObj.multiTagMode ? " is-focused" : ""}`;
      const btn = createEl(chips, "button", dom.label, cls);
      btn.type = "button";
      btn.addEventListener("click", e => {
        stateObj.focusedDomain = dom.id;
        stateObj.customSubtypeOpen = false;
        const multi = Boolean(stateObj.multiTagMode || e.ctrlKey || e.metaKey || e.shiftKey);
        if (multi) {
          if (hasThis) {
            if (isFocused || stateObj.selectedTags.length > 1 || allowEmpty) {
              // If already focused, clicking toggles it off; if unfocused, just focuses its subtypes
              if (stateObj._lastClickedDom === dom.id && (stateObj.selectedTags.length > 1 || allowEmpty)) {
                stateObj.selectedTags = stateObj.selectedTags.filter(t => t.domain !== dom.id);
              }
            }
          } else {
            stateObj.selectedTags.push({ domain: dom.id, subtype: "" });
          }
          stateObj._lastClickedDom = dom.id;
        } else {
          // Single-mode click switches cleanly while preserving a matching subtype if single-selecting
          stateObj.selectedTags = [{ domain: dom.id, subtype: "" }];
          stateObj._lastClickedDom = dom.id;
        }
        options.onDomainChange?.(dom.id);
        onRedraw();
      });
    }

    const multiBtn = createEl(
      chips,
      "button",
      stateObj.multiTagMode ? "✓ 多标签叠选" : "+ 叠选多标签",
      `diary-subtype-chip diary-multi-toggle${stateObj.multiTagMode ? " is-active" : ""}`
    );
    multiBtn.type = "button";
    multiBtn.title = "开启后可同时勾选多个分类与多种细分类型";
    multiBtn.addEventListener("click", () => {
      stateObj.multiTagMode = !stateObj.multiTagMode;
      onRedraw();
    });

    const mgrBtn = createEl(chips, "button", "⚙ 管理标签", `diary-subtype-chip${stateObj.manageOpen ? " is-active" : ""}`);
    mgrBtn.type = "button";
    mgrBtn.addEventListener("click", () => {
      stateObj.manageOpen = !stateObj.manageOpen;
      onRedraw();
    });

    if (showPriority) {
      const pWrap = createEl(row1, "div", "", "diary-type-inline-group");
      createEl(pWrap, "span", "分级", "diary-type-label");
      for (const [val, lbl] of [["", "常规"], ["P1", "P1"], ["P2", "P2"], ["P3", "P3"]]) {
        const act = (stateObj.priority || "") === val;
        const pb = createEl(pWrap, "button", lbl, `diary-subtype-chip${act ? " is-active" : ""}`);
        pb.type = "button";
        pb.addEventListener("click", () => { stateObj.priority = val; onRedraw(); });
      }
    }
  } else {
    // Fixed domain (e.g. Work / Sport submodule view): still offer multi-subtype + tag manager
    const rowTop = createEl(wrap, "div", "", "diary-type-row");
    createEl(rowTop, "span", "模式", "diary-type-label");
    const topChips = createEl(rowTop, "div", "", "diary-type-chips");
    const multiBtn = createEl(
      topChips,
      "button",
      stateObj.multiTagMode ? "✓ 多类型叠选" : "+ 叠选多类型",
      `diary-subtype-chip diary-multi-toggle${stateObj.multiTagMode ? " is-active" : ""}`
    );
    multiBtn.type = "button";
    multiBtn.addEventListener("click", () => { stateObj.multiTagMode = !stateObj.multiTagMode; onRedraw(); });

    const mgrBtn = createEl(topChips, "button", "⚙ 管理标签", `diary-subtype-chip${stateObj.manageOpen ? " is-active" : ""}`);
    mgrBtn.type = "button";
    mgrBtn.addEventListener("click", () => { stateObj.manageOpen = !stateObj.manageOpen; onRedraw(); });

    if (showPriority) {
      const pWrap = createEl(rowTop, "div", "", "diary-type-inline-group");
      createEl(pWrap, "span", "分级", "diary-type-label");
      for (const [val, lbl] of [["", "常规"], ["P1", "P1"], ["P2", "P2"], ["P3", "P3"]]) {
        const act = (stateObj.priority || "") === val;
        const pb = createEl(pWrap, "button", lbl, `diary-subtype-chip${act ? " is-active" : ""}`);
        pb.type = "button";
        pb.addEventListener("click", () => { stateObj.priority = val; onRedraw(); });
      }
    }
  }

  // 3. Subtypes row for focusedDomain
  const activeDom = configApi.domainInfo(stateObj.focusedDomain, domains) || domains[0];
  if (activeDom) {
    const subRow = createEl(wrap, "div", "", "diary-type-row");
    createEl(subRow, "span", `${activeDom.label}·类型`, "diary-type-label");
    const subChips = createEl(subRow, "div", "", "diary-type-chips");

    const activeSubsForDom = stateObj.selectedTags
      .filter(t => t.domain === activeDom.id && t.subtype)
      .map(t => t.subtype);

    const clearSubBtn = createEl(
      subChips,
      "button",
      "不限细分",
      `diary-subtype-chip${stateObj.selectedTags.some(t => t.domain === activeDom.id) && !activeSubsForDom.length ? " is-active" : ""}`
    );
    clearSubBtn.type = "button";
    clearSubBtn.addEventListener("click", () => {
      stateObj.selectedTags = stateObj.selectedTags.filter(t => t.domain !== activeDom.id);
      stateObj.selectedTags.push({ domain: activeDom.id, subtype: "" });
      onRedraw();
    });

    for (const sub of (activeDom.subtypes || [])) {
      const isSel = activeSubsForDom.includes(sub);
      const sb = createEl(subChips, "button", sub, `diary-subtype-chip${isSel ? " is-active" : ""}`);
      sb.type = "button";
      sb.addEventListener("click", e => {
        const multi = Boolean(stateObj.multiTagMode || e.ctrlKey || e.metaKey);
        if (multi) {
          if (isSel) {
            stateObj.selectedTags = stateObj.selectedTags.filter(t => !(t.domain === activeDom.id && t.subtype === sub));
          } else {
            // Remove bare placeholder for this domain when adding specific subtypes
            stateObj.selectedTags = stateObj.selectedTags.filter(t => !(t.domain === activeDom.id && !t.subtype));
            stateObj.selectedTags.push({ domain: activeDom.id, subtype: sub });
          }
        } else {
          // Single-subtype toggle within this domain, preserving tags in other domains if any
          const others = stateObj.selectedTags.filter(t => t.domain !== activeDom.id);
          if (isSel) {
            stateObj.selectedTags = [...others, { domain: activeDom.id, subtype: "" }];
          } else {
            stateObj.selectedTags = [...others, { domain: activeDom.id, subtype: sub }];
          }
        }
        onRedraw();
      });
    }

    const customBtn = createEl(subChips, "button", "+ 新细分", `diary-subtype-chip${stateObj.customSubtypeOpen ? " is-active" : ""}`);
    customBtn.type = "button";
    customBtn.addEventListener("click", () => {
      stateObj.customSubtypeOpen = !stateObj.customSubtypeOpen;
      onRedraw();
    });

    if (stateObj.customSubtypeOpen) {
      const customInp = createEl(subChips, "input", "", "diary-subtype-custom-input");
      customInp.type = "text";
      customInp.placeholder = "输入新细分类型";
      customInp.value = stateObj.customSubtypeDraft || "";
      customInp.addEventListener("input", () => { stateObj.customSubtypeDraft = customInp.value; });
      const applySaveBtn = createEl(subChips, "button", "使用并保存", "diary-primary-btn is-compact");
      applySaveBtn.type = "button";
      const doSaveSub = async () => {
        const val = configApi.cleanTokenText(customInp.value);
        if (!val) return;
        await configApi.addSubtype(activeDom.id, val);
        stateObj.selectedTags = stateObj.selectedTags.filter(t => !(t.domain === activeDom.id && !t.subtype));
        stateObj.selectedTags.push({ domain: activeDom.id, subtype: val });
        stateObj.customSubtypeDraft = "";
        stateObj.customSubtypeOpen = false;
        await options.onConfigSaved?.();
        onRedraw();
      };
      bindEnterClick(customInp, doSaveSub);
      applySaveBtn.addEventListener("click", doSaveSub);
    }
  }

  // 4. Optional #Tags row (shares memoPresetTags & supports multi-select)
  if (showHashTags) {
    const hashRow = createEl(wrap, "div", "", "diary-type-row");
    createEl(hashRow, "span", "#自由标签", "diary-type-label");
    const hashChips = createEl(hashRow, "div", "", "diary-type-chips");
    const allKnown = configApi.normalizeTagArray([...(cfg.memoPresetTags || []), ...stateObj.selectedHashTags]);
    for (const ht of allKnown) {
      const isSel = stateObj.selectedHashTags.includes(ht);
      const hb = createEl(hashChips, "button", `#${ht}`, `diary-subtype-chip${isSel ? " is-active" : ""}`);
      hb.type = "button";
      hb.addEventListener("click", () => {
        if (isSel) stateObj.selectedHashTags = stateObj.selectedHashTags.filter(x => x !== ht);
        else stateObj.selectedHashTags.push(ht);
        onRedraw();
      });
    }
    const hIn = createEl(hashChips, "input", "", "diary-subtype-custom-input");
    hIn.type = "text";
    hIn.placeholder = "+ 输入 #标签 回车存用";
    hIn.addEventListener("keydown", async e => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        const clean = configApi.cleanHashTag(hIn.value);
        if (!clean) return;
        if (!stateObj.selectedHashTags.includes(clean)) stateObj.selectedHashTags.push(clean);
        await configApi.addMemoPresetTag(clean);
        hIn.value = "";
        await options.onConfigSaved?.();
        onRedraw();
      }
    });
  }

  // 5. Work Projects row (if Work domain is in selectedTags or focusedDomain === "work")
  const hasWork = stateObj.selectedTags.some(t => t.domain === "work") || stateObj.focusedDomain === "work";
  if (showProjects && hasWork && cfg.workProjects?.length) {
    const pRow = createEl(wrap, "div", "", "diary-type-row");
    createEl(pRow, "span", "课题", "diary-type-label");
    const pChips = createEl(pRow, "div", "", "diary-type-chips");
    const noneP = createEl(pChips, "button", "不关联", `diary-subtype-chip${!stateObj.project ? " is-active" : ""}`);
    noneP.type = "button";
    noneP.addEventListener("click", () => { stateObj.project = ""; onRedraw(); });
    for (const proj of cfg.workProjects) {
      const pSel = stateObj.project === proj.label;
      const pb = createEl(pChips, "button", proj.label, `diary-subtype-chip${pSel ? " is-active" : ""}`);
      pb.type = "button";
      pb.addEventListener("click", () => {
        stateObj.project = pSel ? "" : proj.label;
        onRedraw();
      });
    }
  }

  // 6. Inline Tag Manager Drawer when requested
  if (stateObj.manageOpen) {
    renderTagManagerPanel(wrap, configApi, stateObj, {
      showDomains: !fixedDomain || true,
      showMemoTags: true,
      showProjects,
      onRedraw,
      onConfigSaved: options.onConfigSaved
    });
  }

  return wrap;
}

function focusEnd(inputEl) {
  if (!inputEl || typeof inputEl.focus !== "function") return;
  try {
    inputEl.focus({ preventScroll: true });
  } catch {
    inputEl.focus();
  }
  if (typeof inputEl.setSelectionRange === "function") {
    const len = String(inputEl.value ?? "").length;
    try { inputEl.setSelectionRange(len, len); } catch {}
  }
}

function createAutoTextarea(parent, options = {}) {
  const ta = createEl(parent, "textarea", "", options.className || "diary-sched-textarea");
  ta.rows = options.rows || 2;
  if (options.placeholder) ta.placeholder = options.placeholder;
  if (options.required) ta.required = true;
  ta.value = options.value ?? "";

  const autoGrow = () => {
    if (!ta.style) return;
    const minH = options.minHeight || 62;
    const maxH = options.maxHeight || 280;
    ta.style.height = "auto";
    const sh = ta.scrollHeight || 0;
    if (sh > 0) {
      ta.style.height = `${Math.min(Math.max(sh + 2, minH), maxH)}px`;
    }
  };

  ta.addEventListener("input", () => {
    autoGrow();
    options.onInput?.(ta.value, ta);
  });

  ta.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      if (typeof options.onEscape === "function") {
        e.preventDefault();
        options.onEscape(e, ta);
      }
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.isComposing || e.keyCode === 229) return;
      if (options.submitOnEnter !== false) {
        e.preventDefault();
        if (typeof options.onSubmit === "function") {
          options.onSubmit(ta.value, ta);
        } else if (typeof ta.closest === "function") {
          const form = ta.closest("form");
          if (form?.requestSubmit) form.requestSubmit();
        }
      }
    }
  });

  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(autoGrow);
  } else {
    autoGrow();
  }
  ta._autoGrow = autoGrow;
  return ta;
}

return {
  createEl,
  focusEnd,
  createAutoTextarea,
  renderTagBadgeStrip,
  normalizeSelectedTags,
  renderTagManagerPanel,
  renderMultiTagPicker
};
