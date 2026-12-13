// From the vault root: node scripts/_verify/verify_theme_v1.mjs
// No personal entries, settings or browser storage are opened. The adapter below can
// only serve the listed runtime modules and published presentation assets.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = "scripts/diary-theme/";
const plugin = ".obsidian/plugins/hy-theme/";
const calendar = ".obsidian/plugins/hy-calendar/";
const snippets = ".obsidian/snippets/";
const presets = {
  qingci:"bamboo", ocean:"waves", wisteria:"vine", sakura:"petals", amber:"maple",
  forest:"pine", midnight:"stars", monochrome:"grid",
  ustc:"campus", ccnu:"laurel", satellite:"orbit"
};
const ids = Object.keys(presets);
const modules = ["registry", "validation", "engine", "editor", "settings"];
const positions = ["paper", "sidebar", "calendar"];
const orbitHomeSlots = ["home-earth", "home-satellite", "home-satellite-compact", "home-lunar", "home-north", "home-north-small"];
const assets = ids.filter(id => id !== "qingci").flatMap(id =>
  (id === "satellite" ? positions.concat(orbitHomeSlots) : positions)
    .map(pos => root + "assets/" + id + "/" + pos + ".svg")
);
const themes = ids.map(id => root + "themes/" + id + ".json");
const code = modules.map(name => root + name + ".js");
const integrations = [
  snippets + "diary-dashboard-v2.css", "scripts/diary-tasks/view.css", "scripts/diary-memo/view.css",
  ".obsidian/plugins/quick-memo/styles.css", ".obsidian/plugins/diary-reminder/styles.css",
  "scripts/diary-views/daily.js", "scripts/diary-views/weekly.js"
];
const allowed = new Set([
  plugin + "manifest.json", plugin + "main.js", plugin + "styles.css",
  snippets + "qingci-ink.css", "scripts/diary-calendar/themes.js", calendar + "styles.css",
  "scripts/diary-shared/config.js", "日记/00_日记中心.md", ...assets, ...themes, ...code, ...integrations
]);
function read(path) {
  assert.ok(allowed.has(path), "Unexpected file request outside the static theme distribution");
  return readFileSync(path, "utf8").replace(/^\uFEFF/, "");
}
const clone = structuredClone;
const lib = {};
function load(path) {
  const src = read(path);
  assert.doesNotMatch(src, /\b(?:require|import)\s*\(\s*["'\x60](?:node:|fs\b|os\b|path\b|electron\b|child_process\b)/);
  assert.doesNotMatch(src, /\b(?:requestUrl|fetch|XMLHttpRequest|WebSocket|eval)\s*\(|\.vault\.(?:modify|create|delete|rename|process)\s*\(/);
  return src;
}
for (const path of code.slice(0, 3)) Object.assign(lib, new Function("lib", load(path))(lib));
const manifest = JSON.parse(read(plugin + "manifest.json"));
assert.equal(manifest.id, "hy-theme");
assert.equal(manifest.name, "Here·Yonder Theme");
assert.equal(manifest.author, "Here & Yonder");
assert.equal(manifest.isDesktopOnly, false);
const main = load(plugin + "main.js");
assert.deepEqual(lib.entries.map(t => t.id).sort(), [...ids].sort());
assert.equal(new Set(lib.entries.map(t => t.art)).size, ids.length);
assert.deepEqual(lib.orbitHomeSlots, orbitHomeSlots);
assert.equal(lib.entries.find(t=>t.id==="satellite").name, "地月之间");
assert.equal(lib.defaults.shared.theme, "qingci");
assert.equal(lib.defaults.custom.length, 0);
assert.deepEqual(lib.settings(null), lib.defaults);

for (const path of assets) {
  const svg = read(path);
  assert.match(svg, /<svg\b[^>]*\bviewBox=/);
  assert.match(svg, /<(?:path|circle)\b/);
  assert.doesNotMatch(svg, /<(?:script|foreignObject|image|iframe|style)\b|(?:href|on\w+)\s*=|url\s*\(|<!DOCTYPE|<!ENTITY/i);
}

const pairs = [
  ["text","background"], ["text","surface"], ["text","raised"], ["muted","surface"],
  ["muted","raised"], ["muted","secondary"], ["muted","accentSoft"], ["muted","warningSoft"],
  ["muted","successSoft"], ["muted","dangerSoft"], ["muted","track"], ["link","background"], ["link","surface"],
  ["link","accentSoft"], ["onAccent","accent"], ["onAccent","hover"],
  ["success","successSoft"], ["warning","warningSoft"], ["danger","dangerSoft"]
];
for (const id of ids) {
  const raw = read(root + "themes/" + id + ".json");
  const def = lib.parseTheme(raw);
  const entry = lib.entries.find(t => t.id === id);
  assert.equal(def.base, id);
  assert.equal(def.name, entry.name);
  assert.equal(def.decoration.id, entry.art);
  assert.equal(entry.art, presets[id]);
  assert.deepEqual(lib.parseTheme("\uFEFF" + JSON.stringify(def)), def);
  for (const mode of ["light", "dark"]) {
    const c = lib.expand(def[mode]);
    for (const key of Object.keys(lib.fields)) assert.ok(lib.literal(c[key]), id + " missing " + key);
    for (const [fg, bg] of pairs) {
      const ratio = lib.contrast(c[fg], c[bg]);
      assert.ok(ratio >= 4.5, [id, mode, fg, bg, ratio.toFixed(2)].join(" "));
    }
    const vars = lib.tokens(c, .85);
    assert.equal(vars["--hu-on-accent"], c.onAccent);
    assert.equal(vars["--hu-accent-hover"], c.hover);
    assert.equal(vars["--hu-surface-raised"], c.raised);
    assert.match(vars["--hu-shadow"], /px.*rgba\(/);
    assert.match(vars["--hu-panel"], /,0\.85\)$/);
    assert.equal(lib.tokens(c, .85, true)["--hu-panel"], c.surface);
    assert.doesNotMatch(Object.values(vars).join(" "), /undefined|NaN|url\s*\(/);
  }
}
console.log("OK Here·Yonder Theme distribution,", assets.length, "local SVGs and", 2 * ids.length, "light/dark palettes");

const original = lib.parseTheme(read(themes[0]));
for (const mutate of [
  v => v.schemaVersion++, v => v.base = "unknown", v => v.name = "\t",
  v => v.name = "<style>", v => delete v.dark.text, v => delete v.light,
  v => v.dark.text = "red", v => v.light.text = "#ffffff;display:none",
  v => v.light.hover = "var(--text-normal)", v => v.dark.shadow = "url(file)",
  v => v.extra = "unexpected", v => v.dark.extra = "#ffffff",
  v => v.decoration.opacity = .51, v => v.decoration.panel = .79,
  v => v.decoration.enabled = "true", v => v.decoration.id = "../other",
  v => v.decoration.src = "unregistered.svg"
]) {
  const bad = clone(original);
  mutate(bad);
  assert.throws(() => lib.parseTheme(JSON.stringify(bad)));
}
for (const bad of ["", "{", "[]", "null", " ".repeat(32769) + JSON.stringify(original),
  '{"__proto__":{},' + JSON.stringify(original).slice(1)]) {
  assert.throws(() => lib.parseTheme(bad));
}
for (const bad of [{theme:"../other"}, {plain:"true"}, {enabled:0}, {panel:Infinity}, {opacity:-.01}, {paper:1}]) {
  assert.throws(() => lib.preference(bad));
}
for (const custom of [
  [{id:"qingci", theme:original}], [{id:"user-x", theme:original}, {id:"user-x", theme:original}]
]) assert.throws(() => lib.settings({...clone(lib.defaults), custom}));
console.log("OK literal colour imports, preferences, unknown fields and protected IDs");

// Deliberately narrow fake host. No device storage, vault writes or network.
function adapter({missing = new Set(), beforeRead, resource} = {}) {
  return {
    async read(path) {
      assert.ok(themes.includes(path) || code.includes(path), "Unexpected theme module read");
      await beforeRead?.(path);
      if (missing.has(path)) throw Error("Resource unavailable");
      return read(path);
    },
    async exists(path) {
      assert.ok(assets.includes(path));
      return !missing.has(path);
    },
    getResourcePath(path) {
      assert.ok(assets.includes(path));
      return resource?.(path) ?? "app://theme/" + path;
    }
  };
}
function fakeDocument(dark = false) {
  const styles = new Set();
  const classes = new Set([dark ? "theme-dark" : "theme-light", "qi-ink-background"]);
  const css = {"--qi-ink-strength":"0.24", "--qi-panel-opacity":"0.91"};
  return {
    styles, classes, css,
    body:{dataset:{hostMarker:"preserved"}, classList:{contains:k => classes.has(k)}},
    defaultView:{getComputedStyle:() => ({getPropertyValue:k => css[k] ?? ""})},
    head:{appendChild(node) { styles.add(node); node.isConnected = true; }},
    createElement(type) {
      return {type, dataset:{}, isConnected:false, textContent:"", addEventListener(){},
        remove() { styles.delete(this); this.isConnected = false; }};
    },
    createDocumentFragment:() => ({append(){}}),
    sheet() {
      assert.equal(styles.size, 1, "Expected one style sheet per window");
      return [...styles][0].textContent;
    }
  };
}
function host(options = {}) {
  const memory = {
    data:clone(options.data ?? lib.defaults), local:clone(options.local ?? null),
    writes:0, localWrites:0, notices:[], warnings:[], updates:0
  };
  const app = {
    vault:{adapter:adapter(options)},
    loadLocalStorage(key) {
      assert.match(key, /^hy-theme:/);
      return clone(memory.local);
    },
    saveLocalStorage(key, value) {
      assert.match(key, /^hy-theme:/);
      if (memory.localError) throw Error("Device storage unavailable");
      memory.local = clone(value);
      memory.localWrites++;
    }
  };
  const io = {
    read:async () => clone(memory.data),
    async write(data) {
      if (memory.writeError) throw Error("Storage unavailable");
      await memory.beforeWrite?.();
      memory.data = clone(data);
      memory.writes++;
    },
    warn:msg => memory.warnings.push(msg), changed:name => memory.notices.push(name),
    updated:() => memory.updates++
  };
  const engine = lib.paletteEngine(app, io);
  const doc = fakeDocument();
  engine.attach(doc);
  return {app, io, memory, engine, doc};
}
function released(doc) {
  assert.equal(doc.styles.size, 0);
  assert.deepEqual(doc.body.dataset, {hostMarker:"preserved"});
}

function pickerDocument() {
  const doc = fakeDocument(true);
  doc.defaultView.getComputedStyle = () => ({
    gridTemplateColumns:"128px 128px", getPropertyValue:() => ""
  });
  doc.createElement = tag => {
    const node = {
      tag, ownerDocument:doc, className:"", children:[], attrs:{},
      style:{setProperty(k,v) { this[k] = v; }},
      classList:{contains:k => node.className.split(/\s+/).includes(k)},
      appendChild(n) { this.children.push(n); n.parentElement = node; },
      replaceChildren() { this.children = []; },
      setAttribute(k,v) { this.attrs[k] = v; },
      focus() { doc.activeElement = node; },
      descendants() { return this.children.flatMap(n => [n, ...n.descendants()]); }
    };
    return node;
  };
  return doc;
}

{
  const {engine:e, doc, memory:m} = host();
  const popup = fakeDocument(true);
  e.attach(popup);
  await e.reload(true);
  assert.equal(m.writes + m.localWrites, 0);
  assert.equal(e.state().active, "qingci");
  assert.equal(e.current(doc).opacity, .24);
  assert.equal(e.current(doc).panel, .91);
  assert.equal(doc.body.dataset.huDecoration, "bamboo");
  assert.match(doc.sheet(), /^@media screen/);
  assert.match(doc.sheet(), /--hu-decoration:var\(--hy-cal-bamboo/);
  assert.doesNotMatch(doc.sheet(), /(?:margin|font-size|line-height|padding|display)\s*:/);
  e.attach(doc);
  e.refresh();
  assert.equal(doc.sheet(), popup.sheet());
  for (const id of ids) {
    await e.choose(id);
    const def = await e.get(id);
    for (const w of [doc, popup]) {
      assert.equal(w.body.dataset.huTheme, id);
      for (const slot of orbitHomeSlots) {
        const expected = id === "satellite" ? 'url("app://theme/' + root + 'assets/satellite/' + slot + '.svg")' : 'none';
        assert.ok(w.sheet().includes("--hu-" + slot + ":" + expected + ";"), id + " " + slot);
      }
      for (const mode of ["light","dark"]) {
        assert.ok(w.sheet().includes("--hu-" + mode + "-accent:" + def[mode].accent));
        assert.ok(w.sheet().includes("--hu-" + mode + "-on-accent:"));
      }
      assert.match(w.sheet(), /body\[data-hu-theme\]\.theme-dark\{/);
      assert.match(w.sheet(), /body\[data-hu-theme\]:not\(\.theme-dark\)\{/);
    }
  }
  assert.ok(doc.classes.has("theme-light") && popup.classes.has("theme-dark"));
  await e.previous();
  assert.equal(e.state().active, ids.at(-2));
  await e.restore();
  assert.deepEqual(e.state().prefs, lib.defaults.shared);
  await e.update({decoration:"waves", paper:false, sidebar:true, calendar:false, opacity:.4});
  assert.match(doc.sheet(), /--hu-decoration:none/);
  assert.match(doc.sheet(), /--hu-calendar-art:none/);
  assert.match(doc.sheet(), /--hu-side-art:url\("[^"]+sidebar\.svg"\)/);
  assert.match(doc.sheet(), /--hu-art-opacity:0\.4/);
  await e.update({plain:true});
  assert.equal(doc.body.dataset.huDecoration, "none");
  assert.equal(popup.body.dataset.huPlain, "true");
  assert.doesNotMatch(doc.sheet(), /url\(|--hu-panel:rgba/);
  await e.update({plain:false, enabled:false});
  assert.doesNotMatch(doc.sheet(), /url\(/);
  await e.restore();
  doc.css["--qi-panel-opacity"] = "9";
  doc.classes.delete("qi-ink-background");
  e.refresh();
  assert.equal(e.current(doc).panel, 1);
  assert.equal(doc.body.dataset.huDecoration, "none");
  assert.equal(popup.body.dataset.huDecoration, "bamboo");
  e.detach(popup);
  released(popup);
  e.stop();
  e.attach(doc);
  await e.choose("amber");
  released(doc);
}
console.log("OK host modes, legacy decoration controls, plain mode, undo, windows and cleanup");

{
  const {engine:e, doc, memory:m} = host();
  await e.reload(true);
  const draft = await e.get("qingci");
  draft.light.text = "#123456";
  assert.deepEqual(await e.get("qingci"), original, "Unsaved draft changed the built-in palette");
  await assert.rejects(e.save(draft, "qingci"));
  await assert.rejects(e.remove("qingci"));
  await assert.rejects(e.choose("missing"));
  await assert.rejects(e.update({opacity:1}));
  assert.equal(m.writes, 0);

  const id = await e.save(draft);
  assert.match(id, /^user-/);
  assert.notEqual((await e.get(id)).name, original.name);
  assert.equal(m.data.shared.theme, id);
  const edit = await e.get(id);
  const before = clone(m.data);
  edit.name = "Local sample";
  edit.light.text = "#234567";
  assert.deepEqual(e.state().data, before);
  assert.equal((await e.get(id)).light.text, "#123456");
  assert.match(doc.sheet(), /--hu-light-text:#123456/);
  await e.save(edit, id);
  assert.equal(e.state().data.custom.length, 1);
  assert.equal((await e.get(id)).light.text, "#234567");
  edit.name = "Uncommitted";
  assert.equal((await e.get(id)).name, "Local sample");
  await e.favorite(id);
  await e.favorite("ocean");
  await e.step(1, true);
  assert.equal(e.state().active, "ocean");
  await e.step(-1, true);
  assert.equal(e.state().active, id);
  await e.useLocal(true);
  const shared = clone(m.data), writes = m.writes;
  await e.choose("sakura");
  assert.equal(m.writes, writes);
  assert.deepEqual(m.data, shared);
  assert.equal(m.local.theme, "sakura");
  await e.reload();
  assert.equal(e.state().active, "sakura");
  const sheet = doc.sheet();
  m.writeError = true;
  await assert.rejects(e.save(draft));
  assert.equal(doc.sheet(), sheet);
  assert.deepEqual(m.data, shared);
  assert.equal(m.local.theme, "sakura", "Local preference must roll back on shared write failure");
  m.writeError = false;
  m.localError = true;
  await assert.rejects(e.choose("forest"));
  assert.equal(doc.sheet(), sheet);
  m.localError = false;
  await e.useLocal(false);
  assert.equal(m.local, null);
  assert.equal(e.state().active, id);
  await e.reset();
  assert.equal(e.state().data.custom.length, 1, "Reset must preserve custom palettes");
  await e.choose(id);
  await e.favorite(id);
  await e.useLocal(true);
  await e.remove(id);
  assert.equal(m.local.theme, "qingci");
  assert.equal(m.data.shared.theme, "qingci");
  assert.ok(!m.data.favorites.includes(id));
  assert.equal(e.state().active, "qingci");
  assert.equal(e.state().data.custom.length, 0);
  e.stop();
}
console.log("OK isolated drafts, custom CRUD, favorites, device overrides and transactional rollback");

{
  const {engine:e, doc, memory:m} = host({data:{schemaVersion:99}});
  await e.reload(true);
  assert.equal(doc.body.dataset.huTheme, "qingci");
  assert.ok(m.warnings.length > 0);
  await assert.rejects(e.choose("forest"));
  assert.equal(m.writes, 0);
  await e.reset();
  assert.deepEqual(m.data, lib.defaults);
  await e.choose("ocean");
  const before = doc.sheet(), writes = m.writes;
  m.data = {broken:true};
  await e.reload();
  assert.equal(doc.sheet(), before);
  await assert.rejects(e.update({paper:false}));
  assert.equal(m.writes, writes);
  m.data = clone(lib.defaults);
  m.data.shared.theme = "forest";
  m.local = {theme:"../invalid"};
  await e.reload();
  assert.equal(e.state().active, "forest");
  assert.equal(e.state().local, false);
  await e.configure({notifications:false});
  const count = m.notices.length;
  await e.step();
  assert.equal(m.notices.length, count);
  e.stop();
}

{
  const missing = new Set([root + "assets/ocean/sidebar.svg", root + "themes/forest.json"]);
  const {engine:e, doc, memory:m} = host({missing});
  await e.reload(true);
  await e.choose("ocean");
  assert.match(doc.sheet(), /--hu-side-art:none/);
  assert.match(doc.sheet(), /paper\.svg/);
  await assert.rejects(e.choose("forest"));
  assert.equal(e.state().active, "ocean");
  assert.equal(m.data.shared.theme, "ocean");
  missing.clear();
  await e.choose("forest");
  await e.choose("ocean");
  assert.match(doc.sheet(), /sidebar\.svg/);
  e.stop();
}
console.log("OK invalid settings, external recovery, missing resources and retries");

{
  const prefix = root + "assets/satellite/";
  const missing = new Set([prefix + "home-satellite-compact.svg"]);
  const {engine:e, doc} = host({missing});
  await e.reload(true);
  await e.choose("satellite");
  assert.equal(doc.body.dataset.huDecoration, "orbit");
  assert.ok(doc.sheet().includes("--hu-home-satellite-compact:none;"));
  assert.ok(doc.sheet().includes(prefix + "home-satellite.svg"));
  assert.ok(doc.sheet().includes(prefix + "home-earth.svg"));
  missing.clear();
  await e.update({calendar:false, sidebar:false});
  assert.ok(doc.sheet().includes(prefix + "home-satellite-compact.svg"));
  assert.match(doc.sheet(), /--hu-side-art:none;--hu-calendar-art:none;/);
  for (const options of [{paper:false}, {paper:true, plain:true},
                         {plain:false, enabled:false}, {enabled:true, decoration:"waves"}]) {
    await e.update(options);
    assert.match(doc.sheet(), /--hu-home-art-opacity:0;/);
    for (const slot of orbitHomeSlots) assert.ok(doc.sheet().includes("--hu-" + slot + ":none;"));
  }
  await e.choose("ocean");
  await e.update({decoration:"orbit"});
  for (const slot of orbitHomeSlots) assert.ok(doc.sheet().includes(prefix + slot + ".svg"));
  await e.update({decoration:"auto"});
  assert.doesNotMatch(doc.sheet(), /assets\/satellite\//);
  e.stop();
  released(doc);
}
console.log("OK orbit Home resources, toggles, independent palette, retries and cleanup");

// Explicit gates avoid timing-dependent assertions during queued writes and hot unload.
{
  const started = Promise.withResolvers(), gate = Promise.withResolvers();
  const {engine:e, doc, memory:m} = host({beforeRead:async path => {
    if (path === root + "themes/ocean.json") { started.resolve(); await gate.promise; }
  }});
  await e.reload(true);
  const pending = e.choose("ocean");
  await started.promise;
  const latest = e.choose("forest");
  gate.resolve();
  await Promise.all([pending, latest]);
  assert.equal(m.writes, 1);
  assert.equal(e.state().active, "forest");
  assert.equal(m.notices.length, 1);
  const writing = Promise.withResolvers(), release = Promise.withResolvers();
  m.beforeWrite = async () => { writing.resolve(); await release.promise; };
  const update = e.choose("midnight");
  await writing.promise;
  assert.equal(doc.body.dataset.huTheme, "forest");
  e.stop();
  release.resolve();
  await update;
  released(doc);
  assert.equal(m.notices.length, 1);
}
console.log("OK latest selection wins, publish after persistence, no late paint on unload");

function balanced(css) {
  let depth = 0;
  for (const ch of css.replace(/\/\*[^]*?\*\//g, "").match(/[{}]/g) ?? []) {
    depth += ch === "{" ? 1 : -1;
    assert.ok(depth >= 0);
  }
  assert.equal(depth, 0);
}
const css = read(plugin + "styles.css");
balanced(css);
assert.match(css, /body\[data-hu-theme\]/);
assert.doesNotMatch(css, /\.cm-line\b|\.HyperMD-header-|\.is-phone\b|--(?:font-text-size|font-ui-medium)\s*:/);
for (const property of ["--qi-ink", "--qi-accent", "--qi-on-accent", "--text-normal", "--text-on-accent",
  "--background-primary", "--interactive-accent", "--link-color"]) {
  assert.match(css, new RegExp(property + "\\s*:\\s*var\\(--hu-"));
}
assert.match(css, /@media\s+print/);
for (const path of integrations) {
  const src = read(path);
  assert.match(src, /var\(--hu-/, path);
  if (path.endsWith(".css")) balanced(src);
}
const ink = read(snippets + "qingci-ink.css");
assert.match(ink, /body\.is-phone[^{}]*\.hy-theme-panel/);
for (const prop of ["text", "ui"]) {
  assert.match(ink, new RegExp("var\\(--qi-mobile-" + prop + "-size,\\s*16px\\)"));
}
const cal = new Function(read("scripts/diary-calendar/themes.js"))();
const calCss = read(calendar + "styles.css");
for (const theme of ["hu","qingci","obsidian"]) {
  for (const colorMode of ["auto","light","dark"]) {
    const view = {dataset:{}};
    cal.applyTheme(view, {appearance:{theme, colorMode, decoration:"none"}});
    assert.equal(view.dataset.theme, theme);
    assert.equal(view.dataset.mode, colorMode);
    assert.equal(view.dataset.decoration, "none");
  }
}
const roles = {bg:"bg", text:"text", accent:"accent", "on-accent":"on-accent", done:"success",
  partial:"warning", pending:"pending", future:"future", memo:"memo", reflection:"reflection"};
for (const prefix of ["","light-","dark-"]) {
  for (const [key, target] of Object.entries(roles)) {
    assert.match(calCss, new RegExp("--hy-cal-" + key + "\\s*:\\s*var\\(--hu-" + prefix + target + "\\)"));
  }
}
assert.match(calCss, /\[data-theme="hu"\]/);
assert.match(calCss, /--hu-calendar-art/);
console.log("OK colour bridge, diary integrations, phone typography and calendar preferences");

// Load the actual plugin with a fake Obsidian module. Commands and workspace
// events exercise the same loader as the installed plugin, without opening UI.
const engineOnly = process.argv.includes("--engine-only");
{
  const {app, memory, io, doc} = host();
  const events = new Map(), names = new Map(), commands = new Map(), icons = new Set(), notices = [];
  const existing = fakeDocument(true), opened = fakeDocument();
  const settingsWindow = fakeDocument();
  const native = {active:doc, interval:null, setInterval(fn,ms) {
    assert.equal(ms,250);
    this.interval=fn;
    return 1;
  }};
  app.workspace = {
    iterateAllLeaves(fn) { fn({view:{containerEl:{ownerDocument:existing}}}); },
    on(name, fn) { events.set(name, fn); return {name}; }
  };
  class Plugin {
    constructor() { this.app = app; }
    loadData() { return io.read(); }
    saveData(data) { return io.write(data); }
    registerEvent() {}
    registerInterval(handle) {assert.equal(handle,1);}
    registerDomEvent(target, name, fn) { assert.equal(target, doc); events.set(name, fn); }
    addCommand(command) { commands.set(command.id, command.callback); names.set(command.id, command.name); }
    addSettingTab(tab) { assert.equal(typeof tab.display, "function"); }
    addRibbonIcon(_icon, title) {
      assert.equal(title, "主题中心");
      const icon = {remove:() => icons.delete(icon)};
      icons.add(icon);
      return icon;
    }
  }
  class Notice {
    constructor(msg) { notices.push(msg); }
    hide() {}
  }
  const mod = {};
  new Function("module","require","document","window", main.replaceAll("activeDocument","window.active"))(mod, name => {
    assert.equal(name, "obsidian");
    return {Plugin, PluginSettingTab:class {}, Modal:class {}, Notice, Menu:class {}, Platform:{isDesktop:true}, setIcon(){}};
  }, doc, native);
  const p = new mod.exports();
  await p.onload();
  assert.equal(notices.length, 0, "Plugin startup failed");
  assert.equal(names.get("open"), "打开主题中心");
  assert.equal(names.get("next"), "切换到下一主题");
  assert.equal(names.get("favorites"), "切换收藏主题");
  assert.equal(names.get("qingci"), "恢复青瓷墨竹");
  assert.equal(icons.size, 1);
  assert.equal(existing.sheet(), doc.sheet());
  for (const id of ["open","next","previous","favorites","decoration","plain","qingci","edit","shared"]) {
    assert.equal(typeof commands.get(id), "function", id);
  }
  native.active=settingsWindow;
  native.interval();
  native.interval();
  assert.equal(settingsWindow.sheet(),doc.sheet());
  events.get("window-open")(null, {document:opened});
  await commands.get("next")();
  assert.notEqual(memory.data.shared.theme, "qingci");
  assert.equal(existing.sheet(), opened.sheet());
  assert.equal(notices.length, 1);
  await commands.get("plain")();
  assert.equal(opened.body.dataset.huPlain, "true");
  await commands.get("qingci")();
  assert.equal(opened.body.dataset.huTheme, "qingci");
  assert.equal(opened.body.dataset.huPlain, "false");
  await p.engine.configure({ribbon:false});
  assert.equal(icons.size, 0);
  memory.data.ribbon = true;
  memory.data.shared.theme = "midnight";
  await p.onExternalSettingsChange();
  assert.equal(icons.size, 1);
  assert.equal(doc.body.dataset.huTheme, "midnight");
  [...doc.styles][0].remove();
  events.get("css-change")();
  assert.equal(doc.sheet(), opened.sheet());
  events.get("window-close")(null, {document:opened});
  released(opened);
  if (!engineOnly) {
    for (const path of code.slice(3)) load(path);
    const ui = await p.ui();
    assert.equal(typeof ui.show, "function");
    assert.equal(typeof ui.settings, "function");
    const view = pickerDocument();
    const contentEl = view.createElement("div");
    const modal = {contentEl, close() { p.dialogs.delete(this); }};
    p.dialogs.add(modal);
    const controls = cls => contentEl.descendants().filter(n => n.classList.contains(cls));
    const writes = memory.writes;
    await ui.show("switch", modal);
    await new Promise(resolve => setImmediate(resolve));
    const buttons = controls("ht-pick");
    assert.equal(buttons.length, ids.length);
    assert.equal(buttons.filter(b => b.attrs["aria-pressed"] === "true").length, 1);
    assert.ok(controls("ht-thumb").every(n => lib.literal(n.style["--hu-accent"])));
    assert.equal(memory.writes, writes, "Opening the picker must not apply any theme");
    let keyboardHandled = false;
    controls("ht-grid")[0].onkeydown({
      target:buttons[0], key:"ArrowDown", preventDefault() { keyboardHandled = true; }
    });
    assert.ok(keyboardHandled);
    assert.equal(view.activeElement, buttons[2]);
    await buttons[0].onclick();
    assert.equal(memory.data.shared.theme, lib.entries[0].id);
    assert.ok(!p.dialogs.has(modal));
  }
  p.onunload();
  assert.equal(icons.size, 0);
  released(existing);
  released(settingsWindow);
  released(doc);
  await p.onExternalSettingsChange();
  released(doc);
}
console.log("OK plugin startup, commands, ribbon, external reload, pop-out windows and hot unload");

// Drive the editor with tiny, local controls. Preview and cancel must never
// modify the active sheet or shared settings. Export contains only the definition.
if (!engineOnly) {
  Object.assign(lib, new Function("lib", load(root + "editor.js"))(lib));
  const {engine:e, doc, memory:m} = host();
  await e.reload(true);
  const before = doc.sheet();
  const controls = [];
  const el = (_parent, type, cls, text) => {
    const control = {type, cls, text, replaceChildren(){}, setCustomValidity(){}, scrollIntoView(){},
      setAttribute(key, value) { this[key] = value; }};
    controls.push(control);
    return control;
  };
  const btn = (parent, label, fn, cls) => Object.assign(el(parent,"button",cls,label), {click:fn});
  const stubs = {el, btn, select:el, check:el, slider:el, thumb:el, paint(){}, note(){}};
  const editor = lib.editor({engine:e}, stubs);
  const modal = {titleEl:{setText(){}}, contentEl:{ownerDocument:doc, replaceChildren(){}}, close(){}};
  const click = text => controls.findLast(c => c.type === "button" && c.text === text).click();
  await editor.transfer(modal, "export", "qingci");
  const box = controls.findLast(c => c.type === "textarea");
  assert.deepEqual(JSON.parse(box.value), original);
  assert.equal(box.readOnly, true);
  await editor.transfer(modal, "import");
  const input = controls.findLast(c => c.type === "textarea");
  input.value = "{";
  await assert.rejects(click("预览导入"));
  input.value = JSON.stringify(original);
  await click("预览导入");
  const field = controls.find(c => c.type === "color" && c["aria-label"] === lib.fields.text);
  field.value = "#123456";
  field.oninput();
  await click("取消");
  assert.equal(doc.sheet(), before);
  assert.deepEqual(await e.get("qingci"), original);
  assert.equal(m.writes + m.localWrites, 0);
  await editor.edit(modal, "qingci", true);
  const text = controls.findLast(c => c.type === "color" && c["aria-label"] === lib.fields.text);
  text.value = original.light.background;
  text.oninput();
  await click("保存并使用");
  assert.equal(m.writes, 0, "Unreadable draft should not be saved");
  text.value = "#123456";
  text.oninput();
  await click("保存并使用");
  assert.equal(m.writes, 1);
  assert.equal(m.data.custom[0].theme.light.text, "#123456");
  assert.deepEqual(await e.get("qingci"), original);
  e.stop();
  console.log("OK editor preview, cancel, low contrast rejection, copy and definition-only export");
}

// Check the bookplate and all four public display names without loading a note.
const {identity} = new Function("app",read("scripts/diary-shared/config.js"))({});
assert.deepEqual(Object.keys(identity.verse).sort(),["calendar","daily","draft","home","memo","reading","review","sport","work"]);
assert.equal(new Set(Object.values(identity.verse)).size,9);
assert.equal(identity.verse.home,"落笔记朝夕，举目望星河。");
assert.equal(identity.theme,manifest.name);
const dashboardSource=read("日记/00_日记中心.md");
assert.equal((dashboardSource.match(/\.titlePage\(masthead\)/g)||[]).length,1,"one title per dashboard");
for (const part of ["theme","calendar","memo","reminder"]) assert.ok(identity[part].startsWith("Here·Yonder "));
assert.deepEqual(lib.entries.filter(row=>row.motto).map(row=>row.motto),["红专并进，理实交融。","忠诚博雅，朴实刚毅。"]);
for (const key of ["latin","heading","verse"]) assert.ok(ink.includes("--yonder-font-"+key));
assert.match(calCss,/hy-cal-short-name/);
console.log("OK nine view captions, campus mottos, typefaces and compact label");
