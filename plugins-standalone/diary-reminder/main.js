"use strict";

let obsidian = {};
try {
  obsidian = require("obsidian");
} catch (_) {
  obsidian = {
    Plugin: class {},
    Modal: class {},
    PluginSettingTab: class {},
    Notice: class {},
    Setting: class {}
  };
}

const { Plugin, Modal, PluginSettingTab, Notice, Setting } = obsidian;

const PLUGIN_ID = "diary-reminder";
const TASK_NAME = "ObsidianDiaryOS_DiaryReminder";

const REFLECTION_PROMPTS = new Set([
  "*今天有什么值得调整，明天准备怎么做？*",
  "*记录今日状态与认知觉察（详细工作进展与待跟进事项可沉淀至下方「工作」模块）*"
]);

const CHECK_CATALOG = [
  { id: "daily_exists", label: "今日日记", actionLabel: "打开今日日记", group: "daily" },
  { id: "daily_todos", label: "今日待办", actionLabel: "查看待办", group: "daily" },
  { id: "daily_schedule_actual", label: "实际日程", actionLabel: "查看日程", group: "daily" },
  { id: "module_work", label: "工作记录", actionLabel: "打开工作记录", group: "module" },
  { id: "module_sport", label: "运动记录", actionLabel: "打开运动记录", group: "module" },
  { id: "module_calories", label: "饮食记录", actionLabel: "打开饮食记录", group: "module" },
  { id: "daily_reflection", label: "今日反思", actionLabel: "查看反思", group: "daily" },
  { id: "weekly_review", label: "本周复盘", actionLabel: "打开本周周记", group: "period" },
  { id: "quarterly_review", label: "季度复盘", actionLabel: "打开本季季记", group: "period" },
  { id: "yearly_review", label: "年度复盘", actionLabel: "打开本年年记", group: "period" },
  { id: "custom", label: "自定义提醒", actionLabel: "打开目标笔记", group: "custom" }
];

const WEEKDAY_LABELS = [
  { day: 1, short: "一" },
  { day: 2, short: "二" },
  { day: 3, short: "三" },
  { day: 4, short: "四" },
  { day: 5, short: "五" },
  { day: 6, short: "六" },
  { day: 0, short: "日" }
];

const WEEKDAY_CN = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

const DEFAULT_SETTINGS = {
  checkIntervalSeconds: 30,
  onlyRemindWhenIncomplete: true,
  showDesktopNotification: true,
  playChime: true,
  chimeVolume: 0.25,
  defaultSnoozeMinutes: 15,
  missedGraceMinutes: 120,
  quietHoursEnabled: true,
  quietHoursStart: "00:00",
  quietHoursEnd: "07:30",
  statusBarShowNext: true,
  windowsTaskTime: "21:50",
  rules: [
    {
      id: "midday-check",
      name: "午间进度检查",
      enabled: false,
      time: "14:30",
      frequency: "daily",
      days: [1, 2, 3, 4, 5, 6, 0],
      lastDays: 3,
      checks: ["daily_exists", "daily_todos"],
      forceNotify: false,
      customNote: "",
      customTargetPath: ""
    },
    {
      id: "work-sport-checkin",
      name: "工作与运动记录",
      enabled: true,
      time: "20:30",
      frequency: "daily",
      days: [1, 2, 3, 4, 5, 6, 0],
      lastDays: 3,
      checks: ["module_work", "module_sport"],
      forceNotify: false,
      customNote: "",
      customTargetPath: ""
    },
    {
      id: "daily-reflection",
      name: "今日反思",
      enabled: true,
      time: "21:45",
      frequency: "daily",
      days: [1, 2, 3, 4, 5, 6, 0],
      lastDays: 3,
      checks: ["daily_reflection"],
      forceNotify: false,
      customNote: "",
      customTargetPath: ""
    },
    {
      id: "bedtime-closure",
      name: "睡前检查",
      enabled: true,
      time: "22:45",
      frequency: "daily",
      days: [1, 2, 3, 4, 5, 6, 0],
      lastDays: 3,
      checks: ["daily_reflection", "module_work", "module_sport", "daily_todos"],
      forceNotify: false,
      customNote: "",
      customTargetPath: ""
    },
    {
      id: "weekly-review",
      name: "本周复盘",
      enabled: true,
      time: "20:30",
      frequency: "weekly",
      days: [0],
      lastDays: 3,
      checks: ["weekly_review"],
      forceNotify: false,
      customNote: "",
      customTargetPath: ""
    },
    {
      id: "quarterly-review",
      name: "季度复盘",
      enabled: true,
      time: "20:00",
      frequency: "quarter_end",
      days: [1, 2, 3, 4, 5, 6, 0],
      lastDays: 3,
      checks: ["quarterly_review"],
      forceNotify: false,
      customNote: "",
      customTargetPath: ""
    },
    {
      id: "yearly-review",
      name: "年度复盘",
      enabled: true,
      time: "20:00",
      frequency: "year_end",
      days: [1, 2, 3, 4, 5, 6, 0],
      lastDays: 7,
      checks: ["yearly_review"],
      forceNotify: false,
      customNote: "",
      customTargetPath: ""
    }
  ]
};

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatDateLocal(now = new Date()) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

function formatTimeLocal(now = new Date()) {
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

function parseTimeHHMM(str) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(str || "").trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute, totalMinutes: hour * 60 + minute };
}

function isoWeekKey(dateStr) {
  const thursday = new Date(dateStr + "T00:00:00Z");
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const year = thursday.getUTCFullYear();
  const days = (thursday.getTime() - Date.UTC(year, 0, 1)) / 86400000;
  return `${year}-W${pad2(Math.ceil((days + 1) / 7))}`;
}

function quarterKey(dateStr) {
  const q = Math.floor((Number(dateStr.slice(5, 7)) - 1) / 3) + 1;
  return `${dateStr.slice(0, 4)}-Q${q}`;
}

function daysToQuarterEnd(dateStr) {
  const year = Number(dateStr.slice(0, 4));
  const month = Number(dateStr.slice(5, 7));
  const qEndMonth = Math.ceil(month / 3) * 3;
  const lastDay = new Date(Date.UTC(year, qEndMonth, 0));
  const cur = new Date(dateStr + "T00:00:00Z");
  return Math.round((lastDay.getTime() - cur.getTime()) / 86400000);
}

function daysToYearEnd(dateStr) {
  const year = Number(dateStr.slice(0, 4));
  const lastDay = new Date(Date.UTC(year, 11, 31));
  const cur = new Date(dateStr + "T00:00:00Z");
  return Math.round((lastDay.getTime() - cur.getTime()) / 86400000);
}

function isQuietHours(nowMinutes, startStr, endStr) {
  const s = parseTimeHHMM(startStr);
  const e = parseTimeHHMM(endStr);
  if (!s || !e || s.totalMinutes === e.totalMinutes) return false;
  if (s.totalMinutes < e.totalMinutes) {
    return nowMinutes >= s.totalMinutes && nowMinutes < e.totalMinutes;
  }
  return nowMinutes >= s.totalMinutes || nowMinutes < e.totalMinutes;
}

function isHeading(line, name, levelOrPrefix = "##") {
  const prefix = typeof levelOrPrefix === "number" ? "#".repeat(levelOrPrefix) : String(levelOrPrefix || "##");
  const re = new RegExp(`^ {0,3}${prefix}[ \\t]+(?:\\d+(?:\\.\\d+)*[.)、]?[ \\t]+)?(.+?)[ \\t]*#*$`);
  const m = re.exec(String(line ?? "").trim());
  return m ? m[1].trim() === name : false;
}

function extractSection(text, headingNames, level = 2) {
  const lines = String(text ?? "").split(/\r?\n/);
  const names = Array.isArray(headingNames) ? headingNames : [headingNames];
  const prefix = "#".repeat(level);
  const idx = lines.findIndex(l => isHeading(l, names[0], prefix) || names.some(n => isHeading(l, n, prefix)));
  if (idx < 0) return "";
  const stopRe = level <= 2 ? /^ {0,3}#{1,2} / : /^ {0,3}#{1,3} /;
  const end = lines.findIndex((l, i) => i > idx && stopRe.test(l));
  return lines.slice(idx + 1, end < 0 ? undefined : end).join("\n");
}

function parseTableRows(text) {
  return String(text ?? "")
    .split(/\r?\n/)
    .map(l => l.replace(/^\s*>\s?/, "").trim())
    .filter(l => /^\|.*\|$/.test(l))
    .slice(1)
    .map(l => l.slice(1, -1).split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, "|")))
    .filter(cells => cells.length > 0 && !cells.every(c => /^:?-+:?$/.test(c)));
}

