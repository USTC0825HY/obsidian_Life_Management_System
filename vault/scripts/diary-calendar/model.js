// The UI supplies local calendar dates. Work in UTC only for date arithmetic,
// so moving between weeks never depends on daylight saving transitions.
const DAY = 86400000;
const pad = n => String(n).padStart(2, "0");
const iso = ms => new Date(ms).toISOString().slice(0, 10);

function today(now = new Date()) {
  return [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join("-");
}

function dateMs(date) {
  const n = Date.parse(date + "T00:00:00Z");
  if (!Number.isFinite(n) || iso(n) !== date) throw new RangeError("日期无效");
  return n;
}

function getMonthGrid(year, month) {
  const start = dateMs(year + "-" + pad(month) + "-01");
  const offset = (new Date(start).getUTCDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => iso(start + (i - offset) * DAY));
}

function shiftMonth(date, delta) {
  if (!Number.isInteger(delta)) throw new RangeError("月份偏移必须是整数");
  const d = new Date(dateMs(date));
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + delta + 1, 0);
  d.setUTCDate(Math.min(day, d.getUTCDate()));
  return iso(d.getTime());
}

function dayStatus(day, asOf) {
  if (day.error) return "error";
  if (day.date > asOf && (day.active || day.planCount)) return "future";
  if (day.active) {
    if (day.done === day.active) return "done";
    if (day.done || day.partial) return "partial";
    return "pending";
  }
  return day.hasDiary ? "recorded" : "empty";
}

function summarize(days, monthKey, asOf) {
  const summary = {
    diaryDays: 0, reflectionDays: 0, active: 0, done: 0, partial: 0,
    memos: 0, futureDays: 0, incomplete: false
  };
  for (const day of Object.values(days)) {
    if (!day.date.startsWith(monthKey + "-")) continue;
    if (day.error || day.memo.error) summary.incomplete = true;
    if (day.date > asOf) {
      if (day.active || day.planCount) summary.futureDays++;
      continue;
    }
    if (day.hasDiary) summary.diaryDays++;
    if (day.reflection) summary.reflectionDays++;
    summary.active += day.active;
    summary.done += day.done;
    summary.partial += day.partial;
    summary.memos += day.memo.total;
  }
  return summary;
}

return { today, getMonthGrid, shiftMonth, dayStatus, summarize };
