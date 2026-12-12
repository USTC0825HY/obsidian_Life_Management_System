// All task records point to their original Markdown checkbox (plain or inside > [!todo]- callout).
const entries = new WeakMap();
const lineBreak = /(\r\n|\n|\r)/;
const checkbox = /^([ \t]*(?:>[ \t]*)*(?:[-*+]|\d+[.)])[ \t]+\[)([ xX/\-])(\](?:[ \t]+(.*))?)$/;
const priorities = ["P1", "P2", "P3", ""];
const canonicalFolder = "日记/日记";

function statusFromMark(ch) {
  const c = String(ch || "").toLowerCase();
  if (c === "x") return "done";
  if (c === "/") return "partial";
  if (c === "-") return "canceled";
  return "todo";
}

function markFromStatus(statusOrBool) {
  if (statusOrBool === true || statusOrBool === "done") return "x";
  if (statusOrBool === "partial" || statusOrBool === "in_progress") return "/";
  if (statusOrBool === "canceled" || statusOrBool === "skipped") return "-";
  return " ";
}

function nextStatus(status, { shiftKey = false } = {}) {
  if (shiftKey) return status === "done" ? "todo" : "done";
  if (status === "todo") return "partial";
  if (status === "partial") return "done";
  return "todo";
}

const sharedCfgSym = Symbol.for("diaryos.diary.sharedConfig.api.v1");

function sharedCfg() {
  return app?.[sharedCfgSym] || null;
}

const fallbackDomains = [
  { id: "work", label: "工作", tone: "work", aliases: ["工作", "工作", "工程", "WORK", "RESEARCH"], subtypes: ["核心开发", "方案设计", "文档撰写", "资料调研", "会议讨论"] },
  { id: "sport", label: "运动", tone: "sport", aliases: ["运动", "训练", "活动", "健身", "SPORT", "EXERCISE", "ACTIVITY"], subtypes: ["有氧跑步", "力量训练", "球类运动", "户外骑行", "恢复拉伸"] },
  { id: "study", label: "学习", tone: "study", aliases: ["学习", "课程", "调研", "STUDY", "COURSE"], subtypes: ["课程展示", "课程调研", "学术英语", "技能工具"] },
  { id: "read", label: "阅读", tone: "read", aliases: ["阅读", "读书", "写作", "书评", "READ", "READING"], subtypes: ["书籍精读", "总结书评", "随笔思考"] },
  { id: "life", label: "生活", tone: "life", aliases: ["生活", "事务", "日常", "LIFE"], subtypes: ["日常事务", "财务报销", "社交联络", "休息调整"] }
];

function getDomains() {
  return sharedCfg()?.getConfig?.()?.taskDomains || fallbackDomains;
}

const domains = getDomains();

const otherDomain = {
  id: "other",
  label: "其他",
  tone: "other",
  aliases: ["其他", "OTHER"],
  subtypes: []
};

function domainInfo(raw) {
  const sc = sharedCfg();
  if (sc?.domainInfo) {
    const key = String(raw || "").trim();
    if (!key) return otherDomain;
    return sc.domainInfo(key, getDomains());
  }
  const key = String(raw || "").trim();
  if (!key) return otherDomain;
  const upper = key.toUpperCase();
  for (const d of getDomains()) {
    if (d.id.toUpperCase() === upper || d.label === key || d.aliases.includes(upper) || d.aliases.includes(key)) {
      return d;
    }
  }
  if (otherDomain.aliases.includes(upper) || otherDomain.aliases.includes(key)) return otherDomain;
  return null;
}

