import fs from "node:fs";
import assert from "node:assert/strict";
const read=p=>fs.readFileSync(p,"utf8");
const H={renderers:{}};
for(const name of ["registry","presets","pages","layout","data","editor","settings","render",
  "cards/tasks","cards/schedule","cards/calendar","cards/review","cards/modules","cards/memo","cards/shortcuts"]){
  const src=read("scripts/diary-home/"+name+".js");
  assert(!/require\(|\.innerHTML|fetch\(|ledgerDays\(|\.csv\b/.test(src));new Function("H","O",src)(H,{});
}
const identity=new Function("app",read("scripts/diary-shared/config.js"))({}).identity;
const d=H.defaults(identity);
assert(H.valid(d));
for(const damage of [c=>c.range="invalid",c=>c.limit=0,c=>c.filters=[],c=>c.enabled="false",c=>c.scope="missing"]){
  const copy=H.clone(d);damage(copy.pages[0].cards[0]);assert(!H.valid(copy));
}assert.equal(d.pages.length,6);
assert.deepEqual(d.pages.map(p=>p.name),["日常","工作","运动","阅读","创作","复盘"]);
assert.equal(Object.keys(H.types).length,18);assert.deepEqual(Object.keys(H.types).sort(),Object.keys(H.renderers).sort());
assert(d.pages.every(p=>p.verse.length>3&&p.cards.every(c=>H.renderers[c.type])));
assert.deepEqual(d,H.defaults(identity));
const session=new H.Edit(d),orig=JSON.stringify(d);
session.change(t=>{t.pages[1].name="项目";t.pages[1].verse="自定";t.pages[1].cards[0].width=3;});
session.step();assert.deepEqual(session.d,d);session.step(false);
assert.equal(session.d.pages[1].name,"项目");
assert.throws(()=>session.change(t=>t.pages=[]));
const other=H.clone(d);other.pages[2].icon="star";
const merged=H.merge(d,session.d,other);assert.equal(merged.pages[1].name,"项目");assert.equal(merged.pages[2].icon,"star");
other.pages[1].title="另一个窗口";assert.throws(()=>H.merge(d,session.d,other),e=>e.conflict);
const a=H.duplicate(d.pages[1]),b=H.duplicate(d.pages[1]);
a.filters.projects=["Alpha"];b.filters.projects=["Beta"];
const task={tags:[{domain:"work",subtype:"A"},{domain:"study",subtype:"B"}],project:"Alpha",status:"partial",priority:"P1"};
assert(H.matches(task,H.scope(a,a.cards[2])));assert(!H.matches(task,H.scope(b,b.cards[2])));
assert(H.matches(task,H.scope(b,{scope:"all"})));
assert(H.matches(task,H.scope(b,{scope:"custom",filters:{domains:["study"],subtypes:["B"],priorities:["P1"]}})));
assert(!H.matches(task,{domains:["work"],subtypes:["B"]}));
assert.notEqual(a.cards[0].id,b.cards[0].id);
const p=d.pages[0],local={independent:true,pages:{order:[p.id],hidden:[d.pages[1].id]},
  cards:{[p.id]:{order:[p.cards[1].id],hidden:[p.cards[0].id]}}};
const mobile=H.deviceView(d,local);
assert.equal(mobile.length,5);assert.equal(mobile[0].cards[0].id,p.cards[1].id);assert.equal(JSON.stringify(d),orig);
for(const path of ["../test.md","C:/device","scripts/file.js","a/.b/data","abc\\n",".obsidian/data.json"])assert(!H.safePath(path));
assert(H.safePath("资料/训练计划.md"));
const css=read(".obsidian/plugins/hy-home/styles.css");
assert(css.includes("repeat(12,minmax(0,1fr))")&&css.includes("@container home")&&!/\.cm-line|HyperMD|@import/.test(css));
assert.equal(css.split("{").length,css.split("}").length);
assert(read(".obsidian/snippets/qingci-ink.css").includes("body.is-phone .hy-home-root"));
assert.equal(typeof new Function("app",read("scripts/diary-plan/data.js"))({vault:{}}).readModuleSummary,"function");
const model=new Function(read("scripts/diary-calendar/model.js"))();
const api=new Function("app","model",read("scripts/diary-calendar/index.js"))({vault:{}},model);
await assert.rejects(api.getRangeSummary("2026-02-29","2026-02-29"));
assert.equal(H.days({start:"2024-01-01",end:"2024-12-31"}).length,366);
console.log("Home OK · 6 presets, 18 renderers, independent layouts, filters, undo, conflict detection, scoped CSS");

// The link can change after a task has been scheduled. Match the original day and ID only.
{
  const doc={createElement:()=>({ownerDocument:doc,appendChild(){}})};
  const path="日记/日记/2026-12-09.md",items=[],t={path,taskId:"demo",links:["训练计划"]};
  const sources=[{...t,path:"other.md",links:["other"]},t];
  const row={period:"晚上",plan:[{sourceTaskId:"demo",text:"训练"}],actual:[]};
  const api={schedule:async()=>[row],plan:{dailyPath:()=>path},taskRows:async()=>sources,
    links:{render(_,links,opts){assert.equal(opts.sourcePath,path);items.push(...links);}}};
  const draw=()=>H.renderers.schedule({el:doc.createElement(),api,c:{},date:"2026-12-09"});
  await draw();t.links=["更新后的计划"];await draw();sources.push(t);await draw();
  assert.deepEqual(items,["训练计划","更新后的计划"]);
  assert.equal(row.plan[0].text,"训练");
}

// The daily illustration follows preset identity, never a user-facing name.
{
  const render=read("scripts/diary-home/render.js");
  const phone=read(".obsidian/snippets/qingci-ink.css");
  assert.match(render,/shell\.dataset\.preset=p\.preset/);
  assert.match(render,/artwork\?\.disconnect\(\)/);
  assert.match(render,/art\.setAttribute\("aria-hidden","true"\)/);
  assert.match(css,/\.hy-home-shell\[data-preset="daily"\] \.hy-home-stars/);
  assert.match(css,/\.hy-home-dawn \{display:none\}/);
  assert.match(css,/@media print\s*\{\s*\.hy-home-dawn/);
  assert.match(phone,/body\.is-phone\[data-hu-decoration="orbit"\].*\.hy-home-dawn\[data-compact="on"\]/);
  for (const slot of ["earth","satellite","satellite-compact","north","north-small","lunar"])
    assert(css.includes("var(--hu-home-"+slot+",none)"),slot);
}
