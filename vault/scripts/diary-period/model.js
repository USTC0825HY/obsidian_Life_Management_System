// Work with calendar dates, independent of local time zones and week-year boundaries.
function periodKey(date, kind) {
  if (kind === "yearly") return date.slice(0, 4);
  if (kind === "quarterly") {
    const q = Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1;
    return date.slice(0, 4) + "-Q" + q;
  }
  if (kind === "monthly") return date.slice(0, 7);
  const thursday = new Date(date + "T00:00:00Z");
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const year = thursday.getUTCFullYear();
  const days = (thursday.getTime() - Date.UTC(year, 0, 1)) / 86400000;
  return year + "-W" + String(Math.ceil((days + 1) / 7)).padStart(2, "0");
}

function isoDateUTC(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function weekMeta(weekKey) {
  const m = /^(\d{4})-W(\d{2})$/.exec(String(weekKey || "").trim());
  if (!m) return null;
  const year = Number(m[1]);
  const week = Number(m[2]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const week1Mon = jan4.getTime() - ((jan4.getUTCDay() || 7) - 1) * 86400000;
  const monMs = week1Mon + (week - 1) * 7 * 86400000;
  const thuDate = isoDateUTC(monMs + 3 * 86400000);
  if (periodKey(thuDate, "weekly") !== `${year}-W${String(week).padStart(2, "0")}`) return null;
  return {
    key: `${year}-W${String(week).padStart(2, "0")}`,
    year,
    week,
    start: isoDateUTC(monMs),
    thursday: thuDate,
    end: isoDateUTC(monMs + 6 * 86400000),
    quarterKey: periodKey(thuDate, "quarterly"),
    yearKey: thuDate.slice(0, 4),
    prevKey: periodKey(isoDateUTC(monMs - 7 * 86400000), "weekly"),
    nextKey: periodKey(isoDateUTC(monMs + 7 * 86400000), "weekly")
  };
}

function quarterMeta(quarterKey) {
  const m = /^(\d{4})-Q([1-4])$/.exec(String(quarterKey || "").trim());
  if (!m) return null;
  const year = Number(m[1]);
  const q = Number(m[2]);
  const startMonth = (q - 1) * 3 + 1;
  const endMonth = startMonth + 2;
  const endDay = new Date(Date.UTC(year, endMonth, 0)).getUTCDate();
  const start = `${year}-${String(startMonth).padStart(2, "0")}-01`;
  const end = `${year}-${String(endMonth).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`;
  const prevKey = q === 1 ? `${year - 1}-Q4` : `${year}-Q${q - 1}`;
  const nextKey = q === 4 ? `${year + 1}-Q1` : `${year}-Q${q + 1}`;
  const weeks = [];
  const seen = new Set();
  for (let ms = Date.parse(start + "T00:00:00Z"); ms <= Date.parse(end + "T00:00:00Z"); ms += 86400000) {
    const wk = periodKey(isoDateUTC(ms), "weekly");
    if (!seen.has(wk)) {
      const wm = weekMeta(wk);
      if (wm && wm.quarterKey === `${year}-Q${q}`) {
        seen.add(wk);
        weeks.push(wk);
      }
    }
  }
  return {
    key: `${year}-Q${q}`,
    year,
    quarter: q,
    months: [startMonth, startMonth + 1, endMonth].map(n => `${year}-${String(n).padStart(2, "0")}`),
    start,
    end,
    yearKey: String(year),
    prevKey,
    nextKey,
    weeks
  };
}

function parseGoalItems(markdown, sharedConfigApi = null) {
  const lines = String(markdown ?? "").replace(/^\uFEFF/, "").split(/\r?\n/);
  // Locate Section 1 (first H2)
  const h2Start = lines.findIndex(l => /^##\s+/.test(l.trim()));
  if (h2Start < 0) return [];
  let h2End = lines.findIndex((l, idx) => idx > h2Start && /^##\s+/.test(l.trim()));
  if (h2End < 0) h2End = lines.length;

  const items = [];
  let inCode = false;
  for (let i = h2Start + 1; i < h2End; i++) {
    const raw = lines[i];
    const stripped = raw.trim().replace(/^(?:>[ \t]*)+/, "");
    if (/^([`~]{3,})/.test(stripped)) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    // Stop scanning goals once automatic summary subheadings (1.1 / 1.2) begin
    if (/^###\s+1\.\d+/.test(stripped)) break;

    const cb = /^([ \t]*(?:>[ \t]*)*[-*+][ \t]+\[)([ xX/\-])(\][ \t]*(.*))$/.exec(raw);
    if (!cb) continue;
    const ch = cb[2].toLowerCase();
    const status = ch === "x" ? "done" : ch === "/" ? "partial" : ch === "-" ? "canceled" : "todo";
    let body = (cb[4] || "").trim();

    let domain = "general";
    let domainLabel = "";
    let subtype = "";
    let tags = [];
    let hashTags = [];

    if (sharedConfigApi?.parseTagTokens) {
      const parsed = sharedConfigApi.parseTagTokens(body, { stripGoalTags: true });
      body = parsed.label;
      tags = parsed.tags || [];
      hashTags = parsed.hashTags || [];
      if (tags.length) {
        domain = tags[0].domain;
        domainLabel = tags[0].domainLabel;
        subtype = tags[0].subtype || "";
      }
    } else {
      const mapDomain = rawDom => {
        const k = String(rawDom || "").trim().toUpperCase();
        if (["工作", "工作", "工程", "WORK", "RESEARCH"].includes(k)) return ["work", "工作"];
        if (["运动", "训练", "活动", "健身", "SPORT", "EXERCISE"].includes(k)) return ["sport", "运动"];
        if (["学习", "课程", "调研", "STUDY", "COURSE"].includes(k)) return ["study", "学习"];
        if (["阅读", "读书", "写作", "书评", "READ", "READING"].includes(k)) return ["read", "阅读"];
        if (["生活", "事务", "日常", "LIFE"].includes(k)) return ["life", "生活"];
        if (["其他", "OTHER"].includes(k)) return ["other", "其他"];
        return null;
      };
      body = body
        .replace(/#week-goal\b/gi, "")
        .replace(/#quarter-goal\b/gi, "")
        .replace(/#year-goal\b/gi, "")
        .replace(/(?:\[|【)(工作|工作|工程|work|research|运动|训练|活动|健身|sport|exercise|学习|课程|调研|study|阅读|读书|写作|书评|read|生活|事务|日常|life|其他|other)(?:[·:：]\s*([^\]】\n]+))?(?:\]|】)/giu, (_, dRaw, sRaw) => {
          const hit = mapDomain(dRaw);
          if (hit) {
            const cleanSub = String(sRaw || "").replace(/[\[\]【】#|`\r\n]+/g, "").trim();
            tags.push({ domain: hit[0], domainLabel: hit[1], tone: hit[0], subtype: cleanSub });
            if (domain === "general") {
              [domain, domainLabel] = hit;
              subtype = cleanSub;
            }
          }
          return "";
        })
        .replace(/#(work|工作|工作)\b/giu, () => {
          tags.push({ domain: "work", domainLabel: "工作", tone: "work", subtype: "" });
          if (domain === "general") { domain = "work"; domainLabel = "工作"; }
          return "";
        })
        .replace(/#(sport|运动|训练)\b/giu, () => {
          tags.push({ domain: "sport", domainLabel: "运动", tone: "sport", subtype: "" });
          if (domain === "general") { domain = "sport"; domainLabel = "运动"; }
          return "";
        })
        .trim();
    }
    // Ignore untouched template placeholders like "" or "工作 1" / "运动 2" / "饮食 1"
    if (!body || /^(?:工作|运动|饮食|开销|阅读|摄影)\s*\d+$/.test(body)) continue;
    items.push({
      line: i,
      raw,
      text: body,
      domain,
      domainLabel,
      subtype,
      tags,
      hashTags,
      status,
      partial: status === "partial",
      canceled: status === "canceled",
      resolved: status === "done" || status === "canceled",
      completed: status === "done"
    });
  }
  return items;
}

