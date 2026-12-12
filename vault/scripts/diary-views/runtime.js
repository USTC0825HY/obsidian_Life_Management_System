// Shared by all diary blocks in this vault. Cache is bounded and invalidated by file metadata.
const modules = new Map();
const bodies = new Map();
const parsed = new Map();
const stats = { reads: 0, hits: 0, parses: 0, parseHits: 0 };
function remember(map, key, value, limit = 512) {
  map.delete(key); map.set(key, value);
  while (map.size > limit) map.delete(map.keys().next().value);
  return value;
}
function stamp(file) { return file ? `${file.stat.mtime}:${file.stat.size}` : "missing"; }
async function load(dv, request, origin) {
  const target = dv.io.normalize(request, origin);
  const file = app.vault.getAbstractFileByPath(target);
  if (!file) return undefined;
  const version = stamp(file);
  const cached = bodies.get(target);
  if (cached?.version === version) { stats.hits++; return cached.promise; }
  stats.reads++;
  const entry = { version, promise: dv.io.load(request, origin) };
  remember(bodies, target, entry);
  try { return await entry.promise; }
  catch (error) { if (bodies.get(target) === entry) bodies.delete(target); throw error; }
}
function memo(key, text, parse) {
  let entry = parsed.get(text);
  if (!entry) entry = remember(parsed, text, new Map(), 256);
  if (entry.has(key)) { stats.parseHits++; return entry.get(key); }
  stats.parses++;
  return remember(entry, key, parse(), 32);
}
async function run(dv, input) {
  if (!/^(daily|weekly|monthly|yearly)$/.test(input?.period)) throw new Error("无效日记周期");
  if (input.block === "navigation" && input.period === "weekly") {
    const current = dv.current();
    const year = Number(current.week_year ?? current.year);
    const week = Number(current.week);
    const start = window.moment().isoWeekYear(year).isoWeek(week).startOf("isoWeek");
    if (!Number.isFinite(year) || week < 1 || week > 53 || start.isoWeekYear() !== year) throw new Error("无效 ISO 周日期");
    dv.paragraph(`← [[日记/周记/${start.clone().subtract(1,"week").format("GGGG-[W]WW")}|上一周]] · [[日记/00_日记中心|日记中心]] · [[日记/周记/${start.clone().add(1,"week").format("GGGG-[W]WW")}|下一周]] →`);
    return;
  }
  if (!Number.isInteger(input.block) || input.block < 0 || input.block > 20) throw new Error("无效日记区块");
  const sourcePath = `scripts/diary-views/${input.period}.js`;
  const file = app.vault.getAbstractFileByPath(sourcePath);
  if (!file) throw new Error("缺少日记区块：" + sourcePath);
  const version = stamp(file);
  let entry = modules.get(sourcePath);
  if (!entry || entry.version !== version) {
    entry = { version, promise: app.vault.read(file).then(source => new Function(source)()) };
    remember(modules, sourcePath, entry, 64);
    entry.promise.catch(() => { if (modules.get(sourcePath) === entry) modules.delete(sourcePath); });
  }
  const owner = dv.currentFilePath;
  // A facade leaves Dataview's renderer and lifecycle intact while sharing immutable read results.
  const local = Object.create(dv);
  local.currentFilePath = owner;
  local.io = Object.create(dv.io);
  local.io.load = (request, origin) => load(dv, request, origin ?? owner);
  const fn = (await entry.promise)[input.block];
  if (typeof fn !== "function") throw new Error("日记区块不存在：" + input.block);
  return fn(local, app, memo);
}
return { run, stats };