function cleanTokenPart(value) {
  return sharedCfg()?.cleanTokenText
    ? sharedCfg().cleanTokenText(value)
    : String(value ?? "").replace(/[\[\]【】#|`\r\n]+/g, "").trim();
}

function formatTypeToken(domainId, subtype = "") {
  const sc = sharedCfg();
  if (sc?.formatTypeToken) {
    return sc.formatTypeToken(domainId || "other", subtype, getDomains()) || `[${otherDomain.label}]`;
  }
  const info = domainInfo(domainId) || getDomains()[0];
  const sub = cleanTokenPart(subtype);
  return sub ? `[${info.label}·${sub}]` : `[${info.label}]`;
}

function formatTaskTags(tags, hashTags = [], fallbackDomain = "work", fallbackSubtype = "") {
  const normalized = (Array.isArray(tags) && tags.length)
    ? tags
    : (fallbackDomain ? [{ domain: fallbackDomain, subtype: fallbackSubtype }] : []);
  const sc = sharedCfg();
  if (sc?.formatTagList) {
    return sc.formatTagList(normalized, hashTags, getDomains());
  }
  const parts = normalized.map(t => formatTypeToken(t.domain, t.subtype)).filter(Boolean);
  for (const ht of (hashTags || [])) {
    const clean = cleanTokenPart(ht).replace(/\s+/g, "-");
    if (clean) parts.push("#" + clean);
  }
  return [...new Set(parts)].join(" ");
}

function hasDomain(task, domainId) {
  if (!task || !domainId) return false;
  if (Array.isArray(task.tags) && task.tags.length) {
    return task.tags.some(t => t.domain === domainId);
  }
  return task.domain === domainId;
}

function sourceForPath(path) {
  const canonical = /^日记\/日记\/(\d{4}-\d{2}-\d{2})\.md$/.exec(path);
  const dated = canonical || /^日记\/(\d{4}-\d{2}-\d{2})[ \t]+(?:星期|周)[一二三四五六日天]\.md$/.exec(path);
  if (!dated || !validDate(dated[1])) return null;
  return {path, date: dated[1], weekday: !canonical};
}

function sources(include = () => true) {
  const result = [];
  for (const folder of [canonicalFolder, "日记"]) {
    for (const file of app.vault.getAbstractFileByPath(folder)?.children ?? []) {
      const source = sourceForPath(file.path);
      if (source && include(source.date)) result.push({...source, file});
    }
  }
  return result;
}

function stamp(file) { return file.stat.mtime + ":" + file.stat.size; }

function indentWidth(raw) {
  const stripped = String(raw ?? "").replace(/^[ \t]*(?:>[ \t]?)+/, "");
  const lead = /^[ \t]*/.exec(stripped)?.[0] ?? "";
  let width = 0;
  for (const ch of lead) width += ch === "\t" ? 2 : 1;
  return width;
}

function description(text) {
  const sc = sharedCfg();
  if (sc?.parseTagTokens) {
    const res = sc.parseTagTokens(text, { defaultDomain: otherDomain, domainsList: getDomains() });
    const work = res.tags.some(t => t.domain === "work");
    const sport = res.tags.some(t => t.domain === "sport");
    const domain = res.domain || otherDomain.id;
    const domainLabel = res.domainLabel || otherDomain.label;
    const category = work ? "work" : sport ? "sport" : domain;
    return {
      label: res.label,
      work,
      sport,
      domain,
      domainLabel,
      subtype: res.subtype || "",
      tags: res.tags.length ? res.tags : [{ domain: otherDomain.id, domainLabel: otherDomain.label, tone: otherDomain.tone, subtype: "" }],
      hashTags: res.hashTags || [],
      hasExplicitDomain: res.hasExplicitDomain,
      category,
      priority: res.priority || "",
      project: res.project || ""
    };
  }

  // Fallback parser when sharedConfig is not mounted
  const parts = String(text ?? "").split(/(!?\[\[[^\n]*?\]\]|\[[^\n]*?\]\([^\n]*?\)|\x60+[^\x60\n]+\x60+)/g);
  const tagMarker = /(?<![\\#\p{L}\p{N}_/-])#(work|工作|工作|sport|exercise|activity|运动|训练|study|学习|课程|read|阅读|读书|life|生活|事务|other|其他|p[123]|project\/([\p{L}\p{N}_-]+))(?![\p{L}\p{N}_/-])/giu;
  const bracketMarker = /(?<!\[)(?:\[|【)(?:(project|课题)[·:：]\s*([^\]】\n]+)|(p[123])|(工作|工作|工程|work|research|运动|训练|活动|健身|sport|exercise|activity|学习|课程|调研|study|course|阅读|读书|写作|书评|read|reading|生活|事务|日常|life|其他|other)(?:[·:：]\s*([^\]】\n]+))?)(?:\]|】)(?![\](])/giu;

  const parsedTags = [];
  const seenTagKeys = new Set();
  let project = "";
  const levels = new Set();

  const applyDomain = (rawDom, rawSub) => {
    const info = domainInfo(rawDom);
    if (!info) return;
    const sub = cleanTokenPart(rawSub);
    const k = `${info.id}::${sub}`;
    if (!seenTagKeys.has(k)) {
      seenTagKeys.add(k);
      parsedTags.push({ domain: info.id, domainLabel: info.label, tone: info.tone, subtype: sub });
    }
  };

  const plain = parts.map((part, index) => {
    if (index % 2) return part;
    return part
      .replace(tagMarker, (_, full, projTag) => {
        if (projTag) {
          if (!project) project = projTag.trim();
          return "";
        }
        const upper = String(full || "").trim().toUpperCase();
        if (["P1", "P2", "P3"].includes(upper)) levels.add(upper);
        else applyDomain(full, "");
        return "";
      })
      .replace(bracketMarker, (_, projKey, projVal, prioVal, domVal, subVal) => {
        if (projKey && projVal) {
          if (!project) project = projVal.trim();
          return "";
        }
        if (prioVal) {
          levels.add(prioVal.trim().toUpperCase());
          return "";
        }
        if (domVal) applyDomain(domVal, subVal || "");
        return "";
      });
  }).join("");

  const label = plain.replace(/[ \t]+\^[A-Za-z0-9-]+$/, "").replace(/\s{2,}/g, " ").trim();
  const priority = priorities.find(level => levels.has(level)) ?? "";
  const primary = parsedTags[0] ? domainInfo(parsedTags[0].domain) || otherDomain : otherDomain;
  const domain = primary.id;
  const domainLabel = primary.label;
  const work = parsedTags.some(t => t.domain === "work");
  const sport = parsedTags.some(t => t.domain === "sport");
  const category = work ? "work" : sport ? "sport" : domain;
  return {
    label,
    work,
    sport,
    domain,
    domainLabel,
    subtype: parsedTags[0]?.subtype || "",
    tags: parsedTags.length ? parsedTags : [{ domain: otherDomain.id, domainLabel: otherDomain.label, tone: otherDomain.tone, subtype: "" }],
    hashTags: [],
    hasExplicitDomain: parsedTags.length > 0,
    category,
    priority,
    project
  };
}

function heading(line) {
  const match = /^ {0,3}(#{1,6})[ \t]+(.+)$/.exec(line);
  if (!match) return null;
  const title = match[2].trim().replace(/[ \t]+#+$/, "")
    .replace(/^\d+(?:\.\d+)*[.)、]?[ \t]+/, "");
  return {level: match[1].length, title};
}

function outline(lines) {
  const headings = [];
  const visible = new Set();
  let fence = "";
  let comment = "";
  let yaml = lines[0]?.replace(/^\uFEFF/, "").trim() === "---";
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim().replace(/^(?:>[ \t]*)+/, "");
    if (yaml) {
      if (index > 0 && /^(---|\.\.\.)$/.test(line)) yaml = false;
      continue;
    }
    const marker = /^(~{3,}|\x60{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1].startsWith(fence) && !marker[2].trim()) fence = "";
      continue;
    }
    if (comment) {
      if (line.includes(comment)) comment = "";
      continue;
    }
    if (marker) { fence = marker[1]; continue; }
    const hidden = /^(<!--|%%)(.*)$/.exec(line);
    if (hidden && !/^<!-- WORK_TASKS_(START|END) -->$/.test(line)) {
      const end = hidden[1] === "<!--" ? "-->" : "%%";
      if (!hidden[2].includes(end)) comment = end;
      continue;
    }
    visible.add(index);
    const section = heading(raw);
    if (section) headings.push({...section, index});
  }
  return {headings, visible};
}

function ranges(source, layout, lines, {headings, visible}) {
  const section = (find, level) => headings.filter(h => h.level === level && find(h.title)).map(h => ({
    start: h.index + 1,
    end: headings.find(next => next.index > h.index && next.level <= level)?.index ?? lines.length
  }));
  if (layout === "plan-v2") return section(name => name === "今日待办", 2).slice(0, 1);
  if (source.weekday) {
    const nameOf = title => title.replace(/^(?:\p{Extended_Pictographic}|\uFE0F|\s)+/u, "");
    const work = section(title => /^工作(?:[ \t]+\((?:Work)\))?$/i.test(nameOf(title)), 2);
    const activity = section(title => /^(?:运动|训练)(?:[ \t]+\((?:Training)\))?$/i.test(nameOf(title)), 2);
    return [...work.map(range => ({...range, work:true})), ...activity.map(range => ({...range, sport:true}))];
  }
  const work = section(name => name === "工作任务" || name === "工作", 2)[0];
  if (!work) return [];
  const marker = (name, from) => lines.findIndex((line, index) =>
    index >= from && index < work.end && visible.has(index) && line.trim() === "<!-- WORK_TASKS_" + name + " -->");
  const start = marker("START", work.start);
  const end = start >= 0 ? marker("END", start + 1) : -1;
  if (end >= 0) return [{start:start + 1, end, work:true}];
  const checklist = section(name => name === "今日清单" || name === "今日计划", 3)
    .find(range => range.start >= work.start && range.end <= work.end);
  return [{...(checklist || work), work:true}];
}

function parse(source, text, layout, revision) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/);
  const structure = outline(lines);
  const result = [];
  for (const scope of ranges(source, layout, lines, structure)) {
    const stack = [];
    for (let line = scope.start; line < scope.end; line++) {
      const raw = lines[line];
      const match = structure.visible.has(line) ? checkbox.exec(raw) : null;
      if (!match) continue;
      const indent = indentWidth(raw);
      while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
      const parent = stack[stack.length - 1] ?? null;
      const body = (match[4] ?? "").trim();
      const parsed = description(body);
      if (!parsed.label || (layout !== "plan-v2" && /^(?:关键|推进|收尾|普通|常规)任务[ \t]*\d+$/u.test(parsed.label))) continue;

      let domain = parsed.domain;
      let domainLabel = parsed.domainLabel;
      let subtype = parsed.subtype;
      let taskTags = parsed.tags || [];
      let hashTags = parsed.hashTags || [];
      if (scope.work) {
        domain = "work";
        domainLabel = "工作";
        if (!taskTags.some(t => t.domain === "work")) {
          taskTags = [{ domain: "work", domainLabel: "工作", tone: "work", subtype: "" }];
        }
      } else if (scope.sport) {
        domain = "sport";
        domainLabel = "运动";
        if (!taskTags.some(t => t.domain === "sport")) {
          taskTags = [{ domain: "sport", domainLabel: "运动", tone: "sport", subtype: "" }];
        }
      } else if (!parsed.hasExplicitDomain && parent) {
        domain = parent.domain;
        domainLabel = parent.domainLabel;
        if (!subtype) subtype = parent.subtype || "";
        taskTags = parent.tags?.length ? parent.tags : [{ domain, domainLabel, tone: parent.domain, subtype }];
      }

      const work = scope.work || taskTags.some(t => t.domain === "work");
      const sport = scope.sport || taskTags.some(t => t.domain === "sport");
      const category = work ? "work" : sport ? "sport" : domain;
      const priority = parsed.priority || parent?.priority || "";
      const project = parsed.project || parent?.project || "";
      const inCallout = /^[ \t]*>/.test(raw);
      const taskStatus = statusFromMark(match[2]);
      const completed = taskStatus === "done";
      const partial = taskStatus === "partial";
      const canceled = taskStatus === "canceled";
      const item = {
        date: source.date,
        path: source.path,
        line,
        raw,
        revision,
        text: body,
        label: parsed.label,
        work,
        sport,
        domain,
        domainLabel,
        subtype,
        tags: taskTags,
        hashTags,
        category,
        priority,
        project,
        indent,
        inCallout,
        subtask: indent >= 2,
        status: taskStatus,
        partial,
        canceled,
        resolved: completed || canceled,
        completed
      };
      result.push(item);
      stack.push(item);
    }
  }
  return result;
}

