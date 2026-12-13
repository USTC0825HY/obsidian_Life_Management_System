const {row,box,tool,btn,node,muted}=H;
H.renderers.calendar=async({el,api,c,date,local,again,alive})=>{
  const focus=local.focus||date,m=focus.slice(0,7),[y,n]=m.split("-").map(Number);
  const top=row(el);
  const change=delta=>{local.focus=api.model.shiftMonth(focus,delta);again();};
  tool(top,"上月","chevron-left",()=>change(-1));
  btn(top,y+" 年 "+n+" 月",()=>{local.focus=date;again();},"link");
  tool(top,"下月","chevron-right",()=>change(1));
  const {days}=await api.index.getMonthSummary(y,n);
  if(!alive())return;
  const grid=box(el,"calendar");
  const weeks=c.weeks!==false;
  grid.dataset.weeks=String(weeks);
  for(const day of (weeks?"周一二三四五六日":"一二三四五六日"))node(grid,"span","day",day);
  const detail=box(el,"detail");
  let selected;
  for(const [i,d] of Object.values(days).entries()){
    if(i%7===0&&weeks)node(grid,"span","day",api.memo.periodKey(d.date,"weekly").slice(-2));
    const pick=()=>{
      local.focus=d.date;
      if(selected)selected.removeAttribute("aria-pressed");
      selected=b;b.setAttribute("aria-pressed","true");
      detail.replaceChildren();
      muted(detail,d.date+" · "+(d.error?"读取异常":"完成 "+d.done+"/"+d.active+" · 随心记 "+d.memo.total));
      const r=row(detail);
      btn(r,d.hasDiary?"打开日记":"创建日记",()=>api.action("daily",d.date),"link");
      btn(r,"完整日历",()=>api.action("calendar",d.date),"link");
    };
    const b=btn(grid,String(Number(d.date.slice(-2))),pick,"date");
    b.setAttribute("aria-label",d.date);
    if(c.markers!==false)node(b,"small","point",({done:"●",partial:"◐",future:"◇",pending:"○",recorded:"–",error:"?"})[d.status]||" ");
    if(!d.date.startsWith(m))b.classList.add("hy-home-adjacent");
    if(d.date===api.model.today())b.setAttribute("aria-current","date");
    if(d.date===focus)pick();
  }
};
