// Keep this loader promise-based: older Dataview versions wrap async text without returning it.
const key = Symbol.for("diaryos.diary.views.v1");
const runtimePath = "scripts/diary-views/runtime.js";
const file = dv.app.vault.getAbstractFileByPath(runtimePath);
if (!file) throw new Error("缺少日记共享视图：" + runtimePath);
const stamp = file.stat.mtime + ":" + file.stat.size;
let state = dv.app[key];
if (!state || state.stamp !== stamp || typeof state.run !== "function") {
  state = { stamp };
  state.promise = dv.app.vault.read(file).then(source => new Function("app", source)(dv.app));
  state.promise.catch(() => { if (dv.app[key] === state) delete dv.app[key]; });
  state.run = (context, args) => {
    const current = context.app.vault.getAbstractFileByPath(runtimePath);
    const version = current ? current.stat.mtime + ":" + current.stat.size : "missing";
    if (version !== state.stamp) return context.view("scripts/diary-views", args);
    return state.promise.then(runtime => runtime.run(context, args));
  };
  dv.app[key] = state;
}
return state.run(dv, input);
