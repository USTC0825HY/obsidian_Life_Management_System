import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);

// 1. Verify persistent diary-config.json schema
const cfgPath = path.join(ROOT, "日记/配置/diary-config.json");
assert.ok(fs.existsSync(cfgPath), "日记/配置/diary-config.json must exist");
const rawCfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
assert.ok(Array.isArray(rawCfg.taskDomains) && rawCfg.taskDomains.length >= 5, "Config must contain taskDomains");
assert.ok(Array.isArray(rawCfg.memoPresetTags) && rawCfg.memoPresetTags.length >= 1, "Config must contain memoPresetTags");
assert.ok(Array.isArray(rawCfg.promoteTargets) && rawCfg.promoteTargets.length >= 1, "Config must contain promoteTargets");
assert.ok(Array.isArray(rawCfg.customModules), "Config must contain customModules array");
console.log("OK diary-config.json schema verified.");

// 2. Build full in-memory Vault & Obsidian DOM mock
class MockElement {
  constructor(tag, doc) {
    this.tagName = String(tag || "div").toUpperCase();
    this.ownerDocument = doc;
    this.className = "";
    this.textContent = "";
    this.innerHTML = "";
    this.children = [];
    this.dataset = {};
    this.attributes = {};
    this.listeners = {};
    this.style = {};
    this.value = "";
    this.checked = false;
    this.disabled = false;
    this.type = "";
    this.placeholder = "";
    this.title = "";
    this.parentElement = null;
    this.parentNode = null;
    this.isConnected = true;
    this.classList = {
      add: (...cls) => {
        this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...cls])].join(" ");
      },
      remove: (...cls) => {
        this.className = this.className.split(/\s+/).filter(c => c && !cls.includes(c)).join(" ");
      },
      toggle: (cls, force) => {
        const list = this.className.split(/\s+/).filter(Boolean);
        const has = list.includes(cls);
        const next = force === undefined ? !has : Boolean(force);
        if (next && !has) list.push(cls);
        if (!next && has) list.splice(list.indexOf(cls), 1);
        this.className = list.join(" ");
        return next;
      }
    };
  }
  appendChild(child) {
    child.parentElement = this;
    child.parentNode = this;
    child.isConnected = this.isConnected;
    this.children.push(child);
    return child;
  }
  replaceChildren(...nodes) {
    this.children = [];
    for (const n of nodes) this.appendChild(n);
  }
  empty() { this.children = []; this.textContent = ""; this.innerHTML = ""; }
  addClass(c) { this.classList.add(c); }
  createEl(tag, opts = {}) {
    const el = new MockElement(tag, this.ownerDocument);
    if (opts.text) el.textContent = opts.text;
    if (opts.cls) el.className = opts.cls;
    if (opts.attr) for (const [k, v] of Object.entries(opts.attr)) el.setAttribute(k, v);
    this.appendChild(el);
    return el;
  }
  createDiv(opts = {}) { return this.createEl("div", opts); }
  createSpan(opts = {}) { return this.createEl("span", opts); }
  setAttribute(k, v) { this.attributes[k] = v; }
  addEventListener(ev, fn) { (this.listeners[ev] ??= []).push(fn); }
  focus() {}
  setSelectionRange() {}
  closest() { return null; }
  querySelector() { return null; }
  findAll(predicate, out = []) {
    if (predicate(this)) out.push(this);
    for (const c of this.children) {
      if (c && typeof c.findAll === "function") c.findAll(predicate, out);
    }
    return out;
  }
}

const mockDoc = {
  activeElement: null,
  createElement: tag => new MockElement(tag, mockDoc),
  createTextNode: txt => ({ nodeType: 3, textContent: String(txt ?? "") })
};
globalThis.window = {
  moment: () => ({ format: fmt => fmt === "YYYY-MM-DD" ? "2026-12-09" : "20261209140000" }),
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => {}
};
globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };

const memFiles = new Map();
function seedDir(relDir) {
  const abs = path.join(ROOT, relDir);
  if (!fs.existsSync(abs)) return;
  for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = `${relDir}/${ent.name}`;
    if (ent.isDirectory()) seedDir(rel);
    else memFiles.set(rel, {
      path: rel,
      name: ent.name,
      basename: ent.name.replace(/\.md$/i, ""),
      content: fs.readFileSync(path.join(ROOT, rel), "utf8"),
      stat: { mtime: Date.now(), size: fs.statSync(path.join(ROOT, rel)).size }
    });
  }
}
seedDir("scripts");
seedDir("模板");
seedDir("日记/配置");
seedDir("日记/日记");
seedDir("日记/周记");
seedDir("日记/模块");

let tick = 100;
const mockApp = {
  metadataCache: { getFileCache: () => null },
  workspace: {
    getLeaf: () => ({ openFile: async () => {} }),
    on: () => ({}),
    trigger: () => {}
  },
  vault: {
    getAbstractFileByPath(p) {
      if (memFiles.has(p)) {
        const f = memFiles.get(p);
        return { path: f.path, name: f.name, basename: f.basename, stat: f.stat };
      }
      const prefix = p + "/";
      const children = [];
      for (const [k, f] of memFiles.entries()) {
        if (k.startsWith(prefix) && !k.slice(prefix.length).includes("/")) {
          children.push({ path: f.path, name: f.name, basename: f.basename, stat: f.stat });
        }
      }
      if (children.length || [...memFiles.keys()].some(k => k.startsWith(prefix))) {
        return { path: p, children };
      }
      return null;
    },
    getMarkdownFiles() {
      return [...memFiles.values()].filter(f => f.path.endsWith(".md")).map(f => ({
        path: f.path,
        name: f.name,
        basename: f.basename,
        stat: f.stat,
        parent: { path: f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/")) : "" }
      }));
    },
    getAllLoadedFiles() {
      return this.getMarkdownFiles();
    },
    async read(file) { return memFiles.get(file.path)?.content ?? ""; },
    async cachedRead(file) { return memFiles.get(file.path)?.content ?? ""; },
    async createFolder() {},
    async create(p, content) {
      assert.ok(!memFiles.has(p), `File already exists: ${p}`);
      const entry = {
        path: p,
        name: path.posix.basename(p),
        basename: path.posix.basename(p, ".md"),
        content,
        stat: { mtime: Date.now() + (++tick), size: content.length }
      };
      memFiles.set(p, entry);
      return { path: entry.path, name: entry.name, basename: entry.basename, stat: entry.stat };
    },
    async process(file, fn) {
      const entry = memFiles.get(file.path);
      assert.ok(entry, `Missing file in mem: ${file.path}`);
      entry.content = fn(entry.content);
      entry.stat = { mtime: Date.now() + (++tick), size: entry.content.length };
      return entry.content;
    },
    adapter: { async stat() { return null; }, async read() { return ""; } }
  }
};

// 3. Shared Config CRUD & Persistence Verification
const planApi = new Function("app", memFiles.get("scripts/diary-plan/data.js").content)(mockApp);
await planApi.ensureSharedConfig();
const cfgApi = planApi.sharedConfig();
assert.ok(cfgApi, "sharedConfig API must load cleanly");

await cfgApi.addSubtype("life", "obsidian开发");
await cfgApi.renameSubtype("life", "obsidian开发", "Obsidian深度开发");
await cfgApi.upsertDomain({ label: "工作测试", tone: "work", subtypes: ["整理资料", "会议准备"] });
await cfgApi.addMemoPresetTag("准备周会");
await cfgApi.renameMemoPresetTag("准备周会", "准备例会");
await cfgApi.removeMemoPresetTag("准备例会");
await cfgApi.addMemoPresetTag("系统架构");

const savedJson = JSON.parse(memFiles.get("日记/配置/diary-config.json").content);
assert.ok(savedJson.taskDomains.some(d => d.id === "life" && d.subtypes.includes("Obsidian深度开发")), "Subtype rename must persist");
assert.ok(savedJson.taskDomains.some(d => d.label === "工作测试" && d.subtypes.includes("整理资料")), "New domain must persist");
assert.ok(savedJson.memoPresetTags.includes("系统架构") && !savedJson.memoPresetTags.includes("准备例会"), "Memo tag CRUD must persist");
console.log("OK Persistent Tag & Category CRUD saved to 日记/配置/diary-config.json.");

// Clean distributions have no dated notes. Exercise exactly the same assertions
// on the shipped templates in the mock vault; never seed notes on disk.
if (![...memFiles.keys()].some(p=>p.startsWith("日记/日记/")&&p.endsWith(".md"))) {
  await mockApp.vault.create("日记/日记/2026-12-03.md",memFiles.get("模板/日记模板.md").content.replaceAll("{{date:YYYY-MM-DD}}","2026-12-03"));
}
if (![...memFiles.keys()].some(p=>p.startsWith("日记/周记/")&&p.endsWith(".md"))) {
  await mockApp.vault.create("日记/周记/2026-W49.md",memFiles.get("模板/周记模板.md").content.replaceAll("{{date:GGGG}}","2026").replaceAll("{{date:WW}}","49"));
}
// 4. Multi-Tag Insertion & Parsing across Todos, Schedule, Period Goals & Reminder
const dailyFiles = [...memFiles.keys()].filter(k => /^日记\/日记\/\d{4}-\d{2}-\d{2}\.md$/.test(k)).sort();
const weeklyFiles = [...memFiles.keys()].filter(k => /^日记\/周记\/\d{4}-W\d{2}\.md$/.test(k)).sort();
const targetDate = dailyFiles.includes("日记/日记/2026-12-03.md")
  ? "2026-12-03"
  : dailyFiles[0]?.match(/(\d{4}-\d{2}-\d{2})\.md$/)?.[1];
const targetWeekly = weeklyFiles.includes("日记/周记/2026-W49.md")
  ? "日记/周记/2026-W49.md"
  : weeklyFiles[0];
assert.ok(targetDate && targetWeekly, "Must find at least 1 daily and 1 weekly note in vault");

const tasks = await planApi.taskData();
await tasks.addTask(targetDate, {
  title: "完成插件多标签重构",
  tags: [
    { domain: "work", subtype: "报告撰写" },
    { domain: "life", subtype: "Obsidian深度开发" }
  ],
  hashTags: ["系统架构", "高价值"],
  priority: "P1"
});
const dec03 = await tasks.onDate(targetDate);
const multiTask = dec03.find(t => t.label === "完成插件多标签重构");
assert.ok(multiTask, "Multi-tag task must be parsed");
assert.equal(multiTask.tags.length, 2, "Must retain BOTH domain tags");
assert.equal(multiTask.tags[0].domain, "work");
assert.equal(multiTask.tags[0].subtype, "报告撰写");
assert.equal(multiTask.tags[1].domain, "life");
assert.equal(multiTask.tags[1].subtype, "Obsidian深度开发");
assert.deepEqual(multiTask.hashTags, ["系统架构", "高价值"], "Must retain multiple #hashtags");
assert.equal(tasks.hasDomain(multiTask, "work"), true);
assert.equal(tasks.hasDomain(multiTask, "life"), true);
assert.equal(multiTask.work, true);

// Update task keeping multi-tags
await tasks.updateTask(multiTask, {
  status: "partial",
  tags: [...multiTask.tags, { domain: "study", subtype: "技能工具" }],
  hashTags: ["系统架构"]
});
const dec03After = await tasks.onDate(targetDate);
const updatedMulti = dec03After.find(t => t.label === "完成插件多标签重构");
assert.equal(updatedMulti.tags.length, 3, "updateTask must support 3 tags cleanly");
assert.equal(updatedMulti.status, "partial");

// Multi-tag Schedule
await planApi.addScheduleItem(targetDate, "下午", "plan", {
  tags: [
    { domain: "work", subtype: "报告撰写" },
    { domain: "life", subtype: "Obsidian深度开发" }
  ],
  hashTags: ["系统架构"],
  text: "编写联调总结文档"
});
const parsedSched = planApi.parseSchedule(memFiles.get(`日记/日记/${targetDate}.md`).content);
const afternoonLast = parsedSched.map["下午"].plan.at(-1);
assert.equal(afternoonLast.tags.length, 2, "Schedule item must preserve multiple tags");
assert.equal(afternoonLast.tags[1].subtype, "Obsidian深度开发");
assert.deepEqual(afternoonLast.hashTags, ["系统架构"]);
assert.equal(afternoonLast.text, "编写联调总结文档");

// Multi-tag Period Goal
const model = new Function(memFiles.get("scripts/diary-period/model.js").content)();
await model.addNoteGoal(mockApp, targetWeekly, {
  tags: [
    { domain: "work", domainLabel: "工作", subtype: "核心开发" },
    { domain: "life", domainLabel: "生活", subtype: "Obsidian深度开发" }
  ],
  hashTags: ["里程碑"],
  text: "打通全模板多标签体系"
});
const wkGoals = await model.readNoteGoals(mockApp, targetWeekly);
const multiGoal = wkGoals.items.find(g => g.text === "打通全模板多标签体系");
assert.ok(multiGoal && multiGoal.tags.length === 2, "Period goal must retain multi-tags");
assert.deepEqual(multiGoal.hashTags, ["里程碑"]);

// Reminder clean strip test
const reminderModule = { exports: {} };
const fakeObsidian = {
  Plugin: class {}, Modal: class {}, PluginSettingTab: class {}, Setting: class {}, Notice: class {},
  ItemView: class {}
};
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "obsidian") return fakeObsidian;
  return origLoad.call(this, request, parent, isMain);
};
let reminderExports;
try {
  reminderExports = require(path.join(ROOT, ".obsidian/plugins/diary-reminder/main.js"));
} finally {
  Module._load = origLoad;
}
if (reminderExports?.parseDailyTodosStats) {
  const remStats = reminderExports.parseDailyTodosStats(memFiles.get(`日记/日记/${targetDate}.md`).content);
  assert.ok(remStats.pending.some(s => s.includes("完成插件多标签重构") && !s.includes("#系统架构") && !s.includes("[生活")), "Reminder must strip multi-brackets & #hashtags cleanly");
}
console.log("OK Multi-tag Todo, Schedule, Period Goal & Reminder stripping verified.");

