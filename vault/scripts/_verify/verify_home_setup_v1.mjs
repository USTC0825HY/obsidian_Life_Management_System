import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const path=".obsidian/plugins/hy-home/";
const read=x=>fs.readFileSync(path+x,"utf8");
const mod={};
const base=class {};
new Function("module","require",read("main.js"))(mod,id=>{
  assert.equal(id,"obsidian");return {Plugin:base,ItemView:base,PluginSettingTab:base,Platform:{isMobile:true}};
});
const {Setup,configOK}=mod.exports.setupTest;
let text=read("resources.json");
const initial=text;
const pack=JSON.parse(text);
const files=new Map(),folders=new Set(),writes=[];
const adapter={
  read:async p=>p.endsWith("/resources.json")?text:files.get(p),
  exists:async p=>files.has(p),stat:async()=>null
};
const vault={configDir:".obsidian",adapter,getAbstractFileByPath:p=>files.has(p)?{path:p}:folders.has(p)?{children:[]}:null,
  createFolder:async p=>{assert(!files.has(p));folders.add(p);writes.push(p);},
  create:async(p,s)=>{assert(!files.has(p));files.set(p,s);writes.push(p);}};
const setup=new Setup({vault});
const m=JSON.parse(read("manifest.json"));
assert.equal(m.id,"hy-home");assert.equal(m.isDesktopOnly,false);
assert(read("main.js").includes(createHash("sha256").update(text).digest("hex")));
assert.equal(Object.keys(pack.files).filter(x=>x.startsWith("模板/")).length,7);
for(const [p,body] of Object.entries(pack.files)){
  assert(!p.startsWith(".")&&!p.includes("..")&&!p.includes("\\")&&!/^[a-z]:/i.test(p));
  assert(!p.includes("任务附件")&&!p.includes("财务分析")&&!p.includes("随心记流/")&&!p.includes("/_verify/"));
  if(fs.existsSync("日记/示例资料/训练计划.md")&&p.startsWith("scripts/"))
    assert.equal(body,fs.readFileSync(p,"utf8").replace(/\r\n/g,"\n"));
}
const list=await setup.scan();assert.equal(writes.length,0);
const conf="日记/配置/diary-config.json",tpl="模板/日记模板.md";
assert(configOK(pack.files[conf]));
for(const bad of ["","null","{}","{","[]",JSON.stringify({...JSON.parse(pack.files[conf]),version:999})])assert(!configOK(bad));
await assert.rejects(setup.apply([tpl],false));
await assert.rejects(setup.apply(["../other"],true));
await assert.rejects(setup.apply([".obsidian/workspace.json"],true));
files.set("模板","collision");
await assert.rejects(setup.apply([conf,tpl],true));
assert.equal(writes.length,0);files.delete("模板");
folders.add("模板");files.set(tpl,"custom");
folders.add("日记");folders.add("日记/配置");files.set(conf,"{");
assert.match((await setup.scan()).find(x=>x.path===conf).state,/异常/);
const before=await setup.apply(list.map(x=>x.path),true);
assert.equal(before.failed,0);assert.equal(files.get(tpl),"custom");assert.equal(files.get(conf),"{");
const n=writes.length;
assert.equal((await setup.apply(list.map(x=>x.path),true)).created,0);assert.equal(n,writes.length);
text=initial+" ";await assert.rejects(setup.scan());text=initial;
const rows=await setup.diagnostics();
assert(!rows.some(([k])=>k==="日记提醒"));assert.equal(writes.length,n);
console.log("Home setup OK · offline integrity, conflict preflight, customized files, retry, device diagnostics",list.length);