async function readNoteGoals(app, path) {
  const file = app.vault.getAbstractFileByPath(path);
  if (!file) return {exists: false, path, items: [], pending: []};
  const text = await app.vault.cachedRead(file);
  const sc = app?.[Symbol.for("diaryos.diary.sharedConfig.api.v1")] || null;
  const items = parseGoalItems(text, sc);
  return {
    exists: true,
    path,
    items,
    pending: items.filter(x => !x.resolved && !x.completed)
  };
}

async function toggleNoteGoal(app, path, item, checkedOrStatus) {
  const file = app.vault.getAbstractFileByPath(path);
  if (!file) throw new Error("找不到目标周期笔记：" + path);
  const mark = checkedOrStatus === "partial" ? "/" : checkedOrStatus === "canceled" ? "-" : (checkedOrStatus === true || checkedOrStatus === "done") ? "x" : " ";
  await app.vault.process(file, current => {
    const newline = current.includes("\r\n") ? "\r\n" : "\n";
    const lines = current.split(/\r?\n/);
    const idx = lines[item.line] === item.raw ? item.line : lines.findIndex(l => l === item.raw);
    if (idx < 0) throw new Error("原目标行已变更，请刷新后再试");
    const cb = /^([ \t]*(?:>[ \t]*)*[-*+][ \t]+\[)([ xX/\-])(\][ \t]*.*)$/.exec(lines[idx]);
    if (!cb) throw new Error("目标格式不支持直接勾选");
    lines[idx] = cb[1] + mark + cb[3];
    return lines.join(newline);
  });
}

