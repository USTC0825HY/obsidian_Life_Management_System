// Loaded with new Function("app", "model", source)(app, model).
// Only this view's counts are cached. Titles, notes and module details stay out
// of month cells, Obsidian settings and persistent storage.
const vault = app.vault;
const lookup = path => vault.getAbstractFileByPath(path);
const stamp = file => file ? [file.path, file.stat?.mtime, file.stat?.size].join(":") : "-";
const daysCache = new Map();
const memoCache = new Map();
const paths = {
  plan: "scripts/diary-plan/data.js",
  tasks: "scripts/diary-tasks/data.js",
  memo: "scripts/diary-memo/data.js",
  period: "scripts/diary-period/model.js",
  shared: "scripts/diary-shared/config.js",
  links: "scripts/diary-shared/task-links.js",
  settings: "日记/配置/diary-config.json"
};
let loaded;
let streamDir = "00_Inbox_收集箱/个人随记/随心记流";

function clear() {
  daysCache.clear();
  memoCache.clear();
  loaded = null;
}

function invalidateDate(date) {
  daysCache.delete(date);
  memoCache.delete(date.slice(0, 7));
}

function invalidateMonth(month) {
  for (const date of daysCache.keys()) {
    if (date.startsWith(month + "-")) daysCache.delete(date);
  }
  memoCache.delete(month);
}

function affected(path) {
  if (!path || typeof path !== "string") return false;
  if (Object.values(paths).includes(path)) {
    clear();
    return true;
  }
  if (path.startsWith(streamDir + "/")) {
    const match = /^(\d{4}-\d{2})\.md$/.exec(path.slice(streamDir.length + 1));
    if (!match) return false;
    memoCache.delete(match[1]);
    return true;
  }
  if (path === streamDir || path === "日记/日记" || /^日记\/模块(?:\/[^/]+)?$/.test(path)) {
    clear();
    return true;
  }
  const day = /^日记\/(?:日记\/(\d{4}-\d{2}-\d{2})|(\d{4}-\d{2}-\d{2})[ \t]+(?:星期|周)[一二三四五六日天]|模块\/[^/]+\/(\d{4}-\d{2}-\d{2}) [^/]+)\.md$/.exec(path);
  if (day) {
    daysCache.delete(day[1] || day[2] || day[3]);
    return true;
  }
  return /^日记\/(?:周记|月记|季记|年记)\/[^/]+\.md$/.test(path);
}

async function factory(path, useApp = true) {
  const file = lookup(path);
  if (!file) throw new Error("缺少日历数据依赖");
  const source = await vault.cachedRead(file);
  return useApp ? new Function("app", source)(app) : new Function(source)();
}

async function dependencies() {
  const version = Object.values(paths).map(path => stamp(lookup(path))).join("|");
  if (loaded?.version === version) return loaded.promise;
  clear();
  const promise = (async () => {
    const [plan, memo, period] = await Promise.all([
      factory(paths.plan).catch(() => null),
      factory(paths.memo).catch(() => null),
      factory(paths.period, false).catch(() => null)
    ]);
    const tasks = plan ? await plan.taskData().catch(() => null) : null;
    if (memo) streamDir = memo.STREAM_DIR;
    return { plan, memo, tasks, period };
  })();
  loaded = { version, promise };
  const engines = await promise;
  // Do not remember a failed read while the vault is still being indexed.
  if (loaded?.promise === promise && Object.values(engines).some(x => !x)) loaded = null;
  return engines;
}

function cached(cache, key, version, limit, read) {
  const entry = cache.get(key);
  if (entry?.version === version) return entry.promise;
  const promise = read();
  cache.set(key, { version, promise });
  if (cache.size > limit) cache.delete(cache.keys().next().value);
  const drop = () => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  };
  promise.then(result => { if (result.error) drop(); }, drop);
  return promise;
}

function emptyMemo() {
  return { total: 0, inbox: 0, growing: 0, archived: 0, threadsCount: 0 };
}

