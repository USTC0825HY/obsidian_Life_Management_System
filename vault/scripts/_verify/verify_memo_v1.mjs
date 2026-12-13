import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module, { createRequire } from "node:module";

const ROOT = process.cwd();

function readRel(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

// ---------------------------------------------------------------------------
// 1. JSON, JS Compilation & CSS Brace Balance Checks
// ---------------------------------------------------------------------------
console.log("[1/4] Checking JSON configs, CSS braces, and JS syntax...");

const quickadd = JSON.parse(readRel(".obsidian/plugins/quickadd/data.json"));
const qaChoice = (quickadd.choices || []).find(c => c.id === "qa-open-memo-workbench");
assert.ok(qaChoice, "QuickAdd choice qa-open-memo-workbench should exist");
assert.equal(qaChoice.macro?.commands?.[0]?.path, "scripts/open_memo_workbench.js");

const hotkeys = JSON.parse(readRel(".obsidian/hotkeys.json"));
assert.deepEqual(hotkeys["quickadd:choice:qa-open-memo-workbench"], [
  { modifiers: ["Ctrl", "Alt"], key: "M" }
]);

// Compile all .js under scripts/
function walkJs(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkJs(full));
    else if (entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}
const jsFiles = walkJs(path.join(ROOT, "scripts"));
assert.ok(jsFiles.length > 0, "Should find scripts/*.js files");
for (const file of jsFiles) {
  const src = fs.readFileSync(file, "utf8");
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  if (rel === "scripts/diary-memo/data.js") {
    new Function("app", src);
  } else if (rel === "scripts/diary-memo/render.js") {
    new Function("dv", "input", "memoApi", src);
  } else if (rel === "scripts/diary-memo/view.js") {
    new Function("dv", "input", src);
  } else if (rel === "scripts/open_memo_workbench.js") {
    const mod = { exports: {} };
    new Function("module", "exports", src)(mod, mod.exports);
    assert.equal(typeof mod.exports, "function", "QuickAdd script must export a function");
  } else if (src.includes("module.exports")) {
    new Function("module", "exports", src);
  } else {
    new Function("dv", "input", `return async () => {\n${src}\n};`);
  }
}

// Check CSS brace balance (ignoring comments and strings)
function countBraceBalance(css) {
  const cleaned = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, "''");
  let depth = 0;
  for (const ch of cleaned) {
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
    assert.ok(depth >= 0, "CSS closing brace without matching opening brace");
  }
  assert.equal(depth, 0, "CSS braces should be balanced");
}
countBraceBalance(readRel("scripts/diary-memo/view.css"));
countBraceBalance(readRel(".obsidian/snippets/diary-dashboard-v2.css"));

// Verify workbench note + templates exist
const workbenchMd = readRel("00_Inbox_收集箱/个人随记/00_随心记工作台.md");
assert.ok(workbenchMd.includes('dv.view("scripts/diary-memo"'), "Workbench should mount scripts/diary-memo");
const isLiveVault = fs.existsSync(path.join(ROOT, ".obsidian/plugins/remotely-save"));
if (isLiveVault) {
  const syncGuideMd = readRel("00_Inbox_收集箱/个人随记/01_双端同步最佳方案与配置指南.md");
  assert.ok(syncGuideMd.includes("Remotely Save") && syncGuideMd.includes(".stignore"));
}
const cardTpl = readRel("模板/随心记卡片模板.md");
assert.ok(cardTpl.includes("{{body}}") && cardTpl.includes("{{source}}"));
const draftTpl = readRel("模板/作品孵化模板.md");
assert.ok(draftTpl.includes("{{cssclasses}}") && draftTpl.includes("{{sections}}"));

console.log("  -> Configs, JS syntax, CSS braces, and templates verified.");

// ---------------------------------------------------------------------------
// 2. Virtual Vault & Mock Obsidian App / DOM
// ---------------------------------------------------------------------------
class MockDocument {
  constructor() {
    this.activeElement = null;
  }
  createElement(tag) {
    return new MockElement(tag, this);
  }
  createTextNode(text) {
    return new MockTextNode(text, this);
  }
}

