function node(el,tag="div",className="",text){
  const n=el.ownerDocument.createElement(tag);
  if(className)n.className=className.split(" ").map(s=>"hy-home-"+s).join(" ");
  if(text!=null)n.textContent=String(text);
  el.appendChild(n);return n;
}
const box=(el,cls,text)=>node(el,"div",cls,text);
const muted=(el,text)=>box(el,"muted",text);
const row=el=>box(el,"row");
function icon(el,name){
  const s=node(el,"span","icon");
  if(typeof name==="string"&&/^[\w-]+$/.test(name))O.setIcon(s,name);
  s.setAttribute("aria-hidden","true");return s;
}
function btn(el,label,fn,cls="",symbol){
  const button=node(el,"button","button"+(cls?" "+cls:""));
  button.type="button";
  if(symbol)icon(button,symbol);
  if(label)node(button,"span","label",label);
  button.onclick=async e=>{
    e.preventDefault();e.stopPropagation();
    if(button.disabled)return;
    button.disabled=true;
    try{await fn(e,button);}catch(err){H.notify(err.message||"操作未完成。");}
    finally{button.disabled=false;}
  };
  return button;
}
function tool(el,title,symbol,fn){
  const b=btn(el,"",fn,"tool",symbol);b.setAttribute("aria-label",title);b.title=title;return b;
}
function select(el,list,value,onChange,title){
  const n=node(el,"select","select");
  if(title)n.setAttribute("aria-label",title);
  for(const [val,label] of Object.entries(list)){
    const opt=node(n,"option","",label);opt.value=val;
  }
  n.value=value??"";
  n.onchange=()=>onChange(n.value);return n;
}
function field(el,label){
  const r=node(el,"label","field");node(r,"span","caption",label);return r;
}
function input(el,value,onInput,type="text"){
  const i=node(el,"input","input");i.type=type;i.value=value??"";
  i.oninput=()=>onInput(i.value);return i;
}
function check(el,label,value,onChange){
  const r=node(el,"label","check");
  const i=node(r,"input");i.type="checkbox";i.checked=!!value;
  node(r,"span","label",label);i.onchange=()=>onChange(i.checked);return i;
}
function metrics(el,days,fields){
  const sum=k=>days.reduce((a,d)=>a+(Number(d[k])||0),0);
  const n=sum("active"),done=sum("done");
  const stats={done:["已完成",done],partial:["阶段完成",sum("partial")],pending:["待办",sum("pending")],
    skipped:["略过",sum("skipped")],rate:["完成率",n?Math.round(done/n*1000)/10+"%":"—"],
    diary:["日记",sum("hasDiary")+" 天"],reflection:["反思",sum("reflection")+" 天"],
    memo:["随心记",days.reduce((a,d)=>a+(d.memo?.total||0),0)+" 条"]};
  const group=box(el,"metrics");
  for(const [k,[name,val]] of Object.entries(stats)){
    if(fields?.length&&!fields.includes(k))continue;
    const item=box(group,"metric");
    node(item,"strong","number",val);muted(item,name);
  }
  if(days.some(d=>d.error||d.memo?.error))muted(el,"部分记录无法读取，统计可能不完整。");
}
function header(el,title){return node(el,"h3","heading",title);}
function dialogButtons(el,close,label,submit){
  const r=row(el);btn(r,"取消",close);return btn(r,label,submit,"primary");
}
function selectRow(el,label,obj,key,options){
  return select(field(el,label),options,obj[key]??Object.keys(options)[0],value=>obj[key]=value,label);
}
function textRow(el,label,obj,key){
  return input(field(el,label),obj[key],value=>obj[key]=value);
}
function checks(el,label,values,obj,key){
  if(!Object.keys(values).length)return;
  const d=node(el,"details","options");
  const s=node(d,"summary");
  const update=()=>s.textContent=label+" · "+(obj[key]?.length?obj[key].map(x=>values[x]||x).join("、"):"全部");
  update();const list=row(d);
  for(const [k,v] of Object.entries(values))check(list,v,obj[key]?.includes(k),yes=>{
    obj[key]=yes?[...(obj[key]||[]),k]:(obj[key]||[]).filter(x=>x!==k);update();
  });
}
Object.assign(H,{node,box,muted,row,icon,btn,tool,select,field,input,check,metrics,header,dialogButtons,selectRow,textRow,checks});