async function memoMonth(key, memo) {
  if (!memo) return { error: true, counts: {} };
  const file = lookup(memo.STREAM_DIR + "/" + key + ".md");
  if (!file) return { counts: {} };
  return cached(memoCache, key, stamp(file), 3, async () => {
    try {
      const grouped = new Map();
      for (const entry of memo.parseStreamMarkdown(await vault.cachedRead(file), file.path)) {
        if (!grouped.has(entry.date)) grouped.set(entry.date, []);
        grouped.get(entry.date).push(entry);
      }
      const counts = {};
      for (const [date, entries] of grouped) {
        const { total, inbox, growing, archived, threadsCount } = memo.summarizeMemos(entries);
        counts[date] = { total, inbox, growing, archived, threadsCount };
      }
      return { counts };
    } catch (_) {
      return { counts: {}, error: true };
    }
  });
}

// Resolve usual and historical task files once per grid. Use a direct lookup
// for canonical pages too, as a folder's children may lag vault create events.
function selectSources(dates, { plan, tasks }) {
  const groups = new Map(dates.map(date => [date, []]));
  for (const source of tasks?.sources(d => groups.has(d)) || []) {
    groups.get(source.date).push(source);
  }
  for (const [date, group] of groups) {
    if (group.some(s => !s.weekday)) continue;
    const path = plan ? plan.dailyPath(date) : "日记/日记/" + date + ".md";
    const file = lookup(path);
    if (file) group.push({ file, path, date, weekday: false });
  }
  return groups;
}

async function readCounters(date, sources, { plan, tasks, period }, details) {
  const counts = {
    date, hasDiary: sources.length > 0, active: 0, done: 0, partial: 0, pending: 0,
    skipped: 0, reflection: false, planCount: 0, actualCount: 0
  };
  for (const source of sources) {
    try {
      const body = await vault.cachedRead(source.file);
      const layout = source.weekday ? "legacy" : plan.dailyLayout(source.file, body);
      const periods = layout === "plan-v2" ? plan.parseSchedule(body).periods : [];
      if (layout === "plan-v2") {
        counts.reflection ||= !!plan.parseReflection(body);
        for (const row of periods) {
          counts.planCount += row.plan.length;
          counts.actualCount += row.actual.length;
        }
      } else {
        counts.reflection ||= !!period.legacyDay(date, body).reflection?.trim();
      }
      // Only the selected date needs attachment metadata. A block ID is
      // local to its source file, and an ambiguous ID must never cross-link.
      const byId = details ? new Map() : null;
      if (!tasks) counts.error = true;
      for (const task of tasks?.parse(source, body, layout, stamp(source.file)) || []) {
        if (details) {
          details.taskTitles.push("[" + tasks.markFromStatus(task.status) + "] " + task.label);
          const ref = task.links?.length ? { sourcePath: task.path, links: task.links } : null;
          details.taskLinks.push(ref);
          if (task.taskId) byId.set(task.taskId, byId.has(task.taskId) ? null : ref);
        }
        if (task.canceled) {
          counts.skipped++;
          continue;
        }
        counts.active++;
        if (task.completed) counts.done++;
        else if (task.partial) counts.partial++;
        else counts.pending++;
      }
      if (details) {
        const fromTask = item => byId.get(item.sourceTaskId) || null;
        for (const row of periods) details.schedule.push({
          period: row.period, plan: row.plan.map(item => item.text), actual: row.actual.map(item => item.text),
          planLinks: row.plan.map(fromTask), actualLinks: row.actual.map(fromTask)
        });
      }
    } catch (_) {
      counts.error = true;
    }
  }
  return counts;
}

async function getMonthSummary(year, month, today = model.today()) {
  const dates = model.getMonthGrid(year, month);
  const days = await summarizeDates(dates, today);
  return { days, summary: model.summarize(days, dates[14].slice(0, 7), today) };
}

async function getRangeSummary(start, end, today = model.today(), alive = () => true) {
  const a = Date.parse(start+"T00:00:00Z"), b = Date.parse(end+"T00:00:00Z");
  if (!(a <= b) || b-a > 365*86400000 || new Date(a).toISOString().slice(0,10)!==start ||
      new Date(b).toISOString().slice(0,10)!==end) throw new RangeError("日期范围无效");
  const dates = [];
  for (let t=a; t<=b; t+=86400000) dates.push(new Date(t).toISOString().slice(0,10));
  return summarizeDates(dates, today, alive);
}

