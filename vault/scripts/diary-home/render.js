const {row,box,btn,tool,muted,header,select,dialog,choice,clone,move,notify}=H;
H.render=function render(plugin,view,root){
  const api=plugin.api,doc=root.ownerDocument,win=doc.defaultView;
  const locals=Object.create(null),scroll=new Map();
  let date=api.model.today(),today=date,id=plugin.local.defaultPage||plugin.data.defaultPage;
  let live=true,generation=0,observer,refreshers=[],drag=null;
  const s={plugin,locals,edit:null,page,change,mutate,switchTo,refresh,command,clock,destroy};
  const shell=box(root,"shell");
  const pages=()=>s.edit?s.edit.d.pages.filter(p=>p.enabled):H.deviceView(plugin.data,plugin.local);
  function page(){const ps=pages();return ps.find(p=>p.id===id)||ps.find(p=>p.id===(s.edit?.d||plugin.data).defaultPage)||ps[0];}
  function switchTo(next){scroll.set(id,root.scrollTop);id=next;draw();root.scrollTop=scroll.get(id)||0;}
  function selectDate(next){date=next;for(const l of Object.values(locals)){delete l.focus;delete l.limit;}draw();}
  function clock(){
    const now=api.model.today();
    if(today!==now){if(date===today)date=now;today=now;api.clear();draw();}
  }
  function destroy(){live=false;generation++;observer?.disconnect();refreshers=[];shell.remove();}
  function refresh(layout=false){
    if(!live)return;
    if(layout){if(!s.edit)draw();return;}
    clock();for(const fn of refreshers)fn();
  }
  function change(fn){s.edit.change(fn);draw();}
  function mutate(fn){change(d=>fn(d.pages.find(p=>p.id===id)));}
  async function save(){
    const e=s.edit;
    try{await plugin.save(e.base,e.d);}
    catch(err){
      if(!err.conflict)throw err;
      const k=await choice(plugin.app,err.message,[["copy","将当前页面另存为副本"],["reload","重新加载"]]);
      if(!k)return;
      const disk=await plugin.disk();
      if(k==="copy"){
        const next=clone(disk),copy=H.duplicate(page());next.pages.push(copy);
        await plugin.save(disk,next);id=copy.id;
      }else plugin.data=disk;
    }
    s.edit=null;draw();notify("首页布局已更新。");
  }
  async function reset(){
    const p=page();
    if(!p.preset)return notify("空白首页没有对应预设。");
    if(await choice(plugin.app,"恢复当前页面的预设布局？",[[true,"恢复"]]))
      mutate(q=>Object.assign(q,H.preset(p.preset,api.config.identity),{id:q.id}));
  }
  function command(k){
    if(!live)return;
    switch(k){
      case "open":return;
      case "next":case "previous":{
        const ps=pages(),n=ps.findIndex(p=>p.id===id);
        return switchTo(ps[(n+(k==="next"?1:-1)+ps.length)%ps.length].id);
      }
      case "device":return H.device(plugin,id);
      case "wizard":return H.wizard(plugin);
      case "add":return H.composer(plugin,date,page().filters);
      case "refresh":api.clear();api.index.clear();refresh();return;
    }
    if(!s.edit){s.edit=new H.Edit(plugin.data);draw();}
    if(k==="manage")return H.manage(s);
    if(k==="cards")return H.library(s);
    if(k==="create")return H.create(s);
    if(k==="reset")return reset();
  }
  function nav(p){
    const bar=box(shell,"nav"),nav=box(bar,"tabs");
    for(const q of pages()){
      const b=btn(nav,q.name,()=>switchTo(q.id),"tab",q.icon);
      b.setAttribute("aria-pressed",String(q.id===id));
    }
    select(bar,Object.fromEntries(pages().map(q=>[q.id,q.name])),id,switchTo,"切换首页").classList.add("hy-home-switch");
    tool(bar,"创建首页","plus",()=>command("create"));
    tool(bar,"刷新首页","refresh-cw",()=>command("refresh"));
    tool(bar,"编辑首页","pencil",()=>command("edit"));
    tool(bar,"首页设置","settings",()=>dialog(plugin.app,"首页设置",(el,close)=>{
      for(const [label,act] of [["管理首页",()=>command("manage")],["本机布局与启动页",()=>command("device")],
        ["检查与补齐",()=>H.setupDialog(plugin)],["选择常用页面",()=>command("wizard")],
        ["切换主题",()=>api.action("theme")],["打开原日记中心",()=>api.action("hub")],["使用指南",()=>api.action("guide")]])
        btn(el,label,()=>{close();return act();});
    }));
    if(!s.edit)return;
    const tools=row(shell);tools.classList.add("hy-home-editor");
    btn(tools,"页面设置",()=>H.editPage(plugin,p,q=>mutate(t=>Object.assign(t,q))));
    btn(tools,"管理页面",()=>H.manage(s));
    btn(tools,"添加卡片",()=>H.library(s),"","plus");
    tool(tools,"撤销","undo",()=>{s.edit.step();draw();}).disabled=!s.edit.undo.length;
    tool(tools,"重做","redo",()=>{s.edit.step(false);draw();}).disabled=!s.edit.redo.length;
    btn(tools,"取消",()=>{s.edit=null;draw();});
    btn(tools,"保存",save,"primary");
    muted(shell,"正在编辑共享布局。仅调整这台设备的顺序和显隐，请使用「本机布局」。");
  }
  function editTools(wrap,c,i,p,grid){
    const tools=row(wrap);tools.classList.add("hy-home-controls");
    const handle=tool(tools,"拖动调整位置","grip-vertical",()=>{});handle.draggable=true;
    handle.ondragstart=e=>{drag=i;e.dataTransfer.setData("text/plain",c.id);};
    handle.ondragend=()=>drag=null;
    wrap.ondragover=e=>{if(drag!==null)e.preventDefault();};
    wrap.ondrop=e=>{if(drag===null)return;e.preventDefault();const n=drag;drag=null;mutate(q=>move(q.cards,n,i));};
    const width=select(tools,Object.fromEntries(Array.from({length:10},(_,j)=>[j+3,(j+3)+"/12"])),c.width,v=>mutate(q=>q.cards[i].width=Number(v)),"卡片宽度");
    tool(tools,"卡片设置","settings",()=>H.cardSettings(s,c));
    tool(tools,c.enabled?"隐藏卡片":"显示卡片",c.enabled?"eye":"eye-off",()=>mutate(q=>q.cards[i].enabled=!c.enabled));
    tool(tools,"移动、复制或移除","more-horizontal",async()=>{
      const k=await choice(plugin.app,"调整卡片",[["first","移至顶部"],["up","上移"],["down","下移"],["last","移至底部"],["copy","复制卡片"],["delete","移除卡片"]]);
      if(!k)return;
      mutate(q=>{
        if(k==="copy")q.cards.splice(i+1,0,{...clone(c),id:H.uid()});
        else if(k==="delete")q.cards.splice(i,1);
        else move(q.cards,i,({first:0,up:i-1,down:i+1,last:p.cards.length-1})[k]);
      });
    });
    const resize=box(wrap,"resize");
    resize.onpointerdown=e=>{
      const start=e.clientX;resize.setPointerCapture(e.pointerId);
      resize.onpointermove=ev=>{
        const n=Math.min(12,Math.max(3,c.width+Math.round((ev.clientX-start)*12/grid.clientWidth)));
        wrap.style.setProperty("--hy-home-span",n);width.value=n;
      };
      resize.onpointerup=()=>{
        resize.onpointermove=null;
        if(Number(width.value)!==c.width)mutate(q=>q.cards[i].width=Number(width.value));
      };
      resize.onpointercancel=()=>{resize.onpointermove=null;width.value=c.width;wrap.style.setProperty("--hy-home-span",c.width);};
    };
  }
  function draw(){
    if(!live)return;
    const gen=++generation,p=page();id=p.id;
    const top=root.scrollTop;
    observer?.disconnect();refreshers=[];
    shell.replaceChildren();shell.dataset.width=p.width;shell.dataset.gap=p.gap;
    nav(p);
    if(plugin.showGuide&&!s.edit)H.welcome(shell,plugin);
    const grid=box(shell,"grid");
    observer=win.IntersectionObserver?new win.IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting&&entry.target.activate){
        observer.unobserve(entry.target);entry.target.activate();
      }
    },{root,rootMargin:"80px"}):null;
    let count=0;
    p.cards.forEach((c,i)=>{
      const hidden=!c.enabled||c.type==="actions"&&!p.showActions;
      if(hidden&&!s.edit)return;
      count++;
      const local=locals[c.id]??={};
      const wrap=box(grid,"card");
      wrap.dataset.kind=c.type;wrap.dataset.large=String(c.width===12);
      wrap.style.setProperty("--hy-home-span",c.width);
      if(s.edit)editTools(wrap,c,i,p,grid);
      const meta=Object.hasOwn(H.types,c.type)?H.types[c.type]:null;
      const label=c.title||meta?.[0]||"不可用的卡片";
      if(hidden||!meta){muted(wrap,label+" · "+(hidden?"已隐藏":"当前版本不支持"));return;}
      let collapsed=local.collapsed??c.collapsed;
      const plain=["title","actions","period"].includes(c.type);
      const h=(!plain||s.edit||collapsed||c.title)?box(wrap,"cardhead"):null;
      const body=box(wrap,"body");body.hidden=!!collapsed;
      let active=false,serial=0,pending=false;
      const load=async(force=false)=>{
        if(!active||collapsed||!live||gen!==generation)return;
        if(!force&&body.querySelector("textarea:focus,input:focus,select:focus")){
          if(!pending){pending=true;body.addEventListener("focusout",()=>{pending=false;win.setTimeout(()=>load(),0);},{once:true});}
          return;
        }
        const num=++serial;
        const alive=()=>live&&gen===generation&&num===serial&&!collapsed;
        const el=box(doc.createDocumentFragment(),"content");
        try{
          await H.renderers[c.type]({plugin,api,page:p,el,c,date,local,alive,selectDate,again:()=>load(true)});
          if(alive()&&!body.querySelector("textarea:focus,input:focus,select:focus"))body.replaceChildren(el);
        }catch{
          if(!alive())return;
          body.replaceChildren();muted(body,"这张卡片暂时无法读取。");
          btn(body,"重试",()=>{api.clear();return load(true);},"link");
        }
      };
      const activate=()=>{active=true;load();};
      if(h){
        H.icon(h,meta[2]);header(h,label);
        const toggle=tool(h,"展开或折叠","chevron-down",()=>{
          local.collapsed=collapsed=!collapsed;body.hidden=collapsed;serial++;
          toggle.setAttribute("aria-expanded",String(!collapsed));
          if(!collapsed)activate();
        });
        toggle.setAttribute("aria-expanded",String(!collapsed));
      }
      if(!plain)refreshers.push(()=>load());
      if(collapsed)return;
      if(observer&&!["title","actions","period","today","schedule"].includes(c.type)){
        wrap.activate=activate;observer.observe(wrap);
      }else activate();
    });
    if(!count||s.edit)btn(shell,"添加卡片",()=>command("cards"),"link","plus");
    root.scrollTop=top;
    const keep=scroll.get(id)??top;scroll.delete(id);win.requestAnimationFrame(()=>{if(gen===generation&&live)root.scrollTop=keep;});
  }
  draw();return s;
};
