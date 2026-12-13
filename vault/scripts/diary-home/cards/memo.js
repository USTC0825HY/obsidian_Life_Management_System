function capture(plugin,initial=""){
  H.dialog(plugin.app,"快速记录",(el,close)=>{
    const i=H.node(el,"textarea","capture");i.value=initial;i.placeholder="记下此刻的想法…";
    H.dialogButtons(el,close,"记录",async()=>{
      const entry=await plugin.api.memo.addMemo({content:i.value});
      plugin.api.changed(entry.date);close();
    });i.focus();
  });
}
H.capture=capture;
H.renderers.memo=async({el,c,api,date,plugin,local})=>{
  if(c.capture){
    const i=H.node(el,"textarea","capture");
    i.value=local.draft||"";i.placeholder="记下此刻的想法…";
    const resize=()=>{i.style.height="auto";i.style.height=i.scrollHeight+4+"px";};
    i.oninput=()=>{local.draft=i.value;resize();};
    i.ownerDocument.defaultView.requestAnimationFrame(resize);
    H.btn(el,"记录到今天",async()=>{
      const text=i.value;
      const result=await api.memo.addMemo({content:text});
      if(i.value===text){local.draft="";i.value="";resize();}
      api.changed(result.date);
    },"primary","plus");
  }
  const kind=c.range||"daily";
  const s=await api.smallMemo(kind,date,c.tags,c.memoStates);
  const group=H.box(el,"metrics");
  for(const [k,name] of Object.entries({inbox:"闪念",growing:"延伸中",archived:"已归档",threadsCount:"追记"})){
    const cell=H.box(group,"metric");H.node(cell,"strong","number",s[k]);H.muted(cell,name);
  }
  H.muted(el,H.ranges[kind]+" · 共 "+s.total+" 条"+(c.tags?.length?" · "+c.tags.join("、"):""));
  const r=H.row(el);
  H.btn(r,"快速记录",()=>api.action("capture",date),"link","feather");
  H.btn(r,"查看当日随心记",()=>api.action("memo",date),"link");
};