async function addNoteGoal(app, path, {tags, hashTags, domain = "work", domainLabel = "工作", subtype = "", text = ""}) {
  const file = app.vault.getAbstractFileByPath(path);
  if (!file) throw new Error("找不到目标周期笔记：" + path);
  const cleanText = String(text ?? "").replace(/[\r\n]+/g, " ").trim();
  if (!cleanText) throw new Error("请填写阶段目标内容");
  const sc = app?.[Symbol.for("diaryos.diary.sharedConfig.api.v1")] || null;
  let tag = "";
  if (sc?.formatTagList && ((Array.isArray(tags) && tags.length) || (Array.isArray(hashTags) && hashTags.length))) {
    tag = sc.formatTagList(tags || [], hashTags || []);
  } else if (Array.isArray(tags) && tags.length) {
    tag = tags.map(t => {
      const lbl = t.domainLabel || domainLabel || t.domain || "";
      const sub = String(t.subtype || "").replace(/[\[\]【】#|`\r\n]+/g, "").trim();
      return lbl ? (sub ? `[${lbl}·${sub}]` : `[${lbl}]`) : "";
    }).filter(Boolean).join(" ");
  } else {
    const cleanSub = String(subtype ?? "").replace(/[\[\]【】#|`\r\n]+/g, "").trim();
    tag = domainLabel ? (cleanSub ? `[${domainLabel}·${cleanSub}]` : `[${domainLabel}]`) : "";
  }
  const row = `- [ ] ${tag ? tag + " " : ""}${cleanText}`;

  await app.vault.process(file, current => {
    const newline = current.includes("\r\n") ? "\r\n" : "\n";
    const lines = current.split(/\r?\n/);
    const h2Start = lines.findIndex(l => /^##\s+/.test(l.trim()));
    if (h2Start < 0) throw new Error("未找到第 1 章标题区");
    let h2End = lines.findIndex((l, idx) => idx > h2Start && /^##\s+/.test(l.trim()));
    if (h2End < 0) h2End = lines.length;
    let goalEnd = lines.findIndex((l, idx) => idx > h2Start && idx < h2End && /^###\s+1\.\d+/.test(l.trim()));
    if (goalEnd < 0) goalEnd = h2End;

    // Replace empty placeholder such as "- [ ] [工作] " or "- [ ] "
    const emptyIdx = lines.findIndex((l, idx) =>
      idx > h2Start && idx < goalEnd && /^[ \t]*[-*+][ \t]+\[ \][ \t]*(?:(?:\[|【)[^\]】]+(?:\]|】)[ \t]*)?$/.test(l)
    );
    if (emptyIdx >= 0) {
      lines[emptyIdx] = row;
      return lines.join(newline);
    }

    let insertAt = goalEnd;
    while (insertAt > h2Start + 1 && !lines[insertAt - 1].trim()) insertAt--;
    lines.splice(insertAt, 0, row);
    return lines.join(newline);
  });
}

function section(text, start, end) {
  const left = text.indexOf(start);
  if (left < 0) return "";
  const right = text.indexOf(end, left + start.length);
  return right < 0 ? "" : text.slice(left + start.length, right);
}

function between(text, tag) {
  return section(text, "<!-- " + tag + "_START -->", "<!-- " + tag + "_END -->");
}

function numeric(value) {
  if (value == null || String(value).trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function measured(values) {
  const known = values.filter(Number.isFinite);
  return { count: known.length, sum: known.length ? known.reduce((a, b) => a + b, 0) : null };
}

const categories = {breakfast:"早餐", lunch:"午餐", dinner:"晚餐", social_meal:"聚餐",travel:"旅行",shopping:"购物",supplements:"补剂保健品",medical:"医疗",ai_tools:"AI工具使用",other:"其他"};

function fields(text) {
  const result = {};
  for (const line of text.split("\n")) {
    const match = /^>\s*([^:]+?)::[ \t]*(.*)$/.exec(line);
    if (match) result[match[1]] = match[2].trim();
  }
  return result;
}

function table(text) {
  return text.split("\n").filter(line => line.startsWith("|"))
    .map(line => line.split("|").slice(1, -1).map(cell => cell.trim()));
}

function subsection(text, name) {
  const lines = text.split("\n");
  const i = lines.findIndex(line => /^### /.test(line) && line.includes(name));
  if (i < 0) return "";
  const tail = lines.slice(i + 1);
  const end = tail.findIndex(line => /^#{1,3} /.test(line));
  return tail.slice(0, end < 0 ? undefined : end).join("\n");
}

function legacyDay(date, markdown) {
  // Older pages contain entire JS renderers, including fragments of the same templates.
  const text = markdown.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
    .replace(/^```[^\n]*\n[\s\S]*?^```[^\n]*$/gm, "");
  const all = fields(text);
  const diet = fields(between(text, "DIARY_OS_DIET_SYNC"));
  const calories = Object.fromEntries(table(between(text, "DIARY_OS_CALORIE_SUMMARY")));
  const meals = ["早餐", "午餐", "晚餐", "加餐", "水果", "补剂"].map(meal => {
    const field = meal + "_kcal";
    return numeric(diet[field] || all[field]);
  }).filter(n => n > 0);
  const statedIntake = numeric(diet["总摄入_kcal"] || calories["总摄入_kcal"] || all["总摄入_kcal"]);
  const intake = statedIntake > 0 ? statedIntake : measured(meals).sum;
  const exerciseRows = table(subsection(text,"训练条目")).filter(row =>
    row.length >= 5 && row[0] && !["项目","运动类型","运动项目"].includes(row[0]) && !/^:?-+:?$/.test(row[0]));
  const fromEntries = (key) => measured(exerciseRows.map(row => numeric(row[key])).filter(n => n > 0)).sum;
  const activityMinutes = numeric(all["运动时长_分钟"]) || fromEntries(1);
  const exerciseKcal = numeric(all["运动消耗_kcal"]) || numeric(calories["运动消耗_kcal"]) || fromEntries(5) || numeric(all["运动消耗_kcal_自动"]) || null;
  const rawHr = numeric(all["平均心率_bpm"]);
  const avgHr = rawHr > 0 ? rawHr : null;
  const rawRpe = numeric(all["运动强度_1_5"]);
  const avgRpe = (activityMinutes > 0 || exerciseRows.length > 0) && rawRpe > 0 ? rawRpe : null;
  const activities = exerciseRows.map(row => ({
    category: row[0],
    detail: "",
    name: row[0],
    minutes: numeric(row[1]) || null,
    hr: numeric(row[2]) || avgHr,
    rpe: numeric(row[3]) || avgRpe,
    kcal: numeric(row[5]) || null
  }));
  if (!activities.length && all["运动类型"] && !["未填写","无","无运动","休息","—","-"].includes(all["运动类型"])) {
    for (const part of all["运动类型"].split(/\s*\+\s*/).filter(Boolean)) {
      activities.push({
        category: part,
        detail: "",
        name: part,
        minutes: activityMinutes,
        hr: avgHr,
        rpe: avgRpe,
        kcal: exerciseKcal
      });
    }
  }
  const rawSportNote = (all["训练备注"] || "").trim();
  const sportNote = rawSportNote && !/^(?:未填写|无|暂无|[-—])$/.test(rawSportNote) ? rawSportNote : "";

  function clock(value) {
    const parts = /^(\d{1,2}):(\d{2})$/.exec(value);
    return parts && +parts[1] < 24 && +parts[2] < 60 ? +parts[1] * 60 + +parts[2] : null;
  }
  const durations = table(between(text, "WORK_TIME_SEGMENTS")).map(row => {
    const start = clock(row[1]), end = clock(row[2]);
    if (end == null) return null;
    const duration = numeric(row[3]);
    return duration > 0 ? duration : start != null && end >= start ? end - start : null;
  });
  const reflection = ["工作复盘", "今日收获", "明日改进"]
    .filter(key => all[key] && !/^(?:待补充|未填写|暂无|无|[-—])$/.test(all[key]))
    .map(key => key + "：" + all[key]).join("　");
  const stored = fields(between(text, "DIARY_OS_FINANCE_SUMMARY"));
  const legacyTransactions = table(subsection(text,"财务账单明细")).filter(row => ["expense","income"].includes(row[4]))
    .map(row => ({direction:row[4],counterparty:row[2],item:row[3],amount:numeric(row[5]),category_effective:row[6]}))
    .filter(row => row.amount !== null);
  const savedExpense = numeric(stored["支出"]), savedIncome = numeric(stored["收入"]);
  let finance = null;
  if (savedExpense > 0 || savedIncome > 0 || legacyTransactions.length) {
    const total = direction => legacyTransactions.filter(tx => tx.direction === direction).reduce((sum,tx) => sum + tx.amount,0);
    const hasSavedTotals = savedExpense > 0 || savedIncome > 0;
    finance = {expense:hasSavedTotals ? savedExpense : total("expense"), income:hasSavedTotals ? savedIncome : total("income"),
      unclassified:numeric(stored["未分类"]), largePending:numeric(stored["大额待备注"])};
  }
  if (finance) {
    finance.raw = {};
    const categoryRows = new Map(table(subsection(text,"分类总览")).map(row => [row[0], row[1]]));
    for (const [bucket, name] of Object.entries(categories)) if (categoryRows.has(name)) finance.raw[bucket + "_auto"] = categoryRows.get(name);
    const largeBlock = subsection(text,"大额支出统计（自动）");
    const match = /今日大额支出：\*\*(\d+)\*\* 笔\s*\|\s*今日大额支出总额：\*\*([\d.]+) 元\*\*/.exec(largeBlock);
    if (match) Object.assign(finance.raw, {large_expense_count:match[1],large_expense_total:match[2]});
  }
  const adjustments = table(subsection(text, "手动差额修正")).filter(row =>
    ["补录", "修正"].includes(row[0]) && numeric(row[2]) !== null)
    .map(row => ({category:row[1], amount:numeric(row[2])}));
  const eventRefs = [...text.matchAll(/\bEVT-[A-Za-z0-9_-]+\b/g)].map(m => m[0]);
  const restKcal = intake != null || exerciseKcal != null ? numeric(calories["静息消耗_kcal"]) : null;
  const netKcal = intake !== null && restKcal > 0 ? numeric(calories["净热量_kcal"]) : null;
  return {
    date,
    layout: "legacy",
    intake,
    restKcal: restKcal > 0 ? restKcal : null,
    netKcal,
    activities,
    activityMinutes,
    exerciseKcal,
    avgHr,
    avgRpe,
    sportNoteLines: sportNote ? [sportNote] : [],
    sportNote,
    workLinks: [],
    workFieldLines: [],
    workNextPending: [],
    workMinutes: measured(durations).sum,
    workNote: "",
    reflection,
    finance,
    adjustments,
    eventRefs,
    legacyTransactions
  };
}

async function collect(dv, app, api, kind, ledger, relevantFiles) {
  const key = dv.current().file.name;
  const rows = new Map();
  const pagePath = "日记/日记/";
  const moduleDates = new Set(relevantFiles.filter(file => !file.path.startsWith(pagePath)).map(file => file.name.slice(0,10)));
  for (const file of relevantFiles) {
    if (!/^\d{4}-\d{2}-\d{2}\.md$/.test(file.name)) continue;
    const date = file.name.slice(0, 10);
    if (!file.path.startsWith(pagePath)) continue;
    const markdown = await app.vault.cachedRead(file);
    const modern = api.dailyLayout(file, markdown) === "plan-v2";
    const day = modern ? await api.readDay(date, {finance:false, tasks:false})
      : legacyDay(date, markdown);
    if (modern) {
      day.eventRefs = [...markdown.matchAll(/\bEVT-[A-Za-z0-9_-]+\b/g)].map(m => m[0]);
    }
    if (!modern && moduleDates.has(date)) {
      const module = await api.readDay(date, {finance:false, tasks:false});
      if (module.mealEntries.length) {
        day.intake = module.intake;
        day.netKcal = null;
      }
      if (module.activities.length) {
        day.activities = module.activities;
        day.activityMinutes = module.activityMinutes;
        day.exerciseKcal = module.exerciseKcal;
        day.avgHr = module.avgHr;
        day.avgRpe = module.avgRpe;
        day.netKcal = null;
      }
      if (module.sportNote) {
        day.sportNote = module.sportNote;
        day.sportNoteLines = module.sportNoteLines;
      }
      if (module.workNote || module.workFieldLines?.length || module.workLinks?.length || module.workNextPending?.length) {
        day.workNote = module.workNote;
        day.workLinks = module.workLinks;
        day.workFieldLines = module.workFieldLines;
        day.workNextPending = module.workNextPending;
      }
      if (module.workMinutes != null) day.workMinutes = module.workMinutes;
    }
    rows.set(date, {...day, date, hasDiary:true});
  }
  for (const file of relevantFiles) {
    const date = file.name.slice(0, 10);
    if (rows.has(date)) continue;
    rows.set(date, {...await api.readDay(date, {finance:false, tasks:false}), date, hasDiary:false});
  }
  // Finance is indexed independently of journal coverage. Its daily row takes precedence over a saved summary.
  for (const [date, finance] of ledger) {
    if (periodKey(date, kind) !== key) continue;
    rows.set(date, {...(rows.get(date) || {date, hasDiary:false}), finance, legacyTransactions:null});
  }
  return rows;
}

async function periodRows(dv, app, api, kind) {
  const key = dv.current().file.name;
  const tasks = await api.taskData();
  const taskSources = tasks.sources(date => periodKey(date, kind) === key);
  const daily = taskSources.filter(source => !source.weekday).map(source => source.file);
  const moduleDirs = [
    ...Object.entries(api.modules).map(([module, name]) => [module, name]),
    ["activity", "活动"]
  ];
  const seenPaths = new Set();
  const modules = [];
  for (const [module, folderName] of moduleDirs) {
    for (const file of app.vault.getAbstractFileByPath("日记/模块/" + folderName)?.children || []) {
      const d = file.name.slice(0, 10);
      if (!api.validDate(d) || seenPaths.has(file.path)) continue;
      if (api.moduleKeyForPath(d, file.path) === module) {
        seenPaths.add(file.path);
        modules.push(file);
      }
    }
  }
  const files = [...daily, ...modules].filter(file => periodKey(file.name.slice(0, 10), kind) === key);
  const scripts = ["scripts/diary-period/model.js", "scripts/diary-plan/data.js", "scripts/diary-tasks/data.js",
    "scripts/diary-shared/task-links.js"]
    .map(path => app.vault.getAbstractFileByPath(path)).filter(Boolean);
  const weekdayNotes = taskSources.filter(source => source.weekday).map(source => source.file);
  const stamp = [...scripts,...files,...weekdayNotes].map(file => [file.path, file.stat.mtime, file.stat.size].join(":")).join("\n");
  const ledger = await api.ledgerDays();
  const id = Symbol.for("diaryos.diary.period.cache.v4");
  const cache = app[id] || (app[id] = new Map());
  const cacheKey = kind + ":" + key;
  const entry = cache.get(cacheKey);
  if (entry?.stamp === stamp && entry.ledger === ledger) return entry.promise;
  const promise = Promise.all([collect(dv, app, api, kind, ledger, files), tasks.list(taskSources)]).then(([rows, items]) => {
    for (const item of items) {
      const row = rows.get(item.date) ?? {date:item.date, hasDiary:false};
      (row.todoTasks ??= []).push(item);
      if (item.work) (row.workTasks ??= []).push(item);
      if (item.sport) (row.sportTasks ??= []).push(item);
      rows.set(item.date, row);
    }
    return [...rows.values()].sort((a,b) => a.date.localeCompare(b.date));
  });
  cache.set(cacheKey, {stamp, ledger, promise});
  if (cache.size > 16) cache.delete(cache.keys().next().value);
  try { return await promise; }
  catch (error) { if (cache.get(cacheKey)?.promise === promise) cache.delete(cacheKey); throw error; }
}

return {
  periodKey,
  weekMeta,
  quarterMeta,
  parseGoalItems,
  readNoteGoals,
  toggleNoteGoal,
  addNoteGoal,
  measured,
  legacyDay,
  periodRows,
  categories
};