function cleanStructuredLines(rawBlock) {
  const out = [];
  for (const raw of String(rawBlock ?? "").split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (!trimmed || /^<!--[\s\S]*?-->$/.test(trimmed)) continue;
    if (/^[-*+]\s+\*\*[^*]+\*\*[：:]\s*$/.test(trimmed)) continue;
    if (/^[-*+]\s*(?:\[[ xX]\]\s*)?$/.test(trimmed)) continue;
    const cleaned = trimmed
      .replace(/^[-*+]\s+(?:\[[ xX]\]\s*)?/, "")
      .replace(/^\*\*([^*]+)\*\*[：:]\s*/, "$1：");
    if (cleaned) out.push(cleaned);
  }
  return out;
}

function hasFilledReflection(dailyMarkdown) {
  const sec = extractSection(dailyMarkdown, "反思", 2).replace(
    /^([\x60~]{3,})dataviewjs[ \t]*\n([\s\S]*?)^\1[ \t]*$/gm,
    (block, _f, code) => (code.includes("scripts/diary-plan") ? "" : block)
  );
  const lines = sec
    .replace(/<!--[\s\S]*?-->/g, "")
    .split(/\r?\n/)
    .filter(line => !/^\s*>?\s*\[![^\]]+\]/.test(line))
    .filter(line => !REFLECTION_PROMPTS.has(line.trim()))
    .map(line => line.replace(/^\s*>\s?/, "").trim())
    .filter(line => !/^[-*]?\s*$/.test(line));
  return lines.length > 0;
}