// 5. Extensible Custom Diary Modules Verification
await cfgApi.upsertCustomModule({
  name: "办公室巡检",
  tone: "work",
  badge: "工程",
  schemaType: "table",
  columns: ["设备", "状态", "记录"]
});
await cfgApi.upsertCustomModule({
  name: "作息打卡",
  tone: "read",
  badge: "习惯",
  schemaType: "checklist"
});
await planApi.ensureSharedConfig();
assert.ok(planApi.customModuleDef("办公室巡检") && planApi.modules[planApi.customModuleDef("办公室巡检").id] === "办公室巡检");

const officeId = planApi.customModuleDef("办公室巡检").id;
const habitId = planApi.customModuleDef("作息打卡").id;
await planApi.addCustomModuleEntry(targetDate, officeId, ["会议室投影仪", "正常", "连续播放 4 小时正常"]);
await planApi.addCustomModuleEntry(targetDate, habitId, "23:30 前入睡");
let daySummary = await planApi.readDay(targetDate);
assert.equal(daySummary.customModules[officeId].count, 1, "Custom table module must record rows in readDay");
assert.equal(daySummary.customModules[habitId].count, 1, "Custom checklist module must record items in readDay");

// Toggle checklist custom module item to partial -> done
const habitItem = daySummary.customModules[habitId].items[0];
await planApi.toggleCustomModuleItem(targetDate, habitId, habitItem, "partial");
daySummary = await planApi.readDay(targetDate);
assert.equal(daySummary.customModules[habitId].partial, 1, "Custom checklist item must support partial state");