class MockTextNode {
  constructor(text, ownerDocument) {
    this.nodeType = 3;
    this.textContent = String(text ?? "");
    this.ownerDocument = ownerDocument;
    this.parentNode = null;
    this.isConnected = false;
  }
}

class MockElement {
  constructor(tag, ownerDocument) {
    this.tagName = String(tag || "div").toUpperCase();
    this.ownerDocument = ownerDocument;
    this.children = [];
    this.parentNode = null;
    this._text = "";
    this.className = "";
    this.dataset = {};
    this.style = {};
    this.listeners = new Map();
    this.value = "";
    this.checked = false;
    this.disabled = false;
    this.type = "";
    this.href = "";
    this.target = "";
    this.rel = "";
    this.title = "";
    this.placeholder = "";
    this.isConnected = true;
  }
  get textContent() {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map(c => c.textContent).join("");
  }
  set textContent(v) {
    this._text = String(v ?? "");
    this.children = [];
  }
  set innerHTML(v) {
    this._text = String(v ?? "");
    this.children = [];
  }
  appendChild(child) {
    child.parentNode = this;
    child.isConnected = this.isConnected;
    this.children.push(child);
    return child;
  }
  replaceChildren(...nodes) {
    this.children = [];
    this._text = "";
    for (const n of nodes) this.appendChild(n);
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  async dispatch(type, extra = {}) {
    const evt = {
      type,
      target: this,
      preventDefault() {},
      stopPropagation() {},
      ...extra
    };
    for (const fn of this.listeners.get(type) || []) {
      await fn(evt);
    }
  }
  focus() {
    this.ownerDocument.activeElement = this;
  }
  findAll(predicate, out = []) {
    if (predicate(this)) out.push(this);
    for (const c of this.children) {
      if (c instanceof MockElement) c.findAll(predicate, out);
    }
    return out;
  }
  findOne(predicate) {
    return this.findAll(predicate)[0] || null;
  }
}

function createVirtualApp(initialFiles = {}) {
  const files = new Map();
  const folders = new Set(["", "00_Inbox_收集箱", "00_Inbox_收集箱/个人随记", "00_Inbox_收集箱/个人随记/随心记流"]);

  function addDirs(filePath) {
    const parts = filePath.split("/");
    parts.pop();
    let acc = "";
    for (const p of parts) {
      acc = acc ? `${acc}/${p}` : p;
      folders.add(acc);
    }
  }

  function makeTFile(p) {
    const name = p.split("/").pop();
    const basename = name.replace(/\.md$/i, "");
    const parentPath = p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";
    return {
      path: p,
      name,
      basename,
      extension: name.includes(".") ? name.split(".").pop() : "",
      parent: { path: parentPath },
      stat: { mtime: 1700000000000, size: Buffer.byteLength(files.get(p) || "", "utf8") }
    };
  }

  for (const [p, content] of Object.entries(initialFiles)) {
    addDirs(p);
    files.set(p, content);
  }

  const openedFiles = [];
  const vault = {
    getAbstractFileByPath(p) {
      const norm = String(p || "").replace(/^\/+/, "");
      if (files.has(norm)) return makeTFile(norm);
      if (folders.has(norm)) {
        const children = [];
        for (const fp of files.keys()) {
          const parent = fp.includes("/") ? fp.slice(0, fp.lastIndexOf("/")) : "";
          if (parent === norm) children.push(makeTFile(fp));
        }
        return { path: norm, children };
      }
      return null;
    },
    getMarkdownFiles() {
      return [...files.keys()].filter(k => k.endsWith(".md")).map(makeTFile);
    },
    async read(file) {
      if (!files.has(file.path)) throw new Error("Missing file: " + file.path);
      return files.get(file.path);
    },
    async cachedRead(file) {
      return this.read(file);
    },
    async create(p, content) {
      addDirs(p);
      files.set(p, content);
      return makeTFile(p);
    },
    async createFolder(p) {
      folders.add(p);
    },
    async modify(file, content) {
      files.set(file.path, content);
    },
    async process(file, fn) {
      const next = fn(files.get(file.path) ?? "");
      files.set(file.path, next);
      return next;
    },
    adapter: {
      async stat(p) {
        return files.has(p) ? { mtime: 1700000000000, size: Buffer.byteLength(files.get(p) || "", "utf8") } : null;
      },
      async read(p) {
        return files.get(p) ?? "";
      }
    }
  };

  return {
    app: {
      vault,
      metadataCache: { getFileCache: () => null },
      workspace: {
        getLeaf() {
          return {
            async openFile(f) { openedFiles.push(f.path); }
          };
        },
        openLinkText(link) {
          openedFiles.push(link);
        }
      }
    },
    files,
    openedFiles
  };
}

// ---------------------------------------------------------------------------
// 3. Test scripts/diary-memo/data.js full CRUD & promotion/assembly pipeline
// ---------------------------------------------------------------------------
console.log("[2/4] Testing data.js lifecycle, parser, promotion, and draft assembly...");

const seedApp = createVirtualApp({
  "模板/随心记卡片模板.md": cardTpl,
  "模板/作品孵化模板.md": draftTpl,
  "02_成长与创作/05_永久笔记/既有思考笔记.md": "# 既有思考笔记\n\n既有正文。\n"
});

const dataSrc = readRel("scripts/diary-memo/data.js");
const memoApi = new Function("app", dataSrc)(seedApp.app);

// 3a. smartNormalizeInput (长链接AI recorder card + r.qq.com URL pairing)
const norm1 = memoApi.smartNormalizeInput(
  "会议录音整理\nhttps://example.com/voicerecorder?demo=one"
);
assert.equal(norm1, "[会议录音整理](https://example.com/voicerecorder?demo=one)");

const norm2 = memoApi.smartNormalizeInput("第一行灵感\nhttps://example.com/a\n第二行补充");
assert.ok(norm2.includes("https://example.com/a"), "Non-paired multi-line should remain intact");

// 3b. addMemo & parseStreamMarkdown
const m1 = await memoApi.addMemo({
  content: "先把模糊的地方列出来，再用最小实验验证。",
  tags: ["工作", "#灵感", "工作"],
  now: new Date(2026, 11, 8, 9, 15, 30)
});
assert.equal(m1.filePath, "00_Inbox_收集箱/个人随记/随心记流/2026-12.md");
assert.equal(m1.status, "inbox");
assert.deepEqual(m1.tags, ["工作", "灵感"]);

const m2 = await memoApi.addMemo({
  content: "示例条目 录音纪要\nhttps://example.com/voicerecorder?demo=two",
  tags: ["工作"],
  now: new Date(2026, 11, 8, 10, 5, 0)
});
assert.ok(m2.content.startsWith("[示例条目 录音纪要](https://example.com/"));

let all = await memoApi.listMemos();
assert.equal(all.length, 2);

// 3c. appendThread transitions inbox -> growing
await memoApi.appendThread(m1, "在周会前先检查投影仪能否显示文稿。", new Date(2026, 11, 8, 11, 0, 0));
all = await memoApi.listMemos();
const m1AfterThread = all.find(x => x.id === m1.id);
assert.equal(m1AfterThread.status, "growing");
assert.equal(m1AfterThread.threads.length, 1);
assert.equal(m1AfterThread.threads[0].time, "11:00");

// 3d. updateMemo & setMemoStatus
await memoApi.updateMemo(m1AfterThread, {
  content: "先把模糊的地方列出来，再用最小实验验证（修订版）。",
  tags: ["工作", "思考"]
});
await memoApi.setMemoStatus(m1AfterThread, "inbox");
all = await memoApi.listMemos();
const m1Edited = all.find(x => x.id === m1.id);
assert.equal(m1Edited.status, "inbox");
assert.ok(m1Edited.content.includes("修订版"));
assert.deepEqual(m1Edited.tags, ["工作", "思考"]);

// 3e. promoteToNewNote (uses 模板/随心记卡片模板.md + backlink + archive)
const promotedFile = await memoApi.promoteToNewNote(m1Edited, {
  title: "最小实验消模糊原则",
  targetId: "evergreen",
  markArchived: true
});
assert.ok(promotedFile.path.startsWith("02_成长与创作/05_永久笔记/"));
const promotedContent = seedApp.files.get(promotedFile.path);
assert.ok(promotedContent.includes("最小实验消模糊原则"));
assert.ok(promotedContent.includes("2026-12-08 09:15"));
assert.ok(promotedContent.includes("在周会前"));
all = await memoApi.listMemos();
const m1Promoted = all.find(x => x.id === m1.id);
assert.equal(m1Promoted.status, "archived");
assert.ok(m1Promoted.links.some(l => l.kind === "已升格" && l.targetText.includes("[[")));

// 3f. appendToExistingNote & searchVaultMarkdownFiles
const hits = memoApi.searchVaultMarkdownFiles("既有思考");
assert.ok(hits.some(h => h.path.endsWith("既有思考笔记.md")));
await memoApi.appendToExistingNote(m2, "02_成长与创作/05_永久笔记/既有思考笔记.md", {
  markArchived: false
});
const existingBody = seedApp.files.get("02_成长与创作/05_永久笔记/既有思考笔记.md");
assert.ok(existingBody.includes("随心记沉淀") && existingBody.includes("示例条目 录音纪要"));
all = await memoApi.listMemos();
const m2Appended = all.find(x => x.id === m2.id);
assert.equal(m2Appended.status, "growing");
assert.ok(m2Appended.links.some(l => l.kind === "已归档"));

// 3g. assembleDraftFromMemos (uses 模板/作品孵化模板.md + article-note + links)
const draftFile = await memoApi.assembleDraftFromMemos([m1Promoted, m2Appended], {
  title: "从随手记到方法论的试验草稿",
  targetId: "article",
  markArchived: false
});
const draftContent = seedApp.files.get(draftFile.path);
assert.ok(draftContent.includes('cssclasses: ["article-note"]') || draftContent.includes("article-note"));
assert.ok(draftContent.includes("## 3 聚合原始灵感片段"));
assert.ok(draftContent.includes("最小实验消模糊原则") || draftContent.includes("修订版"));
all = await memoApi.listMemos();
assert.ok(all.find(x => x.id === m2.id).links.some(l => l.kind === "已拼装"));

// 3h. deleteMemo
const mTemp = await memoApi.addMemo({ content: "待删除测试条目", tags: ["随笔"] });
await memoApi.deleteMemo(mTemp);
all = await memoApi.listMemos();
assert.ok(!all.some(x => x.id === mTemp.id));

console.log("  -> All data.js CRUD, 长链接, promotion, append, search, and assembly checks passed.");

// ---------------------------------------------------------------------------
// 4. Test scripts/diary-memo/view.js + render.js full UI mount & interactions
// ---------------------------------------------------------------------------
console.log("[3/4] Testing view.js + render.js DOM rendering and user interactions...");

const uiApp = createVirtualApp({
  "00_Inbox_收集箱/个人随记/00_随心记工作台.md": workbenchMd,
  "scripts/diary-memo/data.js": dataSrc,
  "scripts/diary-memo/render.js": readRel("scripts/diary-memo/render.js"),
  "模板/随心记卡片模板.md": cardTpl,
  "模板/作品孵化模板.md": draftTpl,
  "00_Inbox_收集箱/个人随记/随心记流/2026-12.md": seedApp.files.get("00_Inbox_收集箱/个人随记/随心记流/2026-12.md")
});

// Verify QuickAdd UserScript open_memo_workbench.js runs and opens workbench cleanly
{
  const mod = { exports: {} };
  new Function("module", "exports", readRel("scripts/open_memo_workbench.js"))(mod, mod.exports);
  await mod.exports({ app: uiApp.app });
  assert.ok(uiApp.openedFiles.includes("00_Inbox_收集箱/个人随记/00_随心记工作台.md"), "Ctrl+Alt+M macro should open workbench");
}

const doc = new MockDocument();
const container = new MockElement("div", doc);
const dvMock = {
  app: uiApp.app,
  container
};

await new Function("dv", "input", readRel("scripts/diary-memo/view.js"))(dvMock, {});

// Composer form + submit interaction
const form = container.findOne(n => n.tagName === "FORM" && n.className === "dm-composer");
assert.ok(form, "Composer form should render");
const textarea = form.findOne(n => n.tagName === "TEXTAREA");
assert.ok(textarea, "Composer textarea should render");

// Toggle #深度思考 tag chip then submit new memo
const tagBtn = form.findAll(n => n.tagName === "BUTTON" && n.textContent === "#深度思考")[0];
assert.ok(tagBtn, "Preset #深度思考 tag chip should exist");
await tagBtn.dispatch("click");

const activeForm = container.findOne(n => n.tagName === "FORM" && n.className === "dm-composer");
const activeTa = activeForm.findOne(n => n.tagName === "TEXTAREA");
activeTa.value = "在界面里测试一条新的随手闪念。";
await activeTa.dispatch("input");
await activeForm.dispatch("submit");

// Verify new memo appears in rendered cards
const cards = container.findAll(n => n.tagName === "ARTICLE" && n.className.includes("dm-card"));
assert.ok(cards.length >= 2, "Unarchived stream should display newly added memo and prior growing memo");
assert.ok(container.textContent.includes("在界面里测试一条新的随手闪念。"));

// Verify multi-select assemble mode toggle works cleanly
const asmBtn = container.findAll(n => n.tagName === "BUTTON" && n.textContent.includes("整理成文章"))[0];
assert.ok(asmBtn, "Assemble mode toggle button should exist");
await asmBtn.dispatch("click");
assert.ok(container.findOne(n => n.tagName === "FORM" && n.className === "dm-assemble-box"), "Assemble box should appear");

console.log("[4/5] All memo workbench DOM and workflow assertions passed!");

// ---------------------------------------------------------------------------
// 5. Test .obsidian/plugins/quick-memo native plugin (Ribbon + View + Modal)
// ---------------------------------------------------------------------------
console.log("[5/5] Testing .obsidian/plugins/quick-memo plugin lifecycle, view, and modal...");

const qmManifest = JSON.parse(readRel(".obsidian/plugins/quick-memo/manifest.json"));
assert.equal(qmManifest.id, "quick-memo");
assert.equal(qmManifest.name, "Here·Yonder Memo");
assert.equal(qmManifest.author, "Here & Yonder");
assert.equal(qmManifest.isDesktopOnly, false);

const qmData = JSON.parse(readRel(".obsidian/plugins/quick-memo/data.json"));
assert.equal(qmData.ribbonAction, "tab");

const commPlugins = JSON.parse(readRel(".obsidian/community-plugins.json"));
assert.ok(commPlugins.includes("quick-memo"), "quick-memo should be enabled in community-plugins.json");

countBraceBalance(readRel(".obsidian/plugins/quick-memo/styles.css"));

// Augment MockElement with Obsidian DOM helper methods
Object.assign(MockElement.prototype, {
  empty() { this.replaceChildren(); },
  addClass(cls) { this.className = this.className ? `${this.className} ${cls}` : cls; },
  setAttribute(k, v) { this[k] = v; },
  createEl(tag, opts = {}) {
    const el = this.ownerDocument.createElement(tag);
    if (opts.cls) el.className = opts.cls;
    if (opts.text) el.textContent = opts.text;
    if (opts.attr) {
      for (const [k, v] of Object.entries(opts.attr)) el[k] = v;
    }
    this.appendChild(el);
    return el;
  },
  createDiv(opts = {}) { return this.createEl("div", opts); },
  createSpan(opts = {}) { return this.createEl("span", opts); },
  contains(node) {
    if (node === this) return true;
    return this.children.some(c => (c instanceof MockElement ? c.contains(node) : c === node));
  },
  querySelector(selector) {
    const parts = selector.split(".");
    const tag = parts[0] ? parts[0].toUpperCase() : "";
    const cls = parts[1] || "";
    return this.findOne(n => (!tag || n.tagName === tag) && (!cls || n.className.split(/\s+/).includes(cls)));
  }
});

// Load quick-memo plugin via mocked obsidian module
const req = createRequire(import.meta.url);
const ribbonCalls = [];
const commandCalls = [];
const viewFactories = {};
const workspaceEvents = new Map();
const revealedLeaves = [];

class FakePlugin {
  constructor(app, manifest) { this.app = app; this.manifest = manifest; }
  addRibbonIcon(icon, title, cb) { ribbonCalls.push({ icon, title, cb }); return {}; }
  addCommand(cmd) { commandCalls.push(cmd); }
  registerView(type, factory) { viewFactories[type] = factory; }
  addSettingTab() {}
  async loadData() { return qmData; }
  async saveData() {}
}
class FakeItemView {
  constructor(leaf) { this.leaf = leaf; this.app = leaf.app; this.contentEl = new MockElement("div", new MockDocument()); }
  registerEvent() {}
}
class FakeModal {
  constructor(app) { this.app = app; this.contentEl = new MockElement("div", new MockDocument()); }
  open() { this.onOpen(); }
  close() { this.onClose(); }
}

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "obsidian") {
    return {
      Plugin: FakePlugin,
      ItemView: FakeItemView,
      Modal: FakeModal,
      PluginSettingTab: class {},
      Notice: class {},
      Setting: class {}
    };
  }
  return origLoad.apply(this, arguments);
};

