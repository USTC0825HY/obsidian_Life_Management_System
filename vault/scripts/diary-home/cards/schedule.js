const {box,muted,btn}=H;
H.renderers.schedule=async({el,api,c,date})=>{
  const rows=await api.schedule(date);
  const sources=new Map();
  if(rows.some(r=>[...r.plan,...r.actual].some(item=>item.sourceTaskId))){
    const path=api.plan.dailyPath(date);
    for(const task of await api.taskRows("daily",date)){
      if(task.path===path&&task.taskId)sources.set(task.taskId,sources.has(task.taskId)?null:task);
    }
  }
  const sides=c.side==="plan"?["plan"]:c.side==="actual"?["actual"]:["plan","actual"];
  for(const r of rows){
    if(c.slot&&c.slot!==r.period)continue;
    muted(el,r.period);
    const grid=box(el,"slots");
    for(const s of sides){
      const col=box(grid,"slot");
      muted(col,s==="plan"?"计划":"实际");
      if(!r[s].length)box(col,"empty","—");
      for(const item of r[s]){
        box(col,"item",item.text);
        if(!item.sourceTaskId)continue;
        const source=sources.get(item.sourceTaskId);
        if(!source)muted(col,"原待办不存在或标识重复");
        else if(source.links?.length)api.links.render(col,source.links,{sourcePath:source.path,newTab:true});
      }
    }
  }
  if(!rows.length)muted(el,"还没有当天的标准日程。");
  btn(el,"打开日记",()=>api.action("daily",date),"link");
};
H.renderers.goals=async({el,api,c,date})=>{
  const wk=await api.once("goals/"+date,()=>api.plan.weekFocusForDate(date));
  const tasks=(wk?.items||[]).filter(t=>H.matches(t,c.filters));
  if(!tasks.length)muted(el,"暂无本周目标。");
  tasks.slice(0,c.limit).forEach(t=>box(el,"item",({done:"●",partial:"◐",canceled:"−",todo:"○"})[t.status]+"  "+t.text));
  btn(el,"查看周记",()=>api.action("weekly",date),"link");
};
