"use strict";

let obsidian = {};
try {
  obsidian = require("obsidian");
} catch (_) {
  obsidian = {
    Plugin: class {},
    ItemView: class {},
    Modal: class {},
    PluginSettingTab: class {},
    Notice: class {},
    Setting: class {}
  };
}

const { Plugin, ItemView, Modal, PluginSettingTab, Notice, Setting } = obsidian;

const PLUGIN_ID = "quick-memo";
const VIEW_TYPE_QUICK_MEMO = "quick-memo-workbench";
const DATA_SCRIPT_PATH = "scripts/diary-memo/data.js";
const RENDER_SCRIPT_PATH = "scripts/diary-memo/render.js";
const WORKBENCH_NOTE_PATH = "00_Inbox_收集箱/个人随记/00_随心记工作台.md";
const STREAM_FOLDER_PREFIX = "00_Inbox_收集箱/个人随记/随心记流/";
const EVENT_UPDATED = "quick-memo:updated";

const DEFAULT_SETTINGS = {
  ribbonAction: "tab", // "tab" | "right" | "left" | "modal" | "note"
  ribbonIcon: "feather",
  showCaptureRibbon: false,
  focusInputOnOpen: true
};

const RIBBON_ICON_OPTIONS = {
  feather: "羽毛笔 (feather)",
  "pen-line": "钢笔笔记 (pen-line)",
  "message-square-plus": "对话速记 (message-square-plus)",
  sparkles: "灵感星光 (sparkles)",
  "sticky-note": "便签卡片 (sticky-note)"
};

const OPEN_MODE_OPTIONS = {
  tab: "主窗口标签页（宽屏推荐，已打开则直接跳转）",
  right: "右侧边栏（看笔记时对照速记）",
  left: "左侧边栏（直接嵌在左侧栏区）",
  modal: "极速悬浮弹窗（写完回车即走）",
  note: "原始 Markdown 工作台文档"
};

function notify(msg) {
  if (typeof Notice === "function") {
    new Notice(msg);
  }
}

