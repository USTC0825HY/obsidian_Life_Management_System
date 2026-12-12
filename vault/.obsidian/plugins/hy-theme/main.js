const {Plugin, PluginSettingTab, Modal, Notice, Menu, setIcon, Platform} = require("obsidian");

module.exports = class HYTheme extends Plugin {
  async onload() {
    this.dialogs=new Set();
    this.closed=false;
    this.lib={};
    const lib=this.lib;
    const workspace=this.app.workspace;
    try {
      for(const name of ["registry","validation","engine"]){
        await this.loadPart(name);
        if(this.closed)return;
      }
      this.engine=lib.paletteEngine(this.app,{
        read:()=>this.loadData(),
        write:data=>this.saveData(data),
        warn:text=>this.warn(text),
        changed:name=>this.changed(name),
        updated:()=>this.ribbon()
      });
      const engine=this.engine;
      this.mainDoc=document;
      if(typeof activeDocument==="object")engine.attach(activeDocument);
      engine.attach(document);
      workspace.iterateAllLeaves(leaf=>engine.attach(leaf.view?.containerEl?.ownerDocument));
      this.registerEvent(workspace.on("window-open",(_,win)=>engine.attach(win.document)));
      this.registerEvent(workspace.on("window-close",(_,win)=>engine.detach(win.document)));
      this.registerEvent(workspace.on("css-change",()=>{if(typeof activeDocument==="object")engine.attach(activeDocument);engine.refresh();}));
      // Detached Settings in Obsidian 1.15 has no workspace leaf and emits no
      // window-open. Observe only the active document identity on desktop.
      if(Platform?.isDesktop && typeof activeDocument==="object"){
        let last=document;
        this.registerInterval(window.setInterval(()=>{
          const doc=activeDocument;
          if(doc?.body && doc!==last){
            last=doc;
            if(doc!==document)engine.attach(doc);
          }
        },250));
      }
      this.registerDomEvent(document,"visibilitychange",()=>{
        if(!document.hidden)this.run(()=>engine.reload());
      });
      await engine.reload(true);
      if(this.closed)return;
      const cmds=[
        ["open","打开主题中心",()=>this.open()],
        ["next","切换到下一主题",()=>engine.step()],
        ["previous","切换到上一主题",()=>engine.step(-1)],
        ["favorites","切换收藏主题",()=>engine.step(1,true)],
        ["decoration","切换背景装饰",()=>engine.update({enabled:!engine.current(this.mainDoc).enabled,plain:false})],
        ["plain","切换纯色模式",()=>engine.update({plain:!engine.state().prefs.plain})],
        ["qingci","恢复青瓷墨竹",()=>engine.restore()],
        ["edit","编辑自定义主题",()=>this.open("edit",engine.state().active)],
        ["shared","恢复仓库配色",()=>engine.useLocal(false)]
      ];
      for(const [id,name,fn] of cmds)this.addCommand({id,name,callback:()=>this.run(fn)});
      const plugin=this;
      this.tab=new class extends PluginSettingTab {
        display() {
          const el=this.containerEl;
          plugin.engine.attach(el.ownerDocument);
          el.empty();
          const host=el.createDiv("hy-theme-panel");
          plugin.run(async()=>{
            const ui=await plugin.ui();
            if(host.parentElement&&!plugin.closed)ui.settings(host);
          });
        }
      }(this.app,this);
      this.addSettingTab(this.tab);
    } catch (_) {
      this.onunload();
      new Notice("HY Theme 初始化失败，请检查 scripts/diary-theme 与青瓷主题文件");
    }
  }
  async loadPart(name) {
    // The executable files come exclusively from the fixed distribution list above and below.
    const text=await this.app.vault.adapter.read("scripts/diary-theme/"+name+".js");
    Object.assign(this.lib,new Function("lib",text)(this.lib));
  }
  async ui(){
    if(!this.interface){
      this.interface=(async()=>{
        for(const name of ["editor","settings"])await this.loadPart(name);
        return this.lib.createUI(this,{setIcon,Menu});
      })().catch(e=>{this.interface=null;throw e;});
    }
    return this.interface;
  }
  async open(kind="switch",id=null,copy=false,after=null) {
    const view=await this.ui();
    if(this.closed)return;
    const plugin=this;
    class Dialog extends Modal {
      onOpen(){
        plugin.dialogs.add(this);
        plugin.engine.attach(this.contentEl.ownerDocument);
        this.modalEl.addClass("hy-theme-modal");
        this.contentEl.addClass("hy-theme-panel");
        this.titleEl.setText(({switch:"Diary & Memo OS 主题中心",edit:copy||!id||!id.startsWith("user-")?"创建我的主题":"编辑主题",settings:"外观偏好",import:"导入主题",export:"导出主题",confirm:"请确认"})[kind]);
        plugin.run(()=>view.show(kind,this,id,copy));
      }
      onClose(){
        this.contentEl.empty();plugin.dialogs.delete(this);
        if(!plugin.closed && after)plugin.run(after);
      }
    }
    new Dialog(this.app).open();
  }
  ribbon() {
    if(this.closed)return;
    const enabled=this.engine.state().data.ribbon;
    if(enabled&&!this.icon)this.icon=this.addRibbonIcon("palette","Diary & Memo OS 主题中心",()=>this.run(()=>this.open()));
    else if(!enabled&&this.icon){this.icon.remove();this.icon=null;}
  }
  async run(action){
    try{return await action();}catch(e){this.warn(e?.message||"操作未完成，请检查主题资源");}
  }
  warn(s){if(!this.closed)new Notice("HY Theme · "+s);}
  changed(name){
    this.toast?.hide();
    const frag=this.mainDoc.createDocumentFragment();
    const btn=this.mainDoc.createElement("button");
    btn.textContent="撤销";
    btn.addEventListener("click",e=>{e.stopPropagation();this.toast?.hide();this.run(()=>this.engine.previous());},{once:true});
    frag.append("已切换至 "+name+"  ",btn);
    this.toast=new Notice(frag,4500);
  }
  onExternalSettingsChange(){if(!this.closed&&this.engine)return this.run(()=>this.engine.reload());}
  onunload(){
    this.closed=true;
    for(const d of this.dialogs||[])d.close();
    this.engine?.stop();this.toast?.hide();this.icon?.remove();this.icon=null;
  }
};
