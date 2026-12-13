// Evaluate with new Function("app", source)(app). All paths are vault-relative.
const builtinModules = {work: "工作", activity: "运动", calories: "热量", finance: "财务"};
const modules = {...builtinModules};
const legacyModuleFolders = {activity: "活动"};
const root = "日记/模块";
const ledgerDir = "日记/财务分析/01_清洗后数据";
const shared = app[Symbol.for("diaryos.diary.plan.data.v2")] ??= {csv: new Map(), creating: new Map()};
const sharedCfgSym = Symbol.for("diaryos.diary.sharedConfig.api.v1");
const sharedCfgStampSym = Symbol.for("diaryos.diary.sharedConfig.stamp.v1");

function sharedCfg() {
  return app?.[sharedCfgSym] || null;
}

const workProjects = [
  { id: "alpha", label: "项目 Alpha", target: "00_工作与项目/01_项目Alpha" },
  { id: "beta", label: "项目 Beta", target: "00_工作与项目/02_项目Beta" },
  { id: "notes", label: "资料笔记库", target: "00_工作与项目/00_工作总入口" }
];

const sportPresets = [
  { id: "football", category: "球类运动", label: "球类运动", hint: "专项扑救步伐 / 球感拨拉 / 射门训练" },
  { id: "strength", category: "力量训练", label: "力量训练", hint: "复合力量训练 / 下肢与核心稳定" },
  { id: "running", category: "跑步田径", label: "跑步田径", hint: "热身激活 / 间歇跑或有氧耐力跑" },
  { id: "cycling", category: "户外骑行", label: "户外骑行", hint: "有氧耐力骑行 / 心率区间与恢复放松" },
  { id: "recovery", category: "恢复拉伸", label: "恢复拉伸", hint: "泡沫轴放松 / 关节灵活性与拉伸" }
];

const schedulePeriods = ["上午", "下午", "晚上"];

const taskDomains = [
  {
    id: "work",
    label: "工作",
    tone: "work",
    aliases: ["工作", "工作", "工程", "WORK", "RESEARCH"],
    subtypes: ["核心开发", "方案设计", "文档撰写", "资料调研", "会议讨论"]
  },
  {
    id: "sport",
    label: "运动",
    tone: "sport",
    aliases: ["运动", "训练", "活动", "健身", "SPORT", "EXERCISE", "ACTIVITY"],
    subtypes: ["有氧跑步", "力量训练", "球类运动", "户外骑行", "恢复拉伸"]
  },
  {
    id: "study",
    label: "学习",
    tone: "study",
    aliases: ["学习", "课程", "调研", "STUDY", "COURSE"],
    subtypes: ["课程展示", "课程调研", "学术英语", "技能工具"]
  },
  {
    id: "read",
    label: "阅读",
    tone: "read",
    aliases: ["阅读", "读书", "写作", "书评", "READ", "READING"],
    subtypes: ["书籍精读", "总结书评", "随笔思考"]
  },
  {
    id: "life",
    label: "生活",
    tone: "life",
    aliases: ["生活", "事务", "日常", "LIFE"],
    subtypes: ["日常事务", "财务报销", "社交联络", "休息调整"]
  }
];

const otherTaskDomain = {
  id: "other",
  label: "其他",
  tone: "other",
  aliases: ["其他", "OTHER"],
  subtypes: []
};

function syncFromSharedConfig() {
  const sc = sharedCfg();
  if (!sc?.getConfig) return;
  const cfg = sc.getConfig();
  if (Array.isArray(cfg.taskDomains) && cfg.taskDomains.length) {
    taskDomains.splice(0, taskDomains.length, ...cfg.taskDomains);
  }
  if (Array.isArray(cfg.workProjects)) {
    workProjects.splice(0, workProjects.length, ...cfg.workProjects);
  }
  for (const key of Object.keys(modules)) {
    if (!Object.hasOwn(builtinModules, key)) delete modules[key];
  }
  for (const mod of (cfg.customModules || [])) {
    if (mod && mod.enabled !== false && mod.id && !Object.hasOwn(builtinModules, mod.id)) {
      modules[mod.id] = mod.folderName || mod.name;
    }
  }
}

const taskLinksSym = Symbol.for("diaryos.diary.taskLinks.v1");
const taskLinks = () => app[taskLinksSym] || null;

async function ensureTaskLinks() {
  const file = app.vault.getAbstractFileByPath("scripts/diary-shared/task-links.js");
  if (!file) {
    if (shared.linkLoad) {
      delete shared.linkLoad;
      delete app[taskLinksSym];
    }
    return taskLinks();
  }
  const stamp = String(file.stat?.mtime || 0) + ":" + (file.stat?.size || 0);
  if (shared.linkLoad?.stamp === stamp) return shared.linkLoad.promise;
  const load = {stamp};
  shared.linkLoad = load;
  load.promise = Promise.resolve().then(async () => {
    const src = await app.vault.cachedRead(file);
    const api = new Function("app", src)(app);
    if (shared.linkLoad !== load) return taskLinks();
    app[taskLinksSym] = api;
    return api;
  }).catch(() => {
    if (shared.linkLoad === load) {
      delete shared.linkLoad;
      delete app[taskLinksSym];
    }
    return taskLinks();
  });
  return load.promise;
}

async function ensureSharedConfig() {
  await ensureTaskLinks();
  const cfgFile = app.vault.getAbstractFileByPath("scripts/diary-shared/config.js");
  if (cfgFile) {
    const stamp = `${cfgFile.stat?.mtime || 0}:${cfgFile.stat?.size || 0}`;
    if (!app[sharedCfgSym] || app[sharedCfgStampSym] !== stamp) {
      const src = await app.vault.cachedRead(cfgFile);
      app[sharedCfgSym] = new Function("app", src)(app);
      app[sharedCfgStampSym] = stamp;
    }
    await app[sharedCfgSym].loadConfig();
    syncFromSharedConfig();
  }
  return sharedCfg();
}

function customModuleDefs() {
  syncFromSharedConfig();
  return [...(sharedCfg()?.getConfig?.()?.customModules || [])];
}

function customModuleDef(rawKey) {
  const key = normalizeKey(rawKey);
  return customModuleDefs().find(m => m.id === key || m.name === key || m.folderName === key) || null;
}

syncFromSharedConfig();

function domainInfo(raw) {
  const sc = sharedCfg();
  if (sc?.domainInfo) return sc.domainInfo(raw, taskDomains);
  const key = String(raw || "").trim();
  if (!key) return null;
  const upper = key.toUpperCase();
  for (const d of taskDomains) {
    if (d.id.toUpperCase() === upper || d.label === key || d.aliases.includes(upper) || d.aliases.includes(key)) {
      return d;
    }
  }
  if (otherTaskDomain.aliases.includes(upper) || otherTaskDomain.aliases.includes(key)) return otherTaskDomain;
  return null;
}

