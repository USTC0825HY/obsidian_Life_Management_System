return (async () => {
  const app = dv.app;
  const mount = dv.container;
  await memoApi.ensureSharedConfig?.();
  const uiFile = app.vault.getAbstractFileByPath("scripts/diary-shared/tag-ui.js");
  const uiSym = Symbol.for("diaryos.diary.sharedTagUi.v1");
  if (uiFile && !app[uiSym]) {
    app[uiSym] = new Function("app", await app.vault.cachedRead(uiFile))(app);
  }
  const tagUi = app[uiSym] || null;

  const uiStore = app[Symbol.for("diaryos.diary.memo.ui.v1")] ??= new WeakMap();
  if (!uiStore.has(mount)) {
    const defTarget = memoApi.PROMOTE_TARGETS[0] || { id: "evergreen", folder: "" };
    const asmTarget = memoApi.PROMOTE_TARGETS.find(t => t.id === "article") || defTarget;
    uiStore.set(mount, {
      draftText: "",
      draftTags: [],
      customTagOpen: false,
      customTagDraft: "",
      manageTagsOpen: false,
      filterStatus: "unarchived", // unarchived | all | inbox | growing | archived
      filterPeriod: "all", // all | daily | weekly | monthly | quarterly | yearly
      filterDate: "",
      previousFilters: null,
      filterTag: "",
      searchQuery: "",
      assembleMode: false,
      selectedIds: new Set(),
      assembleTitle: "",
      assembleTargetId: asmTarget.id,
      assembleFolder: asmTarget.folder || "",
      assembleArchive: false,
      activePanel: null, // { id, mode: "thread" | "promote" | "edit", text: "", ... }
      editingThread: null, // { id, idx, text }
      promoteTab: "new", // "new" | "append"
      promoteTitle: "",
      promoteTargetId: defTarget.id,
      promoteFolder: defTarget.folder || "",
      promoteTemplatePath: "",
      promoteFolderBrowse: false,
      promoteArchive: true,
      appendQuery: "",
      editTags: [],
      editThreads: [],
      toast: "",
      toastError: false,
      focusComposer: false
    });
  }
  const ui = uiStore.get(mount);

  // A calendar deep link changes the list only. Drafts and capture timestamps stay intact.
  function selectDate(date) {
    const parsed = new Date(date + "T00:00:00Z");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== date) return false;
    if (!ui.filterDate) {
      const { filterPeriod, filterStatus, filterTag, searchQuery } = ui;
      ui.previousFilters = { filterPeriod, filterStatus, filterTag, searchQuery };
    }
    Object.assign(ui, {
      filterDate: date, filterPeriod: "daily", filterStatus: "all", filterTag: "", searchQuery: ""
    });
    return true;
  }

  function clearDate() {
    if (ui.previousFilters) Object.assign(ui, ui.previousFilters);
    ui.previousFilters = null;
    ui.filterDate = "";
  }

  if (input?.date) selectDate(input.date);

  const root = create(mount, "section", "", "dm-workbench");
  const identity = memoApi.sharedConfig?.()?.identity;
  const toastEl = create(root, "p", "", "dm-toast");
  const bodyHost = create(root, "div");

  let memos = [];
  let busy = false;

  function create(parent, tag, text = "", className = "") {
    const node = parent.ownerDocument.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null && text !== "") node.textContent = text;
    parent.appendChild(node);
    return node;
  }

  function setToast(msg, isError = false) {
    ui.toast = msg || "";
    ui.toastError = Boolean(isError);
    toastEl.textContent = ui.toast;
    toastEl.dataset.tone = ui.toastError ? "error" : "ok";
  }

  function renderRichText(parent, rawText) {
    // Safely turn [label](url), [[wiki|alias]], and bare https://... URLs into clickable elements without raw HTML injection.
    const lines = String(rawText ?? "").split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (idx > 0) create(parent, "br");
      const tokenRe = /(\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>]+))/g;
      let last = 0;
      let m;
      while ((m = tokenRe.exec(line)) !== null) {
        if (m.index > last) {
          parent.appendChild(parent.ownerDocument.createTextNode(line.slice(last, m.index)));
        }
        if (m[2]) {
          // Wiki link
          const target = m[2].trim();
          const label = (m[3] || target.split("/").pop() || target).trim();
          const a = create(parent, "a", label, "dm-wiki-link");
          a.href = "#";
          a.addEventListener("click", e => {
            e.preventDefault();
            const f = app.vault.getAbstractFileByPath(target + ".md") || app.vault.getAbstractFileByPath(target);
            if (f) app.workspace.getLeaf(false).openFile(f);
            else if (app.workspace.openLinkText) app.workspace.openLinkText(target, memoApi.WORKBENCH_PATH);
          });
        } else if (m[4] && m[5]) {
          const a = create(parent, "a", `🔗 ${m[4]}`, "dm-ext-link");
          a.href = m[5];
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        } else if (m[6]) {
          const a = create(parent, "a", `🔗 ${m[6]}`, "dm-ext-link");
          a.href = m[6];
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        last = tokenRe.lastIndex;
      }
      if (last < line.length) {
        parent.appendChild(parent.ownerDocument.createTextNode(line.slice(last)));
      }
    });
  }

  async function reload() {
    memos = await memoApi.listMemos();
    draw();
  }

  function filteredMemos() {
    const q = ui.searchQuery.trim().toLowerCase();
    const pRange = ui.filterPeriod && ui.filterPeriod !== "all" ? memoApi.periodRange(ui.filterPeriod, ui.filterDate || "") : null;
    return memos.filter(m => {
      if (pRange?.start && pRange?.end && (m.date < pRange.start || m.date > pRange.end)) return false;
      if (ui.filterStatus === "unarchived" && m.status === "archived") return false;
      if (["inbox", "growing", "archived"].includes(ui.filterStatus) && m.status !== ui.filterStatus) return false;
      if (ui.filterTag && !m.tags.includes(ui.filterTag)) return false;
      if (q) {
        const hay = [m.content, m.tags.join(" "), ...m.threads.map(t => t.text)].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderPeriodStrip(parent) {
    if (!memoApi.summarizeAllPeriods) return;
    const summary = memoApi.summarizeAllPeriods(memos);
    if (ui.filterDate) {
      const range = memoApi.periodRange("daily", ui.filterDate);
      summary.daily = { ...range, ...memoApi.summarizeMemos(memos, range), label: ui.filterDate };
    }
    const bar = create(parent, "div", "", "dm-period-strip");
    const pills = create(bar, "div", "", "dm-period-pills");

    const specs = [
      ["all", `全部 ${memos.length}`, null],
      ["daily", (ui.filterDate || "今日") + " " + summary.daily.total, summary.daily],
      ["weekly", `本周 ${summary.weekly.total}`, summary.weekly],
      ["monthly", `本月 ${summary.monthly.total}`, summary.monthly],
      ["quarterly", `本季 ${summary.quarterly.total}`, summary.quarterly],
      ["yearly", `本年 ${summary.yearly.total}`, summary.yearly]
    ];

    for (const [key, text, st] of specs) {
      const b = create(pills, "button", text, `dm-period-chip${ui.filterPeriod === key ? " is-active" : ""}`);
      b.type = "button";
      if (st) b.title = `${st.label}：闪念 ${st.inbox} · 延伸 ${st.growing} · 归档 ${st.archived} · 追记 ${st.threadsCount}`;
      b.addEventListener("click", () => {
        if (ui.filterDate) {
          clearDate();
          if (key !== "daily") ui.filterPeriod = key;
        } else {
          ui.filterPeriod = ui.filterPeriod === key ? "all" : key;
        }
        draw();
      });
    }
    if (ui.filterDate) {
      const clear = create(pills, "button", "清除日期 ×", "dm-period-chip dm-clear-date");
      clear.type = "button";
      clear.addEventListener("click", () => { clearDate(); draw(); });
    }

    const activeKind = ui.filterPeriod && ui.filterPeriod !== "all" ? ui.filterPeriod : "weekly";
    const activeStat = summary[activeKind] || summary.weekly;
    const meta = create(bar, "div", "", "dm-period-meta");
    create(
      meta,
      "span",
      `${activeStat.label}：共 ${activeStat.total} 条（🌱${activeStat.inbox} / 🌿${activeStat.growing} / 🌲${activeStat.archived} · 延伸+${activeStat.threadsCount} · 活跃${activeStat.activeDays}天）`,
      "dm-period-summary-text"
    );

    const openDiaryBtn = create(
      meta,
      "button",
      ui.filterDate ? "打开当日日记 ↗" : activeKind === "daily" ? "打开今日日记 ↗" : activeKind === "weekly" ? "打开本周周记 ↗" : activeKind === "monthly" ? "打开本月月记 ↗" : activeKind === "quarterly" ? "打开本季季记 ↗" : "打开今年年记 ↗",
      "dm-period-link-btn"
    );
    openDiaryBtn.type = "button";
    openDiaryBtn.addEventListener("click", async () => {
      const target = activeStat.diaryPath;
      const f = target ? app.vault.getAbstractFileByPath(target) : null;
      if (f) {
        await app.workspace.getLeaf(false).openFile(f);
        return;
      }
      const center = app.vault.getAbstractFileByPath("日记/00_日记中心.md");
      if (center) {
        setToast(`尚未创建 ${target}，已打开日记中心`);
        await app.workspace.getLeaf(false).openFile(center);
      } else {
        setToast(`尚未创建 ${target}`, true);
      }
    });
  }

  function renderComposer(parent) {
    const form = create(parent, "form", "", "dm-composer");
    const head = create(form, "div", "", "dm-composer-head");
    create(head, "span", "写一条随心记", "dm-composer-title");
    create(head, "span", ui.filterDate ? "正在查看 " + ui.filterDate + " 的随心记，新记录仍写入今天。" : "按 Ctrl / Cmd + Enter 保存", "dm-composer-sub");

    const textarea = create(form, "textarea", "", "dm-composer-input");
    textarea.rows = 3;
    textarea.placeholder = "随手记下想法，也可以粘贴标题和链接。";
    textarea.value = ui.draftText || "";
    textarea.addEventListener("input", () => {
      ui.draftText = textarea.value;
    });
    textarea.addEventListener("keydown", e => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        form.dispatchEvent(new Event("submit", { cancelable: true }));
      }
    });

    const tagRow = create(form, "div", "", "dm-tag-row");
    create(tagRow, "span", "标签", "dm-row-label");
    const chips = create(tagRow, "div", "", "dm-chips");

    const allKnown = memoApi.normalizeTags([...memoApi.PRESET_TAGS, ...ui.draftTags]);
    for (const tag of allKnown) {
      const active = ui.draftTags.includes(tag);
      const b = create(chips, "button", "#" + tag, `dm-tag-chip${active ? " is-active" : ""}`);
      b.type = "button";
      b.addEventListener("click", () => {
        if (ui.draftTags.includes(tag)) ui.draftTags = ui.draftTags.filter(x => x !== tag);
        else ui.draftTags.push(tag);
        draw();
      });
    }

    const customBtn = create(chips, "button", "+ 新标签", `dm-tag-chip is-dashed${ui.customTagOpen ? " is-active" : ""}`);
    customBtn.type = "button";
    customBtn.addEventListener("click", () => {
      ui.customTagOpen = !ui.customTagOpen;
      draw();
    });

    if (ui.customTagOpen) {
      const cIn = create(chips, "input", "", "dm-mini-input");
      cIn.type = "text";
      cIn.placeholder = "输入标签，按回车添加";
      cIn.value = ui.customTagDraft || "";
      cIn.addEventListener("input", () => { ui.customTagDraft = cIn.value; });
      cIn.addEventListener("keydown", async e => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.stopPropagation();
          const clean = memoApi.normalizeTags([cIn.value])[0];
          if (clean) {
            if (!ui.draftTags.includes(clean)) ui.draftTags.push(clean);
            const sc = memoApi.sharedConfig?.();
            if (sc?.addMemoPresetTag) {
              await sc.addMemoPresetTag(clean);
              memoApi.syncFromSharedConfig?.();
            }
          }
          ui.customTagDraft = "";
          ui.customTagOpen = false;
          draw();
        }
      });
    }

    const mgrTagBtn = create(chips, "button", "⚙ 管理标签", `dm-tag-chip is-dashed${ui.manageTagsOpen ? " is-active" : ""}`);
    mgrTagBtn.type = "button";
    mgrTagBtn.addEventListener("click", () => {
      ui.manageTagsOpen = !ui.manageTagsOpen;
      draw();
    });

    if (ui.manageTagsOpen && tagUi?.renderTagManagerPanel) {
      const mgrState = { manageOpen: true, _mgrTab: "memoTags" };
      tagUi.renderTagManagerPanel(form, memoApi.sharedConfig?.(), mgrState, {
        showDomains: false,
        showMemoTags: true,
        showProjects: false,
        onConfigSaved: () => memoApi.syncFromSharedConfig?.(),
        onRedraw: () => {
          if (!mgrState.manageOpen) ui.manageTagsOpen = false;
          draw();
        }
      });
    }

    const foot = create(form, "div", "", "dm-composer-foot");
    const curMonthPath = `${memoApi.STREAM_DIR}/${memoApi.nowParts().monthKey}.md`;
    create(foot, "span", `自动写入：${curMonthPath}`, "dm-stream-hint");
    const submit = create(foot, "button", "记录这条 ↵", "dm-primary-btn");
    submit.type = "submit";

    form.addEventListener("submit", async e => {
      e.preventDefault();
      if (busy) return;
      const val = textarea.value.trim();
      if (!val) {
        textarea.focus();
        return;
      }
      busy = true;
      submit.disabled = true;
      try {
        await memoApi.addMemo({ content: val, tags: ui.draftTags });
        ui.draftText = "";
        ui.focusComposer = true;
        setToast("随心记已保存");
        await reload();
      } catch (err) {
        setToast(err.message, true);
      } finally {
        busy = false;
        submit.disabled = false;
      }
    });

    if (ui.focusComposer) {
      ui.focusComposer = false;
      setTimeout(() => {
        if (!textarea.isConnected) return;
        if (tagUi?.focusEnd) tagUi.focusEnd(textarea);
        else textarea.focus({ preventScroll: true });
      }, 0);
    }
  }

  function renderFilterAndAssembleBar(parent) {
    const bar = create(parent, "div", "", "dm-filter-bar");

    const top = create(bar, "div", "", "dm-filter-top");
    const scope = ui.filterDate ? memos.filter(m => m.date === ui.filterDate) : memos;
    const counts = {
      unarchived: scope.filter(m => m.status !== "archived").length,
      all: scope.length,
      inbox: scope.filter(m => m.status === "inbox").length,
      growing: scope.filter(m => m.status === "growing").length,
      archived: scope.filter(m => m.status === "archived").length
    };

    const tabs = create(top, "div", "", "dm-tabs");
    for (const [key, label] of [
      ["unarchived", `待整理 ${counts.unarchived}`],
      ["inbox", `🌱 闪念 ${counts.inbox}`],
      ["growing", `🌿 延伸中 ${counts.growing}`],
      ["archived", `🌲 已归档 ${counts.archived}`],
      ["all", `全部 ${counts.all}`]
    ]) {
      const btn = create(tabs, "button", label, `dm-tab${ui.filterStatus === key ? " is-active" : ""}`);
      btn.type = "button";
      btn.addEventListener("click", () => {
        ui.filterStatus = key;
        draw();
      });
    }

    const rightTools = create(top, "div", "", "dm-right-tools");
    const searchIn = create(rightTools, "input", "", "dm-search-input");
    searchIn.type = "search";
    searchIn.placeholder = "搜索内容或标签";
    searchIn.value = ui.searchQuery || "";
    searchIn.addEventListener("input", () => {
      ui.searchQuery = searchIn.value;
      drawCardsOnly();
    });

    const asmToggle = create(
      rightTools,
      "button",
      ui.assembleMode ? "退出整理" : "整理成文章",
      `dm-accent-btn${ui.assembleMode ? " is-active" : ""}`
    );
    asmToggle.type = "button";
    asmToggle.addEventListener("click", () => {
      ui.assembleMode = !ui.assembleMode;
      if (!ui.assembleMode) ui.selectedIds.clear();
      draw();
    });

    // Dynamic tag filter strip
    const usedTags = memoApi.normalizeTags(scope.flatMap(m => m.tags));
    if (usedTags.length) {
      const tagStrip = create(bar, "div", "", "dm-filter-tags");
      const allTagBtn = create(tagStrip, "button", "全部标签", `dm-mini-chip${!ui.filterTag ? " is-active" : ""}`);
      allTagBtn.type = "button";
      allTagBtn.addEventListener("click", () => { ui.filterTag = ""; draw(); });
      for (const tg of usedTags) {
        const b = create(tagStrip, "button", "#" + tg, `dm-mini-chip${ui.filterTag === tg ? " is-active" : ""}`);
        b.type = "button";
        b.addEventListener("click", () => {
          ui.filterTag = ui.filterTag === tg ? "" : tg;
          draw();
        });
      }
    }

    // Shared folder + filename picker helper for Promote & Assemble
    function renderDestinationPicker(parentBox, {
      folderVal,
      onFolderChange,
      targetIdVal,
      onTargetSelect,
      titleVal,
      onTitleChange,
      titlePlaceholder,
      browseKey,
      showTemplateChoice = false
    }) {
      const presetRow = create(parentBox, "div", "", "dm-chips");
      for (const t of memoApi.PROMOTE_TARGETS) {
        const act = targetIdVal === t.id && folderVal === t.folder;
        const b = create(presetRow, "button", t.label, `dm-mini-chip${act ? " is-active" : ""}`);
        b.type = "button";
        b.addEventListener("click", () => {
          onTargetSelect(t.id, t.folder);
          draw();
        });
      }

      const fieldGrid = create(parentBox, "div", "", "dm-promote-fields");

      // Folder row
      const fRow = create(fieldGrid, "div", "", "dm-promote-field-row");
      create(fRow, "span", "存放目录", "dm-row-label");
      const folderIn = create(fRow, "input", "", "dm-line-input");
      folderIn.type = "text";
      folderIn.placeholder = "例如：写作/草稿。目录不存在时会自动创建。";
      folderIn.value = folderVal || "";
      const previewEl = create(fieldGrid, "div", "", "dm-promote-preview");
      const updatePreview = () => {
        if (!memoApi.previewPromoteTargetPath) return;
        const info = memoApi.previewPromoteTargetPath(folderIn.value, titleIn.value || "未命名笔记");
        previewEl.textContent = info.hasConflict
          ? `输出路径：${info.desiredPath}（同名已存在，将自动命名为：${info.notePath}）`
          : `输出路径：${info.notePath}`;
      };
      folderIn.addEventListener("input", () => {
        onFolderChange(folderIn.value);
        updatePreview();
      });

      const browseBtn = create(fRow, "button", ui[browseKey] ? "收起目录" : "📁 浏览目录", "dm-ghost-btn");
      browseBtn.type = "button";
      browseBtn.addEventListener("click", () => {
        ui[browseKey] = !ui[browseKey];
        draw();
      });

      const sc = memoApi.sharedConfig?.();
      if (sc?.upsertPromoteTarget) {
        const savePreBtn = create(fRow, "button", "☆ 存为常用", "dm-ghost-btn");
        savePreBtn.type = "button";
        savePreBtn.title = "将这个目录加入常用目录";
        savePreBtn.addEventListener("click", async () => {
          const cleanDir = String(folderIn.value || "").trim().replace(/^\/+|\/+$/g, "");
          if (!cleanDir) return;
          const tail = cleanDir.split("/").pop() || cleanDir;
          await sc.upsertPromoteTarget({ label: `自定义 · ${tail}`, folder: cleanDir });
          memoApi.syncFromSharedConfig?.();
          setToast(`已保存常用目录：${cleanDir}`);
          draw();
        });
      }

      if (ui[browseKey] && memoApi.listVaultFolders) {
        const picker = create(fieldGrid, "div", "", "dm-folder-picker");
        const dirs = memoApi.listVaultFolders(folderIn.value, 24);
        const allDirs = memoApi.listVaultFolders("", 36);
        const shown = dirs.length ? dirs : allDirs;
        for (const d of shown) {
          const dBtn = create(picker, "button", d, `dm-append-candidate${folderIn.value === d ? " is-active" : ""}`);
          dBtn.type = "button";
          dBtn.addEventListener("click", () => {
            onFolderChange(d);
            ui[browseKey] = false;
            draw();
          });
        }
      }

      // Filename + optional template row
      const tRow = create(fieldGrid, "div", "", "dm-promote-field-row");
      create(tRow, "span", "文件命名", "dm-row-label");
      const titleIn = create(tRow, "input", "", "dm-line-input");
      titleIn.type = "text";
      titleIn.placeholder = titlePlaceholder || "自定义文件名（不含 .md）…";
      titleIn.value = titleVal || "";
      titleIn.addEventListener("input", () => {
        onTitleChange(titleIn.value);
        updatePreview();
      });

      if (showTemplateChoice) {
        const tplSel = create(tRow, "select", "", "dm-select");
        for (const [val, lbl] of [
          ["", "模板：随预设默认"],
          ["模板/随心记卡片模板.md", "模板：随心记卡片"],
          ["模板/作品孵化模板.md", "模板：长文作品草稿"]
        ]) {
          const opt = create(tplSel, "option", lbl);
          opt.value = val;
        }
        tplSel.value = ui.promoteTemplatePath || "";
        tplSel.addEventListener("change", () => { ui.promoteTemplatePath = tplSel.value; });
      }

      updatePreview();
      return { folderIn, titleIn };
    }

    // Assemble Workbench Bar when assembleMode is active
    if (ui.assembleMode) {
      const box = create(bar, "form", "", "dm-assemble-box");
      if (identity) {
        const caption = create(box, "header", "", "yonder-draft");
        create(caption, "strong", "整理成文章", "yonder-chinese");
        create(caption, "div", identity.verse.draft, "yonder-verse");
      }
      const topRow = create(box, "div", "", "dm-assemble-row");
      create(topRow, "span", `已选 ${ui.selectedIds.size} 条随心记`, "dm-assemble-count");

      const { folderIn, titleIn } = renderDestinationPicker(box, {
        folderVal: ui.assembleFolder,
        onFolderChange: v => { ui.assembleFolder = v; },
        targetIdVal: ui.assembleTargetId,
        onTargetSelect: (id, folder) => { ui.assembleTargetId = id; ui.assembleFolder = folder; },
        titleVal: ui.assembleTitle,
        onTitleChange: v => { ui.assembleTitle = v; },
        titlePlaceholder: "输入文章草稿的文件名",
        browseKey: "assembleFolderBrowse"
      });

      const footRow = create(box, "div", "", "dm-assemble-row");
      const archLbl = create(footRow, "label", "", "dm-inline-check");
      const archCb = create(archLbl, "input");
      archCb.type = "checkbox";
      archCb.checked = Boolean(ui.assembleArchive);
      archCb.addEventListener("change", () => { ui.assembleArchive = archCb.checked; });
      create(archLbl, "span", "生成草稿后归档所选随心记");

      const genBtn = create(footRow, "button", "生成文章草稿", "dm-primary-btn");
      genBtn.type = "submit";
      box.addEventListener("submit", async e => {
        e.preventDefault();
        if (busy) return;
        const picked = memos.filter(m => ui.selectedIds.has(m.id));
        if (!picked.length) {
          setToast("请先在下方选择至少一条随心记。", true);
          return;
        }
        busy = true;
        genBtn.disabled = true;
        try {
          const created = await memoApi.assembleDraftFromMemos(picked, {
            title: titleIn.value.trim(),
            targetId: ui.assembleTargetId,
            customFolder: folderIn.value.trim(),
            markArchived: ui.assembleArchive
          });
          ui.assembleTitle = "";
          ui.selectedIds.clear();
          ui.assembleMode = false;
          setToast(`已生成文章草稿：${created.path} ✓`);
          await reload();
          await app.workspace.getLeaf(false).openFile(created);
        } catch (err) {
          setToast(err.message, true);
        } finally {
          busy = false;
          genBtn.disabled = false;
        }
      });
    }
  }

  let cardsHost = null;

  function renderCardInlinePanel(card, memo) {
    const panel = ui.activePanel;
    if (!panel || panel.id !== memo.id) return;

    if (panel.mode === "thread") {
      const form = create(card, "form", "", "dm-subpanel");
      create(form, "div", "延伸追记 · 自动记录时间", "dm-subpanel-title");
      const submitThread = async () => {
        const cleanTh = String(inp.value ?? "").replace(/[\r\n]+/g, " ").trim();
        if (busy || !cleanTh) return;
        busy = true;
        try {
          await memoApi.appendThread(memo, cleanTh);
          ui.activePanel = null;
          setToast("已添加延伸追记 🌿");
          await reload();
        } catch (err) {
          setToast(err.message, true);
        } finally {
          busy = false;
        }
      };
      const inp = tagUi?.createAutoTextarea
        ? tagUi.createAutoTextarea(form, {
            value: panel.text || "",
            placeholder: "补充这条想法，按回车保存。",
            className: "dm-line-input dm-thread-textarea",
            rows: 2,
            onInput: val => { panel.text = val; },
            onSubmit: () => submitThread(),
            onEscape: () => { ui.activePanel = null; drawCardsOnly(); }
          })
        : (() => {
            const ta = create(form, "textarea", "", "dm-line-input dm-thread-textarea");
            ta.rows = 2;
            ta.value = panel.text || "";
            ta.addEventListener("input", () => { panel.text = ta.value; });
            return ta;
          })();
      const acts = create(form, "div", "", "dm-subpanel-actions");
      const btn = create(acts, "button", "保存追记", "dm-primary-btn is-sm");
      btn.type = "submit";
      const cancel = create(acts, "button", "取消", "dm-ghost-btn");
      cancel.type = "button";
      cancel.addEventListener("click", () => { ui.activePanel = null; drawCardsOnly(); });
      form.addEventListener("submit", async e => {
        e.preventDefault();
        await submitThread();
      });
      setTimeout(() => {
        if (!inp.isConnected) return;
        if (tagUi?.focusEnd) tagUi.focusEnd(inp);
        else inp.focus({ preventScroll: true });
      }, 0);
      return;
    }

    if (panel.mode === "edit") {
      const form = create(card, "form", "", "dm-subpanel");
      create(form, "div", "✎ 编辑随心记正文、标签与延伸追记", "dm-subpanel-title");
      const ta = create(form, "textarea", "", "dm-composer-input");
      ta.rows = 3;
      ta.value = panel.text ?? memo.content;
      ta.addEventListener("input", () => { panel.text = ta.value; });

      const tRow = create(form, "div", "", "dm-chips");
      for (const tag of memoApi.normalizeTags([...memoApi.PRESET_TAGS, ...ui.editTags])) {
        const act = ui.editTags.includes(tag);
        const b = create(tRow, "button", "#" + tag, `dm-tag-chip${act ? " is-active" : ""}`);
        b.type = "button";
        b.addEventListener("click", () => {
          if (ui.editTags.includes(tag)) ui.editTags = ui.editTags.filter(x => x !== tag);
          else ui.editTags.push(tag);
          drawCardsOnly();
        });
      }
      const addEditTagIn = create(tRow, "input", "", "dm-mini-input");
      addEditTagIn.type = "text";
      addEditTagIn.placeholder = "+ 标签回车";
      addEditTagIn.addEventListener("keydown", async e => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.stopPropagation();
          const clean = memoApi.normalizeTags([addEditTagIn.value])[0];
          if (clean) {
            if (!ui.editTags.includes(clean)) ui.editTags.push(clean);
            await memoApi.sharedConfig?.()?.addMemoPresetTag?.(clean);
            memoApi.syncFromSharedConfig?.();
          }
          addEditTagIn.value = "";
          drawCardsOnly();
        }
      });

      // Editable list of existing ↳ threads inside Edit drawer
      if (ui.editThreads?.length) {
        const thBox = create(form, "div", "", "dm-edit-threads-box");
        create(thBox, "div", `已记录延伸追记（${ui.editThreads.length} 条，可直接修改或删除）`, "dm-subpanel-title");
        ui.editThreads.forEach((th, tIdx) => {
          const tEditRow = create(thBox, "div", "", "dm-subpanel-row");
          create(tEditRow, "span", th.time, "dm-thread-time");
          const thIn = create(tEditRow, "input", "", "dm-line-input");
          thIn.type = "text";
          thIn.value = th.text;
          thIn.addEventListener("input", () => { th.text = thIn.value; });
          const thDel = create(tEditRow, "button", "删除", "dm-ghost-btn is-danger");
          thDel.type = "button";
          thDel.addEventListener("click", () => {
            ui.editThreads.splice(tIdx, 1);
            drawCardsOnly();
          });
        });
      }

      const acts = create(form, "div", "", "dm-subpanel-actions");
      const save = create(acts, "button", "保存修改", "dm-primary-btn is-sm");
      save.type = "submit";
      const cancel = create(acts, "button", "取消", "dm-ghost-btn");
      cancel.type = "button";
      cancel.addEventListener("click", () => { ui.activePanel = null; drawCardsOnly(); });
      form.addEventListener("submit", async e => {
        e.preventDefault();
        if (busy) return;
        busy = true;
        try {
          await memoApi.updateMemo(memo, {
            content: ta.value,
            tags: ui.editTags,
            threads: ui.editThreads
          });
          ui.activePanel = null;
          setToast("已更新随心记及延伸追记 ✓");
          await reload();
        } catch (err) {
          setToast(err.message, true);
        } finally {
          busy = false;
        }
      });
      return;
    }

    if (panel.mode === "promote") {
      const box = create(card, "div", "", "dm-subpanel");
      const tabRow = create(box, "div", "", "dm-tabs");
      const tNew = create(tabRow, "button", "新建笔记或草稿", `dm-tab${ui.promoteTab === "new" ? " is-active" : ""}`);
      tNew.type = "button";
      tNew.addEventListener("click", () => { ui.promoteTab = "new"; drawCardsOnly(); });
      const tApp = create(tabRow, "button", "追加到已有笔记", `dm-tab${ui.promoteTab === "append" ? " is-active" : ""}`);
      tApp.type = "button";
      tApp.addEventListener("click", () => { ui.promoteTab = "append"; drawCardsOnly(); });

      if (ui.promoteTab === "new") {
        const destPresetRow = create(box, "div", "", "dm-chips");
        for (const t of memoApi.PROMOTE_TARGETS) {
          const act = ui.promoteTargetId === t.id && ui.promoteFolder === t.folder;
          const b = create(destPresetRow, "button", t.label, `dm-mini-chip${act ? " is-active" : ""}`);
          b.type = "button";
          b.addEventListener("click", () => {
            ui.promoteTargetId = t.id;
            ui.promoteFolder = t.folder;
            drawCardsOnly();
          });
        }

        const fieldGrid = create(box, "div", "", "dm-promote-fields");
        const fRow = create(fieldGrid, "div", "", "dm-promote-field-row");
        create(fRow, "span", "存放目录", "dm-row-label");
        const folderIn = create(fRow, "input", "", "dm-line-input");
        folderIn.type = "text";
        folderIn.placeholder = "输入目录，若不存在会自动创建。";
        folderIn.value = ui.promoteFolder || "";

        const browseBtn = create(fRow, "button", ui.promoteFolderBrowse ? "收起目录" : "📁 浏览目录", "dm-ghost-btn");
        browseBtn.type = "button";
        browseBtn.addEventListener("click", () => { ui.promoteFolderBrowse = !ui.promoteFolderBrowse; drawCardsOnly(); });

        const sc = memoApi.sharedConfig?.();
        if (sc?.upsertPromoteTarget) {
          const savePreBtn = create(fRow, "button", "☆ 存为常用", "dm-ghost-btn");
          savePreBtn.type = "button";
          savePreBtn.addEventListener("click", async () => {
            const cleanDir = String(folderIn.value || "").trim().replace(/^\/+|\/+$/g, "");
            if (!cleanDir) return;
            await sc.upsertPromoteTarget({ label: `自定义 · ${cleanDir.split("/").pop()}`, folder: cleanDir });
            memoApi.syncFromSharedConfig?.();
            setToast(`已保存常用目录：${cleanDir}`);
            drawCardsOnly();
          });
        }

        if (ui.promoteFolderBrowse && memoApi.listVaultFolders) {
          const picker = create(fieldGrid, "div", "", "dm-folder-picker");
          const dirs = memoApi.listVaultFolders(folderIn.value, 24);
          const allDirs = memoApi.listVaultFolders("", 36);
          for (const d of (dirs.length ? dirs : allDirs)) {
            const dBtn = create(picker, "button", d, `dm-append-candidate${folderIn.value === d ? " is-active" : ""}`);
            dBtn.type = "button";
            dBtn.addEventListener("click", () => {
              ui.promoteFolder = d;
              ui.promoteFolderBrowse = false;
              drawCardsOnly();
            });
          }
        }

        const tRow = create(fieldGrid, "div", "", "dm-promote-field-row");
        create(tRow, "span", "文件名称", "dm-row-label");
        const titleIn = create(tRow, "input", "", "dm-line-input");
        titleIn.type = "text";
        titleIn.placeholder = "输入自定义文件名（不含 .md）…";
        titleIn.value = ui.promoteTitle || "";

        const tplSel = create(tRow, "select", "", "dm-select");
        for (const [val, lbl] of [
          ["", "模板：随预设默认"],
          ["模板/随心记卡片模板.md", "模板：随心记卡片"],
          ["模板/作品孵化模板.md", "模板：长文作品草稿"]
        ]) {
          const opt = create(tplSel, "option", lbl);
          opt.value = val;
        }
        tplSel.value = ui.promoteTemplatePath || "";
        tplSel.addEventListener("change", () => { ui.promoteTemplatePath = tplSel.value; });

        const previewEl = create(fieldGrid, "div", "", "dm-promote-preview");
        const updatePreview = () => {
          if (!memoApi.previewPromoteTargetPath) return;
          const info = memoApi.previewPromoteTargetPath(folderIn.value, titleIn.value || "未命名笔记");
          previewEl.textContent = info.hasConflict
            ? `将创建：${info.desiredPath}（同名已存在，将自动命名为：${info.notePath}）`
            : `将创建：${info.notePath}`;
        };
        folderIn.addEventListener("input", () => { ui.promoteFolder = folderIn.value; updatePreview(); });
        titleIn.addEventListener("input", () => { ui.promoteTitle = titleIn.value; updatePreview(); });
        updatePreview();

        const acts = create(box, "div", "", "dm-subpanel-actions");
        const archLbl = create(acts, "label", "", "dm-inline-check");
        const archCb = create(archLbl, "input");
        archCb.type = "checkbox";
        archCb.checked = Boolean(ui.promoteArchive);
        archCb.addEventListener("change", () => { ui.promoteArchive = archCb.checked; });
        create(archLbl, "span", "升格后标为「🌲 已归档」");

        const goBtn = create(acts, "button", "创建并打开笔记", "dm-primary-btn is-sm");
        goBtn.type = "button";
        goBtn.addEventListener("click", async () => {
          if (busy) return;
          busy = true;
          goBtn.disabled = true;
          try {
            const created = await memoApi.promoteToNewNote(memo, {
              title: titleIn.value.trim(),
              targetId: ui.promoteTargetId,
              customFolder: folderIn.value.trim(),
              templatePath: ui.promoteTemplatePath,
              markArchived: ui.promoteArchive
            });
            ui.activePanel = null;
            setToast(`已升格到 ${created.path} ✓`);
            await reload();
            await app.workspace.getLeaf(false).openFile(created);
          } catch (err) {
            setToast(err.message, true);
          } finally {
            busy = false;
            goBtn.disabled = false;
          }
        });
        const cBtn = create(acts, "button", "收起", "dm-ghost-btn");
        cBtn.type = "button";
        cBtn.addEventListener("click", () => { ui.activePanel = null; drawCardsOnly(); });
      } else {
        const qIn = create(box, "input", "", "dm-line-input");
        qIn.type = "search";
        qIn.placeholder = "搜索笔记名称或路径";
        qIn.value = ui.appendQuery || "";
        const resList = create(box, "div", "", "dm-append-results");

        const drawMatches = () => {
          resList.replaceChildren();
          const files = memoApi.searchVaultMarkdownFiles(ui.appendQuery, 8);
          if (!files.length) {
            create(resList, "span", "未找到匹配笔记，换个关键词试试。", "dm-muted");
            return;
          }
          for (const f of files) {
            const rowBtn = create(resList, "button", `↗ ${f.basename}  (${f.parent?.path || ""})`, "dm-append-candidate");
            rowBtn.type = "button";
            rowBtn.addEventListener("click", async () => {
              if (busy) return;
              busy = true;
              try {
                await memoApi.appendToExistingNote(memo, f.path, { markArchived: ui.promoteArchive });
                ui.activePanel = null;
                setToast(`已追加到「${f.basename}」✓`);
                await reload();
              } catch (err) {
                setToast(err.message, true);
              } finally {
                busy = false;
              }
            });
          }
        };
        qIn.addEventListener("input", () => {
          ui.appendQuery = qIn.value;
          drawMatches();
        });
        drawMatches();
      }
    }
  }

  function drawCardsOnly() {
    if (!cardsHost) return;
    cardsHost.replaceChildren();
    const list = filteredMemos();
    if (!list.length) {
      create(cardsHost, "div", ui.filterDate ? ui.filterDate + " 没有符合筛选条件的随心记。" : memos.length ? "当前筛选条件下暂无随心记。" : "还没有随心记。可以在上方写下第一条想法。", "dm-empty");
      return;
    }

    for (const memo of list) {
      const stMeta = memoApi.STATUS_META[memo.status] || memoApi.STATUS_META.inbox;
      const isSelected = ui.assembleMode && ui.selectedIds.has(memo.id);
      const card = create(cardsHost, "article", "", `dm-card is-${stMeta.tone}${isSelected ? " is-selected" : ""}`);

      const cHead = create(card, "div", "", "dm-card-head");
      const metaLeft = create(cHead, "div", "", "dm-card-meta");

      if (ui.assembleMode) {
        const selBtn = create(metaLeft, "button", isSelected ? "✓ 已选择" : "+ 选择", `dm-select-pill${isSelected ? " is-active" : ""}`);
        selBtn.type = "button";
        selBtn.addEventListener("click", () => {
          if (ui.selectedIds.has(memo.id)) ui.selectedIds.delete(memo.id);
          else ui.selectedIds.add(memo.id);
          draw();
        });
      }

      const dateBtn = create(metaLeft, "button", memo.date, "dm-card-date-btn");
      dateBtn.type = "button";
      dateBtn.title = `打开 ${memo.date} 日记`;
      dateBtn.addEventListener("click", async () => {
        const dp = memoApi.notePathForPeriod ? memoApi.notePathForPeriod("daily", memo.date) : `日记/日记/${memo.date}.md`;
        const f = app.vault.getAbstractFileByPath(dp);
        if (f) await app.workspace.getLeaf(false).openFile(f);
        else setToast(`当天尚未创建日记：${dp}`);
      });
      create(metaLeft, "span", memo.time, "dm-card-time");
      for (const tg of memo.tags) {
        const tgBtn = create(metaLeft, "button", "#" + tg, "dm-card-tag");
        tgBtn.type = "button";
        tgBtn.addEventListener("click", () => {
          ui.filterTag = ui.filterTag === tg ? "" : tg;
          draw();
        });
      }

      const statusBtn = create(cHead, "button", stMeta.token, `dm-status-pill is-${stMeta.tone}`);
      statusBtn.type = "button";
      statusBtn.title = "点击流转状态：闪念 → 延伸中 → 已归档";
      statusBtn.addEventListener("click", async () => {
        if (busy) return;
        const order = ["inbox", "growing", "archived"];
        const nextSt = order[(order.indexOf(memo.status) + 1) % order.length];
        busy = true;
        try {
          await memoApi.setMemoStatus(memo, nextSt);
          await reload();
        } finally {
          busy = false;
        }
      });

      const contentEl = create(card, "div", "", "dm-card-body");
      renderRichText(contentEl, memo.content);

      if (memo.threads.length) {
        const thWrap = create(card, "div", "", "dm-threads");
        memo.threads.forEach((th, thIdx) => {
          const isEditingThisThread = ui.editingThread?.id === memo.id && ui.editingThread?.idx === thIdx;
          const thRow = create(thWrap, "div", "", isEditingThisThread ? "dm-thread-item is-editing" : "dm-thread-item");
          create(thRow, "span", th.time, "dm-thread-time");
          if (isEditingThisThread) {
            const saveThread = async () => {
              if (busy) return;
              busy = true;
              try {
                const cleanThread = String(tIn.value ?? "").replace(/[\r\n]+/g, " ").trim();
                await memoApi.updateThread(memo, thIdx, cleanThread);
                ui.editingThread = null;
                setToast("已修改延伸追记 ✓");
                await reload();
              } catch (err) {
                setToast(err.message, true);
              } finally {
                busy = false;
              }
            };
            const tIn = tagUi?.createAutoTextarea
              ? tagUi.createAutoTextarea(thRow, {
                  value: ui.editingThread.text,
                  className: "dm-line-input dm-thread-edit-input",
                  rows: 2,
                  minHeight: 54,
                  onInput: val => { ui.editingThread.text = val; },
                  onSubmit: () => saveThread(),
                  onEscape: () => { ui.editingThread = null; drawCardsOnly(); }
                })
              : (() => {
                  const ta = create(thRow, "textarea", "", "dm-line-input dm-thread-edit-input");
                  ta.rows = 2;
                  ta.value = ui.editingThread.text;
                  ta.addEventListener("input", () => { ui.editingThread.text = ta.value; });
                  return ta;
                })();
            const actWrap = create(thRow, "div", "", "dm-thread-edit-actions");
            const sBtn = create(actWrap, "button", "保存", "dm-primary-btn is-sm");
            sBtn.type = "button";
            sBtn.addEventListener("click", saveThread);
            const cBtn = create(actWrap, "button", "取消", "dm-ghost-btn");
            cBtn.type = "button";
            cBtn.addEventListener("click", () => { ui.editingThread = null; drawCardsOnly(); });
            setTimeout(() => {
              if (!tIn.isConnected) return;
              if (tagUi?.focusEnd) tagUi.focusEnd(tIn);
              else tIn.focus({ preventScroll: true });
            }, 0);
          } else {
            const thBody = create(thRow, "span", "", "dm-thread-text");
            renderRichText(thBody, th.text);
            const thActs = create(thRow, "span", "", "dm-thread-actions");
            const thEdit = create(thActs, "button", "✎", "dm-thread-act-btn");
            thEdit.type = "button";
            thEdit.title = "编辑这条延伸追记";
            thEdit.addEventListener("click", () => {
              ui.editingThread = { id: memo.id, idx: thIdx, text: th.text };
              drawCardsOnly();
            });
            const thDel = create(thActs, "button", "×", "dm-thread-act-btn is-danger");
            thDel.type = "button";
            thDel.title = "删除这条延伸追记";
            thDel.addEventListener("click", async () => {
              if (busy) return;
              busy = true;
              try {
                await memoApi.deleteThread(memo, thIdx);
                setToast("已删除该条延伸追记");
                await reload();
              } catch (err) {
                setToast(err.message, true);
              } finally {
                busy = false;
              }
            });
          }
        });
      }

      if (memo.links.length) {
        const lkWrap = create(card, "div", "", "dm-links");
        for (const lk of memo.links) {
          const row = create(lkWrap, "div", "", "dm-link-row");
          create(row, "span", lk.kind, "dm-link-kicker");
          renderRichText(row, lk.targetText);
        }
      }

      const actions = create(card, "div", "", "dm-card-actions");
      const threadBtn = create(actions, "button", "+ 延伸追记", "dm-ghost-btn");
      threadBtn.type = "button";
      threadBtn.addEventListener("click", () => {
        ui.activePanel = ui.activePanel?.id === memo.id && ui.activePanel.mode === "thread"
          ? null
          : { id: memo.id, mode: "thread", text: "" };
        drawCardsOnly();
      });

      const promBtn = create(actions, "button", "归类升格 ↗", "dm-accent-btn");
      promBtn.type = "button";
      promBtn.addEventListener("click", () => {
        if (ui.activePanel?.id === memo.id && ui.activePanel.mode === "promote") {
          ui.activePanel = null;
        } else {
          ui.activePanel = { id: memo.id, mode: "promote" };
          ui.promoteTitle = memo.content.split(/\n/)[0].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").slice(0, 28);
          const curTarget = memoApi.PROMOTE_TARGETS.find(t => t.id === ui.promoteTargetId) || memoApi.PROMOTE_TARGETS[0];
          if (!ui.promoteFolder && curTarget) ui.promoteFolder = curTarget.folder;
        }
        drawCardsOnly();
      });

      const editBtn = create(actions, "button", "✎ 编辑", "dm-ghost-btn");
      editBtn.type = "button";
      editBtn.addEventListener("click", () => {
        if (ui.activePanel?.id === memo.id && ui.activePanel.mode === "edit") {
          ui.activePanel = null;
        } else {
          ui.activePanel = { id: memo.id, mode: "edit", text: memo.content };
          ui.editTags = [...memo.tags];
          ui.editThreads = (memo.threads || []).map(th => ({ ...th }));
        }
        drawCardsOnly();
      });

      const delBtn = create(actions, "button", "× 删除", "dm-ghost-btn is-danger");
      delBtn.type = "button";
      delBtn.addEventListener("click", async () => {
        if (busy) return;
        busy = true;
        try {
          await memoApi.deleteMemo(memo);
          setToast("已删除该条随心记");
          await reload();
        } catch (err) {
          setToast(err.message, true);
        } finally {
          busy = false;
        }
      });

      renderCardInlinePanel(card, memo);
    }
  }

  function draw() {
    bodyHost.replaceChildren();
    if (identity && !ui.assembleMode) {
      const heading = create(bodyHost, "header", "", "yonder-memo");
      create(heading, "span", identity.memo, "yonder-latin");
      create(heading, "strong", "随心记", "yonder-chinese");
      create(heading, "div", identity.verse.memo, "yonder-verse");
    }
    renderComposer(bodyHost);
    renderPeriodStrip(bodyHost);
    renderFilterAndAssembleBar(bodyHost);
    cardsHost = create(bodyHost, "div", "", "dm-cards-list");
    drawCardsOnly();
  }

  await reload();
  // The native plugin can switch a clean view without touching an editor or reloading the vault.
  input?.onWorkbenchReady?.({
    canChangeDate: () => !busy && !ui.draftText && !ui.draftTags.length && !ui.customTagOpen &&
      !ui.customTagDraft && !ui.activePanel && !ui.editingThread && !ui.manageTagsOpen && !ui.assembleMode,
    showDate(date) {
      if (!selectDate(date)) throw new Error("无效的随心记日期。");
      draw();
    }
  });
})();