class QuickCaptureModal extends Modal {
  constructor(app, plugin, memoApi) {
    super(app);
    this.plugin = plugin;
    this.memoApi = memoApi;
    this.draftText = "";
    this.selectedTags = [];
    this.customTag = "";
    this.busy = false;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("quick-memo-modal");

    const header = contentEl.createDiv({ cls: "qm-modal-head" });
    header.createEl("h3", { text: "⚡ 极速随心记" });
    header.createSpan({
      cls: "qm-modal-sub",
      text: `写入 ${this.memoApi.STREAM_DIR}/${this.memoApi.nowParts().monthKey}.md`
    });

    const textarea = contentEl.createEl("textarea", {
      cls: "qm-modal-textarea",
      attr: {
        rows: "5",
        placeholder: "此刻想到什么？支持多段、网页标题+链接或语音转写长文本自动整理（Ctrl+Enter 立即记录）"
      }
    });
    textarea.value = this.draftText;
    textarea.addEventListener("input", () => {
      this.draftText = textarea.value;
    });

    const tagWrap = contentEl.createDiv({ cls: "qm-modal-tags" });
    const chipButtons = new Map();
    const renderChips = () => {
      tagWrap.empty();
      const allTags = this.memoApi.normalizeTags([...this.memoApi.PRESET_TAGS, ...this.selectedTags]);
      for (const tg of allTags) {
        const active = this.selectedTags.includes(tg);
        const btn = tagWrap.createEl("button", {
          text: `#${tg}`,
          cls: `dm-tag-chip${active ? " is-active" : ""}`,
          attr: { type: "button" }
        });
        btn.addEventListener("click", () => {
          if (this.selectedTags.includes(tg)) {
            this.selectedTags = this.selectedTags.filter(x => x !== tg);
          } else {
            this.selectedTags.push(tg);
          }
          renderChips();
        });
        chipButtons.set(tg, btn);
      }

      const customIn = tagWrap.createEl("input", {
        cls: "dm-mini-input",
        attr: { type: "text", placeholder: "+ 自定义标签回车（永久保存）" }
      });
      customIn.value = this.customTag;
      customIn.addEventListener("input", () => {
        this.customTag = customIn.value;
      });
      customIn.addEventListener("keydown", async e => {
        if (e.key === "Enter") {
          e.preventDefault();
          const clean = this.memoApi.normalizeTags([customIn.value])[0];
          if (clean) {
            if (!this.selectedTags.includes(clean)) this.selectedTags.push(clean);
            const sc = this.memoApi.sharedConfig?.();
            if (sc?.addMemoPresetTag) {
              await sc.addMemoPresetTag(clean);
              this.memoApi.syncFromSharedConfig?.();
              this.plugin.broadcastUpdate();
            }
          }
          this.customTag = "";
          renderChips();
        }
      });

      const mgrBtn = tagWrap.createEl("button", {
        text: this.manageOpen ? "收起管理" : "⚙ 管理标签",
        cls: `dm-tag-chip is-dashed${this.manageOpen ? " is-active" : ""}`,
        attr: { type: "button" }
      });
      mgrBtn.addEventListener("click", () => {
        this.manageOpen = !this.manageOpen;
        renderChips();
      });

      const tagUi = this.app?.[Symbol.for("diaryos.diary.sharedTagUi.v1")];
      if (this.manageOpen && tagUi?.renderTagManagerPanel) {
        const mgrHost = tagWrap.createDiv({ cls: "qm-modal-mgr-host" });
        const mgrState = { manageOpen: true, _mgrTab: "memoTags" };
        tagUi.renderTagManagerPanel(mgrHost, this.memoApi.sharedConfig?.(), mgrState, {
          showDomains: false,
          showMemoTags: true,
          showProjects: false,
          onConfigSaved: () => {
            this.memoApi.syncFromSharedConfig?.();
            this.plugin.broadcastUpdate();
          },
          onRedraw: () => {
            if (!mgrState.manageOpen) this.manageOpen = false;
            renderChips();
          }
        });
      }
    };
    renderChips();

    const foot = contentEl.createDiv({ cls: "qm-modal-foot" });
    const openFullBtn = foot.createEl("button", {
      text: "展开完整工作台 ↗",
      cls: "dm-ghost-btn",
      attr: { type: "button" }
    });
    openFullBtn.addEventListener("click", async () => {
      this.close();
      await this.plugin.openWorkbenchView("tab");
    });

    const rightBtns = foot.createDiv({ cls: "qm-modal-actions" });
    const saveNextBtn = rightBtns.createEl("button", {
      text: "保存并继续记",
      cls: "dm-accent-btn",
      attr: { type: "button" }
    });
    const saveCloseBtn = rightBtns.createEl("button", {
      text: "保存随心记 ↵",
      cls: "dm-primary-btn",
      attr: { type: "button" }
    });

    const doSave = async keepOpen => {
      if (this.busy) return;
      const text = textarea.value.trim();
      if (!text) {
        textarea.focus();
        notify("请先输入随心记内容");
        return;
      }
      this.busy = true;
      saveNextBtn.disabled = true;
      saveCloseBtn.disabled = true;
      try {
        await this.memoApi.addMemo({ content: text, tags: this.selectedTags });
        this.plugin.broadcastUpdate();
        notify("已记入随心记灵感流 ✓");
        if (keepOpen) {
          this.draftText = "";
          textarea.value = "";
          textarea.focus();
        } else {
          this.close();
        }
      } catch (err) {
        notify("保存失败：" + (err?.message || err));
      } finally {
        this.busy = false;
        saveNextBtn.disabled = false;
        saveCloseBtn.disabled = false;
      }
    };

    saveNextBtn.addEventListener("click", () => doSave(true));
    saveCloseBtn.addEventListener("click", () => doSave(false));
    textarea.addEventListener("keydown", e => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        doSave(false);
      }
    });

    setTimeout(() => textarea.focus(), 20);
  }

  onClose() {
    this.contentEl.empty();
  }
}

