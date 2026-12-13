// View-local selection. Only numeric summaries are placed in the month grid.
const { model, index, themes, nav, phone } = env;
const doc = root.ownerDocument;
const win = doc.defaultView;
const weekday = ["一", "二", "三", "四", "五", "六", "日"];
const periods = [["daily","日记"],["weekly","周记"],["monthly","月记"],["quarterly","季记"],["yearly","年记"]];
const markers = {
  done:["●","全部完成"], partial:["◐","部分推进"], pending:["○","待执行"],
  future:["◇","未来有安排"], recorded:["—","已建日记"], empty:["","暂无日记"], error:["?","读取不完整"]
};
const fmt = v => Number.isFinite(v) ? String(v) : "—";
const monthOf = date => date.slice(0,7);
const shortDate = date => Number(date.slice(5,7))+" 月 "+Number(date.slice(8))+" 日";
const percent = (done,active) => active ? (Math.round(1000 * done / active) / 10) + "%" : "—";
let selected = env.initialDate || model.today();
let month = monthOf(selected), today = model.today(), prefs = env.settings();
let gridData = null, details = null, epoch = 0, detailEpoch = 0, disposed = false;
let timer = null, popup = null, expanded = !prefs.interaction.collapsePlanDetails;
let summaryOpen = true, dayOpen = true, preview = null;
const cells = new Map();
function el(parent, tag, cls, value) {
  const n = doc.createElement(tag);
  if (cls) n.className = "hy-cal-" + cls;
  if (value != null) n.textContent = String(value);
  parent.appendChild(n);
  return n;
}
function safe(fn) {
  return (...args) => Promise.resolve().then(() => fn(...args)).catch(() => {
    if (!disposed) env.notify("操作未完成，请检查日历依赖和文件权限。");
  });
}
function btn(parent, cls, txt, fn, hint = txt) {
  const b = el(parent,"button",cls,txt);
  b.type = "button";
  b.setAttribute("aria-label",hint);
  b.title = hint;
  b.addEventListener("click",safe(fn));
  return b;
}
function iconBtn(parent, name, label, fn) {
  const b = btn(parent,"icon","",fn,label);
  env.icon(b,name);
  return b;
}
function addHeading(parent, text, label) {
  const row = el(parent,"div","heading");
  el(row,"strong","title",text);
  if (label) el(row,"span","kicker",label);
  return row;
}
function line(parent, label, value) {
  const n = el(parent,"div","line");
  el(n,"span","label",label);
  el(n,"span","value",value);
  return n;
}
function group(parent,label,isOpen,fn) {
  const b = btn(parent,"disclosure",label,fn);
  b.setAttribute("aria-expanded",String(isOpen));
  const chevron = el(b,"span","chevron");
  env.icon(chevron,isOpen ? "chevron-up" : "chevron-down");
  return b;
}
function clearPreview() {
  win.clearTimeout(timer);
  popup?.remove();
  popup = preview = null;
}
function previewDay(b,date) {
  clearPreview();
  if (phone || !prefs.interaction.hoverPreview) return;
  preview = b;
  timer = win.setTimeout(() => {
    if (disposed || preview !== b || !b.isConnected) return;
    const d = gridData?.days[date];
    if (!d) return;
    popup = el(doc.body,"div","popover");
    popup.classList.add("hy-cal-root");
    themes.applyTheme(popup,prefs);
    popup.setAttribute("role","tooltip");
    addHeading(popup,shortDate(date),date === today ? "今天" : date.slice(0,4));
    if (d.error) el(popup,"span","warning","读取不完整，请刷新");
    else {
      if (prefs.display.showTasks) line(popup,"完成 / 有效",fmt(d.done)+" / "+fmt(d.active)+"　阶段 "+fmt(d.partial));
      line(popup,"计划 / 实际",fmt(d.planCount)+" / "+fmt(d.actualCount));
      if (prefs.display.showMemo) line(popup,"随心记",d.memo?.error ? "未知" : fmt(d.memo?.total)+" 条");
      if (prefs.display.showReflection) line(popup,"反思",reflectionLabel(d));
    }
    const r = b.getBoundingClientRect(), w = popup.offsetWidth, h = popup.offsetHeight;
    popup.style.left = Math.max(5,Math.min(win.innerWidth-w-5,r.x+(r.width-w)/2)) + "px";
    popup.style.top = Math.max(5, r.bottom+h+10 > win.innerHeight ? r.top-h-5 : r.bottom+5) + "px";
  },prefs.interaction.hoverDelay);
}
function reflectionLabel(d) {
  return d.error ? "状态未知" : !d.hasDiary ? "未建日记" : d.reflection ? "已填写" : "待填写";
}

