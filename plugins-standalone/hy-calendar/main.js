"use strict";
const { Plugin, ItemView, PluginSettingTab, Setting, Modal, Menu, Notice, Platform, setIcon } = require("obsidian");
const VIEW = "hy-calendar";
const DIR = "scripts/diary-calendar/";
const NAV = "scripts/diary-shared/note-navigation.js";
const PERIODS = "scripts/diary-period/model.js";
const PARTS = [DIR+"model.js", DIR+"index.js", DIR+"themes.js", DIR+"render.js", NAV, PERIODS];
const CHECK = [...PARTS, "scripts/diary-plan/data.js", "scripts/diary-memo/data.js",
  "scripts/diary-tasks/data.js", "scripts/diary-shared/config.js",
  ...["日记","周记","季记","年记"].map(t => "模板/"+t+"模板.md")];
const notify = message => new Notice(message);
const phone = () => !!Platform.isPhone || document.body.classList.contains("is-phone");

class Prompt extends Modal {
  constructor(app, title, draw, finish) {
    super(app);
    this.heading = title;
    this.draw = draw;
    this.finish = finish;
  }
  onOpen() {
    this.titleEl.setText(this.heading);
    this.contentEl.addClass("hy-cal-dialog");
    this.draw(this.contentEl, value => { this.result = value; this.close(); });
  }
  onClose() { this.contentEl.empty(); this.finish(this.result ?? null); }
}
const promptUser = (app,title,draw) => new Promise(resolve => new Prompt(app,title,draw,resolve).open());
function choice(parent, text, action, primary = false) {
  const b = parent.createEl("button",{text});
  if (primary) b.addClass("mod-cta");
  b.addEventListener("click",action);
  return b;
}
function askCreate(app, path) {
  return promptUser(app,"新建笔记", (box, finish) => {
    box.createEl("p",{text:"使用当前模板创建以下笔记？"});
    box.createEl("code",{text:path});
    const row = box.createDiv("modal-button-container");
    choice(row,"取消",() => finish(false));
    choice(row,"确认创建",() => finish(true),true);
  });
}
function chooseFile(app,paths) {
  return promptUser(app,"该日期有多份日记", (box,finish) => {
    box.createEl("p",{text:"请选择要打开的文件。所有原始记录都会保留。"});
    for (const path of paths) choice(box,path,() => finish(path));
  });
}
async function chooseMonth(app, value, pick) {
  const result = await promptUser(app,"跳转年月",(box,finish) => {
    const [y,m] = value.split("-").map(Number);
    const year = box.createDiv("hy-cal-year");
    let n = y;
    const step = delta => { n=Math.max(1001,Math.min(9998,n+delta)); field.value=String(n); };
    choice(year,"‹",() => step(-1));
    const field = year.createEl("input",{type:"number",value:String(y)});
    field.setAttribute("aria-label","年份");
    field.onchange = () => { n=Number.parseInt(field.value,10)||y; step(0); };
    choice(year,"›",() => step(1));
    const months = box.createDiv("hy-cal-months");
    for (let i=1;i<=12;i++) choice(months,i+" 月",() => {
      field.onchange();finish(n+"-"+String(i).padStart(2,"0"));
    },i===m);
  });
  if (result) await pick(result);
}

