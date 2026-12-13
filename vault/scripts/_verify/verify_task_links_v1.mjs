// Only fixture content is ever written. This suite never opens the user's notes.
import fs from "node:fs";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import path from "node:path";

const read=f=>fs.readFileSync(f,"utf8");
const files=new Map(), saved=new Map();
let written=0, binaryReads=0;
function put(p,data) {
  const obj={path:p,name:p.split("/").pop(),extension:p.split(".").pop(),data,
    stat:{mtime:1,size:data.byteLength??data.length}};
  files.set(p,obj);
  return obj;
}
for(const p of ["diary-shared/config.js","diary-shared/task-links.js","diary-tasks/data.js",
  "diary-plan/data.js","diary-period/model.js","diary-memo/data.js"]) put("scripts/"+p,read("scripts/"+p));
const date="2026-12-08", diary="日记/日记/"+date+".md";
const initial=["---","diary_layout: plan-v2","date: "+date,"---","## 今日待办","> [!todo]- 待办清单源码",
  "> - [ ] [工作] ","","## 今日日程","> [!note]- 日程源码表","> | 计划 | 实际 |","> | --- | --- |",
  "> | **上午** · | |","> | **下午** · | |","> | **晚上** · | |","## 反思",""].join("\r\n");
const d=put(diary,initial);
const vault={
  getAbstractFileByPath:p=>files.get(p)??null,
  getFiles:()=>[...files.values()].filter(x=>!x.children),
  getAllLoadedFiles:()=>[...files.values()],
  cachedRead:async f=>{assert.ok(typeof f.data==="string");return f.data;},
  createFolder:async p=>{assert.ok(!files.has(p));files.set(p,{path:p,children:[]});},
  createBinary:async (p,b)=>{assert.ok(!files.has(p));return put(p,b);},
  readBinary:async f=>{binaryReads++;return f.data;},
  process:async(f,fn)=>{assert.equal(f,d);const next=fn(f.data);assert.equal(typeof next,"string");f.data=next;f.stat.mtime++;f.stat.size=next.length;written++;return next;}
};
files.set("日记/日记",{path:"日记/日记",children:[d]});
files.set("日记",{path:"日记",children:[]});
const app={vault,loadLocalStorage:k=>saved.get(k),saveLocalStorage:(k,v)=>saved.set(k,v)};
const plan=new Function("app",read("scripts/diary-plan/data.js"))(app);
const tasks=await plan.taskData();
const api=await plan.ensureTaskLinks();
const url={kind:"url",target:"https://example.org/topic?q=1#part",alias:"讨论议程"};
const book={kind:"file",target:"书房/阅读 笔记.md",alias:"摘录"};
put(book.target,"示例");
const links=[book,url];
const id=api.newId();
assert.match(id,/^hy-task-[a-f0-9]+$/);
const text="准备 [[阅读|材料]] "+String.fromCharCode(96)+"#词条"+String.fromCharCode(96);
assert.deepEqual(api.parse(api.format(text,links,id)),{title:text,links,taskId:id});
assert.equal(api.parse("引用 📎 [[示例]] 仍是标题").links.length,0);
assert.equal(api.parse("待办 ^old-id").taskId,"old-id");
assert.equal(api.parse("讨论 📎 [[书房/笔记#问题|提问]]").links[0].target,"书房/笔记.md#问题");
assert.equal(api.parseSource(api.withSource("保留我的文字",id)).sourceTaskId,id);
assert.equal(api.unique([...links,book]).length,2);
for (const target of ["阅读/参考.pdf.md","阅读/参考.md.md","阅读/参考.MD","阅读/参考.md#示例.md"]) {
  assert.equal(api.parse(api.format("讨论",[{...book,target}],id)).links[0].target,target);
}
for(const folder of ["../outside",".private","scripts/sub","C:/tmp","/tmp","a//b","a/../b","a\\b","a/%2e%2e"])assert.throws(()=>api.validateFolder(folder));
for(const target of ["script:foo","data:text/plain,abc","//example.org","https:bad"])assert.throws(()=>api.validate({...url,target}));
assert.throws(()=>api.validate({...book,target:"scripts/module.js"}));
assert.throws(()=>api.validate({...book,target:"../文档.md"}));
assert.equal(api.search("阅读 笔记")[0].target,book.target);
assert.ok(api.exists(book) && !api.exists({...book,target:"另一目录/阅读 笔记.md"}));
assert.equal(api.defaultFolder(date),"00_Inbox_收集箱/任务附件/2026/12/"+date);
function upload(name,content) {
  const bytes=new TextEncoder().encode(content);
  return {kind:"upload",file:{name,size:bytes.byteLength,type:"text/plain",arrayBuffer:async()=>bytes.buffer}};
}
const first=upload("会议 笔记.md","A");
const second=upload("会议 笔记.md","B");
const folder="资料/会议";
const imp=await api.prepare([first,first,second],folder,date);
assert.deepEqual(imp.map(x=>x.target),[folder+"/会议 笔记.md",folder+"/会议 笔记-2.md"]);
assert.equal((await api.prepare([upload("会议 笔记.md","A")],folder,date))[0].target,imp[0].target);
assert.equal(api.recentFolders()[0],folder);
assert.ok(api.folders("会议").includes(folder));
await assert.rejects(api.prepare([upload("bad.js","demo")],"不会创建",date));
assert.ok(!files.has("不会创建"));
const broken=upload("资料.pdf","1");
broken.file.arrayBuffer=async()=>{throw Error("IO");};
await assert.rejects(api.prepare([first,broken],folder,date));
assert.ok(files.has(imp[0].target));
console.log("OK task links: parser, folder policy, binary imports, duplication, retry and failure");
const list=()=>tasks.parse({path:diary,date,weekday:false},d.data,"plan-v2","r"+written);
const byId=key=>list().find(t=>t.taskId===key);
const opts={title:"准备讨论",domain:"life",subtype:"日常事务",priority:"P1",links,taskId:id};
await tasks.addTask(date,{...opts,schedulePeriod:"上午"});
assert.equal(written,1);
assert.equal(list().length,1);
assert.deepEqual(byId(id).links,links);
assert.equal(byId(id).label,"准备讨论");
const am=()=>plan.parseSchedule(d.data).map["上午"];
assert.equal(am().plan[0].sourceTaskId,id);
assert.ok(!d.data.split("## 今日日程")[1].includes(book.target));
assert.equal((await plan.scheduleTask(date,"上午",byId(id))).added,false);
assert.equal((await plan.scheduleTask(date,"下午",byId(id))).added,true);
const otherId=api.newId();
await tasks.addTask(date,{...opts,taskId:otherId,links:[book],schedulePeriod:"上午"});
assert.equal(am().plan.length,2);
await plan.mutateSchedule(date,map=>{map["上午"].plan[0].text="对照 [[示例|材料]] 讨论";});
assert.equal(am().plan[0].text,"对照 [[示例|材料]] 讨论");
await plan.addScheduleItem(date,"上午","actual",{text:"按计划完成",sourceTaskId:id});
assert.equal(am().actual[0].sourceTaskId,id);
for(const state of ["partial","done","canceled","todo"]) {
  await tasks.setStatus(byId(id),state);
  assert.equal(byId(id).status,state);
  assert.deepEqual(byId(id).links,links);
}
await tasks.updateTask(byId(id),{title:"复核讨论提纲",priority:"P2"});
assert.deepEqual(byId(id).links,links);
await tasks.updateTask(byId(id),{links:[url]});
assert.equal(am().plan[0].text,"对照 [[示例|材料]] 讨论");
assert.equal(byId(otherId).links[0].target,book.target);
const before=binaryReads;
const model=new Function(read("scripts/diary-calendar/model.js"))();
const index=new Function("app","model",read("scripts/diary-calendar/index.js"))(app,model);
const detail=await index.getDayDetails(date);
assert.equal(detail.linkCount,2);
assert.ok(!JSON.stringify(detail.taskTitles).includes("hy-task-"));
const slot=detail.schedule.find(s=>s.period==="上午");
assert.equal(slot.planLinks[0].links[0].target,url.target);
assert.equal(slot.actualLinks[0].links[0].target,url.target);
assert.equal(binaryReads,before);
const engine=createRequire(import.meta.url)(path.resolve(".obsidian/plugins/diary-reminder/main.js")).Engine;
const stats=engine.parseDailyTodosStats(d.data);
assert.equal(stats.total,2);
assert.ok(!/📎|hy-task-|example\.org|书房/.test(stats.pending.join(" ")));
assert.ok(stats.pending.some(s=>s.includes("复核讨论提纲")));
await tasks.updateTask(byId(id),{links:[]});
assert.deepEqual(byId(id).links,[]);
assert.equal(am().plan[0].sourceTaskId,id);
await tasks.removeTask(byId(otherId));
assert.ok(files.has(book.target));
assert.equal(am().plan.length,2);
assert.equal(list().length,1);
assert.equal((await index.getDayDetails(date)).linkCount,0);
const prior=d.data;
await assert.rejects(tasks.addTask(date,opts));
assert.equal(d.data,prior);
assert.ok(!/(^|[^\r])\n/.test(d.data));
console.log("OK task links: one-write scheduling, separate task IDs, four states, calendar and reminder privacy");