class QuickMemoView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.mountHost = null;
    this.reloadTimer = null;
  }

  getViewType() {
    return VIEW_TYPE_QUICK_MEMO;
  }

  getDisplayText() {
    return "随心记工作台";
  }

  getIcon() {
    return this.plugin?.settings?.ribbonIcon || "feather";
  }

  async onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("quick-memo-view-shell");

    const topBar = contentEl.createDiv({ cls: "qm-topbar" });
    const titleBox = topBar.createDiv({ cls: "qm-topbar-title" });
    titleBox.createSpan({ text: "随心记 · Quick Memo", cls: "qm-topbar-name" });
    titleBox.createSpan({ text: "点开即写 · 延伸 · 升格 · 成稿", cls: "qm-topbar-sub" });

    const btnGroup = topBar.createDiv({ cls: "qm-topbar-actions" });

    const captureBtn = btnGroup.createEl("button", {
      text: "⚡ 弹窗速记",
      cls: "qm-mini-btn",
      attr: { type: "button", title: "弹出极速输入框" }
    });
    captureBtn.addEventListener("click", () => this.plugin.openQuickCaptureModal());

    const streamBtn = btnGroup.createEl("button", {
      text: "📅 当月流",
      cls: "qm-mini-btn",
      attr: { type: "button", title: "打开本月随心记流 Markdown 文件" }
    });
    streamBtn.addEventListener("click", () => this.plugin.openCurrentStreamNote());

    const docBtn = btnGroup.createEl("button", {
      text: "📄 文档版",
      cls: "qm-mini-btn",
      attr: { type: "button", title: "打开 00_随心记工作台.md" }
    });
    docBtn.addEventListener("click", () => this.plugin.openWorkbenchNote());

    const refreshBtn = btnGroup.createEl("button", {
      text: "↻ 刷新",
      cls: "qm-mini-btn",
      attr: { type: "button", title: "重新读取最新随心记流" }
    });
    refreshBtn.addEventListener("click", () => this.renderWorkbench(true));

    this.mountHost = contentEl.createDiv({ cls: "diary-memo-workbench qm-mount-host" });
    await this.renderWorkbench(false);

    this.registerEvent(
      this.app.workspace.on(EVENT_UPDATED, () => {
        this.scheduleSafeRefresh();
      })
    );
    this.registerEvent(
      this.app.vault.on("modify", file => {
        if (file?.path?.startsWith(STREAM_FOLDER_PREFIX)) {
          this.scheduleSafeRefresh();
        }
      })
    );
  }

  scheduleSafeRefresh() {
    if (this.reloadTimer) clearTimeout(this.reloadTimer);
    this.reloadTimer = setTimeout(() => {
      this.reloadTimer = null;
      const active = this.contentEl?.ownerDocument?.activeElement;
      const isEditingInside = active && this.mountHost?.contains(active) &&
        ["TEXTAREA", "INPUT", "SELECT"].includes(active.tagName);
      const hasOpenPanel = Boolean(this.mountHost?.querySelector?.(".dm-subpanel, .dm-panel, .diary-tag-manager"));
      if (!isEditingInside && !hasOpenPanel) {
        this.renderWorkbench(false);
      }
    }, 320);
  }

  async renderWorkbench(focusComposer = false) {
    if (!this.mountHost) return;
    this.workbench = null;
    try {
      const { memoApi, renderSrc } = await this.plugin.loadWorkbenchScripts();
      this.mountHost.empty();
      const dvShim = {
        app: this.app,
        container: this.mountHost
      };
      const input = { onWorkbenchReady: controls => { this.workbench = controls; } };
      await new Function("dv", "input", "memoApi", renderSrc)(dvShim, input, memoApi);
      if (focusComposer) {
        this.focusComposerInput();
      }
    } catch (err) {
      this.mountHost.empty();
      const box = this.mountHost.createDiv({ cls: "qm-error-box" });
      box.createEl("p", { text: "随心记脚本加载失败：" + (err?.message || err) });
      const retry = box.createEl("button", { text: "重试加载", cls: "dm-primary-btn", attr: { type: "button" } });
      retry.addEventListener("click", () => this.renderWorkbench(false));
    }
  }

  canChangeDate() {
    if (!this.workbench?.canChangeDate()) return false;
    const active = this.contentEl?.ownerDocument?.activeElement;
    return !(active && this.mountHost?.contains(active) &&
      (active.isContentEditable || ["TEXTAREA", "INPUT", "SELECT"].includes(active.tagName)));
  }

  focusComposerInput() {
    const ta = this.mountHost?.querySelector("textarea.dm-composer-input, textarea.dm-textarea");
    if (ta && typeof ta.focus === "function") {
      setTimeout(() => ta.focus(), 30);
    }
  }

  async onClose() {
    this.workbench = null;
    if (this.reloadTimer) {
      clearTimeout(this.reloadTimer);
      this.reloadTimer = null;
    }
    this.contentEl.empty();
  }
}

class QuickMemoSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "随心记 Quick Memo 设置" });

    new Setting(containerEl)
      .setName("点击左侧边栏图标时如何打开")
      .setDesc("推荐「主窗口标签页」或「右侧边栏」；如果只想写完就走，可选「极速悬浮弹窗」。")
      .addDropdown(dd => {
        for (const [k, label] of Object.entries(OPEN_MODE_OPTIONS)) {
          dd.addOption(k, label);
        }
        dd.setValue(this.plugin.settings.ribbonAction || "tab");
        dd.onChange(async value => {
          this.plugin.settings.ribbonAction = value;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("左侧边栏图标样式")
      .setDesc("更改后重新加载 Obsidian 即可在左侧功能栏生效。")
      .addDropdown(dd => {
        for (const [k, label] of Object.entries(RIBBON_ICON_OPTIONS)) {
          dd.addOption(k, label);
        }
        dd.setValue(this.plugin.settings.ribbonIcon || "feather");
        dd.onChange(async value => {
          this.plugin.settings.ribbonIcon = value;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("额外显示一个「极速弹窗速记」左边栏按钮")
      .setDesc("开启后会在左侧边栏多放一个闪念弹窗专用小图标（更改后重载生效）。")
      .addToggle(t => {
        t.setValue(Boolean(this.plugin.settings.showCaptureRibbon));
        t.onChange(async value => {
          this.plugin.settings.showCaptureRibbon = value;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("打开工作台时自动聚焦输入框")
      .setDesc("点击图标或使用快捷键打开后，光标直接落在随心记文本框里，立刻可打字。")
      .addToggle(t => {
        t.setValue(this.plugin.settings.focusInputOnOpen !== false);
        t.onChange(async value => {
          this.plugin.settings.focusInputOnOpen = value;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("快速打开测试")
      .setDesc("立即测试不同位置的随心记打开效果。")
      .addButton(b => b.setButtonText("主标签页打开").onClick(() => this.plugin.openWorkbenchView("tab")))
      .addButton(b => b.setButtonText("右侧边栏打开").onClick(() => this.plugin.openWorkbenchView("right")))
      .addButton(b => b.setButtonText("左侧边栏打开").onClick(() => this.plugin.openWorkbenchView("left")))
      .addButton(b => b.setButtonText("极速弹窗").setCta().onClick(() => this.plugin.openQuickCaptureModal()));
  }
}

class QuickMemoPlugin extends Plugin {
  async onload() {
    await this.loadSettings();

    this.registerView(VIEW_TYPE_QUICK_MEMO, leaf => new QuickMemoView(leaf, this));

    this.addRibbonIcon(
      this.settings.ribbonIcon || "feather",
      "随心记工作台（点击立即开启）",
      () => this.executeDefaultOpen()
    );

    if (this.settings.showCaptureRibbon) {
      this.addRibbonIcon(
        "message-square-plus",
        "极速随心记弹窗",
        () => this.openQuickCaptureModal()
      );
    }

    this.addCommand({
      id: "open-quick-memo-default",
      name: "打开随心记工作台（按默认配置）",
      callback: () => this.executeDefaultOpen()
    });
    this.addCommand({
      id: "open-quick-memo-tab",
      name: "随心记：在主窗口标签页打开",
      callback: () => this.openWorkbenchView("tab")
    });
    this.addCommand({
      id: "open-quick-memo-right",
      name: "随心记：在右侧边栏打开",
      callback: () => this.openWorkbenchView("right")
    });
    this.addCommand({
      id: "open-quick-memo-left",
      name: "随心记：在左侧边栏打开",
      callback: () => this.openWorkbenchView("left")
    });
    this.addCommand({
      id: "open-quick-memo-capture",
      name: "随心记：打开极速输入弹窗",
      callback: () => this.openQuickCaptureModal()
    });
    this.addCommand({
      id: "open-quick-memo-stream",
      name: "随心记：打开当月灵感流文件",
      callback: () => this.openCurrentStreamNote()
    });

    this.addSettingTab(new QuickMemoSettingTab(this.app, this));
  }

  onunload() {
    // Leaves are managed cleanly by Obsidian on unload
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  broadcastUpdate() {
    this.app?.workspace?.trigger?.(EVENT_UPDATED);
  }

  async loadWorkbenchScripts() {
    const dataFile = this.app.vault.getAbstractFileByPath(DATA_SCRIPT_PATH);
    const renderFile = this.app.vault.getAbstractFileByPath(RENDER_SCRIPT_PATH);
    if (!dataFile || !renderFile) {
      throw new Error(`缺少随心记核心脚本 (${DATA_SCRIPT_PATH} / ${RENDER_SCRIPT_PATH})`);
    }
    const cfgFile = this.app.vault.getAbstractFileByPath("scripts/diary-shared/config.js");
    const uiFile = this.app.vault.getAbstractFileByPath("scripts/diary-shared/tag-ui.js");
    const [dataSrc, renderSrc, cfgSrc, uiSrc] = await Promise.all([
      this.app.vault.cachedRead(dataFile),
      this.app.vault.cachedRead(renderFile),
      cfgFile ? this.app.vault.cachedRead(cfgFile) : Promise.resolve(""),
      uiFile ? this.app.vault.cachedRead(uiFile) : Promise.resolve("")
    ]);
    if (cfgSrc) {
      const cfgSym = Symbol.for("diaryos.diary.sharedConfig.api.v1");
      const stamp = `${cfgFile.stat?.mtime || 0}:${cfgFile.stat?.size || 0}`;
      if (!this.app[cfgSym] || this.app[Symbol.for("diaryos.diary.sharedConfig.stamp.v1")] !== stamp) {
        this.app[cfgSym] = new Function("app", cfgSrc)(this.app);
        this.app[Symbol.for("diaryos.diary.sharedConfig.stamp.v1")] = stamp;
      }
      await this.app[cfgSym].loadConfig();
    }
    if (uiSrc) {
      const uiSym = Symbol.for("diaryos.diary.sharedTagUi.v1");
      const uStamp = `${uiFile.stat?.mtime || 0}:${uiFile.stat?.size || 0}`;
      if (!this.app[uiSym] || this.app[Symbol.for("diaryos.diary.sharedTagUi.stamp.v1")] !== uStamp) {
        this.app[uiSym] = new Function("app", uiSrc)(this.app);
        this.app[Symbol.for("diaryos.diary.sharedTagUi.stamp.v1")] = uStamp;
      }
    }
    const memoApi = new Function("app", dataSrc)(this.app);
    await memoApi.ensureSharedConfig?.();
    return { memoApi, renderSrc };
  }

  async executeDefaultOpen() {
    const mode = this.settings.ribbonAction || "tab";
    if (mode === "modal") return this.openQuickCaptureModal();
    if (mode === "note") return this.openWorkbenchNote();
    return this.openWorkbenchView(mode);
  }

  async openWorkbenchView(target = "tab") {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE_QUICK_MEMO);
    let leaf = null;

    if (target === "left") {
      leaf = existing.find(l => l.getRoot?.() === workspace.leftSplit) || workspace.getLeftLeaf(false);
    } else if (target === "right") {
      leaf = existing.find(l => l.getRoot?.() === workspace.rightSplit) || workspace.getRightLeaf(false);
    } else {
      leaf = existing.find(l => l.getRoot?.() === workspace.rootSplit) || existing[0] || workspace.getLeaf("tab");
    }

    if (!leaf) leaf = workspace.getLeaf(false);

    if (leaf.view?.getViewType?.() !== VIEW_TYPE_QUICK_MEMO) {
      await leaf.setViewState({ type: VIEW_TYPE_QUICK_MEMO, active: true });
    }
    workspace.revealLeaf(leaf);

    if (this.settings.focusInputOnOpen !== false && leaf.view instanceof QuickMemoView) {
      leaf.view.focusComposerInput();
    }
    return leaf;
  }

  async openWorkbenchForDate(date) {
    const { workspace } = this.app;
    const leaves = workspace.getLeavesOfType(VIEW_TYPE_QUICK_MEMO);
    // Never take over an active capture, a draft, an editor or an assembly in progress.
    let leaf = leaves.find(item => item.view?.canChangeDate?.());
    if (!leaf) {
      leaf = workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW_TYPE_QUICK_MEMO, active: true });
    }
    const controls = leaf.view?.workbench;
    if (!controls) throw new Error("请确认随心记插件与工作台脚本均已更新。");
    controls.showDate(date);
    await workspace.revealLeaf(leaf);
    return leaf;
  }

  async openQuickCaptureModal() {
    try {
      const { memoApi } = await this.loadWorkbenchScripts();
      new QuickCaptureModal(this.app, this, memoApi).open();
    } catch (err) {
      notify("打开随心记弹窗失败：" + (err?.message || err));
    }
  }

  async openWorkbenchNote() {
    const file = this.app.vault.getAbstractFileByPath(WORKBENCH_NOTE_PATH);
    if (!file) {
      notify("未找到工作台笔记：" + WORKBENCH_NOTE_PATH);
      return;
    }
    await this.app.workspace.getLeaf(false).openFile(file);
  }

  async openCurrentStreamNote() {
    try {
      const { memoApi } = await this.loadWorkbenchScripts();
      const { monthKey } = memoApi.nowParts();
      const streamPath = `${memoApi.STREAM_DIR}/${monthKey}.md`;
      let file = this.app.vault.getAbstractFileByPath(streamPath);
      if (!file) {
        const created = await memoApi.addMemo({ content: "随心记流已就绪", tags: ["随笔"] });
        file = this.app.vault.getAbstractFileByPath(created.filePath);
      }
      if (file) await this.app.workspace.getLeaf(false).openFile(file);
    } catch (err) {
      notify("打开当月灵感流失败：" + (err?.message || err));
    }
  }
}

module.exports = QuickMemoPlugin;
module.exports.QuickMemoView = QuickMemoView;
module.exports.QuickCaptureModal = QuickCaptureModal;
module.exports.VIEW_TYPE_QUICK_MEMO = VIEW_TYPE_QUICK_MEMO;
