const O=require("obsidian");
const {Plugin,PluginSettingTab,ItemView,Modal,Notice,Platform}=O;
const VIEW="hy-home", LOCAL="here-yonder.home.device.v1";
const TRUSTED="24f6590d5697fd573d257854645a9cecf18a3364f894d59563c3e0acbb523a31";
const parts=["registry","presets","pages","data","layout","cards/tasks","cards/schedule","cards/calendar",
  "cards/modules","cards/memo","cards/review","cards/shortcuts","editor","settings","render"];
const conf="日记/配置/diary-config.json";
const dirs=["日记/日记","日记/周记","日记/季记","日记/年记","日记/配置",
  ...["工作","运动","热量","财务"].map(k=>"日记/模块/"+k),"00_Inbox_收集箱/个人随记/随心记流"];
function configOK(s){
  try{
    const d=JSON.parse(s);
    return d.version===1&&Array.isArray(d.taskDomains)&&d.taskDomains.length>0&&
      d.taskDomains.every(x=>x&&typeof x.id==="string"&&x.id&&typeof x.label==="string"&&Array.isArray(x.subtypes))&&
      ["workProjects","memoPresetTags","promoteTargets","customModules"].every(k=>Array.isArray(d[k]));
  }catch{return false;}
}
async function digest(text){
  const bytes=await globalThis.crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
class Setup{
  constructor(app){this.app=app;this.v=app.vault;this.adapter=this.v.adapter;this.dir=this.v.configDir+"/plugins/hy-home";}
  async resources(){
    const text=await this.adapter.read(this.dir+"/resources.json");
    if(await digest(text)!==TRUSTED)throw Error("离线资源校验未通过，请从同一版本重新复制 Home 插件。");
    const pack=JSON.parse(text);
    if(pack.version!==1||!configOK(pack.files[conf]))throw Error("恢复资源版本不兼容。");
    return pack.files;
  }
  async check(path,folder=false){
    const names=path.split("/");
    if(names.some(x=>!x||x.startsWith(".")||/[\\:]/.test(x)))throw Error("路径无效");
    for(let n=1;n<=names.length;n++){
      const p=names.slice(0,n).join("/");
      const f=this.v.getAbstractFileByPath(p);
      const type=f?(Array.isArray(f.children)?"folder":"file"):(await this.adapter.stat(p))?.type;
      if(!type)return "缺失";
      if(type!==(n<names.length||folder?"folder":"file"))return "路径冲突";
    }
    return "已有";
  }
  async scan(){
    const files=await this.resources(),rows=[];
    for(const path of [...dirs,...Object.keys(files)]){
      const folder=dirs.includes(path);
      let state=await this.check(path,folder);
      if(!folder&&state==="已有"){
        try{
          const source=await this.adapter.read(path);
          if(!source.trim()||path===conf&&!configOK(source))state="内容异常，保留原件";
          else if(source!==files[path])state="已有不同版本，保留";
        }catch{state="无法读取，保留";}
      }
      rows.push({path,state,folder,code:!folder&&path!==conf});
    }
    return rows;
  }
  async apply(paths,allowCode){
    if(this.working)throw Error("正在补齐，请稍候。");
    this.working=true;
    try{
      const files=await this.resources(),plan=[];
      for(const p of new Set(paths)){
        const folder=dirs.includes(p);
        if(!folder&&(!Object.hasOwn(files,p)||(!allowCode&&p!==conf)))throw Error("未授权的补齐项目");
        if(await this.check(p,folder)==="路径冲突")throw Error("发现冲突，请先重新检查。");
        plan.push({p,folder});
      }
      let created=0,skipped=0,failed=0;
      for(const {p,folder} of plan){
        try{
          const seg=p.split("/");
          for(let n=1;n<seg.length;n++){
            const parent=seg.slice(0,n).join("/");
            if(await this.check(parent,true)==="缺失"){
              try{await this.v.createFolder(parent);}catch(e){if(await this.check(parent,true)!=="已有")throw e;}
            }
          }
          const state=await this.check(p,folder);
          if(state==="已有"){skipped++;continue;}
          if(state!=="缺失")throw Error("路径冲突");
          if(folder)await this.v.createFolder(p);else await this.v.create(p,files[p]);
          created++;
        }catch{failed++;}
      }
      return {created,skipped,failed};
    }finally{this.working=false;}
  }
  async diagnostics(){
    const app=this.app,adapter=this.adapter,cd=this.v.configDir,rows=[];
    async function json(s){
      try{return JSON.parse(await adapter.read(cd+"/"+s+".json"));}catch{return null;}
    }
    for(const [id,name] of Object.entries({"hy-home":"首页","hy-calendar":"日历","hy-theme":"主题中心",
      "quick-memo":"随心记","diary-reminder":"日记提醒",dataview:"Dataview",quickadd:"QuickAdd","templater-obsidian":"Templater"})){
      if(Platform.isMobile&&id==="diary-reminder")continue;
      const installed=await adapter.exists(cd+"/plugins/"+id+"/main.js");
      const live=app.plugins?.plugins?.[id];
      let info=live?"已启用":installed?"未启用":"未安装";
      if(id==="dataview"&&live){
        const flags=live.settings||await json("plugins/dataview/data");
        info+=flags?.enableDataviewJs?" · JS 已开启":" · 请启用 JavaScript 查询";
        if(flags?.refreshEnabled!==false)info+=" · 建议关闭自动刷新";
      }
      rows.push([name,info]);
    }
    const dn=await json("daily-notes"),tp=await json("templates");
    for(const [id,name] of [["daily-notes","每日笔记"],["templates","模板"]]){
      const active=app.internalPlugins?.plugins?.[id]?.enabled;
      const good=id==="daily-notes"?dn?.folder==="日记/日记"&&dn.format==="YYYY-MM-DD"&&
        dn.template?.replace(/\.md$/,"")==="模板/日记模板":tp?.folder==="模板";
      rows.push([name,(active?"已启用":"未启用或无法判断")+(good?" · 路径一致":" · 路径不同或未设置，保留")]);
    }
    const ap=await json("appearance");
    for(const s of ["qingci-ink","diary-dashboard-v2"]){
      rows.push([s,!await adapter.exists(cd+"/snippets/"+s+".css")?"缺少片段":ap?.enabledCssSnippets?.includes(s)?"已开启":"请检查片段开关"]);
    }
    const style=await json("plugins/obsidian-style-settings/data"),number=await json("plugins/number-headings-obsidian/data");
    rows.push(["标题间距",style?.["anuppuccin-theme-settings@@anp-header-margin-toggle"]===false?"关闭":"请核对 Style Settings"],
      ["自动编号",number?.auto===true?"建议关闭":"未启用或未配置"]);
    return rows;
  }
}
const notify=text=>new Notice(text);
function dialog(app,title,build){
  const modal=new Modal(app);
  modal.titleEl.setText(title);modal.modalEl.classList.add("hy-home-modal");
  modal.contentEl.classList.add("hy-home-dialog");
  modal.open();
  Promise.resolve().then(()=>build(modal.contentEl,()=>modal.close(),modal)).catch(()=>notify("请检查首页组件是否齐全。"));
  return modal;
}
function choice(app,title,options){
  return new Promise(resolve=>{
    const m=dialog(app,title,(el,close)=>{
      for(const [value,text] of options){
        el.createEl("button",{text}).onclick=()=>{resolve(value);close();};
      }
      el.createEl("button",{text:"取消"}).onclick=close;
    });
    m.onClose=()=>resolve(null);
  });
}
function setupDialog(plugin){
  const {setup,app}=plugin;
  dialog(app,"检查与补齐",async(el,close)=>{
    el.createEl("p",{text:"先检查，再决定补齐哪些内容。已有文件和个人设置会保留。"});
    const table=el.createDiv({cls:"hy-home-diagnostics"});
    for(const [key,val] of await setup.diagnostics()){
      table.createSpan({text:key});table.createSpan({text:val});
    }
    el.createEl("p",{text:"每日笔记建议使用 日记/日记、YYYY-MM-DD 和 模板/日记模板.md。完整看板需要在社区插件中安装 Dataview 并开启 JavaScript 查询。"});
    const rows=await setup.scan(),boxes=[];
    const groups=el.createDiv({cls:"hy-home-row"});
    const exists=el.createEl("details");exists.createEl("summary",{text:"查看已有文件和配置差异"});
    for(const row of rows){
      if(row.state==="缺失"){
        const label=el.createEl("label");
        const input=label.createEl("input",{type:"checkbox"});
        label.createSpan({text:(row.code?"运行资源 · ":"")+row.path});boxes.push([input,row]);
      }else (row.state==="已有"||row.state.includes("不同版本")?exists:el).createDiv({text:row.path+" · "+row.state});
    }
    if(!boxes.length)el.createEl("p",{text:"没有可补齐的缺失项。"});
    const check=el.createEl("button",{text:"重新检查"});
    check.onclick=()=>{close();setupDialog(plugin);};
    if(!boxes.length)return;
    for(const [code,label] of [[false,"选择缺失目录与配置"],[true,"选择缺失的运行资源"]]){
      const group=boxes.filter(([,row])=>row.code===code);
      if(!group.length)continue;
      const select=groups.createEl("button",{text:label+" · "+group.length});
      select.onclick=()=>{
        const enabled=!group.every(([box])=>box.checked);
        for(const [box] of group)box.checked=enabled;
        select.textContent=(enabled?"取消":"")+label+" · "+group.length;
      };
    }
    const apply=el.createEl("button",{text:"补齐所选内容",cls:"mod-cta"});
    apply.onclick=async()=>{
      apply.disabled=true;
      try{
        const chosen=boxes.filter(([box])=>box.checked).map(([,row])=>row);
        if(!chosen.length)return notify("请勾选要创建的内容。");
        const code=chosen.some(x=>x.code);
        if(!await choice(app,"创建 "+chosen.length+" 项"+(code?"，包含可执行脚本或动态模板。请确认来源可信。":"？"),[[true,"确认创建"]]))return;
        const r=await setup.apply(chosen.map(x=>x.path),code);
        notify("已创建 "+r.created+"，跳过 "+r.skipped+"，失败 "+r.failed);
        close();plugin.retry();setupDialog(plugin);
      }catch(e){notify(e.message);}finally{apply.disabled=false;}
    };
  });
}

class HomeView extends ItemView{
  getViewType(){return VIEW;}
  getDisplayText(){return "寰宇首页";}
  getIcon(){return "house";}
  async onOpen(){
    this.plugin.views.add(this);
    await this.loadHome();
  }
  async loadHome(){
    this.screen?.destroy();
    const el=this.contentEl;el.empty();el.classList.add("hy-home-root");
    try{
      await this.plugin.ready();
      if(!this.plugin.views.has(this))return;
      this.screen=this.plugin.H.render(this.plugin,this,el);
    }catch{
      el.createEl("h2",{text:"寰宇首页"});
      el.createEl("p",{text:"共享脚本、业务配置或首页设置缺失或损坏。保留了原有文件，请检查同版本组件。"});
      el.createEl("button",{text:"检查与补齐"}).onclick=()=>setupDialog(this.plugin);
      el.createEl("button",{text:"重新加载"}).onclick=()=>this.plugin.retry();
    }
  }
  async onClose(){this.plugin.views.delete(this);this.screen?.destroy();this.screen=null;}
}
class Tab extends PluginSettingTab {
  display(){
    const el=this.containerEl;el.empty();
    el.createEl("button",{text:"检查与补齐"}).onclick=()=>setupDialog(this.plugin);
    this.plugin.ready().then(()=>this.plugin.H.settings(this.plugin,el)).catch(()=>el.createEl("p",{text:"请检查首页组件。"}));
  }
}
class Home extends Plugin{
  async onload(){
    this.setup=new Setup(this.app);
    this.views=new Set();this.queue=Promise.resolve();this.local=this.app.loadLocalStorage(LOCAL)||{};
    this.registerView(VIEW,leaf=>Object.assign(new HomeView(leaf),{plugin:this}));
    this.addRibbonIcon("house","打开寰宇首页",()=>this.run(()=>this.open()));
    this.addSettingTab(new Tab(this.app,this));
    const cmd=(id,name,fn)=>this.addCommand({id,name,callback:()=>this.run(fn)});
    cmd("open","打开寰宇首页",()=>this.open());
    cmd("setup","检查与补齐",()=>setupDialog(this));
    cmd("hub","打开原日记中心",()=>this.file("日记/00_日记中心.md"));
    for(const [id,name] of Object.entries({next:"下一个首页",previous:"上一个首页",create:"创建首页",edit:"编辑当前首页",
      manage:"管理首页",device:"本机布局",add:"快速添加待办",reset:"恢复当前预设",refresh:"刷新首页",wizard:"首次设置",cards:"添加卡片"})){
      cmd(id,name,async()=>{const v=await this.open();v.screen?.command(id);});
    }
    const changed=(file,old)=>{
      const paths=[file?.path,old].filter(x=>typeof x==="string");
      if(paths.some(p=>this.api?.index.affected(p)||p.startsWith("日记/模块/"))){
        clearTimeout(this.timer);
        this.timer=setTimeout(()=>{this.api?.clear();this.refresh();},250);
      }
    };
    this.app.workspace.onLayoutReady(()=>{
      if(this.stopped)return;
      for(const key of ["modify","delete","create","rename"])this.registerEvent(this.app.vault.on(key,changed));
      const resume=()=>{if(!document.hidden&&this.api){this.api.clear();this.refresh();}};
      this.registerDomEvent(document,"visibilitychange",resume);
      this.registerInterval(window.setInterval(()=>{
        for(const v of this.views)v.screen?.clock();
      },30000));
      this.run(async()=>{
        const start=this.local.start||((await this.loadData())?.start)||"restore";
        if(!this.stopped&&start==="home"&&!this.app.workspace.getLeavesOfType(VIEW).length)await this.open();
      });
    });
  }
  async run(fn){try{await fn();}catch{notify("操作未完成，请检查首页依赖。");}}
  async source(path){
    const f=this.app.vault.getAbstractFileByPath("scripts/"+path+".js");
    if(!f)throw Error("缺少共享脚本");
    return this.app.vault.read(f);
  }
  async file(path){
    const file=this.app.vault.getAbstractFileByPath(path);
    if(!file||file.children)return notify("未找到这篇笔记。");
    return this.app.workspace.getLeaf("tab").openFile(file);
  }
  async open(){
    const ws=this.app.workspace;
    let leaf=ws.getLeavesOfType(VIEW)[0];
    if(!leaf){
      leaf=ws.getLeaf("tab");await leaf.setViewState({type:VIEW,active:true});
    }
    await ws.revealLeaf(leaf);ws.setActiveLeaf(leaf,{focus:true});return leaf.view;
  }
  ready(){return this.loading??=this.init().catch(e=>{this.loading=null;throw e;});}
  async init(){
    const H={dialog,choice,notify,configOK,setupDialog,renderers:{}};
    for(const part of parts){
      const source=await this.source("diary-home/"+part);
      new Function("H","O",source)(H,O);
    }
    this.H=H;
    this.api=await H.data(this);
    this.data=await this.disk();
    this.showGuide=!this.local.guided;
  }
  async disk(){
    const file=this.setup.dir+"/data.json";
    const d=await this.setup.adapter.exists(file)?JSON.parse(await this.setup.adapter.read(file)):null;
    if(d===null&&await this.setup.adapter.exists(file))throw Error("配置内容为空。");
    if(d!==null&&(typeof d!=="object"||Array.isArray(d)||
      ("start" in d&&!["home","restore"].includes(d.start))||
      ("demo" in d&&typeof d.demo!=="boolean")))throw Error("首页配置格式异常，已保留原件。");
    if(d===null||(d.schemaVersion===1&&!Object.hasOwn(d,"pages")&&Object.keys(d).every(k=>["schemaVersion","start","demo"].includes(k))))
      return {...this.H.defaults(this.api.config.identity,d?.start),demo:d?.demo===true};
    if(!this.H.valid(d))throw Error("配置异常，已暂停保存。");
    return d;
  }
  save(base,next){
    const write=this.queue.then(async()=>{
      const merged=this.H.merge(base,next,await this.disk());
      if(!this.H.valid(merged))throw Error("页面设置无效。");
      await this.saveData(merged);this.data=merged;
      this.refresh(true);
    });
    this.queue=write.catch(()=>{});return write;
  }
  localSave(next){
    this.app.saveLocalStorage(LOCAL,next);this.local=next;this.refresh(true);
  }
  refresh(layout=false){for(const v of this.views)v.screen?.refresh(layout);}
  async onExternalSettingsChange(){
    if(!this.data)return;
    try{
      await this.queue;
      const d=await this.disk();
      if(!this.H.same(this.data,d)){this.data=d;this.refresh(true);}
    }catch{notify("外部设置暂时无法读取，保留当前布局。");}
  }
  retry(){
    if(!this.api)this.loading=null;
    for(const v of this.views)if(!v.screen)v.loadHome();
    this.api?.clear();this.refresh();
  }
  onunload(){
    this.stopped=true;clearTimeout(this.timer);
    for(const v of this.views)v.screen?.destroy();
    this.views.clear();this.api?.clear();
  }
}
module.exports=Home;
module.exports.setupTest={Setup,configOK,digest};
