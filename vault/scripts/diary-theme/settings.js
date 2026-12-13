const {entries, tokens, expand, ratios}=lib;
function createUI(plugin,{setIcon,Menu}) {
  const e=plugin.engine, modes=[["auto","跟随主题"],...entries.map(t=>[t.art,t.artName])];
  function el(parent,tag,cls="",text=""){
    const n=parent.ownerDocument.createElement(tag);
    if(cls)n.className=cls;
    if(text)n.textContent=text;
    parent.appendChild(n);
    return n;
  }
  const note=(p,s)=>el(p,"p","ht-note",s);
  function btn(parent,text,fn,cls=""){
    const b=el(parent,"button",cls,text); b.type="button";
    b.onclick=ev=>plugin.run(()=>fn(ev));return b;
  }
  function icon(p,label,name,fn){
    const b=btn(p,"",fn,"ht-icon");setIcon(b,name);
    b.setAttribute("aria-label",label);b.title=label;return b;
  }
  function row(parent,label){
    const line=el(parent,"label","ht-row");
    el(line,"span","",label);return line;
  }
  function select(parent,label,options,value,fn){
    const n=el(row(parent,label),"select","dropdown");
    for(const [id,name] of options)el(n,"option","",name).value=id;
    n.value=value;n.onchange=()=>plugin.run(()=>fn(n.value));return n;
  }
  function check(parent,label,value,fn){
    const n=el(row(parent,label),"input","ht-check");
    n.type="checkbox";n.checked=value;
    n.onchange=()=>plugin.run(()=>fn(n.checked));return n;
  }
  function slider(parent,label,value,min,max,fn){
    const line=row(parent,label),out=el(line,"output"),n=el(line,"input");
    n.type="range";n.min=min;n.max=max;n.value=Math.round(value*100);
    out.textContent=n.value+"%";n.oninput=()=>{out.textContent=n.value+"%";};
    n.onchange=()=>plugin.run(()=>fn(Number(n.value)/100));return n;
  }
  function thumb(p,big=false){
    const box=el(p,"span","ht-thumb"+(big?" ht-large":""));
    const side=el(box,"span","ht-rail");
    for(let i=0;i<4;i++)el(side,"i");
    const mini=el(box,"span","ht-mini");
    el(mini,"strong","","今日计划");
    el(mini,"span","ht-task","整理阅读笔记");
    el(mini,"span","ht-task ht-mid","完成本周小结");
    if(big)el(mini,"span","ht-task ht-done","午后散步");
    el(mini,"span","ht-sample","记录");
    return box;
  }
  function paint(box,c,d,image){
    const vars=tokens(c,d.panel);
    for(const [k,v] of Object.entries(vars))box.style.setProperty(k,v);
    box.style.setProperty("--ht-art",d.enabled&&image||"none");
    box.style.setProperty("--ht-alpha",Math.min(1,d.opacity*(box.classList.contains("ht-large")?1:2.15)));
    box.style.setProperty("--ht-filter",lib.contrast(c.background,"#ffffff")>4?"brightness(1.9)":"none");
  }
  const editor=lib.editor(plugin,{el,btn,select,check,slider,thumb,paint,note});
  function manage(ev,id,rerender){
    const menu=new Menu();
    const action=(title,name,fn)=>menu.addItem(item=>item.setTitle(title).setIcon(name).onClick(()=>plugin.run(fn)));
    action("复制为新主题","copy",()=>plugin.open("edit",id,true,rerender));
    if(id.startsWith("user-")){
      action("编辑主题","pencil",()=>plugin.open("edit",id,false,rerender));
      action("删除主题","trash",()=>plugin.open("confirm",{
        message:"删除这套自定义主题？使用它的配色会恢复为青瓷墨竹。",action:()=>e.remove(id)},false,rerender));
    }
    action("导出 JSON","download",()=>plugin.open("export",id));
    if(ev.detail)menu.showAtMouseEvent(ev);
    else{const r=ev.currentTarget.getBoundingClientRect();menu.showAtPosition({x:r.left,y:r.bottom});}
  }
  function picker(modal){
    const root=modal.contentEl,doc=root.ownerDocument;
    let tab=0;
    function draw(){
      if(!plugin.dialogs.has(modal))return;
      const y=root.scrollTop;
      root.replaceChildren();
      const state=e.state(),items=e.list(),current=e.current(doc);
      const isDark=doc.body.classList.contains("theme-dark");
      const head=el(root,"div","ht-head"),tabs=el(head,"div","ht-tabs");
      ["全部","收藏","自定义"].forEach((title,i)=>{
        btn(tabs,title,()=>{tab=i;draw();},tab===i?"is-selected":"").setAttribute("aria-pressed",String(i===tab));
      });
      el(head,"span","ht-meta",(state.local?"本机":"仓库")+" · "+items.find(t=>t.id===state.active)?.name+" · "+(isDark?"深色":"浅色"));
      icon(head,"主题设置","settings",()=>plugin.open("settings",null,false,draw));
      const grid=el(root,"div","ht-grid");
      const pick=[];
      for(const {id,name,motto} of items){
        const starred=state.data.favorites.includes(id);
        if(tab===1&&!starred||tab===2&&!id.startsWith("user-"))continue;
        const active=id===state.active;
        const card=el(grid,"div","ht-card"+(active?" is-current":""));
        const apply=btn(card,"",async()=>{if(await e.choose(id))modal.close();},"ht-pick");
        apply.setAttribute("aria-pressed",String(active));apply.setAttribute("aria-label",name);
        pick.push(apply);
        const sample=thumb(apply);
        sample.setAttribute("aria-hidden","true");
        el(apply,"span","ht-name",name+(active?" ✓":""));
        if (motto) {
          el(apply,"span","ht-motto",motto);
          apply.setAttribute("aria-label",name+" · "+motto);
        }
        const aux=el(card,"div","ht-aux");
        const dots=el(aux,"span","ht-dots");
        const star=icon(aux,starred?"取消收藏":"收藏","star",async()=>{await e.favorite(id);draw();});
        star.setAttribute("aria-pressed",String(starred));
        icon(aux,"管理 "+name,"more-horizontal",ev=>manage(ev,id,draw));
        plugin.run(async()=>{
          const theme=await e.get(id),c=expand(theme[isDark?"dark":"light"]);
          for(const color of [c.accent,c.text,c.background])el(dots,"i").style.backgroundColor=color;
          paint(sample,c,theme.decoration,(await e.art(theme.decoration.id)).paper);
        });
      }
      if(!pick.length)note(grid,tab===1?"点星号，把常用配色放在这里。":"复制一套喜欢的配色，或导入主题文件。");
      pick.push(btn(grid,"＋  创建主题",()=>plugin.open("edit",state.active,true,draw),"ht-add"));
      grid.onkeydown=event=>{
        const i=pick.indexOf(event.target);
        if(i<0)return;
        const cols=doc.defaultView.getComputedStyle(grid).gridTemplateColumns.split(" ").length;
        const n={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[event.key];
        if(n){event.preventDefault();pick[(i+n+pick.length)%pick.length].focus();}
      };
      const foot=el(root,"div","ht-section");
      check(foot,"仅本机",state.local,async v=>{await e.useLocal(v);draw();});
      check(foot,"背景装饰",current.enabled&&!current.plain,async v=>{await e.update({enabled:v,plain:false});draw();});
      btn(foot,"导入主题",()=>plugin.open("import",null,false,draw));
      root.scrollTop=y;
    }
    draw();
  }
  function settings(root){
    root.replaceChildren();
    const doc=root.ownerDocument,state=e.state(),p=e.current(doc);
    const again=()=>{if(root.isConnected)settings(root);};
    const redraw=action=>async v=>{try{await action(v);}finally{again();}};
    const pref=key=>redraw(v=>e.update({[key]:v}));
    const title=t=>el(root,"h3","ht-heading",t);
    const group=()=>el(root,"div","ht-actions");
    title("配色与设备");
    select(root,"当前配色",e.list().map(t=>[t.id,t.name]),state.active,redraw(e.choose));
    note(root,"明暗跟随当前设备的 Obsidian。仓库配色随插件配置同步，独立配色只保存在本机。");
    check(root,"仅在本机使用独立配色",state.local,redraw(e.useLocal));
    check(root,"显示侧边栏图标",state.data.ribbon,redraw(v=>e.configure({ribbon:v})));
    check(root,"显示切换提示",state.data.notifications,redraw(v=>e.configure({notifications:v})));
    title("背景与装饰");
    select(root,"装饰图案",modes,p.decoration,pref("decoration"));
    for(const [k,label] of [["enabled","开启装饰"],["sidebar","侧边栏装饰"],["paper","正文区域装饰"],["calendar","日历背景装饰"],["plain","纯色模式"]])check(root,label,p[k],pref(k));
    slider(root,"装饰浓度",p.opacity,0,50,pref("opacity"));
    slider(root,"面板不透明度",p.panel,80,100,pref("panel"));
    note(root,"纯色模式会隐藏装饰。恢复主题默认值后，青瓷墨竹继续沿用 Style Settings 的开关和浓度。");
    btn(root,"恢复主题默认装饰",redraw(()=>e.update({...lib.defaults.shared,theme:p.theme})));
    title("主题管理");
    note(root,"内置 "+entries.length+" 套，自定义 "+state.data.custom.length+" 套。自定义主题和收藏随仓库共享。");
    const actions=group();
    btn(actions,"打开主题中心",()=>plugin.open("switch",null,false,again),"mod-cta");
    btn(actions,"创建主题",()=>plugin.open("edit",state.active,true,again));
    if(state.active.startsWith("user-"))btn(actions,"编辑当前主题",()=>plugin.open("edit",state.active,false,again));
    btn(actions,"导入主题",()=>plugin.open("import",null,false,again));
    btn(actions,"导出主题",()=>plugin.open("export",state.active));
    title("维护");
    const bar=group(),result=note(root,"");result.setAttribute("role","status");
    btn(bar,"恢复青瓷墨竹",redraw(e.restore));
    btn(bar,"检查主题兼容性",async()=>{
      const problems=[],style=doc.defaultView.getComputedStyle(doc.body);
      for(const t of entries){
        try{
          const def=await e.get(t.id),art=await e.art(t.art);
          if(!art.paper||!art.sidebar||!art.calendar)problems.push(t.name+"装饰缺失");
          for(const m of ["light","dark"])if(Object.values(ratios(expand(def[m]))).some(x=>x<4.5))problems.push(t.name+"对比度偏低");
        }catch(_){problems.push(t.name+"配色不可用");}
      }
      if(!style.getPropertyValue("--hy-cal-bamboo").trim())problems.push("请启用 qingci-ink 片段");
      if(style.getPropertyValue("--hu-accent").trim().toLowerCase()!==(await e.get(state.active))[doc.body.classList.contains("theme-dark")?"dark":"light"].accent.toLowerCase())problems.push("主色被覆盖");
      if(state.active!==state.prefs.theme)problems.push("正在等待配色同步");
      result.textContent=problems.join(" · ")||"已检查 "+entries.length+" 套配色、装饰和当前窗口的主色，未发现异常。";
    });
    btn(bar,"重置个人设置",()=>plugin.open("confirm",{message:"恢复默认配色和设置，清除本机覆盖与收藏，保留已载入的自定义主题。若配置损坏，请先备份。",action:e.reset},false,again));
  }
  function show(kind,modal,id,copy){
    if(kind==="switch")return picker(modal);
    if(kind==="settings")return settings(modal.contentEl);
    if(kind==="edit")return editor.edit(modal,id,copy);
    if(kind==="confirm"){
      note(modal.contentEl,id.message);
      const bar=el(modal.contentEl,"div","ht-actions");
      btn(bar,"取消",()=>modal.close());
      btn(bar,"确认",async()=>{await id.action();modal.close();},"mod-warning");
      return;
    }
    return editor.transfer(modal,kind,id);
  }
  return {settings,show};
}
return {createUI};
