// Run from the vault root. Only executable sources, runtime templates and public
// presentation assets are read from disk. All notes, configuration and writes are virtual.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = p => readFileSync(p, "utf8").replace(/^\uFEFF/, "");
const plugin = ".obsidian/plugins/hy-calendar/";
const engine = "scripts/diary-calendar/";
const navPath = "scripts/diary-shared/note-navigation.js";
const scripts = [
  "scripts/diary-plan/data.js", "scripts/diary-tasks/data.js", "scripts/diary-period/model.js",
  "scripts/diary-memo/data.js", "scripts/diary-shared/config.js", navPath,
  ...["model", "index", "render", "themes"].map(name => engine + name + ".js")
];
const templates = ["日", "周", "季", "年"].map(prefix => "模板/" + prefix + "记模板.md");
const manifest = JSON.parse(read(plugin + "manifest.json"));
assert.equal(manifest.id, "hy-calendar");
assert.equal(manifest.name, "Here·Yonder Calendar");
assert.equal(manifest.author, "Here & Yonder");
assert.equal(manifest.isDesktopOnly, false);
const main = read(plugin + "main.js");
assert.match(main, /\bregisterView\s*\(/);
assert.match(main, /\baddCommand\s*\(/);
assert.match(main, /\baddRibbonIcon\s*\(/);
for (const p of [plugin + "main.js", navPath, ...scripts.filter(s => s.startsWith(engine))]) {
  const src = read(p);
  new Function(src);
  assert.doesNotMatch(src, /(?:require|import)\s*\(\s*["'\x60](?:node:|fs\b|os\b|path\b|electron\b|child_process\b)/);
  assert.doesNotMatch(src, /\b(?:requestUrl|fetch|XMLHttpRequest|WebSocket)\s*\(|remotely-save|workspace-mobile\.json/);
}

const css = read(plugin + "styles.css");
assert.doesNotMatch(css, /\.cm-line|\.HyperMD-header-/);
for (const key of ["bg","surface","text","muted","accent","accent-hover","on-accent","border","today",
  "selected","done","partial","pending","future","memo","reflection","decoration","shadow"]) {
  assert.match(css, new RegExp("--hy-cal-" + key + "\\s*:"));
}
assert.match(read(".obsidian/snippets/qingci-ink.css"), /body\.is-phone[^{}]*\.hy-cal-/);
let depth = 0;
for (const ch of css.replace(/\/\*[^]*?\*\//g, "").match(/[{}]/g) ?? []) {
  depth += ch === "{" ? 1 : -1;
  assert.ok(depth >= 0, "Unexpected closing CSS brace");
}
assert.equal(depth, 0);
const themes = new Function(read(engine + "themes.js"))();
assert.equal(themes.getAvailableThemes().find(t => t.id === "hu")?.name, "跟随 Here·Yonder");
for (const name of ["getAvailableThemes","getCurrentTheme","applyTheme","applyColorMode","applyDecoration","resetAppearance"]) {
  assert.equal(typeof themes[name], "function", name);
}
assert.equal(themes.normalize({appearance:{theme:"unknown"}}).appearance.theme, "qingci");
for (const theme of ["qingci", "obsidian", "hu"]) {
  for (const colorMode of ["auto", "light", "dark"]) {
    const appearance = {theme, colorMode, decoration:"none"};
    const settings = themes.normalize({appearance});
    for (const [k, v] of Object.entries(appearance)) assert.equal(settings.appearance[k], v);
  }
}
assert.equal(themes.normalize({}).appearance.decoration, "bamboo");
assert.equal(themes.normalize({}).interaction.confirmBeforeCreate, true);
assert.equal(themes.normalize({}).interaction.collapsePlanDetails, true);
const swatch = {dataset:{}};
const custom = themes.normalize({appearance:{theme:"obsidian",colorMode:"dark",decoration:"none"},interaction:{confirmBeforeCreate:false},memoBody:"not-saved"});
themes.applyTheme(swatch,custom);
assert.equal(swatch.dataset.theme,"obsidian");
assert.equal(swatch.dataset.mode,"dark");
assert.equal(swatch.dataset.decoration,"none");
assert.equal(custom.interaction.confirmBeforeCreate,true);
assert.ok(!("memoBody" in custom));
assert.equal(themes.getCurrentTheme(themes.resetAppearance(custom)),"qingci");
console.log("OK Here·Yonder Calendar manifest, mobile boundaries, styles and preferences");

const model = new Function(read(engine + "model.js"))();
const mkIndex = new Function("app", "model", read(engine + "index.js"));
const mkNav = new Function("app", "ui", read(navPath));
const period = new Function(read("scripts/diary-period/model.js"))();
for (const [y,m] of [[2024,2],[2026,1],[2026,2],[2026,11],[2026,12],[2027,1],[2100,2]]) {
  const days = model.getMonthGrid(y,m);
  assert.equal(days.length,42);
  assert.equal(new Date(days[0] + "T00:00:00Z").getUTCDay(),1);
  assert.equal(days.filter(d => +d.slice(5,7) === m).length, new Date(Date.UTC(y,m,0)).getUTCDate());
  for (const [i,d] of days.entries()) {
    assert.equal(d, new Date(Date.parse(days[0] + "T00:00:00Z") + 86400000*i).toISOString().slice(0,10));
  }
}
assert.equal(model.shiftMonth("2026-12-12",1),"2027-01-12");
assert.equal(model.shiftMonth("2024-03-31",-1),"2024-02-29");
assert.equal(period.weekMeta("2026-W53").end, "2027-01-03");
assert.equal(period.weekMeta("2027-W53"), null);

function fixture() {
  const files = new Map(), folders = new Map(), reads = [], writes = [], unreadable = new Set();
  let clock = 100;
  function mkdir(path) {
    if (!folders.has(path)) {
      const dir = {path, name:path.split("/").at(-1), children:[]};
      folders.set(path, dir);
      if (path) mkdir(path.split("/").slice(0,-1).join("/")).children.push(dir);
    }
    return folders.get(path);
  }
  function put(path, content) {
    const name = path.split("/").at(-1);
    const parent = mkdir(path.split("/").slice(0,-1).join("/"));
    if (!files.has(path)) {
      const file = {path,name,basename:name.replace(/\.[^.]+$/, ""),extension:name.split(".").at(-1),parent};
      files.set(path,file);
      parent.children.push(file);
    }
    const f = files.get(path);
    f.stat = {mtime:++clock,size:content.length};
    f.content = content;
    return f;
  }
  function drop(path) {
    const f = files.get(path);
    f.parent.children.splice(f.parent.children.indexOf(f),1);
    files.delete(path);
  }
  for (const p of [...scripts,...templates]) put(p,read(p));
  put("日记/配置/diary-config.json", JSON.stringify({
    customModules:[
      {id:"habit",name:"习惯",schemaType:"checklist",enabled:true},
      {id:"ideas",name:"想法",schemaType:"bullets",enabled:true},
      {id:"books",name:"书目",schemaType:"table",columns:["标题","页码"],enabled:true}
    ]
  }));
  async function readFile(f) {
    reads.push(f.path);
    if (unreadable.has(f.path)) throw new Error("Synthetic read failure");
    if (!files.has(f.path)) throw new Error("Missing fixture");
    return files.get(f.path).content;
  }
  const vault = {
    read:readFile, cachedRead:readFile,
    getAbstractFileByPath:p=>files.get(p) ?? folders.get(p) ?? null,
    getFileByPath:p=>files.get(p) ?? null,
    getFolderByPath:p=>folders.get(p) ?? null,
    async createFolder(p) { writes.push(p); return mkdir(p); },
    async create(p,content) {
      if (files.has(p)) throw new Error("File exists");
      writes.push(p);
      return put(p,content);
    }
  };
  const app = {vault,metadataCache:{getFileCache:()=>null},plugins:{getPlugin:()=>null}};
  return {app, files, reads, writes, unreadable, put, drop};
}
const daily = d => "日记/日记/" + d + ".md";
const stream = m => "00_Inbox_收集箱/个人随记/随心记流/" + m + ".md";
const modulePath = (name,date="2026-12-05") => "日记/模块/" + name + "/" + date + " " + name + ".md";

{
  const {app,files,put,drop,writes} = fixture();
  const opened = [], months = [], notices = [], confirmed = [], choices = [];
  let accept = false;
  const ui = {
    async confirm(path) { confirmed.push(path); return accept; },
    async choose(paths) { choices.push(paths); return paths.at(-1); },
    async open(file, opts) { opened.push({path:file.path,opts}); },
    notify(message) { notices.push(message); },
    showMonth(key) { months.push(key); }
  };
  const nav = mkNav(app,ui);
  const d = "2027-01-01";
  assert.equal(await nav.periodKey(d,"weekly"), "2026-W53");
  assert.equal(await nav.periodKey(d,"quarterly"), "2027-Q1");
  assert.equal(await nav.periodKey(d,"yearly"), "2027");
  assert.equal(await nav.diaryDate(daily(d)), d);
  assert.equal(await nav.diaryDate("日记/2026-12-11 星期五.md"),"2026-12-11");
  await nav.openDailyNote(d);
  assert.equal(confirmed.length,1);
  assert.deepEqual(writes,[]);
  assert.deepEqual(opened,[]);
  accept = true;
  await nav.openPeriodNote("monthly","2027-01");
  assert.deepEqual(months,["2027-01"]);
  await nav.openDailyNote("2027-02-29");
  await nav.openPeriodNote("weekly","2027-W53");
  await nav.openPeriodNote("yearly","../2026");
  assert.ok(notices.length);
  assert.deepEqual(writes,[]);
  await Promise.all([nav.openDailyNote(d),nav.openDailyNote(d)]);
  assert.equal(writes.filter(p=>p===daily(d)).length,1);
  const content = files.get(daily(d)).content;
  assert.match(content,/^date: 2027-01-01\r?$/m);
  assert.match(content,/^diary_layout: plan-v2\r?$/m);
  assert.match(content,/2026-W53/);
  assert.match(content,/2027-Q1/);
  assert.doesNotMatch(content,/\{\{date/);
  const count = confirmed.length;
  put(daily(d),"PROTECTED");
  await nav.openDailyNote(d,{newTab:true,reflection:true});
  assert.equal(confirmed.length,count);
  assert.equal(opened.at(-1).opts.newTab,true);
  assert.equal(files.get(daily(d)).content,"PROTECTED");
  const legacy = "日记/2026-12-11 星期五.md";
  put(legacy,"LEGACY");
  await nav.openDailyNote("2026-12-11");
  assert.equal(opened.at(-1).path,legacy);
  assert.ok(!files.has(daily("2026-12-11")));
  put(daily("2026-12-11"),"ALSO PROTECTED");
  await nav.openDailyNote("2026-12-11");
  assert.equal(choices.length,1);
  assert.ok(choices[0].includes(legacy));
  assert.equal(opened.at(-1).path,choices[0].at(-1));
  for (const [kind,key,folder] of [["weekly","2026-W53","周记"],["quarterly","2027-Q1","季记"],["yearly","2027","年记"]]) {
    const p = "日记/" + folder + "/" + key + ".md";
    await nav.openPeriodNote(kind,key);
    assert.equal(opened.at(-1).path,p);
    const body = files.get(p).content;
    assert.match(body,/^UID: \d{14}/m);
    assert.doesNotMatch(body,/\{\{/);
  }
  const monthly = "日记/月记/2027-01.md";
  put(monthly,"MONTH");
  await nav.openPeriodNote("monthly","2027-01");
  assert.equal(opened.at(-1).path,monthly);
  assert.equal(files.get(monthly).content,"MONTH");

  // A sync may create the note while the confirmation dialog is still visible.
  ui.confirm = async path => { put(path,"SYNCED"); return true; };
  await nav.openDailyNote("2027-01-03");
  assert.equal(files.get(daily("2027-01-03")).content,"SYNCED");
  assert.equal(opened.at(-1).path,daily("2027-01-03"));
  assert.ok(!writes.includes(daily("2027-01-03")));
  ui.confirm = async () => true;

  // Missing and corrupt templates must both fail before writing, even after confirmation.
  const n = writes.length;
  drop("模板/日记模板.md");
  await nav.openDailyNote("2027-01-02");
  put("模板/日记模板.md","{{date:INVALID}}");
  await nav.openDailyNote("2027-01-02");
  assert.equal(writes.length,n);
  await nav.openMemoForDate(d);
  assert.equal(writes.length,n);
  const streamPath = stream("2027-01");
  put(streamPath,"");
  await nav.openMemoForDate(d);
  assert.equal(opened.at(-1).path,streamPath);
  let filtered;
  app.plugins.getPlugin = id => id === "quick-memo" ? {openWorkbenchForDate(date) { filtered = date; }} : null;
  await nav.openMemoForDate(d);
  assert.equal(filtered,d);
  assert.equal(writes.length,n);
}
console.log("OK calendar grids, ISO weeks, confirmation, duplicate and legacy notes, monthly read-only navigation");

// Deliberately mix placeholders, multiple tags, imported legacy notes and an
// adjacent month. Summary counts must be calendar-day based, never tag totals.
const T = "2026-12-12";
function page(tasks = "", schedule = "", reflection = "") {
  return [
    "---","diary_layout: plan-v2","---","## 今日待办","> [!todo]- 任务",
    "> - [ ] [工作]",tasks,
    "## 今日日程","> | 计划 | 实际 |","> | --- | --- |",schedule,
    "## 反思","*今天有什么值得调整，明天准备怎么做？*",reflection
  ].join("\n");
}
const mix = [
  "> - [x] [工作] [阅读] TASK_LABEL","> - [/] [学习] 测试二",
  "> - [ ] [运动] 测试三","> - [-] [生活] 略过"
].join("\n");
const schedule = [
  "> | **上午** · 1. 计划A<br>2. 计划B | 1. 执行A |",
  "> | **下午** · 1. 计划C | |","> | **晚上** · 1. 计划D | 1. 执行D |"
].join("\n");
const {app,put,drop,reads,writes,unreadable} = fixture();
put(daily("2026-11-30"),page("- [x] 相邻月份"));
put(daily("2026-12-01"),read("模板/日记模板.md"));
put(daily("2026-12-02"),page("- [x] 完成"));
put(daily("2026-12-03"),page("- [/] 进行中"));
put(daily("2026-12-04"),page("- [ ] 待办"));
put(daily("2026-12-05"),page(mix,schedule,"REFLECTION_TEXT"));
put(daily("2026-12-06"),page("- [-] 取消"));
put("日记/2026-12-07 星期一.md","> 今日收获:: LEGACY_REFLECTION");
put(daily("2026-12-20"),page("- [ ] 未来"));
put(daily("2026-12-21"),page("",schedule));
put(daily("2026-12-22"),page());
put(daily("2027-01-01"),page("- [ ] 下月"));
put(stream("2026-11"),"## 2026-11-30\n### 09:00 · #示例 · 闪念 · `a`\n样例");
put(stream("2026-12"),[
  "## 2026-12-05",
  "### 08:00 · #示例 · 闪念 · `b`","MEMO_TEXT",
  "### 09:00 · #示例 · 延伸中 · `c`","样例","- ↳ `12:00` THREAD_TEXT",
  "### 10:00 · #示例 · 已归档 · `d`","样例",
  "## 2026-12-08","### 10:00 · #示例 · 闪念 · `e`","样例"
].join("\n"));
put(stream("2027-01"),"## 2027-01-01\n### 09:00 · #示例 · 已归档 · `f`\n样例");
put(stream("2023-02"),"OUT_OF_RANGE");
put(daily("2023-02-01"),"OUT_OF_RANGE");
put(modulePath("工作"),"## 工时\n工时_分钟:: 75\n## 成果与项目\n- PRIVATE_WORK");
put(modulePath("运动"),"## 训练记录\n|项目|明细|分钟|心率|RPE|热量|\n|---|---|---|---|---|---|\n|跑步|练习|45|||280|");
put(modulePath("热量"),"## 餐次记录\n|餐次|kcal|食物|\n|---|---|---|\n|午餐|560|样例|");
put(modulePath("习惯"),"## 习惯打卡清单\n- [x] 一\n- [/] 二\n- [ ] 三\n- [-] 四");
put(modulePath("想法"),"## 想法笔记与沉淀\n- 示例一\n- 示例二");
put(modulePath("书目"),"## 书目记录表\n|标题|页码|\n|---|---|\n|示例|1|");
put(modulePath("财务"),"FINANCE_TEXT");
put("日记/财务分析/01_清洗后数据/2026-12.csv","PRIVATE_CSV");
const index = mkIndex(app,model);
const month = () => index.getMonthSummary(2026,12,T);
const result = await month();
const {days,summary} = result;
assert.equal(Object.keys(days).length,42);
for (const [date,status] of Object.entries({
  "01":"recorded","02":"done","03":"partial","04":"pending","05":"partial",
  "06":"recorded","09":"empty","20":"future","21":"future","22":"recorded"
})) {
  assert.equal(days["2026-12-" + date].status,status,"Status for Dec " + date);
}
const five = days["2026-12-05"];
assert.deepEqual([five.active,five.done,five.partial,five.pending,five.skipped],[3,1,1,1,1]);
assert.equal(days["2026-12-01"].reflection,false);
assert.equal(days["2026-12-07"].reflection,true);
assert.equal(five.reflection,true);
assert.deepEqual([five.planCount,five.actualCount],[4,2]);
assert.deepEqual(["total","inbox","growing","archived","threadsCount"].map(k=>five.memo[k]),[3,1,1,1,1]);
assert.equal(days["2026-12-08"].memo.total,1);
assert.equal(days["2026-12-08"].hasDiary,false);
assert.equal(days["2026-11-30"].memo.total,1);
assert.equal(days["2027-01-01"].memo.total,1);
assert.equal(summary.incomplete,false);
assert.deepEqual([summary.diaryDays,summary.reflectionDays,summary.active,summary.done,summary.partial,
  summary.memos,summary.futureDays],[7,2,6,2,2,4,2]);
assert.doesNotMatch(JSON.stringify(result),/TASK_LABEL|REFLECTION_TEXT|MEMO_TEXT|THREAD_TEXT|PRIVATE_WORK|FINANCE_TEXT/);
assert.ok(!reads.some(p=>p.startsWith("日记/模块/")), "Modules load on demand");
assert.ok(reads.filter(p=>p.includes("随心记流/")).length <= 3);
const details = await index.getDayDetails("2026-12-05");
assert.ok(details.taskTitles.some(s=>s.includes("TASK_LABEL")));
assert.deepEqual(details.schedule.map(p=>[p.period,p.plan.length,p.actual.length]),
  [["上午",2,1],["下午",1,0],["晚上",1,1]]);
const modules = JSON.stringify(details.modules);
assert.match(details.modules.find(m=>m.label==="想法").value,/2/);
assert.match(details.modules.find(m=>m.label==="书目").value,/1/);
for (const s of ["75","45","280","560","习惯","财务"]) assert.ok(modules.includes(s), "Missing module metric " + s);
assert.doesNotMatch(JSON.stringify(details),/REFLECTION_TEXT|MEMO_TEXT|THREAD_TEXT|PRIVATE_WORK|FINANCE_TEXT|PRIVATE_CSV/);
assert.ok(!reads.some(p=>/2023-02|财务|\.csv/.test(p)));
assert.deepEqual(writes,[]);
console.log("OK placeholders, four states, schedules, legacy reflection, three memo streams, module privacy");

reads.length = 0;
await month();
assert.ok(!reads.some(p => p.endsWith(".md")), "Hot grid should reuse cached counts");
assert.equal(index.affected("unrelated/file.md"),false);
const changed = daily("2026-12-04");
const changedFile = put(changed,page("- [x] 完成"));
assert.equal((await month()).days["2026-12-04"].status,"done");
changedFile.content = page("- [ ] 待办"); // a sync can preserve size and mtime
assert.equal(index.affected(changed),true);
assert.equal((await month()).days["2026-12-04"].status,"pending");
const moved = daily("2026-12-09");
put(moved,changedFile.content);
drop(changed);
index.affected(changed);
index.affected(moved);
const movedDays = (await month()).days;
assert.equal(movedDays["2026-12-04"].status,"empty");
assert.equal(movedDays["2026-12-09"].status,"pending");
unreadable.add(moved);
index.invalidateDate("2026-12-09");
const partialMonth = await month();
assert.equal(partialMonth.summary.incomplete,true);
assert.equal(partialMonth.days["2026-12-09"].status,"error");
unreadable.clear();
index.invalidateMonth("2026-12");
assert.equal((await month()).summary.incomplete,false);
const [future,past] = await Promise.all([index.getMonthSummary(2027,1,T),index.getMonthSummary(2026,11,T)]);
assert.equal(future.summary.active,0);
assert.equal(future.summary.futureDays,1);
assert.equal(past.summary.done,1);
assert.equal(past.summary.memos,1);
index.clear();
assert.deepEqual(writes,[]);
console.log("OK read bounds, cache reuse, file events, read retry and concurrent month requests");

// Small event/DOM subset for testing both renderers in Node, with no user notes.
const doc = {defaultView:globalThis, createElement: () => new El(), createTextNode: textContent => ({textContent})};
class El {
  ownerDocument = doc;
  className = "";
  textContent = "";
  attributes = {};
  dataset = {};
  style = {};
  children = [];
  listeners = {};
  classList = {add:(...names)=>{ this.className += " "+names.join(" "); }};
  get childElementCount() { return this.children.length; }
  setAttribute(k,v) { this.attributes[k] = v; }
  removeAttribute(k) { delete this.attributes[k]; }
  appendChild(child) { this.children.push(child); return child; }
  append(textContent) { this.children.push({textContent}); }
  replaceChildren(...children) { this.children = children; }
  addEventListener(type,listener) { this.listeners[type] = listener; }
  removeEventListener(type,listener) { if (this.listeners[type] === listener) delete this.listeners[type]; }
  find(cls) {
    return [
      ...(this.className.split(/\s+/).includes(cls) ? [this] : []),
      ...this.children.flatMap(c => c.find?.(cls) ?? [])
    ];
  }
  text() { return this.textContent + this.children.map(c=>c.text ? c.text() : c.textContent).join(" "); }
}

const makeScreen = new Function("root","env",read(engine + "render.js"));
for (const phone of [false,true]) {
  const root = new El();
  const opened = [], errors = [];
  const prefs = themes.normalize({});
  const data = fixture();
  data.put(daily("2026-12-05"),page(mix,schedule,"REFLECTION_TEXT"));
  const source = mkIndex(data.app,model);
  const january = Promise.withResolvers();
  let requested = 0;
  const screen = makeScreen(root,{
    initialDate:"2026-12-05", model:{...model,today:()=>T,periodKey:period.periodKey},
    index:{...source,getMonthSummary(y,m,t) {
      requested++;
      return m===1 ? january.promise : source.getMonthSummary(y,m,t);
    }},
    phone, themes, icon(){}, notify:e=>errors.push(e),settings:()=>prefs,
    nav:{openDailyNote:(d,opts)=>opened.push([d,opts])}
  });
  await screen.refresh();
  assert.equal(root.find("hy-cal-cell").length,42);
  assert.equal(root.find("hy-cal-week").length,phone ? 0 : 7);
  assert.equal(root.find("hy-cal-period").length,5);
  assert.doesNotMatch(root.text(),/TASK_LABEL|REFLECTION_TEXT|计划A/);
  await root.find("hy-cal-plan")[0].find("hy-cal-disclosure")[0].listeners.click({});
  assert.match(root.text(),/TASK_LABEL/);
  assert.match(root.text(),/计划A/);
  assert.doesNotMatch(root.text(),/REFLECTION_TEXT/);
  const cell = date => root.find("hy-cal-cell").find(c=>c.dataset.date===date);
  await cell("2026-12-07").listeners.click({});
  assert.equal(screen.current(),"2026-12-07");
  assert.equal(opened.length,phone ? 0 : 1);
  if (!phone) {
    await cell("2026-12-05").listeners.click({ctrlKey:true});
    assert.equal(opened.at(-1)[1].newTab,true);
  }
  prefs.appearance.theme = "obsidian";
  screen.applySettings();
  assert.equal(root.dataset.theme,"obsidian");
  assert.equal(requested,1,"Theme change must reuse monthly data");
  const stale = screen.select("2027-01-04");
  await screen.select("2027-02-20");
  january.resolve(await source.getMonthSummary(2027,1,T));
  await stale;
  assert.equal(screen.current(),"2027-02-20");
  assert.equal(cell("2027-02-20").attributes["aria-pressed"],"true");
  assert.match(cell("2027-02-20").attributes["aria-label"],/^2027-02-20，/u);
  assert.equal(root.find("hy-cal-warning").length,0);
  assert.deepEqual(errors,[]);
  const pending = screen.refresh();
  screen.destroy();
  await pending;
  assert.equal(root.childElementCount,0);
  assert.equal(root.listeners.scroll,undefined);
  assert.deepEqual(data.writes,[]);
}
console.log("OK desktop/mobile selection, private previews, rapid month changes and view disposal");

// Exercise the actual Here·Yonder Memo renderer without a browser, user notes or saved drafts.
{
  const {app,put,writes} = fixture();
  put(stream("2026-12"),[
    "## 2026-12-05","### 09:00 · #样例 · 闪念 · `alpha`","A",
    "### 10:00 · #样例 · 已归档 · `beta`","B",
    "## 2026-12-06","### 12:00 · #样例 · 延伸中 · `gamma`","C"
  ].join("\n"));
  const container = new El();
  const data = new Function("app", read("scripts/diary-memo/data.js"))(app);
  const render = new Function("dv","input","memoApi",read("scripts/diary-memo/render.js"));
  let controls;
  await render({app,container},{date:"2026-12-05",onWorkbenchReady:c=>{controls=c;}},data);
  assert.equal(container.find("dm-card").length,2);
  assert.equal(container.find("dm-card").filter(c => c.className.includes("is-archived")).length,1);
  assert.equal(controls.canChangeDate(),true);
  controls.showDate("2026-12-06");
  assert.equal(container.find("dm-card").length,1);
  container.find("dm-clear-date")[0].listeners.click();
  assert.equal(container.find("dm-card").length,2);
  assert.equal(container.find("dm-card").filter(c => c.className.includes("is-archived")).length,0);
  const draft = container.find("dm-composer-input")[0];
  draft.value = "UNSAVED";
  draft.listeners.input();
  assert.equal(controls.canChangeDate(),false);
  const mod = {exports:{}};
  new Function("module","require",read(".obsidian/plugins/quick-memo/main.js"))(mod,()=>{throw Error("mock");});
  const active = {view:{canChangeDate:controls.canChangeDate,workbench:controls}};
  let selected;
  const secondary = {
    async setViewState() {},
    view:{workbench:{showDate:d=>{selected=d;}}}
  };
  app.workspace = {
    getLeavesOfType:()=>[active],
    getLeaf:()=>secondary,
    async revealLeaf(leaf) { assert.equal(leaf,secondary); }
  };
  await mod.exports.prototype.openWorkbenchForDate.call({app},"2026-12-05");
  assert.equal(selected,"2026-12-05");
  assert.equal(draft.value,"UNSAVED");
  assert.deepEqual(writes,[]);
}
console.log("OK Here·Yonder Memo date filter, archived cards, clear filter and draft protection");

// Start and unload the native shell twice. No actual timers or file listeners
// are installed by this mock; registrations are tracked like Obsidian Component.
{
  const {app,writes} = fixture();
  const timers = new Map(), refs = new Set(), notifications = [];
  let nextId = 0, layoutReady;
  function timer(fn) { timers.set(++nextId,fn); return nextId; }
  const cancel = id => timers.delete(id);
  const win = {setTimeout:timer, setInterval:timer, clearTimeout:cancel, clearInterval:cancel};
  const doc = {body:{classList:{contains:()=>true}}};
  const on = (type,fn) => { const ref = {type,fn}; refs.add(ref); return ref; };
  app.vault.on = on;
  app.workspace = {on,onLayoutReady:f=>{layoutReady=f;},getActiveFile:()=>({path:daily(T)})};
  class Plugin {
    app = app;
    commands = new Map();
    commandNames = new Map();
    events = [];
    intervals = [];
    registerView(id,create) { assert.equal(id,"hy-calendar"); this.create = create; }
    addCommand(cmd) { assert.ok(!this.commands.has(cmd.id)); this.commands.set(cmd.id,cmd.callback); this.commandNames.set(cmd.id,cmd.name); }
    addRibbonIcon() { return {remove(){}}; }
    addSettingTab() {}
    async loadData() { return {}; }
    registerEvent(ref) { this.events.push(ref); }
    registerDomEvent(target,type,fn) { this.registerEvent(on(type,fn)); }
    registerInterval(id) { this.intervals.push(id); }
    unload() {
      this.onunload();
      this.intervals.forEach(cancel);
      this.events.forEach(ref=>refs.delete(ref));
    }
  }
  const obsidian = {
    Plugin,ItemView:class {},PluginSettingTab:class {},Modal:class {},Platform:{isMobile:true,isPhone:true},
    Notice:class { constructor(msg) { notifications.push(msg); } }
  };
  const mod = {exports:{}};
  new Function("module","require","window","document",main)(mod,id=>{
    assert.equal(id,"obsidian");
    return obsidian;
  },win,doc);
  for (let n=0;n<2;n++) {
    const cal = new mod.exports();
    await cal.onload();
    await layoutReady();
    assert.equal(cal.lastDiary,T);
    assert.equal(cal.commandNames.get("open"),"打开日历");
    assert.equal(cal.commandNames.get("open-right"),"在右侧栏打开");
    assert.equal(cal.commandNames.get("today"),"返回今天");
    assert.equal(cal.commandNames.get("open-today"),"打开今日日记");
    assert.equal(cal.commandNames.get("open-week"),"打开本周周记");
    assert.equal(cal.views.size,0,"Phone should not open a sidebar on startup");
    for (const id of ["open","open-right","open-tab","today","open-today","locate","open-week","refresh","check"])
      assert.equal(typeof cal.commands.get(id),"function",id);
    const fire = (type,...args) => [...refs].find(r=>r.type===type).fn(...args);
    await fire("file-open",{path:daily("2026-12-08")});
    assert.equal(cal.lastDiary,"2026-12-08");
    const baseline = timers.size;
    for (let i=0;i<10;i++) fire("modify",{path:daily(T)});
    assert.equal(timers.size,baseline+1,"Ten changes should queue one refresh");
    fire("modify",{path:engine+"render.js"});
    cal.unload();
    assert.equal(timers.size,0);
    assert.equal(refs.size,0);
  }
  assert.deepEqual(notifications,[]);
  assert.deepEqual(writes,[]);
}
console.log("OK native commands, date following, debounced updates and repeat unload");
