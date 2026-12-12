// Only literal sRGB values and local ornament identifiers cross the JSON boundary.
const {entries,clone,defaults} = lib;
const fields = {
  accent:"主色", background:"背景", surface:"卡片", text:"正文",
  secondary:"次级背景", raised:"浮层", muted:"辅助文字", heading:"标题", link:"链接",
  hover:"悬停主色", onAccent:"按钮文字", accentSoft:"柔和强调", track:"进度底色",
  success:"完成", warning:"阶段完成", danger:"高优先级", pending:"待办",
  future:"未来安排", memo:"随心记", reflection:"反思", successSoft:"完成底色",
  warningSoft:"提示底色", dangerSoft:"警告底色", border:"分隔线", focus:"焦点",
  selection:"选中背景", shadow:"阴影", codeBg:"代码背景"
};
const basic=Object.keys(fields).slice(0,4);
const literal = c=>typeof c==="string" && /^#[\da-f]{6}$/i.test(c);
function check(x, reason="主题配置格式不正确") { if (!x) throw Error(reason); }
function keys(obj, allowed) {
  check(obj && Object.getPrototypeOf(obj)===Object.prototype && Object.keys(obj).every(k=>allowed.includes(k)), "存在未登记的字段");
}
function range(v,min,max) {check(Number.isFinite(v)&&v>=min&&v<=max,"透明度超出范围");}
function validate(def) {
  keys(def,["schemaVersion","base","name","light","dark","decoration"]);
  check(def.schemaVersion===1,"主题版本不支持");
  check(entries.some(x=>x.id===def.base),"基础主题不存在");
  check(typeof def.name==="string" && def.name.trim() && def.name.length<=40 && !/[<>{}\x00-\x1f/\\:]|url\s*\(/i.test(def.name),"名称须为 1 至 40 个普通字符");
  for (const mode of ["light","dark"]) {
    keys(def[mode],Object.keys(fields));
    check(basic.every(k=>Object.hasOwn(def[mode],k)) && Object.values(def[mode]).every(literal),"颜色需要六位十六进制值");
  }
  const d=def.decoration;
  keys(d,["id","enabled","opacity","panel"]);
  check(entries.some(e=>e.art===d.id) && typeof d.enabled==="boolean","装饰未登记");
  range(d.opacity,0,0.5);
  if(d.panel!==undefined) range(d.panel,0.8,1);
  const copy=clone(def); copy.name=copy.name.trim(); copy.decoration.panel??=.86;
  return copy;
}
function parseTheme(text){
  check(typeof text==="string" && text.length<=32768,"主题文件不能超过 32 KB");
  let v;
  try{v=JSON.parse(text.replace(/^\uFEFF/,""));}catch(_){throw Error("无法解析 JSON，请检查文件内容");}
  return validate(v);
}
const validId = id=>typeof id==="string" && /^[a-z][a-z0-9-]{0,63}$/.test(id);
function preference(p) {
  keys(p,Object.keys(defaults.shared));
  const r={...defaults.shared,...p};
  check(validId(r.theme));
  check(r.decoration==="auto" || entries.some(e=>e.art===r.decoration));
  if (r.opacity!==null) range(r.opacity,0,.5);
  if (r.panel!==null) range(r.panel,.8,1);
  check(r.enabled===null || typeof r.enabled==="boolean");
  for (const k of ["paper","sidebar","calendar","plain"]) check(typeof r[k]==="boolean");
  return r;
}
function settings(raw) {
  if(raw==null) return clone(defaults);
  keys(raw,Object.keys(defaults));
  check(raw.schemaVersion===1 && Array.isArray(raw.custom) && Array.isArray(raw.favorites));
  const out={...raw,shared:preference(raw.shared)};
  check(typeof out.ribbon==="boolean" && typeof out.notifications==="boolean");
  const ids=new Set(entries.map(e=>e.id));
  out.custom=raw.custom.map(item=>{
    keys(item,["id","theme"]);
    check(validId(item.id)&&item.id.startsWith("user-")&&!ids.has(item.id));
    ids.add(item.id);
    return {id:item.id,theme:validate(item.theme)};
  });
  out.favorites=[...new Set(raw.favorites.filter(x=>ids.has(x)))];
  return out;
}
const rgb = c=>c.slice(1).match(/../g).map(x=>parseInt(x,16));
const hex = cs=>"#"+cs.map(x=>Math.round(x).toString(16).padStart(2,"0")).join("");
function mix(a,b,f) {
  const end=rgb(b);
  return hex(rgb(a).map((x,i)=>x+(end[i]-x)*f));
}
function lum(c) {
  return rgb(c).map(x=>x/255).reduce((t,x,i)=>t+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4),0);
}
function contrast(a,b) {
  const x=lum(a),y=lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
const bw = bg=>contrast("#ffffff",bg)>contrast("#000000",bg)?"#ffffff":"#000000";
function legible(c, surfaces, target=4.5) {
  const dest=bw(surfaces[0]);
  for(let i=0;i<=32;i++) {
    const v=mix(c,dest,i/32);
    if(surfaces.every(s=>contrast(v,s)>=target)) return v;
  }
  return dest;
}
function expand(ink) {
  const {background:b,accent:a,surface:s,text:t}=ink;
  const dark=lum(b)<.32;
  const secondary=ink.secondary||mix(b,a,dark?.085:.075);
  const backgrounds=[b,s,secondary];
  const safe=c=>legible(c,backgrounds);
  const link=ink.link||safe(a);
  const onAccent=ink.onAccent||bw(a);
  const success=ink.success||safe(dark?"#92d4ac":"#32674a");
  const warning=ink.warning||safe(dark?"#efbe7b":"#825322");
  const danger=ink.danger||safe(dark?"#ffa2a2":"#983d4a");
  const soft=c=>mix(b,c,dark?.13:.095);
  return {secondary,raised:mix(s,t,.025),heading:safe(t),link,muted:safe(mix(t,b,.28)),
    hover:legible(mix(a,bw(onAccent),.16),[onAccent]),onAccent,accentSoft:soft(a),
    success,warning,danger,successSoft:soft(success),warningSoft:soft(warning),dangerSoft:soft(danger),
    pending:safe(mix(t,b,.22)),future:safe(dark?"#91c7ec":"#356682"),memo:safe(dark?"#dfbdf2":"#795394"),reflection:link,
    track:mix(b,a,.13),border:mix(b,t,.2),shadow:dark?"#000000":t,codeBg:secondary,selection:mix(b,a,.20),focus:legible(a,backgrounds,3),...ink};
}
function ratios(c) {
  return {text:Math.min(contrast(c.text,c.background),contrast(c.text,c.surface)),button:contrast(c.accent,c.onAccent),link:contrast(c.link,c.background)};
}
function tokens(c,opacity=.86,plain=false) {
  const out={};
  const special={background:"bg",secondary:"bg-secondary",raised:"surface-raised",hover:"accent-hover"};
  for(const [k,v] of Object.entries(c))out["--hu-"+(special[k]||k.replace(/[A-Z]/g,x=>"-"+x.toLowerCase()))]=v;
  out["--hu-shadow"]="0 3px 14px rgba("+rgb(c.shadow).join(",")+","+(lum(c.background)<.32?".2":".045")+")";
  out["--hu-panel"]=plain?c.surface:"rgba("+rgb(c.background).join(",")+","+opacity+")";
  out["--hu-accent-rgb"]=rgb(c.accent).join(",");
  out["--hu-bg-rgb"]=rgb(c.background).join(",");
  return out;
}
return {validate,parseTheme,preference,settings,fields,basic,literal,rgb,contrast,expand,tokens,ratios};
