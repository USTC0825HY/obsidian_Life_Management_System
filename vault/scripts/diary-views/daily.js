// Shared daily renderers, indexed by the template calls.
return [
// Block 0
async function(dv, app, memo) {
const targetPath = dv.currentFilePath;
const resolveFile = () => {
  const path = String(targetPath || dv.current().file.path || "").trim();
  return app.vault.getAbstractFileByPath(path);
};
const locateWorkSection = (text) => {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => /^##\s+/.test(line.trim()) && line.includes("工作任务"));
  if (start < 0) throw new Error("未找到工作任务区块");
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i].trim())) { end = i; break; }
  }
  const markerStart = lines.findIndex((line, idx) => idx > start && idx < end && line.trim() === "<!-- WORK_TASKS_START -->");
  const markerEnd = lines.findIndex((line, idx) => idx > start && idx < end && line.trim() === "<!-- WORK_TASKS_END -->");
  let insertAt = -1;
  if (markerStart >= 0 && markerEnd > markerStart) {
    insertAt = markerEnd;
  } else {
    for (let i = end - 1; i > start; i--) {
      const raw = lines[i].trim();
      if (/^\-\s*\[(?: |x|X)\]\s*.*#work\b/.test(raw)) { insertAt = i + 1; break; }
    }
    if (insertAt < 0) insertAt = end;
  }
  return { lines, start, end, insertAt, markerStart, markerEnd };
};
const listTaskIndices = (lines, sectionStart, sectionEnd) => {
  const out = [];
  for (let i = sectionStart + 1; i < sectionEnd; i++) {
    if (/^\-\s*\[(?: |x|X)\]\s*.*#work\b/.test(lines[i].trim())) out.push(i);
  }
  return out;
};
const nextTaskLine = (lines, sectionStart, sectionEnd, pTag) => {
  const nameMap = { P1: "关键任务", P2: "推进任务", P3: "收尾任务" };
  const reg = new RegExp(`^\\-\\s*\\[(?: |x|X)\\]\\s*.*#work\\b.*#${pTag}\\b`, "i");
  const count = lines.slice(sectionStart, sectionEnd).filter(line => reg.test(line.trim())).length;
  const idx = count + 1;
  return `- [ ] #work #${pTag} ${nameMap[pTag] || "任务"} ${idx}`;
};
const snapshotViewport = () => {
  const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
  const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
  return container ? { top: container.scrollTop, left: container.scrollLeft } : null;
};
const restoreViewport = (state) => {
  if (!state) return;
  const apply = () => {
    const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
    const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
    if (container) { container.scrollTop = state.top ?? 0; container.scrollLeft = state.left ?? 0; }
  };
  requestAnimationFrame(apply);
  setTimeout(apply, 30);
  setTimeout(apply, 120);
};
const applyEdit = async (mutator) => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  const viewport = snapshotViewport();
  await app.vault.process(file, mutator);
  restoreViewport(viewport);
};
const appendTask = async (pTag) => {
  await applyEdit((text) => {
    const located = locateWorkSection(text);
    const line = nextTaskLine(located.lines, located.start, located.end, pTag);
    const insertAt = located.markerStart >= 0 && located.markerEnd > located.markerStart ? located.markerEnd : located.insertAt;
    located.lines.splice(insertAt, 0, line);
    return located.lines.join("\n");
  });
};
const removeLastTask = async () => {
  let removed = false;
  await applyEdit((text) => {
    const located = locateWorkSection(text);
    const taskLines = listTaskIndices(located.lines, located.start, located.end);
    if (!taskLines.length) return text;
    const idx = taskLines[taskLines.length - 1];
    located.lines.splice(idx, 1);
    removed = true;
    return located.lines.join("\n");
  });
  if (!removed) throw new Error("当前没有可删除的任务条目");
};
const clearTasks = async () => {
  await applyEdit((text) => {
    const located = locateWorkSection(text);
    if (located.markerStart >= 0 && located.markerEnd > located.markerStart) {
      located.lines.splice(located.markerStart + 1, located.markerEnd - located.markerStart - 1);
      return located.lines.join("\n");
    }
    const taskLines = listTaskIndices(located.lines, located.start, located.end);
    for (let i = taskLines.length - 1; i >= 0; i--) {
      located.lines.splice(taskLines[i], 1);
    }
    return located.lines.join("\n");
  });
};
const root = dv.el("div", "", { cls: "meal-action-group" });
const status = document.createElement("div");
status.className = "meal-action-status";
root.appendChild(status);
const setStatus = (message, isError = false) => {
  status.textContent = message || "";
  status.dataset.state = isError ? "error" : "ok";
};
const row = document.createElement("div");
row.className = "meal-chip-row";
root.appendChild(row);
const buttons = [
  { label: "新增 P1", cls: "meal-chip--exercise-combo", action: () => appendTask("P1") },
  { label: "新增 P2", cls: "meal-chip--exercise-type", action: () => appendTask("P2") },
  { label: "新增 P3", cls: "meal-chip--manual-clear", action: () => appendTask("P3") },
  { label: "删去最后一条", cls: "meal-chip--toggle-no", action: () => removeLastTask() },
  { label: "清空任务", cls: "meal-chip--exercise-clear", action: () => clearTasks() }
];
for (const item of buttons) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `meal-chip ${item.cls}`.trim();
  btn.textContent = item.label;
  btn.addEventListener("click", async () => {
    try {
      await item.action();
      if (item.label === "清空任务") setStatus("已清空全部任务（真清空）", false);
      else if (item.label === "删去最后一条") setStatus("已删除最后一条任务", false);
      else setStatus(`已追加 ${item.label}`, false);
    } catch (error) {
      console.error(error);
      setStatus(error?.message || String(error), true);
    }
  });
  row.appendChild(btn);
}
dv.paragraph("> [!tip] 默认不预置任务；按需追加 P1 / P2 / P3，也支持删去最后一条与真清空。");

},
// Block 1
async function(dv, app, memo) {
const tasks = (dv.current().file.tasks || []).filter(t => (t.text || "").includes("#work"));
const groups = [
  { label: "P1", match: (text) => /#P1\b|\[P1\]/i.test(text), color: "var(--qi-danger, #aa2f46)", track: "var(--hu-danger-soft, rgba(232,93,117,.12))", fill: "linear-gradient(90deg,var(--qi-danger, #e85d75),var(--qi-danger, #d2445f))" },
  { label: "P2", match: (text) => /#P2\b|\[P2\]/i.test(text), color: "var(--hu-link, var(--qi-accent, #2564b8))", track: "var(--hu-accent-soft, rgba(76,154,255,.12))", fill: "linear-gradient(90deg,var(--qi-accent, #4c9aff),var(--qi-accent, #2f7ad6))" },
  { label: "P3", match: (text) => /#P3\b|\[P3\]/i.test(text), color: "var(--hu-warning, var(--qi-danger, #8a6221))", track: "var(--hu-warning-soft, rgba(216,161,75,.12))", fill: "var(--hu-warning, linear-gradient(90deg,var(--qi-warning, #d8a14b),var(--qi-danger, #bf8330)))" },
];
const countGroup = (matcher) => {
  const scoped = tasks.filter(t => matcher(t.text || ""));
  const done = scoped.filter(t => t.completed).length;
  return { total: scoped.length, done };
};
const total = tasks.length;
const done = tasks.filter(t => t.completed).length;
const cards = [
  ["今日工作总量", String(total), "含 #work 清单"],
  ["已完成", String(done), `完成率 ${total ? ((done / total) * 100).toFixed(0) : 0}%`],
  ["未完成", String(Math.max(0, total - done)), "按需新增任务"]
];
const grid = dv.el("div", "", { cls: "dashboard-metric-grid" });
grid.setAttribute("style", "display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:10px 0 12px;");
grid.innerHTML = cards.map(([label, value, meta]) => {
  let html = '<div class="dashboard-metric-card qi-dv-001" style="padding:12px 14px;border-radius:14px;">';
  html += '<div class="dashboard-metric-label qi-dv-002" style="font-size:12px;">' + label + '</div>';
  html += '<div class="dashboard-metric-value qi-dv-003" style="margin-top:6px;font-size:28px;font-weight:700;">' + value + '</div>';
  html += '<div class="dashboard-metric-meta qi-dv-004" style="margin-top:4px;font-size:12px;">' + meta + '</div>';
  html += '</div>';
  return html;
}).join("");
const list = dv.el("div", "", { cls: "finance-bar-list" });
list.innerHTML = groups.map((g) => {
  const c = countGroup(g.match);
  const pct = c.total ? (c.done / c.total) * 100 : 0;
  return `<div class="finance-bar-row">
    <div class="finance-bar-label">${g.label}</div>
    <div class="finance-bar-meta">${c.done}/${c.total}</div>
    <div class="finance-bar-track" style="background:${g.track};">
      <div class="finance-bar-fill" style="width:${pct}%;background:${g.fill};"></div>
    </div>
  </div>`;
}).join("");

},
// Block 2
async function(dv, app, memo) {
const text = await dv.io.load(dv.current().file.path);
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
  const periodStats = Object.fromEntries(WORK_TIME_PERIODS.map((period) => [period, { minutes: 0, segments: 0 }]));
  let totalMinutes = 0;
  let firstStartRow = null;
  let lastEndRow = null;
  const activeRows = [];
  for (const row of rows) {
    if (row.startMinutes != null && (!firstStartRow || row.startMinutes < firstStartRow.startMinutes)) firstStartRow = row;
    if (row.isClosed) {
      totalMinutes += Number(row.minutes || 0);
      if (Object.prototype.hasOwnProperty.call(periodStats, row.period)) {
        periodStats[row.period].minutes += Number(row.minutes || 0);
        periodStats[row.period].segments += 1;
      }
      if (!lastEndRow || row.endMinutes > lastEndRow.endMinutes) lastEndRow = row;
    }
    if (row.isActiveCandidate) activeRows.push(row);
  }
  const periodTotals = Object.fromEntries(WORK_TIME_PERIODS.map((period) => [period, Number(periodStats[period]?.minutes || 0)]));
  const periodSegments = Object.fromEntries(WORK_TIME_PERIODS.map((period) => [period, Number(periodStats[period]?.segments || 0)]));
  const firstStart = firstStartRow ? firstStartRow.start : "";
  const lastEnd = lastEndRow ? lastEndRow.end : "";
  const active = activeRows.length ? activeRows[activeRows.length - 1] : null;
  const effectiveRows = rows.filter(row => row.isClosed || row.isActiveCandidate);
  const completedSegments = rows.filter(row => row.isClosed).length;
  const draftCount = rows.filter(row => row.isDraft).length;
  const activeConflictCount = Math.max(0, activeRows.length - 1);
  const status = active ? `进行中：${active.period}` : (completedSegments ? "已收工" : "未开始");
  return { rows, periodTotals, periodSegments, totalMinutes, firstStart, lastEnd, active, activeConflictCount, segmentCount: effectiveRows.length, completedSegments, draftCount, allRowCount: rows.length, status };
};
const summary = ((body) => memo("dca73dd0bbbe67ff:parseWorkTime", body, () => parseWorkTime(body)))(text);
const cards = [
  ["工作状态", summary.status, summary.active ? `${summary.active.start} 开始` : (summary.segmentCount ? "今日闭合时段已统计" : "先开始一个工作时段"), summary.active ? "warn" : (summary.segmentCount ? "ok" : "muted")],
  ["上班时间", summary.firstStart || "未记录", summary.firstStart ? "当天首条开始时间" : "暂无开始时间", summary.firstStart ? "ok" : "muted"],
  ["下班时间", summary.lastEnd || (summary.active ? "进行中" : "未记录"), summary.lastEnd ? "当天最后一条结束时间" : (summary.active ? "有进行中的时段" : "尚未收工"), summary.lastEnd ? "ok" : (summary.active ? "warn" : "muted")],
  ["上午工时", formatWorkMinutes(summary.periodTotals["上午"] || 0), `闭合 ${Number(summary.periodSegments["上午"] || 0)} 段`, (summary.periodTotals["上午"] || 0) > 0 ? "ok" : "muted"],
  ["下午工时", formatWorkMinutes(summary.periodTotals["下午"] || 0), `闭合 ${Number(summary.periodSegments["下午"] || 0)} 段`, (summary.periodTotals["下午"] || 0) > 0 ? "ok" : "muted"],
  ["晚上工时", formatWorkMinutes(summary.periodTotals["晚上"] || 0), `闭合 ${Number(summary.periodSegments["晚上"] || 0)} 段`, (summary.periodTotals["晚上"] || 0) > 0 ? "ok" : "muted"],
  ["今日工时", formatWorkMinutes(summary.totalMinutes || 0), `已闭合 ${summary.completedSegments} 段`, (summary.totalMinutes || 0) > 0 ? "ok" : "muted"],
  ["时段数", String(summary.segmentCount || 0), summary.activeConflictCount ? `存在 ${summary.activeConflictCount + 1} 条进行中记录，请整理` : (summary.draftCount ? `另有 ${summary.draftCount} 条手动草稿未计入` : (summary.segmentCount ? "含进行中与已闭合记录" : "今天还没有记录")), summary.activeConflictCount ? "warn" : (summary.segmentCount ? "ok" : "muted")],
];
const toneMap = {
  ok: "var(--hu-success, rgba(91,180,126,.18))",
  warn: "var(--hu-warning, rgba(216,161,75,.22))",
  muted: "var(--hu-border, rgba(116,131,158,.18))",
};
const colorMap = {
  ok: "var(--qi-success, #2f6b4a)",
  warn: "var(--hu-warning, var(--qi-danger, #8a5a20))",
  muted: "var(--hu-muted, var(--qi-accent, #63748d))",
};
const grid = dv.el("div", "", { cls: "dashboard-metric-grid work-time-grid" });
grid.innerHTML = cards.map(([label, value, meta, tone]) => `
  <div class="dashboard-metric-card qi-dv-005" style="padding:12px 14px;border:1px solid ${toneMap[tone] || toneMap.muted};border-radius:14px;">
    <div class="dashboard-metric-label qi-dv-002" style="font-size:12px;">${label}</div>
    <div class="dashboard-metric-value" style="margin-top:6px;font-size:24px;font-weight:700;--diary-work-tone:${colorMap[tone] || colorMap.muted};color:var(--diary-work-tone);">${value}</div>
    <div class="dashboard-metric-meta qi-dv-004" style="margin-top:4px;font-size:12px;">${meta}</div>
  </div>
`).join("");
const barList = dv.el("div", "", { cls: "finance-bar-list work-time-period-list" });
barList.innerHTML = WORK_TIME_PERIODS.map((period) => {
  const amount = Number(summary.periodTotals[period] || 0);
  const pct = summary.totalMinutes ? (amount / summary.totalMinutes) * 100 : 0;
  return `<div class="finance-bar-row">
    <div class="finance-bar-label">${period}</div>
    <div class="finance-bar-meta">${formatWorkMinutes(amount)}</div>
    <div class="finance-bar-track"><div class="finance-bar-fill" style="width:${pct}%;"></div></div>
  </div>`;
}).join("");
const hint = dv.el("div", "", { cls: "work-time-inline-note" });
hint.innerHTML = summary.active
  ? `当前进行中：<strong>${summary.active.period}</strong> · ${summary.active.start} 开始。中途休息时先点击“结束当前时段”，恢复后再继续开始同一时段；系统会按多段累计，不会把整段上午/下午/晚上视为连续工时。`
  : (summary.activeConflictCount
      ? `当前存在 <strong>${summary.activeConflictCount + 1}</strong> 条进行中的记录，请先补齐结束时间后再继续使用按钮。`
      : (summary.draftCount
      ? `当前有 <strong>${summary.draftCount}</strong> 条手动草稿行，补全时段与开始/结束时间后才会计入统计。`
      : (summary.segmentCount
          ? "今天没有进行中的工时时段，已按多段闭合记录完成统计；中途暂停不会计入工时。"
          : "今天还没有工时记录，先开始一个上午 / 下午 / 晚上时段，或新增手动行补录。")));

},
// Block 3
async function(dv, app, memo) {
const targetPath = dv.currentFilePath;
const WORK_TIME_START = "<!-- WORK_TIME_SEGMENTS_START -->";
const WORK_TIME_END = "<!-- WORK_TIME_SEGMENTS_END -->";
const WORK_TIME_PERIODS = ["上午", "下午", "晚上"];
const resolveFile = () => {
  const path = String(targetPath || dv.current().file.path || "").trim();
  return app.vault.getAbstractFileByPath(path);
};
const splitRow = (line) => {
  if (!String(line || "").trim().startsWith("|")) return [];
  return String(line).split("|").slice(1, -1).map(v => String(v || "").trim());
};
const clockToMinutes = (value) => {
  const hit = String(value || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!hit) return null;
  const hour = Number(hit[1] || 0);
  const minute = Number(hit[2] || 0);
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
};
const calcDuration = (start, end) => {
  const s = clockToMinutes(start);
  const e = clockToMinutes(end);
  if (s == null || e == null || e < s) return null;
  return e - s;
};
const isWorkPeriod = (value) => WORK_TIME_PERIODS.includes(String(value || "").trim());
const hasWorkText = (value) => String(value || "").trim().length > 0;
const nowClock = () => window.moment().format("HH:mm");
const formatRow = (period, start, end = "", minutes = "0", note = "") => `| ${period} | ${start} | ${end} | ${minutes} | ${note} |`;
const locateWorkTimeSection = (text) => {
  const lines = text.split(/\r?\n/);
  const sectionStart = lines.findIndex((line) => /^##\s+/.test(line.trim()) && line.includes("工作任务"));
  if (sectionStart < 0) throw new Error("未找到工作任务区块");
  let sectionEnd = lines.length;
  for (let i = sectionStart + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i].trim())) {
      sectionEnd = i;
      break;
    }
  }
  const markerStart = lines.findIndex((line, idx) => idx > sectionStart && idx < sectionEnd && line.trim() === WORK_TIME_START);
  const markerEnd = lines.findIndex((line, idx) => idx > sectionStart && idx < sectionEnd && line.trim() === WORK_TIME_END);
  if (markerStart < 0 || markerEnd <= markerStart) throw new Error("未找到工作时间记录标记");
  return { lines, markerStart, markerEnd };
};
const listSegments = (lines, markerStart, markerEnd) => {
  const out = [];
  for (let i = markerStart + 1; i < markerEnd; i++) {
    const cols = splitRow(lines[i]);
    if (cols.length < 5) continue;
    if (cols[0] === "时段" || cols[0] === "---") continue;
    if (cols.every(col => !String(col || "").trim())) continue;
    out.push({
      index: i,
      period: cols[0] || "",
      start: cols[1] || "",
      end: cols[2] || "",
      minutes: cols[3] || "0",
      note: cols[4] || "",
      startMinutes: clockToMinutes(cols[1] || ""),
      endMinutes: clockToMinutes(cols[2] || "")
    });
  }
  for (const item of out) {
    item.computedMinutes = item.startMinutes != null && item.endMinutes != null && item.endMinutes >= item.startMinutes ? (item.endMinutes - item.startMinutes) : null;
    item.isClosed = isWorkPeriod(item.period) && item.startMinutes != null && item.endMinutes != null && item.endMinutes >= item.startMinutes;
    item.isActiveCandidate = isWorkPeriod(item.period) && item.startMinutes != null && !hasWorkText(item.end);
    item.isDraft = !item.isClosed && !item.isActiveCandidate;
  }
  return out;
};
const snapshotViewport = () => {
  const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
  const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
  return container ? { top: container.scrollTop, left: container.scrollLeft } : null;
};
const restoreViewport = (state) => {
  if (!state) return;
  const apply = () => {
    const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
    const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
    if (container) {
      container.scrollTop = state.top ?? 0;
      container.scrollLeft = state.left ?? 0;
    }
  };
  requestAnimationFrame(apply);
  setTimeout(apply, 30);
  setTimeout(apply, 120);
};
const applyEdit = async (mutator) => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  const viewport = snapshotViewport();
  await app.vault.process(file, mutator);
  restoreViewport(viewport);
};
const normalizeWorkTimeRows = async () => {
  let changed = false;
  await applyEdit((text) => {
    const ctx = locateWorkTimeSection(text);
    const lines = [...ctx.lines];
    const segments = listSegments(lines, ctx.markerStart, ctx.markerEnd);
    for (const item of segments) {
      let nextMinutes = String(item.minutes || "0").trim() || "0";
      if (item.isClosed && item.computedMinutes != null) {
        nextMinutes = String(item.computedMinutes);
      } else if (!item.isClosed && nextMinutes !== "0") {
        nextMinutes = "0";
      }
      const currentLine = lines[item.index];
      const nextLine = formatRow(item.period, item.start, item.end, nextMinutes, item.note || "");
      if (currentLine !== nextLine) {
        lines[item.index] = nextLine;
        changed = true;
      }
    }
    return changed ? lines.join("\n") : text;
  });
  return changed;
};
const startPeriod = async (period) => {
  await applyEdit((text) => {
    const ctx = locateWorkTimeSection(text);
    const lines = [...ctx.lines];
    const segments = listSegments(lines, ctx.markerStart, ctx.markerEnd);
    const active = segments.find((item) => item.isActiveCandidate);
    if (active) throw new Error(`已有进行中的时段：${active.period} ${active.start}，请先结束`);
    lines.splice(ctx.markerEnd, 0, formatRow(period, nowClock(), "", "0", ""));
    return lines.join("\n");
  });
};
const stopActiveSegment = async () => {
  let stoppedPeriod = "";
  await applyEdit((text) => {
    const ctx = locateWorkTimeSection(text);
    const lines = [...ctx.lines];
    const segments = listSegments(lines, ctx.markerStart, ctx.markerEnd);
    const active = [...segments].reverse().find((item) => item.isActiveCandidate);
    if (!active) throw new Error("当前没有进行中的时段");
    stoppedPeriod = active.period;
    const end = nowClock();
    const minutes = calcDuration(active.start, end);
    if (minutes == null) throw new Error("结束时间不能早于开始时间");
    lines[active.index] = formatRow(active.period, active.start, end, String(minutes), active.note || "");
    return lines.join("\n");
  });
  return stoppedPeriod;
};
const appendManualRow = async () => {
  await applyEdit((text) => {
    const ctx = locateWorkTimeSection(text);
    const lines = [...ctx.lines];
    lines.splice(ctx.markerEnd, 0, formatRow("", "", "", "0", "手动补录"));
    return lines.join("\n");
  });
};
const removeLastSegment = async () => {
  let removed = false;
  await applyEdit((text) => {
    const ctx = locateWorkTimeSection(text);
    const lines = [...ctx.lines];
    const segments = listSegments(lines, ctx.markerStart, ctx.markerEnd);
    if (!segments.length) return text;
    const target = segments[segments.length - 1];
    lines.splice(target.index, 1);
    removed = true;
    return lines.join("\n");
  });
  if (!removed) throw new Error("当前没有可撤销的工时时段");
};
const root = dv.el("div", "", { cls: "meal-action-group work-time-action-group" });
const status = document.createElement("div");
status.className = "meal-action-status";
root.appendChild(status);
const setStatus = (message, isError = false) => {
  status.textContent = message || "";
  status.dataset.state = isError ? "error" : "ok";
};
const row = document.createElement("div");
row.className = "meal-chip-row";
root.appendChild(row);
const buttons = [
  { label: "开始/继续上午", cls: "meal-chip--time-start", action: () => startPeriod("上午"), done: "已开始或继续上午时段" },
  { label: "开始/继续下午", cls: "meal-chip--time-start", action: () => startPeriod("下午"), done: "已开始或继续下午时段" },
  { label: "开始/继续晚上", cls: "meal-chip--time-start", action: () => startPeriod("晚上"), done: "已开始或继续晚上时段" },
  { label: "结束当前时段", cls: "meal-chip--time-stop", action: async () => { const period = await stopActiveSegment(); return `已结束${period}时段`; }, done: "已结束当前时段" },
  { label: "结算手动修改", cls: "meal-chip--time-manual", action: () => normalizeWorkTimeRows(), done: "已按开始/结束时间重算工时" },
  { label: "新增手动行", cls: "meal-chip--time-manual", action: () => appendManualRow(), done: "已插入手动补录行" },
  { label: "撤销最后一条", cls: "meal-chip--time-reset", action: () => removeLastSegment(), done: "已撤销最后一条工时时段" }
];
for (const item of buttons) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `meal-chip ${item.cls}`.trim();
  btn.textContent = item.label;
  btn.addEventListener("click", async () => {
    try {
      const result = await item.action();
      setStatus(typeof result === "string" && result ? result : item.done, false);
    } catch (error) {
      console.error(error);
      setStatus(error?.message || String(error), true);
    }
  });
  row.appendChild(btn);
}
dv.paragraph("> [!tip] 用“开始/继续上午/下午/晚上”记录同一大时段内的多段工作；中途休息或切换任务时点“结束当前时段”，恢复后再继续开始同一时段。手动改过开始/结束后，也可以点击“结算手动修改”立即回填分钟。");

},
// Block 4
async function(dv, app, memo) {
const targetPath = dv.currentFilePath;
const comboItems = [{"label": "跑步", "type": "跑步", "minutes": "40", "avg_hr": "150", "intensity": "3", "done": "是", "note": ""}, {"label": "力量训练", "type": "力量训练", "minutes": "60", "avg_hr": "138", "intensity": "4", "done": "是", "note": ""}, {"label": "球类", "type": "球类", "minutes": "90", "avg_hr": "155", "intensity": "4", "done": "是", "note": ""}, {"label": "羽毛球", "type": "羽毛球", "minutes": "90", "avg_hr": "148", "intensity": "4", "done": "是", "note": ""}, {"label": "骑行", "type": "骑行", "minutes": "60", "avg_hr": "132", "intensity": "3", "done": "是", "note": ""}];
const typeItems = ["跑步", "力量训练", "球类", "羽毛球", "骑行", "游泳", "步行", "拉伸"];
const resolveFile = () => {
  const path = String(targetPath || dv.current().file.path || "").trim();
  return app.vault.getAbstractFileByPath(path);
};
const toNum = (value) => {
  const n = Number(String(value || "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const splitTypes = (text) => String(text || "").split(/\s*\+\s*/).map(v => v.trim()).filter(Boolean);
const locateExerciseBlock = (text) => {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => /^##\s+/.test(line.trim()) && line.includes("运动"));
  if (start < 0) throw new Error("未找到运动区块");
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i].trim())) {
      end = i;
      break;
    }
  }
  const fields = {
    "运动类型": -1,
    "运动时长_分钟": -1,
    "平均心率_bpm": -1,
    "运动强度_1_5": -1,
    "今日是否完成训练": -1,
    "体重_kg": -1,
    "年龄": -1,
    "静息心率_bpm": -1,
    "手动修正_kcal": -1,
    "运动消耗_kcal_自动": -1,
    "运动消耗_kcal": -1,
    "运动消耗_kcal_来源": -1,
    "训练备注": -1
  };
  for (let i = start; i < end; i++) {
    const trimmed = lines[i].trim();
    for (const key of Object.keys(fields)) {
      if (trimmed.startsWith(`> ${key}::`)) fields[key] = i;
    }
  }
  if (Object.values(fields).some(v => v < 0)) throw new Error("未找到完整运动字段");
  const readValue = (field, fallback = "") => {
    const idx = fields[field];
    if (idx < 0) return fallback;
    return lines[idx].replace(new RegExp(`^>\\s*${field}::\\s*`), "").trim();
  };
  return {
    lines,
    fields,
    current: {
      type: readValue("运动类型"),
      minutes: readValue("运动时长_分钟", "0") || "0",
      avg_hr: readValue("平均心率_bpm", "0") || "0",
      intensity: readValue("运动强度_1_5", "3") || "3",
      done: readValue("今日是否完成训练", "否") || "否",
      weight: readValue("体重_kg", "65") || "65",
      age: readValue("年龄", "26") || "26",
      rest_hr: readValue("静息心率_bpm", "60") || "60",
      manual_adjust: readValue("手动修正_kcal", "0") || "0",
      kcal_auto: readValue("运动消耗_kcal_自动", "0") || "0",
      kcal: readValue("运动消耗_kcal", "0") || "0",
      note: readValue("训练备注", "")
    }
  };
};
const applyPayload = async (payload) => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  const leaf = app.workspace.getLeavesOfType("markdown").find((item) => item.view?.file?.path === file.path);
  const editor = leaf?.view?.editor;
  const update = (lines, fields) => {
    lines[fields["运动类型"]] = `> 运动类型:: ${payload.type ?? ""}`;
    lines[fields["运动时长_分钟"]] = `> 运动时长_分钟:: ${payload.minutes ?? "0"}`;
    lines[fields["平均心率_bpm"]] = `> 平均心率_bpm:: ${payload.avg_hr ?? "0"}`;
    lines[fields["运动强度_1_5"]] = `> 运动强度_1_5:: ${payload.intensity ?? "3"}`;
    lines[fields["今日是否完成训练"]] = `> 今日是否完成训练:: ${payload.done ?? "否"}`;
    lines[fields["体重_kg"]] = `> 体重_kg:: ${payload.weight ?? "65"}`;
    lines[fields["年龄"]] = `> 年龄:: ${payload.age ?? "26"}`;
    lines[fields["静息心率_bpm"]] = `> 静息心率_bpm:: ${payload.rest_hr ?? "60"}`;
    lines[fields["手动修正_kcal"]] = `> 手动修正_kcal:: ${payload.manual_adjust ?? "0"}`;
    lines[fields["运动消耗_kcal_自动"]] = `> 运动消耗_kcal_自动:: ${payload.kcal_auto ?? "0"}`;
    lines[fields["运动消耗_kcal"]] = `> 运动消耗_kcal:: ${payload.kcal ?? "0"}`;
    lines[fields["训练备注"]] = `> 训练备注:: ${payload.note ?? ""}`;
  };
  const snapshotViewport = () => {
    const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
    const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
    return container ? { top: container.scrollTop, left: container.scrollLeft } : null;
  };
  const restoreViewport = (state) => {
    if (!state) return;
    const apply = () => {
      const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
      const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
      if (container) {
        container.scrollTop = state.top ?? 0;
        container.scrollLeft = state.left ?? 0;
      }
    };
    requestAnimationFrame(apply);
    setTimeout(apply, 30);
    setTimeout(apply, 120);
  };
  const viewport = snapshotViewport();
  if (editor && leaf?.view?.file?.path === file.path) {
    const located = locateExerciseBlock(editor.getValue());
    update(located.lines, located.fields);
    for (const lineNo of Object.values(located.fields)) {
      const nextLine = located.lines[lineNo];
      editor.replaceRange(nextLine, { line: lineNo, ch: 0 }, { line: lineNo, ch: editor.getLine(lineNo).length });
    }
  } else {
    await app.vault.process(file, (text) => {
      const located = locateExerciseBlock(text);
      update(located.lines, located.fields);
      return located.lines.join("\n");
    });
  }
  restoreViewport(viewport);
};
const root = dv.el("div", "", { cls: "meal-action-group exercise-action-group" });
const status = document.createElement("div");
status.className = "meal-action-status";
root.appendChild(status);
const summary = document.createElement("div");
summary.className = "meal-action-status";
root.appendChild(summary);
const setStatus = (message, isError = false) => {
  status.textContent = message || "";
  status.dataset.state = isError ? "error" : "ok";
};
const setActiveStyle = (btn, active) => {
  if (active) {
    btn.dataset.active = "1";
    btn.style.background = "var(--qi-accent, linear-gradient(90deg,#2f8bdf,#1f6fbe))";
    btn.style.color = "var(--qi-on-accent, #fff)";
    btn.style.borderColor = "var(--qi-accent, #2f8bdf)";
  } else {
    btn.dataset.active = "0";
    btn.style.background = "";
    btn.style.color = "";
    btn.style.borderColor = "";
  }
};
const readCurrent = async () => {
  const file = resolveFile();
  const source = file ? await app.vault.cachedRead(file) : "";
  return source ? locateExerciseBlock(source).current : { type: "", minutes: "0", avg_hr: "0", intensity: "3", done: "否", weight: "65", age: "26", rest_hr: "60", manual_adjust: "0", kcal_auto: "0", kcal: "0", note: "" };
};
const refreshSummary = async () => {
  try {
    const current = await readCurrent();
    const parts = splitTypes(current.type);
    summary.textContent = parts.length
      ? `当前已选: ${parts.join(" + ")} ｜ 时长 ${current.minutes} 分钟 ｜ 心率 ${current.avg_hr} bpm ｜ 强度 ${current.intensity}`
      : "当前未选择运动类型";
    summary.dataset.state = "ok";
  } catch (error) {
    summary.textContent = error?.message || String(error);
    summary.dataset.state = "error";
  }
};
const addGroup = (title, items, handler, extraCls = "", opts = {}) => {
  const titleEl = document.createElement("div");
  titleEl.className = "meal-action-label";
  titleEl.textContent = title;
  root.appendChild(titleEl);
  const row = document.createElement("div");
  row.className = "meal-chip-row";
  root.appendChild(row);
  const buttons = [];
  for (const item of items) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `meal-chip ${extraCls}`.trim();
    btn.textContent = item.label ?? item;
    if (typeof opts.isActive === "function") {
      setActiveStyle(btn, !!opts.isActive(item));
    }
    btn.addEventListener("click", async () => {
      try {
        await handler(item);
        if (opts.mode === "single") {
          for (const x of buttons) setActiveStyle(x.btn, x.item.label === (item.label ?? item));
        } else if (opts.mode === "toggle") {
          setActiveStyle(btn, btn.dataset.active !== "1");
        } else if (opts.mode === "clear-all") {
          for (const x of buttons) setActiveStyle(x.btn, false);
        }
        await refreshSummary();
        setStatus("运动记录已更新");
      } catch (error) {
        console.error(error);
        setStatus(error?.message || String(error), true);
      }
    });
    row.appendChild(btn);
    buttons.push({ btn, item });
  }
};
const initialFile = resolveFile();
const initialSource = initialFile ? await app.vault.cachedRead(initialFile) : "";
const initialState = initialSource ? locateExerciseBlock(initialSource).current : { type: "", minutes: "0", avg_hr: "0", intensity: "3", done: "否", weight: "65", age: "26", rest_hr: "60", manual_adjust: "0", kcal_auto: "0", kcal: "0", note: "" };
const initialTypes = splitTypes(initialState.type);
addGroup("运动组合", comboItems.map((item) => ({ label: item.label, ...item })), async (item) => {
  const file = resolveFile();
  const source = file ? await app.vault.cachedRead(file) : "";
  const current = source ? locateExerciseBlock(source).current : { type: "", minutes: "0", avg_hr: "0", intensity: "3", done: "否", weight: "65", age: "26", rest_hr: "60", manual_adjust: "0", kcal_auto: "0", kcal: "0", note: "" };
  const parts = splitTypes(current.type);
  const exists = parts.includes(item.type);
  const nextParts = exists ? parts.filter(v => v !== item.type) : [...parts, item.type];
  const seededMinutes = Number(current.minutes || 0) <= 0 && !exists ? String(item.minutes || "30") : current.minutes;
  const seededHr = Number(current.avg_hr || 0) <= 0 && !exists ? String(item.avg_hr || "0") : current.avg_hr;
  const nextIntensity = String(Math.max(toNum(current.intensity || "3"), toNum(item.intensity || "3"), 1));
  return applyPayload({
    type: nextParts.join(" + "),
    minutes: seededMinutes,
    avg_hr: seededHr,
    intensity: nextIntensity,
    done: nextParts.length ? "是" : "否",
    weight: current.weight,
    age: current.age,
    rest_hr: current.rest_hr,
    manual_adjust: current.manual_adjust,
    kcal_auto: current.kcal_auto,
    kcal: current.kcal,
    note: current.note
  });
}, "meal-chip--exercise-combo", { mode: "toggle", isActive: (item) => initialTypes.includes(item.type) });
addGroup("运动类型", typeItems.map((label) => ({ label })), async (item) => {
  const file = resolveFile();
  const source = file ? await app.vault.cachedRead(file) : "";
  const current = source ? locateExerciseBlock(source).current : { type: "", minutes: "0", avg_hr: "0", intensity: "3", done: "否", weight: "65", age: "26", rest_hr: "60", manual_adjust: "0", kcal_auto: "0", kcal: "0", note: "" };
  return applyPayload({
    type: item.label,
    minutes: current.minutes,
    avg_hr: current.avg_hr,
    intensity: current.intensity,
    done: current.done,
    weight: current.weight,
    age: current.age,
    rest_hr: current.rest_hr,
    manual_adjust: current.manual_adjust,
    kcal_auto: current.kcal_auto,
    kcal: current.kcal,
    note: current.note
  });
}, "meal-chip--exercise-type", { mode: "single", isActive: (item) => (initialState.type || "").trim() === (item.label || "").trim() });
addGroup("重置", [{ label: "清空训练" }], async () => {
  const file = resolveFile();
  const source = file ? await app.vault.cachedRead(file) : "";
  const current = source ? locateExerciseBlock(source).current : { weight: "65", age: "26", rest_hr: "60" };
  return applyPayload({
    type: "",
    minutes: "0",
    avg_hr: "0",
    intensity: "3",
    done: "否",
    weight: current.weight || "65",
    age: current.age || "26",
    rest_hr: current.rest_hr || "60",
    manual_adjust: "0",
    kcal_auto: "0",
    kcal: "0",
    note: ""
  });
}, "meal-chip--exercise-clear", { mode: "clear-all" });
await refreshSummary();

},
// Block 5
async function(dv, app, memo) {
const targetPath = dv.currentFilePath;
const metDefaults = {"跑步": 8.5, "力量训练": 6.0, "球类": 8.0, "羽毛球": 5.5, "骑行": 6.8, "游泳": 7.8, "步行": 3.5, "拉伸": 2.5};
const hrrRef = {"1": 0.35, "2": 0.45, "3": 0.55, "4": 0.7, "5": 0.82};
const toNum = (value) => {
  const n = Number(String(value || "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const fmtNum = (value) => {
  const rounded = Math.round((Number(value) || 0) * 10) / 10;
  return Math.abs(rounded - Math.round(rounded)) < 1e-9 ? String(Math.round(rounded)) : String(rounded);
};
const resolveFile = () => {
  const path = String(targetPath || dv.current().file.path || "").trim();
  return app.vault.getAbstractFileByPath(path);
};
const locateExercise = (text) => {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => /^##\s+/.test(line.trim()) && line.includes("运动"));
  if (start < 0) throw new Error("未找到运动区块");
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i].trim())) {
      end = i;
      break;
    }
  }
  const fields = {};
  const fieldIdx = {};
  const rows = [];
  let hasHeader = false;
  for (let i = start; i < end; i++) {
    const line = lines[i].trim();
    const hit = line.match(/^>\s*(.+?)::\s*(.*)$/);
    if (hit) {
      const key = hit[1].trim();
      fields[key] = hit[2].trim();
      fieldIdx[key] = i;
      continue;
    }
    if (!line.startsWith("|")) continue;
    const cols = line.split("|").slice(1, -1).map(v => v.trim());
    if (!cols.length || cols[0] === "---") continue;
    if (cols[0] === "项目") {
      hasHeader = true;
      continue;
    }
    if (!hasHeader || cols.length < 6) continue;
    rows.push({
      project: cols[0] || "",
      minutes: cols[1] || "0",
      avgHr: cols[2] || "0",
      intensity: cols[3] || "3",
      met: cols[4] || "",
      note: cols[5] || ""
    });
  }
  return { lines, fields, fieldIdx, rows };
};
const resolveMet = (project, metText) => {
  const direct = toNum(metText);
  if (direct > 0) return direct;
  const name = String(project || "").trim();
  if (!name) return 0;
  if (Object.prototype.hasOwnProperty.call(metDefaults, name)) return Number(metDefaults[name]) || 0;
  for (const [k, v] of Object.entries(metDefaults)) {
    if (name.includes(k)) return Number(v) || 0;
  }
  return 0;
};
const calcRowKcal = (row, profile) => {
  const minutes = toNum(row.minutes);
  if (minutes <= 0) return 0;
  const met = resolveMet(row.project, row.met);
  if (met <= 0) return 0;
  const base = met * 3.5 * profile.weight / 200 * minutes;
  const avgHr = toNum(row.avgHr);
  const intensityKey = String(Math.max(1, Math.min(5, Math.round(toNum(row.intensity) || 3))));
  const ref = Number(hrrRef[intensityKey]) || Number(hrrRef["3"]) || 0.55;
  let factor = 1;
  if (avgHr > 0) {
    const hrMax = Math.max(profile.restHr + 1, 208 - 0.7 * profile.age);
    const hrr = clamp((avgHr - profile.restHr) / Math.max(1, hrMax - profile.restHr), 0, 1);
    factor = clamp(hrr / Math.max(0.1, ref), 0.8, 1.25);
  }
  return base * factor;
};
const compute = (ctx) => {
  const f = ctx.fields || {};
  const profile = {
    weight: Math.max(35, toNum(f["体重_kg"]) || 65),
    age: Math.max(10, toNum(f["年龄"]) || 26),
    restHr: Math.max(35, toNum(f["静息心率_bpm"]) || 60)
  };
  let rows = (ctx.rows || []).filter(r => String(r.project || "").trim() || toNum(r.minutes) > 0);
  if (!rows.length) {
    rows = [{
      project: String(f["运动类型"] || "").trim(),
      minutes: String(f["运动时长_分钟"] || "0"),
      avgHr: String(f["平均心率_bpm"] || "0"),
      intensity: String(f["运动强度_1_5"] || "3"),
      met: "",
      note: ""
    }];
  }
  let auto = 0;
  let validRows = 0;
  for (const row of rows) {
    const kcal = calcRowKcal(row, profile);
    if (kcal <= 0) continue;
    validRows += 1;
    auto += kcal;
  }
  if (!validRows) {
    const explicitAuto = toNum(f["运动消耗_kcal_自动"]);
    if (explicitAuto > 0) auto = explicitAuto;
  }
  const manual = toNum(f["手动修正_kcal"]);
  const manualOverride = toNum(f["运动消耗_kcal"]);
  const hasManualOverride = manualOverride > 0;
  const total = hasManualOverride ? manualOverride : Math.max(0, auto + manual);
  return { auto, manual, manualOverride, hasManualOverride, total, rowCount: rows.length, validRows };
};
const updateComputedFields = async (ctx, result) => {
  const idxAuto = ctx.fieldIdx["运动消耗_kcal_自动"];
  const idxTotal = ctx.fieldIdx["运动消耗_kcal"];
  if (idxAuto === undefined || idxTotal === undefined) return false;
  const curAuto = toNum(ctx.fields["运动消耗_kcal_自动"]);
  const curTotal = toNum(ctx.fields["运动消耗_kcal"]);
  if (Math.abs(curAuto - result.auto) < 0.05 && Math.abs(curTotal - result.total) < 0.05) return false;
  const file = resolveFile();
  if (!file) return false;
  const nextLines = [...ctx.lines];
  nextLines[idxAuto] = `> 运动消耗_kcal_自动:: ${fmtNum(result.auto)}`;
  nextLines[idxTotal] = `> 运动消耗_kcal:: ${fmtNum(result.total)}`;
  const leaf = app.workspace.getLeavesOfType("markdown").find((item) => item.view?.file?.path === file.path);
  const editor = leaf?.view?.editor;
  if (editor && leaf?.view?.file?.path === file.path) {
    editor.replaceRange(nextLines[idxAuto], { line: idxAuto, ch: 0 }, { line: idxAuto, ch: editor.getLine(idxAuto).length });
    editor.replaceRange(nextLines[idxTotal], { line: idxTotal, ch: 0 }, { line: idxTotal, ch: editor.getLine(idxTotal).length });
  } else {
    await app.vault.process(file, () => nextLines.join("\n"));
  }
  return true;
};
const file = resolveFile();
if (!file) {
  dv.paragraph("> [!warning] 未找到当前笔记文件。");
} else {
  const cardWrap = dv.el("div", "", { cls: "dashboard-metric-grid dashboard-calorie-grid dashboard-calorie-grid-daily" });
  const actionWrap = dv.el("div", "", { cls: "meal-action-group exercise-action-group" });
  const status = document.createElement("div");
  status.className = "meal-action-status";
  actionWrap.appendChild(status);
  const btnRow = document.createElement("div");
  btnRow.className = "meal-chip-row";
  actionWrap.appendChild(btnRow);
  const calcBtn = document.createElement("button");
  calcBtn.type = "button";
  calcBtn.className = "meal-chip meal-chip--exercise-combo";
  calcBtn.textContent = "计算并回写运动消耗";
  btnRow.appendChild(calcBtn);
  const setStatus = (message, isError = false) => {
    status.textContent = message || "";
    status.dataset.state = isError ? "error" : "ok";
  };
  const renderCards = (result) => {
    const cards = [
      ["自动计算", `${fmtNum(result.auto)} kcal`, `有效训练项 ${result.validRows}/${result.rowCount}`],
      ["手表/手动", result.hasManualOverride ? `${fmtNum(result.manualOverride)} kcal` : "未填写", result.hasManualOverride ? "优先于自动公式" : `修正 ${fmtNum(result.manual)} kcal`],
      ["最终运动消耗", `${fmtNum(result.total)} kcal`, result.hasManualOverride ? "手动值优先" : "自动 + 手动修正"]
    ];
    cardWrap.innerHTML = cards.map(([label, value, meta]) => {
      let html = '<div class="dashboard-metric-card dashboard-calorie-card qi-dv-006" style="padding:10px 12px;border-radius:12px;">';
      html += '<div class="dashboard-metric-label qi-dv-007" style="font-size:12px;">' + label + '</div>';
      html += '<div class="dashboard-metric-value qi-dv-008" style="margin-top:6px;font-size:22px;font-weight:700;">' + value + '</div>';
      html += '<div class="dashboard-metric-meta qi-dv-009" style="margin-top:4px;font-size:12px;">' + meta + '</div>';
      html += '</div>';
      return html;
    }).join("");
  };
  const snapshotViewport = () => {
    const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
    const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
    return container ? { top: container.scrollTop, left: container.scrollLeft } : null;
  };
  const restoreViewport = (state) => {
    if (!state) return;
    const apply = () => {
      const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
      const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
      if (container) {
        container.scrollTop = state.top ?? 0;
        container.scrollLeft = state.left ?? 0;
      }
    };
    requestAnimationFrame(apply);
    setTimeout(apply, 30);
    setTimeout(apply, 120);
  };
  const loadAndCompute = async () => {
    const latest = await app.vault.cachedRead(file);
    const ctx = locateExercise(latest);
    const result = compute(ctx);
    return { ctx, result };
  };
  const showPreview = async () => {
    const { result } = await loadAndCompute();
    renderCards(result);
  };
  calcBtn.addEventListener("click", async () => {
    try {
      const viewport = snapshotViewport();
      const { ctx, result } = await loadAndCompute();
      const changed = await updateComputedFields(ctx, result);
      renderCards(result);
      setStatus(changed ? "已回写运动消耗字段" : "数值未变化，无需回写", false);
      restoreViewport(viewport);
    } catch (error) {
      console.error(error);
      setStatus(error?.message || String(error), true);
    }
  });
  await showPreview();
  dv.paragraph("> [!tip] `运动消耗_kcal` 为手表/手动事实值，优先于自动公式；点击按钮只刷新 `运动消耗_kcal_自动` 参考值。");
}

},
// Block 6
async function(dv, app, memo) {
const statLabel = "饮食/早餐";
const targetPath = dv.currentFilePath;
const statGroup = "food";
const deltas = [1, 5, 10, 20, 50, 100];
const resolveFile = () => {
  const path = String(targetPath || dv.current().file.path || "").trim();
  return app.vault.getAbstractFileByPath(path);
};
const toNum = (value) => {
  const n = Number(String(value || "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const locateCard = (text) => {
  const lines = text.split(/\r?\n/);
  const sectionStart = lines.findIndex(line => line.startsWith("### ") && line.includes("手动分类统计（不计入总流水）"));
  if (sectionStart < 0) throw new Error("未找到手动分类统计区块");
  const start = lines.findIndex((line, idx) => idx > sectionStart && line.startsWith("##### ") && line.includes(statLabel));
  if (start < 0) throw new Error(`未找到${statLabel}卡片`);
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].startsWith("##### ") || lines[i].startsWith("#### ") || lines[i].startsWith("### ") || lines[i].startsWith("## ")) {
      end = i;
      break;
    }
  }
  const section = lines.slice(start, end);
  const amountIdx = section.findIndex(line => /^>\s*金额::/.test(line.trim()));
  const noteIdx = section.findIndex(line => /^>\s*备注::/.test(line.trim()));
  if (amountIdx < 0) throw new Error(`未找到${statLabel}金额字段`);
  return {
    lines,
    amountLine: start + amountIdx,
    noteLine: noteIdx >= 0 ? start + noteIdx : -1,
    amount: toNum(section[amountIdx].replace(/^>\s*金额::\s*/, "").trim()),
  };
};
const applyDelta = async (mode, delta = 0) => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  const rewrite = (text) => {
    const located = locateCard(text);
    const next = mode === "clear" ? 0 : Math.max(0, located.amount + delta);
    located.lines[located.amountLine] = `> 金额:: ${next}`;
    if (mode === "clear" && located.noteLine >= 0) {
      located.lines[located.noteLine] = `> 备注:: `;
    }
    return located.lines.join("\n");
  };
  const snapshotViewport = () => {
    const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
    const container = activeLeaf?.view?.contentEl?.querySelector('.cm-scroller') || activeLeaf?.view?.contentEl?.querySelector('.markdown-preview-view');
    return container ? { top: container.scrollTop, left: container.scrollLeft } : null;
  };
  const restoreViewport = (state) => {
    if (!state) return;
    const apply = () => {
      const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
      const container = activeLeaf?.view?.contentEl?.querySelector('.cm-scroller') || activeLeaf?.view?.contentEl?.querySelector('.markdown-preview-view');
      if (container) {
        container.scrollTop = state.top ?? 0;
        container.scrollLeft = state.left ?? 0;
      }
    };
    requestAnimationFrame(apply);
    setTimeout(apply, 30);
    setTimeout(apply, 120);
  };
  const viewport = snapshotViewport();
  await app.vault.process(file, rewrite);
  restoreViewport(viewport);
};
const root = dv.el("div", "", { cls: `meal-action-group manual-stat-action-group manual-stat-group-${statGroup}` });
const status = document.createElement("div");
status.className = "meal-action-status";
root.appendChild(status);
const setStatus = (message, isError = false) => {
  status.textContent = message || "";
  status.dataset.state = isError ? "error" : "ok";
};
const titleEl = document.createElement("div");
titleEl.className = "meal-action-label";
titleEl.textContent = "快捷金额";
root.appendChild(titleEl);
const row = document.createElement("div");
row.className = "meal-chip-row";
root.appendChild(row);
for (const delta of deltas) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "meal-chip meal-chip--stat-plus";
  btn.textContent = `+${delta}`;
  btn.addEventListener("click", async () => {
    try {
      await applyDelta("add", delta);
      setStatus(`已增加 ${delta}`);
    } catch (error) {
      console.error(error);
      setStatus(error?.message || String(error), true);
    }
  });
  row.appendChild(btn);
}
for (const delta of [1, 5, 10]) {
  const sub = document.createElement("button");
  sub.type = "button";
  sub.className = "meal-chip meal-chip--stat-minus";
  sub.textContent = `-${delta}`;
  sub.addEventListener("click", async () => {
    try {
      await applyDelta("add", -delta);
      setStatus(`已减少 ${delta}`);
    } catch (error) {
      console.error(error);
      setStatus(error?.message || String(error), true);
    }
  });
  row.appendChild(sub);
}
const clearBtn = document.createElement("button");
clearBtn.type = "button";
clearBtn.className = "meal-chip meal-chip--stat-clear";
clearBtn.textContent = "清空本卡";
clearBtn.addEventListener("click", async () => {
  try {
    await applyDelta("clear");
    setStatus("本卡已清空（金额+备注）");
  } catch (error) {
    console.error(error);
    setStatus(error?.message || String(error), true);
  }
});
row.appendChild(clearBtn);

},
// Block 7
async function(dv, app, memo) {
const statLabel = "饮食/午餐";
const targetPath = dv.currentFilePath;
const statGroup = "food";
const deltas = [1, 5, 10, 20, 50, 100];
const resolveFile = () => {
  const path = String(targetPath || dv.current().file.path || "").trim();
  return app.vault.getAbstractFileByPath(path);
};
const toNum = (value) => {
  const n = Number(String(value || "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const locateCard = (text) => {
  const lines = text.split(/\r?\n/);
  const sectionStart = lines.findIndex(line => line.startsWith("### ") && line.includes("手动分类统计（不计入总流水）"));
  if (sectionStart < 0) throw new Error("未找到手动分类统计区块");
  const start = lines.findIndex((line, idx) => idx > sectionStart && line.startsWith("##### ") && line.includes(statLabel));
  if (start < 0) throw new Error(`未找到${statLabel}卡片`);
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].startsWith("##### ") || lines[i].startsWith("#### ") || lines[i].startsWith("### ") || lines[i].startsWith("## ")) {
      end = i;
      break;
    }
  }
  const section = lines.slice(start, end);
  const amountIdx = section.findIndex(line => /^>\s*金额::/.test(line.trim()));
  const noteIdx = section.findIndex(line => /^>\s*备注::/.test(line.trim()));
  if (amountIdx < 0) throw new Error(`未找到${statLabel}金额字段`);
  return {
    lines,
    amountLine: start + amountIdx,
    noteLine: noteIdx >= 0 ? start + noteIdx : -1,
    amount: toNum(section[amountIdx].replace(/^>\s*金额::\s*/, "").trim()),
  };
};
const applyDelta = async (mode, delta = 0) => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  const rewrite = (text) => {
    const located = locateCard(text);
    const next = mode === "clear" ? 0 : Math.max(0, located.amount + delta);
    located.lines[located.amountLine] = `> 金额:: ${next}`;
    if (mode === "clear" && located.noteLine >= 0) {
      located.lines[located.noteLine] = `> 备注:: `;
    }
    return located.lines.join("\n");
  };
  const snapshotViewport = () => {
    const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
    const container = activeLeaf?.view?.contentEl?.querySelector('.cm-scroller') || activeLeaf?.view?.contentEl?.querySelector('.markdown-preview-view');
    return container ? { top: container.scrollTop, left: container.scrollLeft } : null;
  };
  const restoreViewport = (state) => {
    if (!state) return;
    const apply = () => {
      const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
      const container = activeLeaf?.view?.contentEl?.querySelector('.cm-scroller') || activeLeaf?.view?.contentEl?.querySelector('.markdown-preview-view');
      if (container) {
        container.scrollTop = state.top ?? 0;
        container.scrollLeft = state.left ?? 0;
      }
    };
    requestAnimationFrame(apply);
    setTimeout(apply, 30);
    setTimeout(apply, 120);
  };
  const viewport = snapshotViewport();
  await app.vault.process(file, rewrite);
  restoreViewport(viewport);
};
const root = dv.el("div", "", { cls: `meal-action-group manual-stat-action-group manual-stat-group-${statGroup}` });
const status = document.createElement("div");
status.className = "meal-action-status";
root.appendChild(status);
const setStatus = (message, isError = false) => {
  status.textContent = message || "";
  status.dataset.state = isError ? "error" : "ok";
};
const titleEl = document.createElement("div");
titleEl.className = "meal-action-label";
titleEl.textContent = "快捷金额";
root.appendChild(titleEl);
const row = document.createElement("div");
row.className = "meal-chip-row";
root.appendChild(row);
for (const delta of deltas) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "meal-chip meal-chip--stat-plus";
  btn.textContent = `+${delta}`;
  btn.addEventListener("click", async () => {
    try {
      await applyDelta("add", delta);
      setStatus(`已增加 ${delta}`);
    } catch (error) {
      console.error(error);
      setStatus(error?.message || String(error), true);
    }
  });
  row.appendChild(btn);
}
for (const delta of [1, 5, 10]) {
  const sub = document.createElement("button");
  sub.type = "button";
  sub.className = "meal-chip meal-chip--stat-minus";
  sub.textContent = `-${delta}`;
  sub.addEventListener("click", async () => {
    try {
      await applyDelta("add", -delta);
      setStatus(`已减少 ${delta}`);
    } catch (error) {
      console.error(error);
      setStatus(error?.message || String(error), true);
    }
  });
  row.appendChild(sub);
}
const clearBtn = document.createElement("button");
clearBtn.type = "button";
clearBtn.className = "meal-chip meal-chip--stat-clear";
clearBtn.textContent = "清空本卡";
clearBtn.addEventListener("click", async () => {
  try {
    await applyDelta("clear");
    setStatus("本卡已清空（金额+备注）");
  } catch (error) {
    console.error(error);
    setStatus(error?.message || String(error), true);
  }
});
row.appendChild(clearBtn);

},
// Block 8
async function(dv, app, memo) {
const statLabel = "饮食/晚餐";
const targetPath = dv.currentFilePath;
const statGroup = "food";
const deltas = [1, 5, 10, 20, 50, 100];
const resolveFile = () => {
  const path = String(targetPath || dv.current().file.path || "").trim();
  return app.vault.getAbstractFileByPath(path);
};
const toNum = (value) => {
  const n = Number(String(value || "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const locateCard = (text) => {
  const lines = text.split(/\r?\n/);
  const sectionStart = lines.findIndex(line => line.startsWith("### ") && line.includes("手动分类统计（不计入总流水）"));
  if (sectionStart < 0) throw new Error("未找到手动分类统计区块");
  const start = lines.findIndex((line, idx) => idx > sectionStart && line.startsWith("##### ") && line.includes(statLabel));
  if (start < 0) throw new Error(`未找到${statLabel}卡片`);
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].startsWith("##### ") || lines[i].startsWith("#### ") || lines[i].startsWith("### ") || lines[i].startsWith("## ")) {
      end = i;
      break;
    }
  }
  const section = lines.slice(start, end);
  const amountIdx = section.findIndex(line => /^>\s*金额::/.test(line.trim()));
  const noteIdx = section.findIndex(line => /^>\s*备注::/.test(line.trim()));
  if (amountIdx < 0) throw new Error(`未找到${statLabel}金额字段`);
  return {
    lines,
    amountLine: start + amountIdx,
    noteLine: noteIdx >= 0 ? start + noteIdx : -1,
    amount: toNum(section[amountIdx].replace(/^>\s*金额::\s*/, "").trim()),
  };
};
const applyDelta = async (mode, delta = 0) => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  const rewrite = (text) => {
    const located = locateCard(text);
    const next = mode === "clear" ? 0 : Math.max(0, located.amount + delta);
    located.lines[located.amountLine] = `> 金额:: ${next}`;
    if (mode === "clear" && located.noteLine >= 0) {
      located.lines[located.noteLine] = `> 备注:: `;
    }
    return located.lines.join("\n");
  };
  const snapshotViewport = () => {
    const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
    const container = activeLeaf?.view?.contentEl?.querySelector('.cm-scroller') || activeLeaf?.view?.contentEl?.querySelector('.markdown-preview-view');
    return container ? { top: container.scrollTop, left: container.scrollLeft } : null;
  };
  const restoreViewport = (state) => {
    if (!state) return;
    const apply = () => {
      const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
      const container = activeLeaf?.view?.contentEl?.querySelector('.cm-scroller') || activeLeaf?.view?.contentEl?.querySelector('.markdown-preview-view');
      if (container) {
        container.scrollTop = state.top ?? 0;
        container.scrollLeft = state.left ?? 0;
      }
    };
    requestAnimationFrame(apply);
    setTimeout(apply, 30);
    setTimeout(apply, 120);
  };
  const viewport = snapshotViewport();
  await app.vault.process(file, rewrite);
  restoreViewport(viewport);
};
const root = dv.el("div", "", { cls: `meal-action-group manual-stat-action-group manual-stat-group-${statGroup}` });
const status = document.createElement("div");
status.className = "meal-action-status";
root.appendChild(status);
const setStatus = (message, isError = false) => {
  status.textContent = message || "";
  status.dataset.state = isError ? "error" : "ok";
};
const titleEl = document.createElement("div");
titleEl.className = "meal-action-label";
titleEl.textContent = "快捷金额";
root.appendChild(titleEl);
const row = document.createElement("div");
row.className = "meal-chip-row";
root.appendChild(row);
for (const delta of deltas) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "meal-chip meal-chip--stat-plus";
  btn.textContent = `+${delta}`;
  btn.addEventListener("click", async () => {
    try {
      await applyDelta("add", delta);
      setStatus(`已增加 ${delta}`);
    } catch (error) {
      console.error(error);
      setStatus(error?.message || String(error), true);
    }
  });
  row.appendChild(btn);
}
for (const delta of [1, 5, 10]) {
  const sub = document.createElement("button");
  sub.type = "button";
  sub.className = "meal-chip meal-chip--stat-minus";
  sub.textContent = `-${delta}`;
  sub.addEventListener("click", async () => {
    try {
      await applyDelta("add", -delta);
      setStatus(`已减少 ${delta}`);
    } catch (error) {
      console.error(error);
      setStatus(error?.message || String(error), true);
    }
  });
  row.appendChild(sub);
}
const clearBtn = document.createElement("button");
clearBtn.type = "button";
clearBtn.className = "meal-chip meal-chip--stat-clear";
clearBtn.textContent = "清空本卡";
clearBtn.addEventListener("click", async () => {
  try {
    await applyDelta("clear");
    setStatus("本卡已清空（金额+备注）");
  } catch (error) {
    console.error(error);
    setStatus(error?.message || String(error), true);
  }
});
row.appendChild(clearBtn);

},
// Block 9
async function(dv, app, memo) {
const targetPath = dv.currentFilePath;
const requiredLabels = ["饮食/早餐", "饮食/午餐", "饮食/晚餐"];
const optionalLabels = ["饮食/水果", "饮食/补剂", "技能/AI工具", "技能/摄影消耗", "技能/运动消耗", "其他/旅游", "其他/日常购物", "其他/娱乐"];
const resolveFile = () => {
  const path = String(targetPath || dv.current().file.path || "").trim();
  return app.vault.getAbstractFileByPath(path);
};
const locateStatsSection = (text) => {
  const lines = text.split(/\r?\n/);
  const sectionStart = lines.findIndex(line => line.startsWith("### ") && line.includes("手动分类统计（不计入总流水）"));
  if (sectionStart < 0) throw new Error("未找到手动分类统计区块");
  let sectionEnd = lines.length;
  for (let i = sectionStart + 1; i < lines.length; i++) {
    if (lines[i].startsWith("### ") || lines[i].startsWith("## ")) {
      sectionEnd = i;
      break;
    }
  }
  const markerStart = lines.findIndex((line, idx) => idx > sectionStart && idx < sectionEnd && line.trim() === "<!-- MANUAL_STATS_CARDS_START -->");
  const markerEnd = lines.findIndex((line, idx) => idx > sectionStart && idx < sectionEnd && line.trim() === "<!-- MANUAL_STATS_CARDS_END -->");
  if (markerStart < 0 || markerEnd <= markerStart) throw new Error("未找到手动分类卡片标记");
  return { lines, markerStart, markerEnd };
};
const listCards = (lines, markerStart, markerEnd) => {
  const starts = [];
  for (let i = markerStart + 1; i < markerEnd; i++) {
    if (/^#####\s+/.test(lines[i].trim())) starts.push(i);
  }
  const cards = [];
  for (let i = 0; i < starts.length; i++) {
    const heading = lines[starts[i]].trim().replace(/^#####\s+/, "").trim();
    let s = starts[i];
    while (s > markerStart + 1 && lines[s - 1].trim() === "") s -= 1;
    let e = i + 1 < starts.length ? starts[i + 1] : markerEnd;
    while (e < markerEnd && lines[e].trim() === "") e += 1;
    cards.push({ label: heading, start: s, end: e });
  }
  return cards;
};
const makeCard = (label) => {
  return [
    `##### ${label}`,
    `> [!summary]- 手动统计卡`,
    `> 金额:: 0`,
    `> 备注:: `,
    `> 快捷填入：这里只做画像和复盘，不进入自动流水总账。`,
    ``,
  ];
};
const snapshotViewport = () => {
  const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
  const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
  return container ? { top: container.scrollTop, left: container.scrollLeft } : null;
};
const restoreViewport = (state) => {
  if (!state) return;
  const apply = () => {
    const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
    const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
    if (container) {
      container.scrollTop = state.top ?? 0;
      container.scrollLeft = state.left ?? 0;
    }
  };
  requestAnimationFrame(apply);
  setTimeout(apply, 30);
  setTimeout(apply, 120);
};
const applyEdit = async (mutator) => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  const viewport = snapshotViewport();
  await app.vault.process(file, mutator);
  restoreViewport(viewport);
};
const appendCard = async (label) => {
  await applyEdit((text) => {
    const ctx = locateStatsSection(text);
    const lines = [...ctx.lines];
    const cards = listCards(lines, ctx.markerStart, ctx.markerEnd);
    if (cards.some(card => card.label === label)) return text;
    lines.splice(ctx.markerEnd, 0, "", ...makeCard(label));
    return lines.join("\n");
  });
};
const removeLastOptional = async () => {
  let removed = false;
  await applyEdit((text) => {
    const ctx = locateStatsSection(text);
    const lines = [...ctx.lines];
    const cards = listCards(lines, ctx.markerStart, ctx.markerEnd).filter(card => optionalLabels.includes(card.label));
    if (!cards.length) return text;
    const last = cards[cards.length - 1];
    lines.splice(last.start, last.end - last.start);
    removed = true;
    return lines.join("\n");
  });
  if (!removed) throw new Error("当前没有可删除的可选分类");
};
const clearOptional = async () => {
  await applyEdit((text) => {
    const ctx = locateStatsSection(text);
    const lines = [...ctx.lines];
    const cards = listCards(lines, ctx.markerStart, ctx.markerEnd);
    for (let i = cards.length - 1; i >= 0; i--) {
      const card = cards[i];
      if (requiredLabels.includes(card.label)) continue;
      lines.splice(card.start, card.end - card.start);
    }
    return lines.join("\n");
  });
};
const root = dv.el("div", "", { cls: "meal-action-group manual-stats-manage-group" });
const status = document.createElement("div");
status.className = "meal-action-status";
root.appendChild(status);
const setStatus = (message, isError = false) => {
  status.textContent = message || "";
  status.dataset.state = isError ? "error" : "ok";
};
const groupByPrefix = (label) => {
  if (label.startsWith("饮食/")) return "meal-chip--exercise-type";
  if (label.startsWith("技能/")) return "meal-chip--exercise-combo";
  return "meal-chip--manual-clear";
};
const labelText = (label) => String(label).replace(/^饮食\//, "").replace(/^技能\//, "").replace(/^其他\//, "");
const addTitle = document.createElement("div");
addTitle.className = "meal-action-label";
addTitle.textContent = "可选分类一键添加";
root.appendChild(addTitle);
const addRow = document.createElement("div");
addRow.className = "meal-chip-row";
root.appendChild(addRow);
for (const label of optionalLabels) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `meal-chip ${groupByPrefix(label)}`.trim();
  btn.textContent = `新增${labelText(label)}`;
  btn.addEventListener("click", async () => {
    try {
      await appendCard(label);
      setStatus(`已添加可选分类：${labelText(label)}`);
    } catch (error) {
      console.error(error);
      setStatus(error?.message || String(error), true);
    }
  });
  addRow.appendChild(btn);
}
const opTitle = document.createElement("div");
opTitle.className = "meal-action-label";
opTitle.textContent = "可选分类控制";
root.appendChild(opTitle);
const opRow = document.createElement("div");
opRow.className = "meal-chip-row meal-chip-row-compact";
root.appendChild(opRow);
const removeBtn = document.createElement("button");
removeBtn.type = "button";
removeBtn.className = "meal-chip meal-chip--toggle-no";
removeBtn.textContent = "删去最后一条可选分类";
removeBtn.addEventListener("click", async () => {
  try {
    await removeLastOptional();
    setStatus("已删除最后一条可选分类");
  } catch (error) {
    console.error(error);
    setStatus(error?.message || String(error), true);
  }
});
opRow.appendChild(removeBtn);
const clearBtn = document.createElement("button");
clearBtn.type = "button";
clearBtn.className = "meal-chip meal-chip--exercise-clear";
clearBtn.textContent = "清空可选分类（真清空）";
clearBtn.addEventListener("click", async () => {
  try {
    await clearOptional();
    setStatus("已清空全部可选分类（真清空）");
  } catch (error) {
    console.error(error);
    setStatus(error?.message || String(error), true);
  }
});
opRow.appendChild(clearBtn);
dv.paragraph("> [!tip] 必选分类固定保留：早餐 / 午餐 / 晚餐；其他分类按需添加。");

},
// Block 10
async function(dv, app, memo) {
const category = "书籍阅读";
const markerStart = "<!-- READING_BOOK_START -->";
const markerEnd = "<!-- READING_BOOK_END -->";
const entryCallout = "reading-book-item";
const sourceField = "作者/来源";
const defaultStatus = "待看";
const targetPath = dv.currentFilePath;
const resolveFile = () => {
  const path = String(targetPath || dv.current().file.path || "").trim();
  return app.vault.getAbstractFileByPath(path);
};
const locateCategorySection = (text) => {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => /^###\s+/.test(line.trim()) && line.includes(category));
  if (start < 0) throw new Error(`未找到${category}区块`);
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^###\s+/.test(lines[i].trim()) || /^##\s+/.test(lines[i].trim())) {
      end = i;
      break;
    }
  }
  const mStart = lines.findIndex((line, idx) => idx > start && idx < end && line.trim() === markerStart);
  const mEnd = lines.findIndex((line, idx) => idx > start && idx < end && line.trim() === markerEnd);
  if (mStart < 0 || mEnd <= mStart) throw new Error(`未找到${category}条目标记`);
  const reg = new RegExp("^>\\s*\\[!" + entryCallout + "\\]-\\s*条目\\s*(\\d+)\\s*$");
  let maxIndex = 0;
  for (let i = mStart + 1; i < mEnd; i++) {
    const hit = lines[i].trim().match(reg);
    if (hit) maxIndex = Math.max(maxIndex, Number(hit[1] || 0));
  }
  return { lines, mStart, mEnd, maxIndex };
};
const listEntryBlocks = (lines, mStart, mEnd) => {
  const reg = new RegExp("^>\\s*\\[!" + entryCallout + "\\]-\\s*条目\\s*(\\d+)\\s*$");
  const starts = [];
  for (let i = mStart + 1; i < mEnd; i++) {
    if (reg.test(lines[i].trim())) starts.push(i);
  }
  const blocks = [];
  for (let i = 0; i < starts.length; i++) {
    let s = starts[i];
    while (s > mStart + 1 && lines[s - 1].trim() === "") s -= 1;
    let e = i + 1 < starts.length ? starts[i + 1] : mEnd;
    while (e < mEnd && lines[e].trim() === "") e += 1;
    blocks.push({ start: s, end: e });
  }
  return blocks;
};
const makeEntryBlock = (index) => {
  return [
    `> [!${entryCallout}]- 条目 ${index}`,
    `> 条目:: `,
    `> ${sourceField}:: `,
    `> 阅读状态:: ${defaultStatus}`,
    `> 评分(1-5):: 0`,
    `> 感想:: `,
    ``,
  ];
};
const snapshotViewport = () => {
  const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
  const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
  return container ? { top: container.scrollTop, left: container.scrollLeft } : null;
};
const restoreViewport = (state) => {
  if (!state) return;
  const apply = () => {
    const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
    const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
    if (container) {
      container.scrollTop = state.top ?? 0;
      container.scrollLeft = state.left ?? 0;
    }
  };
  requestAnimationFrame(apply);
  setTimeout(apply, 30);
  setTimeout(apply, 120);
};
const appendEntry = async () => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  const viewport = snapshotViewport();
  await app.vault.process(file, (text) => {
    const ctx = locateCategorySection(text);
    const lines = [...ctx.lines];
    const insert = [
      "",
      ...makeEntryBlock(ctx.maxIndex + 1),
    ];
    lines.splice(ctx.mEnd, 0, ...insert);
    return lines.join("\n");
  });
  restoreViewport(viewport);
};
const removeLastEntry = async () => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  let removed = false;
  const viewport = snapshotViewport();
  await app.vault.process(file, (text) => {
    const ctx = locateCategorySection(text);
    const lines = [...ctx.lines];
    const blocks = listEntryBlocks(lines, ctx.mStart, ctx.mEnd);
    if (!blocks.length) return text;
    const last = blocks[blocks.length - 1];
    lines.splice(last.start, last.end - last.start);
    removed = true;
    return lines.join("\n");
  });
  restoreViewport(viewport);
  if (!removed) throw new Error(`当前没有可删除的${category}条目`);
};
const clearEntries = async () => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  const viewport = snapshotViewport();
  await app.vault.process(file, (text) => {
    const ctx = locateCategorySection(text);
    const lines = [...ctx.lines];
    lines.splice(ctx.mStart + 1, ctx.mEnd - ctx.mStart - 1);
    return lines.join("\n");
  });
  restoreViewport(viewport);
};
const root = dv.el("div", "", { cls: "meal-action-group reading-action-group" });
const status = document.createElement("div");
status.className = "meal-action-status";
root.appendChild(status);
const setStatus = (message, isError = false) => {
  status.textContent = message || "";
  status.dataset.state = isError ? "error" : "ok";
};
const row = document.createElement("div");
row.className = "meal-chip-row meal-chip-row-compact";
root.appendChild(row);
const addBtn = document.createElement("button");
addBtn.type = "button";
addBtn.className = "meal-chip meal-chip--combo";
addBtn.textContent = `新增${category}条目`;
addBtn.addEventListener("click", async () => {
  try {
    await appendEntry();
    setStatus(`${category}已追加 1 条`);
  } catch (error) {
    console.error(error);
    setStatus(error?.message || String(error), true);
  }
});
row.appendChild(addBtn);
const removeBtn = document.createElement("button");
removeBtn.type = "button";
removeBtn.className = "meal-chip meal-chip--toggle-no";
removeBtn.textContent = "删去最后一条";
removeBtn.addEventListener("click", async () => {
  try {
    await removeLastEntry();
    setStatus(`${category}已删除最后一条`);
  } catch (error) {
    console.error(error);
    setStatus(error?.message || String(error), true);
  }
});
row.appendChild(removeBtn);
const clearBtn = document.createElement("button");
clearBtn.type = "button";
clearBtn.className = "meal-chip meal-chip--exercise-clear";
clearBtn.textContent = "清空全部";
clearBtn.addEventListener("click", async () => {
  try {
    await clearEntries();
    setStatus(`${category}已清空全部（真清空）`);
  } catch (error) {
    console.error(error);
    setStatus(error?.message || String(error), true);
  }
});
row.appendChild(clearBtn);
dv.paragraph("> [!tip] 默认仅保留 1 条；支持新增、删去最后一条、清空全部。");

},
// Block 11
async function(dv, app, memo) {
const category = "资讯阅读";
const markerStart = "<!-- READING_NEWS_START -->";
const markerEnd = "<!-- READING_NEWS_END -->";
const entryCallout = "reading-news-item";
const sourceField = "来源/链接";
const defaultStatus = "待看";
const targetPath = dv.currentFilePath;
const resolveFile = () => {
  const path = String(targetPath || dv.current().file.path || "").trim();
  return app.vault.getAbstractFileByPath(path);
};
const locateCategorySection = (text) => {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => /^###\s+/.test(line.trim()) && line.includes(category));
  if (start < 0) throw new Error(`未找到${category}区块`);
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^###\s+/.test(lines[i].trim()) || /^##\s+/.test(lines[i].trim())) {
      end = i;
      break;
    }
  }
  const mStart = lines.findIndex((line, idx) => idx > start && idx < end && line.trim() === markerStart);
  const mEnd = lines.findIndex((line, idx) => idx > start && idx < end && line.trim() === markerEnd);
  if (mStart < 0 || mEnd <= mStart) throw new Error(`未找到${category}条目标记`);
  const reg = new RegExp("^>\\s*\\[!" + entryCallout + "\\]-\\s*条目\\s*(\\d+)\\s*$");
  let maxIndex = 0;
  for (let i = mStart + 1; i < mEnd; i++) {
    const hit = lines[i].trim().match(reg);
    if (hit) maxIndex = Math.max(maxIndex, Number(hit[1] || 0));
  }
  return { lines, mStart, mEnd, maxIndex };
};
const listEntryBlocks = (lines, mStart, mEnd) => {
  const reg = new RegExp("^>\\s*\\[!" + entryCallout + "\\]-\\s*条目\\s*(\\d+)\\s*$");
  const starts = [];
  for (let i = mStart + 1; i < mEnd; i++) {
    if (reg.test(lines[i].trim())) starts.push(i);
  }
  const blocks = [];
  for (let i = 0; i < starts.length; i++) {
    let s = starts[i];
    while (s > mStart + 1 && lines[s - 1].trim() === "") s -= 1;
    let e = i + 1 < starts.length ? starts[i + 1] : mEnd;
    while (e < mEnd && lines[e].trim() === "") e += 1;
    blocks.push({ start: s, end: e });
  }
  return blocks;
};
const makeEntryBlock = (index) => {
  return [
    `> [!${entryCallout}]- 条目 ${index}`,
    `> 条目:: `,
    `> ${sourceField}:: `,
    `> 阅读状态:: ${defaultStatus}`,
    `> 评分(1-5):: 0`,
    `> 感想:: `,
    ``,
  ];
};
const snapshotViewport = () => {
  const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
  const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
  return container ? { top: container.scrollTop, left: container.scrollLeft } : null;
};
const restoreViewport = (state) => {
  if (!state) return;
  const apply = () => {
    const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
    const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
    if (container) {
      container.scrollTop = state.top ?? 0;
      container.scrollLeft = state.left ?? 0;
    }
  };
  requestAnimationFrame(apply);
  setTimeout(apply, 30);
  setTimeout(apply, 120);
};
const appendEntry = async () => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  const viewport = snapshotViewport();
  await app.vault.process(file, (text) => {
    const ctx = locateCategorySection(text);
    const lines = [...ctx.lines];
    const insert = [
      "",
      ...makeEntryBlock(ctx.maxIndex + 1),
    ];
    lines.splice(ctx.mEnd, 0, ...insert);
    return lines.join("\n");
  });
  restoreViewport(viewport);
};
const removeLastEntry = async () => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  let removed = false;
  const viewport = snapshotViewport();
  await app.vault.process(file, (text) => {
    const ctx = locateCategorySection(text);
    const lines = [...ctx.lines];
    const blocks = listEntryBlocks(lines, ctx.mStart, ctx.mEnd);
    if (!blocks.length) return text;
    const last = blocks[blocks.length - 1];
    lines.splice(last.start, last.end - last.start);
    removed = true;
    return lines.join("\n");
  });
  restoreViewport(viewport);
  if (!removed) throw new Error(`当前没有可删除的${category}条目`);
};
const clearEntries = async () => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  const viewport = snapshotViewport();
  await app.vault.process(file, (text) => {
    const ctx = locateCategorySection(text);
    const lines = [...ctx.lines];
    lines.splice(ctx.mStart + 1, ctx.mEnd - ctx.mStart - 1);
    return lines.join("\n");
  });
  restoreViewport(viewport);
};
const root = dv.el("div", "", { cls: "meal-action-group reading-action-group" });
const status = document.createElement("div");
status.className = "meal-action-status";
root.appendChild(status);
const setStatus = (message, isError = false) => {
  status.textContent = message || "";
  status.dataset.state = isError ? "error" : "ok";
};
const row = document.createElement("div");
row.className = "meal-chip-row meal-chip-row-compact";
root.appendChild(row);
const addBtn = document.createElement("button");
addBtn.type = "button";
addBtn.className = "meal-chip meal-chip--combo";
addBtn.textContent = `新增${category}条目`;
addBtn.addEventListener("click", async () => {
  try {
    await appendEntry();
    setStatus(`${category}已追加 1 条`);
  } catch (error) {
    console.error(error);
    setStatus(error?.message || String(error), true);
  }
});
row.appendChild(addBtn);
const removeBtn = document.createElement("button");
removeBtn.type = "button";
removeBtn.className = "meal-chip meal-chip--toggle-no";
removeBtn.textContent = "删去最后一条";
removeBtn.addEventListener("click", async () => {
  try {
    await removeLastEntry();
    setStatus(`${category}已删除最后一条`);
  } catch (error) {
    console.error(error);
    setStatus(error?.message || String(error), true);
  }
});
row.appendChild(removeBtn);
const clearBtn = document.createElement("button");
clearBtn.type = "button";
clearBtn.className = "meal-chip meal-chip--exercise-clear";
clearBtn.textContent = "清空全部";
clearBtn.addEventListener("click", async () => {
  try {
    await clearEntries();
    setStatus(`${category}已清空全部（真清空）`);
  } catch (error) {
    console.error(error);
    setStatus(error?.message || String(error), true);
  }
});
row.appendChild(clearBtn);
dv.paragraph("> [!tip] 默认仅保留 1 条；支持新增、删去最后一条、清空全部。");

},
// Block 12
async function(dv, app, memo) {
const p = dv.current();
const text = await dv.io.load(p.file.path);
const metrics = {expense: 0, income: 0, manual: 0, effective: 0, largeCount: 0, largeAmount: 0};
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
    if (cols.length >= 5 && cols[0] && cols[0] !== "分类" && cols[0] !== "---") {
      metrics.manual += Number(cols[2] || 0);
      metrics.effective += Number(cols[3] || 0);
    }
  }
}
for (const line of sliceBetween("<!-- FINANCE_DETAIL_START -->", "<!-- FINANCE_DETAIL_END -->").split(/\r?\n/)) {
  if (!line.trim().startsWith("|")) continue;
  const cols = line.split("|").slice(1, -1).map(v => v.trim());
  if (cols.length >= 7 && cols[4] !== "收支" && cols[4] !== "---" && cols[4] !== "-") {
    if (cols[4] === "expense") metrics.expense += Number(cols[5] || 0);
    if (cols[4] === "income") metrics.income += Number(cols[5] || 0);
  }
}
for (const line of sliceBetween("<!-- FINANCE_LARGE_START -->", "<!-- FINANCE_LARGE_END -->").split(/\r?\n/)) {
  if (!line.trim().startsWith("|")) continue;
  const cols = line.split("|").slice(1, -1).map(v => v.trim());
  if (cols.length >= 7 && cols[4] !== "金额" && cols[4] !== "---" && cols[4] !== "0.00") {
    metrics.largeCount += 1;
    metrics.largeAmount += Number(cols[4] || 0);
  }
}
const cards = [
  ["最终支出", `¥${metrics.effective.toFixed(2)}`, "自动 + 手工修正后"],
  ["总收入", `¥${metrics.income.toFixed(2)}`, "当天入账"],
  ["手工差额", `¥${metrics.manual.toFixed(2)}`, "仅补录 / 修正"],
  ["大额支出", `${metrics.largeCount} 笔`, `累计 ¥${metrics.largeAmount.toFixed(2)}`],
  ["待核对", String((p.finance_review_status ?? "pending") !== "done" ? 1 : 0), "未完成则仍需复核"]
];
const grid = dv.el("div", "", { cls: "dashboard-metric-grid" });
grid.setAttribute("style", "display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:12px 0 16px;");
grid.innerHTML = cards.map(([label, value, meta]) => {
  let html = '<div class="dashboard-metric-card qi-dv-010" style="padding:14px 16px;border-radius:14px;">';
  html += '<div class="dashboard-metric-label qi-dv-011" style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;">' + label + '</div>';
  html += '<div class="dashboard-metric-value qi-dv-012" style="margin-top:8px;font-size:28px;font-weight:700;">' + value + '</div>';
  html += '<div class="dashboard-metric-meta qi-dv-013" style="margin-top:6px;font-size:12px;">' + meta + '</div>';
  html += '</div>';
  return html;
}).join("");
if (Number(p.finance_unclassified_count ?? 0) > 0 || Number(p.finance_large_unreviewed_count ?? 0) > 0) {
  const warn = dv.el("div", "", { cls: "dashboard-alert dashboard-alert-warn" });
  warn.setAttribute("style", "margin:8px 0 14px;padding:12px 14px;border-radius:12px;background:var(--hu-warning-soft, rgba(162,138,228,.14));border:1px solid var(--hu-border, rgba(139,123,224,.26));color:var(--hu-warning, var(--qi-accent, #5a4d8a));");
  warn.innerHTML = '<strong>今日仍有待处理项</strong><span>未分类 ' + Number(p.finance_unclassified_count ?? 0) + ' 笔 · 大额待备注 ' + Number(p.finance_large_unreviewed_count ?? 0) + ' 笔</span>';
}

},
// Block 13
async function(dv, app, memo) {
const targetPath = dv.currentFilePath;
const resolveFile = () => {
  const path = String(targetPath || dv.current().file.path || "").trim();
  return app.vault.getAbstractFileByPath(path);
};
const locateMiscSection = (text) => {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => /^###\s+/.test(line.trim()) && line.includes("其他事项"));
  if (start < 0) throw new Error("未找到其他事项区块");
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^###\s+/.test(lines[i].trim()) || /^##\s+/.test(lines[i].trim())) {
      end = i;
      break;
    }
  }
  const markerStart = lines.findIndex((line, idx) => idx > start && idx < end && line.trim() === "<!-- MISC_ITEMS_START -->");
  const markerEnd = lines.findIndex((line, idx) => idx > start && idx < end && line.trim() === "<!-- MISC_ITEMS_END -->");
  if (markerStart < 0 || markerEnd <= markerStart) throw new Error("未找到其他事项标记");
  return { lines, markerStart, markerEnd };
};
const listItemBlocks = (lines, markerStart, markerEnd) => {
  const starts = [];
  for (let i = markerStart + 1; i < markerEnd; i++) {
    if (/^#####\s+/.test(lines[i].trim())) starts.push(i);
  }
  const blocks = [];
  for (let i = 0; i < starts.length; i++) {
    let s = starts[i];
    while (s > markerStart + 1 && lines[s - 1].trim() === "") s -= 1;
    let e = i + 1 < starts.length ? starts[i + 1] : markerEnd;
    while (e < markerEnd && lines[e].trim() === "") e += 1;
    blocks.push({ start: s, end: e });
  }
  return blocks;
};
const nextIndex = (lines, markerStart, markerEnd) => {
  let maxN = 0;
  const reg = /^#####\s*其他事项\s*(\d+)\s*$/;
  for (let i = markerStart + 1; i < markerEnd; i++) {
    const m = lines[i].trim().match(reg);
    if (m) maxN = Math.max(maxN, Number(m[1] || 0));
  }
  return maxN + 1;
};
const makeItemBlock = (index) => [
  `##### 其他事项 ${index}`,
  `> [!summary]- 事项卡`,
  `> 条目:: `,
  `> 详情:: `,
  `> 备注:: `,
  ``,
];
const snapshotViewport = () => {
  const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
  const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
  return container ? { top: container.scrollTop, left: container.scrollLeft } : null;
};
const restoreViewport = (state) => {
  if (!state) return;
  const apply = () => {
    const activeLeaf = app.workspace.getLeavesOfType("markdown").find(leaf => leaf.view?.containerEl?.contains(dv.container));
    const container = activeLeaf?.view?.contentEl?.querySelector(".cm-scroller") || activeLeaf?.view?.contentEl?.querySelector(".markdown-preview-view");
    if (container) {
      container.scrollTop = state.top ?? 0;
      container.scrollLeft = state.left ?? 0;
    }
  };
  requestAnimationFrame(apply);
  setTimeout(apply, 30);
  setTimeout(apply, 120);
};
const applyEdit = async (mutator) => {
  const file = resolveFile();
  if (!file) throw new Error("所属笔记已不存在，操作已停止");
  const viewport = snapshotViewport();
  await app.vault.process(file, mutator);
  restoreViewport(viewport);
};
const appendItem = async () => {
  await applyEdit((text) => {
    const ctx = locateMiscSection(text);
    const lines = [...ctx.lines];
    const idx = nextIndex(lines, ctx.markerStart, ctx.markerEnd);
    lines.splice(ctx.markerEnd, 0, "", ...makeItemBlock(idx));
    return lines.join("\n");
  });
};
const removeLastItem = async () => {
  let removed = false;
  await applyEdit((text) => {
    const ctx = locateMiscSection(text);
    const lines = [...ctx.lines];
    const blocks = listItemBlocks(lines, ctx.markerStart, ctx.markerEnd);
    if (!blocks.length) return text;
    const last = blocks[blocks.length - 1];
    lines.splice(last.start, last.end - last.start);
    removed = true;
    return lines.join("\n");
  });
  if (!removed) throw new Error("当前没有可删除的其他事项");
};
const clearItems = async () => {
  await applyEdit((text) => {
    const ctx = locateMiscSection(text);
    const lines = [...ctx.lines];
    lines.splice(ctx.markerStart + 1, ctx.markerEnd - ctx.markerStart - 1);
    return lines.join("\n");
  });
};
const root = dv.el("div", "", { cls: "meal-action-group misc-action-group" });
const status = document.createElement("div");
status.className = "meal-action-status";
root.appendChild(status);
const setStatus = (message, isError = false) => {
  status.textContent = message || "";
  status.dataset.state = isError ? "error" : "ok";
};
const row = document.createElement("div");
row.className = "meal-chip-row";
root.appendChild(row);
const btns = [
  { label: "新增空白事项卡", cls: "meal-chip--exercise-combo", act: appendItem, done: "已新增空白事项卡" },
  { label: "删去最后一条", cls: "meal-chip--toggle-no", act: removeLastItem, done: "已删除最后一条其他事项" },
  { label: "清空全部", cls: "meal-chip--exercise-clear", act: clearItems, done: "已清空全部其他事项（真清空）" },
];
for (const item of btns) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `meal-chip ${item.cls}`.trim();
  btn.textContent = item.label;
  btn.addEventListener("click", async () => {
    try {
      await item.act();
      setStatus(item.done);
    } catch (error) {
      console.error(error);
      setStatus(error?.message || String(error), true);
    }
  });
  row.appendChild(btn);
}
dv.paragraph("> [!tip] 用于记录不属于前述模块的临时事项。支持新增空白卡、删最后一条、真清空。");

},
// Block 14
async function(dv, app, memo) {
const text = await dv.io.load(dv.current().file.path);
const sectionMatch = text.match(/##\s*8\s*每日复盘[\s\S]*?(?=\n##\s|\Z)/);
const section = sectionMatch ? sectionMatch[0] : "";
const esc = (s) => String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const clean = (value) => {
  let t = String(value || "").trim();
  t = t.replace(/```[\s\S]*$/m, "").trim();
  t = t.replace(/`{2,}.*$/m, "").trim();
  t = t.replace(/`{0,3}\s*dataviewjs\b.*$/i, "").trim();
  t = t.replace(/^>\s*[^\n:]{1,40}::\s*/m, "").trim();
  return t;
};
const read = (key, fallback = "") => {
  const re = new RegExp(`^>\\s*${esc(key)}::\\s*([^\\r\\n]*)$`, "m");
  const m = section.match(re);
  return m ? clean(m[1] || "") : fallback;
};
const sleep = Number(read("睡眠时长_小时", "0")) || 0;
const weight = Number(read("体重_kg", "0")) || 0;
const reviewCards = [
  ["工作复盘", read("工作复盘", "待补充"), "var(--hu-link, var(--qi-accent, #4c7fd6))", "var(--hu-accent-soft, rgba(76,127,214,.14))"],
  ["饮食复盘", read("饮食复盘", "待补充"), "var(--qi-success, #2f9b66)", "var(--hu-success-soft, rgba(47,155,102,.14))"],
  ["开销复盘", read("开销复盘", "待补充"), "var(--hu-warning, var(--qi-danger, #b67a2c))", "var(--hu-warning-soft, rgba(182,122,44,.14))"],
  ["今日收获", read("今日收获", "待补充"), "var(--hu-link, var(--qi-accent, #6f5ad6))", "var(--hu-accent-soft, rgba(111,90,214,.14))"],
  ["明日改进", read("明日改进", "待补充"), "var(--qi-danger, #c25572)", "var(--hu-danger-soft, rgba(194,85,114,.14))"]
];
const grid = dv.el("div", "", { cls: "reading-card-grid" });
grid.innerHTML = reviewCards.map(([title, content, color, bg]) => `
  <div class="reading-card diary-review-card" style="--diary-review-tint:${bg};--diary-review-title:${color};border-color:var(--diary-review-tint);background:linear-gradient(180deg,var(--hu-surface, rgba(255,255,255,.9)),var(--diary-review-tint));">
    <div class="reading-card-title" style="color:var(--diary-review-title);">${title}</div>
    <div class="reading-card-meta qi-dv-014" style="margin-top:6px;line-height:1.55;">${content || "待补充"}</div>
  </div>
`).join("");
const metric = dv.el("div", "", { cls: "dashboard-metric-grid" });
metric.setAttribute("style", "display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin:10px 0 0;");
metric.innerHTML = `
  <div class="dashboard-metric-card qi-dv-015" style="padding:12px 14px;border-radius:12px;">
    <div class="dashboard-metric-label qi-dv-007" style="font-size:12px;">睡眠时长</div>
    <div class="dashboard-metric-value qi-dv-008" style="margin-top:6px;font-size:26px;font-weight:700;">${sleep.toFixed(1)} h</div>
    <div class="dashboard-metric-meta qi-dv-009" style="font-size:12px;">${sleep >= 7 ? "恢复尚可" : "建议提高睡眠"}</div>
  </div>
  <div class="dashboard-metric-card qi-dv-016" style="padding:12px 14px;border-radius:12px;">
    <div class="dashboard-metric-label qi-dv-002" style="font-size:12px;">体重</div>
    <div class="dashboard-metric-value qi-dv-003" style="margin-top:6px;font-size:26px;font-weight:700;">${weight ? weight.toFixed(1) : "0.0"} kg</div>
    <div class="dashboard-metric-meta qi-dv-004" style="font-size:12px;">每日记录便于观察趋势</div>
  </div>`;

}
];
