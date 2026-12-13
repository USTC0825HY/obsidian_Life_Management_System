// Loaded once per Home plugin instance. Configuration can only select registered types.
const types = {
  title:["页面题签","基础","book-open"],actions:["快捷操作","基础","zap"],
  today:["今日待办","任务","list-checks"],history:["历史待办","任务","history"],
  tasks:["分类任务","任务","list-filter"],schedule:["今日日程","时间","clock"],
  calendar:["迷你日历","时间","calendar-days"],period:["周期导航","时间","calendar-range"],
  goals:["本周目标","时间","target"],work:["工作记录","记录","briefcase"],
  activity:["运动记录","记录","activity"],calories:["热量记录","记录","utensils"],
  memo:["随心记","记录","feather"],links:["关联资料","资料","paperclip"],
  notes:["常用笔记","资料","bookmark"],review:["周期统计","统计","chart-column"],
  status:["记录状态","统计","circle-check"],module:["自定义模块","自定义","blocks"]
};
const actions={add:"添加待办",capture:"写随心记",daily:"打开日记",hub:"日记中心",
  calendar:"打开日历",memo:"打开随心记",article:"整理成文章",theme:"切换主题",guide:"使用指南"};
const periods={daily:"日记",weekly:"周记",monthly:"月记",quarterly:"季记",yearly:"年记"};
const ranges={daily:"当天",weekly:"本周",monthly:"本月",quarterly:"本季",yearly:"本年"};
const states={todo:"待办",partial:"阶段完成",done:"已完成",canceled:"已略过"};
const uid=()=>globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const clone=x=>JSON.parse(JSON.stringify(x));
const card=(type,width=6,options={})=>({id:uid(),type,width,enabled:true,scope:"inherit",filters:{},limit:10,
  ...(type==="history"?{collapsed:true}:{}), ...options});
Object.assign(H,{types,actions,periods,ranges,states,uid,clone,card});
