const {btn,tool,header,muted,dialog,field,input,textRow,box,select,selectRow,check,checks,dialogButtons,row,clone,move}=H;
const named=arr=>Object.fromEntries(arr.map(v=>[v,v]));
function filters(el,api,obj){
  const cfg=api.config.getConfig(),domains=cfg.taskDomains;
  checks(el,"分类",Object.fromEntries(domains.map(d=>[d.id,d.label])),obj,"domains");
  checks(el,"细分类",named(domains.flatMap(d=>d.subtypes)),obj,"subtypes");
  checks(el,"课题",named(cfg.workProjects.map(p=>p.label)),obj,"projects");
  checks(el,"状态",H.states,obj,"states");
  checks(el,"优先级",named(["P1","P2","P3"]),obj,"priorities");
  tags(el,"自由标签",obj);
}
function tags(el,name,obj){
  input(field(el,name),(obj.tags||[]).join("，"),v=>{
    obj.tags=v.split(/[，,\s]+/).map(t=>t.replace(/^#/,"")).filter(Boolean);
  }).placeholder="多个标签用逗号隔开";
}
function order(el,items,i,update,all=false){
  const go=n=>{move(items,i,n);update();};
  if(all)tool(el,"移至顶部","chevrons-up",()=>go(0));
  tool(el,"上移","arrow-up",()=>go(i-1));
  tool(el,"下移","arrow-down",()=>go(i+1));
  if(all)tool(el,"移至底部","chevrons-down",()=>go(items.length-1));
}
function editPage(plugin,page,accept){
  const p=clone(page);
  dialog(plugin.app,"编辑首页",(el,close)=>{
    muted(el,"页面名称、内容和筛选条件随仓库共享。本机顺序可在「本机布局」单独设置。");
    textRow(el,"导航名称",p,"name");
    const icons=O.getIconIds?.()||["house","book","feather","activity","folder","star"];
    const r=row(el);H.icon(r,p.icon);
    select(r,named([...new Set([p.icon,...icons])]),p.icon,v=>{p.icon=v;O.setIcon(r.firstChild,v);},"页面图标");
    textRow(el,"页面标题",p,"title");
    const verse=textRow(el,"页面题句",p,"verse");
    if(p.preset)btn(el,"恢复预设题句",()=>{
      verse.value=p.verse=H.preset(p.preset,plugin.api.config.identity).verse;
    },"link");
    const opts=row(el);
    for(const [k,name] of Object.entries({showTitle:"标题",showVerse:"题句",showDate:"日期",showActions:"快捷操作"}))
      check(opts,name,p[k],v=>p[k]=v);
    selectRow(el,"页面宽度",p,"width",{compact:"紧凑 1080",standard:"标准 1280",wide:"宽屏 1480",fluid:"自适应"});
    selectRow(el,"卡片间距",p,"gap",{small:"紧凑",normal:"标准",large:"宽松"});
    selectRow(el,"默认时间",p,"range",{daily:"当天",weekly:"本周",monthly:"本月"});
    header(el,"任务与关联资料的默认筛选");
    filters(el,plugin.api,p.filters??={});
    dialogButtons(el,close,"应用",()=>{p.name=p.name.trim();if(!p.name)throw Error("请填写名称。");accept(p);close();});
  });
}
function manage(s){
  const {plugin}=s;
  dialog(plugin.app,"管理我的首页",(el,close)=>{
    function draw(){
      el.replaceChildren();muted(el,"调整后回到首页点击「保存」。隐藏和删除页面不会删除笔记。");
      const d=s.edit.d;
      for(const [i,p] of d.pages.entries()){
        const r=row(el);
        H.icon(r,p.icon);btn(r,p.name,()=>{if(p.enabled){s.switchTo(p.id);close();}},"link");
        const change=fn=>{s.change(fn);draw();};
        tool(r,"上移","arrow-up",()=>change(t=>move(t.pages,i,i-1)));
        tool(r,"下移","arrow-down",()=>change(t=>move(t.pages,i,i+1)));
        btn(r,p.id===d.defaultPage?"默认":"设为默认",()=>change(t=>{t.pages[i].enabled=true;t.defaultPage=p.id;}));
        btn(r,"编辑",()=>editPage(plugin,p,q=>change(t=>t.pages[i]=q)));
        btn(r,"复制",()=>change(t=>t.pages.splice(i+1,0,H.duplicate(p))));
        btn(r,p.enabled?"隐藏":"显示",()=>change(t=>t.pages[i].enabled=!p.enabled));
        if(p.preset)btn(r,"恢复",async()=>{
          if(await H.choice(plugin.app,"恢复预设的初始内容？",[[true,"恢复"]]))
            change(t=>t.pages[i]={...H.preset(p.preset,plugin.api.config.identity),id:p.id,enabled:p.enabled});
        });
        tool(r,"删除","trash-2",async()=>{
          if(await H.choice(plugin.app,"删除「"+p.name+"」的布局？",[[true,"删除页面"]]))change(t=>t.pages.splice(i,1));
        });
      }
      const r=row(el);
      btn(r,"新建首页",()=>{close();create(s);},"primary","plus");
      btn(r,"完成",close);
    }
    draw();
  });
}
function create(s){
  const {plugin}=s;
  dialog(plugin.app,"创建首页",(el,close)=>{
    function add(p){
      close();
      editPage(plugin,p,q=>{s.change(t=>t.pages.push(q));s.switchTo(q.id);});
    }
    btn(el,"空白页面",()=>add(H.preset("",plugin.api.config.identity)),"primary","plus");
    btn(el,"复制当前页面",()=>add(H.duplicate(s.page())),"","copy");
    header(el,"从预设添加");
    const r=box(el,"choices");
    for(const [k,n,ic] of H.presets)btn(r,n,()=>add(H.preset(k,plugin.api.config.identity)),"",ic);
  });
}
function library(s){
  dialog(s.plugin.app,"添加卡片",(el,close)=>{
    const r=row(el);
    let query="",kind="";
    input(r,"",v=>{query=v;draw();}).placeholder="搜索卡片";
    select(r,{"":"全部",...named(Object.values(H.types).map(t=>t[1]))},"",v=>{kind=v;draw();},"卡片类别");
    const grid=box(el,"choices");
    function draw(){
      grid.replaceChildren();
      for(const [k,[name,cat,ic]] of Object.entries(H.types)){
        if(!name.includes(query)||kind&&kind!==cat)continue;
        btn(grid,name,()=>{s.mutate(p=>{p.cards.push(H.card(k,["title","actions","period"].includes(k)?12:6));if(k==="actions")p.showActions=true;});close();},"",ic);
      }
    }
    draw();
  });
}
function notes(el,c,plugin){
  const list=c.notes??=[];
  const items=box(el,"notes"),results=box(el,"notes");
  function draw(){
    items.replaceChildren();
    list.forEach((n,i)=>{
      const r=row(items);
      const inp=input(r,n.name,v=>n.name=v);inp.title=n.path;
      order(r,list,i,draw);tool(r,"移除","x",()=>{list.splice(i,1);draw();});
    });
  }
  const search=input(field(el,"查找笔记或目录"),"",q=>{
    results.replaceChildren();
    if(!q.trim())return;
    const found=plugin.app.vault.getAllLoadedFiles().filter(f=>(f.children||f.extension==="md")&&H.safePath(f.path)&&f.path.toLowerCase().includes(q.toLowerCase()));
    for(const file of found.slice(0,20))btn(results,file.path,()=>{
      list.push({name:file.basename||file.name,path:file.path});draw();search.value="";results.replaceChildren();
    },"link");
  });
  el.appendChild(results);draw();
}
function shortcuts(el,c){
  c.actions??=["add","capture","daily","hub"];c.names??={};
  const list=box(el,"actions");
  function draw(){
    list.replaceChildren();
    c.actions.forEach((k,i)=>{
      const r=row(list);muted(r,H.actions[k]);
      input(r,c.names[k]||H.actions[k],v=>c.names[k]=v);
      order(r,c.actions,i,draw);tool(r,"移除","x",()=>{c.actions.splice(i,1);draw();});
    });
    const r=row(list);
    for(const [k,label] of Object.entries(H.actions))if(!c.actions.includes(k))btn(r,label,()=>{c.actions.push(k);draw();},"link","plus");
  }
  draw();
}
function cardSettings(s,source){
  const {plugin}=s,api=plugin.api,c=clone(source),t=c.type;
  dialog(plugin.app,"卡片设置",(el,close)=>{
    textRow(el,"卡片名称",c,"title").placeholder=H.types[t]?.[0]||t;
    selectRow(el,"卡片宽度",c,"width",Object.fromEntries(Array.from({length:10},(_,i)=>[i+3,(i+3)+" / 12"])));
    selectRow(el,"显示数量",c,"limit",{5:"5",10:"10",20:"20",50:"50"});
    check(el,"显示卡片",c.enabled,v=>c.enabled=v);
    check(el,"默认折叠",c.collapsed,v=>c.collapsed=v);
    if(["tasks","links","memo","work","activity","calories","module","review"].includes(t)){
      selectRow(el,"时间范围",c,"range",t==="review"?{weekly:"本周",monthly:"本月",quarterly:"本季",yearly:"本年"}:
        {...(["tasks","links"].includes(t)?{"":"跟随页面"}:{}),daily:"当天",weekly:"本周",monthly:"本月"});
    }
    if(["tasks","today","history","links"].includes(t)){
      selectRow(el,"任务来源",c,"scope",{inherit:"跟随当前页面",all:"全部记录",custom:"单独设置"});
      muted(el,"以下筛选仅在「单独设置」时使用。");
      filters(el,api,c.filters??={});
      if(t!=="links")check(el,"显示关联资料",c.showLinks!==false,v=>c.showLinks=v);
      if(t==="tasks")check(el,"只显示统计",c.summary,v=>c.summary=v);
    }
    if(t==="goals")checks(el,"状态",H.states,c.filters??={},"states");
    if(t==="title")btn(el,"编辑标题与题句",()=>{close();editPage(plugin,s.page(),q=>s.mutate(p=>Object.assign(p,q)));});
    if(t==="actions")shortcuts(el,c);
    if(t==="notes")notes(el,c,plugin);
    if(t==="period")checks(el,"显示周期",H.periods,c,"periods");
    if(t==="calendar"){
      check(el,"显示周号",c.weeks!==false,v=>c.weeks=v);
      check(el,"显示任务标识",c.markers!==false,v=>c.markers=v);
    }
    if(t==="schedule"){
      selectRow(el,"时段",c,"slot",{"":"全部",...named(api.plan.schedulePeriods)});
      selectRow(el,"内容",c,"side",{both:"计划与实际",plan:"计划",actual:"实际"});
    }
    if(t==="module")selectRow(el,"自定义模块",c,"module",{"":"请选择",...Object.fromEntries(api.plan.customModuleDefs().filter(m=>m.enabled!==false).map(m=>[m.id,m.name]))});
    if(t==="memo"){
      tags(el,"随心记标签",c);
      checks(el,"灵感状态",{inbox:"闪念",growing:"延伸中",archived:"已归档"},c,"memoStates");
      check(el,"显示记录框",c.capture,v=>c.capture=v);
    }
    if(t==="activity")check(el,"显示训练内容",c.details,v=>c.details=v);
    const options={work:{minutes:"工时",pending:"待跟进"},activity:{minutes:"时长",count:"次数",kcal:"消耗"},
      calories:{count:"餐次",kcal:"摄入"},module:{count:"总数",done:"完成状态"},
      status:{work:"工作",activity:"运动",calories:"热量",reflection:"反思"},
      review:{done:"完成",partial:"阶段完成",pending:"待办",skipped:"略过",rate:"完成率",diary:"日记",reflection:"反思",memo:"随心记"}};
    if(options[t])checks(el,"显示内容",options[t],c,"fields");
    dialogButtons(el,close,"应用",()=>{
      c.width=Number(c.width);c.limit=Number(c.limit);
      const draft=s.locals[c.id]?.draft;
      s.locals[c.id]={draft};
      s.mutate(p=>p.cards[p.cards.findIndex(x=>x.id===c.id)]=c);close();
    });
  });
}
Object.assign(H,{manage,editPage,create,library,cardSettings,order});
