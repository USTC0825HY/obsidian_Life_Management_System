// Shared weekly renderers, indexed by the template calls.
return [
// Block 0
async function(dv, app, memo) {
const year = Number(dv.current().year);
const week = Number(dv.current().week);
const pages = dv.pages('"日记/日记"')
  .where(p => Number(p.week_year ?? p.year) === year && Number(p.week) === week)
  .sort(p => p.file.name, "asc");
let done = 0;
let todo = 0;
const rows = [];
for (const p of pages) {
  const tasks = (p.file.tasks || []).filter(t => (t.text || "").includes("#work"));
  for (const t of tasks) {
    if (t.completed) done += 1;
    else todo += 1;
    rows.push([p.file.link, t.completed ? "已完成" : "未完成", (t.text || "").replace("#work", "").trim()]);
  }
}
dv.paragraph(`本周 #work：已完成 **${done}**，未完成 **${todo}**`);
dv.table(["日期", "状态", "任务"], rows.length ? rows : [["暂无", "-", "本周未记录 #work 任务"]]);

},
// Block 1
async function(dv, app, memo) {
const year = Number(dv.current().year);
const week = Number(dv.current().week);
const pages = dv.pages('"日记/日记"')
  .where(p => Number(p.week_year ?? p.year) === year && Number(p.week) === week)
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
  const status = active ? `进行中：${active.period}` : (effectiveRows.length ? "已收工" : "待打卡");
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
const cards = [
  ["本周总工时", formatWorkMinutes(totalMinutes), "闭合时段累计"],
  ["记录天数", String(recordDays), "至少有 1 条工时记录的日期"],
  ["平均每日工时", formatWorkMinutes(avg), recordDays ? "按有记录天数计算" : "暂无记录"],
  ["总时段数", String(segmentCount), "含进行中与已闭合时段"]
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
const pages = dv.pages('"日记/日记"')
  .where(p => Number(p.week_year ?? p.year) == dv.current().year && String(p.week).padStart(2, "0") == String(dv.current().week).padStart(2, "0"))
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
const sliceBetween = (text, startMark, endMark) => {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex(line => line.trim() === startMark);
  if (start < 0) return "";
  const end = lines.findIndex((line, idx) => idx > start && line.trim() === endMark);
  if (end < 0) return "";
  return lines.slice(start + 1, end).join("\n");
};
const parseDailyExpense = (text) => {
  let expense = 0;
  for (const line of sliceBetween(text, "<!-- FINANCE_DETAIL_START -->", "<!-- FINANCE_DETAIL_END -->").split(/\r?\n/)) {
    if (!line.trim().startsWith("|")) continue;
    const cols = line.split("|").slice(1, -1).map(v => v.trim());
    if (cols.length < 7 || cols[4] === "收支" || cols[4] === "---" || cols[4] === "-") continue;
    if (cols[4] === "expense") expense += Number(cols[5] || 0);
  }
  return expense;
};
const rows = [];
let sumI = 0, sumR = 0, sumS = 0, sumN = 0;
for (const p of pages) {
  const text = await dv.io.load(p.file.path);
  const m = ((body) => memo("3dcfcbc475393aff:parseDailyCalories", body, () => parseDailyCalories(body)))(text);
  const burn = Number(m.rest || 0) + Number(m.sport || 0);
  rows.push({
    dayText: p.file.name,
    dayLink: p.file.link,
    intake: Number(m.intake || 0),
    rest: Number(m.rest || 0),
    sport: Number(m.sport || 0),
    burn,
    net: Number(m.net || 0),
    expense: parseDailyExpense(text),
  });
  sumI += m.intake; sumR += m.rest; sumS += m.sport; sumN += m.net;
}
const dayCount = Math.max(1, rows.length);
const cards = [
  ["本周总摄入", `${sumI.toFixed(0)} kcal`, "饮食总摄入"],
  ["本周静息消耗", `${sumR.toFixed(0)} kcal`, "每日静息合计"],
  ["本周运动消耗", `${sumS.toFixed(0)} kcal`, "训练与活动合计"],
  ["本周净热量", `${sumN.toFixed(0)} kcal`, sumN <= 0 ? "整体偏赤字" : "整体偏盈余"],
  ["日均摄入", `${(sumI / dayCount).toFixed(0)} kcal`, `统计 ${rows.length} 天`],
  ["日均运动", `${(sumS / dayCount).toFixed(0)} kcal`, `统计 ${rows.length} 天`]
];
const grid = dv.el("div", "", { cls: "dashboard-metric-grid dashboard-calorie-grid" });
grid.setAttribute("style", "display:grid;grid-template-columns:repeat(auto-fit,minmax(176px,1fr));gap:10px;margin:10px 0 14px;");
grid.innerHTML = cards.map(([label, value, meta]) => {
  let html = '<div class="dashboard-metric-card dashboard-calorie-card qi-dv-017" style="padding:12px 14px;border-radius:14px;">';
  html += '<div class="dashboard-metric-label qi-dv-007" style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;">' + label + '</div>';
  html += '<div class="dashboard-metric-value qi-dv-008" style="margin-top:8px;font-size:28px;font-weight:700;">' + value + '</div>';
  html += '<div class="dashboard-metric-meta qi-dv-009" style="margin-top:6px;font-size:12px;">' + meta + '</div>';
  html += '</div>';
  return html;
}).join("");
const maxExpense = Math.max(1, ...rows.map(r => r.expense));
const maxCalorie = Math.max(1, ...rows.flatMap(r => [r.intake, r.burn]));
dv.header(4, "每日财务支出条形图");
const financeChart = dv.el("div", "", { cls: "week-bar-chart-wrap week-bar-chart-finance" });
financeChart.innerHTML = rows.length ? rows.map(r => `
  <div style="display:grid;grid-template-columns:86px 1fr 74px;gap:8px;align-items:center;margin:6px 0;">
    <div class="qi-dv-018" style="font-size:12px;">${r.dayText}</div>
    <div class="qi-dv-019" style="height:11px;border-radius:999px;overflow:hidden;">
      <div class="qi-dv-020" style="height:11px;width:${(r.expense / maxExpense) * 100}%;"></div>
    </div>
    <div class="qi-dv-021" style="font-size:12px;text-align:right;">¥${r.expense.toFixed(2)}</div>
  </div>
`).join("") : '<div class="qi-dv-022" style="font-size:13px;">暂无财务数据</div>';
dv.header(4, "每日热量摄入/消耗条形图");
const calorieChart = dv.el("div", "", { cls: "week-bar-chart-wrap week-bar-chart-calorie" });
calorieChart.innerHTML = rows.length ? rows.map(r => `
  <div class="qi-dv-023" style="margin:8px 0 10px;padding:8px 10px;border-radius:10px;">
    <div class="qi-dv-018" style="font-size:12px;margin-bottom:6px;">${r.dayText}</div>
    <div style="display:grid;gap:5px;">
      <div style="display:grid;grid-template-columns:32px 1fr 64px;gap:8px;align-items:center;">
        <div class="qi-dv-024" style="font-size:11px;">摄入</div>
        <div class="qi-dv-025" style="height:9px;border-radius:999px;overflow:hidden;">
          <div class="qi-dv-026" style="height:9px;width:${(r.intake / maxCalorie) * 100}%;"></div>
        </div>
        <div class="qi-dv-024" style="font-size:11px;text-align:right;">${r.intake.toFixed(0)}</div>
      </div>
      <div style="display:grid;grid-template-columns:32px 1fr 64px;gap:8px;align-items:center;">
        <div class="qi-dv-027" style="font-size:11px;">消耗</div>
        <div class="qi-dv-028" style="height:9px;border-radius:999px;overflow:hidden;">
          <div class="qi-dv-029" style="height:9px;width:${(r.burn / maxCalorie) * 100}%;"></div>
        </div>
        <div class="qi-dv-027" style="font-size:11px;text-align:right;">${r.burn.toFixed(0)}</div>
      </div>
    </div>
  </div>
`).join("") : '<div class="qi-dv-022" style="font-size:13px;">暂无热量数据</div>';
dv.paragraph(`本周合计: 摄入 **${sumI}** | 静息消耗 **${sumR}** | 运动消耗 **${sumS}** | 净热量 **${sumN}** kcal`);

},
// Block 3
async function(dv, app, memo) {
const pages = dv.pages('"日记/日记"')
  .where(p => Number(p.week_year ?? p.year) == dv.current().year && String(p.week).padStart(2, "0") == String(dv.current().week).padStart(2, "0"))
  .sort(p => p.file.name, "asc");
const labels = ["早餐", "午餐", "晚餐", "聚餐", "旅行", "购物", "补剂保健品", "医疗", "AI工具使用", "其他"];
const totals = Object.fromEntries(labels.map(label => [label, 0]));
const parseFinance = (text) => {
  const out = Object.fromEntries(labels.map(v => [v, 0]));
  const startMark = "<!-- FINANCE_OVERVIEW_START -->";
  const endMark = "<!-- FINANCE_OVERVIEW_END -->";
  const start = text.indexOf(startMark);
  const end = text.indexOf(endMark);
  if (start < 0 || end < 0 || end <= start) return out;
  for (const line of text.slice(start + startMark.length, end).split(/\r?\n/)) {
    if (!line.trim().startsWith("|")) continue;
    const cols = line.split("|").slice(1, -1).map(v => v.trim());
    if (cols.length >= 5 && labels.includes(cols[0])) out[cols[0]] = Number(cols[3] || 0);
  }
  return out;
};
for (const p of pages) {
  const text = await dv.io.load(p.file.path);
  const daily = parseFinance(text);
  for (const label of labels) totals[label] += Number(daily[label] ?? 0);
}
const totalExpense = Object.values(totals).reduce((a, b) => a + b, 0);
const nonZero = labels.filter(label => totals[label] > 0);
const rows = nonZero.length ? nonZero : labels;
const maxVal = Math.max(1, ...rows.map(label => totals[label]));
const cards = [
  ["本周总开销", `¥${totalExpense.toFixed(2)}`, "自动流水分类汇总"],
  ["活跃分类数", String(nonZero.length), `共 ${labels.length} 类`],
  ["最大分类", rows.sort((a, b) => totals[b] - totals[a])[0] || "暂无", `¥${(totals[rows.sort((a, b) => totals[b] - totals[a])[0]] || 0).toFixed(2)}`]
];
const grid = dv.el("div", "", { cls: "dashboard-metric-grid" });
grid.setAttribute("style", "display:grid;grid-template-columns:repeat(auto-fit,minmax(176px,1fr));gap:10px;margin:10px 0 14px;");
grid.innerHTML = cards.map(([label, value, meta]) => `
  <div class="dashboard-metric-card qi-dv-030" style="padding:12px 14px;border-radius:14px;">
    <div class="dashboard-metric-label qi-dv-031" style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;">${label}</div>
    <div class="dashboard-metric-value qi-dv-032" style="margin-top:8px;font-size:28px;font-weight:700;">${value}</div>
    <div class="dashboard-metric-meta qi-dv-033" style="margin-top:6px;font-size:12px;">${meta}</div>
  </div>
`).join("");
const barList = dv.el("div", "", { cls: "finance-bar-list week-finance-bar-list" });
barList.innerHTML = rows.map(label => `
  <div class="finance-bar-row">
    <div class="finance-bar-label">${label}</div>
    <div class="finance-bar-meta">¥${totals[label].toFixed(2)}</div>
    <div class="finance-bar-track"><div class="finance-bar-fill" style="width:${(totals[label] / maxVal) * 100}%"></div></div>
  </div>
`).join("");

},
// Block 4
async function(dv, app, memo) {
const pages = dv.pages('"日记/日记"')
  .where(p => Number(p.week_year ?? p.year) == dv.current().year && String(p.week).padStart(2, "0") == String(dv.current().week).padStart(2, "0"))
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
const activeDays = Object.fromEntries(manualStatsLabels.map(v => [v, 0]));
for (const p of pages) {
  const parsed = ((body) => memo("manualStats:numbered-headings-v2", body, () => parseManualStats(body)))(await dv.io.load(p.file.path));
  for (const label of manualStatsLabels) {
    totals[label] += Number(parsed.totals[label] || 0);
    if (Number(parsed.totals[label] || 0) !== 0 || (parsed.notes[label] || []).length) activeDays[label] += 1;
  }
}
if (!Object.values(activeDays).some(Boolean)) {
  dv.paragraph("未记录手动分类");
  return;
}
const totalManual = Object.values(totals).reduce((a, b) => a + b, 0);
const dietTotal = manualStatsLabels.filter(v => v.startsWith("饮食/")).reduce((a, key) => a + totals[key], 0);
const skillTotal = manualStatsLabels.filter(v => v.startsWith("技能/")).reduce((a, key) => a + totals[key], 0);
const otherTotal = manualStatsLabels.filter(v => v.startsWith("其他/")).reduce((a, key) => a + totals[key], 0);
const cards = [
  ["手动统计总额", `¥${totalManual.toFixed(2)}`, "不计入自动流水总账"],
  ["饮食细分", `¥${dietTotal.toFixed(2)}`, "早餐 / 午餐 / 晚餐 / 水果 / 补剂"],
  ["技能投入", `¥${skillTotal.toFixed(2)}`, "AI工具 / 摄影 / 运动"],
  ["其他细分", `¥${otherTotal.toFixed(2)}`, "旅游 / 日常购物 / 娱乐"]
];
const grid = dv.el("div", "", { cls: "dashboard-metric-grid" });
grid.setAttribute("style", "display:grid;grid-template-columns:repeat(auto-fit,minmax(176px,1fr));gap:10px;margin:10px 0 14px;");
grid.innerHTML = cards.map(([label, value, meta]) => `<div class="dashboard-metric-card qi-dv-034" style="padding:14px 16px;border-radius:14px;"><div class="dashboard-metric-label qi-dv-007" style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;">${label}</div><div class="dashboard-metric-value qi-dv-008" style="margin-top:8px;font-size:28px;font-weight:700;">${value}</div><div class="dashboard-metric-meta qi-dv-009" style="margin-top:6px;font-size:12px;">${meta}</div></div>`).join("");
const rows = manualStatsLabels.filter(label => totals[label] !== 0 || activeDays[label] !== 0);
const maxVal = Math.max(1, ...rows.map(label => totals[label]));
dv.table(["分类", "金额(元)", "记录天数", "条形"], rows.length ? rows.map(label => [
  label,
  totals[label].toFixed(2),
  String(activeDays[label]),
  `<div class="qi-dv-035" style="height:10px;border-radius:999px;overflow:hidden;"><div class="qi-dv-036" style="width:${(totals[label] / maxVal) * 100}%;height:10px;"></div></div>`
]) : [["暂无", "0.00", "0", ""]]);

},
// Block 5
async function(dv, app, memo) {
const week = String(dv.current().week).padStart(2, "0");
const pages = dv.pages('"日记/日记"').where(p => Number(p.week_year ?? p.year) === Number(dv.current().year) && String(p.week).padStart(2, "0") === week).sort(p => p.file.name, "asc");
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
let expense = 0, income = 0, effective = 0, largeCount = 0, largeAmount = 0;
for (const page of pages) {
  const daily = await parseFinance(page);
  expense += daily.expense;
  income += daily.income;
  effective += daily.effective;
  largeCount += daily.largeCount;
  largeAmount += daily.largeAmount;
}
const sum = (key) => pages.array().reduce((acc, p) => acc + Number(p[key] ?? 0), 0);
const cards = [
  ["本周总支出", `¥${expense.toFixed(2)}`, "含自动与手工修正"],
  ["本周总收入", `¥${income.toFixed(2)}`, "全部入账"],
  ["本周净流出", `¥${(expense - income).toFixed(2)}`, "支出 - 收入"],
  ["待核对日记", String(pages.where(p => (p.finance_review_status ?? "pending") !== "done").length), "周内仍需复核"],
  ["未分类交易", String(sum("finance_unclassified_count")), "等待进一步归类"],
  ["大额待备注", String(sum("finance_large_unreviewed_count")), "建议补说明"],
  ["大额支出笔数", String(largeCount), `累计 ¥${largeAmount.toFixed(2)}`],
  ["预算差异", `¥${(effective - Number(dv.current().week_budget ?? 0)).toFixed(2)}`, "正数表示超支"]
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
if (expense === 0 && income === 0 && effective === 0 && pages.length > 0) {
  const empty = dv.el("div", "", { cls: "dashboard-alert dashboard-alert-warn" });
  empty.setAttribute("style", "margin:8px 0 14px;padding:12px 14px;border-radius:12px;background:var(--hu-panel, rgba(125,108,103,.08));border:1px solid var(--hu-border, rgba(125,108,103,.16));color:var(--hu-muted, var(--qi-accent, #7d6c67));");
  empty.innerHTML = "<strong>本周暂无已入账流水</strong><span>如果你刚导入新账单，请先执行 Dataview: Refresh all views。</span>";
}

},
// Block 6
async function(dv, app, memo) {
const pages = dv.pages('"日记/日记"')
  .where(p => Number(p.week_year ?? p.year) == dv.current().year && String(p.week).padStart(2, "0") == String(dv.current().week).padStart(2, "0"))
  .sort(p => p.file.name, "asc");
const category = {};
const details = [];
let totalCount = 0;
let totalAmount = 0;
for (const p of pages) {
  const text = await dv.io.load(p.file.path);
  const rows = text.split(/\r?\n/);
  const largeStart = rows.findIndex(line => line.trim() === "<!-- FINANCE_LARGE_START -->");
  const largeEnd = rows.findIndex((line, idx) => idx > largeStart && line.trim() === "<!-- FINANCE_LARGE_END -->");
  const largeBlock = largeStart >= 0 && largeEnd > largeStart ? rows.slice(largeStart + 1, largeEnd).join("\n") : "";
  let inCat = false;
  let inDetail = false;
  for (const line of largeBlock.split(/\r?\n/)) {
    if (line.startsWith("### 大额支出分类统计（自动）")) { inCat = true; inDetail = false; continue; }
    if (line.startsWith("### 大额支出明细（自动）")) { inDetail = true; inCat = false; continue; }
    if (line.startsWith("### ") && !line.startsWith("### 大额支出分类统计（自动）") && !line.startsWith("### 大额支出明细（自动）")) { inCat = false; inDetail = false; }
    if (!line.trim().startsWith("|")) continue;
    const cols = line.split("|").slice(1, -1).map(v => v.trim());
    if (inDetail && cols.length >= 7 && cols[4] !== "金额" && cols[4] !== "---" && cols[4] !== "0.00") {
      totalCount += 1;
      totalAmount += Number(cols[4] || 0);
    }
    if (inCat && cols.length >= 3 && cols[0] && cols[0] !== "分类" && cols[0] !== "---" && cols[0] !== "暂无") {
      const c = cols[0];
      const cnt = Number(cols[1] || 0);
      const amt = Number(cols[2] || 0);
      if (!category[c]) category[c] = {count: 0, amount: 0};
      category[c].count += cnt;
      category[c].amount += amt;
    }
    if (inDetail && cols.length >= 7 && cols[0] !== "时间" && cols[0] !== "---" && cols[0] !== "-") {
      details.push([p.file.link, cols[0], cols[1], cols[2], cols[3], Number(cols[4] || 0), cols[5], cols[6]]);
    }
  }
}
dv.table(["指标", "数值"], [["本周大额支出笔数", String(totalCount)], ["本周大额支出金额(元)", totalAmount.toFixed(2)]]);
const catRows = Object.entries(category).sort((a,b) => b[1].count - a[1].count || b[1].amount - a[1].amount);
const maxCnt = Math.max(1, ...catRows.map(([,v]) => v.count));
dv.table(["分类", "次数", "金额(元)", "次数条形"], catRows.length ? catRows.map(([k,v]) => [k, String(v.count), v.amount.toFixed(2), `<div class="qi-dv-041" style="height:10px;border-radius:999px;overflow:hidden;"><div class="qi-dv-042" style="width:${(v.count / maxCnt) * 100}%;height:10px;"></div></div>`]) : [["暂无","0","0.00",""]]);
const top = details.sort((a,b) => b[5] - a[5]).slice(0, 10).map(r => [r[0], r[1], r[2], r[3], r[4], r[5].toFixed(2), r[6], r[7]]);
dv.header(4, "本周大额明细 Top");
dv.table(["日期", "时间", "平台", "交易对方", "商品/说明", "金额", "分类", "source_tx_id"], top.length ? top : [["暂无","","","","","0.00","",""]]);

},
// Block 7
async function(dv, app, memo) {
const pages = dv.pages('"日记/日记"')
  .where(p => Number(p.week_year ?? p.year) == dv.current().year && String(p.week).padStart(2, "0") == String(dv.current().week).padStart(2, "0"))
  .sort(p => p.file.name, "asc");
const categories = ["书籍阅读", "资讯阅读"];
const legacyCats = ["AI科技发展", "政治经济军事", "人文艺术情感", "人生哲理思考", "其他"];
const rowsByCat = Object.fromEntries(categories.map(c => [c, []]));
const average = (nums) => nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length) : 0;
const parseStructured = (text, category) => {
  const lines = text.split(/\r?\n/);
  const heading = lines.findIndex(line => line.startsWith("### ") && line.includes(category));
  if (heading < 0) return [];
  const rows = [];
  let current = null;
  const flush = () => {
    if (!current) return;
    const title = String(current.title || "").trim();
    const source = String(current.source || "").trim();
    const status = String(current.status || "待看").trim() || "待看";
    const score = Number(current.score || 0);
    const note = String(current.note || "").trim();
    if (title || source || note || status !== "待看" || score > 0) rows.push([title, source, status, score, note]);
    current = null;
  };
  for (let i = heading + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("## ") || line.startsWith("### ")) { flush(); break; }
    const trimmed = line.trim();
    const bullet = trimmed.match(/^(?:>\s*)?(?:-\s*(?:\[(?: |x|X)\]\s*)?)?条目::\s*(.*)$/);
    if (bullet) {
      flush();
      current = {title: bullet[1] || "", source: "", status: "待看", score: 0, note: ""};
      continue;
    }
    if (trimmed.startsWith("|")) {
      const cols = trimmed.split("|").slice(1, -1).map(v => v.trim());
      if (cols.length < 5 || cols[0] === "条目" || cols[0] === "---") continue;
      const [title, source, status, score, note] = cols;
      if (title || source || note || (status && status !== "待看") || Number(score || 0) > 0) rows.push([title || "", source || "", status || "待看", Number(score || 0), note || ""]);
      continue;
    }
    if (!current) continue;
    const field = trimmed.match(/^(?:>\s*)?(来源\/链接|来源|作者\/来源|阅读状态|状态|评分\(1-5\)|评分|感想)::\s*(.*)$/);
    if (!field) continue;
    const key = field[1];
    const value = field[2] || "";
    if (key === "来源/链接" || key === "来源" || key === "作者/来源") current.source = value;
    else if (key === "阅读状态" || key === "状态") current.status = value || "待看";
    else if (key === "评分(1-5)" || key === "评分") current.score = Number(value || 0);
    else if (key === "感想") current.note = value;
  }
  flush();
  return rows;
};
const parseLegacy = (text, category) => {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex(line => line.startsWith("## ") && (line.includes("每日阅读") || line.includes("每日新资讯")));
  if (start < 0) return [];
  const wanted = category === "资讯阅读" ? legacyCats : [category];
  const out = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("## ")) break;
    if (!line.trim().startsWith("|")) continue;
    const cols = line.split("|").slice(1, -1).map(v => v.trim());
    if (cols.length >= 3 && wanted.includes(cols[0]) && (cols[1] || cols[2])) {
      out.push(["", cols[1] || "", "待看", 0, cols[2] || ""]);
    }
  }
  return out;
};
for (const p of pages) {
  const text = await dv.io.load(p.file.path);
  for (const c of categories) {
    const entries = parseStructured(text, c);
    const finalEntries = entries.length ? entries : parseLegacy(text, c);
    for (const entry of finalEntries) rowsByCat[c].push([p.file.link, ...entry]);
  }
}
const doneStates = new Set(["已读", "读完", "完成"]);
const cardGrid = dv.el("div", "", { cls: "reading-card-grid" });
cardGrid.innerHTML = categories.map(c => {
  const entries = rowsByCat[c];
  const scores = entries.map(r => Number(r[4] || 0)).filter(v => v > 0);
  const finished = entries.filter(r => doneStates.has(String(r[3] || "").trim())).length;
  const avg = scores.length ? average(scores).toFixed(1) : "0.0";
  const accentClass = c === "书籍阅读" ? "reading-card-book" : "reading-card-news";
  return `<div class="reading-card ${accentClass}">
    <div class="reading-card-title">${c}</div>
    <div class="reading-card-main">${entries.length} 条</div>
    <div class="reading-card-meta">完成 ${finished} 条 · 均分 ${avg}</div>
  </div>`;
}).join("");
for (const c of categories) {
  const entries = rowsByCat[c];
  dv.header(4, c);
  if (!entries.length) {
    dv.paragraph("本周暂无记录");
    continue;
  }
  const scores = entries.map(r => Number(r[4] || 0)).filter(v => v > 0);
  const finished = entries.filter(r => doneStates.has(String(r[3] || "").trim())).length;
  dv.paragraph(`本周 ${entries.length} 条 | 已完成 ${finished} 条 | 平均评分 ${average(scores).toFixed(1)}`);
  const statusAgg = {};
  for (const r of entries) {
    const st = String(r[3] || "待看").trim() || "待看";
    statusAgg[st] = (statusAgg[st] || 0) + 1;
  }
  const maxStatus = Math.max(1, ...Object.values(statusAgg));
  const statusList = dv.el("div", "", { cls: "finance-bar-list week-reading-bar-list" });
  statusList.innerHTML = Object.entries(statusAgg)
    .sort((a, b) => b[1] - a[1])
    .map(([label, cnt]) => `
      <div class="finance-bar-row">
        <div class="finance-bar-label">${label}</div>
        <div class="finance-bar-meta">${cnt} 条</div>
        <div class="finance-bar-track"><div class="finance-bar-fill" style="width:${(cnt / maxStatus) * 100}%"></div></div>
      </div>
    `).join("");
  const detailList = dv.el("div", "", { cls: "finance-detail-list week-reading-detail-list" });
  detailList.innerHTML = entries.slice(0, 8).map(r => {
    const day = r[0] && typeof r[0] === "object" && r[0].path ? String(r[0].path).split("/").pop().replace(".md", "") : String(r[0] ?? "");
    const title = String(r[1] || "").trim() || "未填写条目";
    const src = String(r[2] || "").trim() || "-";
    const st = String(r[3] || "待看").trim() || "待看";
    const score = Number(r[4] || 0);
    const note = String(r[5] || "").trim() || "-";
    return `<div class="finance-detail-card">
      <div class="finance-detail-main">${day} · ${st} · ${score > 0 ? `评分 ${score}` : "未评分"}</div>
      <div class="finance-detail-sub">${title}</div>
      <div class="finance-detail-tail">${src} · ${note}</div>
    </div>`;
  }).join("");
  if (entries.length > 8) dv.paragraph(`其余 ${entries.length - 8} 条请在对应日记中查看。`);
}

},
// Block 8
async function(dv, app, memo) {
const pages = dv.pages('"日记/日记"')
  .where(p => Number(p.week_year ?? p.year) == dv.current().year && String(p.week).padStart(2, "0") == String(dv.current().week).padStart(2, "0"))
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
dv.table(["事件ID", "事件名", "预算", "实际", "状态", "本周提及天数"], rows.length ? rows : [["暂无", "", "", "", "", "0"]]);

}
];