root.replaceChildren();
root.classList.add("hy-cal-root","hy-cal-view");
themes.applyTheme(root,prefs);
const wrap = el(root,"div","layout");
const main = el(wrap,"section","main");
const bar = el(main,"div","bar");
env.icon(el(bar,"span","stamp"),"calendar-days");
const label = env.identity?.calendar || "Here·Yonder Calendar";
const nameplate = el(bar,"strong","brand");
nameplate.setAttribute("aria-label",label);
nameplate.title = label;
const longName = el(nameplate,"span","long-name",label);
el(nameplate,"span","short-name","日历");
iconBtn(bar,"refresh-cw","刷新当前月份",() => env.refresh());
iconBtn(bar,"settings-2","日历设置",() => env.settingsPanel());
if (env.identity) el(main,"div","verse",env.identity.verse.calendar);
// Respond to pane resizing and device UI scale without touching the index.
const measure = win?.ResizeObserver && new win.ResizeObserver(() => {
  if (disposed) return;
  bar.classList.remove("hy-cal-narrow");
  if (longName.offsetWidth && bar.scrollWidth > bar.clientWidth + 1)
    bar.classList.add("hy-cal-narrow");
});
measure?.observe(bar);
const card = el(main,"div","sheet");
const top = el(card,"div","monthbar");
iconBtn(top,"chevron-left","上个月",() => move(-1));
const heading = btn(top,"month","",() => env.chooseMonth(month,pickMonth),"选择年月");
iconBtn(top,"chevron-right","下个月",() => move(1));
const shortcuts = el(card,"div","tools");
btn(shortcuts,"tool","今天",() => select(model.today()));
btn(shortcuts,"tool","定位",() => env.locate(),"定位当前日记");
btn(shortcuts,"tool","年月",() => env.chooseMonth(month,pickMonth),"选择年月");
const grid = el(card,"div","grid");
grid.setAttribute("role","group");
grid.setAttribute("aria-label","月历，周一开始");
const legend = el(card,"div","legend");
const periodBar = el(main,"nav","periods");
periodBar.setAttribute("aria-label","周期笔记");
for (const [kind,label] of periods) {
  btn(periodBar,"period",label,async e => {
    const date = selected;
    await nav.openPeriodNote(kind,await nav.periodKey(date,kind),{newTab:e.ctrlKey || e.metaKey});
  });
}
const side = el(wrap,"div","side");
const detail = el(side,"section","day");
const review = el(side,"section","review");
const note = el(main,"div","status");
note.setAttribute("role","status");
root.addEventListener("scroll",clearPreview,{passive:true});