class CalendarView extends ItemView {
  constructor(leaf,plugin) {
    super(leaf);
    this.plugin = plugin;
    this.dirty = false;
    this.ready = false;
  }
  getViewType() { return VIEW; }
  getDisplayText() {
    const root = this.app?.workspace?.rootSplit;
    const full = !Platform.isMobile && root && this.leaf?.getRoot?.() === root;
    return (full && this.plugin?.manifest?.name) || "日历";
  }
  getIcon() { return "calendar-days"; }
  async onOpen() {
    this.plugin.views.add(this);
    this.ready = true;
    try {
      await this.plugin.boot();
      if (this.ready) this.mount();
    } catch {
      if (!this.ready) return;
      this.contentEl.empty();
      this.contentEl.createEl("p",{text:"日历加载失败，请检查日历脚本是否已同步。"});
      choice(this.contentEl,"重试",() => this.plugin.reloadScripts());
    }
  }
  mount() {
    const p = this.plugin;
    const prev = this.screen?.current();
    this.screen?.destroy();
    this.contentEl.empty();
    const root = this.contentEl.createDiv();
    const ui = {
      notify,
      confirm:path => askCreate(this.app,path),
      choose:paths => chooseFile(this.app,paths),
      open:(file,opts) => this.openFileTarget(file,opts),
      showMonth:key => {
        this.screen.showMonth(key);
        notify("本月还没有月记，已打开月度统计。");
      }
    };
    const nav = this.nav = p.navigation(this.app,ui);
    const initialDate = prev || (p.settings.interaction.followActiveDiary && p.lastDiary) || p.model.today();
    this.screen = p.render(root,{
      identity:p.identity, phone: phone(), themes:p.themes, model:p.model, index:p.index, nav, initialDate,
      settings:() => p.settings,
      icon:setIcon, notify,
      taskLinks:() => this.app[Symbol.for("diaryos.diary.taskLinks.v1")],
      refresh:() => p.refresh(true),
      chooseMonth:(key,pick) => chooseMonth(this.app,key,pick),
      menu:(e,date,select) => this.menu(e,date,select),
      locate:() => this.locate(),
      openModule:path => {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (file && !file.children) return this.openFileTarget(file);
        notify("未找到对应模块，请刷新。");
      },
      settingsPanel:() => p.showSettings()
    });
    this.screen.refresh();
    this.dirty = false;
  }
  async locate() {
    const file = this.app.workspace.getActiveFile();
    const date = await this.nav.diaryDate(file?.path) || this.plugin.lastDiary;
    if (date) return this.screen.select(date);
    notify("请先打开一篇日记。");
  }
  async openFileTarget(file, opts = {}) {
    const ws = this.app.workspace;
    const inTab = this.leaf.getRoot()===ws.rootSplit;
    const newTab = opts.newTab || inTab || phone();
    const leaf = !opts.newTab && ws.getLeavesOfType("markdown").find(l =>
      l.getRoot()===ws.rootSplit && l.view?.file?.path===file.path);
    let target = leaf || ws.getLeaf(newTab ? "tab" : false);
    if (target===this.leaf || target.getRoot()!==ws.rootSplit ||
        (target.getViewState().type==="quick-memo-workbench" && !leaf)) target = ws.getLeaf("tab");
    if (!leaf) await target.openFile(file,{active:true});
    await ws.revealLeaf(target);
    if (opts.reflection) {
      const heading = this.app.metadataCache.getFileCache(file)?.headings?.find(h =>
        h.heading==="反思" || h.heading==="工作复盘" || h.heading==="今日收获");
      if (heading) target.setEphemeralState({line:heading.position.start.line,subpath:"#"+heading.heading});
      else notify("已打开日记，尚未找到反思标题。");
    }
  }
  menu(event,date,select) {
    const menu = new Menu();
    const item = (title,icon,fn) => menu.addItem(i => i.setTitle(title).setIcon(icon).onClick(() =>
      Promise.resolve().then(fn).catch(() => notify("操作失败，请稍后再试。"))));
    item("打开日记","book-open",() => this.nav.openDailyNote(date));
    item("在新标签页打开","square-arrow-out-up-right",() => this.nav.openDailyNote(date,{newTab:true}));
    item("查看当日摘要","list",select);
    item("查看当日随心记","feather",() => this.nav.openMemoForDate(date));
    menu.addSeparator();
    for (const [k,title] of [["weekly","周记"],["monthly","月记"],["quarterly","季记"],["yearly","年记"]]) {
      item("打开所属"+title,"calendar",async () => this.nav.openPeriodNote(k,await this.nav.periodKey(date,k)));
    }
    menu.addSeparator();
    item("复制日期","copy",async () => { await navigator.clipboard.writeText(date);notify("日期已复制"); });
    menu.showAtMouseEvent(event);
  }
  onResize() { this.screen?.clearPreview();this.refreshIfVisible(); }
  refreshIfVisible() {
    if (!this.ready || !this.screen || !this.dirty || this.contentEl.ownerDocument.hidden ||
        !this.contentEl.getClientRects().length) return;
    this.dirty = false;
    const next = this.pendingDate;
    this.pendingDate = null;
    if (next && next!==this.screen.current()) this.screen.select(next);
    else this.screen.refresh();
  }
  async onClose() {
    this.ready = false;
    this.plugin.views.delete(this);
    this.screen?.destroy();
    this.screen = this.nav = null;
  }
}