let QuickMemoPlugin;
try {
  QuickMemoPlugin = req(path.join(ROOT, ".obsidian/plugins/quick-memo/main.js"));
} finally {
  Module._load = origLoad;
}

const leaves = [];
const rootSplit = {};
const leftSplit = {};
const rightSplit = {};

function createLeaf(split) {
  const leaf = {
    app: uiApp.app,
    view: null,
    getRoot() { return split; },
    async setViewState(st) {
      const factory = viewFactories[st.type];
      leaf.view = factory(leaf);
      await leaf.view.onOpen();
    },
    async openFile(f) { uiApp.openedFiles.push(f.path); }
  };
  leaves.push(leaf);
  return leaf;
}

uiApp.app.vault.on = () => ({});
uiApp.app.workspace.on = (ev, cb) => {
  if (!workspaceEvents.has(ev)) workspaceEvents.set(ev, []);
  workspaceEvents.get(ev).push(cb);
  return {};
};
uiApp.app.workspace.trigger = ev => {
  for (const cb of workspaceEvents.get(ev) || []) cb();
};
uiApp.app.workspace.rootSplit = rootSplit;
uiApp.app.workspace.leftSplit = leftSplit;
uiApp.app.workspace.rightSplit = rightSplit;
uiApp.app.workspace.getLeavesOfType = type => leaves.filter(l => l.view?.getViewType?.() === type);
uiApp.app.workspace.getLeftLeaf = () => createLeaf(leftSplit);
uiApp.app.workspace.getRightLeaf = () => createLeaf(rightSplit);
uiApp.app.workspace.getLeaf = () => createLeaf(rootSplit);
uiApp.app.workspace.revealLeaf = l => revealedLeaves.push(l);

