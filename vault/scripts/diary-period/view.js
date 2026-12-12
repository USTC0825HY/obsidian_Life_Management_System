const app = dv.app;
const paths = ["scripts/diary-period/model.js", "scripts/diary-plan/data.js", "scripts/diary-period/render.js"];
const files = paths.map(path => app.vault.getAbstractFileByPath(path));
if (files.some(file => !file)) throw new Error("缺少周期统计脚本");
const cfgFile = app.vault.getAbstractFileByPath("scripts/diary-shared/config.js");
const uiFile = app.vault.getAbstractFileByPath("scripts/diary-shared/tag-ui.js");
const stamp = [...files, cfgFile, uiFile].filter(Boolean).map(file => file.stat.mtime + ":" + file.stat.size).join("|");
const symbol = Symbol.for("diaryos.diary.period.scripts");
if (app[symbol]?.stamp !== stamp) {
  const promise = Promise.all([
    ...files.map(file => app.vault.read(file)),
    cfgFile ? app.vault.cachedRead(cfgFile) : Promise.resolve(""),
    uiFile ? app.vault.cachedRead(uiFile) : Promise.resolve("")
  ]).then(async ([model, data, render, cfgSrc, uiSrc]) => {
    if (cfgSrc) {
      const cfgSym = Symbol.for("diaryos.diary.sharedConfig.api.v1");
      app[cfgSym] = new Function("app", cfgSrc)(app);
      await app[cfgSym].loadConfig();
    }
    if (uiSrc) {
      app[Symbol.for("diaryos.diary.sharedTagUi.v1")] = new Function("app", uiSrc)(app);
    }
    return {
      model: new Function(model)(),
      api: new Function("app", data)(app),
      render: new Function("dv", "input", "model", "api", render)
    };
  });
  app[symbol] = {stamp, promise};
  promise.catch(() => { if (app[symbol]?.promise === promise) delete app[symbol]; });
}
return app[symbol].promise.then(async ({model, api, render}) => {
  await api.ensureSharedConfig?.();
  return render(dv, input, model, api);
});
