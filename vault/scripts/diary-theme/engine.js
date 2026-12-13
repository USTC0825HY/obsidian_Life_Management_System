// The host owns theme-light/theme-dark. This module only installs colour declarations.
const {entries,defaults,clone,validate,expand,tokens,preference,settings}=lib;
const localKey="hy-theme:device-v1";
function paletteEngine(app,io) {
  const store=lib.registry(app.vault.adapter,validate);
  const windows=new Map(), exits=new Map();
  let shared=clone(defaults), local=null, undo=null, busy=Promise.resolve(), generation=0, stopped=false;
  let active=null, sequence=0, startupError=false;
  const list=()=>entries.concat(shared.custom.map(x=>({id:x.id,name:x.theme.name})));
  const get=async id=>{
    const custom=shared.custom.find(x=>x.id===id);
    return clone(custom?custom.theme:await store.get(id));
  };
  function selected(){return local||shared.shared;}
  function state(){return {prefs:clone(selected()),local:!!local,data:clone(shared),active:active?.id||"qingci",canUndo:!!undo};}
  function prefsFor(doc,def,prefs=selected()) {
    const body=doc.body;
    const style=doc.defaultView.getComputedStyle(body);
    const fromCss=(key,fallback,max,min=0)=>{
      const n=parseFloat(style.getPropertyValue(key));
      return Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback;
    };
    const legacy=prefs.theme==="qingci";
    const decoration=def.decoration;
    const art=prefs.decoration==="auto"?decoration.id:prefs.decoration;
    const enabled=prefs.enabled??(legacy && prefs.decoration==="auto"?body.classList.contains("qi-ink-background"):decoration.enabled);
    return {...prefs,art,enabled,
      opacity:prefs.opacity??(legacy?fromCss("--qi-ink-strength",.32,.5):decoration.opacity),
      panel:prefs.panel??(legacy?fromCss("--qi-panel-opacity",.86,1,.8):decoration.panel)};
  }
  function render(doc) {
    if(!active||stopped||!doc.body)return;
    const {def,id,images}=active;
    const p=prefsFor(doc,def,{...active.prefs,theme:id});
    const art=p.enabled&&!p.plain;
    const common={"--hu-home-art-opacity":art&&p.paper&&p.art==="orbit"?p.opacity:0,
      "--hu-decoration":art&&p.paper&&images.paper||"none",
      "--hu-side-art":art&&p.sidebar&&images.sidebar||"none",
      "--hu-calendar-art":art&&p.calendar&&images.calendar||"none",
      "--hu-art-opacity":p.opacity};
    // The Home illustration follows the paper toggle, including custom palettes using orbit.
    for(const slot of lib.orbitHomeSlots||[]) {
      common["--hu-"+slot]=art&&p.paper&&p.art==="orbit"&&images[slot]||"none";
    }
    const blocks=[],prefix="body[data-hu-theme]";
    const rule=(selector,map)=>selector+"{"+Object.entries(map).map(([k,v])=>k+":"+v).join(";")+"}";
    for(const mode of ["light","dark"]) {
      const vars=tokens(expand(def[mode]),p.panel,p.plain);
      for(const [k,v] of Object.entries(vars))common[k.replace("--hu-","--hu-"+mode+"-")]=v;
      blocks.push(rule(prefix+(mode==="dark"?".theme-dark":":not(.theme-dark)"),vars));
    }
    const css="@media screen{"+rule(prefix,common)+blocks.join("")+"}";
    let tag=windows.get(doc);
    if(!tag?.isConnected){
      tag=doc.createElement("style");tag.dataset.hyThemeSheet="1";
      // The desktop host mirrors head elements into pop-outs. Keep this sheet local.
      (doc.body.appendChild?doc.body:doc.head).appendChild(tag);
      windows.set(doc,tag);
    }
    if(tag.textContent!==css)tag.textContent=css;
    const data=doc.body.dataset;
    if(data.huTheme!==id)data.huTheme=id;
    const ornament=art?p.art:"none";
    if(data.huDecoration!==ornament)data.huDecoration=ornament;
    if(data.huPlain!==String(p.plain))data.huPlain=String(p.plain);
  }
  function attach(doc){
    if(!doc?.body||stopped)return;
    if(!windows.has(doc)){
      windows.set(doc,null);
      const leave=()=>detach(doc);
      exits.set(doc,leave);
      doc.defaultView?.addEventListener?.("pagehide",leave,{once:true});
    }
    render(doc);
  }
  function detach(doc){
    if(!windows.has(doc))return;
    doc.defaultView?.removeEventListener?.("pagehide",exits.get(doc));
    exits.delete(doc);
    windows.get(doc)?.remove();windows.delete(doc);
    if(doc.body)for(const k of ["huTheme","huDecoration","huPlain"]) delete doc.body.dataset[k];
  }
  function refresh(){for(const doc of windows.keys())render(doc);}
  async function resolve(data,l) {
    const prefs=l||data.shared,id=prefs.theme;
    const def=data.custom.find(c=>c.id===id)?.theme;
    const actual=def || entries.some(e=>e.id===id)?id:"qingci";
    const theme=def||await store.get(actual);
    const images=await store.art(prefs.decoration==="auto"?theme.decoration.id:prefs.decoration);
    return {def:theme,id:actual,images,prefs};
  }
  function enqueue(job) {
    const result=busy.then(()=>stopped?undefined:job());
    busy=result.catch(()=>{});
    return result;
  }
  function reload(first=false){
    return enqueue(async()=>{
      try{
        const data=settings(await io.read());
        let l=null;
        try{const value=app.loadLocalStorage(localKey);if(value)l=preference(value);}
        catch(_){io.warn("本机偏好无法读取，已使用仓库配色");}
        const next=await resolve(data,l);
        if(stopped)return;
        if(JSON.stringify(local||shared.shared)!==JSON.stringify(l||data.shared))undo=null;
        shared=data;local=l;active=next;startupError=false;
        refresh();io.updated();
      } catch(_){
        startupError=true;
        if(first&&!active){
          active=await resolve(shared,null);
          refresh();io.updated();
        }
        io.warn("无法读取配色，已保留可用外观。请检查配置或重置设置。");
      }
    });
  }
  async function commit(edit,{reset=false,mode="",skip=0}={}) {
    return enqueue(async()=>{
      if(startupError&&!reset)throw Error("配置损坏，请备份后再重置个人设置");
      if(skip&&skip!==generation)return;
      const change={data:clone(shared),local:clone(local)};
      edit(change,change.local||change.data.shared);
      const clean=settings(change.data);
      const l=change.local?preference(change.local):null;
      const next=await resolve(clean,l);
      if(stopped||skip&&skip!==generation)return;
      const writeLocal=JSON.stringify(l)!==JSON.stringify(local)||reset;
      const writeShared=JSON.stringify(clean)!==JSON.stringify(shared)||reset;
      const old=clone(selected());
      try {
        // Persist before publishing. A failed write never leaves half a palette on screen.
        if(writeLocal)app.saveLocalStorage(localKey,l);
        if(writeShared)await io.write(clean);
      } catch(_){
        if(writeLocal)try{app.saveLocalStorage(localKey,local);}catch(_){}
        throw Error("未能保存设置，已保留原配色");
      }
      if(stopped)return;
      if(mode==="switch")undo=old;
      else if(mode==="undo"||reset||!!local!==!!l)undo=null;
      shared=clean;local=l;active=next;startupError=false;
      refresh();io.updated();
      if(mode==="switch"&&shared.notifications&&(!skip||skip===generation))io.changed(next.def.name);
      return next.id;
    });
  }
  function choose(id){
    if(!list().some(t=>t.id===id))return Promise.reject(Error("该主题不存在"));
    const token=++generation;
    return commit((_,p)=>{p.theme=id;}, {mode:"switch",skip:token});
  }
  const update=changes=>commit((_,p)=>Object.assign(p,changes));
  const configure=changes=>commit(({data})=>Object.assign(data,changes));
  const useLocal=yes=>commit(c=>{c.local=yes?clone(c.local||c.data.shared):null;});
  function restore(){return commit((_,p)=>Object.assign(p,defaults.shared),{mode:"switch"});}
  function previous(){return commit((_,p)=>{if(undo)Object.assign(p,undo);},{mode:"undo"});}
  function reset(){return commit(c=>{
    c.local=null;c.data={...clone(defaults),custom:c.data.custom};
  },{reset:true});}
  function step(delta=1,favorites=false){
    const ids=list().map(t=>t.id).filter(id=>!favorites||shared.favorites.includes(id));
    if(!ids.length)throw Error("请先收藏一个主题");
    const i=ids.indexOf(selected().theme);
    return choose(ids[i<0?0:(i+delta+ids.length)%ids.length]);
  }
  function favorite(id){
    return commit(({data})=>{
      data.favorites=data.favorites.includes(id)?data.favorites.filter(k=>k!==id):data.favorites.concat(id);
    });
  }
  function save(def,id=null){
    return commit(({data},p)=>{
      const theme=validate(def);
      if(id){
        const ref=data.custom.find(c=>c.id===id);
        if(!ref)throw Error("内置主题只能复制");
        ref.theme=theme;
      }else{
        const used=new Set(list().map(x=>x.name));
        for(let n=2;used.has(theme.name);n++)theme.name=def.name.trim().slice(0,30)+" ("+n+")";
        do{id="user-"+Date.now().toString(36)+"-"+(++sequence);}while(list().some(t=>t.id===id));
        data.custom.push({id,theme});
      }
      p.theme=id;
      // Always show the ornament the user just saw in the editor.
      Object.assign(p,{decoration:"auto",enabled:null,opacity:null,panel:null,plain:false});
    },{mode:"switch"});
  }
  function remove(id){
    return commit(c=>{
      const i=c.data.custom.findIndex(x=>x.id===id);
      if(i<0)throw Error("内置主题受保护");
      c.data.custom.splice(i,1);c.data.favorites=c.data.favorites.filter(k=>k!==id);
      for(const p of [c.local,c.data.shared])if(p?.theme===id)Object.assign(p,defaults.shared);
    }).then(()=>{if(undo?.theme===id)undo=null;});
  }
  function stop(){
    stopped=true;generation++;
    for(const doc of [...windows.keys()])detach(doc);
    store.clear();active=null;undo=null;
  }
  return {state,list,get,art:store.art,attach,detach,refresh,stop,reload,choose,update,configure,
    restore,previous,step,reset,useLocal,favorite,save,remove,current:doc=>prefsFor(doc,active.def,{...selected(),theme:active.id})};
}
return {paletteEngine};
