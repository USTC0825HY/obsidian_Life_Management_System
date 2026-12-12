const app = dv.app;
const dataFile = app.vault.getAbstractFileByPath("scripts/diary-plan/data.js");
const renderFile = app.vault.getAbstractFileByPath("scripts/diary-tasks/render.js");
const cfgFile = app.vault.getAbstractFileByPath("scripts/diary-shared/config.js");
const uiFile = app.vault.getAbstractFileByPath("scripts/diary-shared/tag-ui.js");
if (!dataFile || !renderFile) throw new Error("缺少日记待办视图脚本");
const taskStamp = [dataFile, renderFile].map(f => (f.stat ? `${f.stat.mtime || 0}:${f.stat.size || 0}` : "")).join("|");
const taskCacheSym = Symbol.for("diaryos.diary.tasks.viewCache.v1");
const cachedTask = taskStamp && taskStamp !== "|" && app[taskCacheSym]?.stamp === taskStamp ? app[taskCacheSym] : null;

return Promise.all([
  cachedTask ? Promise.resolve("") : app.vault.cachedRead(dataFile),
  cachedTask ? Promise.resolve("") : app.vault.cachedRead(renderFile),
  cfgFile ? app.vault.cachedRead(cfgFile) : Promise.resolve(""),
  uiFile ? app.vault.cachedRead(uiFile) : Promise.resolve("")
]).then(async ([data, render, cfgSrc, uiSrc]) => {
  if (cfgSrc) {
    const cfgSym = Symbol.for("diaryos.diary.sharedConfig.api.v1");
    const stamp = `${cfgFile.stat?.mtime || 0}:${cfgFile.stat?.size || 0}`;
    if (!app[cfgSym] || app[Symbol.for("diaryos.diary.sharedConfig.stamp.v1")] !== stamp) {
      app[cfgSym] = new Function("app", cfgSrc)(app);
      app[Symbol.for("diaryos.diary.sharedConfig.stamp.v1")] = stamp;
    }
    await app[cfgSym].loadConfig();
  }
  if (uiSrc) {
    const uiSym = Symbol.for("diaryos.diary.sharedTagUi.v1");
    const uStamp = `${uiFile.stat?.mtime || 0}:${uiFile.stat?.size || 0}`;
    if (!app[uiSym] || app[Symbol.for("diaryos.diary.sharedTagUi.stamp.v1")] !== uStamp) {
      app[uiSym] = new Function("app", uiSrc)(app);
      app[Symbol.for("diaryos.diary.sharedTagUi.stamp.v1")] = uStamp;
    }
  }
  let entry = cachedTask;
  if (!entry) {
    entry = {
      stamp: taskStamp,
      dataFn: new Function("app", data),
      renderFn: new Function("dv", "input", "tasks", "diary", render)
    };
    if (taskStamp && taskStamp !== "|") app[taskCacheSym] = entry;
  }
  const diary = entry.dataFn(app);
  return diary.taskData().then(tasks => entry.renderFn(dv, input, tasks, diary));
});