function drawGrid() {
  clearPreview();
  const [year,m] = month.split("-").map(Number);
  heading.textContent = year+" 年 "+m+" 月";
  const dates = model.getMonthGrid(year,m);
  const hasWeek = !phone && prefs.display.showWeekNumbers;
  grid.dataset.week = String(hasWeek);
  grid.replaceChildren();
  cells.clear();
  if (hasWeek) el(grid,"span","week","周");
  for (const c of weekday) el(grid,"span","weekday",c);
  dates.forEach((date,i) => {
    if (hasWeek && i%7 === 0) {
      const wk = model.periodKey(date,"weekly");
      btn(grid,"week",String(Number(wk.slice(-2))),e => nav.openPeriodNote("weekly",wk,{newTab:e.ctrlKey||e.metaKey}),"打开 "+wk+" 周记");
    }
    const outside = monthOf(date)!==month;
    if (outside && !prefs.display.showAdjacent) { el(grid,"span","blank"); return; }
    const b = btn(grid,"cell","",async e => {
      clearPreview();
      const selection = select(date);
      if (phone && prefs.interaction.phonePreview && !e.ctrlKey && !e.metaKey) {
        await selection;
        if (!disposed && selected === date && root.clientHeight && detail.getBoundingClientRect().top >
            root.getBoundingClientRect().top + root.clientHeight - 245) {
          root.scrollTop += detail.getBoundingClientRect().top - root.getBoundingClientRect().top - 82;
        }
        return;
      }
      await nav.openDailyNote(date,{newTab:e.ctrlKey||e.metaKey});
    },date);
    b.removeAttribute("title");
    b.dataset.date = date;
    if (outside) b.classList.add("is-outside");
    if (today===date) b.setAttribute("aria-current","date");
    b.setAttribute("aria-pressed",String(date===selected));
    const num = el(b,"span","num",Number(date.slice(8)));
    const flags = el(b,"span","flags");
    cells.set(date,{b,flags,num});
    if (!phone) {
      b.addEventListener("pointerenter",() => previewDay(b,date));
      b.addEventListener("pointerleave",clearPreview);
      b.addEventListener("contextmenu",e => {
        e.preventDefault();
        clearPreview();
        env.menu(e,date,() => select(date));
      });
    }
    b.addEventListener("keydown",e => {
      if (e.key==="Escape") clearPreview();
      const offset = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7}[e.key];
      if (!offset) return;
      const target = cells.get(dates[i+offset]);
      if (target) { e.preventDefault();target.b.focus(); }
    });
  });
  legend.replaceChildren();
  const keys = prefs.display.showTasks ? ["done","partial","pending"] : [];
  if (prefs.display.showFuturePlans) keys.push("future");
  const names = {done:"完成",partial:"推进",pending:"待办",future:"计划"};
  for (const k of keys) {
    const n = el(legend,"span",k);
    n.append(markers[k][0]+" "+names[k]);
  }
  if (prefs.display.showReflection) el(legend,"span","reflection","✓ 反思");
  if (prefs.display.showMemo) el(legend,"span","memo","• 随记");
  paintMarkers();
}
function paintMarkers() {
  for (const [date,{b,flags}] of cells) {
    b.setAttribute("aria-pressed",String(date===selected));
    const d = gridData?.days[date];
    if (!d) continue;
    let state = d.error ? "error" : d.status;
    if ((!prefs.display.showTasks && ["done","pending","partial"].includes(state)) ||
        (!prefs.display.showFuturePlans && state==="future")) state = d.hasDiary ? "recorded" : "empty";
    const [symbol,label] = markers[state] || markers.error;
    flags.replaceChildren();
    const labels = [date,label];
    if (symbol) el(flags,"span",state,symbol);
    if (prefs.display.showReflection && d.reflection) { el(flags,"span","reflection","✓"); labels.push("反思已填"); }
    if (prefs.display.showMemo && d.memo?.error) { el(flags,"span","error","?"); labels.push("随心记未读取"); }
    else if (prefs.display.showMemo && d.memo?.total) { el(flags,"span","memo","•"); labels.push("随心记 "+d.memo.total+" 条"); }
    b.setAttribute("aria-label",labels.join("，"));
  }
}
function pickMonth(value) {
  const [y,m] = value.split("-").map(Number);
  const day = Math.min(new Date(Date.UTC(y,m,0)).getUTCDate(),Number(selected.slice(-2)));
  return select(value+"-"+String(day).padStart(2,"0"));
}
function move(delta) {
  const next = model.shiftMonth(selected,delta);
  if (next && next.length===10 && +next.slice(0,4)>=1001 && +next.slice(0,4)<=9998) select(next);
}
function select(date) {
  if (disposed || !date) return;
  if (date!==selected) expanded = !prefs.interaction.collapsePlanDetails;
  selected = date;
  dayOpen = true;
  if (monthOf(date)!==month || today!==model.today()) {
    month = monthOf(date);
    return refresh();
  }
  paintMarkers();
  return loadDetails();
}
function showMonth(key) {
  summaryOpen = true;
  if (month!==key) pickMonth(key);
  drawReview();
  if (!prefs.display.showMonthSummary) {
    env.notify("该月没有月记，可在日历设置中开启本月统计。");
  } else review.scrollIntoView({block:"nearest"});
}

