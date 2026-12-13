const {clone,uid}=H;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const safePath=p=>typeof p==="string" && p.length>0 && !/[\\:\x00-\x1F]/.test(p) &&
  p.split("/").every(s=>s && !s.startsWith(".") && !/[. ]$/.test(s)) &&
  !/\.(js|cjs|mjs|exe|bat|cmd|ps1|sh|html?|com|vbs|lnk|url|svg)$/i.test(p);
const textList=x=>x===undefined||Array.isArray(x)&&x.every(s=>typeof s==="string");
const validFilter=f=>f!==null&&typeof f==="object"&&!Array.isArray(f)&&["domains","projects","subtypes","tags","states","priorities"].every(k=>textList(f[k]));
function valid(d){
  const ids=new Set();
  function unique(v){
    if(!v||typeof v.id!=="string"||!/^[\w-]+$/.test(v.id)||ids.has(v.id)||v.id in Object.prototype)return false;
    ids.add(v.id);return true;
  }
  return !!(d?.schemaVersion===1&&Array.isArray(d.pages)&&d.pages.length&&
    d.pages.some(p=>p?.enabled&&p.id===d.defaultPage)&&
    d.pages.every(p=>unique(p)&&typeof p.enabled==="boolean"&&typeof p.icon==="string"&&
      (!p.range||Object.hasOwn(H.ranges,p.range))&&typeof p.name==="string"&&p.name.trim()&&
      typeof p.title==="string"&&typeof p.verse==="string"&&validFilter(p.filters)&&Array.isArray(p.cards)&&
      p.cards.every(c=>unique(c)&&typeof c.type==="string"&&typeof c.enabled==="boolean"&&
        (!c.scope||["inherit","all","custom"].includes(c.scope))&&
        (!c.range||Object.hasOwn(H.ranges,c.range))&&
        (c.limit===undefined||Number.isInteger(c.limit)&&c.limit>0)&&Number.isInteger(c.width)&&c.width>=3&&c.width<=12&&
        validFilter(c.filters)&&textList(c.tags)&&textList(c.memoStates)&&textList(c.actions)&&textList(c.periods)&&textList(c.fields)&&
        (!c.notes||Array.isArray(c.notes)&&c.notes.every(n=>safePath(n.path)&&typeof n.name==="string")))));
}
function duplicate(p){
  const q=clone(p);q.id=uid();q.name+=" 副本";q.enabled=true;
  q.cards.forEach(c=>c.id=uid());return q;
}
function move(list,from,to){
  if(from<0||from>=list.length)return;
  list.splice(Math.min(Math.max(0,to),list.length-1),0,list.splice(from,1)[0]);
}
function ensurePage(d){
  const on=d.pages.filter(p=>p.enabled);
  if(!on.length)throw Error("请至少保留一个可用首页。");
  if(!on.find(p=>p.id===d.defaultPage))d.defaultPage=on[0].id;
  return d;
}
function arrange(list,layout,includeHidden=false){
  const map=new Map(list.map(x=>[x.id,x]));
  const ids=new Set([...(layout?.order||[]),...map.keys()]);
  return [...ids].map(id=>map.get(id)).filter(x=>x&&(includeHidden||x.enabled&&!layout?.hidden?.includes(x.id)));
}
function deviceView(d,l={}){
  const local=l.independent?l:{};
  let pages=arrange(d.pages,local.pages);
  if(!pages.length)pages=d.pages.filter(p=>p.enabled);
  return pages.map(p=>({...p,cards:arrange(p.cards,local.cards?.[p.id])}));
}
// Three-way merge at page boundaries. A concurrently deleted page is never silently resurrected.
function merge(base,ours,theirs){
  if(same(base,theirs))return ensurePage(clone(ours));
  function choose(b,o,t){
    if(same(o,b))return t;
    if(same(t,b)||same(o,t))return o;
    const err=Error("首页在另一窗口发生了变化，请重新加载或另存副本。");err.conflict=true;throw err;
  }
  const map=d=>new Map(d.pages.map(p=>[p.id,p]));
  const [b,o,t]=[base,ours,theirs].map(map);
  const d={...theirs,pages:[]};
  for(const key of ["defaultPage","start"])d[key]=choose(base[key],ours[key],theirs[key]);
  const existing=m=>[...m.keys()].filter(id=>b.has(id)&&o.has(id)&&t.has(id));
  const order=choose(existing(b),existing(o),existing(t));
  for(const id of new Set([...order,...o.keys(),...t.keys(),...b.keys()])){
    const page=choose(b.get(id),o.get(id),t.get(id));
    if(page)d.pages.push(clone(page));
  }
  return ensurePage(d);
}
class Edit{
  constructor(d){this.base=clone(d);this.d=clone(d);this.undo=[];this.redo=[];}
  change(fn){
    const next=clone(this.d);fn(next);ensurePage(next);
    if(!valid(next))throw Error("请检查页面名称、卡片设置与资料路径。");
    this.undo.push(this.d);this.redo=[];this.d=next;
  }
  step(back=true){
    const src=back?this.undo:this.redo;
    if(src.length){(back?this.redo:this.undo).push(this.d);this.d=src.pop();}
  }
}
Object.assign(H,{same,safePath,valid,duplicate,move,arrange,deviceView,merge,Edit});