// Render Bento grid and Custom Module detail view cleanly
function makeDv(filePath) {
  return {
    app: mockApp,
    currentFilePath: filePath,
    container: mockDoc.createElement("div"),
    currentFilePath: filePath,
    current: () => ({ file: { path: filePath, name: path.basename(filePath, ".md") } }),
    paragraph: () => {},
    table: () => {}
  };
}
const planViewSrc = memFiles.get("scripts/diary-plan/view.js").content;
await new Function("dv", "input", planViewSrc)(makeDv(`日记/日记/${targetDate}.md`), { view: "modules" });
await new Function("dv", "input", planViewSrc)(makeDv(`日记/模块/办公室巡检/${targetDate} 办公室巡检.md`), { view: "detail" });
console.log("OK Custom Diary Modules (table + 4-state checklist + Bento + detail rendering) verified.");

// 6. Here·Yonder Memo: Thread Edit/Delete Bugfix & Custom Promote Directory/Filename
const memoApi = new Function("app", memFiles.get("scripts/diary-memo/data.js").content)(mockApp);
await memoApi.ensureSharedConfig();
const createdMemo = await memoApi.addMemo({
  content: "随心记测试：验证追记修改与自定义目录升格",
  tags: ["系统架构"]
});
await memoApi.appendThread(createdMemo, "第一条延伸思路（待修改）");
await memoApi.appendThread(createdMemo, "第二条延伸思路（待删除）");