function readSource(source) {
  const {file, path} = source;
  const revision = stamp(file);
  const saved = entries.get(file);
  if (saved?.revision === revision && saved.path === path) return saved.promise;
  const promise = app.vault.cachedRead(file).then(text => parse(
    source, text, source.weekday ? "legacy" : dailyLayout(file, text), revision
  ));
  entries.set(file, {path, revision, promise});
  promise.catch(() => { if (entries.get(file)?.promise === promise) entries.delete(file); });
  return promise;
}

async function list(selection = sources()) {
  const result = [];
  for (let index = 0; index < selection.length; index += 16) {
    const batch = await Promise.all(selection.slice(index, index + 16).map(readSource));
    for (const rows of batch) result.push(...rows);
  }
  return result;
}

function onDate(date) { return list(sources(candidate => candidate === date)); }

function compare(a, b) {
  return priorities.indexOf(a.priority) - priorities.indexOf(b.priority)
    || a.date.localeCompare(b.date) || a.path.localeCompare(b.path) || a.line - b.line;
}

function buildTaskBody({title, tags, hashTags, domain = "work", subtype = "", priority = "", project = ""}, layout = "plan-v2") {
  const parsed = description(title);
  const cleanTitle = parsed.label || String(title ?? "").trim();
  if (!cleanTitle || /[\r\n]/.test(cleanTitle)) throw new Error("请填写一行任务标题。");
  const finalPriority = priority !== undefined ? priority : parsed.priority;
  if (!priorities.includes(finalPriority)) throw new Error("优先级无效。");
  const finalProject = project !== undefined ? cleanTokenPart(project) : parsed.project;

  const hasExplicitTagsArr = Array.isArray(tags) && tags.length > 0;
  const resolvedTags = hasExplicitTagsArr
    ? tags
    : [{
      domain: domain || (parsed.hasExplicitDomain ? parsed.domain : "work"),
      subtype: subtype !== undefined ? cleanTokenPart(subtype) : parsed.subtype
    }];
  const finalHashTags = hashTags !== undefined ? hashTags : (parsed.hashTags || []);

  const tagToken = layout === "plan-v2"
    ? formatTaskTags(resolvedTags, finalHashTags)
    : (resolvedTags[0]?.domain === "sport" ? "#sport" : "#work");
  const projToken = finalProject && layout === "plan-v2" ? `[课题:${finalProject}]` : "";
  const prioToken = finalPriority ? "#" + finalPriority : "";
  return [tagToken, prioToken, projToken, cleanTitle].filter(Boolean).join(" ");
}

