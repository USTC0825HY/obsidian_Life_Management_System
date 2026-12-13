const {btn,muted,box,check,select,field,dialog,dialogButtons,clone,tool,header,row}=H;
function device(plugin,focus){
  const l=clone(plugin.local),d=plugin.data;
  l.cards??={};l.pages??={};
  dialog(plugin.app,"本机布局",(el,close)=>{
    muted(el,"这些设置只保存在本设备上。页面内容与筛选条件仍随仓库共享。");
    check(el,"使用本机独立排序和显隐",l.independent,v=>{l.independent=v;draw();});
    select(field(el,"启动行为"),{"":"跟随仓库",restore:"恢复工作区",home:"打开首页"},l.start||"",v=>l.start=v,"启动行为");
    const screen=box(el,"settings");
    function list(rows,state){
      const items=H.arrange(rows,state,true).filter(x=>x.enabled);
      state.hidden=(state.hidden||[]).filter(id=>items.some(x=>x.id===id));
      items.forEach((x,i)=>{
        const r=row(screen);
        check(r,x.name||x.title||H.types[x.type]?.[0]||x.type,!state.hidden.includes(x.id),on=>{
          state.hidden=on?state.hidden.filter(id=>id!==x.id):[...state.hidden,x.id];
        });
        H.order(r,items,i,()=>{state.order=items.map(x=>x.id);draw();},true);
      });
    }
    function draw(){
      screen.replaceChildren();
      const options=Object.fromEntries(d.pages.filter(p=>p.enabled).map(p=>[p.id,p.name]));
      select(field(screen,"本机启动页"),{"":"仓库默认",...options},l.defaultPage||"",v=>l.defaultPage=v,"本机启动页");
      if(!l.independent)return;
      header(screen,"首页导航");list(d.pages,l.pages);
      if(!options[focus])focus=d.defaultPage;
      select(field(screen,"调整卡片"),options,focus,v=>{focus=v;draw();},"选择页面");
      list(d.pages.find(p=>p.id===focus).cards,l.cards[focus]??={});
    }
    draw();
    btn(el,"恢复共享布局",()=>{plugin.localSave({guided:l.guided});close();});
    dialogButtons(el,close,"保存到本机",()=>{
      if(l.independent&&!H.arrange(d.pages,l.pages).length)throw Error("请至少保留一个首页。");
      if(l.independent&&l.pages.hidden?.includes(l.defaultPage))delete l.defaultPage;
      plugin.localSave(l);close();
    });
  });
}
function wizard(plugin){
  const base=clone(plugin.data),d=clone(base);
  dialog(plugin.app,"选择你的首页",(el,close)=>{
    muted(el,"选择平时需要的页面，以后也可以调整。页面设置随仓库共享。");
    const grid=box(el,"choices");
    const options=box(el,"wizard");
    function draw(){
      grid.replaceChildren();options.replaceChildren();
      d.pages.forEach(p=>{
        const tile=box(grid,"choice");
        check(tile,p.name,p.enabled,on=>{p.enabled=on;draw();});
        muted(tile,H.presets.find(a=>a[0]===p.preset)?.[4]||p.title);
      });
      btn(grid,"创建自己的首页",()=>H.editPage(plugin,H.preset("",plugin.api.config.identity),p=>{d.pages.push(p);draw();}),"link","plus");
      const active=d.pages.filter(p=>p.enabled);
      if(!active.find(p=>p.id===d.defaultPage))d.defaultPage=active[0]?.id;
      select(field(options,"默认首页"),Object.fromEntries(active.map(p=>[p.id,p.name])),d.defaultPage,v=>d.defaultPage=v,"默认首页");
      btn(options,"到主题中心选择配色",()=>plugin.api.action("theme"),"","palette");
      muted(options,"选择配色后立即生效，明暗模式跟随当前设备。");
    }
    draw();
    dialogButtons(el,close,"完成设置",async()=>{
      if(!d.defaultPage)throw Error("至少选择一个首页。");
      await plugin.save(base,d);dismiss(plugin);close();
      for(const v of plugin.views)v.screen?.switchTo(d.defaultPage);
    });
  });
}
function dismiss(plugin){
  plugin.showGuide=false;plugin.localSave({...plugin.local,guided:true});
}
function welcome(el,plugin){
  const area=box(el,"welcome");
  header(area,"你想怎样使用寰宇？");
  muted(area,"先记下一件事，或选择常用的页面。原日记中心和完整日记看板需要 Dataview 的 JavaScript 查询。");
  const r=row(area);
  btn(r,"快速开始",()=>dismiss(plugin),"primary");
  btn(r,"自定义设置",()=>wizard(plugin));
  btn(r,"检查现有配置",()=>H.setupDialog(plugin));
  btn(r,"稍后设置",()=>dismiss(plugin),"link");
}
function settings(plugin,el){
  const p=box(el,"settings");
  header(p,"寰宇首页");
  const go=async name=>{plugin.app.setting?.close?.();(await plugin.open()).screen?.command(name);};
  btn(p,"打开首页",()=>go("open"),"primary","house");
  btn(p,"管理首页",()=>go("manage"));
  btn(p,"选择常用页面",()=>wizard(plugin));
  btn(p,"本机布局与启动页",()=>device(plugin,plugin.data.defaultPage));
  btn(p,"打开原日记中心",()=>plugin.file("日记/00_日记中心.md"));
  btn(p,"使用指南",()=>plugin.api.action("guide"));
  muted(p,"本机设置可选择启动时打开首页，或保留上次工作区。");
}
Object.assign(H,{settings,welcome,wizard,device});