// Simulate a sync replacing or removing one of two identical legacy checkboxes.
const oldRow="> - [ ] [生活] 取快递";
const fixture=initial.replace("> - [ ] [工作] ",oldRow+"\r\n"+oldRow);
d.data=fixture;
const stale=list()[0];
for(const next of [fixture.replace(oldRow,"> - [ ] [生活] 其他事项"),fixture.replace(oldRow+"\r\n","")]) {
  d.data=next;
  await assert.rejects(tasks.updateTask(stale,{title:"已变动",links:[url]}));
  await assert.rejects(tasks.removeTask(stale));
  await assert.rejects(plan.scheduleTask(date,"晚上",stale));
  assert.equal(d.data,next);
}
d.data=fixture.replaceAll(oldRow,oldRow+" ^duplicated");
const copy=d.data;
await assert.rejects(tasks.updateTask(list()[1],{title:"冲突",links:[url]}));
assert.equal(d.data,copy);
d.data=fixture;
assert.equal((await plan.scheduleTask(date,"上午",list()[0])).added,true);
assert.equal((await plan.scheduleTask(date,"上午",list()[1])).added,true);
assert.equal(am().plan.length,2);
assert.notEqual(am().plan[0].sourceTaskId,am().plan[1].sourceTaskId);
const orig=d.data;
const draft={linksDirty:true,links:[upload("新附件.md","图书摘录")],linkFolder:folder};
const panel=new Function("app","api",read("scripts/diary-shared/task-links-ui.js"))(app,api);
assert.ok(!files.has(folder+"/新附件.md"));
const patch=await panel.patch(draft,date);
assert.equal(patch.links[0].target,folder+"/新附件.md");
assert.equal(d.data,orig);
const stat=engine.parseDailyTodosStats(fixture.replace(oldRow,"> - [ ] [生活] 读 [讨论纪要](https://example.org/club) 与 [[笔记/书摘|摘录]]"));
assert.ok(stat.pending.some(t=>t.includes("讨论纪要")&&t.includes("摘录")));
assert.ok(!/https:|笔记\//.test(stat.pending.join(" ")));
console.log("OK task links: concurrent duplicate protection, picker staging and private reminder titles");