async function setStatus(task, statusOrBool) {
  const file = app.vault.getAbstractFileByPath(task.path);
  const stale = new Error("原任务所在的笔记已变动，列表已刷新。请重新操作。");
  if (!file || !sourceForPath(file.path)) throw stale;
  const mark = markFromStatus(statusOrBool);
  try {
    await app.vault.process(file, text => {
      const parts = text.split(lineBreak);
      const lines = parts.filter((_, i) => i % 2 === 0);
      const lineIdx = lines[task.line] === task.raw ? task.line : lines.findIndex(l => l === task.raw);
      if (file.path !== task.path || lineIdx < 0) throw stale;
      const index = lineIdx * 2;
      const current = parts[index];
      const match = checkbox.exec(current);
      if (!match) throw stale;
      parts[index] = match[1] + mark + match[3];
      return parts.join("");
    });
  } finally {
    entries.delete(file);
  }
}

function setCompleted(task, checked) {
  return setStatus(task, Boolean(checked));
}

async function updateTask(task, patch = {}) {
  const file = app.vault.getAbstractFileByPath(task.path);
  const stale = new Error("原任务所在的笔记已变动，列表已刷新。");
  if (!file || !sourceForPath(file.path)) throw stale;
  try {
    await app.vault.process(file, text => {
      const layout = dailyLayout(file, text);
      const parts = text.split(lineBreak);
      const lines = parts.filter((_, i) => i % 2 === 0);
      const lineIdx = lines[task.line] === task.raw ? task.line : lines.findIndex(l => l === task.raw);
      if (lineIdx < 0) throw stale;
      const current = parts[lineIdx * 2];
      const match = checkbox.exec(current);
      if (!match) throw stale;
      const mark = patch.status !== undefined ? markFromStatus(patch.status) : match[2];
      const body = buildTaskBody({
        title: patch.title !== undefined ? patch.title : task.label,
        tags: patch.tags !== undefined ? patch.tags : (patch.domain === undefined ? task.tags : undefined),
        hashTags: patch.hashTags !== undefined ? patch.hashTags : task.hashTags,
        domain: patch.domain !== undefined ? patch.domain : task.domain,
        subtype: patch.subtype !== undefined ? patch.subtype : (task.subtype || ""),
        priority: patch.priority !== undefined ? patch.priority : (task.priority || ""),
        project: patch.project !== undefined ? patch.project : (task.project || "")
      }, layout);
      parts[lineIdx * 2] = match[1] + mark + "] " + body;
      return parts.join("");
    });
  } finally {
    entries.delete(file);
  }
}