let allMemos = await memoApi.listMemos();
let mCur = allMemos.find(m => m.id === createdMemo.id);
assert.equal(mCur.threads.length, 2);

await memoApi.updateThread(mCur, 0, "第一条延伸思路（已修正 ✓）");
allMemos = await memoApi.listMemos();
mCur = allMemos.find(m => m.id === createdMemo.id);
assert.equal(mCur.threads[0].text, "第一条延伸思路（已修正 ✓）", "updateThread must edit existing ↳ thread in place");

await memoApi.deleteThread(mCur, 1);
allMemos = await memoApi.listMemos();
mCur = allMemos.find(m => m.id === createdMemo.id);
assert.equal(mCur.threads.length, 1, "deleteThread must remove exact thread item");

// Custom target folder & custom filename promotion
const customDir = "02_成长与创作/88_自定义升格目录";
const previewInfo = memoApi.previewPromoteTargetPath(customDir, "自定义笔记文件名");
assert.equal(previewInfo.notePath, `${customDir}/自定义笔记文件名.md`);

const promoted = await memoApi.promoteToNewNote(mCur, {
  title: "自定义笔记文件名",
  customFolder: customDir,
  templatePath: "模板/随心记卡片模板.md",
  markArchived: true
});
assert.equal(promoted.path, `${customDir}/自定义笔记文件名.md`, "Promote must honor customFolder + custom filename");
assert.ok(memFiles.get(promoted.path).content.includes("第一条延伸思路（已修正 ✓）"));

const dirs = memoApi.listVaultFolders("自定义");
assert.ok(dirs.includes(customDir), "listVaultFolders must discover newly created folders");
console.log("OK Here·Yonder Memo thread edit/delete + custom directory/filename promote verified.");

// 7. Full-row Schedule Editor + Auto-growing Textarea UI Regression
const schedDv = makeDv(`日记/日记/${targetDate}.md`);
await new Function("dv", "input", planViewSrc)(schedDv, { view: "schedule" });
const schedAddBtns = schedDv.container.findAll(n => n.tagName === "BUTTON" && n.className.includes("diary-sched-add-btn"));
assert.ok(schedAddBtns.length >= 1, "Schedule view must render + 插入计划 / + 记录推进 buttons");
schedAddBtns[0].listeners.click[0]();
const rowEditors = schedDv.container.findAll(n => n.className.includes("diary-sched-row-editor"));
assert.equal(rowEditors.length, 1, "Opening schedule composer must mount full-row .diary-sched-row-editor inside .diary-schedule-row");
assert.ok(rowEditors[0].parentElement.className.includes("diary-schedule-row"), "Editor dock must be direct child of .diary-schedule-row to span full 2-column width");
const schedTextareas = rowEditors[0].findAll(n => n.tagName === "TEXTAREA" && n.className.includes("diary-sched-textarea"));
assert.equal(schedTextareas.length, 1, "Schedule composer must use auto-growing <textarea class='diary-sched-textarea'>");
const legacyInputsInSched = rowEditors[0].findAll(n => n.tagName === "INPUT" && /\bdiary-sched-input\b/.test(n.className));
assert.equal(legacyInputsInSched.length, 0, "Schedule composer content field must not regress to single-line <input class='diary-sched-input'>");