function metric(parent, label, value) {
  const box = el(parent,"div","metric");
  el(box,"span","label",label);
  el(box,"strong","figure",value);
}
function drawDetails() {
  detail.replaceChildren();
  const date = selected, d = gridData?.days[date];
  const header = shortDate(date)+" · 星期"+weekday[(new Date(date+"T12:00:00Z").getUTCDay()+6)%7];
  group(detail,header+(date===today?"　今天":""),dayOpen,() => { dayOpen=!dayOpen;drawDetails(); });
  if (!dayOpen) return;
  if (!d) { el(detail,"div","label","正在读取当日记录…"); return; }
  if (d.error || d.memo?.error || details?.error) el(detail,"div","warning","部分记录读取失败，请刷新或检查依赖。");
  if (prefs.display.showTasks && !d.error) {
    const text = d.active ? d.done+" / "+d.active+"　"+percent(d.done,d.active) : "—";
    const task = line(detail,date>today?"计划任务":"任务完成",text);
    task.classList.add("hy-cal-progress-text");
    const progress = el(detail,"div","track");
    el(progress,"span","fill").style.width = d.active ? percent(d.done,d.active) : "0";
    const counts = el(detail,"div","counts");
    for (const [field,label] of [["done","完成"],["partial","阶段"],["pending","待办"],["skipped","略过"]]) {
      el(counts,"span",field,label+" "+fmt(d[field]));
    }
  }
  const metrics = el(detail,"div","metrics");
  if (!d.error) metric(metrics,"计划 / 实际",fmt(d.planCount)+" / "+fmt(d.actualCount));
  if (prefs.display.showMemo) metric(metrics,"随心记",d.memo?.error ? "未知" : fmt(d.memo?.total)+(d.memo?" 条":""));
  if (prefs.display.showReflection) metric(metrics,"每日反思",reflectionLabel(d));
  if (prefs.display.showTasks && details?.linkCount) metric(metrics,"关联资料",fmt(details.linkCount)+" 份");
  const mods = details?.modules || [];
  for (const mod of mods) {
    if (mod.path) {
      const box = el(metrics,"div","metric");
      btn(box,"module-link",mod.label+" ↗",() => env.openModule(mod.path),"打开已有"+mod.label);
      el(box,"strong","figure",mod.value);
    } else metric(metrics,mod.label,mod.value);
  }
  if (!details) el(detail,"div","muted","正在读取模块…");
  if (prefs.display.showMemo && d.memo?.total) {
    const m = d.memo;
    el(detail,"div","subline","闪念 "+m.inbox+" · 延伸中 "+m.growing+" · 已归档 "+m.archived+" · 追记 "+m.threadsCount);
  }
  const pane = el(detail,"div","plan");
  group(pane,expanded?"收起当日计划":"展开当日计划",expanded,() => { expanded=!expanded;drawDetails(); });
  if (expanded && details) {
    const links = prefs.display.showTasks ? env.taskLinks?.() : null;
    const entry = (text, ref) => {
      el(pane,"div","entry",text);
      if (!links?.render || !ref?.links?.length) return;
      const host = el(pane,"div","attachments");
      links.render(host,ref.links,{sourcePath:ref.sourcePath,limit:3,newTab:true});
    };
    const titles = prefs.display.showTasks ? details.taskTitles || [] : [];
    if (titles.length) {
      el(pane,"strong","subtitle","任务");
      titles.forEach((text,i) => entry(text,details.taskLinks?.[i]));
    }
    const timeline = (details.schedule || []).filter(t => t.plan.length || t.actual.length);
    for (const t of timeline) {
      el(pane,"strong","subtitle",t.period);
      for (const [k,label] of [["plan","计划"],["actual","实际"]]) {
        t[k].forEach((item,i) => entry(label+" "+(i+1)+" · "+item,t[k+"Links"]?.[i]));
      }
    }
    if (!titles.length && !timeline.length) el(pane,"div","muted",details.error ? "记录未能载入" : "暂无计划");
  }
  const actions = el(detail,"div","actions");
  btn(actions,"primary",d.hasDiary?"打开日记":d.error?"前往日记":"新建日记",e => nav.openDailyNote(date,{newTab:e.ctrlKey||e.metaKey}));
  if (prefs.display.showMemo) btn(actions,"secondary","查看随心记",() => nav.openMemoForDate(date));
  if (prefs.display.showReflection && d.hasDiary) {
    btn(detail,"text-btn",d.reflection?"查看当日反思 →":"前往填写反思 →",() => nav.openDailyNote(date,{reflection:true}));
  }
}
function drawReview() {
  review.replaceChildren();
  review.hidden = !prefs.display.showMonthSummary;
  if (review.hidden) return;
  const s = gridData?.summary;
  const future = month>monthOf(today);
  group(review,Number(month.slice(-2))+(future?" 月安排":" 月回顾"),summaryOpen,() => {
    summaryOpen=!summaryOpen;drawReview();
  });
  if (!s || !summaryOpen) return;
  if (s.incomplete) el(review,"div","warning","数据不完整，以下仅统计已读取的记录。");
  const metrics = el(review,"div","metrics");
  if (!future) {
    metric(metrics,"日记",fmt(s.diaryDays)+" 天");
    if (prefs.display.showReflection) metric(metrics,"反思",fmt(s.reflectionDays)+" 天");
    if (prefs.display.showTasks) {
      metric(metrics,"已完成 / 有效",s.done+" / "+s.active);
      metric(metrics,"执行率",percent(s.done,s.active));
      metric(metrics,"阶段完成",fmt(s.partial)+" 项");
    }
    if (prefs.display.showMemo) metric(metrics,"随心记",fmt(s.memos)+" 条");
  }
  if (prefs.display.showFuturePlans && month>=monthOf(today)) metric(metrics,"未来有计划",s.futureDays+" 天");
  if (future && !metrics.childElementCount) el(review,"div","muted","未来计划标识已关闭");
  if (month===monthOf(today)) el(review,"div","muted","执行统计截至今天，未来计划单列。");
}
async function loadDetails() {
  const job = ++detailEpoch, date = selected;
  details = null;
  drawDetails();
  if (!gridData) return;
  const data = await index.getDayDetails(date).catch(() => ({error:true}));
  if (disposed || job!==detailEpoch || date!==selected) return;
  details = data;
  drawDetails();
}
async function refresh() {
  if (disposed) return;
  const job = ++epoch;
  detailEpoch++;
  today = model.today();
  const [year,m] = month.split("-").map(Number);
  const switching = !gridData?.days[month+"-15"];
  if (switching) {
    gridData = details = null;
    drawGrid();drawDetails();drawReview();
  }
  note.textContent = "正在同步…";
  try {
    const data = await index.getMonthSummary(year,m,today);
    if (disposed || job!==epoch) return;
    gridData = data;
    note.textContent = data.summary.incomplete ? "部分记录未读取，请刷新或检查依赖。" : "";
    drawGrid();
    drawReview();
    await loadDetails();
  } catch {
    if (disposed || job!==epoch) return;
    gridData = details = null;
    drawGrid();
    detail.replaceChildren();
    el(detail,"div","warning","统计暂不可用，仍可通过日期和周期入口打开笔记。");
    btn(detail,"secondary","前往日记",() => nav.openDailyNote(selected));
    drawReview();
    note.textContent = "读取失败，请检查系统依赖并重试。";
  }
}
function applySettings() {
  const next = env.settings();
  themes.applyTheme(root,next);
  clearPreview();
  if (next.interaction.collapsePlanDetails!==prefs.interaction.collapsePlanDetails) expanded = !next.interaction.collapsePlanDetails;
  prefs = next;
  drawGrid();drawDetails();drawReview();
}
return {
  refresh, select, showMonth, applySettings, clearPreview,
  current: () => selected,
  destroy() {
    disposed = true; measure?.disconnect(); epoch++; detailEpoch++; clearPreview();
    root.removeEventListener("scroll",clearPreview);
    root.replaceChildren(); cells.clear();
    gridData = details = null;
  }
};