class CalendarSettings extends PluginSettingTab {
  constructor(app,plugin) { super(app,plugin); this.plugin=plugin; }
  display() {
    const p = this.plugin, s = p.settings, box = this.containerEl;
    box.empty();
    const heading = title => new Setting(box).setName(title).setHeading();
    const toggle = (g,k,name) => new Setting(box).setName(name)
      .addToggle(c => c.setValue(s[g][k]).onChange(v => p.change(g,k,v)));
    const dropdown = (g,k,name,opts) => new Setting(box).setName(name)
      .addDropdown(c => c.addOptions(opts).setValue(s[g][k]).onChange(v => p.change(g,k,v)));
    const button = (title,action) => new Setting(box).setName(title)
      .addButton(c => c.setButtonText(title).onClick(action));
    heading("打开方式");
    const positions = {right:"右侧栏",tab:"独立标签页"};
    dropdown("general","desktopPosition","桌面默认位置",positions);
    dropdown("general","mobilePosition","手机默认位置",positions);
    toggle("general","ribbon","显示功能区图标");
    toggle("general","openAtStartup","桌面启动时显示日历");
    toggle("interaction","followActiveDiary","自动跟随打开的日记");
    heading("配色与外观");
    dropdown("appearance","theme","日历配色",Object.fromEntries(p.themes.getAvailableThemes().map(t=>[t.id,t.name])));
    dropdown("appearance","colorMode","明暗模式",{auto:"跟随 Obsidian",light:"浅色",dark:"深色"});
    dropdown("appearance","decoration","背景装饰",{bamboo:"主题装饰 / 水墨竹叶",none:"无装饰"});
    dropdown("appearance","density","布局密度",{auto:"自动",compact:"紧凑",standard:"标准"});
    toggle("appearance","showShadow","卡片阴影");
    dropdown("appearance","reduceMotion","动画",{auto:"跟随系统",reduce:"减少动画"});
    button("恢复默认外观",async () => { await p.update(p.themes.resetAppearance(p.settings));this.display(); });
    heading("日期标识与统计");
    for (const [k,name] of Object.entries({showWeekNumbers:"显示周号",showAdjacent:"显示相邻月份",
      showTasks:"任务状态",showReflection:"反思状态",showMemo:"随心记标识",showFuturePlans:"未来计划",showMonthSummary:"本月统计"}))
      toggle("display",k,name);
    heading("交互与隐私");
    toggle("interaction","hoverPreview","桌面悬停预览");
    new Setting(box).setName("预览延迟（毫秒）").addSlider(c =>
      c.setLimits(100,1500,50).setValue(s.interaction.hoverDelay).setDynamicTooltip()
        .onChange(v => p.change("interaction","hoverDelay",v)));
    toggle("interaction","phonePreview","手机点击日期先显示摘要");
    toggle("interaction","collapsePlanDetails","默认折叠任务与计划正文");
    new Setting(box).setName("新建页面前始终确认").setDesc("日历不显示反思正文、随心记原文和财务金额。");
    heading("维护");
    button("刷新当前月份",() => p.refresh(true));
    button("重建日历索引",() => p.reloadScripts());
    button("检查日历依赖",() => p.check());
    button("恢复默认设置",async () => { await p.update(p.themes.defaults);this.display(); });
  }
}

