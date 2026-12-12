const app = dv.app;
const dataFile = app.vault.getAbstractFileByPath("scripts/diary-memo/data.js");
const renderFile = app.vault.getAbstractFileByPath("scripts/diary-memo/render.js");
const cfgFile = app.vault.getAbstractFileByPath("scripts/diary-shared/config.js");
const uiFile = app.vault.getAbstractFileByPath("scripts/diary-shared/tag-ui.js");
if (!dataFile || !renderFile) throw new Error("缺少随心记工作台脚本");
return Promise.all([
  app.vault.cachedRead(dataFile),
  app.vault.cachedRead(renderFile),
  cfgFile ? app.vault.cachedRead(cfgFile) : Promise.resolve(""),
  uiFile ? app.vault.cachedRead(uiFile) : Promise.resolve("")
]).then(async ([dataSrc, renderSrc, cfgSrc, uiSrc]) => {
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
  const memoApi = new Function("app", dataSrc)(app);
  return new Function("dv", "input", "memoApi", renderSrc)(dv, input || {}, memoApi);
});