function parseDailyTodosStats(dailyMarkdown) {
  const sec = extractSection(dailyMarkdown, "今日待办", 2);
  if (!sec) return { total: 0, done: 0, partial: 0, canceled: 0, pending: [] };
  const lines = sec.split(/\r?\n/);
  let fence = "";
  let total = 0;
  let done = 0;
  let partial = 0;
  let canceled = 0;
  const pending = [];
  const cbRe = /^([ \t]*(?:>[ \t]*)*(?:[-*+]|\d+[.)])[ \t]+\[)([ xX/\-])(\](?:[ \t]+(.*))?)$/;

  for (const raw of lines) {
    const trimmed = raw.trim();
    const fm = /^([`~]{3,})/.exec(trimmed);
    if (fence) {
      if (fm && fm[1].startsWith(fence)) fence = "";
      continue;
    }
    if (fm) { fence = fm[1]; continue; }
    const m = cbRe.exec(raw);
    if (!m) continue;
    // Keep attachment destinations and Obsidian block IDs out of reminders.
    // This plugin also runs on its own, without the task renderer.
    const body = (m[4] || "")
      .replace(/(?:^|\s)📎\s+(?=\[).*$/u, "")
      .replace(/(?:^|\s)\^[a-zA-Z0-9-]+\s*$/, "")
      // Plain links can also appear in the title. Notifications may show
      // their display text, never a vault path or a URL with private parameters.
      .replace(/!?\[\[[^\]|\n]+(?:\|([^\]\n]*))?\]\]/g, (_, alias) => alias?.trim() || "笔记")
      .replace(/!?\[([^\[\]\n]*)\]\((?:[^()\n]|\([^()\n]*\))*\)/g, (_, label) => label.trim() || "链接")
      .replace(/<?https?:\/\/[^\s<>，。！？、；）]+>?/gi, "链接")
      .replace(/(?:\[|【)[^\]】\n]+(?:\]|】)/g, "")
      .replace(/(?<![\\#\p{L}\p{N}_/-])#[\p{L}_][\p{L}\p{N}_/-]{0,36}(?![\p{L}\p{N}_/-])/gu, "")
      .trim();
    if (!body) continue;
    const ch = m[2].toLowerCase();
    if (ch === "-") { canceled++; continue; }
    total++;
    if (ch === "x") done++;
    else if (ch === "/") { partial++; pending.push(`◐${body}`); }
    else pending.push(body);
  }
  return { total, done, partial, canceled, pending };
}

function hasScheduleActual(dailyMarkdown) {
  const rawSec = extractSection(dailyMarkdown, "今日日程", 2).replace(
    /^([\x60~]{3,})[\w-]*[ \t]*\n([\s\S]*?)^\1[ \t]*$/gm,
    ""
  );
  const rows = parseTableRows(rawSec);
  for (const cells of rows) {
    const right = String(cells[1] ?? "").replace(/<br\s*\/?>/gi, " ").trim();
    if (right) return true;
  }
  return false;
}

function hasWorkCheckin(workMarkdown) {
  if (!workMarkdown) return false;
  const links = cleanStructuredLines(extractSection(workMarkdown, "关联课题与资料", 2));
  const field = cleanStructuredLines(extractSection(workMarkdown, ["实验与工程现场", "成果与项目"], 2));
  const next = cleanStructuredLines(extractSection(workMarkdown, "明日接续与待验证", 2));
  const hourM = extractSection(workMarkdown, "工时", 2).match(/^工时_分钟::[ \t]*(\d+(?:\.\d+)?)/m);
  const mins = hourM ? Number(hourM[1]) : 0;
  return links.length > 0 || field.length > 0 || next.length > 0 || mins > 0;
}

function hasSportCheckin(sportMarkdown) {
  if (!sportMarkdown) return false;
  const trainRows = parseTableRows(extractSection(sportMarkdown, ["训练记录", "活动记录"], 2));
  const hasRow = trainRows.some(cells => (cells[0] || "").trim() || (cells[1] || "").trim());
  const notes = cleanStructuredLines(extractSection(sportMarkdown, "身体体感与技术复盘", 2));
  return hasRow || notes.length > 0;
}

function hasCaloriesCheckin(calMarkdown) {
  if (!calMarkdown) return false;
  const rows = parseTableRows(extractSection(calMarkdown, "餐次记录", 2));
  return rows.some(cells => (cells[0] || "").trim() && ((cells[1] || "").trim() || (cells[2] || "").trim()));
}

function hasPeriodReview(markdown, subHeadingName) {
  if (!markdown) return false;
  let sec = extractSection(markdown, subHeadingName, 3);
  if (!sec) {
    // Fallback to matching any ### *复盘 under section 5
    const lines = markdown.split(/\r?\n/);
    const idx = lines.findIndex(l => /^###\s+.*复盘/.test(l.trim()) && !l.includes("串联") && !l.includes("摘要"));
    if (idx >= 0) {
      const end = lines.findIndex((l, i) => i > idx && /^#{1,3} /.test(l.trim()));
      sec = lines.slice(idx + 1, end < 0 ? undefined : end).join("\n");
    }
  }
  if (!sec) return false;
  const rows = parseTableRows(sec);
  if (rows.length) {
    return rows.some(cells => String(cells[1] ?? "").trim().length > 0);
  }
  return cleanStructuredLines(sec).length > 0;
}

function ruleMatchesDate(rule, dateStr, now = new Date()) {
  if (!rule || !rule.enabled) return false;
  const freq = rule.frequency || "daily";
  const dow = now.getDay(); // 0=Sun..6=Sat
  if (freq === "daily") return true;
  if (freq === "weekdays") return dow >= 1 && dow <= 5;
  if (freq === "weekends") return dow === 0 || dow === 6;
  if (freq === "weekly" || freq === "custom_days") {
    const days = Array.isArray(rule.days) ? rule.days : [0];
    return days.includes(dow);
  }
  if (freq === "quarter_end") {
    const win = Math.max(1, Number(rule.lastDays) || 3);
    const diff = daysToQuarterEnd(dateStr);
    return diff >= 0 && diff < win;
  }
  if (freq === "year_end") {
    const win = Math.max(1, Number(rule.lastDays) || 7);
    const diff = daysToYearEnd(dateStr);
    return diff >= 0 && diff < win;
  }
  return true;
}

function normalizeSettings(raw) {
  const merged = Object.assign(clone(DEFAULT_SETTINGS), raw || {});
  if (!Array.isArray(merged.rules) || !merged.rules.length) {
    merged.rules = clone(DEFAULT_SETTINGS.rules);
  }
  merged.rules = merged.rules.map((r, i) => ({
    id: r.id || `custom-${i + 1}`,
    name: r.name || "未命名提醒",
    enabled: Boolean(r.enabled),
    time: parseTimeHHMM(r.time) ? r.time : "21:30",
    frequency: r.frequency || "daily",
    days: Array.isArray(r.days) ? r.days : [1, 2, 3, 4, 5, 6, 0],
    lastDays: Number(r.lastDays) > 0 ? Number(r.lastDays) : 3,
    checks: Array.isArray(r.checks) && r.checks.length ? r.checks : ["custom"],
    forceNotify: Boolean(r.forceNotify),
    customNote: String(r.customNote || ""),
    customTargetPath: String(r.customTargetPath || "")
  }));
  return merged;
}

function normalizeState(raw) {
  const s = Object.assign({ firedByDate: {}, dismissedByDate: {}, customDoneByDate: {}, snoozed: {} }, raw || {});
  return s;
}

function pruneState(state, keepDays = 14, now = new Date()) {
  const cutoff = new Date(now.getTime() - keepDays * 86400000);
  const minDate = formatDateLocal(cutoff);
  for (const mapKey of ["firedByDate", "dismissedByDate", "customDoneByDate"]) {
    const bucket = state[mapKey] || {};
    for (const d of Object.keys(bucket)) {
      if (d < minDate) delete bucket[d];
    }
  }
  const todayStr = formatDateLocal(now);
  for (const rid of Object.keys(state.snoozed || {})) {
    if (state.snoozed[rid]?.date && state.snoozed[rid].date < todayStr) {
      delete state.snoozed[rid];
    }
  }
}

async function readVaultText(app, path) {
  const file = app.vault.getAbstractFileByPath(path);
  if (!file) return { exists: false, file: null, text: "" };
  const text = await (app.vault.cachedRead ? app.vault.cachedRead(file) : app.vault.read(file));
  return { exists: true, file, text };
}

async function evaluateSnapshot(app, dateStr, state, now = new Date()) {
  const wk = isoWeekKey(dateStr);
  const qk = quarterKey(dateStr);
  const yk = dateStr.slice(0, 4);

  const dailyPath = `日记/日记/${dateStr}.md`;
  const workPath = `日记/模块/工作/${dateStr} 工作.md`;
  const sportPathPrimary = `日记/模块/运动/${dateStr} 运动.md`;
  const sportPathLegacy = `日记/模块/活动/${dateStr} 活动.md`;
  const calPath = `日记/模块/热量/${dateStr} 热量.md`;
  const weekPath = `日记/周记/${wk}.md`;
  const quarterPath = `日记/季记/${qk}.md`;
  const yearPath = `日记/年记/${yk}.md`;

  const [dailyRes, workRes, sportPrim, sportLeg, calRes, weekRes, quarterRes, yearRes] = await Promise.all([
    readVaultText(app, dailyPath),
    readVaultText(app, workPath),
    readVaultText(app, sportPathPrimary),
    readVaultText(app, sportPathLegacy),
    readVaultText(app, calPath),
    readVaultText(app, weekPath),
    readVaultText(app, quarterPath),
    readVaultText(app, yearPath)
  ]);

  const sportRes = sportPrim.exists ? sportPrim : sportLeg;
  const todos = dailyRes.exists ? parseDailyTodosStats(dailyRes.text) : { total: 0, done: 0, pending: [] };
  const reflectionDone = dailyRes.exists ? hasFilledReflection(dailyRes.text) : false;
  const schedActualDone = dailyRes.exists ? hasScheduleActual(dailyRes.text) : false;
  const workDone = workRes.exists ? hasWorkCheckin(workRes.text) : false;
  const sportDone = sportRes.exists ? hasSportCheckin(sportRes.text) : false;
  const calDone = calRes.exists ? hasCaloriesCheckin(calRes.text) : false;
  const weekDone = weekRes.exists ? hasPeriodReview(weekRes.text, "本周复盘") : false;
  const quarterDone = quarterRes.exists ? hasPeriodReview(quarterRes.text, "季度复盘") : false;
  const yearDone = yearRes.exists ? hasPeriodReview(yearRes.text, "年度复盘") : false;

  const items = {
    daily_exists: {
      id: "daily_exists",
      label: "今日日记",
      done: dailyRes.exists,
      detail: dailyRes.exists ? "今日日记已创建" : "今日日记尚未创建",
      path: dailyPath,
      heading: ""
    },
    daily_todos: {
      id: "daily_todos",
      label: "今日待办",
      done: !dailyRes.exists ? false : (todos.total === 0 || todos.done === todos.total),
      detail: !dailyRes.exists
        ? "还没有今日日记"
        : todos.total === 0
          ? (todos.canceled > 0 ? `今天有 ${todos.canceled} 项已略过` : "今日暂未添加待办")
          : todos.done === todos.total
            ? `已全部完成 (${todos.done}/${todos.total})`
            : `还有 ${todos.total - todos.done} 项未完成${todos.partial ? `（含阶段完成 ${todos.partial} 项）` : ""}：${todos.pending.slice(0, 2).join("、")}${todos.pending.length > 2 ? "…" : ""}`,
      path: dailyPath,
      heading: "今日待办"
    },
    daily_schedule_actual: {
      id: "daily_schedule_actual",
      label: "实际日程",
      done: schedActualDone,
      detail: schedActualDone ? "已记录实际日程" : "尚未填写日程右侧的实际记录",
      path: dailyPath,
      heading: "今日日程"
    },
    module_work: {
      id: "module_work",
      label: "工作记录",
      done: workDone,
      detail: workDone ? "已记录今天的工作" : (workRes.exists ? "工作记录还是空的" : "还没有今天的工作记录"),
      path: workPath,
      heading: "实验与工程现场"
    },
    module_sport: {
      id: "module_sport",
      label: "运动记录",
      done: sportDone,
      detail: sportDone ? "已记录今天的运动" : (sportRes.exists ? "运动记录还是空的" : "还没有今天的运动记录"),
      path: sportPrim.exists || !sportLeg.exists ? sportPathPrimary : sportPathLegacy,
      heading: "训练记录"
    },
    module_calories: {
      id: "module_calories",
      label: "饮食记录",
      done: calDone,
      detail: calDone ? "已记录今天的饮食" : "还没有今天的饮食记录",
      path: calPath,
      heading: "餐次记录"
    },
    daily_reflection: {
      id: "daily_reflection",
      label: "今日反思",
      done: reflectionDone,
      detail: reflectionDone ? "已填写今日反思" : "今日反思尚未填写",
      path: dailyPath,
      heading: "反思"
    },
    weekly_review: {
      id: "weekly_review",
      label: `本周复盘 (${wk})`,
      done: weekDone,
      detail: weekDone ? `${wk} 本周复盘已填写` : (weekRes.exists ? `${wk}「本周复盘」表格尚为空` : `${wk} 周记尚未创建`),
      path: weekPath,
      heading: "本周复盘",
      periodKind: "weekly",
      periodKey: wk
    },
    quarterly_review: {
      id: "quarterly_review",
      label: `季度复盘 (${qk})`,
      done: quarterDone,
      detail: quarterDone ? `${qk} 季度复盘已填写` : (quarterRes.exists ? `${qk}「季度复盘」表格尚为空` : `${qk} 季记尚未创建`),
      path: quarterPath,
      heading: "季度复盘",
      periodKind: "quarterly",
      periodKey: qk
    },
    yearly_review: {
      id: "yearly_review",
      label: `年度复盘 (${yk})`,
      done: yearDone,
      detail: yearDone ? `${yk} 年度复盘已填写` : (yearRes.exists ? `${yk}「年度复盘」表格尚为空` : `${yk} 年记尚未创建`),
      path: yearPath,
      heading: "年度复盘",
      periodKind: "yearly",
      periodKey: yk
    }
  };

  return {
    date: dateStr,
    weekKey: wk,
    quarterKey: qk,
    yearKey: yk,
    items,
    todos,
    customDoneMap: state?.customDoneByDate?.[dateStr] || {}
  };
}

function evaluateRule(rule, snapshot) {
  const checks = Array.isArray(rule.checks) && rule.checks.length ? rule.checks : ["custom"];
  const results = [];
  for (const cid of checks) {
    if (cid === "custom") {
      const customDone = Boolean(snapshot.customDoneMap?.[rule.id]);
      results.push({
        id: "custom",
        label: rule.name || "自定义提醒",
        done: customDone,
        detail: rule.customNote || (customDone ? "已标记今日完成" : "做完后可以手动标记为已完成。"),
        path: rule.customTargetPath || snapshot.items.daily_exists.path,
        heading: ""
      });
    } else if (snapshot.items[cid]) {
      results.push(snapshot.items[cid]);
    }
  }
  const pending = results.filter(r => !r.done);
  return {
    results,
    pending,
    allDone: results.length > 0 && pending.length === 0
  };
}

function evaluateSchedulerTick(settings, state, snapshot, now = new Date()) {
  const dateStr = snapshot.date;
  const nowMs = now.getTime();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const grace = Math.max(5, Number(settings.missedGraceMinutes) || 120);
  const quiet = settings.quietHoursEnabled && isQuietHours(nowMinutes, settings.quietHoursStart, settings.quietHoursEnd);

  const triggered = [];
  const silentCompleted = [];

  for (const rule of settings.rules) {
    if (!rule.enabled) continue;
    if (state.dismissedByDate?.[dateStr]?.[rule.id]) continue;

    const evalRes = evaluateRule(rule, snapshot);
    const needNotify = !settings.onlyRemindWhenIncomplete || rule.forceNotify || !evalRes.allDone;

    // 1. Check expired snooze
    const snooze = state.snoozed?.[rule.id];
    if (snooze && snooze.date === dateStr && nowMs >= snooze.untilMs) {
      delete state.snoozed[rule.id];
      if (needNotify) triggered.push({ rule, evalRes, reason: "snooze" });
      else silentCompleted.push(rule.id);
      continue;
    }

    // 2. Check scheduled time
    if (quiet) continue;
    if (!ruleMatchesDate(rule, dateStr, now)) continue;
    const t = parseTimeHHMM(rule.time);
    if (!t) continue;
    const diffMin = nowMinutes - t.totalMinutes;
    if (diffMin < 0 || diffMin > grace) continue;

    const alreadyFiredTime = state.firedByDate?.[dateStr]?.[rule.id];
    if (alreadyFiredTime === rule.time) continue;

    (state.firedByDate[dateStr] ??= {})[rule.id] = rule.time;
    if (needNotify) {
      triggered.push({ rule, evalRes, reason: diffMin === 0 ? "exact" : "missed_grace" });
    } else {
      silentCompleted.push(rule.id);
    }
  }

  return { triggered, silentCompleted };
}

function findNextUpcomingRule(settings, state, now = new Date()) {
  const dateStr = formatDateLocal(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowMs = now.getTime();

  let best = null;
  for (const rule of settings.rules) {
    if (!rule.enabled) continue;
    if (state.dismissedByDate?.[dateStr]?.[rule.id]) continue;

    const snooze = state.snoozed?.[rule.id];
    if (snooze && snooze.date === dateStr && snooze.untilMs > nowMs) {
      const sd = new Date(snooze.untilMs);
      const mins = sd.getHours() * 60 + sd.getMinutes();
      if (mins > nowMinutes && (!best || mins < best.minutes)) {
        best = { rule, time: formatTimeLocal(sd), minutes: mins, isSnooze: true };
      }
      continue;
    }

    if (!ruleMatchesDate(rule, dateStr, now)) continue;
    const t = parseTimeHHMM(rule.time);
    if (!t || t.totalMinutes <= nowMinutes) continue;
    if (state.firedByDate?.[dateStr]?.[rule.id] === rule.time) continue;
    if (!best || t.totalMinutes < best.minutes) {
      best = { rule, time: rule.time, minutes: t.totalMinutes, isSnooze: false };
    }
  }
  return best;
}

function buildDailyFromTemplate(tplContent, dateStr, now = new Date()) {
  const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
  const wkFull = isoWeekKey(dateStr);
  const [wkYear, wkPart] = wkFull.split("-W");
  const qNum = String(Math.floor((Number(dateStr.slice(5, 7)) - 1) / 3) + 1);
  const dow = new Date(dateStr + "T12:00:00").getDay();
  const weekday = WEEKDAY_CN[dow] || "星期一";

  return String(tplContent ?? "")
    .replace(/\{\{date:YYYYMMDDHHmmss\}\}/g, stamp)
    .replace(/\{\{date:YYYY-MM-DD\}\}/g, dateStr)
    .replace(/\{\{date:WW\}\}/g, wkPart)
    .replace(/\{\{date:GGGG\}\}/g, wkYear)
    .replace(/\{\{date:YYYY\}\}/g, dateStr.slice(0, 4))
    .replace(/\{\{date:Q\}\}/g, qNum)
    .replace(/\{\{date:dddd\}\}/g, weekday);
}

function buildModuleMarkdown(dateStr, rawKey) {
  const key = rawKey === "sport" ? "activity" : rawKey;
  const tagMap = { work: "Work", activity: "Sport", calories: "Calories" };
  const clsMap = { work: "diary-module-work", activity: "diary-module-sport", calories: "diary-module-calories" };
  const parts = [
    "---",
    "date: " + dateStr,
    "diary_module: " + key,
    "tags: [Diary, Module, " + (tagMap[key] || "Submodule") + "]",
    "cssclasses: [diary-plan-module, " + (clsMap[key] || "diary-module-sub") + "]",
    'number headings: "off"',
    "---",
    ""
  ];
  if (key === "work") {
    parts.push(
      `> [!summary]+ 工作记忆台 · ${dateStr}`,
      `> [[日记/日记/${dateStr}|← 返回当日主日记]] · [[日记/00_日记中心|日记中心]] · [[00_工作与项目/00_工作总入口|工作总入口]]`,
      "",
      "## 关联课题与资料",
      "",
      "- ",
      "",
      "## 实验与工程现场",
      "",
      "- **核心推进**：",
      "- **现象与关键结论**：",
      "- **异常与踩坑记录**：",
      "",
      "## 明日接续与待验证",
      "",
      "- [ ] ",
      ""
    );
  } else if (key === "activity") {
    parts.push(
      `> [!summary]+ 运动训练台 · ${dateStr}`,
      `> [[日记/日记/${dateStr}|← 返回当日主日记]] · [[02_成长与创作/02_健康运动/00_当前入口|健康运动中心]] · [[02_成长与创作/02_健康运动/01_训练日志/训练计划and训练课/2026上半年训练课总览|训练课总览]]`,
      "",
      "## 训练记录",
      "",
      "| 专项分类 | 训练内容（动作 / 组数 / 距离配速） | 时长（min） | 心率（bpm） | RPE（1-5） | 消耗（kcal） |",
      "| --- | --- | ---: | ---: | ---: | ---: |",
      "|  |  |  |  |  |  |",
      "",
      "## 身体体感与技术复盘",
      "",
      "- **技术与表现记忆**：",
      "- **身体信号与疲劳反馈**：",
      "- **晨脉 / 血压 / 睡眠备注**：",
      ""
    );
  } else {
    parts.push(
      `> [!summary]+ 饮食与热量台 · ${dateStr}`,
      `> [[日记/日记/${dateStr}|← 返回当日主日记]] · [[日记/模块/运动/${dateStr} 运动|当日运动记录]]`,
      "",
      "## 餐次记录",
      "",
      "| 餐次 | 估算热量（kcal） | 吃了什么（选填） |",
      "| --- | ---: | --- |",
      "|  |  |  |",
      ""
    );
  }
  parts.push("~~~dataviewjs", 'await dv.view("scripts/diary-plan", {view:"detail"});', "~~~", "");
  return parts.join("\n");
}

function insertReflectionIntoMarkdown(currentText, reflectionInput) {
  const clean = String(reflectionInput ?? "").trim();
  if (!clean) throw new Error("请填写反思或总结内容");

  const newline = currentText.includes("\r\n") ? "\r\n" : "\n";
  const lines = currentText.split(/\r?\n/);
  const rIdx = lines.findIndex(l => isHeading(l, "反思", 2));
  const entryLines = clean.split(/\r?\n/).map(l => l.trimEnd()).filter(Boolean);

  if (rIdx < 0) {
    lines.push("", "## 反思", "", ...entryLines);
    return lines.join(newline);
  }

  let rEnd = lines.findIndex((l, i) => i > rIdx && /^ {0,3}#{1,2} /.test(l));
  if (rEnd < 0) rEnd = lines.length;

  // Stop strictly before dataviewjs modules block inside ## 反思
  let insertBefore = rEnd;
  let fence = "";
  for (let i = rIdx + 1; i < rEnd; i++) {
    const t = lines[i].trim();
    const fm = /^([`~]{3,})(.*)$/.exec(t);
    if (!fence && fm && fm[2].includes("dataviewjs")) {
      fence = fm[1];
      const lookahead = lines.slice(i + 1, rEnd).join("\n");
      if (lookahead.includes("scripts/diary-plan")) {
        insertBefore = i;
        break;
      }
    } else if (fence && fm && fm[1].startsWith(fence)) {
      fence = "";
    }
  }

  while (insertBefore > rIdx + 1 && !lines[insertBefore - 1].trim()) insertBefore--;

  const payload = insertBefore === rIdx + 1 ? ["", ...entryLines, ""] : ["", ...entryLines];
  lines.splice(insertBefore, 0, ...payload);
  return lines.join(newline);
}

