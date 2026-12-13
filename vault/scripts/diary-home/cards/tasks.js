const {dialog,field,select,btn,tool,input,node,muted,box,row,dialogButtons}=H;
const marks={todo:"○",partial:"◐",done:"●",canceled:"−"};
function composer(plugin,date,f={}){
  const {api,app}=plugin,cfg=api.config.getConfig();
  const domains=cfg.taskDomains;
  const opts={title:"",domain:domains.find(d=>f.domains?.includes(d.id))?.id||domains[0].id,
    subtype:f.subtypes?.[0]||"",priority:f.priorities?.[0]||"",project:f.projects?.[0]||""};
  dialog(app,"添加待办",(el,close)=>{
    const title=input(field(el,"待办内容"),"",v=>opts.title=v);title.placeholder="准备做什么？";
    input(field(el,"日期"),date,v=>date=v,"date");
    select(field(el,"分类"),Object.fromEntries(domains.map(d=>[d.id,d.label])),opts.domain,v=>{
      opts.domain=v;opts.subtype="";subtypes();
    });
    const sub=box(el,"sub");
    function subtypes(){
      sub.replaceChildren();
      const list=domains.find(d=>d.id===opts.domain)?.subtypes||[];
      if(!list.includes(opts.subtype))opts.subtype="";
      select(field(sub,"细分类"),{"":"不指定",...Object.fromEntries(list.map(k=>[k,k]))},opts.subtype,v=>opts.subtype=v);
    }
    subtypes();
    const projects=Object.fromEntries(cfg.workProjects.map(p=>[p.label,p.label]));
    if(!Object.hasOwn(projects,opts.project))opts.project="";
    select(field(el,"课题"),{"":"不指定",...projects},opts.project,v=>opts.project=v);
    select(field(el,"优先级"),{"":"不指定",P1:"P1",P2:"P2",P3:"P3"},opts.priority,v=>opts.priority=v);
    const save=dialogButtons(el,close,"添加",async()=>{
      if(!opts.title.trim())return title.focus();
      if(await api.add(date,opts))close();
    });
    title.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)save.click();};title.focus();
  });
}
async function draw({plugin,el,api,page,c,date,local,again,alive}){
  const filter=H.scope(page,c),kind=c.range||(c.type==="today"?"daily":page.range||"daily");
  const limit=local.limit||c.limit||10;
  const history=c.type==="history";
  const rows=history?await api.history(date,limit,filter,alive):(await api.taskRows(kind,date)).filter(t=>H.matches(t,filter));
  if(!alive())return;
  if(c.type==="links"){
    const linked=rows.filter(t=>t.links?.length);
    if(!linked.length)return muted(el,"当前范围内还没有关联资料。");
    for(const t of linked.slice(0,limit)){
      muted(el,t.label);api.links?.render(el,t.links,{sourcePath:t.path,newTab:true});
    }
    if(linked.length>limit)btn(el,"查看更多",()=>{local.limit=limit+10;again();});
    return;
  }
  const top=row(el);
  if(!history){
    const total=rows.filter(t=>!t.canceled).length,done=rows.filter(t=>t.completed).length;
    muted(top,H.ranges[kind]+" · 完成 "+done+" / "+total);
    tool(top,"添加待办","plus",()=>composer(plugin,date,filter));
    if(total){
      const p=node(el,"progress","progress");p.max=total;p.value=done;p.setAttribute("aria-label","完成进度");
    }
    if(c.summary)return muted(el,"阶段完成 "+rows.filter(t=>t.partial).length+" · 待办 "+rows.filter(t=>t.status==="todo").length+" · 略过 "+(rows.length-total));
  }
  if(!rows.length)muted(el,history?"没有未完成的历史待办。":"当前范围内没有待办。");
  let day="";
  for(const t of rows.slice(0,limit)){
    if(t.date!==day&&(history||kind!=="daily")){day=t.date;muted(el,day);}
    const wrap=box(el,"entry"),line=box(wrap,"task");
    line.dataset.status=t.status;
    const toggle=btn(line,marks[t.status],e=>api.set(t,api.tasks.nextStatus(t.status,e)),"mark");
    toggle.setAttribute("aria-label",H.states[t.status]+"，切换状态");
    const title=btn(line,t.label,()=>plugin.file(t.path),"taskname");
    title.title="查看原日记";
    if(t.priority)node(title,"small","priority",t.priority);
    tool(line,"选择状态或打开原日记","more-horizontal",async()=>{
      const value=await H.choice(plugin.app,t.label,[...Object.entries(H.states),["open","查看原日记"]]);
      if(value==="open")await plugin.file(t.path);
      else if(value)await api.set(t,value);
    });
    if(c.showLinks!==false&&t.links?.length)api.links?.render(wrap,t.links,{sourcePath:t.path,newTab:true});
  }
  if(rows.length>limit)btn(el,"加载更多",()=>{local.limit=limit+10;again();});
}
H.composer=composer;
Object.assign(H.renderers,{history:draw,today:draw,tasks:draw,links:draw});
