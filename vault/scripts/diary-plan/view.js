// Preload shared configuration and compile script cleanly using mtime:size cache.
const path = input?.view === "home" ? "scripts/diary-plan/home.js" : "scripts/diary-plan/render.js";
const file = dv.app.vault.getAbstractFileByPath(path);
if (!file) throw new Error("缺少日记视图：" + path);
const cfgFile = dv.app.vault.getAbstractFileByPath("scripts/diary-shared/config.js");
const uiFile = dv.app.vault.getAbstractFileByPath("scripts/diary-shared/tag-ui.js");
const AsyncFunction = Object.getPrototypeOf(async function() {}).constructor;

const fileStamp = file.stat ? `${file.stat.mtime || 0}:${file.stat.size || 0}` : "";
const fnSym = Symbol.for("diaryos.diary.plan.viewCache.v1");
const fnCache = dv.app[fnSym] ??= new Map();
const cachedEntry = fileStamp && fnCache.get(path);

return Promise.all([
  cachedEntry && cachedEntry.stamp === fileStamp ? Promise.resolve("") : dv.app.vault.cachedRead(file),
  cfgFile ? dv.app.vault.cachedRead(cfgFile) : Promise.resolve(""),
  uiFile ? dv.app.vault.cachedRead(uiFile) : Promise.resolve("")
]).then(async ([source, cfgSrc, uiSrc]) => {
  if (cfgSrc) {
    const cfgSym = Symbol.for("diaryos.diary.sharedConfig.api.v1");
    const stamp = `${cfgFile.stat?.mtime || 0}:${cfgFile.stat?.size || 0}`;
    if (!dv.app[cfgSym] || dv.app[Symbol.for("diaryos.diary.sharedConfig.stamp.v1")] !== stamp) {
      dv.app[cfgSym] = new Function("app", cfgSrc)(dv.app);
      dv.app[Symbol.for("diaryos.diary.sharedConfig.stamp.v1")] = stamp;
    }
    await dv.app[cfgSym].loadConfig();
  }
  if (uiSrc) {
    const uiSym = Symbol.for("diaryos.diary.sharedTagUi.v1");
    const uStamp = `${uiFile.stat?.mtime || 0}:${uiFile.stat?.size || 0}`;
    if (!dv.app[uiSym] || dv.app[Symbol.for("diaryos.diary.sharedTagUi.stamp.v1")] !== uStamp) {
      dv.app[uiSym] = new Function("app", uiSrc)(dv.app);
      dv.app[Symbol.for("diaryos.diary.sharedTagUi.stamp.v1")] = uStamp;
    }
  }
  let fn = cachedEntry && cachedEntry.stamp === fileStamp ? cachedEntry.fn : null;
  if (!fn) {
    fn = new AsyncFunction("dv", "input", "app", source);
    if (fileStamp) fnCache.set(path, { stamp: fileStamp, fn });
  }
  return fn(dv, input, dv.app);
});