const plugin = new QuickMemoPlugin(uiApp.app, qmManifest);
await plugin.onload();

assert.equal(ribbonCalls.length, 1, "Should register left ribbon button");
assert.equal(ribbonCalls[0].icon, "feather");
assert.equal(ribbonCalls[0].title, "随心记");
assert.deepEqual(Object.fromEntries(commandCalls.map(c => [c.id, c.name])), {
  "open-quick-memo-default":"打开随心记", "open-quick-memo-tab":"在主窗口标签页打开",
  "open-quick-memo-right":"在右侧栏打开", "open-quick-memo-left":"在左侧栏打开",
  "open-quick-memo-capture":"快速记录", "open-quick-memo-stream":"打开本月随心记"
});
assert.equal(commandCalls.length, 6, "Should register 6 workspace commands");

// Click left ribbon button -> opens QuickMemoView in main tab
await ribbonCalls[0].cb();
assert.equal(leaves.length, 1);
assert.equal(leaves[0].view.getViewType(), "quick-memo-workbench");
assert.equal(leaves[0].view.getDisplayText(), "Here·Yonder Memo");
assert.equal(leaves[0].view.contentEl.findOne(n => n.className === "qm-topbar-name").textContent, "随心记");

// Open QuickCaptureModal and save a 长链接memo
await plugin.openQuickCaptureModal();
const { QuickCaptureModal } = QuickMemoPlugin;
const { memoApi: modalApi } = await plugin.loadWorkbenchScripts();
const modal = new QuickCaptureModal(uiApp.app, plugin, modalApi);
modal.open();
assert.ok(modal.contentEl.textContent.includes("快速记录"));
const mTa = modal.contentEl.findOne(n => n.tagName === "TEXTAREA");
mTa.value = "左边栏插件弹窗记录的一条随笔";
const saveBtn = modal.contentEl.findAll(n => n.tagName === "BUTTON" && n.textContent.includes("保存随心记"))[0];
assert.ok(saveBtn, "Modal save button should exist");
await saveBtn.dispatch("click");