async function removeTask(task) {
  const file = app.vault.getAbstractFileByPath(task.path);
  const stale = new Error("原任务所在的笔记已变动，列表已刷新。");
  if (!file || !sourceForPath(file.path)) throw stale;
  try {
    await app.vault.process(file, text => {
      const parts = text.split(lineBreak);
      const lines = parts.filter((_, i) => i % 2 === 0);
      const lineIdx = lines[task.line] === task.raw ? task.line : lines.findIndex(l => l === task.raw);
      if (lineIdx < 0) throw stale;
      const pIdx = lineIdx * 2;
      if (pIdx + 1 < parts.length) parts.splice(pIdx, 2);
      else if (pIdx > 0) parts.splice(pIdx - 1, 2);
      else parts.splice(0, 1);
      return parts.join("");
    });
  } finally {
    entries.delete(file);
  }
}

async function addTask(date, options = {}) {
  const path = validDate(date) && dailyPath(date);
  const file = path && app.vault.getAbstractFileByPath(path);
  if (!file) throw new Error("请先从日历打开或创建当日日记。");

  const opts = typeof options === "string" ? {title: options} : options;
  const domain = opts.domain || "work";

  await app.vault.process(file, text => {
    const parts = text.split(lineBreak);
    const lines = parts.filter((_, index) => index % 2 === 0);
    const structure = outline(lines);
    const layout = dailyLayout(file, text);
    const scope = ranges(sourceForPath(path), layout, lines, structure)[0];
    if (!scope) throw new Error("当日日记里找不到待办区。");

    const body = buildTaskBody({
      title: opts.title,
      tags: opts.tags,
      hashTags: opts.hashTags,
      domain,
      subtype: opts.subtype || "",
      priority: opts.priority || "",
      project: opts.project || ""
    }, layout);
    const eol = parts[1] || "\n";

    // 1. Prefer folded > [!todo] callout inside ## 今日待办 if present
    const calloutStart = lines.findIndex((l, idx) =>
      idx >= scope.start && idx < scope.end && structure.visible.has(idx) && /^[ \t]*>[ \t]*\[!todo\]/i.test(l)
    );
    if (calloutStart >= 0) {
      let calloutEnd = calloutStart + 1;
      while (calloutEnd < scope.end && /^[ \t]*>/.test(lines[calloutEnd])) calloutEnd++;

      const emptyQuotedPlaceholder = /^[ \t]*>[ \t]*- \[ \][ \t]*(?:(?:\[|【)[^\]】]+(?:\]|】)[ \t]*)?$/;
      const blankIdx = lines.findIndex((l, idx) =>
        idx > calloutStart && idx < calloutEnd && emptyQuotedPlaceholder.test(l)
      );
      const quotedRow = "> - [ ] " + body;
      if (blankIdx >= 0) {
        parts[blankIdx * 2] = quotedRow;
      } else if (calloutEnd >= lines.length) {
        parts.push(eol, quotedRow);
      } else {
        parts.splice(calloutEnd * 2, 0, quotedRow, eol);
      }
      return parts.join("");
    }

    // 2. Check if plain checkboxes exist in ## 今日待办 (legacy notes)
    const row = "- [ ] " + body;
    const emptyPlainPlaceholder = /^[ \t]*- \[ \][ \t]*(?:(?:\[|【)[^\]】]+(?:\]|】)[ \t]*|#[A-Za-z\u4e00-\u9fa5]+[ \t]*)?$/;
    const blankPlain = lines.findIndex((l, idx) =>
      idx >= scope.start && idx < scope.end && structure.visible.has(idx) && emptyPlainPlaceholder.test(l)
    );
    if (blankPlain >= 0) {
      parts[blankPlain * 2] = row;
      return parts.join("");
    }

    let lastTaskIdx = -1;
    for (let idx = scope.start; idx < scope.end; idx++) {
      if (structure.visible.has(idx) && checkbox.test(lines[idx])) lastTaskIdx = idx;
    }
    if (lastTaskIdx >= 0) {
      const insertAt = lastTaskIdx + 1;
      if (insertAt >= lines.length) parts.push(eol, row);
      else parts.splice(insertAt * 2, 0, row, eol);
      return parts.join("");
    }

    // 3. Empty plan-v2 section (e.g. only dataviewjs block): create folded > [!todo]- drawer cleanly
    if (layout === "plan-v2") {
      let insertAt = scope.end;
      while (insertAt > scope.start && !lines[insertAt - 1].trim()) insertAt--;
      const block = [
        "",
        "> [!todo]- 待办清单源码（自动同步，亦可直接编辑）",
        "> - [ ] " + body
      ];
      const inject = [];
      for (const bLine of block) inject.push(bLine, eol);
      if (insertAt >= lines.length) {
        for (const bLine of block) parts.push(eol, bLine);
      } else {
        parts.splice(insertAt * 2, 0, ...inject);
      }
      return parts.join("");
    }

    let insertAt = scope.end;
    while (insertAt > scope.start && !lines[insertAt - 1].trim()) insertAt--;
    if (insertAt >= lines.length) parts.push(eol, row);
    else parts.splice(insertAt * 2, 0, row, eol);
    return parts.join("");
  });
  entries.delete(file);
}

function addWorkTask(date, title, priority = "", subtype = "", project = "") {
  return addTask(date, {title, domain: "work", subtype, priority, project});
}

function addSportTask(date, title, priority = "", subtype = "") {
  return addTask(date, {title, domain: "sport", subtype, priority});
}

return {
  domains,
  getDomains,
  domainInfo,
  formatTypeToken,
  formatTaskTags,
  hasDomain,
  statusFromMark,
  markFromStatus,
  nextStatus,
  sourceForPath,
  parse,
  sources,
  list,
  onDate,
  compare,
  priorities,
  description,
  setStatus,
  setCompleted,
  addTask,
  updateTask,
  removeTask,
  addWorkTask,
  addSportTask
};