function cleanTypeText(value) {
  return String(value ?? "").replace(/[\[\]【】#|`\r\n]+/g, "").trim();
}

function formatTypeToken(domainId, subtype = "") {
  const info = domainInfo(domainId);
  if (!info) return "";
  const sub = cleanTypeText(subtype);
  return sub ? `[${info.label}·${sub}]` : `[${info.label}]`;
}

function formatScheduleTags(tags = [], hashTags = []) {
  const sc = sharedCfg();
  if (sc?.formatTagList) return sc.formatTagList(tags, hashTags, taskDomains);
  const tokens = [];
  const seen = new Set();
  for (const t of (tags || [])) {
    const tok = formatTypeToken(t.domain, t.subtype);
    if (tok && !seen.has(tok)) {
      seen.add(tok);
      tokens.push(tok);
    }
  }
  for (const h of (hashTags || [])) {
    const clean = String(h || "").replace(/^#+/, "").trim();
    if (clean && !seen.has("#" + clean)) {
      seen.add("#" + clean);
      tokens.push("#" + clean);
    }
  }
  return tokens.join(" ");
}

function parseScheduleItem(rawSegment) {
  const raw = String(rawSegment ?? "").trim();
  const {text, sourceTaskId = ""} = taskLinks()?.parseSource(raw) ?? {text: raw};
  let rest = text;
  if (!rest) return null;
  // Strip leading list marker / numbering like "1. ", "2、", "1.完成..." without breaking decimals like "3.5 km"
  rest = rest.replace(/^\s*(?:[-*+]\s+|\(\d+\)\s*|\d+[、)]\s*|\d+\.(?:\s+|(?=[\[\u4e00-\u9fa5A-Za-z【])))/, "").trim();
  if (!rest) return null;

  syncFromSharedConfig();
  const sc = sharedCfg();
  if (sc?.parseTagTokens) {
    const parsed = sc.parseTagTokens(rest, { stripListPrefix: false, domainsList: taskDomains });
    if (!parsed.label) return null;
    return {
      domain: parsed.domain || "",
      domainLabel: parsed.domainLabel || "",
      subtype: parsed.subtype || "",
      tags: parsed.tags || [],
      hashTags: parsed.hashTags || [],
      sourceTaskId,
      text: parsed.label
    };
  }

  const tags = [];
  const seen = new Set();
  const leadBracket = /^(?:\[|【)(工作|工作|工程|work|research|运动|训练|活动|健身|sport|exercise|activity|学习|课程|调研|study|course|阅读|读书|写作|书评|read|reading|生活|事务|日常|life|其他|other)(?:[·:：]\s*([^\]】\n]+))?(?:\]|】)\s*/iu;
  while (true) {
    const m = leadBracket.exec(rest);
    if (!m) break;
    const info = domainInfo(m[1]);
    if (!info) break;
    const sub = cleanTypeText(m[2] || "");
    const key = `${info.id}::${sub}`;
    if (!seen.has(key)) {
      seen.add(key);
      tags.push({ domain: info.id, domainLabel: info.label, tone: info.tone || "other", subtype: sub });
    }
    rest = rest.slice(m[0].length).trim();
  }
  if (!rest) return null;
  const first = tags[0] || { domain: "", domainLabel: "", subtype: "" };
  return {
    domain: first.domain,
    domainLabel: first.domainLabel,
    subtype: first.subtype,
    tags,
    hashTags: [],
    sourceTaskId,
    text: rest
  };
}

function parseSchedule(markdown) {
  const rawSec = section(markdown, "今日日程").replace(
    /^([\x60~]{3,})[\w-]*[ \t]*\n([\s\S]*?)^\1[ \t]*$/gm,
    ""
  );
  const unquotedLines = rawSec
    .split(/\r?\n/)
    .map(l => l.replace(/^\s*>\s?/, "").trim())
    .filter(l => !/^\[![^\]]+\]/.test(l));
  // Only schedule tables accept manually typed wiki aliases with an unescaped pipe.
  const rows = tableRows(unquotedLines.join("\n").replace(/\[\[[^\[\]\r\n]*\]\]/g,
    token => token.replace(/(?<!\\)\|/g, "\\|")));

  const map = {
    上午: {period: "上午", plan: [], actual: []},
    下午: {period: "下午", plan: [], actual: []},
    晚上: {period: "晚上", plan: [], actual: []}
  };

  for (const [leftCell = "", rightCell = ""] of rows) {
    const pm = /^\s*(?:\*\*\s*(上午|下午|晚上)\s*\*\*|(上午|下午|晚上))\s*[·:：\-]?\s*([\s\S]*)$/.exec(leftCell);
    const period = pm?.[1] || pm?.[2];
    if (!period || !map[period]) continue;
    const planRest = pm[3] || "";
    const planParts = planRest.split(/<br\s*\/?>/i);
    for (const part of planParts) {
      const parsed = parseScheduleItem(part);
      if (parsed) map[period].plan.push(parsed);
    }
    const actualParts = String(rightCell || "").split(/<br\s*\/?>/i);
    for (const part of actualParts) {
      const parsed = parseScheduleItem(part);
      if (parsed) map[period].actual.push(parsed);
    }
  }

  return {
    periods: schedulePeriods.map(p => map[p]),
    map
  };
}

function serializeScheduleRows(map, quotePrefix = "") {
  const formatItems = items => (items || [])
    .map(it => {
      const tagsArr = Array.isArray(it.tags) && it.tags.length
        ? it.tags
        : (it.domain ? [{ domain: it.domain, subtype: cleanTypeText(it.subtype || "") }] : []);
      return {
        tags: tagsArr,
        hashTags: Array.isArray(it.hashTags) ? it.hashTags : [],
        domain: tagsArr[0]?.domain || "",
        subtype: tagsArr[0]?.subtype || "",
        sourceTaskId: it.sourceTaskId || "",
        text: String(it.text ?? "").replace(/[\r\n]+/g, " ").trim()
      };
    })
    .filter(it => it.text)
    .map((it, idx) => {
      const tag = formatScheduleTags(it.tags, it.hashTags);
      const value = it.sourceTaskId ? taskLinks().withSource(it.text, it.sourceTaskId) : it.text;
      return `${idx + 1}. ${tag ? tag + " " : ""}${value.replace(/(?<!\\)\|/g, "\\|")}`;
    });

  const out = [
    `${quotePrefix}| 时段 · 计划安排 | 实际推进与偏差 |`,
    `${quotePrefix}| :--- | :--- |`
  ];
  for (const p of schedulePeriods) {
    const planLines = formatItems(map[p]?.plan);
    const actualLines = formatItems(map[p]?.actual);
    const left = planLines.length ? `**${p}** · <br>${planLines.join("<br>")}` : `**${p}** · `;
    const right = actualLines.join("<br>");
    out.push(`${quotePrefix}| ${left} | ${right} |`);
  }
  return out;
}

function rewriteSchedule(current, mutator) {
  if (!taskLinks() && current.includes("<!--hy-from:")) {
    throw new Error("请先恢复关联资料组件，以免覆盖日程来源。");
  }
  const newline = current.includes("\r\n") ? "\r\n" : "\n";
  const parsed = parseSchedule(current);
  if (mutator(parsed.map) === false) return current;

  const lines = current.split(/\r?\n/);
  const hStart = lines.findIndex(l => isHeading(l, "今日日程"));
  if (hStart < 0) throw new Error("当日日记缺少「## 今日日程」章节。");
  let hEnd = lines.findIndex((l, i) => i > hStart && /^##? /.test(l));
  if (hEnd < 0) hEnd = lines.length;

  // 1. Check for quoted callout table (> [!note]- / > [!schedule]-) inside ## 今日日程
  let fence = "";
  let quotedTableStart = -1;
  let quotedTableEnd = -1;
  let plainTableStart = -1;
  let plainTableEnd = -1;

  for (let i = hStart + 1; i < hEnd; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    const fm = /^([`~]{3,})/.exec(trimmed);
    if (fence) {
      if (fm && fm[1].startsWith(fence)) fence = "";
      continue;
    }
    if (fm) { fence = fm[1]; continue; }

    if (/^>\s*\|.*\|$/.test(trimmed)) {
      if (quotedTableStart < 0) quotedTableStart = i;
      if (quotedTableEnd < 0 || quotedTableEnd === i) quotedTableEnd = i + 1;
    }

    if (/^\|.*\|$/.test(trimmed)) {
      if (plainTableStart < 0) plainTableStart = i;
      if (plainTableEnd < 0 || plainTableEnd === i) plainTableEnd = i + 1;
    }
  }

  if (quotedTableStart >= 0) {
    const nextRows = serializeScheduleRows(parsed.map, "> ");
    lines.splice(quotedTableStart, quotedTableEnd - quotedTableStart, ...nextRows);
    return lines.join(newline);
  }

  if (plainTableStart >= 0) {
    const nextRows = serializeScheduleRows(parsed.map, "");
    lines.splice(plainTableStart, plainTableEnd - plainTableStart, ...nextRows);
    return lines.join(newline);
  }

  let insertAt = hEnd;
  while (insertAt > hStart + 1 && !lines[insertAt - 1].trim()) insertAt--;
  const calloutBlock = [
    "",
    "> [!note]- 日程源码表（自动维护序号与换行，亦可直接编辑）",
    ...serializeScheduleRows(parsed.map, "> ")
  ];
  lines.splice(insertAt, 0, ...calloutBlock);
  return lines.join(newline);
}

function notifySchedule(date) {
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    const EventType = window.CustomEvent || globalThis.CustomEvent;
    if (EventType) window.dispatchEvent(new EventType("diaryos-schedule-updated", {detail: {date}}));
  }
}

async function mutateSchedule(date, mutator) {
  if (!validDate(date)) throw new Error("无效日期：" + date);
  const file = app.vault.getAbstractFileByPath(dailyPath(date));
  if (!file) throw new Error("找不到当日主日记：" + dailyPath(date));

  await ensureTaskLinks();
  let changed = false;
  await app.vault.process(file, current => {
    const updated = rewriteSchedule(current, mutator);
    changed = current !== updated;
    return updated;
  });
  if (changed) notifySchedule(date);
  return changed;
}

// A manual row and two tasks with the same caption are distinct. Actual
// progress can have several entries, while a plan is unique per source/period.
function appendItem(map, period, col, item, once = false) {
  const rows = map[period][col];
  if (item.sourceTaskId && rows.some(row => row.sourceTaskId === item.sourceTaskId &&
      (col === "plan" || (once && row.text === item.text)))) return false;
  rows.push(item);
  return true;
}

function appendTaskPlan(current, period, task) {
  if (!schedulePeriods.includes(period)) throw new Error("时段须为 上午 / 下午 / 晚上");
  if (!task.taskId || !taskLinks()) throw new Error("未能确认来源待办。");
  const tags = (task.tags?.length ? task.tags : [task]).map(t => ({
    domain: t.domain === "other" ? "life" : t.domain || "work",
    subtype: t.subtype || ""
  }));
  const item = {tags, hashTags: task.hashTags || [], text: task.label, sourceTaskId: task.taskId};
  const text = rewriteSchedule(current, map => appendItem(map, period, "plan", item));
  return {text, added: text !== current};
}

async function scheduleTask(date, period, task) {
  if (!validDate(date) || task?.date !== date || task?.path !== dailyPath(date)) {
    throw new Error("只能排入来源待办所属的主日记。");
  }
  if (!schedulePeriods.includes(period)) throw new Error("时段须为 上午 / 下午 / 晚上");
  const tasks = await taskData();
  return tasks.scheduleTask(task, period);
}

async function addScheduleItem(date, period, column, item) {
  if (!schedulePeriods.includes(period)) throw new Error("时段须为 上午 / 下午 / 晚上");
  await ensureSharedConfig();
  const col = column === "actual" ? "actual" : "plan";
  const parsed = parseScheduleItem(item?.text ?? item);
  if (!parsed?.text) throw new Error("请填写日程内容");
  const resolvedTags = Array.isArray(item?.tags) && item.tags.length
    ? item.tags.map(t => ({
      domain: t.domain,
      domainLabel: domainInfo(t.domain)?.label || t.domainLabel || "",
      tone: domainInfo(t.domain)?.tone || t.tone || "other",
      subtype: cleanTypeText(t.subtype || "")
    })).filter(t => t.domain)
    : (item?.domain !== undefined
      ? (item.domain ? [{
        domain: item.domain,
        domainLabel: domainInfo(item.domain)?.label || "",
        tone: domainInfo(item.domain)?.tone || "other",
        subtype: cleanTypeText(item.subtype ?? parsed.subtype)
      }] : [])
      : (parsed.tags || []));
  const hashTags = [...new Set([...(parsed.hashTags || []), ...(Array.isArray(item?.hashTags) ? item.hashTags : [])])];
  const first = resolvedTags[0] || { domain: "", domainLabel: "", subtype: "" };
  const sourceTaskId = item?.sourceTaskId || parsed.sourceTaskId || "";
  if (sourceTaskId && (!taskLinks() || !/^[A-Za-z0-9-]+$/.test(sourceTaskId))) {
    throw new Error("日程来源不可用，请检查关联资料组件。");
  }
  return mutateSchedule(date, map => appendItem(map, period, col, {
    domain: first.domain,
    domainLabel: first.domainLabel,
    subtype: first.subtype,
    tags: resolvedTags,
    hashTags,
    sourceTaskId,
    text: parsed.text
  }, Boolean(item?.once)));
}

function normalizeKey(key) {
  return key === "sport" ? "activity" : key;
}

function validDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const stamp = Date.parse(date + "T12:00:00Z");
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === date;
}

function modulePath(date, rawKey) {
  syncFromSharedConfig();
  const key = normalizeKey(rawKey);
  if (!validDate(date) || !Object.hasOwn(modules, key)) throw new Error("日期或模块无效");
  return root + "/" + modules[key] + "/" + date + " " + modules[key] + ".md";
}

function legacyModulePath(date, rawKey) {
  const key = normalizeKey(rawKey);
  const legacyName = legacyModuleFolders[key];
  if (!validDate(date) || !legacyName) return null;
  return root + "/" + legacyName + "/" + date + " " + legacyName + ".md";
}

function resolveModuleFile(date, rawKey) {
  const primary = app.vault.getAbstractFileByPath(modulePath(date, rawKey));
  if (primary) return primary;
  const fallback = legacyModulePath(date, rawKey);
  return fallback ? app.vault.getAbstractFileByPath(fallback) : null;
}

function moduleKeyForPath(date, path) {
  syncFromSharedConfig();
  if (!validDate(date) || !path) return null;
  for (const key of Object.keys(modules)) {
    if (path === modulePath(date, key) || path === legacyModulePath(date, key)) return key;
  }
  return null;
}

function dailyPath(date) { return "日记/日记/" + date + ".md"; }

function number(value) {
  const text = String(value ?? "").trim();
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const result = Number(text);
  return Number.isFinite(result) ? result : null;
}

function nonnegative(value) {
  const result = number(value);
  return result !== null && result >= 0 ? result : null;
}

function sumKnown(values) {
  const known = values.filter(x => x != null && Number.isFinite(x));
  return known.length ? Math.round(known.reduce((a,b) => a+b, 0) * 100) / 100 : null;
}

function meanKnown(values, digits = 1) {
  const known = values.filter(x => x != null && Number.isFinite(x) && x > 0);
  if (!known.length) return null;
  const factor = 10 ** digits;
  return Math.round((known.reduce((a,b) => a+b, 0) / known.length) * factor) / factor;
}

function isHeading(line, name) {
  const match = line.trim().match(/^##[ \t]+(?:\d+(?:\.\d+)*[.)、]?[ \t]+)?(.+)$/);
  return match?.[1]?.trim() === name;
}

function section(text, heading) {
  const lines = String(text ?? "").split(/\r?\n/);
  const names = Array.isArray(heading) ? heading : [heading];
  const index = lines.findIndex(line => names.some(name => isHeading(line, name)));
  if (index < 0) return "";
  const end = lines.findIndex((line, i) => i > index && /^##? /.test(line));
  return lines.slice(index + 1, end < 0 ? undefined : end).join("\n");
}

// Split Markdown cells while respecting escaped vertical bars (e.g. a food name).
function tableRows(text) {
  return String(text ?? "").split(/\r?\n/).map(line => line.trim()).filter(line => /^\|.*\|$/.test(line))
    .slice(1).map(line => line.slice(1,-1).split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g,"|")))
    .filter(cells => !cells.every(cell => /^:?-+:?$/.test(cell)));
}

const reflectionPrompts = new Set([
  "*记录今日状态与认知觉察（详细工作进展与待跟进事项可沉淀至下方「工作」模块）*",
  "*今天有什么值得调整，明天准备怎么做？*",
  "*记录今日状态与认知觉察（详细工作进展与待跟进事项可沉淀至下方「工作」模块）*"
]);

function parseReflection(body) {
  const value = section(body, "反思").replace(
    /^([\x60~]{3,})dataviewjs[ \t]*\n([\s\S]*?)^\1[ \t]*$/gm,
    (block, fence, code) => code.includes("scripts/diary-plan") ? "" : block
  );
  return value.replace(/<!--[\s\S]*?-->/g, "").split(/\r?\n/)
    .filter(line => !/^\s*>?\s*\[![^\]]+\]/.test(line))
    .filter(line => !reflectionPrompts.has(line.trim()))
    .map(line => line.replace(/^\s*>\s?/, ""))
    .filter(line => !/^\s*[-*]?\s*$/.test(line)).join("\n").trim();
}

function dailyLayout(file, text) {
  if (!file) return null;
  const cached = app.metadataCache?.getFileCache(file)?.frontmatter;
  if (cached && Object.hasOwn(cached, "diary_layout")) {
    return cached.diary_layout === "plan-v2" ? "plan-v2" : "legacy";
  }
  const front = String(text ?? "").match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  const field = /^(?:diary_layout|'diary_layout'|"diary_layout"):[ \t]*(?:plan-v2|'plan-v2'|"plan-v2")(?:[ \t]+#[^\n]*)?[ \t]*\r?$/m;
  return field.test(front?.[1] ?? "") ? "plan-v2" : "legacy";
}

async function taskData() {
  await ensureSharedConfig();
  const file = app.vault.getAbstractFileByPath("scripts/diary-tasks/data.js");
  if (!file) throw new Error("缺少日记待办脚本 data.js");
  const planScript = app.vault.getAbstractFileByPath("scripts/diary-plan/data.js");
  const version = [file, planScript].map(f => f?.stat?.mtime + ":" + f?.stat?.size).join("|");
  if (shared.tasks?.version !== version) {
    const promise = app.vault.cachedRead(file).then(source =>
      new Function("app", "validDate", "dailyLayout", "dailyPath", "scheduleBridge", source)(
        app, validDate, dailyLayout, dailyPath, {append: appendTaskPlan, notify: notifySchedule}));
    shared.tasks = {version, promise};
    promise.catch(() => { if (shared.tasks?.promise === promise) delete shared.tasks; });
  }
  return shared.tasks.promise;
}

function parseMeals(body) {
  return tableRows(section(body,"餐次记录")).map(([meal,kcal,food]) => ({
    meal:meal || "", kcal:nonnegative(kcal), food:food || ""
  })).filter(row => row.meal && (row.kcal !== null || row.food));
}

function parseActivities(body) {
  const trainBlock = section(body, "训练记录");
  if (trainBlock) {
    return tableRows(trainBlock)
      .filter(cells => cells[0] || cells[1])
      .map(([cat, detail, minutes, hr, rpe, kcal]) => {
        const category = (cat || "").trim() || "日常运动";
        const content = (detail || "").trim();
        const name = content ? `${category} · ${content}` : category;
        return {
          category,
          detail: content,
          name,
          minutes: nonnegative(minutes),
          hr: nonnegative(hr),
          rpe: nonnegative(rpe),
          kcal: nonnegative(kcal)
        };
      });
  }
  return tableRows(section(body, "活动记录"))
    .filter(([name]) => name)
    .map(([name, minutes, kcal]) => ({
      category: name,
      detail: "",
      name,
      minutes: nonnegative(minutes),
      hr: null,
      rpe: null,
      kcal: nonnegative(kcal)
    }));
}

function cleanStructuredLines(rawBlock) {
  const out = [];
  for (const raw of String(rawBlock ?? "").split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (!trimmed || /^<!--[\s\S]*?-->$/.test(trimmed)) continue;
    // Ignore untouched template prompt bullets such as "- **核心推进**："
    if (/^[-*+]\s+\*\*[^*]+\*\*[：:]\s*$/.test(trimmed)) continue;
    if (/^[-*+]\s*(?:\[[ xX]\]\s*)?$/.test(trimmed)) continue;
    const cleaned = trimmed
      .replace(/^[-*+]\s+/, "")
      .replace(/^\*\*([^*]+)\*\*[：:]\s*/, "$1：");
    if (cleaned) out.push(cleaned);
  }
  return out;
}

function parseWikiLinks(rawBlock) {
  const links = [];
  const seen = new Set();
  for (const raw of String(rawBlock ?? "").split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (!trimmed || /^[-*+]\s*$/.test(trimmed)) continue;
    const matches = [...trimmed.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g)];
    if (matches.length) {
      for (const m of matches) {
        const target = m[1].trim();
        const label = (m[2] || target.split("/").pop() || target).trim();
        if (!seen.has(target)) {
          seen.add(target);
          links.push({target, label});
        }
      }
    } else {
      const plain = trimmed.replace(/^[-*+]\s+/, "").trim();
      if (plain && !seen.has(plain)) {
        seen.add(plain);
        links.push({target: "", label: plain});
      }
    }
  }
  return links;
}

function parseNextItems(workText) {
  const lines = String(workText ?? "").split(/\r?\n/);
  const start = lines.findIndex(line => isHeading(line, "明日接续与待验证"));
  if (start < 0) return [];
  let end = lines.findIndex((line, i) => i > start && /^##? /.test(line));
  if (end < 0) end = lines.length;
  const items = [];
  for (let i = start + 1; i < end; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (/^([\x60~]{3,})/.test(trimmed)) break;
    if (!trimmed) continue;
    const cb = /^([ \t]*[-*+][ \t]+\[)([ xX/\-])(\][ \t]+(.+))$/.exec(raw);
    if (cb) {
      const text = cb[4].trim();
      const ch = cb[2].toLowerCase();
      const status = ch === "x" ? "done" : ch === "/" ? "partial" : ch === "-" ? "canceled" : "todo";
      if (text) items.push({line: i, raw, text, checkbox: true, status, partial: status === "partial", canceled: status === "canceled", resolved: status === "done" || status === "canceled", completed: status === "done"});
      continue;
    }
    if (/^[-*+]\s*\[[ xX/\-]\]\s*$/.test(trimmed) || /^[-*+]\s*$/.test(trimmed)) continue;
    const plain = trimmed.replace(/^[-*+]\s+/, "").trim();
    if (plain) items.push({line: i, raw, text: plain, checkbox: false, status: "todo", partial: false, canceled: false, resolved: false, completed: false});
  }
  return items;
}

function parseWorkModule(workText) {
  const links = parseWikiLinks(section(workText, "关联课题与资料"));
  const fieldBlock = section(workText, ["实验与工程现场", "成果与项目"]);
  const fieldLines = cleanStructuredLines(fieldBlock);
  const nextItems = parseNextItems(workText);
  const nextPending = nextItems.filter(item => !item.resolved && !item.completed);
  const hourField = section(workText, "工时").match(/^工时_分钟::[ \t]*(.*)$/m);
  const workMinutes = nonnegative(hourField?.[1]);

  const summaryParts = [];
  if (links.length) summaryParts.push("[" + links.map(l => l.label).join(" / ") + "]");
  if (fieldLines.length) summaryParts.push(fieldLines.join("；"));
  const workNote = summaryParts.join(" ");

  return {
    workLinks: links,
    workFieldLines: fieldLines,
    workNextItems: nextItems,
    workNextPending: nextPending,
    workNote,
    workMinutes
  };
}

function parseSportNotes(activityText) {
  const lines = cleanStructuredLines(section(activityText, "身体体感与技术复盘"));
  return {
    sportNoteLines: lines,
    sportNote: lines.join("；")
  };
}

function parseCSV(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i=0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i+1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && c === ",") { row.push(field); field = ""; }
    else if (!quoted && (c === "\n" || c === "\r")) {
      if (c === "\r" && text[i+1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (quoted) throw new Error("账本 CSV 有未闭合的引号");
  if (row.length || field) { row.push(field); rows.push(row); }
  const header = rows.shift() ?? [];
  return rows.filter(row => row.some(Boolean)).map(cells =>
    Object.fromEntries(header.map((key,i) => [key,cells[i] ?? ""])));
}

async function ledgerIndex(name) {
  const path = ledgerDir + "/" + name + ".csv";
  const file = app.vault.getAbstractFileByPath(path);
  const stat = file?.stat ?? await app.vault.adapter.stat(path);
  if (!stat) return new Map();
  const version = stat.mtime + ":" + stat.size;
  const old = shared.csv.get(path);
  if (old?.version === version) return old.promise;
  const promise = (async () => {
    const text = file ? await app.vault.read(file) : await app.vault.adapter.read(path);
    const index = new Map();
    for (const raw of parseCSV(text)) {
      if (name === "ledger_daily") {
        if (!validDate(raw.date)) continue;
        index.set(raw.date,{expense:number(raw.expense_total), income:number(raw.income_total),
          net:number(raw.net_outflow), unclassified:number(raw.unclassified_count),
          largePending:number(raw.large_unreviewed_count), raw});
      } else if (validDate(raw.tx_date)) {
        if (!index.has(raw.tx_date)) index.set(raw.tx_date,[]);
        index.get(raw.tx_date).push(raw);
      }
    }
    return index;
  })();
  shared.csv.set(path,{version,promise});
  try { return await promise; }
  catch (error) { if (shared.csv.get(path)?.promise === promise) shared.csv.delete(path); throw error; }
}

function ledgerDays() { return ledgerIndex("ledger_daily"); }
async function transactions(date) { return (await ledgerIndex("ledger_all")).get(date) ?? []; }

function makeModule(date, rawKey) {
  const key = normalizeKey(rawKey);
  const customDef = customModuleDef(key);
  if (customDef) {
    const sc = sharedCfg();
    if (sc?.buildCustomModuleMarkdown) return sc.buildCustomModuleMarkdown(date, customDef);
  }
  const tagMap = {work: "Work", activity: "Sport", calories: "Calories", finance: "Finance"};
  const clsMap = {work: "diary-module-work", activity: "diary-module-sport", calories: "diary-module-calories", finance: "diary-module-finance"};
  const parts = [
    "---",
    "date: " + date,
    "diary_module: " + key,
    "tags: [Diary, Module, " + (tagMap[key] || "Submodule") + "]",
    "cssclasses: [diary-plan-module, " + (clsMap[key] || "diary-module-sub") + "]",
    'number headings: "off"',
    "---",
    ""
  ];

  if (key === "work") {
    parts.push(
      "> [!summary]+ 工作记忆台 · " + date,
      "> [[日记/日记/" + date + "|← 返回当日主日记]] · [[日记/00_日记中心|日记中心]] · [[00_工作与项目/00_工作总入口|工作总入口]]",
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
      "> [!summary]+ 运动训练台 · " + date,
      "> [[日记/日记/" + date + "|← 返回当日主日记]] · [[02_成长与创作/02_健康运动/00_当前入口|健康运动中心]] · [[02_成长与创作/02_健康运动/01_训练日志/训练计划and训练课/2026上半年训练课总览|训练课总览]]",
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
  } else if (key === "calories") {
    parts.push(
      "> [!summary]+ 饮食与热量台 · " + date,
      "> [[日记/日记/" + date + "|← 返回当日主日记]] · [[日记/模块/运动/" + date + " 运动|当日运动记录]]",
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

async function ensureFolder(path) {
  if (app.vault.getAbstractFileByPath(path)) return;
  try { await app.vault.createFolder(path); }
  catch (error) { if (!app.vault.getAbstractFileByPath(path)) throw error; }
}

async function ensureModule(date, rawKey) {
  await ensureSharedConfig();
  const key = normalizeKey(rawKey);
  const existing = resolveModuleFile(date, key);
  if (existing) return existing;
  const path = modulePath(date, key);
  let operation = shared.creating.get(path);
  if (!operation) {
    operation = (async () => {
      await ensureFolder(root);
      await ensureFolder(root + "/" + modules[key]);
      try { return await app.vault.create(path, makeModule(date, key)); }
      catch (error) {
        const concurrent = resolveModuleFile(date, key);
        if (concurrent) return concurrent;
        throw error;
      }
    })();
    shared.creating.set(path, operation);
  }
  try { return await operation; }
  finally { if (shared.creating.get(path) === operation) shared.creating.delete(path); }
}

async function readNote(file) { return file ? app.vault.cachedRead(file) : ""; }

async function insertTableRow(file, headings, cells) {
  await app.vault.process(file, current => {
    const newline = current.includes("\r\n") ? "\r\n" : "\n";
    const lines = current.split(/\r?\n/);
    const names = Array.isArray(headings) ? headings : [headings];
    const start = lines.findIndex(line => names.some(h => isHeading(line, h)));
    let index = start + 1;
    while (start >= 0 && index < lines.length && !/^(?:\||#)/.test(lines[index].trim())) index++;
    if (start < 0 || !lines[index]?.trim().startsWith("|") || !/^\s*\|\s*:?-/.test(lines[index+1] ?? "")) {
      throw new Error("找不到原记录表，请在编辑模式检查表头。");
    }
    const headerCols = lines[index].trim().slice(1, -1).split("|").length;
    const normalized = headerCols === 3 && cells.length === 6
      ? [[cells[0], cells[1]].filter(Boolean).join(" · "), cells[2], cells[5]]
      : cells.slice(0, headerCols);
    while (normalized.length < headerCols) normalized.push("");
    index += 2;
    while (index < lines.length && lines[index].trim().startsWith("|")) index++;
    const lastRow = lines[index - 1] ?? "";
    const isBlankRow = lastRow.trim().startsWith("|") && lastRow.trim().slice(1, -1).split("|").every(c => !c.trim());
    lines.splice(isBlankRow ? index - 1 : index, isBlankRow ? 1 : 0, "| " + normalized.join(" | ") + " |");
    return lines.join(newline);
  });
}

async function addRow(date, rawKey, values) {
  const key = normalizeKey(rawKey);
  if (key === "calories") {
    if (!Array.isArray(values) || values.length !== 3) throw new Error("餐次列数有误");
    const cells = values.map(v => String(v ?? "").trim().replace(/[\r\n]+/g, " ").replace(/\|/g, "\\|"));
    if (!cells[0]) throw new Error("请填写餐次名称");
    if (!cells[1] && !cells[2]) throw new Error("请填写热量或食物内容");
    if (cells[1] && nonnegative(cells[1]) === null) throw new Error("热量须填写非负数字");
    const file = await ensureModule(date, "calories");
    await insertTableRow(file, "餐次记录", cells);
    return;
  }
  if (key === "activity") {
    const list = Array.isArray(values)
      ? (values.length === 3 ? [values[0], "", values[1], "", "", values[2]] : values)
      : [values?.category, values?.detail, values?.minutes, values?.hr, values?.rpe, values?.kcal];
    const cells = list.map(v => String(v ?? "").trim().replace(/[\r\n]+/g, " ").replace(/\|/g, "\\|"));
    if (!cells[0] && !cells[1]) throw new Error("请填写运动分类或训练内容");
    if (!cells[0]) cells[0] = "日常运动";
    for (const i of [2, 3, 4, 5]) {
      if (cells[i] && nonnegative(cells[i]) === null) throw new Error("时长、心率、RPE与消耗须填写非负数字");
    }
    const file = await ensureModule(date, "activity");
    await insertTableRow(file, ["训练记录", "活动记录"], cells);
    return;
  }
  const modDef = customModuleDef(key);
  if (modDef && modDef.schemaType === "table") {
    const cols = modDef.columns?.length ? modDef.columns : ["项目", "记录内容", "备注"];
    const cells = (Array.isArray(values) ? values : []).map(v => String(v ?? "").trim().replace(/[\r\n]+/g, " ").replace(/\|/g, "\\|"));
    if (!cells.some(Boolean)) throw new Error("请至少填写 1 项记录内容");
    while (cells.length < cols.length) cells.push("");
    const file = await ensureModule(date, key);
    await insertTableRow(file, modDef.sectionTitle || `${modDef.name}记录表`, cells.slice(0, cols.length));
    return;
  }
  throw new Error("不支持的记录模块：" + rawKey);
}

function parseCustomModuleData(text, modDef) {
  if (!modDef) return { rows: [], items: [], bullets: [], count: 0, done: 0, partial: 0, summaryText: "" };
  const secName = modDef.sectionTitle || (
    modDef.schemaType === "table" ? `${modDef.name}记录表`
      : modDef.schemaType === "checklist" ? `${modDef.name}打卡清单`
      : `${modDef.name}笔记与沉淀`
  );
  const sec = section(text, secName);
  if (modDef.schemaType === "table") {
    const rawRows = tableRows(sec).filter(cells => cells.some(c => String(c || "").trim()));
    const summaryText = rawRows.length
      ? rawRows.map(cells => cells.filter(Boolean).join(" · ")).slice(0, 2).join("；")
      : "";
    return { rows: rawRows, items: [], bullets: [], count: rawRows.length, done: rawRows.length, partial: 0, summaryText };
  }
  if (modDef.schemaType === "checklist") {
    const lines = String(text ?? "").split(/\r?\n/);
    const start = lines.findIndex(line => isHeading(line, secName));
    const end = start < 0 ? -1 : lines.findIndex((line, i) => i > start && /^##? /.test(line));
    const items = [];
    if (start >= 0) {
      const stop = end < 0 ? lines.length : end;
      for (let idx = start + 1; idx < stop; idx++) {
        const raw = lines[idx];
        const m = /^([ \t]*(?:>[ \t]*)*[-*+][ \t]+\[)([ xX/\-])(\][ \t]*(.*))$/.exec(raw);
        if (!m) continue;
        const ch = m[2].toLowerCase();
        const label = (m[4] || "").trim();
        if (!label) continue;
        const status = ch === "x" ? "done" : ch === "/" ? "partial" : ch === "-" ? "canceled" : "todo";
        items.push({ line: idx, raw, text: label, status, completed: status === "done", partial: status === "partial" });
      }
    }
    const done = items.filter(x => x.completed).length;
    const partial = items.filter(x => x.partial).length;
    const pending = items.filter(x => !x.completed);
    const summaryText = items.length ? (pending[0]?.text || items[0].text) : "";
    return { rows: [], items, bullets: [], count: items.length, done, partial, summaryText };
  }
  // Bullets / notes schema
  const bullets = sec.split(/\r?\n/)
    .map(l => l.trim().replace(/^[-*+]\s+/, "").trim())
    .filter(l => l && !/^\*\*[^*]+\*\*[：:]\s*$/.test(l));
  return {
    rows: [],
    items: [],
    bullets,
    count: bullets.length,
    done: bullets.length,
    partial: 0,
    summaryText: bullets[0] ? bullets[0].replace(/\*\*/g, "") : ""
  };
}

async function addCustomModuleEntry(date, rawKey, value) {
  await ensureSharedConfig();
  const key = normalizeKey(rawKey);
  const modDef = customModuleDef(key);
  if (!modDef) throw new Error("找不到自定义模块：" + rawKey);
  if (modDef.schemaType === "table") {
    return addRow(date, key, value);
  }
  const clean = String(value ?? "").replace(/[\r\n]+/g, " ").trim();
  if (!clean) throw new Error("请填写内容");
  const file = await ensureModule(date, key);
  const secName = modDef.sectionTitle || (modDef.schemaType === "checklist" ? `${modDef.name}打卡清单` : `${modDef.name}笔记与沉淀`);
  const rowText = modDef.schemaType === "checklist" ? `- [ ] ${clean}` : `- ${clean}`;
  await app.vault.process(file, current => {
    const newline = current.includes("\r\n") ? "\r\n" : "\n";
    const lines = current.split(/\r?\n/);
    let start = lines.findIndex(line => isHeading(line, secName));
    if (start < 0) {
      const dvIdx = lines.findIndex(l => /^~~~dataviewjs/.test(l.trim()));
      const pos = dvIdx >= 0 ? dvIdx : lines.length;
      lines.splice(pos, 0, `## ${secName}`, "", rowText, "");
      return lines.join(newline);
    }
    let end = lines.findIndex((line, i) => i > start && /^##? /.test(line));
    if (end < 0) end = lines.length;
    const emptyIdx = lines.findIndex((line, i) => i > start && i < end && (
      modDef.schemaType === "checklist"
        ? /^\s*[-*+]\s+\[\s\]\s*$/.test(line)
        : /^\s*[-*+]\s*(?:\*\*[^*]+\*\*[：:]\s*)?$/.test(line)
    ));
    if (emptyIdx >= 0) {
      lines[emptyIdx] = rowText;
      return lines.join(newline);
    }
    let insertAt = end;
    while (insertAt > start + 1 && !lines[insertAt - 1].trim()) insertAt--;
    lines.splice(insertAt, 0, rowText);
    return lines.join(newline);
  });
}

async function toggleCustomModuleItem(date, rawKey, item, checkedOrStatus) {
  const file = resolveModuleFile(date, rawKey);
  if (!file) throw new Error("找不到目标模块文件");
  return setWorkNextCompleted(date, item, checkedOrStatus, file);
}

async function toggleWorkProject(date, project) {
  if (!project?.target || !project?.label) throw new Error("项目定义无效");
  const file = await ensureModule(date, "work");
  const wiki = `[[${project.target}|${project.label}]]`;
  let added = false;
  await app.vault.process(file, current => {
    const newline = current.includes("\r\n") ? "\r\n" : "\n";
    const lines = current.split(/\r?\n/);
    let start = lines.findIndex(line => isHeading(line, "关联课题与资料"));
    if (start < 0) {
      const insertPos = lines.findIndex(line => /^## /.test(line));
      const pos = insertPos >= 0 ? insertPos : lines.length;
      lines.splice(pos, 0, "## 关联课题与资料", "", "- " + wiki, "");
      added = true;
      return lines.join(newline);
    }
    let end = lines.findIndex((line, i) => i > start && /^##? /.test(line));
    if (end < 0) end = lines.length;
    const hitIndex = lines.findIndex((line, i) => i > start && i < end && line.includes(project.target));
    if (hitIndex >= 0) {
      lines.splice(hitIndex, 1);
      const remaining = lines.slice(start + 1, end - 1).filter(l => l.trim());
      if (!remaining.length) lines.splice(start + 1, 0, "- ");
      added = false;
      return lines.join(newline);
    }
    const blankBullet = lines.findIndex((line, i) => i > start && i < end && /^\s*[-*+]\s*$/.test(line));
    if (blankBullet >= 0) {
      lines[blankBullet] = "- " + wiki;
    } else {
      let insertAt = end;
      while (insertAt > start + 1 && !lines[insertAt - 1].trim()) insertAt--;
      lines.splice(insertAt, 0, "- " + wiki);
    }
    added = true;
    return lines.join(newline);
  });
  return added;
}

async function setWorkNextCompleted(sourceDate, item, checked, fileOverride = null) {
  const file = fileOverride || resolveModuleFile(sourceDate, "work");
  if (!file) throw new Error("找不到原工作模块文件");
  await app.vault.process(file, current => {
    const newline = current.includes("\r\n") ? "\r\n" : "\n";
    const lines = current.split(/\r?\n/);
    const idx = lines[item.line] === item.raw ? item.line : lines.findIndex(l => l === item.raw);
    if (idx < 0) throw new Error("原备忘条目已变动，请刷新后再试");
    const cb = /^([ \t]*[-*+][ \t]+\[)([ xX/\-])(\][ \t]+.+)$/.exec(lines[idx]);
    if (!cb) throw new Error("该条备忘不是可勾选格式");
    const mark = checked === "partial" ? "/" : checked === "canceled" ? "-" : checked ? "x" : " ";
    lines[idx] = cb[1] + mark + cb[3];
    return lines.join(newline);
  });
}

async function previousWorkCarryover(beforeDate) {
  if (!validDate(beforeDate)) return null;
  const folder = app.vault.getAbstractFileByPath(root + "/工作");
  if (!folder?.children?.length) return null;
  const candidates = folder.children
    .map(file => ({file, date: file.name.slice(0, 10)}))
    .filter(x => validDate(x.date) && x.date < beforeDate && x.file.path === modulePath(x.date, "work"))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 14);
  for (const cand of candidates) {
    const text = await readNote(cand.file);
    const parsed = parseWorkModule(text);
    if (parsed.workNextPending.length) {
      return {
        date: cand.date,
        path: cand.file.path,
        links: parsed.workLinks,
        items: parsed.workNextPending
      };
    }
  }
  return null;
}

function isoWeekKey(date) {
  const thursday = new Date(date + "T00:00:00Z");
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const year = thursday.getUTCFullYear();
  const days = (thursday.getTime() - Date.UTC(year, 0, 1)) / 86400000;
  return year + "-W" + String(Math.ceil((days + 1) / 7)).padStart(2, "0");
}

function quarterKey(date) {
  const q = Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1;
  return date.slice(0, 4) + "-Q" + q;
}

async function weekFocusForDate(date) {
  if (!validDate(date)) return null;
  const wk = isoWeekKey(date);
  const path = `日记/周记/${wk}.md`;
  const file = app.vault.getAbstractFileByPath(path);
  if (!file) return {weekKey: wk, path, exists: false, items: [], pending: []};
  const markdown = await readNote(file);
  const lines = markdown.replace(/^\uFEFF/, "").split(/\r?\n/);
  const h2Start = lines.findIndex(l => /^##\s+/.test(l.trim()));
  if (h2Start < 0) return {weekKey: wk, path, exists: true, items: [], pending: []};
  let h2End = lines.findIndex((l, idx) => idx > h2Start && /^##\s+/.test(l.trim()));
  if (h2End < 0) h2End = lines.length;

  const items = [];
  let inCode = false;
  for (let i = h2Start + 1; i < h2End; i++) {
    const raw = lines[i];
    const stripped = raw.trim().replace(/^(?:>[ \t]*)+/, "");
    if (/^([`~]{3,})/.test(stripped)) { inCode = !inCode; continue; }
    if (inCode) continue;
    if (/^###\s+1\.\d+/.test(stripped)) break;
    const cb = /^([ \t]*(?:>[ \t]*)*[-*+][ \t]+\[)([ xX/\-])(\][ \t]*(.*))$/.exec(raw);
    if (!cb) continue;
    const ch = cb[2].toLowerCase();
    const status = ch === "x" ? "done" : ch === "/" ? "partial" : ch === "-" ? "canceled" : "todo";
    let domain = "general";
    let domainLabel = "";
    let subtype = "";
    const body = (cb[4] || "")
      .replace(/#week-goal\b/gi, "")
      .replace(/(?:\[|【)(工作|工作|工程|work|research|运动|训练|活动|健身|sport|exercise|学习|课程|调研|study|阅读|读书|写作|书评|read|生活|事务|日常|life|其他|other)(?:[·:：]\s*([^\]】\n]+))?(?:\]|】)/giu, (_, dRaw, sRaw) => {
        const info = domainInfo(dRaw);
        if (info && domain === "general") {
          domain = info.id;
          domainLabel = info.label;
          subtype = cleanTypeText(sRaw || "");
        }
        return "";
      })
      .replace(/#(work|工作|工作)\b/giu, () => { if (domain === "general") { domain = "work"; domainLabel = "工作"; } return ""; })
      .replace(/#(sport|运动|训练)\b/giu, () => { if (domain === "general") { domain = "sport"; domainLabel = "运动"; } return ""; })
      .trim();
    if (!body || /^(?:工作|运动|饮食|开销|阅读|摄影)\s*\d+$/.test(body)) continue;
    items.push({line: i, raw, text: body, domain, domainLabel, subtype, status, partial: status === "partial", canceled: status === "canceled", resolved: status === "done" || status === "canceled", completed: status === "done"});
  }
  return {weekKey: wk, path, exists: true, items, pending: items.filter(x => !x.resolved && !x.completed)};
}

async function togglePeriodGoalItem(path, item, checkedOrStatus) {
  const file = app.vault.getAbstractFileByPath(path);
  if (!file) throw new Error("找不到周记文件：" + path);
  const mark = checkedOrStatus === "partial" ? "/" : checkedOrStatus === "canceled" ? "-" : (checkedOrStatus === true || checkedOrStatus === "done") ? "x" : " ";
  await app.vault.process(file, current => {
    const newline = current.includes("\r\n") ? "\r\n" : "\n";
    const lines = current.split(/\r?\n/);
    const idx = lines[item.line] === item.raw ? item.line : lines.findIndex(l => l === item.raw);
    if (idx < 0) throw new Error("目标行已变动，请刷新后重试");
    const cb = /^([ \t]*(?:>[ \t]*)*[-*+][ \t]+\[)([ xX/\-])(\][ \t]*.*)$/.exec(lines[idx]);
    if (!cb) throw new Error("目标不是可勾选格式");
    lines[idx] = cb[1] + mark + cb[3];
    return lines.join(newline);
  });
}

// Read one existing module only. Never call ensureModule or ledgerDays on this path.
async function readModuleSummary(date, key) {
  if (!validDate(date)) throw new Error("日期无效");
  await ensureSharedConfig();
  const def = customModuleDefs().find(m => m.id === key && m.enabled !== false);
  if (!["work","activity","calories"].includes(key) && !def) return null;
  const file = resolveModuleFile(date,key);
  if (!file) return null;
  const body = await readNote(file);
  const out = { path:file.path };
  if (key === "work") {
    const data = parseWorkModule(body);
    return {...out, minutes:data.workMinutes, pending:data.workNextPending.length,
      recorded:!!(data.workMinutes || data.workNote || data.workNextItems.length || data.workLinks.length)};
  }
  if (key === "activity") {
    const rows = parseActivities(body);
    return {...out, count:rows.length, recorded:!!rows.length, minutes:sumKnown(rows.map(r=>r.minutes)),
      kcal:sumKnown(rows.map(r=>r.kcal)), rows};
  }
  if (key === "calories") {
    const rows = parseMeals(body);
    return {...out, recorded:!!rows.length, count:new Set(rows.map(r=>r.meal)).size, kcal:sumKnown(rows.map(r=>r.kcal))};
  }
  const {count,done,partial}=parseCustomModuleData(body,def);
  return {...out,recorded:count>0,count,done,partial};
}

async function readDay(date, options={}) {
  if (!validDate(date)) throw new Error("无效日期：" + date);
  await ensureSharedConfig();
  const daily = app.vault.getAbstractFileByPath(dailyPath(date));
  const files = Object.fromEntries(Object.keys(modules).map(key =>
    [key, resolveModuleFile(date, key)]));
  const customDefs = customModuleDefs().filter(m => m.enabled !== false);
  const [body, foodText, activityText, workText, ledger, todoTasks, ...customTexts] = await Promise.all([
    readNote(daily), readNote(files.calories), readNote(files.activity), readNote(files.work),
    options.finance === false ? null : ledgerDays(),
    options.tasks === false ? [] : taskData().then(tasks => tasks.onDate(date)),
    ...customDefs.map(m => readNote(files[m.id]))
  ]);
  const customModules = {};
  customDefs.forEach((m, idx) => {
    const parsed = parseCustomModuleData(customTexts[idx] || "", m);
    customModules[m.id] = {
      ...parsed,
      exists: Boolean(files[m.id]),
      path: files[m.id]?.path || modulePath(date, m.id),
      def: m
    };
  });
  const layout = dailyLayout(daily, body);
  const workTasks = todoTasks.filter(task => task.work);
  const sportTasks = todoTasks.filter(task => task.sport);
  const mealEntries = parseMeals(foodText);
  const activities = parseActivities(activityText);
  const sportMeta = parseSportNotes(activityText);
  const workMeta = parseWorkModule(workText);
  const schedule = layout === "plan-v2" ? parseSchedule(body) : {periods: [], map: {}};

  const mealNames = {breakfast:"早餐", lunch:"午餐", dinner:"晚餐", snacks:"加餐"};
  const meals = Object.fromEntries(Object.entries(mealNames).map(([key,label]) => [
    key, sumKnown(mealEntries.filter(x => x.meal === label).map(x => x.kcal))
  ]));

  return {
    date,
    layout,
    todoTasks,
    workTasks,
    sportTasks,
    meals,
    mealEntries,
    mealCount: mealEntries.filter(x => x.kcal !== null).length,
    intake: sumKnown(mealEntries.map(x => x.kcal)),
    activities,
    activityMinutes: sumKnown(activities.map(x => x.minutes)),
    exerciseKcal: sumKnown(activities.map(x => x.kcal)),
    avgHr: meanKnown(activities.map(x => x.hr), 0),
    avgRpe: meanKnown(activities.map(x => x.rpe), 1),
    sportNoteLines: sportMeta.sportNoteLines,
    sportNote: sportMeta.sportNote,
    workLinks: workMeta.workLinks,
    workFieldLines: workMeta.workFieldLines,
    workNextItems: workMeta.workNextItems,
    workNextPending: workMeta.workNextPending,
    workNote: workMeta.workNote,
    workMinutes: workMeta.workMinutes,
    schedule,
    customModules,
    reflection: layout === "plan-v2" ? parseReflection(body) : "",
    finance: ledger?.get(date) ?? null,
    present: Object.fromEntries(Object.keys(files).map(key => [key, !!files[key]]))
  };
}

return {
  modules,
  builtinModules,
  customModuleDefs,
  customModuleDef,
  ensureSharedConfig,
  ensureTaskLinks,
  scheduleTask,
  sharedConfig: sharedCfg,
  workProjects,
  sportPresets,
  schedulePeriods,
  taskDomains,
  domainInfo,
  formatTypeToken,
  formatScheduleTags,
  parseSchedule,
  parseReflection,
  mutateSchedule,
  addScheduleItem,
  validDate,
  modulePath,
  resolveModuleFile,
  moduleKeyForPath,
  dailyPath,
  dailyLayout,
  taskData,
  readDay,
  readModuleSummary,
  ensureModule,
  addRow,
  addCustomModuleEntry,
  toggleCustomModuleItem,
  toggleWorkProject,
  setWorkNextCompleted,
  previousWorkCarryover,
  isoWeekKey,
  quarterKey,
  weekFocusForDate,
  togglePeriodGoalItem,
  ledgerDays,
  transactions
};
