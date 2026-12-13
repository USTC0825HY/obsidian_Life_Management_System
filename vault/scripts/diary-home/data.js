function matches(t,f={}){
  const any=(xs,test)=>!xs?.length||xs.some(test);
  return any(f.states,s=>s===t.status)&&any(f.priorities,x=>x===t.priority)&&
    any(f.projects,s=>s===t.project)&&any(f.tags,s=>t.hashTags?.includes(s))&&
    ((!f.domains?.length&&!f.subtypes?.length)||(t.tags?.length?t.tags:[t])
      .some(tag=>any(f.domains,x=>x===tag.domain)&&any(f.subtypes,x=>x===tag.subtype)));
}
const scope=(p,c)=>c.scope==="all"?{}:c.scope==="custom"?c.filters||{}:p.filters||{};
const days=({start,end})=>{
  const result=[];
  for(let n=Date.parse(start);n<=Date.parse(end)&&result.length<366;n+=86400000)result.push(new Date(n).toISOString().slice(0,10));
  return result;
};
const data=async plugin=>{
  const {app}=plugin,v=app.vault;
  const lookup=path=>v.getAbstractFileByPath(path);
  async function assertConfig(){
    const f=lookup("日记/配置/diary-config.json");
    if(!f||!H.configOK(await v.cachedRead(f)))throw Error("请先检查日记配置。");
  }
  await assertConfig();
  const compile=async(name,bindings={})=>new Function(...Object.keys(bindings),await plugin.source("diary-"+name))(...Object.values(bindings));
  const plan=await compile("plan/data",{app}),tasks=await plan.taskData(),config=await plan.ensureSharedConfig();
  const memo=await compile("memo/data",{app}),model=await compile("calendar/model");
  model.periodKey=memo.periodKey;
  const index=await compile("calendar/index",{app,model});
  const links=await plan.ensureTaskLinks();
  const ui={
    notify:H.notify,
    choose:paths=>H.choice(app,"同日有多份记录，请选择",paths.map(p=>[p,p])),
    confirm:path=>H.choice(app,"创建 "+path+"？",[[true,"使用模板创建"]]),
    open:(file,opts)=>opts?.stay?undefined:plugin.file(file.path),
    showMonth:async key=>{
      const rows=Object.values(await summary("monthly",key+"-01"));
      H.dialog(app,key+" 月度汇总",el=>H.metrics(el,rows));
    }
  };
  const nav=await compile("shared/note-navigation",{app,ui});
  const store=new Map();
  function once(k,fn){
    if(!store.has(k)){
      const value=Promise.resolve().then(fn);
      store.set(k,value);
      value.catch(()=>{if(store.get(k)===value)store.delete(k);});
    }
    return store.get(k);
  }
  function clear(){store.clear();}
  function changed(date){clear();index.invalidateDate(date);plugin.refresh();}
  const range=(kind,date)=>memo.periodRange(kind,"",date);
  const mod=(date,key)=>once("module/"+date+"/"+key,()=>plan.readModuleSummary(date,key));
  const summary=(kind,date,alive)=>{const {start,end}=range(kind,date);return index.getRangeSummary(start,end,model.today(),alive);};
  const taskRows=(kind,date)=>{
    const {start,end}=range(kind,date);
    return once("tasks/"+start+"/"+end,async()=>{
      await plan.ensureSharedConfig();
      return tasks.list(tasks.sources(d=>d>=start&&d<=end));
    });
  };
  const history=async(date,limit,filter,alive)=>{
    const src=tasks.sources(d=>d<date).sort((a,b)=>b.date.localeCompare(a.date));
    const hits=[];
    for(let i=0;i<src.length&&hits.length<=limit&&alive();i+=16){
      const batch=src.slice(i,i+16);
      const rows=await once("history/"+date+"/"+i,()=>tasks.list(batch));
      hits.push(...rows.filter(t=>!t.resolved&&!t.completed&&!t.canceled&&matches(t,filter)));
    }
    return hits.sort((a,b)=>b.date.localeCompare(a.date)||tasks.compare(a,b));
  };
  async function add(date,opts){
    if(!plan.validDate(date))throw Error("请选择有效日期。");
    await assertConfig();
    const file=await nav.openDailyNote(date,{stay:true});
    if(!file)return false;
    if(file.path!==plan.dailyPath(date)||plan.dailyLayout(file,await v.cachedRead(file))!=="plan-v2"){
      await plugin.file(file.path);
      throw Error("请在原日记中添加，已保留输入。");
    }
    await tasks.addTask(date,{...opts,expectedFile:file,requirePlanV2:true});
    changed(date);return true;
  }
  async function set(t,status){
    await tasks.setStatus(t,status);changed(t.date);
  }
  const smallMemo=async(kind,date,tags=[],states=[])=>{
    const period=range(kind,date);
    const entries=[];
    for(const month of new Set(days(period).map(d=>d.slice(0,7)))){
      const file=lookup(memo.STREAM_DIR+"/"+month+".md");
      if(file)entries.push(...await once("memo/"+month,async()=>memo.parseStreamMarkdown(await v.cachedRead(file),file.path)
        .map(({date,status,tags,threads})=>({date,status,tags,threads:{length:threads?.length||0}}))));
    }
    return memo.summarizeMemos(entries.filter(e=>(!tags.length||tags.some(t=>e.tags.includes(t)))&&(!states.length||states.includes(e.status))),period);
  };
  const schedule=date=>once("plan/"+date,async()=>{
    const f=lookup(plan.dailyPath(date));
    if(!f)return [];
    const s=await v.cachedRead(f);
    return plan.dailyLayout(f,s)==="plan-v2"?plan.parseSchedule(s).periods:[];
  });
  const get=id=>app.plugins?.getPlugin?.(id)||app.plugins?.plugins?.[id];
  async function action(id,date,filters={}){
    const qm=get("quick-memo");
    if(id==="add")return H.composer(plugin,date,filters);
    if(id==="capture"){
      if(qm?.openQuickCaptureModal)return qm.openQuickCaptureModal();
      return H.capture(plugin);
    }
    if(id==="article"||id==="memo"){
      if(id==="article")H.notify("在随心记工作台多选素材，点击「整理成文章」。");
      return nav.openMemoForDate(date);
    }
    if(id==="hub"||id==="guide")return plugin.file("日记/"+(id==="hub"?"00_日记中心":"日记系统使用指南")+".md");
    if(id==="theme")return get("hy-theme")?.open?.()??H.notify("请启用主题中心。");
    if(id==="calendar"){
      const cal=get("hy-calendar");
      if(!cal?.show)return H.notify("请启用日历插件。");
      const view=await cal.show();return view.screen?.select(date);
    }
    if(Object.hasOwn(H.periods,id))return nav.openPeriodNote(id,memo.periodKey(date,id));
  }
  return {plan,tasks,memo,config,model,index,nav,links,lookup,mod,summary,taskRows,history,range,
    schedule,smallMemo,add,set,action,once,clear,assertConfig,changed};
};
Object.assign(H,{matches,scope,days,data});