module.exports = class HYCalendar extends Plugin {
  async onload() {
    this.stopped = false;
    this.views = new Set();
    this.followJob = 0;
    this.saveQueue = Promise.resolve();
    this.registerView(VIEW,leaf => new CalendarView(leaf,this));
    const cmd = (id,name,callback) => this.addCommand({id,name,callback:() => this.run(callback)});
    cmd("open","打开日历",() => this.show());
    cmd("open-right","在右侧栏打开",() => this.show("right"));
    cmd("open-tab","在独立标签页打开",() => this.show("tab"));
    cmd("today","返回今天",async () => (await this.show()).screen.select(this.model.today()));
    cmd("open-today","打开今日日记",async () => (await this.show()).nav.openDailyNote(this.model.today()));
    cmd("locate","定位当前日记",async () => (await this.show()).locate());
    cmd("open-week","打开本周周记",async () => {
      const v = await this.show();
      return v.nav.openPeriodNote("weekly",await v.nav.periodKey(this.model.today(),"weekly"));
    });
    cmd("refresh","刷新日历",() => this.refresh(true));
    cmd("check","检查日历依赖",() => this.check());
    const { vault,workspace:ws } = this.app;
    const changed = path => {
      if (PARTS.includes(path)) {
        window.clearTimeout(this.scriptTimer);
        this.scriptTimer = window.setTimeout(() => this.reloadScripts(),350);
      } else if (this.index?.affected(path)) this.defer();
    };
    for (const event of ["create","modify","delete"]) this.registerEvent(vault.on(event,file => changed(file.path)));
    this.registerEvent(vault.on("rename",(file,oldPath) => {changed(oldPath);changed(file.path);}));
    this.registerEvent(ws.on("file-open",file => this.follow(file)));
    this.registerEvent(ws.on("active-leaf-change",() => {
      for (const v of this.views) {v.screen?.clearPreview();v.refreshIfVisible();}
    }));
    this.registerEvent(ws.on("quick-memo:updated",() => this.defer()));
    this.registerEvent(ws.on("diaryos-config:updated",() => {this.index?.clear();this.defer();}));
    this.registerDomEvent(window,"diaryos-schedule-updated",() => this.defer());
    this.registerDomEvent(document,"visibilitychange",() => {
      if (!document.hidden) { this.rollover();this.defer(); }
      else for (const v of this.views) v.screen?.clearPreview();
    });
    this.registerDomEvent(window,"focus",() => {this.rollover();this.defer();});
    this.registerInterval(window.setInterval(() => this.rollover(),30000));
    this.saved = await this.loadData();
    ws.onLayoutReady(() => this.run(async () => {
      if (this.stopped) return;
      await this.boot();
      if (this.stopped) return;
      await this.follow(ws.getActiveFile());
      if (this.settings.general.openAtStartup && !Platform.isMobile && !phone()) {
        await this.show(null,true);
      }
    }));
  }
  async run(action) {
    try { if (!this.stopped) return await action(); }
    catch { if (!this.stopped) notify("日历暂时无法打开，请确认脚本已同步后重试。"); }
  }
  async boot() {
    if (!this.loading) this.loading = this.loadScripts().catch(e => {this.loading = null;throw e;});
    return this.loading;
  }
  async loadScripts() {
    const texts = await Promise.all(PARTS.map(path => {
      const f = this.app.vault.getAbstractFileByPath(path);
      if (!f) throw new Error("缺少日历依赖 "+path);
      return this.app.vault.cachedRead(f);
    }));
    if (this.stopped) return;
    const [m,i,t,r,n,p] = texts;
    const conf = this.app.vault.getAbstractFileByPath("scripts/diary-shared/config.js");
    this.identity = conf && new Function("app",await this.app.vault.cachedRead(conf))(this.app).identity;
    if (this.stopped) return;
    const model = new Function(m)();
    model.periodKey = new Function(p)().periodKey;
    const index = new Function("app","model",i)(this.app,model);
    const render = new Function("root","env",r);
    const navigation = new Function("app","ui",n);
    const themes = new Function(t)();
    this.settings = themes.normalize(this.settings || this.saved || await this.loadData());
    Object.assign(this,{model,index,render,navigation,themes});
    this.todayKey = model.today();
    this.reader = navigation(this.app,{});
    if (!this.tab) {
      this.tab = new CalendarSettings(this.app,this);
      this.addSettingTab(this.tab);
    }
    this.syncRibbon();
  }
  async reloadScripts() {
    if (this.stopped) return;
    this.loading = null;
    await this.run(async () => {
      await this.boot();
      for (const v of this.views) if (v.ready) v.mount();
      notify("日历索引已重建。");
    });
  }
  async follow(file) {
    const job = ++this.followJob;
    if (!file || !this.reader) return;
    const date = await this.reader.diaryDate(file.path).catch(() => "");
    if (!date || this.stopped || job!==this.followJob) return;
    this.lastDiary = date;
    if (!this.settings.interaction.followActiveDiary) return;
    for (const v of this.views) {
      v.pendingDate = date;
      v.dirty = true;
      v.refreshIfVisible();
    }
  }
  rollover() {
    if (!this.model || this.todayKey===this.model.today()) return;
    const prev = this.todayKey;
    this.todayKey = this.model.today();
    for (const v of this.views) if (v.screen?.current()===prev) v.pendingDate = this.todayKey;
    this.defer();
  }
  defer() {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.refresh(false),250);
  }
  refresh(force) {
    if (force) this.index?.clear();
    for (const v of this.views) {v.dirty = true;v.refreshIfVisible();}
  }
  syncRibbon() {
    if (this.settings.general.ribbon && !this.ribbon)
      this.ribbon = this.addRibbonIcon("calendar-days","日历",() => this.run(() => this.show()));
    else if (!this.settings.general.ribbon && this.ribbon) {this.ribbon.remove(); this.ribbon = null;}
  }
  async show(position = null, startup = false) {
    await this.boot();
    const ws = this.app.workspace;
    const target = position || (phone() ? this.settings.general.mobilePosition : this.settings.general.desktopPosition);
    const split = target==="right" ? ws.rightSplit : ws.rootSplit;
    let leaf = ws.getLeavesOfType(VIEW).find(l => l.getRoot()===split);
    if (!leaf) {
      leaf = target==="right" ? ws.getRightLeaf(false) : ws.getLeaf("tab");
      if (!leaf) leaf = ws.getLeaf("tab");
      // Create a separate leaf when the side already contains another tool.
      if (leaf.getViewState().type!=="empty" && leaf.getViewState().type!==VIEW) {
        leaf = target==="right" ? ws.getRightLeaf(true) || ws.getLeaf("tab") : ws.getLeaf("tab");
      }
      await leaf.setViewState({type:VIEW,active:!startup});
    }
    await ws.revealLeaf(leaf);
    if (!startup) ws.setActiveLeaf(leaf,{focus:true});
    if (leaf.view instanceof CalendarView) {
      leaf.view.refreshIfVisible();
      return leaf.view;
    }
    throw new Error("日历视图未能加载");
  }
  showSettings() {
    const s = this.app.setting;
    if (s?.open && s?.openTabById) {s.open();s.openTabById(this.manifest.id);}
    else notify("请在「设置 → Here·Yonder Calendar」中调整日历选项。");
  }
  change(group,key,value) {
    return this.update({...this.settings,[group]:{...this.settings[group],[key]:value}});
  }
  async update(data,persist = true) {
    this.settings = this.themes.normalize(data);
    this.syncRibbon();
    for (const v of this.views) v.screen?.applySettings();
    if (!persist) return;
    const next = this.settings;
    this.saveQueue = this.saveQueue.then(() => this.saveData(next)).catch(() => notify("日历设置保存失败。"));
    return this.saveQueue;
  }
  async onExternalSettingsChange() {
    if (this.themes) await this.update(await this.loadData(),false);
  }
  check() {
    const missing = CHECK.filter(p => !this.app.vault.getAbstractFileByPath(p));
    const qm = this.app.plugins?.getPlugin?.("quick-memo");
    notify(missing.length ? "缺少日历所需文件\n"+missing.join("\n") :
      "日历脚本和模板齐全。"+(qm?.openWorkbenchForDate ? "随心记日期筛选可用。" : "只能打开已有的月度随心记文件。"));
  }
  onunload() {
    this.stopped = true;
    window.clearTimeout(this.timer);
    window.clearTimeout(this.scriptTimer);
    for (const v of this.views) v.onClose();
    this.index?.clear();
  }
};