const afterModal = await modalApi.listMemos();
assert.ok(afterModal.some(x => x.content.includes("左边栏插件弹窗记录的一条随笔")), "Modal save should persist to stream");

// Also verify opening left sidebar leaf directly
await plugin.openWorkbenchView("left");
assert.ok(leaves.some(l => l.getRoot() === leftSplit), "Should support docking inside left sidebar");
assert.equal(leaves.find(l => l.getRoot() === leftSplit).view.getDisplayText(),"随心记");

console.log("[PASS] Here·Yonder Memo plugin Ribbon, Tab, Left Sidebar, and Modal capture all verified!");

// ---------------------------------------------------------------------------
// 6. Test 5-Period Stats (Daily/Weekly/Monthly/Quarterly/Yearly) & Diary Link
// ---------------------------------------------------------------------------
console.log("[6/6] Testing memo 5-period aggregation, diary daily linkage, and home stats bar...");

assert.equal(memoApi.periodKey("2026-12-08", "daily"), "2026-12-08");
assert.equal(memoApi.periodKey("2026-12-08", "weekly"), "2026-W50");
assert.equal(memoApi.periodKey("2026-12-08", "monthly"), "2026-12");
assert.equal(memoApi.periodKey("2026-12-08", "quarterly"), "2026-Q4");
assert.equal(memoApi.periodKey("2026-12-08", "yearly"), "2026");

