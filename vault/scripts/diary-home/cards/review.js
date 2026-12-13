H.renderers.review=async({api,el,c,date,local,again,alive})=>{
  const kind=local.kind||c.range||"weekly";
  const r=H.row(el);
  for(const k of ["weekly","monthly","quarterly","yearly"]){
    H.btn(r,H.ranges[k],()=>{local.kind=k;again();},k===kind?"primary":"");
  }
  const range=api.range(kind,date);
  H.muted(el,range.start+" — "+range.end+" · 全部记录，统计至选定日期");
  const data=await api.index.getRangeSummary(range.start,date,api.model.today(),alive);
  if(!alive())return;
  H.metrics(el,Object.values(data).filter(d=>d.date<=api.model.today()),c.fields);
  H.btn(el,"打开"+H.periods[kind],()=>api.action(kind,date),"link");
};
