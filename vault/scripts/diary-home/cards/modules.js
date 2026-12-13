const {muted,box,btn}=H;
const numeric=(x,u)=>x==null?"—":x+" "+u;
const total=(rows,key)=>rows.some(r=>r[key]!=null)?rows.reduce((s,r)=>s+(r[key]||0),0):null;
async function draw({api,el,c,plugin,date,alive}){
  const key=c.type==="module"?c.module:c.type;
  const def=api.plan.customModuleDefs().find(d=>d.id===key&&d.enabled!==false);
  if(c.type==="module"&&!def)return muted(el,"请在卡片设置中选择已启用的自定义模块。");
  const days=H.days(api.range(c.range||"daily",date)).filter(d=>d<=date);
  const rows=[];
  for(let i=0;i<days.length;i+=4){
    if(!alive())return;
    const group=await Promise.all(days.slice(i,i+4).map(async day=>{
      const data=await api.mod(day,key);
      return data&&{...data,date:day};
    }));
    rows.push(...group.filter(Boolean));
  }
  muted(el,(H.ranges[c.range||"daily"]||"当天")+" · 全部"+(def?.name||H.types[c.type][0])+"，不按课题拆分");
  if(!rows.length)return muted(el,"暂无记录。请从原日记进入模块。");
  const show=(id,text)=>{if(!c.fields?.length||c.fields.includes(id))box(el,"item",text);};
  if(key==="work"){
    show("minutes","总工时　"+numeric(total(rows,"minutes"),"分钟"));
    show("pending","待跟进　"+total(rows,"pending")+" 项");
  }else if(key==="activity"){
    show("count","训练记录　"+total(rows,"count")+" 条");
    show("minutes","累计时长　"+numeric(total(rows,"minutes"),"分钟"));
    show("kcal","已知消耗　"+numeric(total(rows,"kcal"),"千卡"));
  }else if(key==="calories"){
    show("count","已记录　"+total(rows,"count")+" 餐");
    show("kcal","已知摄入　"+numeric(total(rows,"kcal"),"千卡"));
  }else{
    show("count","共 "+total(rows,"count")+" 条记录");
    if(def.schemaType==="checklist")show("done","完成 "+total(rows,"done")+" · 阶段完成 "+total(rows,"partial"));
  }
  for(const r of rows.reverse().slice(0,c.limit)){
    const full=c.details||days.length===1;
    if(full&&key==="activity")for(const a of r.rows)muted(el,r.date.slice(5)+" · "+a.name+" · "+numeric(a.minutes,"分钟"));
    if(full||r===rows[0])btn(el,r.date+" 查看记录",()=>plugin.file(r.path),"link");
  }
}
for(const k of ["work","activity","calories","module"])H.renderers[k]=draw;
H.renderers.status=async({api,el,date,c,plugin})=>{
  const tiles=box(el,"metrics");
  for(const [k,name] of Object.entries({work:"工作",activity:"运动",calories:"热量",reflection:"反思"})){
    if(c.fields?.length&&!c.fields.includes(k))continue;
    const ref=k==="reflection";
    const data=ref?await api.index.getDaySummary(date):await api.mod(date,k);
    const text=ref&&data.error?"暂不可用":(ref?data.reflection:data?.recorded)?"已记录":"待填写";
    const tile=box(tiles,"metric");
    muted(tile,name);
    btn(tile,text,()=>data?.path?plugin.file(data.path):api.action("daily",date),"link");
  }
};