// Clicking edit keeps list item visible with is-being-edited while opening full-row editor
const schedEditBtns = schedDv.container.findAll(n => n.tagName === "BUTTON" && n.textContent === "✎");
assert.ok(schedEditBtns.length >= 1, "Schedule items must expose ✎ edit button");
schedEditBtns[0].listeners.click[0]();
const editedItems = schedDv.container.findAll(n => n.tagName === "LI" && n.className.includes("is-being-edited"));
assert.equal(editedItems.length, 1, "Active edited item must stay visible with .is-being-edited while full-row editor renders below");
assert.equal(editedItems[0].findAll(n => n.tagName === "TEXTAREA").length, 0, "Composer must NOT mount cramped inside <li>");

// Daily Tasks composer must also use <textarea class='diary-sched-textarea'>
const tasksViewSrc = memFiles.get("scripts/diary-tasks/view.js").content;
const dailyTaskDv = makeDv(`日记/日记/${targetDate}.md`);
await new Function("dv", "input", tasksViewSrc)(dailyTaskDv, { view: "daily" });
const todoTextareas = dailyTaskDv.container.findAll(n => n.tagName === "TEXTAREA" && n.className.includes("diary-sched-textarea"));
assert.ok(todoTextareas.length >= 1, "Daily todo composer must use <textarea class='diary-sched-textarea'>");
console.log("OK Full-row schedule editor + auto-growing <textarea> verified across Schedule and Daily Todos.");

// 8. Anti-Refresh-Jump Configs & Single-Listener Guard
const dvCfgPath = path.join(ROOT, ".obsidian/plugins/dataview/data.json");
if (fs.existsSync(dvCfgPath)) {
  const dvCfg = JSON.parse(fs.readFileSync(dvCfgPath, "utf8"));
  assert.equal(dvCfg.refreshEnabled, false, "Dataview auto refreshEnabled must stay false so Live Preview does not wipe & jump while typing");
}
const nhCfgPath = path.join(ROOT, ".obsidian/plugins/number-headings-obsidian/data.json");
if (fs.existsSync(nhCfgPath)) {
  const nhCfg = JSON.parse(fs.readFileSync(nhCfgPath, "utf8"));
  assert.equal(nhCfg.auto, false, "Number Headings global auto interval must stay false so background 10s timer does not mutate active notes");
}

// Re-rendering diary-plan/view.js on the SAME mount must unregister the prior window listener (zero leak)
const activeListeners = [];
const prevWinAdd = globalThis.window.addEventListener;
const prevWinRm = globalThis.window.removeEventListener;
globalThis.window.addEventListener = (ev, fn) => { if (ev === "diaryos-schedule-updated") activeListeners.push(fn); };
globalThis.window.removeEventListener = (ev, fn) => {
  if (ev === "diaryos-schedule-updated") {
    const i = activeListeners.indexOf(fn);
    if (i >= 0) activeListeners.splice(i, 1);
  }
};
try {
  const reMountDv = makeDv(`日记/日记/${targetDate}.md`);
  await new Function("dv", "input", planViewSrc)(reMountDv, { view: "schedule" });
  assert.equal(activeListeners.length, 1, "First mount must register exactly 1 schedule listener");
  reMountDv.container.replaceChildren();
  await new Function("dv", "input", planViewSrc)(reMountDv, { view: "schedule" });
  assert.equal(activeListeners.length, 1, "Re-render on same mount must unregister previous listener cleanly");
} finally {
  globalThis.window.addEventListener = prevWinAdd;
  globalThis.window.removeEventListener = prevWinRm;
}
console.log("OK Live Preview anti-jump settings & single-listener schedule guard verified.");

console.log("\nALL V2.5 EXTENSIBLE MODULES, MULTI-TAG, LAYOUT & QUICK-MEMO TESTS PASSED!");
