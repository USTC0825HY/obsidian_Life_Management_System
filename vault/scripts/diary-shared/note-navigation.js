// Vault-relative navigation. Evaluate with new Function("app", "ui", source)(app, ui).
const vault = app.vault;
const pending = app[Symbol.for("diaryos.diary.navigation.pending.v1")] ??= new Map();
const loaded = new Map();
const templates = {
  daily: "模板/日记模板.md",
  weekly: "模板/周记模板.md",
  quarterly: "模板/季记模板.md",
  yearly: "模板/年记模板.md"
};

const lookup = path => vault.getAbstractFileByPath(path);
const read = file => vault.cachedRead ? vault.cachedRead(file) : vault.read(file);

async function script(path, compile) {
  const file = lookup(path);
  if (!file) throw new Error("找不到脚本 " + path);
  const stamp = [file.stat?.mtime, file.stat?.size].join(":");
  const cached = loaded.get(path);
  if (cached?.stamp === stamp) return cached.promise;
  const promise = Promise.resolve(read(file)).then(compile);
  loaded.set(path, { stamp, promise });
  try { return await promise; }
  catch (error) {
    if (loaded.get(path)?.promise === promise) loaded.delete(path);
    throw error;
  }
}

const plan = () => script("scripts/diary-plan/data.js", src => new Function("app", src)(app));
const memo = () => script("scripts/diary-memo/data.js", src => new Function("app", src)(app));
const periods = () => script("scripts/diary-period/model.js", src => new Function(src)());

async function periodKey(date, kind) {
  if (!(await plan()).validDate(date)) return "";
  return (await memo()).periodKey(date, kind);
}

async function diaryDate(path) {
  if (typeof path !== "string" || !path.startsWith("日记/") || !path.endsWith(".md")) return "";
  const api = await plan();
  const date = path.slice(-13, -3);
  if (api.validDate(date) && api.dailyPath(date) === path) return date;
  try { return (await api.taskData()).sourceForPath(path)?.date || ""; }
  catch (_) { return ""; }
}

async function validKey(kind, key) {
  if (typeof key !== "string") return false;
  if (kind === "daily") return (await plan()).validDate(key);
  if (kind === "weekly") return (await periods()).weekMeta(key)?.key === key;
  if (kind === "quarterly") return (await periods()).quarterMeta(key)?.key === key;
  if (kind === "monthly") return /^\d{4}-(?:0[1-9]|1[0-2])$/.test(key);
  return kind === "yearly" && /^\d{4}$/.test(key);
}

function note(path) {
  const file = lookup(path);
  if (file && Array.isArray(file.children)) throw new Error("同名文件夹占用了笔记路径 " + path);
  return file || null;
}

async function dailyPaths(date, canonical) {
  const paths = new Set();
  if (note(canonical)) paths.add(canonical);
  let matches;
  try {
    const tasks = await (await plan()).taskData();
    matches = tasks.sources(day => day === date);
  } catch (_) {
    if (paths.size) return [...paths];
    throw new Error("暂时无法核对历史日记，已暂停新建。请检查待办脚本。");
  }
  for (const item of matches) {
    if (note(item.path)) paths.add(item.path);
  }
  return [...paths];
}

async function existing(kind, key, path) {
  if (kind !== "daily") return note(path);
  const paths = await dailyPaths(key, path);
  if (!paths.length) return null;
  const selected = paths.length === 1 ? paths[0] : await ui.choose(paths);
  if (!selected || !paths.includes(selected)) return false;
  const file = note(selected);
  if (!file) throw new Error("日记位置已变更，请刷新后重试。");
  return file;
}

function timestamp() {
  const now = new Date();
  const parts = [now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()];
  return String(now.getFullYear()) + parts.map(n => String(n).padStart(2, "0")).join("");
}