const qRange = memoApi.periodRange("quarterly", "2026-Q4");
assert.equal(qRange.start, "2026-10-01");
assert.equal(qRange.end, "2026-12-31");
assert.equal(qRange.diaryPath, "日记/季记/2026-Q4.md");

const wRange50 = memoApi.periodRange("weekly", "2026-W50");
assert.equal(wRange50.start, "2026-12-07");
assert.equal(wRange50.end, "2026-12-13");

const allStats = memoApi.summarizeAllPeriods(await memoApi.listMemos(), "2026-12-08");
assert.equal(allStats.daily.total, 2);
assert.equal(allStats.weekly.total, 2);
assert.equal(allStats.monthly.total, 2);
assert.equal(allStats.quarterly.total, 2);
assert.equal(allStats.yearly.total, 2);
assert.equal(allStats.daily.threadsCount, 1);
assert.equal(allStats.daily.promotedCount, 2);

// Verify workbench period strip filter & card date button render
const strip = container.findOne(n => n.className === "dm-period-strip");
assert.ok(strip, "Workbench should render 日/周/月/季/年 period strip");
assert.ok(strip.textContent.includes("本周") && strip.textContent.includes("本季") && strip.textContent.includes("本年"));
const dateBtn = container.findOne(n => n.tagName === "BUTTON" && n.className === "dm-card-date-btn");
assert.ok(dateBtn, "Memo card should render clickable diary date button");