class DiaryReminderPlugin extends Plugin {
  async onload() {
    await this.loadPluginData();

    this.activeModal = null;
    this.lastSnapshot = null;
    this.refreshTimer = null;

    this.statusBarEl = this.addStatusBarItem();
    this.statusBarEl.addClass("dr-status-bar-pill");
    this.statusBarEl.setAttribute("role", "button");
    this.statusBarEl.tabIndex = 0;
    this.statusBarEl.addEventListener("click", () => this.openCheckinPanel());
    this.statusBarEl.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        this.openCheckinPanel();
      }
    });

    this.addRibbonIcon("bell-ring", "日记提醒", () => this.openCheckinPanel());

    this.addCommand({
      id: "open-checkin-panel",
      name: "检查今日记录",
      callback: () => this.openCheckinPanel()
    });

    this.addCommand({
      id: "quick-write-reflection",
      name: "写今日反思",
      callback: () => this.openCheckinPanel({ focusReflection: true })
    });

    this.addCommand({
      id: "test-reminder-alert",
      name: "测试提醒",
      callback: () => this.triggerTestReminder()
    });

    this.addSettingTab(new DiaryReminderSettingTab(this.app, this));

    const debouncedRefresh = () => {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = setTimeout(() => {
        this.refreshStatusBar().catch(() => {});
      }, 700);
    };
    this.registerEvent(this.app.vault.on("modify", debouncedRefresh));
    this.registerEvent(this.app.vault.on("create", debouncedRefresh));
    this.registerEvent(this.app.vault.on("delete", debouncedRefresh));
    this.registerEvent(this.app.vault.on("rename", debouncedRefresh));

    this.registerInterval(window.setInterval(() => {
      this.runTick().catch(err => console.error("[diary-reminder] tick error:", err));
    }, 30 * 1000));

    // Initial check 4s after Obsidian settles on startup
    setTimeout(() => {
      this.runTick().catch(err => console.error("[diary-reminder] startup tick:", err));
    }, 4000);
  }

  onunload() {
    clearTimeout(this.refreshTimer);
    if (this.activeModal) {
      this.activeModal.close();
      this.activeModal = null;
    }
  }

  async loadPluginData() {
    const raw = (await this.loadData()) || {};
    this.settings = normalizeSettings(raw.settings);
    this.state = normalizeState(raw.state);
    pruneState(this.state);
  }

  async savePluginData() {
    pruneState(this.state);
    await this.saveData({ settings: this.settings, state: this.state });
  }

  async getTodayStatus() {
    const now = new Date();
    const dateStr = formatDateLocal(now);
    const snapshot = await evaluateSnapshot(this.app, dateStr, this.state, now);
    this.lastSnapshot = snapshot;
    const nextRule = findNextUpcomingRule(this.settings, this.state, now);
    return { now, dateStr, snapshot, nextRule };
  }

  async refreshStatusBar() {
    if (!this.statusBarEl) return { snapshot: null, nextRule: null };
    const { snapshot, nextRule } = await this.getTodayStatus();
    const coreIds = ["daily_reflection", "module_work", "module_sport"];
    const corePending = coreIds.filter(id => !snapshot.items[id]?.done);
    const totalPendingCount = corePending.length;

    this.statusBarEl.removeClass("is-ok", "is-warn");
    if (totalPendingCount === 0) {
      this.statusBarEl.addClass("is-ok");
      this.statusBarEl.textContent = "✓ 今日记录已完成";
    } else {
      this.statusBarEl.addClass("is-warn");
      const labels = corePending.map(id => {
        if (id === "daily_reflection") return "反思";
        if (id === "module_work") return "工作";
        return "运动";
      }).join("·");
      const nextTag = this.settings.statusBarShowNext && nextRule ? ` | ⏰${nextRule.time}` : "";
      this.statusBarEl.textContent = `待记录：${labels}${nextTag}`;
    }

    const lines = [
      `Here & Yonder · 日记提醒 · ${snapshot.date}`,
      `今日反思：${snapshot.items.daily_reflection.detail}`,
      `工作记录：${snapshot.items.module_work.detail}`,
      `运动记录：${snapshot.items.module_sport.detail}`,
      nextRule ? `下次提醒：${nextRule.time} ${nextRule.rule.name}` : "今天没有其他提醒",
      "点击检查今日记录"
    ];
    this.statusBarEl.setAttribute("aria-label", lines.join("\n"));
    return { snapshot, nextRule };
  }

  async runTick() {
    const { now, snapshot } = await this.getTodayStatus();
    const { triggered, silentCompleted } = evaluateSchedulerTick(this.settings, this.state, snapshot, now);

    if (triggered.length || silentCompleted.length) {
      await this.savePluginData();
    }
    await this.refreshStatusBar();

    if (triggered.length) {
      const lead = triggered[0];
      const mergedCheckIds = [...new Set(triggered.flatMap(t => t.rule.checks || []))];
      this.presentReminder({
        rule: lead.rule,
        triggeredRules: triggered.map(t => t.rule),
        checkIds: mergedCheckIds,
        snapshot,
        reason: lead.reason
      });
    }
  }

  playChimeSound() {
    if (!this.settings.playChime) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const vol = Math.min(0.8, Math.max(0.05, Number(this.settings.chimeVolume) || 0.25));
      const notes = [587.33, 880.0]; // D5 -> A5 gentle chime
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.14);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + idx * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.14 + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.14);
        osc.stop(ctx.currentTime + idx * 0.14 + 0.7);
      });
      setTimeout(() => ctx.close().catch(() => {}), 1500);
    } catch (_) {
      // ignore audio errors
    }
  }

  sendDesktopNotification(title, body, onClick) {
    if (!this.settings.showDesktopNotification) return;
    try {
      if (typeof Notification === "undefined") return;
      const show = () => {
        const n = new Notification(title, { body, silent: !this.settings.playChime });
        n.onclick = () => {
          try { window.focus(); } catch (_) {}
          onClick?.();
        };
      };
      if (Notification.permission === "granted") show();
      else if (Notification.permission !== "denied") {
        Notification.requestPermission().then(perm => {
          if (perm === "granted") show();
        }).catch(() => {});
      }
    } catch (_) {
      // ignore desktop notification issues
    }
  }

  presentReminder({ rule, triggeredRules, checkIds, snapshot, reason = "scheduled" }) {
    const evalSummary = evaluateRule({ ...rule, checks: checkIds }, snapshot);
    const pendingLabels = evalSummary.pending.map(p => p.label);
    const title = triggeredRules?.length > 1
      ? `⏰ ${triggeredRules.map(r => r.name).join(" + ")}`
      : `⏰ ${rule.name}`;
    const body = pendingLabels.length
      ? `待完成：${pendingLabels.join("、")}`
      : (rule.customNote || "到了设定的提醒时间。");

    this.playChimeSound();
    new Notice(`${title}\n${body}`, 6500);

    const openPopup = () => {
      if (this.activeModal) {
        this.activeModal.close();
      }
      this.activeModal = new ReminderModal(this.app, this, {
        rule,
        triggeredRules: triggeredRules || [rule],
        checkIds,
        snapshot,
        focusReflection: checkIds.includes("daily_reflection") && !snapshot.items.daily_reflection.done,
        isManual: false,
        reason
      });
      this.activeModal.open();
    };

    this.sendDesktopNotification("Here & Yonder · " + title, body, openPopup);
    openPopup();
  }

  async openCheckinPanel(options = {}) {
    const { snapshot } = await this.getTodayStatus();
    if (this.activeModal) this.activeModal.close();
    const allIds = ["daily_exists", "module_work", "module_sport", "daily_reflection", "daily_schedule_actual", "daily_todos", "module_calories"];
    if (new Date().getDay() === 0 || !snapshot.items.weekly_review.done) {
      allIds.push("weekly_review");
    }
    this.activeModal = new ReminderModal(this.app, this, {
      rule: { id: "manual-inspect", name: "今日记录检查", time: formatTimeLocal(), checks: allIds },
      triggeredRules: [],
      checkIds: allIds,
      snapshot,
      focusReflection: Boolean(options.focusReflection),
      isManual: true
    });
    this.activeModal.open();
  }

  async triggerTestReminder(rule = null) {
    const { snapshot } = await this.getTodayStatus();
    const targetRule = rule || this.settings.rules.find(r => r.id === "daily-reflection") || this.settings.rules[0];
    this.presentReminder({
      rule: targetRule,
      triggeredRules: [targetRule],
      checkIds: targetRule.checks || ["daily_reflection", "module_work", "module_sport"],
      snapshot,
      reason: "test"
    });
  }

  async ensureFolder(folderPath) {
    if (this.app.vault.getAbstractFileByPath(folderPath)) return;
    const parts = folderPath.split("/").filter(Boolean);
    let cur = "";
    for (const part of parts) {
      cur = cur ? `${cur}/${part}` : part;
      if (!this.app.vault.getAbstractFileByPath(cur)) {
        try { await this.app.vault.createFolder(cur); } catch (_) {}
      }
    }
  }

  async ensureDailyFile(dateStr) {
    const path = `日记/日记/${dateStr}.md`;
    let file = this.app.vault.getAbstractFileByPath(path);
    if (file) return file;
    await this.ensureFolder("日记/日记");
    const tplFile = this.app.vault.getAbstractFileByPath("模板/日记模板.md");
    const tplText = tplFile
      ? await this.app.vault.read(tplFile)
      : `---\ndate: {{date:YYYY-MM-DD}}\ntags: [Diary, Daily]\ncssclasses: [diary-plan]\ndiary_layout: plan-v2\n---\n\n## 今日待办\n\n- [ ] [工作] \n\n## 今日日程\n\n## 反思\n\n*记录今日状态与认知觉察（详细工作进展与待跟进事项可沉淀至下方「工作」模块）*\n`;
    const content = buildDailyFromTemplate(tplText, dateStr, new Date());
    file = await this.app.vault.create(path, content);
    return file;
  }

  async ensurePeriodFile(kind, key) {
    const cfg = {
      weekly: { folder: "日记/周记", tpl: "模板/周记模板.md" },
      quarterly: { folder: "日记/季记", tpl: "模板/季记模板.md" },
      yearly: { folder: "日记/年记", tpl: "模板/年记模板.md" }
    }[kind];
    if (!cfg) return null;
    const path = `${cfg.folder}/${key}.md`;
    let file = this.app.vault.getAbstractFileByPath(path);
    if (file) return file;
    await this.ensureFolder(cfg.folder);
    const tplFile = this.app.vault.getAbstractFileByPath(cfg.tpl);
    if (!tplFile) return null;
    let content = await this.app.vault.read(tplFile);
    const now = new Date();
    const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
    content = content.replace(/\{\{date:YYYYMMDDHHmmss\}\}/g, stamp);
    if (kind === "weekly") {
      content = content.replace(/\{\{date:GGGG\}\}/g, key.slice(0, 4)).replace(/\{\{date:WW\}\}/g, key.slice(-2));
    } else if (kind === "quarterly") {
      content = content.replace(/\{\{date:YYYY\}\}/g, key.slice(0, 4)).replace(/\{\{date:Q\}\}/g, key.slice(-1));
    } else {
      content = content.replace(/\{\{date:YYYY\}\}/g, key.slice(0, 4));
    }
    return await this.app.vault.create(path, content);
  }

  async openCheckTarget(item, dateStr) {
    let file = this.app.vault.getAbstractFileByPath(item.path);
    if (!file) {
      if (item.id === "daily_exists" || item.path.startsWith("日记/日记/")) {
        file = await this.ensureDailyFile(dateStr);
      } else if (item.id === "module_work") {
        await this.ensureFolder("日记/模块/工作");
        file = await this.app.vault.create(item.path, buildModuleMarkdown(dateStr, "work"));
      } else if (item.id === "module_sport") {
        await this.ensureFolder("日记/模块/运动");
        file = await this.app.vault.create(item.path, buildModuleMarkdown(dateStr, "activity"));
      } else if (item.id === "module_calories") {
        await this.ensureFolder("日记/模块/热量");
        file = await this.app.vault.create(item.path, buildModuleMarkdown(dateStr, "calories"));
      } else if (item.periodKind && item.periodKey) {
        file = await this.ensurePeriodFile(item.periodKind, item.periodKey);
      }
    }
    if (!file) {
      new Notice("未找到目标笔记：" + item.path);
      return;
    }

    const leaf = this.app.workspace.getLeaf(false);
    await leaf.openFile(file, item.heading ? { state: { mode: "source" } } : undefined);

    if (item.heading && leaf.view?.editor) {
      const editor = leaf.view.editor;
      const lineCount = editor.lineCount();
      let targetLine = -1;
      for (let i = 0; i < lineCount; i++) {
        const lineText = editor.getLine(i);
        if (isHeading(lineText, item.heading, "##") || isHeading(lineText, item.heading, "###")) {
          targetLine = Math.min(lineCount - 1, i + 2);
          break;
        }
      }
      if (targetLine >= 0) {
        const pos = { line: targetLine, ch: 0 };
        editor.setCursor(pos);
        editor.scrollIntoView({ from: pos, to: pos }, true);
      }
    }
  }

  async writeQuickReflection(dateStr, content) {
    const file = await this.ensureDailyFile(dateStr);
    await this.app.vault.process(file, text => insertReflectionIntoMarkdown(text, content));
    await this.refreshStatusBar();
  }

  async snoozeRules(rules, minutes, dateStr) {
    const untilMs = Date.now() + Math.max(1, minutes) * 60 * 1000;
    for (const r of rules) {
      this.state.snoozed[r.id] = { date: dateStr, untilMs };
    }
    await this.savePluginData();
    await this.refreshStatusBar();
  }

  async dismissRulesToday(rules, dateStr) {
    for (const r of rules) {
      (this.state.dismissedByDate[dateStr] ??= {})[r.id] = true;
      delete this.state.snoozed[r.id];
    }
    await this.savePluginData();
    await this.refreshStatusBar();
  }

  async markCustomDoneToday(ruleId, dateStr, done = true) {
    (this.state.customDoneByDate[dateStr] ??= {})[ruleId] = done;
    await this.savePluginData();
    await this.refreshStatusBar();
  }

  getPluginFolderPath() {
    const base = this.app.vault.adapter?.getBasePath?.();
    if (!base) return "";
    const sep = base.includes("\\") ? "\\" : "/";
    return [base, this.app.vault.configDir, "plugins", PLUGIN_ID].join(sep);
  }

  runWindowsTaskAction(action) {
    try {
      const { execFile } = require("child_process");
      const base = this.app.vault.adapter?.getBasePath?.();
      const pluginDir = this.getPluginFolderPath();
      if (!base || !pluginDir) {
        new Notice("后台提醒仅支持 Windows。");
        return;
      }
      const scriptPath = `${pluginDir}\\windows-watchdog.ps1`;
      const vaultName = this.app.vault.getName();
      const time = parseTimeHHMM(this.settings.windowsTaskTime) ? this.settings.windowsTaskTime : "21:50";

      if (action === "install") {
        const psCmd = `powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${scriptPath}" -VaultPath "${base}" -VaultName "${vaultName}"`;
        execFile("schtasks.exe", ["/Create", "/F", "/SC", "DAILY", "/ST", time, "/TN", TASK_NAME, "/TR", psCmd], (err, _out, stderr) => {
          if (err) new Notice("注册 Windows 任务失败：" + (stderr || err.message), 6000);
          else new Notice(`已设置 Windows 日记提醒，每天 ${time} 提醒。`, 5000);
        });
      } else if (action === "uninstall") {
        execFile("schtasks.exe", ["/Delete", "/F", "/TN", TASK_NAME], (err, _out, stderr) => {
          if (err) new Notice("卸载提示：" + (stderr || err.message), 5000);
          else new Notice(`已移除 Windows 日记提醒。`, 4000);
        });
      } else if (action === "test") {
        execFile("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath, "-VaultPath", base, "-VaultName", vaultName, "-ForceTest"], (err, out, stderr) => {
          if (err) new Notice("试运行失败：" + (stderr || err.message), 6000);
          else new Notice(out?.trim() || "已发送 Windows 测试通知。", 4500);
        });
      } else if (action === "query") {
        execFile("schtasks.exe", ["/Query", "/TN", TASK_NAME], (err) => {
          if (err) new Notice("尚未注册 Windows 后台任务。", 4500);
          else new Notice(`Windows 日记提醒已启用。`, 4500);
        });
      }
    } catch (e) {
      new Notice("无法调用系统命令：" + e.message, 5000);
    }
  }
}