async function renderTemplate(kind, key) {
  const path = templates[kind];
  const file = note(path);
  if (!file) throw new Error("找不到模板 " + path);
  const source = await read(file);
  if (!source?.trim()) throw new Error("模板为空 " + path);
  const tokens = { YYYYMMDDHHmmss: timestamp(), YYYY: key.slice(0, 4) };
  if (kind === "daily" || kind === "weekly") {
    const iso = kind === "daily" ? await periodKey(key, "weekly") : key;
    tokens.GGGG = iso.slice(0, 4);
    tokens.WW = iso.slice(-2);
    tokens.W = String(Number(tokens.WW));
  }
  if (kind === "daily") {
    tokens["YYYY-MM-DD"] = key;
    tokens.dddd = "星期" + "日一二三四五六"[new Date(key + "T00:00:00Z").getUTCDay()];
    tokens.Q = (await periodKey(key, "quarterly")).slice(-1);
  }
  if (kind === "quarterly") {
    tokens.Q = key.slice(-1);
    tokens["YYYY-[Q]Q"] = key;
  }
  const required = new Set({
    daily: ["YYYY-MM-DD", "GGGG", "WW", "YYYY", "dddd", "Q"],
    weekly: ["GGGG", "WW", "YYYYMMDDHHmmss"],
    quarterly: ["YYYY", "Q", "YYYYMMDDHHmmss"],
    yearly: ["YYYY", "YYYYMMDDHHmmss"]
  }[kind]);
  const text = source.replace(/\{\{\s*date:([^{}]+?)\s*\}\}/gi, (_, format) => {
    if (!Object.prototype.hasOwnProperty.call(tokens, format)) throw new Error("模板中存在不支持的日期格式 " + format);
    required.delete(format);
    return tokens[format];
  });
  if (required.size || text.includes("{{") || text.includes("}}")) {
    throw new Error("模板日期字段不完整，请检查 " + path);
  }
  if (kind === "daily" && ((await plan()).dailyLayout(file, text) !== "plan-v2" ||
      !text.split(/\r?\n/).some(line => line.trim() === "date: " + key))) {
    throw new Error("日记模板缺少正确的 date 或 diary_layout: plan-v2。");
  }
  return text;
}

async function ensureFolder(path) {
  const parts = path.split("/");
  for (let i = 1; i < parts.length; i++) {
    const folder = parts.slice(0,i).join("/");
    const current = lookup(folder);
    if (current) {
      if (!Array.isArray(current.children)) throw new Error("同名文件占用了目标文件夹 " + folder);
      continue;
    }
    try { await vault.createFolder(folder); }
    catch (error) {
      if (!Array.isArray(lookup(folder)?.children)) throw error;
    }
  }
}

async function resolveAndOpen(kind, key, path, opts) {
  let file = await existing(kind, key, path);
  if (file === false) return null;
  if (!file && kind === "monthly") {
    await ui.showMonth(key);
    return null;
  }
  if (!file) {
    const content = await renderTemplate(kind, key);
    if (!await ui.confirm(path)) return null;
    // Another view, Calendar or a sync may have supplied a note during the prompt.
    file = await existing(kind, key, path);
    if (file === false) return null;
    if (!file) {
      await ensureFolder(path);
      file = await existing(kind, key, path);
      if (file === false) return null;
      if (!file) {
        try { file = await vault.create(path, content); }
        catch (error) {
          file = note(path);
          if (!file) throw error;
        }
      }
    }
  }
  await ui.open(file, opts);
  return file;
}

function fail(error) {
  ui.notify(error?.message || "无法打开笔记，请刷新后重试。");
  return null;
}

async function openPeriodNote(kind, key, opts = {}) {
  try {
    if (!await validKey(kind, key)) throw new Error("无效的日期或周期，请重新选择。");
    const path = (await memo()).notePathForPeriod(kind, key);
    if (!path) throw new Error("无法定位周期笔记。");
    if (pending.has(path)) return pending.get(path);
    const work = resolveAndOpen(kind, key, path, opts).catch(fail);
    pending.set(path, work);
    try { return await work; }
    finally { pending.delete(path); }
  } catch (error) { return fail(error); }
}

async function openMemoForDate(date) {
  try {
    if (!await validKey("daily", date)) throw new Error("无效的随心记日期。");
    const plugin = app.plugins?.getPlugin?.("quick-memo") ?? app.plugins?.plugins?.["quick-memo"];
    if (typeof plugin?.openWorkbenchForDate === "function") {
      try { return await plugin.openWorkbenchForDate(date); }
      catch (_) { ui.notify("随心记工作台暂时不可用，将尝试打开已有月流。"); }
    }
    const api = await memo();
    const file = note(api.STREAM_DIR + "/" + api.periodKey(date, "monthly") + ".md");
    if (!file) {
      ui.notify("此月尚无随心记流，可启用随心记工作台按日查看。");
      return null;
    }
    await ui.open(file, {});
    return file;
  } catch (error) { return fail(error); }
}

return {
  openPeriodNote,
  openDailyNote: (date, opts = {}) => openPeriodNote("daily", date, opts),
  openMemoForDate,
  periodKey,
  diaryDate
};