// Verify daily diary modules view embeds今日随心记 box and supports inline capture
const dailyPath = "日记/日记/2026-12-08.md";
const planApp = createVirtualApp({
  [dailyPath]: readRel("模板/日记模板.md").replace(/\{\{date:YYYY-MM-DD\}\}/g, "2026-12-08"),
  "scripts/diary-plan/data.js": readRel("scripts/diary-plan/data.js"),
  "scripts/diary-tasks/data.js": readRel("scripts/diary-tasks/data.js"),
  "scripts/diary-memo/data.js": dataSrc,
  "模板/周记模板.md": readRel("模板/周记模板.md"),
  "模板/月记模板.md": readRel("模板/月记模板.md"),
  "模板/季记模板.md": readRel("模板/季记模板.md"),
  "模板/年记模板.md": readRel("模板/年记模板.md"),
  "00_Inbox_收集箱/个人随记/随心记流/2026-12.md": seedApp.files.get("00_Inbox_收集箱/个人随记/随心记流/2026-12.md")
});
const planDoc = new MockDocument();
const planMount = new MockElement("div", planDoc);
const planApi = new Function("app", readRel("scripts/diary-plan/data.js"))(planApp.app);
const planDv = {
  app: planApp.app,
  container: planMount,
  currentFilePath: dailyPath,
  current: () => ({ file: { name: "2026-12-08", path: dailyPath } }),
  view: async () => {},
  paragraph: () => {}
};
await new Function("dv", "input", "api", readRel("scripts/diary-plan/render.js"))(planDv, { view: "modules", date: "2026-12-08" }, planApi);
const dailyMemoBox = planMount.findOne(n => n.className === "dm-diary-daily-box");
assert.ok(dailyMemoBox, "Daily diary modules view should embed today's quick-memo box");
const qForm = dailyMemoBox.findOne(n => n.tagName === "FORM" && n.className === "dm-diary-quick-form");
const qIn = qForm.findOne(n => n.tagName === "INPUT");
qIn.value = "在今日日记底部顺手写的一条灵感";
await qForm.dispatch("submit");
assert.ok(planApp.files.get("00_Inbox_收集箱/个人随记/随心记流/2026-12.md").includes("在今日日记底部顺手写的一条灵感"));

// Verify diary home bar executes cleanly
const homeMount = new MockElement("div", new MockDocument());
const homeDv = { app: planApp.app, container: homeMount };
await new Function("dv", "input", "app", `return (async () => {\n${readRel("scripts/diary-plan/home.js")}\n})();`)(homeDv, { date: "2026-12-08" }, planApp.app);
assert.ok(homeMount.findOne(n => n.className === "diary-home-memo-bar"), "Home hub should render 随心记全周期 bar");

// Verify open-source ZIP artifact exists in live workspace
if (isLiveVault) {
  for (const edition of ["空白起步版", "示例体验版"]) {
    const bundle = path.join(ROOT, "00_Inbox_收集箱/分享包/Here-and-Yonder_" + edition + "_v1.0.zip");
    assert.ok(fs.existsSync(bundle) && fs.statSync(bundle).size > 50000, "Missing local package " + edition);
  }
}

console.log("[PASS] All 5-period stats, daily/home integration, and open-source bundle checks passed!");
