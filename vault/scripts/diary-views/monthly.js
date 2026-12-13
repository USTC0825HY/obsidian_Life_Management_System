// Shared monthly renderers, indexed by the template calls.
return [
// Block 0
async function(dv, app, memo) {
const y = Number(dv.current().year);
const m = Number(dv.current().month);
const pages = dv.pages('"日记/日记"')
  .where(p => {
    const d = p.file.day;
    return d && Number(d.year) === y && Number(d.month) === m;
  })
  .sort(p => p.file.name, "asc");
let done = 0, todo = 0;
const byDay = [];
for (const p of pages) {
  const tasks = (p.file.tasks || []).filter(t => (t.text || "").includes("#work"));
  let dayDone = 0, dayTotal = 0;
  for (const t of tasks) {
    dayTotal += 1;
    if (t.completed) {
      done += 1;
      dayDone += 1;
    } else {
      todo += 1;
    }
  }
  if (dayTotal > 0) byDay.push({ day: p.file.name, done: dayDone, total: dayTotal });
}
const total = done + todo;
const cards = [
  ["本月任务总量", String(total), "含 #work 任务"],
  ["已完成", String(done), `完成率 ${total ? ((done / total) * 100).toFixed(0) : 0}%`],
  ["未完成", String(todo), "优先收敛 P1/P2"],
  ["记录天数", String(pages.length), "本月日记覆盖"],
];
const grid = dv.el("div", "", { cls: "dashboard-metric-grid" });
grid.setAttribute("style", "display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin:10px 0 14px;");
grid.innerHTML = cards.map(([label, value, meta]) => `
  <div class="dashboard-metric-card qi-dv-001" style="padding:12px 14px;border-radius:14px;">
    <div class="dashboard-metric-label qi-dv-002" style="font-size:12px;">${label}</div>
    <div class="dashboard-metric-value qi-dv-003" style="margin-top:6px;font-size:28px;font-weight:700;">${value}</div>
    <div class="dashboard-metric-meta qi-dv-004" style="margin-top:4px;font-size:12px;">${meta}</div>
  </div>
`).join("");
const maxRatio = Math.max(1, ...byDay.map(v => v.total ? (v.done / v.total) * 100 : 0));
const list = dv.el("div", "", { cls: "finance-bar-list week-finance-bar-list" });
list.innerHTML = byDay.map(v => {
  const pct = v.total ? (v.done / v.total) * 100 : 0;
  return `
  <div class="finance-bar-row">
    <div class="finance-bar-label">${v.day}</div>
    <div class="finance-bar-meta">${v.done}/${v.total}</div>
    <div class="finance-bar-track"><div class="finance-bar-fill" style="width:${maxRatio ? (pct / maxRatio) * 100 : 0}%;"></div></div>
  </div>`;
}).join("");

},
// Block 1
async function(dv, app, memo) {
const y = Number(dv.current().year);
const m = Number(dv.current().month);
const pages = dv.pages('"日记/日记"')
  .where(p => {
    const d = p.file.day;
    return d && Number(d.year) === y && Number(d.month) === m;
  })
  .sort(p => p.file.name, "asc");
const WORK_TIME_START = "<!-- WORK_TIME_SEGMENTS_START -->";
const WORK_TIME_END = "<!-- WORK_TIME_SEGMENTS_END -->";
const WORK_TIME_PERIODS = ["上午", "下午", "晚上"];
const isWorkPeriod = (value) => WORK_TIME_PERIODS.includes(String(value || "").trim());
const hasWorkText = (value) => String(value || "").trim().length > 0;
const splitWorkTimeRow = (line) => {
  if (!String(line || "").trim().startsWith("|")) return [];
  return String(line).split("|").slice(1, -1).map(v => String(v || "").trim());
};
const workClockToMinutes = (value) => {
  const hit = String(value || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!hit) return null;
  const hour = Number(hit[1] || 0);
  const minute = Number(hit[2] || 0);
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
};
const calcWorkDuration = (start, end) => {
  const s = workClockToMinutes(start);
  const e = workClockToMinutes(end);
  if (s == null || e == null || e < s) return null;
  return e - s;
};
const formatWorkMinutes = (value) => {
  const total = Math.max(0, Math.round(Number(value || 0) || 0));
  if (!total) return "0 分钟";
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!hours) return `${minutes} 分钟`;
  if (!minutes) return `${hours} h`;
  return `${hours} h ${minutes} m`;
};
const parseWorkTime = (text) => {
  const lines = String(text || "").split(/\r?\n/);
  const startIdx = lines.findIndex(line => line.trim() === WORK_TIME_START);
  const endIdx = lines.findIndex((line, idx) => idx > startIdx && line.trim() === WORK_TIME_END);
  const rows = [];
  if (startIdx >= 0 && endIdx > startIdx) {
    for (const line of lines.slice(startIdx + 1, endIdx)) {
      const cols = splitWorkTimeRow(line);
      if (cols.length < 5) continue;
      if (cols[0] === "时段" || cols[0] === "---") continue;
      if (cols.every(col => !String(col || "").trim())) continue;
      const period = cols[0] || "";
      const start = cols[1] || "";
      const end = cols[2] || "";
      const note = cols[4] || "";
      const parsedMinutes = Number(cols[3] || 0);
      const startMinutes = workClockToMinutes(start);
      const endMinutes = workClockToMinutes(end);
      const computedMinutes = startMinutes != null && endMinutes != null && endMinutes >= startMinutes ? (endMinutes - startMinutes) : null;
      const isClosed = isWorkPeriod(period) && startMinutes != null && endMinutes != null && computedMinutes != null;
      const isActiveCandidate = isWorkPeriod(period) && startMinutes != null && !hasWorkText(end);
      const isDraft = !isClosed && !isActiveCandidate;
      rows.push({
        period,
        start,
        end,
        minutes: computedMinutes ?? (Number.isFinite(parsedMinutes) && parsedMinutes > 0 ? parsedMinutes : 0),
        note,
        startMinutes,
        endMinutes,
        computedMinutes,
        isClosed,
        isActiveCandidate,
        isDraft
      });
    }
  }
  const periodTotals = { 上午: 0, 下午: 0, 晚上: 0 };
  let totalMinutes = 0;
  let firstStart = "";
  let lastEnd = "";
  let active = null;
  for (const row of rows) {
    if (!firstStart && row.startMinutes != null) firstStart = row.start;
    if (row.isClosed) lastEnd = row.end;
    if (row.isActiveCandidate && !active) active = row;
    if (row.isClosed) {
      totalMinutes += Number(row.minutes || 0);
      if (Object.prototype.hasOwnProperty.call(periodTotals, row.period)) periodTotals[row.period] += Number(row.minutes || 0);
    }
  }
  const effectiveRows = rows.filter(row => row.isClosed || row.isActiveCandidate);
  const completedSegments = rows.filter(row => row.isClosed).length;
  const draftCount = rows.filter(row => row.isDraft).length;
  const status = active ? `进行中：${active.period}` : (effectiveRows.length ? "已收工" : "未开始");
  return { rows, periodTotals, totalMinutes, firstStart, lastEnd, active, segmentCount: effectiveRows.length, completedSegments, draftCount, allRowCount: rows.length, status };
};
const rows = [];
let totalMinutes = 0;
let recordDays = 0;
let segmentCount = 0;
const periodTotals = { 上午: 0, 下午: 0, 晚上: 0 };
for (const page of pages) {
  const parsed = ((body) => memo("33c02f59db66e454:parseWorkTime", body, () => parseWorkTime(body)))(await dv.io.load(page.file.path));
  if (!parsed.segmentCount) continue;
  recordDays += 1;
  totalMinutes += parsed.totalMinutes;
  segmentCount += parsed.segmentCount;
  for (const period of WORK_TIME_PERIODS) periodTotals[period] += Number(parsed.periodTotals[period] || 0);
  rows.push({
    day: page.file.link,
    start: parsed.firstStart || "-",
    end: parsed.active ? `${parsed.active.start} 起进行中` : (parsed.lastEnd || "-"),
    minutes: parsed.totalMinutes,
    segments: parsed.segmentCount
  });
}
const avg = recordDays ? totalMinutes / recordDays : 0;
const longest = [...rows].sort((a, b) => b.minutes - a.minutes)[0];
const cards = [
  ["本月总工时", formatWorkMinutes(totalMinutes), "闭合时段累计"],
  ["记录天数", String(recordDays), "至少有 1 条工时记录的日期"],
  ["平均每日工时", formatWorkMinutes(avg), recordDays ? "按有记录天数计算" : "暂无记录"],
  ["最长工时日", longest ? `${longest.day.path ? longest.day.path.split('/').pop() : ""}` : "暂无", longest ? formatWorkMinutes(longest.minutes) : "本月暂无工时记录"]
];
const grid = dv.el("div", "", { cls: "dashboard-metric-grid" });
grid.setAttribute("style", "display:grid;grid-template-columns:repeat(auto-fit,minmax(176px,1fr));gap:10px;margin:10px 0 14px;");
grid.innerHTML = cards.map(([label, value, meta]) => `
  <div class="dashboard-metric-card qi-dv-001" style="padding:12px 14px;border-radius:14px;">
    <div class="dashboard-metric-label qi-dv-002" style="font-size:12px;">${label}</div>
    <div class="dashboard-metric-value qi-dv-003" style="margin-top:6px;font-size:28px;font-weight:700;">${value}</div>
    <div class="dashboard-metric-meta qi-dv-004" style="margin-top:4px;font-size:12px;">${meta}</div>
  </div>
`).join("");
const barList = dv.el("div", "", { cls: "finance-bar-list week-finance-bar-list" });
barList.innerHTML = WORK_TIME_PERIODS.map((period) => {
  const amount = Number(periodTotals[period] || 0);
  const pct = totalMinutes ? (amount / totalMinutes) * 100 : 0;
  return `
    <div class="finance-bar-row">
      <div class="finance-bar-label">${period}</div>
      <div class="finance-bar-meta">${formatWorkMinutes(amount)}</div>
      <div class="finance-bar-track"><div class="finance-bar-fill" style="width:${pct}%;"></div></div>
    </div>`;
}).join("");
dv.table(
  ["日期", "上班时间", "下班时间", "工时", "时段数"],
  rows.length ? rows.map(row => [row.day, row.start, row.end, formatWorkMinutes(row.minutes), String(row.segments)]) : [["暂无", "-", "-", "0 分钟", "0"]]
);

},
// Block 2
async function(dv, app, memo) {
const y = Number(dv.current().year);
const m = Number(dv.current().month);
const pages = dv.pages('"日记/日记"')
  .where(p => {
    const d = p.file.day;
    return d && Number(d.year) === y && Number(d.month) === m;
  })
  .sort(p => p.file.name, "asc");
const toNum = (value) => {
  const n = Number(String(value ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const isYes = (value) => ["是", "yes", "y", "true", "1"].includes(String(value ?? "").trim().toLowerCase());
const exerciseMetDefaults = {
  "跑步": 8.5,
  "力量训练": 6.0,
  "球类": 8.0,
  "羽毛球": 5.5,
  "骑行": 6.8,
  "游泳": 7.8,
  "步行": 3.5,
  "拉伸": 2.5
};
const exerciseHrrRef = {
  "1": 0.35,
  "2": 0.45,
  "3": 0.55,
  "4": 0.70,
  "5": 0.82
};
const parseDailyCalories = (text) => {
  const lines = text.split(/\r?\n/);
  const findHeading = (prefix, keyword) => lines.findIndex(line => line.startsWith(prefix) && line.includes(keyword));
  const sectionLines = (prefix, keyword) => {
    const start = findHeading(prefix, keyword);
    if (start < 0) return [];
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (lines[i].startsWith("## ") || lines[i].startsWith("### ")) {
        end = i;
        break;
      }
    }
    return lines.slice(start + 1, end);
  };
  const rowsUnder = (prefix, keyword) => {
    const rows = [];
    for (const line of sectionLines(prefix, keyword)) {
      if (!line.trim().startsWith("|")) continue;
      const cols = line.split("|").slice(1, -1).map(v => v.trim());
      if (!cols.length || cols[0] === "---") continue;
      rows.push(cols);
    }
    return rows;
  };
  const cardsUnder = (prefix, keyword) => {
    const section = sectionLines(prefix, keyword);
    const cards = [];
    let current = null;
    const flush = () => {
      if (!current) return;
      cards.push(current);
      current = null;
    };
    for (const rawLine of section) {
      const line = rawLine.trim();
      if (/^#{4,5}\s+/.test(line)) {
        flush();
        current = { title: line.replace(/^#{4,5}\s+/, "").trim() };
        continue;
      }
      if (!current) continue;
      const field = line.match(/^>\s*(.+?)::\s*(.*)$/);
      if (field) current[field[1].trim()] = field[2].trim();
    }
    flush();
    return cards;
  };
  const readMealCard = (mealName) => {
    const start = lines.findIndex(line => line.startsWith("#### ") && line.includes(mealName));
    if (start < 0) return { found: false, content: "", kcal: 0, note: "" };
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (lines[i].startsWith("#### ") || lines[i].startsWith("### ") || lines[i].startsWith("## ")) {
        end = i;
        break;
      }
    }
    let content = "";
    let kcal = 0;
    let note = "";
    for (const rawLine of lines.slice(start + 1, end)) {
      const line = rawLine.trim();
      if (line.startsWith("> 实际内容::")) content = line.split("::").slice(1).join("::").trim();
      else if (line.startsWith("> 热量_kcal::")) kcal = toNum(line.split("::").slice(1).join("::"));
      else if (line.startsWith("> 反思::")) note = line.split("::").slice(1).join("::").trim();
    }
    return { found: true, content, kcal, note };
  };
  const readExerciseSection = () => {
    const start = lines.findIndex(line => line.startsWith("## ") && line.includes("运动"));
    if (start < 0) return { fields: {}, rows: [] };
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (lines[i].startsWith("## ")) {
        end = i;
        break;
      }
    }
    const fields = {};
    const rows = [];
    let hasTableHeader = false;
    for (const rawLine of lines.slice(start + 1, end)) {
      const line = rawLine.trim();
      const field = line.match(/^>\s*(.+?)::\s*(.*)$/);
      if (field) {
        fields[field[1].trim()] = field[2].trim();
        continue;
      }
      if (!line.startsWith("|")) continue;
      const cols = line.split("|").slice(1, -1).map(v => v.trim());
      if (!cols.length || cols[0] === "---") continue;
      if (cols[0] === "项目") {
        hasTableHeader = true;
        continue;
      }
      if (!hasTableHeader || cols.length < 6) continue;
      rows.push({
        project: cols[0] || "",
        minutes: cols[1] || "0",
        avgHr: cols[2] || "0",
        intensity: cols[3] || "3",
        met: cols[4] || "",
        note: cols[5] || ""
      });
    }
    return { fields, rows };
  };
  const resolveMet = (project, metValue) => {
    const direct = toNum(metValue);
    if (direct > 0) return direct;
    const name = String(project || "").trim();
    if (!name) return 0;
    if (Object.prototype.hasOwnProperty.call(exerciseMetDefaults, name)) return Number(exerciseMetDefaults[name]) || 0;
    for (const [key, met] of Object.entries(exerciseMetDefaults)) {
      if (name.includes(key)) return Number(met) || 0;
    }
    return 0;
  };
  const calcExerciseKcal = (row, profile) => {
    const minutes = toNum(row.minutes);
    if (minutes <= 0) return 0;
    const met = resolveMet(row.project, row.met);
    if (met <= 0) return 0;
    const base = met * 3.5 * profile.weight / 200 * minutes;
    const avgHr = toNum(row.avgHr);
    const intensityKey = String(Math.max(1, Math.min(5, Math.round(toNum(row.intensity) || 3))));
    const ref = Number(exerciseHrrRef[intensityKey]) || Number(exerciseHrrRef["3"]) || 0.55;
    let factor = 1;
    if (avgHr > 0) {
      const hrMax = Math.max(profile.restHr + 1, 208 - 0.7 * profile.age);
      const hrr = clamp((avgHr - profile.restHr) / Math.max(1, hrMax - profile.restHr), 0, 1);
      factor = clamp(hrr / Math.max(0.1, ref), 0.8, 1.25);
    }
    return base * factor;
  };
  const mealCards = ["早餐", "午餐", "晚餐"].map(readMealCard);
  const hasMealCards = mealCards.some(card => card.found);
  const legacyMealRows = rowsUnder("### ", "主餐").filter(cols => cols.length >= 4 && cols[0] !== "餐次");
  const mealIntake = hasMealCards
    ? mealCards.reduce((acc, card) => acc + card.kcal, 0)
    : legacyMealRows.reduce((acc, cols) => acc + toNum(cols[3]), 0);
  const snackRows = rowsUnder("### ", "加餐").filter(cols => cols.length >= 4 && cols[0] !== "时段");
  const snackCards = cardsUnder("### ", "加餐");
  const hasSnackCards = snackCards.length > 0;
  const fruitRows = rowsUnder("### ", "水果").filter(cols => cols.length >= 4 && cols[0] !== "水果");
  const fruitCards = cardsUnder("### ", "水果");
  const hasFruitCards = fruitCards.length > 0;
  const fruitSummaryCard = fruitCards.find(card => String(card.title || "").includes("水果卡"));
  const summaryRows = rowsUnder("### ", "每日热量总计").filter(cols => cols.length >= 2 && cols[0] !== "指标");
  const snackTotal = hasSnackCards
    ? snackCards.reduce((acc, card) => acc + toNum(card["热量_kcal"]), 0)
    : snackRows.reduce((acc, cols) => acc + toNum(cols[2]), 0);
  const fruitIntake = fruitSummaryCard
    ? toNum(fruitSummaryCard["热量_kcal"])
    : hasFruitCards
    ? fruitCards.reduce((acc, card) => acc + (isYes(card["是否吃了"]) ? toNum(card["热量_kcal"]) : 0), 0)
    : fruitRows.reduce((acc, cols) => acc + (isYes(cols[1]) ? toNum(cols[3]) : 0), 0);
  const supplementIntake = 0;
  const intake = mealIntake + snackTotal + fruitIntake;
  const exercise = readExerciseSection();
  const fields = exercise.fields || {};
  const profile = {
    weight: Math.max(35, toNum(fields["体重_kg"]) || 65),
    age: Math.max(10, toNum(fields["年龄"]) || 26),
    restHr: Math.max(35, toNum(fields["静息心率_bpm"]) || 60)
  };
  const explicitAuto = toNum(fields["运动消耗_kcal_自动"]);
  const manualAdjust = toNum(fields["手动修正_kcal"]);
  const legacyTotal = toNum(fields["运动消耗_kcal"]);
  let sportAuto = 0;
  let computedRows = 0;
  for (const row of exercise.rows || []) {
    const kcal = calcExerciseKcal(row, profile);
    if (kcal <= 0) continue;
    computedRows += 1;
    sportAuto += kcal;
  }
  if (!computedRows) {
    const legacyType = String(fields["运动类型"] || "").trim();
    const legacyMinutes = toNum(fields["运动时长_分钟"]);
    const legacyAvgHr = toNum(fields["平均心率_bpm"]);
    const legacyIntensity = toNum(fields["运动强度_1_5"]) || 3;
    if (legacyType || legacyMinutes > 0) {
      sportAuto = calcExerciseKcal({
        project: legacyType,
        minutes: String(legacyMinutes || 0),
        avgHr: String(legacyAvgHr || 0),
        intensity: String(legacyIntensity || 3),
        met: ""
      }, profile);
      computedRows = sportAuto > 0 ? 1 : 0;
    }
  }
  if (!computedRows && explicitAuto > 0) {
    sportAuto = explicitAuto;
  }
  let sport = sportAuto + manualAdjust;
  if (sport <= 0 && legacyTotal > 0) {
    sport = legacyTotal;
    if (sportAuto <= 0 && manualAdjust === 0) sportAuto = legacyTotal;
  }
  sport = Math.max(0, sport);
  let rest = 1500;
  for (const cols of summaryRows) {
    if (["calorie_rest_kcal", "热量_静息消耗_kcal"].includes(cols[0])) {
      rest = toNum(cols[1]);
      break;
    }
  }
  return {
    mealIntake,
    snackIntake: snackTotal,
    fruitIntake,
    supplementIntake,
    intake,
    rest,
    sport,
    sportAuto,
    sportManualAdjust: manualAdjust,
    net: intake - rest - sport,
  };
};
const rows = [];
let sport = 0, rest = 0;
for (const p of pages) {
  const daily = ((body) => memo("3dcfcbc475393aff:parseDailyCalories", body, () => parseDailyCalories(body)))(await dv.io.load(p.file.path));
  const sval = Number(daily.sport || 0);
  const rval = Number(daily.rest || 0);
  rows.push({ day: p.file.name, sport: sval, rest: rval });
  sport += sval;
  rest += rval;
}
const trainDays = rows.filter(r => r.sport > 0).length;
const dayCount = Math.max(1, rows.length);
const cards = [
  ["本月运动消耗", `${sport.toFixed(0)} kcal`, "训练与活动合计"],
  ["训练天数", `${trainDays} 天`, "有运动记录的天数"],
  ["日均运动消耗", `${(sport / dayCount).toFixed(0)} kcal`, `统计 ${rows.length} 天`],
  ["静息+运动", `${(rest + sport).toFixed(0)} kcal`, "总消耗口径"],
];
const grid = dv.el("div", "", { cls: "dashboard-metric-grid dashboard-calorie-grid" });
grid.setAttribute("style", "display:grid;grid-template-columns:repeat(auto-fit,minmax(176px,1fr));gap:10px;margin:10px 0 12px;");
grid.innerHTML = cards.map(([label, value, meta]) => `
  <div class="dashboard-metric-card dashboard-calorie-card qi-dv-017" style="padding:12px 14px;border-radius:14px;">
    <div class="dashboard-metric-label qi-dv-007" style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;">${label}</div>
    <div class="dashboard-metric-value qi-dv-008" style="margin-top:8px;font-size:28px;font-weight:700;">${value}</div>
    <div class="dashboard-metric-meta qi-dv-009" style="margin-top:6px;font-size:12px;">${meta}</div>
  </div>
`).join("");
const maxSport = Math.max(1, ...rows.map(r => r.sport));
const list = dv.el("div", "", { cls: "finance-bar-list week-finance-bar-list" });
list.innerHTML = rows.map(r => `
  <div class="finance-bar-row">
    <div class="finance-bar-label">${r.day}</div>
    <div class="finance-bar-meta">${r.sport.toFixed(0)} kcal</div>
    <div class="finance-bar-track"><div class="finance-bar-fill" style="width:${(r.sport / maxSport) * 100}%;"></div></div>
  </div>
`).join("");

},
// Block 3
async function(dv, app, memo) {
const y = Number(dv.current().year);
const m = Number(dv.current().month);
const pages = dv.pages('"日记/日记"')
  .where(p => {
    const d = p.file.day;
    return d && Number(d.year) === y && Number(d.month) === m;
  })
  .sort(p => p.file.name, "asc");
const toNum = (value) => {
  const n = Number(String(value ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const isYes = (value) => ["是", "yes", "y", "true", "1"].includes(String(value ?? "").trim().toLowerCase());
const exerciseMetDefaults = {
  "跑步": 8.5,
  "力量训练": 6.0,
  "球类": 8.0,
  "羽毛球": 5.5,
  "骑行": 6.8,
  "游泳": 7.8,
  "步行": 3.5,
  "拉伸": 2.5
};
const exerciseHrrRef = {
  "1": 0.35,
  "2": 0.45,
  "3": 0.55,
  "4": 0.70,
  "5": 0.82
};
const parseDailyCalories = (text) => {
  const lines = text.split(/\r?\n/);
  const findHeading = (prefix, keyword) => lines.findIndex(line => line.startsWith(prefix) && line.includes(keyword));
  const sectionLines = (prefix, keyword) => {
    const start = findHeading(prefix, keyword);
    if (start < 0) return [];
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (lines[i].startsWith("## ") || lines[i].startsWith("### ")) {
        end = i;
        break;
      }
    }
    return lines.slice(start + 1, end);
  };
  const rowsUnder = (prefix, keyword) => {
    const rows = [];
    for (const line of sectionLines(prefix, keyword)) {
      if (!line.trim().startsWith("|")) continue;
      const cols = line.split("|").slice(1, -1).map(v => v.trim());
      if (!cols.length || cols[0] === "---") continue;
      rows.push(cols);
    }
    return rows;
  };
  const cardsUnder = (prefix, keyword) => {
    const section = sectionLines(prefix, keyword);
    const cards = [];
    let current = null;
    const flush = () => {
      if (!current) return;
      cards.push(current);
      current = null;
    };
    for (const rawLine of section) {
      const line = rawLine.trim();
      if (/^#{4,5}\s+/.test(line)) {
        flush();
        current = { title: line.replace(/^#{4,5}\s+/, "").trim() };
        continue;
      }
      if (!current) continue;
      const field = line.match(/^>\s*(.+?)::\s*(.*)$/);
      if (field) current[field[1].trim()] = field[2].trim();
    }
    flush();
    return cards;
  };
  const readMealCard = (mealName) => {
    const start = lines.findIndex(line => line.startsWith("#### ") && line.includes(mealName));
    if (start < 0) return { found: false, content: "", kcal: 0, note: "" };
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (lines[i].startsWith("#### ") || lines[i].startsWith("### ") || lines[i].startsWith("## ")) {
        end = i;
        break;
      }
    }
    let content = "";
    let kcal = 0;
    let note = "";
    for (const rawLine of lines.slice(start + 1, end)) {
      const line = rawLine.trim();
      if (line.startsWith("> 实际内容::")) content = line.split("::").slice(1).join("::").trim();
      else if (line.startsWith("> 热量_kcal::")) kcal = toNum(line.split("::").slice(1).join("::"));
      else if (line.startsWith("> 反思::")) note = line.split("::").slice(1).join("::").trim();
    }
    return { found: true, content, kcal, note };
  };
  const readExerciseSection = () => {
    const start = lines.findIndex(line => line.startsWith("## ") && line.includes("运动"));
    if (start < 0) return { fields: {}, rows: [] };
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (lines[i].startsWith("## ")) {
        end = i;
        break;
      }
    }
    const fields = {};
    const rows = [];
    let hasTableHeader = false;
    for (const rawLine of lines.slice(start + 1, end)) {
      const line = rawLine.trim();
      const field = line.match(/^>\s*(.+?)::\s*(.*)$/);
      if (field) {
        fields[field[1].trim()] = field[2].trim();
        continue;
      }
      if (!line.startsWith("|")) continue;
      const cols = line.split("|").slice(1, -1).map(v => v.trim());
      if (!cols.length || cols[0] === "---") continue;
      if (cols[0] === "项目") {
        hasTableHeader = true;
        continue;
      }
      if (!hasTableHeader || cols.length < 6) continue;
      rows.push({
        project: cols[0] || "",
        minutes: cols[1] || "0",
        avgHr: cols[2] || "0",
        intensity: cols[3] || "3",
        met: cols[4] || "",
        note: cols[5] || ""
      });
    }
    return { fields, rows };
  };
  const resolveMet = (project, metValue) => {
    const direct = toNum(metValue);
    if (direct > 0) return direct;
    const name = String(project || "").trim();
    if (!name) return 0;
    if (Object.prototype.hasOwnProperty.call(exerciseMetDefaults, name)) return Number(exerciseMetDefaults[name]) || 0;
    for (const [key, met] of Object.entries(exerciseMetDefaults)) {
      if (name.includes(key)) return Number(met) || 0;
    }
    return 0;
  };
  const calcExerciseKcal = (row, profile) => {
    const minutes = toNum(row.minutes);
    if (minutes <= 0) return 0;
    const met = resolveMet(row.project, row.met);
    if (met <= 0) return 0;
    const base = met * 3.5 * profile.weight / 200 * minutes;
    const avgHr = toNum(row.avgHr);
    const intensityKey = String(Math.max(1, Math.min(5, Math.round(toNum(row.intensity) || 3))));
    const ref = Number(exerciseHrrRef[intensityKey]) || Number(exerciseHrrRef["3"]) || 0.55;
    let factor = 1;
    if (avgHr > 0) {
      const hrMax = Math.max(profile.restHr + 1, 208 - 0.7 * profile.age);
      const hrr = clamp((avgHr - profile.restHr) / Math.max(1, hrMax - profile.restHr), 0, 1);
      factor = clamp(hrr / Math.max(0.1, ref), 0.8, 1.25);
    }
    return base * factor;
  };
  const mealCards = ["早餐", "午餐", "晚餐"].map(readMealCard);
  const hasMealCards = mealCards.some(card => card.found);
  const legacyMealRows = rowsUnder("### ", "主餐").filter(cols => cols.length >= 4 && cols[0] !== "餐次");
  const mealIntake = hasMealCards
    ? mealCards.reduce((acc, card) => acc + card.kcal, 0)
    : legacyMealRows.reduce((acc, cols) => acc + toNum(cols[3]), 0);
  const snackRows = rowsUnder("### ", "加餐").filter(cols => cols.length >= 4 && cols[0] !== "时段");
  const snackCards = cardsUnder("### ", "加餐");
  const hasSnackCards = snackCards.length > 0;
  const fruitRows = rowsUnder("### ", "水果").filter(cols => cols.length >= 4 && cols[0] !== "水果");
  const fruitCards = cardsUnder("### ", "水果");
  const hasFruitCards = fruitCards.length > 0;
  const fruitSummaryCard = fruitCards.find(card => String(card.title || "").includes("水果卡"));
  const summaryRows = rowsUnder("### ", "每日热量总计").filter(cols => cols.length >= 2 && cols[0] !== "指标");
  const snackTotal = hasSnackCards
    ? snackCards.reduce((acc, card) => acc + toNum(card["热量_kcal"]), 0)
    : snackRows.reduce((acc, cols) => acc + toNum(cols[2]), 0);
  const fruitIntake = fruitSummaryCard
    ? toNum(fruitSummaryCard["热量_kcal"])
    : hasFruitCards
    ? fruitCards.reduce((acc, card) => acc + (isYes(card["是否吃了"]) ? toNum(card["热量_kcal"]) : 0), 0)
    : fruitRows.reduce((acc, cols) => acc + (isYes(cols[1]) ? toNum(cols[3]) : 0), 0);
  const supplementIntake = 0;
  const intake = mealIntake + snackTotal + fruitIntake;
  const exercise = readExerciseSection();
  const fields = exercise.fields || {};
  const profile = {
    weight: Math.max(35, toNum(fields["体重_kg"]) || 65),
    age: Math.max(10, toNum(fields["年龄"]) || 26),
    restHr: Math.max(35, toNum(fields["静息心率_bpm"]) || 60)
  };
  const explicitAuto = toNum(fields["运动消耗_kcal_自动"]);
  const manualAdjust = toNum(fields["手动修正_kcal"]);
  const legacyTotal = toNum(fields["运动消耗_kcal"]);
  let sportAuto = 0;
  let computedRows = 0;
  for (const row of exercise.rows || []) {
    const kcal = calcExerciseKcal(row, profile);
    if (kcal <= 0) continue;
    computedRows += 1;
    sportAuto += kcal;
  }
  if (!computedRows) {
    const legacyType = String(fields["运动类型"] || "").trim();
    const legacyMinutes = toNum(fields["运动时长_分钟"]);
    const legacyAvgHr = toNum(fields["平均心率_bpm"]);
    const legacyIntensity = toNum(fields["运动强度_1_5"]) || 3;
    if (legacyType || legacyMinutes > 0) {
      sportAuto = calcExerciseKcal({
        project: legacyType,
        minutes: String(legacyMinutes || 0),
        avgHr: String(legacyAvgHr || 0),
        intensity: String(legacyIntensity || 3),
        met: ""
      }, profile);
      computedRows = sportAuto > 0 ? 1 : 0;
    }
  }
  if (!computedRows && explicitAuto > 0) {
    sportAuto = explicitAuto;
  }
  let sport = sportAuto + manualAdjust;
  if (sport <= 0 && legacyTotal > 0) {
    sport = legacyTotal;
    if (sportAuto <= 0 && manualAdjust === 0) sportAuto = legacyTotal;
  }
  sport = Math.max(0, sport);
  let rest = 1500;
  for (const cols of summaryRows) {
    if (["calorie_rest_kcal", "热量_静息消耗_kcal"].includes(cols[0])) {
      rest = toNum(cols[1]);
      break;
    }
  }
  return {
    mealIntake,
    snackIntake: snackTotal,
    fruitIntake,
    supplementIntake,
    intake,
    rest,
    sport,
    sportAuto,
    sportManualAdjust: manualAdjust,
    net: intake - rest - sport,
  };
};
const rows = [];
let meal = 0, snack = 0, fruit = 0, intake = 0, net = 0;
for (const p of pages) {
  const daily = ((body) => memo("3dcfcbc475393aff:parseDailyCalories", body, () => parseDailyCalories(body)))(await dv.io.load(p.file.path));
  rows.push({ day: p.file.name, intake: Number(daily.intake || 0) });
  meal += Number(daily.mealIntake || 0);
  snack += Number(daily.snackIntake || 0);
  fruit += Number(daily.fruitIntake || 0);
  intake += Number(daily.intake || 0);
  net += Number(daily.net || 0);
}
const dayCount = Math.max(1, rows.length);
const cards = [
  ["本月总摄入", `${intake.toFixed(0)} kcal`, "主餐 + 加餐 + 水果"],
  ["主餐摄入", `${meal.toFixed(0)} kcal`, "三餐合计"],
  ["加餐摄入", `${snack.toFixed(0)} kcal`, "附加摄入"],
  ["水果摄入", `${fruit.toFixed(0)} kcal`, "水果合计"],
  ["日均摄入", `${(intake / dayCount).toFixed(0)} kcal`, `统计 ${rows.length} 天`],
  ["本月净热量", `${net.toFixed(0)} kcal`, net <= 0 ? "整体偏赤字" : "整体偏盈余"],
];
const grid = dv.el("div", "", { cls: "dashboard-metric-grid dashboard-calorie-grid" });
grid.setAttribute("style", "display:grid;grid-template-columns:repeat(auto-fit,minmax(176px,1fr));gap:10px;margin:10px 0 12px;");
grid.innerHTML = cards.map(([label, value, meta]) => `
  <div class="dashboard-metric-card dashboard-calorie-card qi-dv-017" style="padding:12px 14px;border-radius:14px;">
    <div class="dashboard-metric-label qi-dv-007" style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;">${label}</div>
    <div class="dashboard-metric-value qi-dv-008" style="margin-top:8px;font-size:28px;font-weight:700;">${value}</div>
    <div class="dashboard-metric-meta qi-dv-009" style="margin-top:6px;font-size:12px;">${meta}</div>
  </div>
`).join("");
const maxIntake = Math.max(1, ...rows.map(r => r.intake));
const list = dv.el("div", "", { cls: "finance-bar-list week-finance-bar-list" });
list.innerHTML = rows.map(r => `
  <div class="finance-bar-row">
    <div class="finance-bar-label">${r.day}</div>
    <div class="finance-bar-meta">${r.intake.toFixed(0)} kcal</div>
    <div class="finance-bar-track"><div class="finance-bar-fill" style="width:${(r.intake / maxIntake) * 100}%;"></div></div>
  </div>
`).join("");

},
// Block 4
async function(dv, app, memo) {
const current = dv.current();
const year = Number(current.year);
const month = Number(current.month);
const monthKey = `${year}-${String(month).padStart(2, "0")}`;
const dailyPages = dv.pages('"日记/日记"')
  .where(p => {
    const d = p.file.day;
    return d && Number(d.year) === year && Number(d.month) === month;
  })
  .sort(p => p.file.name, "asc");
const labels = ["早餐", "午餐", "晚餐", "聚餐", "旅行", "购物", "补剂保健品", "医疗", "AI工具使用", "其他"];
const totals = Object.fromEntries(labels.map(v => [v, 0]));
const merchants = {};
const parseFinance = async (page) => {
  const text = await dv.io.load(page.file.path);
  const rows = text.split(/\r?\n/);
  const overviewStart = rows.findIndex(line => line.trim() === "<!-- FINANCE_OVERVIEW_START -->");
  const overviewEnd = rows.findIndex((line, idx) => idx > overviewStart && line.trim() === "<!-- FINANCE_OVERVIEW_END -->");
  if (overviewStart < 0 || overviewEnd < 0) return;
  for (const line of rows.slice(overviewStart + 1, overviewEnd)) {
    if (!line.trim().startsWith("|")) continue;
    const cols = line.split("|").slice(1, -1).map(v => v.trim());
    if (cols.length >= 5 && labels.includes(cols[0])) totals[cols[0]] += Number(cols[3] || 0);
  }
  const detailStart = rows.findIndex(line => line.trim() === "<!-- FINANCE_DETAIL_START -->");
  const detailEnd = rows.findIndex((line, idx) => idx > detailStart && line.trim() === "<!-- FINANCE_DETAIL_END -->");
  if (detailStart >= 0 && detailEnd > detailStart) {
    const lines = rows.slice(detailStart + 1, detailEnd);
    for (const line of lines) {
      if (!line.trim().startsWith("|")) continue;
      const cols = line.split("|").slice(1, -1).map(v => v.trim());
      if (cols.length >= 7 && cols[4] === "expense") {
        const merchant = cols[2] || "未知对象";
        merchants[merchant] = (merchants[merchant] || 0) + Number(cols[5] || 0);
      }
    }
  }
};
for (const page of dailyPages) await parseFinance(page);
const catRows = labels.filter(label => totals[label] > 0);
const maxCat = Math.max(1, ...catRows.map(label => totals[label]));
dv.table(
  ["分类", "金额(元)", "条形"],
  catRows.length ? catRows.map(label => [
    label,
    totals[label].toFixed(2),
    `<div class="qi-dv-043" style="height:10px;border-radius:999px;overflow:hidden;"><div class="qi-dv-044" style="width:${(totals[label] / maxCat) * 100}%;height:10px;"></div></div>`
  ]) : [["暂无", "0.00", ""]]
);
const spendByDay = [];
for (const p of dailyPages) {
  const text = await dv.io.load(p.file.path);
  let expense = 0;
  const rows = text.split(/\r?\n/);
  const overviewStart = rows.findIndex(line => line.trim() === "<!-- FINANCE_OVERVIEW_START -->");
  const overviewEnd = rows.findIndex((line, idx) => idx > overviewStart && line.trim() === "<!-- FINANCE_OVERVIEW_END -->");
  const overview = overviewStart >= 0 && overviewEnd > overviewStart ? rows.slice(overviewStart + 1, overviewEnd) : [];
  for (const line of overview) {
    if (line.includes("**") && line.includes("元")) {
      const nums = [...line.matchAll(/\*\*([0-9.]+)\s*元\*\*/g)].map(m => Number(m[1] || 0));
      expense = nums[0] ?? 0;
      break;
    }
  }
  spendByDay.push([p.file.link, expense]);
}
spendByDay.sort((a, b) => b[1] - a[1]);
const topSpendByDay = spendByDay.slice(0, 5);
dv.header(4, "高消费日期");
dv.table(["日期", "支出(元)"], topSpendByDay.length ? topSpendByDay.map(r => [r[0], r[1].toFixed(2)]) : [["暂无", "0.00"]]);
const topMerchants = Object.entries(merchants).sort((a, b) => b[1] - a[1]).slice(0, 8);
dv.header(4, "高频 / 高额交易对象");
dv.table(["对象", "金额(元)"], topMerchants.length ? topMerchants.map(([k, v]) => [k, v.toFixed(2)]) : [["暂无", "0.00"]]);

},
// Block 5
async function(dv, app, memo) {
const current = dv.current();
const year = Number(current.year);
const month = Number(current.month);
const pages = dv.pages('"日记/日记"')
  .where(p => {
    const d = p.file.day;
    return d && Number(d.year) === year && Number(d.month) === month;
  })
  .sort(p => p.file.name, "asc");
const manualStatsLabels = ["饮食/早餐", "饮食/午餐", "饮食/晚餐", "饮食/水果", "饮食/补剂", "技能/AI工具", "技能/摄影消耗", "技能/运动消耗", "其他/旅游", "其他/日常购物", "其他/娱乐"];
const parseManualStats = (text) => {
  const totals = Object.fromEntries(manualStatsLabels.map(v => [v, 0]));
  const notes = Object.fromEntries(manualStatsLabels.map(v => [v, []]));
  const lines = text.split(/\r?\n/);
  const spendStart = lines.findIndex(line => line.startsWith("## ") && line.includes("开销"));
  if (spendStart < 0) return { totals, notes };
  const statsStart = lines.findIndex((line, idx) => idx > spendStart && line.startsWith("### ") && line.includes("手动分类统计（不计入总流水）"));
  if (statsStart < 0) return { totals, notes };
  let statsEnd = lines.length;
  for (let i = statsStart + 1; i < lines.length; i++) {
    if (lines[i].startsWith("### ") || lines[i].startsWith("## ")) {
      statsEnd = i;
      break;
    }
  }
  const section = lines.slice(statsStart + 1, statsEnd);
  let current = "";
  for (const line of section) {
    const trimmed = line.trim();
    if (trimmed.startsWith("##### ")) {
      current = trimmed.replace(/^#####\s+(?:\d+(?:\.\d+)*\s+)?/, "").trim();
      continue;
    }
    if (trimmed.startsWith("> 金额::") && Object.prototype.hasOwnProperty.call(totals, current)) {
      totals[current] += Number(trimmed.split("::").slice(1).join("::").trim() || 0);
      continue;
    }
    if (trimmed.startsWith("> 备注::") && Object.prototype.hasOwnProperty.call(notes, current)) {
      const note = trimmed.split("::").slice(1).join("::").trim();
      if (note) notes[current].push(note);
      continue;
    }
    if (!trimmed.startsWith("|")) continue;
    const cols = trimmed.split("|").slice(1, -1).map(v => v.trim());
    if (cols.length < 3 || cols[0] === "分类" || cols[0] === "---") continue;
    if (!Object.prototype.hasOwnProperty.call(totals, cols[0])) continue;
    totals[cols[0]] += Number(cols[1] || 0);
    if ((cols[2] || "").trim()) notes[cols[0]].push(cols[2].trim());
  }
  return { totals, notes };
};
const totals = Object.fromEntries(manualStatsLabels.map(v => [v, 0]));
const byWeek = {};
let hasManualRecord = false;
for (const p of pages) {
  const parsed = ((body) => memo("manualStats:numbered-headings-v2", body, () => parseManualStats(body)))(await dv.io.load(p.file.path));
  const wk = `W${String(p.week ?? "").padStart(2, "0")}`;
  if (!byWeek[wk]) byWeek[wk] = 0;
  for (const label of manualStatsLabels) {
    const amount = Number(parsed.totals[label] || 0);
    if (amount !== 0 || parsed.notes[label].length) hasManualRecord = true;
    totals[label] += amount;
    byWeek[wk] += amount;
  }
}
if (!hasManualRecord) {
  dv.paragraph("未记录手动分类");
  return;
}
const rows = manualStatsLabels.filter(label => totals[label] !== 0);
const maxVal = Math.max(1, ...rows.map(label => totals[label]));
dv.table(["分类", "金额(元)", "条形"], rows.length ? rows.map(label => [
  label,
  totals[label].toFixed(2),
  `<div class="qi-dv-035" style="height:10px;border-radius:999px;overflow:hidden;"><div class="qi-dv-036" style="width:${(totals[label] / maxVal) * 100}%;height:10px;"></div></div>`
]) : [["暂无", "0.00", ""]]);
const weekRows = Object.entries(byWeek).sort((a, b) => a[0].localeCompare(b[0]));
const weekMax = Math.max(1, ...weekRows.map(([,v]) => v));
dv.header(4, "按周对比");
dv.table(["周次", "金额(元)", "条形"], weekRows.length ? weekRows.map(([k, v]) => [k, v.toFixed(2), `<div class="qi-dv-045" style="height:10px;border-radius:999px;overflow:hidden;"><div class="qi-dv-046" style="width:${(v / weekMax) * 100}%;height:10px;"></div></div>`]) : [["暂无", "0.00", ""]]);

},
// Block 6
async function(dv, app, memo) {
const current = dv.current();
const year = Number(current.year);
const month = Number(current.month);
const monthKey = `${year}-${String(month).padStart(2, "0")}`;
const dailyPages = dv.pages('"日记/日记"')
  .where(p => {
    const d = p.file.day;
    return d && Number(d.year) === year && Number(d.month) === month;
  })
  .sort(p => p.file.name, "asc");
const rows = dailyPages.array();
const parseFinance = async (page) => {
  const text = await dv.io.load(page.file.path);
  const out = {expense: 0, income: 0, effective: 0, largeCount: 0, largeAmount: 0};
  const sliceBetween = (startMark, endMark) => {
    const rows = text.split(/\r?\n/);
    const start = rows.findIndex(line => line.trim() === startMark);
    if (start < 0) return "";
    const end = rows.findIndex((line, idx) => idx > start && line.trim() === endMark);
    if (end < 0) return "";
    return rows.slice(start + 1, end).join("\n");
  };
  for (const line of sliceBetween("<!-- FINANCE_OVERVIEW_START -->", "<!-- FINANCE_OVERVIEW_END -->").split(/\r?\n/)) {
    if (line.trim().startsWith("|")) {
      const cols = line.split("|").slice(1, -1).map(v => v.trim());
      if (cols.length >= 5 && cols[0] && cols[0] !== "分类" && cols[0] !== "---") out.effective += Number(cols[3] || 0);
    }
  }
  for (const line of sliceBetween("<!-- FINANCE_DETAIL_START -->", "<!-- FINANCE_DETAIL_END -->").split(/\r?\n/)) {
    if (!line.trim().startsWith("|")) continue;
    const cols = line.split("|").slice(1, -1).map(v => v.trim());
    if (cols.length >= 7 && cols[4] !== "收支" && cols[4] !== "---" && cols[4] !== "-") {
      if (cols[4] === "expense") out.expense += Number(cols[5] || 0);
      if (cols[4] === "income") out.income += Number(cols[5] || 0);
    }
  }
  for (const line of sliceBetween("<!-- FINANCE_LARGE_START -->", "<!-- FINANCE_LARGE_END -->").split(/\r?\n/)) {
    if (!line.trim().startsWith("|")) continue;
    const cols = line.split("|").slice(1, -1).map(v => v.trim());
    if (cols.length >= 7 && cols[4] !== "金额" && cols[4] !== "---" && cols[4] !== "0.00") {
      out.largeCount += 1;
      out.largeAmount += Number(cols[4] || 0);
    }
  }
  return out;
};
let expense = 0, income = 0, effective = 0, largeCount = 0, largeTotal = 0;
for (const page of rows) {
  const daily = await parseFinance(page);
  expense += daily.expense;
  income += daily.income;
  effective += daily.effective;
  largeCount += daily.largeCount;
  largeTotal += daily.largeAmount;
}
const net = expense - income;
const budget = Number(current.month_budget ?? 0);
const reviewPending = rows.filter(p => String(p.finance_review_status ?? "pending") !== "done").length;
const unclassified = rows.reduce((acc, p) => acc + Number(p.finance_unclassified_count ?? 0), 0);
const largePending = rows.reduce((acc, p) => acc + Number(p.finance_large_unreviewed_count ?? 0), 0);
const days = rows.length || 1;
const cards = [
  ["总支出", `¥${expense.toFixed(2)}`, "本月全部支出"],
  ["总收入", `¥${income.toFixed(2)}`, "本月全部收入"],
  ["净流出", `¥${net.toFixed(2)}`, "支出 - 收入"],
  ["日均支出", `¥${(expense / days).toFixed(2)}`, "按有记录天数"],
  ["预算差额", `¥${(effective - budget).toFixed(2)}`, "正数表示超支"],
  ["待核对天数", `${reviewPending} 天`, "仍有财务复核任务"],
  ["未分类交易", `${unclassified} 笔`, "等待归类"],
  ["大额待备注", `${largePending} 笔`, "建议补说明"],
  ["大额支出笔数", `${largeCount} 笔`, `累计 ¥${largeTotal.toFixed(2)}`]
];
const grid = dv.el("div", "", { cls: "dashboard-metric-grid" });
grid.setAttribute("style", "display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin:12px 0 16px;");
grid.innerHTML = cards.map(([label, value, meta]) => {
  let html = '<div class="dashboard-metric-card qi-dv-037" style="padding:14px 16px;border-radius:14px;">';
  html += '<div class="dashboard-metric-label qi-dv-038" style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;">' + label + '</div>';
  html += '<div class="dashboard-metric-value qi-dv-039" style="margin-top:8px;font-size:28px;font-weight:700;">' + value + '</div>';
  html += '<div class="dashboard-metric-meta qi-dv-040" style="margin-top:6px;font-size:12px;">' + meta + '</div>';
  html += '</div>';
  return html;
}).join("");

},
// Block 7
async function(dv, app, memo) {
const current = dv.current();
const year = Number(current.year);
const month = Number(current.month);
const pages = dv.pages('"日记/日记"')
  .where(p => {
    const d = p.file.day;
    return d && Number(d.year) === year && Number(d.month) === month;
  })
  .sort(p => p.file.name, "asc");
const weekAgg = {};
const weekCat = {};
for (const p of pages) {
  const d = p.file.day;
  if (!d) continue;
  const w = `${d.weekYear}-W${String(d.weekNumber).padStart(2, "0")}`;
  if (!weekAgg[w]) weekAgg[w] = {count: 0, amount: 0};
  const text = await dv.io.load(p.file.path);
  const rows = text.split(/\r?\n/);
  const largeStart = rows.findIndex(line => line.trim() === "<!-- FINANCE_LARGE_START -->");
  const largeEnd = rows.findIndex((line, idx) => idx > largeStart && line.trim() === "<!-- FINANCE_LARGE_END -->");
  const largeBlock = largeStart >= 0 && largeEnd > largeStart ? rows.slice(largeStart + 1, largeEnd).join("\n") : "";
  const hit = largeBlock.match(/\*\*(\d+)\*\*.*?\*\*([0-9.]+) 元\*\*/);
  if (hit) {
    weekAgg[w].count += Number(hit[1] || 0);
    weekAgg[w].amount += Number(hit[2] || 0);
  }
  if (!weekCat[w]) weekCat[w] = {};
  let inCat = false;
  for (const line of largeBlock.split(/\r?\n/)) {
    if (line.startsWith("### 大额支出分类统计（自动）")) { inCat = true; continue; }
    if (inCat && (line.startsWith("### ") || line.startsWith("## "))) { inCat = false; }
    if (!inCat) continue;
    if (!line.trim().startsWith("|")) continue;
    const cols = line.split("|").slice(1, -1).map(v => v.trim());
    if (cols.length < 3 || cols[0] === "分类" || cols[0] === "---" || cols[0] === "暂无") continue;
    const cat = cols[0];
    const cnt = Number(cols[1] || 0);
    const amt = Number(cols[2] || 0);
    if (!weekCat[w][cat]) weekCat[w][cat] = {count: 0, amount: 0};
    weekCat[w][cat].count += cnt;
    weekCat[w][cat].amount += amt;
  }
}
const weekRows = Object.entries(weekAgg).sort((a,b) => a[0].localeCompare(b[0]));
const maxCnt = Math.max(1, ...weekRows.map(([,v]) => v.count));
dv.table(["周次", "大额次数", "大额金额(元)", "次数条形"], weekRows.length ? weekRows.map(([k,v]) => [k, String(v.count), v.amount.toFixed(2), `<div class="qi-dv-047" style="height:10px;border-radius:999px;overflow:hidden;"><div class="qi-dv-042" style="width:${(v.count / maxCnt) * 100}%;height:10px;"></div></div>`]) : [["暂无", "0", "0.00", ""]]);
const dist = [];
for (const wk of Object.keys(weekCat).sort()) {
  for (const [cat, v] of Object.entries(weekCat[wk]).sort((a,b) => b[1].count - a[1].count || b[1].amount - a[1].amount)) {
    dist.push([wk, cat, String(v.count), v.amount.toFixed(2), `<div class="qi-dv-047" style="height:10px;border-radius:999px;overflow:hidden;"><div class="qi-dv-048" style="width:${(v.count / maxCnt) * 100}%;height:10px;"></div></div>`]);
  }
}
dv.header(4, "按分类周内分布（次数为主）");
dv.table(["周次", "分类", "次数", "金额(元)", "次数条形"], dist.length ? dist : [["暂无", "", "0", "0.00", ""]]);

},
// Block 8
async function(dv, app, memo) {
const y = Number(dv.current().year);
const m = Number(dv.current().month);
const pages = dv.pages('"日记/日记"')
  .where(p => {
    const d = p.file.day;
    return d && Number(d.year) === y && Number(d.month) === m;
  })
  .sort(p => p.file.name, "asc");
const statusAgg = {};
let total = 0, scoreSum = 0, scored = 0;
for (const p of pages) {
  const text = await dv.io.load(p.file.path);
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const sm = line.match(/^>\s*阅读状态::\s*(.*)$/);
    if (sm) {
      const st = String(sm[1] || "待看").trim() || "待看";
      statusAgg[st] = (statusAgg[st] || 0) + 1;
      total += 1;
    }
    const pm = line.match(/^>\s*评分\(1-5\)::\s*([0-9.]+)/);
    if (pm) {
      const sc = Number(pm[1] || 0);
      if (sc > 0) {
        scoreSum += sc;
        scored += 1;
      }
    }
  }
}
const avg = scored ? (scoreSum / scored).toFixed(1) : "0.0";
const cards = [
  ["阅读条目", String(total), "书籍 + 资讯"],
  ["已评分条目", String(scored), "评分>0 视为有效"],
  ["平均评分", avg, "1~5 分制"]
];
const grid = dv.el("div", "", { cls: "reading-card-grid" });
grid.innerHTML = cards.map(([label, value, meta], idx) => `
  <div class="reading-card ${idx === 0 ? "reading-card-book" : "reading-card-news"}">
    <div class="reading-card-title">${label}</div>
    <div class="reading-card-main">${value}</div>
    <div class="reading-card-meta">${meta}</div>
  </div>
`).join("");
const maxStatus = Math.max(1, ...Object.values(statusAgg));
const list = dv.el("div", "", { cls: "finance-bar-list week-reading-bar-list" });
list.innerHTML = Object.entries(statusAgg).sort((a, b) => b[1] - a[1]).map(([st, cnt]) => `
  <div class="finance-bar-row">
    <div class="finance-bar-label">${st}</div>
    <div class="finance-bar-meta">${cnt} 条</div>
    <div class="finance-bar-track"><div class="finance-bar-fill" style="width:${(cnt / maxStatus) * 100}%;"></div></div>
  </div>
`).join("");

},
// Block 9
async function(dv, app, memo) {
const current = dv.current();
const year = Number(current.year);
const month = Number(current.month);
const dailyPages = dv.pages('"日记/日记"')
  .where(p => {
    const d = p.file.day;
    return d && Number(d.year) === year && Number(d.month) === month;
  })
  .sort(p => p.file.name, "asc");
const seen = new Map();
for (const page of dailyPages) {
  const d = page.file.day;
  const key = `${d.weekYear}-W${String(d.weekNumber).padStart(2, "0")}`;
  seen.set(key, key);
}
const rows = [];
for (const key of [...seen.keys()].sort()) {
  const page = dv.page(`日记/周记/${key}`);
  let review = "每周复盘未填写";
  if (page) {
    const text = await dv.io.load(page.file.path);
    const m = text.match(/## 7 周复盘([\s\S]*?)(?:\n## |$)/u);
    if (m && m[1].trim()) review = m[1].trim().replace(/\n+/g, " ").slice(0, 120);
  }
  rows.push([`[[${key}]]`, review]);
}
dv.table(["周记", "摘要"], rows.length ? rows : [["暂无", ""]]);
const curPath = dv.current()?.file?.path || "";
const curRaw = curPath ? await dv.io.load(curPath) : "";
if (!/"memos"/.test(curRaw)) {
  dv.header(4, "本月随心记统计");
  await dv.view("scripts/diary-period", {kind: "monthly", section: "memos"});
}

},
// Block 10
async function(dv, app, memo) {
const current = dv.current();
const year = Number(current.year);
const month = Number(current.month);
const pages = dv.pages('"日记/日记"')
  .where(p => {
    const d = p.file.day;
    return d && Number(d.year) === year && Number(d.month) === month;
  })
  .sort(p => p.file.name, "asc");
const eventMap = {};
for (const p of pages) {
  const text = await dv.io.load(p.file.path);
  const matches = text.match(/EVT-[A-Za-z0-9_-]+/g) || [];
  for (const id of matches) eventMap[id] = (eventMap[id] || 0) + 1;
}
const bookPath = "日记/财务分析/05_事件账本/大件开销事件账本.md";
const book = await dv.io.load(bookPath);
const meta = {};
for (const line of (book || "").split(/\r?\n/)) {
  if (!line.trim().startsWith("|")) continue;
  const cols = line.split("|").slice(1, -1).map(v => v.trim());
  if (cols.length >= 8 && cols[0] !== "event_id") meta[cols[0]] = {name: cols[1], budget: cols[4], actual: cols[5], status: cols[6]};
}
const rows = Object.keys(eventMap).sort().map(id => [id, meta[id]?.name || id, meta[id]?.budget || "0", meta[id]?.actual || "0", meta[id]?.status || "进行中", String(eventMap[id])]);
dv.table(["事件ID", "事件名", "预算", "实际", "状态", "本月提及天数"], rows.length ? rows : [["暂无", "", "", "", "", "0"]]);

}
];