class ReminderModal extends Modal {
  constructor(app, plugin, opts) {
    super(app);
    this.plugin = plugin;
    this.opts = opts;
    this.showAll = false;
    this.reflectionDraft = "";
  }

  onOpen() {
    this.modalEl.addClass("dr-modal");
    this.render();
  }

  onClose() {
    if (this.plugin.activeModal === this) {
      this.plugin.activeModal = null;
    }
    this.contentEl.empty();
  }

  render() {
    const { contentEl } = this;
    contentEl.empty();
    const { rule, triggeredRules, checkIds, snapshot, isManual, focusReflection } = this.opts;

    // Header
    const head = contentEl.createDiv("dr-modal-head");
    const titleWrap = head.createDiv("dr-modal-title-wrap");
    titleWrap.createSpan({ text: isManual ? "日记提醒" : `定时提醒 · ${rule.time || ""}`, cls: "dr-kicker" });
    titleWrap.createEl("h2", { text: rule.name, cls: "dr-modal-title" });
    head.createSpan({ text: `${snapshot.date} · ${snapshot.weekKey}`, cls: "dr-date-pill" });

    if (rule.customNote) {
      contentEl.createDiv({ text: rule.customNote, cls: "dr-custom-note" });
    }

    // Checklist items
    const activeIds = this.showAll
      ? ["daily_exists", "module_work", "module_sport", "daily_reflection", "daily_schedule_actual", "daily_todos", "module_calories", "weekly_review"]
      : checkIds;
    const evalSummary = evaluateRule({ ...rule, checks: activeIds }, snapshot);

    const toolbar = contentEl.createDiv("dr-toolbar-row");
    const pendingCount = evalSummary.pending.length;
    toolbar.createSpan({
      text: pendingCount === 0 ? "✓ 已全部完成" : `还有 ${pendingCount} 项未完成`,
      cls: pendingCount === 0 ? "dr-summary-pill is-ok" : "dr-summary-pill is-warn"
    });
    const toggleAllBtn = toolbar.createEl("button", {
      text: this.showAll ? "只看本次提醒" : "查看全部记录",
      cls: "dr-ghost-btn"
    });
    toggleAllBtn.type = "button";
    toggleAllBtn.addEventListener("click", () => {
      this.showAll = !this.showAll;
      this.render();
    });

    const listEl = contentEl.createDiv("dr-check-list");
    for (const item of evalSummary.results) {
      const row = listEl.createDiv(`dr-check-row ${item.done ? "is-done" : "is-pending"}`);
      const info = row.createDiv("dr-check-info");
      const top = info.createDiv("dr-check-top");
      top.createSpan({ text: item.done ? "✓" : "!", cls: "dr-check-icon" });
      top.createSpan({ text: item.label, cls: "dr-check-label" });
      top.createSpan({ text: item.done ? "已完成" : "待完成", cls: `dr-state-badge ${item.done ? "is-ok" : "is-warn"}` });
      info.createDiv({ text: item.detail, cls: "dr-check-detail" });

      const act = row.createDiv("dr-check-actions");
      if (item.id === "custom") {
        const markBtn = act.createEl("button", {
          text: item.done ? "已标记完成 ✓" : "✓ 标为已完成",
          cls: item.done ? "dr-ghost-btn" : "dr-primary-btn"
        });
        markBtn.type = "button";
        markBtn.addEventListener("click", async () => {
          await this.plugin.markCustomDoneToday(rule.id, snapshot.date, !item.done);
          this.opts.snapshot = (await this.plugin.getTodayStatus()).snapshot;
          this.render();
        });
      }
      const catalog = CHECK_CATALOG.find(c => c.id === item.id);
      const goBtn = act.createEl("button", {
        text: catalog?.actionLabel || "前往记录",
        cls: item.done ? "dr-ghost-btn" : "dr-accent-btn"
      });
      goBtn.type = "button";
      goBtn.addEventListener("click", async () => {
        this.close();
        await this.plugin.openCheckTarget(item, snapshot.date);
      });
    }

    // Built-in Quick Reflection Micro-Input
    const shouldShowReflectBox = !snapshot.items.daily_reflection.done || focusReflection || checkIds.includes("daily_reflection");
    if (shouldShowReflectBox) {
      const box = contentEl.createDiv("dr-reflect-box");
      const bHead = box.createDiv("dr-reflect-head");
      bHead.createSpan({ text: "今日反思", cls: "dr-reflect-title" });
      const chips = bHead.createDiv("dr-prompt-chips");
      for (const prefix of ["今日收获：", "问题/偏差：", "明日最关键一步："]) {
        const c = chips.createEl("button", { text: `+ ${prefix}`, cls: "dr-chip-btn" });
        c.type = "button";
        c.addEventListener("click", () => {
          const prefixLine = (this.reflectionDraft && !this.reflectionDraft.endsWith("\n") ? "\n" : "") + `- **${prefix.replace(/：$/, "")}**：`;
          this.reflectionDraft += prefixLine;
          textarea.value = this.reflectionDraft;
          textarea.focus();
        });
      }

      const textarea = box.createEl("textarea", {
        cls: "dr-reflect-input",
        attr: {
          rows: "3",
          placeholder: snapshot.items.daily_reflection.done
            ? "今天已写过反思，可以继续补充。"
            : "今天有什么收获？明天想做哪些调整？"
        }
      });
      textarea.value = this.reflectionDraft;
      textarea.addEventListener("input", () => {
        this.reflectionDraft = textarea.value;
      });

      const submitRow = box.createDiv("dr-reflect-actions");
      const writeBtn = submitRow.createEl("button", {
        text: "保存到今日日记",
        cls: "dr-primary-btn"
      });
      writeBtn.type = "button";
      writeBtn.addEventListener("click", async () => {
        const val = textarea.value.trim();
        if (!val) {
          new Notice("请先写下今日反思。");
          textarea.focus();
          return;
        }
        writeBtn.disabled = true;
        try {
          await this.plugin.writeQuickReflection(snapshot.date, val);
          this.reflectionDraft = "";
          new Notice(`已保存到 ${snapshot.date} 日记的「反思」中。`);
          this.opts.snapshot = (await this.plugin.getTodayStatus()).snapshot;
          this.render();
        } catch (err) {
          new Notice("写入失败：" + err.message, 5000);
        } finally {
          writeBtn.disabled = false;
        }
      });

      if (focusReflection) {
        setTimeout(() => textarea.focus(), 40);
      }
    }

    // Footer Snooze & Controls
    const foot = contentEl.createDiv("dr-modal-foot");
    const snoozeGroup = foot.createDiv("dr-foot-group");
    if (!isManual && triggeredRules?.length) {
      for (const mins of [15, 30, 60]) {
        const sBtn = snoozeGroup.createEl("button", { text: `${mins} 分钟后提醒`, cls: "dr-ghost-btn" });
        sBtn.type = "button";
        sBtn.addEventListener("click", async () => {
          await this.plugin.snoozeRules(triggeredRules, mins, snapshot.date);
          new Notice(`将在 ${mins} 分钟后再次提醒。`);
          this.close();
        });
      }
      const skipBtn = snoozeGroup.createEl("button", { text: "今日不再提醒此项", cls: "dr-ghost-btn is-danger" });
      skipBtn.type = "button";
      skipBtn.addEventListener("click", async () => {
        await this.plugin.dismissRulesToday(triggeredRules, snapshot.date);
        new Notice("今天已略过这项提醒。");
        this.close();
      });
    } else {
      const testBtn = snoozeGroup.createEl("button", { text: "测试桌面通知", cls: "dr-ghost-btn" });
      testBtn.type = "button";
      testBtn.addEventListener("click", () => {
        this.plugin.playChimeSound();
        this.plugin.sendDesktopNotification("Here & Yonder · 日记提醒测试", "桌面通知正常。点击返回 Obsidian。", () => {});
        new Notice("已发送测试通知。");
      });
    }

    const rightGroup = foot.createDiv("dr-foot-group");
    const settingBtn = rightGroup.createEl("button", { text: "⚙ 调整提醒时间", cls: "dr-ghost-btn" });
    settingBtn.type = "button";
    settingBtn.addEventListener("click", () => {
      this.close();
      this.app.setting?.open?.();
      this.app.setting?.openTabById?.(PLUGIN_ID);
    });
    const closeBtn = rightGroup.createEl("button", { text: "收起", cls: "dr-ghost-btn" });
    closeBtn.type = "button";
    closeBtn.addEventListener("click", () => this.close());
  }
}

class DiaryReminderSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("dr-settings");

    containerEl.createEl("h2", { text: "日记提醒" });
    containerEl.createEl("p", {
      text: "选择提醒时间和要检查的记录。已完成的事项可以自动跳过。",
      cls: "dr-settings-desc"
    });

    new Setting(containerEl)
      .setName("仅提醒未完成的事项")
      .setDesc("到点时检查日记和相关记录。如果都已完成，就不再弹窗。")
      .addToggle(t => t
        .setValue(this.plugin.settings.onlyRemindWhenIncomplete)
        .onChange(async v => {
          this.plugin.settings.onlyRemindWhenIncomplete = v;
          await this.plugin.savePluginData();
        }));

    new Setting(containerEl)
      .setName("启用 Windows 桌面通知")
      .setDesc("在其他应用中工作时，也能收到系统通知。")
      .addToggle(t => t
        .setValue(this.plugin.settings.showDesktopNotification)
        .onChange(async v => {
          this.plugin.settings.showDesktopNotification = v;
          if (v && typeof Notification !== "undefined" && Notification.permission === "default") {
            Notification.requestPermission().catch(() => {});
          }
          await this.plugin.savePluginData();
        }));

    new Setting(containerEl)
      .setName("启用轻柔提示音")
      .setDesc("弹窗出现时播放两声轻柔的提示音。")
      .addToggle(t => t
        .setValue(this.plugin.settings.playChime)
        .onChange(async v => {
          this.plugin.settings.playChime = v;
          await this.plugin.savePluginData();
        }))
      .addButton(b => b
        .setButtonText("测试提醒")
        .setCta()
        .onClick(() => this.plugin.triggerTestReminder()));

    new Setting(containerEl)
      .setName("错过提醒后的补查时限（分钟）")
      .setDesc("若提醒时电脑正在休眠或 Obsidian 未启动，在这段时间内重新打开仍会检查一次。")
      .addText(text => text
        .setValue(String(this.plugin.settings.missedGraceMinutes))
        .onChange(async v => {
          const n = Number(v);
          if (Number.isFinite(n) && n >= 5 && n <= 720) {
            this.plugin.settings.missedGraceMinutes = n;
            await this.plugin.savePluginData();
          }
        }));

    new Setting(containerEl)
      .setName("状态栏显示下次提醒时刻")
      .addToggle(t => t
        .setValue(this.plugin.settings.statusBarShowNext)
        .onChange(async v => {
          this.plugin.settings.statusBarShowNext = v;
          await this.plugin.savePluginData();
          await this.plugin.refreshStatusBar();
        }));

    // Rules Section
    const rulesHead = containerEl.createDiv("dr-settings-section-head");
    rulesHead.createEl("h3", { text: "提醒规则" });
    const addRuleBtn = rulesHead.createEl("button", { text: "+ 添加提醒", cls: "mod-cta" });
    addRuleBtn.type = "button";
    addRuleBtn.addEventListener("click", async () => {
      this.plugin.settings.rules.push({
        id: "custom-" + Date.now(),
        name: "自定义习惯提醒",
        enabled: true,
        time: "21:00",
        frequency: "daily",
        days: [1, 2, 3, 4, 5, 6, 0],
        lastDays: 3,
        checks: ["custom"],
        forceNotify: true,
        customNote: "记得处理今日重要事项",
        customTargetPath: ""
      });
      await this.plugin.savePluginData();
      await this.plugin.refreshStatusBar();
      this.display();
    });

    const rulesWrap = containerEl.createDiv("dr-rules-list");
    this.plugin.settings.rules.forEach((rule, index) => {
      const card = rulesWrap.createDiv(`dr-rule-card ${rule.enabled ? "is-enabled" : "is-disabled"}`);

      // Top row: toggle + name + time + test + delete
      const top = card.createDiv("dr-rule-top");
      const enableCb = top.createEl("input", { attr: { type: "checkbox" } });
      enableCb.checked = Boolean(rule.enabled);
      enableCb.addEventListener("change", async () => {
        rule.enabled = enableCb.checked;
        card.toggleClass("is-enabled", rule.enabled);
        card.toggleClass("is-disabled", !rule.enabled);
        await this.plugin.savePluginData();
        await this.plugin.refreshStatusBar();
      });

      const nameIn = top.createEl("input", { cls: "dr-rule-name-input", attr: { type: "text", value: rule.name, placeholder: "规则名称" } });
      nameIn.addEventListener("change", async () => {
        rule.name = nameIn.value.trim() || "未命名提醒";
        await this.plugin.savePluginData();
        await this.plugin.refreshStatusBar();
      });

      const timeIn = top.createEl("input", { cls: "dr-rule-time-input", attr: { type: "time", value: rule.time } });
      timeIn.addEventListener("change", async () => {
        if (parseTimeHHMM(timeIn.value)) {
          rule.time = timeIn.value;
          // Clear today's fired record for this rule so newly edited future time can trigger today
          const todayStr = formatDateLocal();
          if (this.plugin.state.firedByDate?.[todayStr]?.[rule.id]) {
            delete this.plugin.state.firedByDate[todayStr][rule.id];
          }
          await this.plugin.savePluginData();
          await this.plugin.refreshStatusBar();
        }
      });

      const testRuleBtn = top.createEl("button", { text: "测试", cls: "dr-ghost-btn" });
      testRuleBtn.type = "button";
      testRuleBtn.addEventListener("click", () => this.plugin.triggerTestReminder(rule));

      const delBtn = top.createEl("button", { text: "删除", cls: "dr-ghost-btn is-danger" });
      delBtn.type = "button";
      delBtn.addEventListener("click", async () => {
        this.plugin.settings.rules.splice(index, 1);
        await this.plugin.savePluginData();
        await this.plugin.refreshStatusBar();
        this.display();
      });

      // Row 2: Frequency + Days
      const freqRow = card.createDiv("dr-rule-row");
      freqRow.createSpan({ text: "周期：", cls: "dr-rule-label" });
      const freqSel = freqRow.createEl("select", { cls: "dr-rule-select" });
      for (const [val, label] of [
        ["daily", "每天"],
        ["weekdays", "周一至周五"],
        ["weekends", "仅周末"],
        ["weekly", "指定星期几"],
        ["quarter_end", "季末最后 N 天"],
        ["year_end", "年末最后 N 天"]
      ]) {
        const opt = freqSel.createEl("option", { text: label, attr: { value: val } });
        if (rule.frequency === val) opt.selected = true;
      }
      freqSel.addEventListener("change", async () => {
        rule.frequency = freqSel.value;
        await this.plugin.savePluginData();
        await this.plugin.refreshStatusBar();
        this.display();
      });

      if (rule.frequency === "weekly" || rule.frequency === "custom_days") {
        const dayWrap = freqRow.createDiv("dr-chip-group");
        for (const d of WEEKDAY_LABELS) {
          const active = rule.days.includes(d.day);
          const db = dayWrap.createEl("button", { text: `周${d.short}`, cls: `dr-mini-chip ${active ? "is-active" : ""}` });
          db.type = "button";
          db.addEventListener("click", async () => {
            if (rule.days.includes(d.day)) rule.days = rule.days.filter(x => x !== d.day);
            else rule.days.push(d.day);
            await this.plugin.savePluginData();
            this.display();
          });
        }
      } else if (rule.frequency === "quarter_end" || rule.frequency === "year_end") {
        freqRow.createSpan({ text: "提前天数：", cls: "dr-rule-label" });
        const ldIn = freqRow.createEl("input", { cls: "dr-rule-days-input", attr: { type: "number", min: "1", max: "30", value: String(rule.lastDays || 3) } });
        ldIn.addEventListener("change", async () => {
          rule.lastDays = Math.max(1, Math.min(30, Number(ldIn.value) || 3));
          await this.plugin.savePluginData();
        });
      }

      const forceLbl = freqRow.createEl("label", { cls: "dr-force-toggle" });
      const forceCb = forceLbl.createEl("input", { attr: { type: "checkbox" } });
      forceCb.checked = Boolean(rule.forceNotify);
      forceLbl.createSpan({ text: "已完成也提醒" });
      forceCb.addEventListener("change", async () => {
        rule.forceNotify = forceCb.checked;
        await this.plugin.savePluginData();
      });

      // Row 3: Check targets multi-select pills
      const chkRow = card.createDiv("dr-rule-row");
      chkRow.createSpan({ text: "检测项：", cls: "dr-rule-label" });
      const chkWrap = chkRow.createDiv("dr-chip-group");
      for (const def of CHECK_CATALOG) {
        const active = rule.checks.includes(def.id);
        const cbBtn = chkWrap.createEl("button", { text: def.label, cls: `dr-mini-chip ${active ? "is-active" : ""}` });
        cbBtn.type = "button";
        cbBtn.addEventListener("click", async () => {
          if (rule.checks.includes(def.id)) {
            if (rule.checks.length > 1) rule.checks = rule.checks.filter(c => c !== def.id);
          } else {
            rule.checks.push(def.id);
          }
          await this.plugin.savePluginData();
          this.display();
        });
      }

      if (rule.checks.includes("custom")) {
        const customRow = card.createDiv("dr-rule-row");
        customRow.createSpan({ text: "备注：", cls: "dr-rule-label" });
        const noteIn = customRow.createEl("input", { cls: "dr-rule-note-input", attr: { type: "text", value: rule.customNote || "", placeholder: "例如：准备明天的会议资料" } });
        noteIn.addEventListener("change", async () => {
          rule.customNote = noteIn.value;
          await this.plugin.savePluginData();
        });
      }
    });

    new Setting(containerEl)
      .setName("恢复默认提醒")
      .setDesc("用默认规则替换现有的提醒规则，包括你自己添加的规则。")
      .addButton(b => b
        .setButtonText("恢复默认规则")
        .onClick(async () => {
          this.plugin.settings.rules = clone(DEFAULT_SETTINGS.rules);
          await this.plugin.savePluginData();
          await this.plugin.refreshStatusBar();
          this.display();
          new Notice("已恢复默认提醒规则。");
        }));

    // Windows External Watchdog Section
    containerEl.createEl("h3", { text: "Windows 后台提醒（可选）" });
    containerEl.createEl("p", {
      text: "注册后，Windows 每天会运行只读检查脚本。即使 Obsidian 已关闭，若反思、工作或运动记录未完成，仍会收到桌面通知。",
      cls: "dr-settings-desc"
    });

    new Setting(containerEl)
      .setName("每天检查时间")
      .setDesc(`按 24 小时制填写，例如 21:50。`)
      .addText(text => text
        .setValue(this.plugin.settings.windowsTaskTime || "21:50")
        .onChange(async v => {
          if (parseTimeHHMM(v)) {
            this.plugin.settings.windowsTaskTime = v;
            await this.plugin.savePluginData();
          }
        }))
      .addButton(b => b
        .setButtonText("注册定时任务")
        .setCta()
        .onClick(() => this.plugin.runWindowsTaskAction("install")))
      .addButton(b => b
        .setButtonText("试发桌面通知")
        .onClick(() => this.plugin.runWindowsTaskAction("test")))
      .addButton(b => b
        .setButtonText("查询状态")
        .onClick(() => this.plugin.runWindowsTaskAction("query")))
      .addButton(b => b
        .setButtonText("卸载任务")
        .onClick(() => this.plugin.runWindowsTaskAction("uninstall")));
  }
}

module.exports = DiaryReminderPlugin;
module.exports.Engine = {
  PLUGIN_ID,
  CHECK_CATALOG,
  DEFAULT_SETTINGS,
  formatDateLocal,
  formatTimeLocal,
  parseTimeHHMM,
  isoWeekKey,
  quarterKey,
  daysToQuarterEnd,
  daysToYearEnd,
  isQuietHours,
  hasFilledReflection,
  parseDailyTodosStats,
  hasScheduleActual,
  hasWorkCheckin,
  hasSportCheckin,
  hasCaloriesCheckin,
  hasPeriodReview,
  ruleMatchesDate,
  normalizeSettings,
  normalizeState,
  pruneState,
  evaluateSnapshot,
  evaluateRule,
  evaluateSchedulerTick,
  findNextUpcomingRule,
  buildDailyFromTemplate,
  buildModuleMarkdown,
  insertReflectionIntoMarkdown
};
