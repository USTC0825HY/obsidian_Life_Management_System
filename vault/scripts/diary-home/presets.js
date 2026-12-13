const {card,uid}=H;
const presets=[
 ["daily","日常","house","home","待办、日程与生活记录"],
 ["work","工作","briefcase","work","工作安排、项目与资料"],
 ["sport","运动","activity","sport","训练计划与实际记录"],
 ["reading","阅读","book-open","reading","阅读笔记、资料与想法"],
 ["writing","创作","feather","draft","随心记、素材与作品"],
 ["review","复盘","chart-column","review","阶段目标与执行情况"]
];
function preset(key,identity){
  if(!presets.some(p=>p[0]===key))key="";
  const [,name,icon,verse]=presets.find(a=>a[0]===key)||["","新首页","layout-dashboard"];
  const make=(type,n,title,opts={})=>card(type,n,{title,...opts});
  const quick=(...ids)=>card("actions",12,{actions:ids});
  const notes=title=>make("notes",12,title);
  const body={
    daily:()=>[card("period",12),quick("add","capture","daily","hub"),card("today",8),card("calendar",4),
      card("history",12),card("schedule",8),card("goals",4),make("status",8,"工作与生活"),card("memo",4),notes("常用笔记")],
    work:()=>[quick("add","daily","capture"),make("tasks",8,"工作待办"),card("goals",4),
      make("schedule",8,"工作安排"),card("work",4),make("history",6,"待跟进事项"),card("links",6),notes("常用工作笔记")],
    sport:()=>[quick("add","daily"),make("today",7,"今日训练"),make("activity",5,"本周运动",{range:"weekly"}),
      make("activity",7,"实际训练记录"),card("calories",5),make("activity",12,"近期训练记录",{range:"monthly",details:true}),notes("训练计划与运动笔记")],
    reading:()=>[make("notes",6,"正在阅读"),make("tasks",6,"阅读计划"),make("memo",6,"阅读随心记",{tags:["阅读"]}),
      make("tasks",6,"本周记录",{range:"weekly",summary:true}),notes("阅读笔记与资料")],
    writing:()=>[make("memo",12,"随心记",{capture:true,range:"monthly"}),make("tasks",6,"写作待办",{filters:{domains:["read"],subtypes:["随笔思考"]},scope:"custom"}),
      make("links",6,"素材与灵感"),notes("作品草稿"),quick("memo","article","capture")],
    review:()=>[card("review",12),card("goals",6),card("status",6),card("work",6),make("activity",6,"本周运动",{range:"weekly"}),card("period",12)]
  };
  return {id:uid(),preset:key,name,icon,title:key==="daily"?identity.name:name,verse:identity.verse[verse]||"",
    showTitle:true,showVerse:true,showDate:true,showActions:true,enabled:true,width:"wide",gap:"normal",
    range:key==="work"?"weekly":"daily",filters:{domains:({work:["work"],sport:["sport"],reading:["read"]})[key]||[]},
    cards:body[key]?[card("title",12),...body[key]()]:[]};
}
function defaults(identity,start="restore"){
  const pages=presets.map(([k])=>preset(k,identity));
  for(const page of pages){
    const prefix="page-"+page.preset;
    page.id=prefix;
    page.cards.forEach((c,i)=>c.id=prefix+"-"+i);
  }
  return {schemaVersion:1,pages,defaultPage:pages[0].id,start};
}
Object.assign(H,{presets,preset,defaults});