async function getDaySummary(date) {
  return (await getRangeSummary(date,date))[date];
}

async function summarizeDates(dates, today, alive = () => true) {
  const engines = await dependencies();
  const sources = selectSources(dates, engines);
  const months = new Map();
  for (const key of new Set(dates.map(d => d.slice(0, 7)))) {
    if (!alive()) return {};
    months.set(key, await memoMonth(key, engines.memo));
  }
  const days = {};
  // Limit concurrent cachedRead calls on phones, including after a cold sync.
  for (let i = 0; i < dates.length; i += 4) {
    if (!alive()) return {};
    const batch = await Promise.all(dates.slice(i, i + 4).map(async date => {
      const group = sources.get(date);
      const version = group.map(s => stamp(s.file)).join("|");
      const counters = await cached(daysCache, date, version, 126,
        () => readCounters(date, group, engines));
      const stream = months.get(date.slice(0, 7));
      const day = { ...counters, memo: { ...(stream.counts[date] || emptyMemo()) } };
      if (stream.error) day.memo.error = true;
      day.status = model.dayStatus(day, today);
      return day;
    }));
    for (const day of batch) days[day.date] = day;
  }
  return days;
}

function describeModules(date, plan, day) {
  const modules = [];
  const add = (key, label, value) => {
    const file = plan.resolveModuleFile(date, key);
    const item = { label, value };
    if (file) item.path = file.path;
    modules.push(item);
  };
  const fmt = (value, unit) => value == null ? "未记录" : value + " " + unit;
  const recorded = day.workLinks.length || day.workFieldLines.length || day.workNextItems.length || day.workMinutes > 0;
  add("work", "工作", recorded
    ? "已记录 · 工时 " + fmt(day.workMinutes, "分钟") + " · 待跟进 " + day.workNextPending.length + " 项"
    : "待记录");
  add("activity", "运动", day.activities.length
    ? day.activities.length + " 次 · " + fmt(day.activityMinutes, "分钟") + " · 消耗 " + fmt(day.exerciseKcal, "kcal")
    : "暂无训练记录");
  add("calories", "热量", day.mealEntries.length
    ? "摄入 " + fmt(day.intake, "kcal") + " · " + new Set(day.mealEntries.map(m => m.meal)).size + " 餐"
    : "暂无餐次记录");
  if (day.present.finance) add("finance", "财务", "打开模块");
  for (const [key, custom] of Object.entries(day.customModules)) {
    let value = custom.count + " 条";
    if (custom.def.schemaType === "checklist") {
      const skipped = custom.items.filter(item => item.status === "canceled").length;
      const pending = custom.count - custom.done - custom.partial - skipped;
      value = "待办 " + pending + " · 阶段完成 " + custom.partial +
        " · 已完成 " + custom.done + " · 已取消 " + skipped;
    }
    add(key, custom.def.name, value);
  }
  return modules;
}

async function getDayDetails(date) {
  const result = { taskTitles: [], taskLinks: [], linkCount: 0, schedule: [], modules: [] };
  const engines = await dependencies();
  const { plan } = engines;
  if (!plan || !plan.validDate(date)) return { ...result, error: true };
  // Never hydrate ledger CSVs. Module values and task titles are only read
  // for the selected date and never stored in the rolling month cache.
  const sources = selectSources([date], engines).get(date);
  const counts = await readCounters(date, sources, engines, result);
  if (counts.error) result.error = true;
  const links = app[Symbol.for("diaryos.diary.taskLinks.v1")];
  if (links?.unique) result.linkCount = links.unique(result.taskLinks.flatMap(ref => ref?.links || [])).length;
  try {
    const day = await plan.readDay(date, { finance: false, tasks: false });
    result.modules = describeModules(date, plan, day);
  } catch (_) {
    result.error = true;
  }
  return result;
}

return { getDaySummary, getRangeSummary, getMonthSummary, getDayDetails, invalidateDate, invalidateMonth, clear, affected };
