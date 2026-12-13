const {row,btn,box,muted,node}=H;
H.renderers.title=({el,page,api,date,plugin,selectDate})=>{
  const identity=api.config.identity;
  const header=box(el,"title");
  if(page.showTitle){
    node(header,"h1","name",page.title);
    if(page.title===identity.name)box(header,"chinese",identity.chinese);
  }
  if(page.showVerse&&page.verse)box(header,"verse",page.verse);
  if(page.showDate){
    const r=row(header);r.classList.add("hy-home-datebar");
    H.tool(r,"前一天","chevron-left",()=>selectDate(shift(-1)));
    const value=H.input(r,date,v=>{if(api.plan.validDate(v))selectDate(v);},"date");
    value.setAttribute("aria-label","浏览日期");
    node(r,"span","muted","星期"+"日一二三四五六"[new Date(date+"T00:00:00Z").getUTCDay()]);
    H.tool(r,"后一天","chevron-right",()=>selectDate(shift(1)));
    if(date!==api.model.today())btn(r,"今天",()=>selectDate(api.model.today()),"link");
    if(plugin.data.start==="home"&&plugin.data.demo)btn(r,"训练示例",()=>selectDate("2026-12-09"),"link");
  }
  function shift(n){return new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10);}
};
H.renderers.actions=({el,c,api,page,date})=>{
  const group=row(el);
  for(const k of c.actions||["add","capture","daily","hub"]){
    if(Object.hasOwn(H.actions,k))btn(group,c.names?.[k]||H.actions[k],()=>api.action(k,date,page.filters),
      k==="add"?"primary":"",({add:"plus",capture:"feather",daily:"book-open",hub:"layout-dashboard",calendar:"calendar-days",theme:"palette"})[k]);
  }
};
H.renderers.period=({el,c,api,date})=>{
  const group=row(el);
  for(const k of c.periods?.length?c.periods:Object.keys(H.periods)){
    if(Object.hasOwn(H.periods,k))btn(group,H.periods[k],()=>api.action(k,date),"link");
  }
};
H.renderers.notes=({el,c,api,plugin})=>{
  if(!c.notes?.length)return muted(el,"在「编辑首页」中选择常用笔记或目录。");
  const group=row(el);
  for(const n of c.notes){
    if(!H.safePath(n.path))continue;
    const f=api.lookup(n.path);
    if(!f){muted(group,(n.name||"笔记")+" · 已移动，请重新选择");continue;}
    if(!f.children)btn(group,n.name||f.basename,()=>plugin.file(f.path),"","bookmark");
    else btn(group,n.name||f.name,()=>H.dialog(plugin.app,n.name||f.name,p=>{
      const children=f.children.filter(x=>x.extension==="md"&&H.safePath(x.path));
      if(!children.length)muted(p,"此目录下没有笔记。");
      children.forEach(x=>btn(p,x.basename,()=>plugin.file(x.path),"link"));
    }),"","folder");
  }
};
