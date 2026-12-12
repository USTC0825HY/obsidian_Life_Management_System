// Upgrade only an existing canonical period crossed by a genuine plan-mode daily entry.
return async function upgradePeriods(app, api, date, owner) {
  if (!api.validDate(date) || owner !== api.dailyPath(date)) return [];
  const diary = app.vault.getAbstractFileByPath(owner);
  if (!diary || api.dailyLayout(diary, await app.vault.cachedRead(diary)) !== "plan-v2") return [];
  const stamp = file => file.stat.mtime + ":" + file.stat.size;
  const stateKey = Symbol.for("diaryos.diary.period.upgrade.v2");
  const state = app[stateKey] ??= {inFlight:new Map(), seen:new Map(), sources:null};
  const dir = "scripts/diary-period/";
  const paths = [dir + "legacy-blocks.json", dir + "model.js", dir + "upgrade.js"];
  const version = paths.map(path => app.vault.getAbstractFileByPath(path)).filter(Boolean).map(stamp).join("|");
  if (state.sources?.version !== version) {
    const promise = Promise.all(paths.slice(0,2).map(path => app.vault.adapter.read(path)))
      .then(([catalog, model]) => ({known:JSON.parse(catalog), periodKey:new Function(model)().periodKey}));
    state.sources = {version,promise};
    promise.catch(() => { if (state.sources?.promise === promise) state.sources = null; });
  }
  const {known, periodKey} = await state.sources.promise;
  const ranges = [
    ["weekly", "周记", "Week", periodKey(date,"weekly")],
    ["quarterly", "季记", "Quarter", periodKey(date,"quarterly")],
    ["yearly", "年记", "Year", periodKey(date,"yearly")]
  ];
  async function exactDigest(body) {
    const bytes = new TextEncoder().encode(body.replace(/\r\n?/g,"\n").trim());
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,"0")).join("");
  }
  async function patch(before, kind, folder, tag, key) {
    const knownHeadings = known[kind];
    if (!knownHeadings) return before;
    const fm = before.match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/)?.[1];
    if (!fm || !fm.split(/\r?\n/).includes("tags: [Diary, " + tag + "]")) return before;
    const lines = before.split(/\r?\n/);
    if (!lines.includes("# " + key + " " + folder)) return before;
    const fences = /^ {0,3}([`]{3,}|~{3,})([^\r\n]*)\r?\n([\s\S]*?)^ {0,3}\1[ \t]*(?=\r?$)/gm;
    const blocks = [];
    let cursor = 0, heading;
    for (const block of before.matchAll(fences)) {
      for (const found of before.slice(cursor,block.index).matchAll(/^(#{2,3} [^\r\n]+)$/gm)) heading = found[1].trim();
      cursor = block.index + block[0].length;
      if (block[2].trim() !== "dataviewjs" || !Object.hasOwn(knownHeadings,heading || "")) continue;
      const rule = knownHeadings[heading];
      if (rule.hashes.includes(await exactDigest(block[3]))) {
        blocks.push({start:block.index, end:cursor, section:rule.section});
      }
    }
    const previouslyUpgraded = ["tasks","activity","finance"].every(section =>
      before.includes('await dv.view("scripts/diary-period", {kind:"' + kind + '", section:"' + section + '"});'));
    if (new Set(blocks.map(block=>block.section)).size < 2 && !(previouslyUpgraded && blocks.some(block => block.section === "manualStats"))) return before;
    const nl = before.includes("\r\n") ? "\r\n" : "\n";
    const call = section => 'await dv.view("scripts/diary-period", {kind:"' + kind + '", section:"' + section + '"});';
    const extraHours = !lines.some(line => /^### .*(?:时间管理|工时|工程)/.test(line));
    const reflectionHeading = /^## (?:5|8) 每周复盘[ \t]*(?=\r?$)/m;
    const addReflection = kind === "weekly" && !/section:\s*"reflections"/.test(before);
    let handledTasks = false;
    const changes = blocks.map(block => {
      const code = block.section === "manualStats"
        ? ['await dv.view("scripts/diary-views", {period:"' + kind + '", block:' + (kind === "monthly" ? 5 : 4) + '});']
        : [call(block.section)];
      if (block.section === "tasks" && !handledTasks) {
        handledTasks = true;
        if (extraHours) code.push('dv.header(3, "工作与工程脉络");',call("work"));
        if (addReflection && !reflectionHeading.test(before)) code.push('dv.header(3, "每日反思");',call("reflections"));
      }
      return {...block, text:["```dataviewjs",...code,"```"].join(nl)};
    });
    const review = addReflection && reflectionHeading.exec(before);
    if (review) {
      const at = review.index + review[0].length;
      changes.push({start:at,end:at,text:[ "", "", "### 每日反思", "", "```dataviewjs",call("reflections"),"```", "", "### 本周复盘"].join(nl)});
    }
    let after = before;
    for (const change of changes.sort((a,b) => b.start-a.start)) after = after.slice(0,change.start) + change.text + after.slice(change.end);
    return after;
  }
  async function update(kind, folder, tag, key) {
    const path = "日记/" + folder + "/" + key + ".md";
    const file = app.vault.getAbstractFileByPath(path);
    if (!file || state.seen.get(path) === version + "|" + stamp(file)) return null;
    if (state.inFlight.has(path)) return state.inFlight.get(path);
    const promise = (async () => {
      let changed = false;
      const race = new Error("周期页在更新期间发生变化");
      for (let attempt = 0; attempt < 2; attempt++) {
        const before = await app.vault.cachedRead(file);
        const after = await patch(before,kind,folder,tag,key);
        if (before === after) break;
        try {
          await app.vault.process(file,current => {
            if (current !== before) throw race;
            return after;
          });
          changed = true;
          break;
        } catch (error) {
          if (error !== race || attempt === 1) throw error;
        }
      }
      state.seen.set(path, version + "|" + stamp(file));
      if (state.seen.size > 128) state.seen.delete(state.seen.keys().next().value);
      return changed ? path : null;
    })();
    state.inFlight.set(path,promise);
    try { return await promise; }
    finally { if (state.inFlight.get(path) === promise) state.inFlight.delete(path); }
  }
  return (await Promise.all(ranges.map(args => update(...args)))).filter(Boolean);
};
