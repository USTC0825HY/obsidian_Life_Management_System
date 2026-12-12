const {entries,clone,expand,validate,parseTheme,ratios,tokens,fields,basic,literal} = lib;
function editor(plugin,ui) {
  const {el,btn,select,check,slider,thumb,paint,note}=ui;
  const e=plugin.engine;
  async function edit(modal,id,copy,imported) {
    const root=modal.contentEl;
    const editing=!copy&&id?.startsWith("user-")&&!imported;
    const current=await e.get(id||e.state().active);
    let draft=clone(imported||current),mode="light";
    if(!imported&&!editing)draft.name=draft.name.slice(0,34)+" · 副本";
    const keep=new Set(Object.keys(fields).filter(k=>!basic.includes(k)));
    const locked=Object.fromEntries(["light","dark"].map(m=>[m,new Set(editing||imported?Object.keys(draft[m]).filter(k=>keep.has(k)):[])]));
    const box=el(root,"div","ht-ed");
    const controls=el(box,"div","ht-controls");
    const preview=el(box,"div","ht-edit-preview");
    const previewEl=thumb(preview,true);
    const scores=el(preview,"div","ht-scores");
    const alert=el(preview,"div","ht-error");
    alert.setAttribute("role","status");
    const name=el(controls,"input","ht-input");
    name.setAttribute("aria-label","主题名称");name.placeholder="主题名称";name.value=draft.name;name.maxLength=40;
    name.oninput=()=>{draft.name=name.value;};
    const from=select(controls,"基础主题",entries.map(x=>[x.id,x.name]),draft.base,async base=>{
      const def=await e.get(base);
      if(from.value!==base)return;
      draft={...def,name:name.value};
      locked.light.clear();locked.dark.clear();
      draw();
    });from.disabled=editing||!!imported;
    const dynamic=el(controls,"div");
    const inputs=new Map();
    let paintId=0;
    function refresh(){
      const c=expand(draft[mode]);
      const serial=++paintId;
      paint(previewEl,c,draft.decoration);
      if(draft.decoration.enabled)e.art(draft.decoration.id).then(a=>{
        if(paintId===serial)paint(previewEl,c,draft.decoration,a.paper);
      });
      scores.replaceChildren();
      for(const [k,n] of Object.entries(ratios(c))) {
        const text={text:"正文",button:"按钮",link:"链接"}[k];
        const row=el(scores,"div","ht-score"+(n<4.5?" ht-low":""));
        el(row,"span","",text);el(row,"strong","",n.toFixed(2)+" ∶ 1 "+(n>=4.5?"✓":"偏低"));
      }
      for(const [key,[color,hex,auto]] of inputs){
        color.value=c[key];
        if(hex!==root.ownerDocument.activeElement)hex.value=c[key].toUpperCase();
        auto.disabled=!Object.hasOwn(draft[mode],key);
      }
    }
    function colorField(parent,key){
      const label=fields[key],line=el(parent,"div","ht-color");
      el(line,"span","",label);
      const color=el(line,"input"); color.type="color";color.setAttribute("aria-label",label);
      const hex=el(line,"input");hex.maxLength=7;hex.setAttribute("aria-label",label+"色值");hex.spellcheck=false;
      const auto=btn(line,"自动",()=>{
        locked[mode].delete(key);delete draft[mode][key];refresh();
      },"ht-auto");
      if(basic.includes(key))auto.hidden=true;
      function set(v) {
        draft[mode][key]=v;
        if(basic.includes(key)){
          for(const f of keep)if(!locked[mode].has(f))delete draft[mode][f];
        }else locked[mode].add(key);
        refresh();
      }
      color.oninput=()=>set(color.value);
      hex.oninput=()=>{hex.setCustomValidity(literal(hex.value)?"":"请填写 #RRGGBB");if(literal(hex.value))set(hex.value);};
      hex.onblur=()=>{if(!literal(hex.value)){hex.value=color.value;hex.setCustomValidity("");}};
      inputs.set(key,[color,hex,auto]);
    }
    function draw(){
      dynamic.replaceChildren(); inputs.clear();
      const bar=el(dynamic,"div","ht-tabs");
      for(const m of ["light","dark"])btn(bar,m==="light"?"浅色":"深色",()=>{mode=m;draw();},m===mode?"is-selected":"");
      for(const k of basic)colorField(dynamic,k);
      el(dynamic,"div","ht-divider");
      select(dynamic,"背景装饰",entries.map(x=>[x.art,x.artName]),draft.decoration.id,id=>{draft.decoration.id=id;refresh();});
      check(dynamic,"开启装饰",draft.decoration.enabled,v=>{draft.decoration.enabled=v;refresh();});
      slider(dynamic,"装饰浓度",draft.decoration.opacity,0,50,x=>{draft.decoration.opacity=x;refresh();});
      slider(dynamic,"面板不透明度",draft.decoration.panel,.8*100,100,x=>{draft.decoration.panel=x;refresh();});
      const more=el(dynamic,"details","ht-advanced");
      el(more,"summary","","进阶配色");
      note(more,"主色改变时，手动指定的进阶颜色会保留。点「自动」可重新计算。");
      for(const k of keep)colorField(more,k);
      refresh();
    }
    draw();
    const foot=el(root,"div","ht-actions");
    btn(foot,"恢复基础配色",async()=>{
      draft={...await e.get(draft.base),name:name.value};
      locked.light.clear();locked.dark.clear();draw();
    });
    btn(foot,"取消",()=>modal.close());
    btn(foot,"保存并使用",async()=>{
      try {
        const def=validate(draft);
        for(const [m,text] of [["light","浅色"],["dark","深色"]]){
          const r=ratios(expand(def[m]));
          if(r.text<4.5||r.button<4.5||r.link<4.5)throw Error(text+"版对比度偏低，请调整文字、链接或按钮颜色。");
        }
        await e.save(def,editing?id:null);
        modal.close();
      } catch(err){alert.textContent=err.message;alert.scrollIntoView({block:"nearest"});}
    },"mod-cta");
  }
  async function transfer(modal,kind,id){
    const root=modal.contentEl,out=kind==="export";
    note(root,out?"只包含当前配色和装饰，可复制到另一台设备。":"选择本地 JSON 或粘贴配色。确认预览后才会保存。");
    const box=el(root,"textarea","ht-json");
    box.placeholder="粘贴主题 JSON";box.setAttribute("aria-label","主题 JSON");box.spellcheck=false;
    const actions=el(root,"div","ht-actions");
    if(!out){
      const input=el(root,"input");input.type="file";input.accept=".json,application/json";input.hidden=true;
      input.onchange=()=>plugin.run(async()=>{
        const file=input.files[0];if(!file)return;
        if(file.size>32768)throw Error("请选择 32 KB 以内的主题");
        box.value=await file.text();
      });
      btn(actions,"选择文件",()=>input.click());
      btn(actions,"预览导入",async()=>{
        const def=parseTheme(box.value);
        root.replaceChildren();modal.titleEl.setText("预览导入");
        await edit(modal,def.base,true,def);
      },"mod-cta");
      return;
    }
    const def=validate(await e.get(id));
    box.value=JSON.stringify(def,null,2);box.readOnly=true;
    btn(actions,"复制 JSON",async()=>{
      box.focus();box.select();
      try{await root.ownerDocument.defaultView.navigator.clipboard.writeText(box.value);plugin.warn("主题已复制");}
      catch(_){plugin.warn("文本已选中，可以手动复制");}
    });
    btn(actions,"另存到仓库",async()=>{
      const folder="HY Theme Exports",vault=plugin.app.vault;
      if(!vault.getAbstractFileByPath(folder))await vault.createFolder(folder);
      const path=folder+"/theme-"+Date.now()+".json";
      await vault.create(path,box.value+"\n");
      plugin.warn("已导出到 "+path);
    });
    if(!root.ownerDocument.body.classList.contains("is-phone"))btn(actions,"下载 JSON",()=>{
      const url=URL.createObjectURL(new Blob([box.value],{type:"application/json"}));
      const a=el(root,"a");a.download="hy-theme-"+id+".json";a.href=url;a.click();a.remove();URL.revokeObjectURL(url);
    },"mod-cta");
  }
  return {edit,transfer};
}
return {editor};
