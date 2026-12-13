// Shared persistent configuration hub + unified multi-tag parser for Here & Yonder.
// Evaluate with: new Function("app", src)(app)
const CONFIG_DIR = "日记/配置";
const CONFIG_PATH = "日记/配置/diary-config.json";
const CONFIG_SYMBOL = Symbol.for("diaryos.diary.sharedConfig.v1");

const TONE_OPTIONS = [
  { id: "work", label: "松石绿" },
  { id: "sport", label: "青黛蓝" },
  { id: "study", label: "翠微青" },
  { id: "read", label: "藤萝紫" },
  { id: "life", label: "琥珀棕" },
  { id: "other", label: "烟墨灰" }
];

const SCHEMA_OPTIONS = [
  { id: "bullets", label: "要点记录列表（灵感 / 要点 / 结论）" },
  { id: "checklist", label: "打卡 / 待核查清单（支持四态复选）" },
  { id: "table", label: "结构化数据表（自定义列名，快捷加行）" }
];

const BUILTIN_TASK_DOMAINS = [
  {
    id: "work",
    label: "工作",
    tone: "work",
    aliases: ["工作", "工作", "工程", "WORK", "RESEARCH"],
    subtypes: ["核心开发", "方案设计", "文档撰写", "资料调研", "会议讨论"],
    builtin: true
  },
  {
    id: "sport",
    label: "运动",
    tone: "sport",
    aliases: ["运动", "训练", "活动", "健身", "SPORT", "EXERCISE", "ACTIVITY"],
    subtypes: ["有氧跑步", "力量训练", "球类运动", "户外骑行", "恢复拉伸"],
    builtin: true
  },
  {
    id: "study",
    label: "学习",
    tone: "study",
    aliases: ["学习", "课程", "调研", "STUDY", "COURSE"],
    subtypes: ["课程展示", "课程调研", "学术英语", "技能工具"],
    builtin: true
  },
  {
    id: "read",
    label: "阅读",
    tone: "read",
    aliases: ["阅读", "读书", "写作", "书评", "READ", "READING"],
    subtypes: ["书籍精读", "总结书评", "随笔思考"],
    builtin: true
  },
  {
    id: "life",
    label: "生活",
    tone: "life",
    aliases: ["生活", "事务", "日常", "LIFE"],
    subtypes: ["日常事务", "财务报销", "社交联络", "休息调整"],
    builtin: true
  }
];

const OTHER_TASK_DOMAIN = {
  id: "other",
  label: "其他",
  tone: "other",
  aliases: ["其他", "OTHER"],
  subtypes: [],
  builtin: true
};

const DEFAULT_WORK_PROJECTS = [
  {
    "id": "alpha",
    "label": "项目 Alpha",
    "target": "00_工作与项目/01_项目Alpha"
  },
  {
    "id": "beta",
    "label": "项目 Beta",
    "target": "00_工作与项目/02_项目Beta"
  },
  {
    "id": "notes",
    "label": "资料笔记库",
    "target": "00_工作与项目/00_工作总入口"
  }
];

const DEFAULT_MEMO_PRESET_TAGS = [
  "方法论",
  "灵感火花",
  "深度思考",
  "读书感悟",
  "文学叙事",
  "金句摘录",
  "录音纪要",
  "生活随感"
];

const DEFAULT_PROMOTE_TARGETS = [
  {
    "id": "evergreen",
    "label": "永久笔记 / 方法论卡片",
    "folder": "02_成长与创作/05_永久笔记",
    "template": "模板/随心记卡片模板.md",
    "cssclasses": "[\"article-note\"]",
    "defaultTags": [
      "Evergreen",
      "随心记"
    ]
  },
  {
    "id": "work",
    "label": "工作与项目灵感笔记",
    "folder": "00_工作与项目",
    "template": "模板/随心记卡片模板.md",
    "cssclasses": "[]",
    "defaultTags": [
      "Work",
      "随心记"
    ]
  },
  {
    "id": "writing",
    "label": "作品输出 / 叙事写作草稿",
    "folder": "02_成长与创作/07_作品输出",
    "template": "模板/作品孵化模板.md",
    "cssclasses": "[\"article-note\"]",
    "defaultTags": [
      "Writing",
      "随心记"
    ]
  },
  {
    "id": "article",
    "label": "阅读感悟 / 长文思考稿",
    "folder": "02_成长与创作/01_阅读沉淀",
    "template": "模板/作品孵化模板.md",
    "cssclasses": "[\"article-note\"]",
    "defaultTags": [
      "Article",
      "Reading",
      "随心记"
    ]
  },
  {
    "id": "growth",
    "label": "日常成长与阶段复盘",
    "folder": "02_成长与创作/02_感悟复盘",
    "template": "模板/随心记卡片模板.md",
    "cssclasses": "[\"article-note\"]",
    "defaultTags": [
      "Life",
      "随心记"
    ]
  }
];

function cloneJson(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function cleanTokenText(value) {
  return String(value ?? "").replace(/[\[\]【】#|`\r\n]+/g, "").trim();
}

function cleanHashTag(value) {
  return String(value ?? "")
    .trim()
    .replace(/^#+/, "")
    .replace(/[\[\]【】`#\r\n]+/g, "")
    .replace(/\s+/g, "-")
    .trim();
}

function normalizeTagArray(tags) {
  const seen = new Set();
  const out = [];
  for (const raw of (tags || [])) {
    const clean = cleanHashTag(raw);
    if (!clean || clean === "未分类" || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

function slugifyId(rawText, prefix = "item") {
  const ascii = String(rawText || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (ascii && ascii.length >= 2) return ascii.slice(0, 32);
  let hash = 2166136261;
  const s = String(rawText || prefix);
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return `${prefix}-${hash.toString(36).slice(0, 6)}`;
}

function validTone(tone, fallback = "study") {
  return TONE_OPTIONS.some(t => t.id === tone) ? tone : fallback;
}

function cleanFolderName(raw) {
  return String(raw ?? "")
    .replace(/[\\/:*?"<>|\r\n]+/g, "-")
    .replace(/^\.+|\.+$/g, "")
    .trim();
}

function cleanFolderPath(raw) {
  return String(raw ?? "")
    .replace(/\\/g, "/")
    .split("/")
    .map(seg => seg.trim())
    .filter(seg => seg && seg !== "." && seg !== "..")
    .join("/");
}

function defaultConfig() {
  return {
    version: 1,
    taskDomains: cloneJson(BUILTIN_TASK_DOMAINS),
    workProjects: cloneJson(DEFAULT_WORK_PROJECTS),
    memoPresetTags: [...DEFAULT_MEMO_PRESET_TAGS],
    promoteTargets: cloneJson(DEFAULT_PROMOTE_TARGETS),
    customModules: []
  };
}

function normalizeTaskDomains(rawList) {
  const list = Array.isArray(rawList) && rawList.length ? rawList : BUILTIN_TASK_DOMAINS;
  const out = [];
  const usedIds = new Set();
  const usedLabels = new Set();
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const label = cleanTokenText(raw.label);
    if (!label || usedLabels.has(label)) continue;
    const builtinMatch = BUILTIN_TASK_DOMAINS.find(b => b.id === raw.id || b.label === label);
    let id = cleanTokenText(raw.id || builtinMatch?.id || slugifyId(label, "dom"))
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "");
    if (!id) id = slugifyId(label, "dom");
    if (usedIds.has(id)) continue;
    const aliases = [...new Set([
      label,
      id,
      id.toUpperCase(),
      ...(Array.isArray(raw.aliases) ? raw.aliases : []),
      ...(builtinMatch?.aliases || [])
    ].map(x => cleanTokenText(x)).filter(Boolean))];
    const subtypes = [...new Set(
      (Array.isArray(raw.subtypes) ? raw.subtypes : (builtinMatch?.subtypes || []))
        .map(s => cleanTokenText(s))
        .filter(Boolean)
    )];
    usedIds.add(id);
    usedLabels.add(label);
    out.push({
      id,
      label,
      tone: validTone(raw.tone, builtinMatch?.tone || "study"),
      aliases,
      subtypes,
      builtin: Boolean(builtinMatch || raw.builtin)
    });
  }
  // Ensure work & sport core domains always exist so module linkage never breaks
  for (const coreId of ["work", "sport"]) {
    if (!usedIds.has(coreId)) {
      const def = BUILTIN_TASK_DOMAINS.find(d => d.id === coreId);
      if (def) out.unshift(cloneJson(def));
    }
  }
  return out;
}

function normalizeWorkProjects(rawList) {
  const list = Array.isArray(rawList) ? rawList : DEFAULT_WORK_PROJECTS;
  const out = [];
  const usedIds = new Set();
  const usedLabels = new Set();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const label = cleanTokenText(item.label);
    const target = cleanFolderPath(item.target).replace(/\.md$/i, "");
    if (!label || usedLabels.has(label)) continue;
    let id = String(item.id || slugifyId(label, "proj")).trim() || slugifyId(label, "proj");
    while (usedIds.has(id)) id += "-2";
    usedIds.add(id);
    usedLabels.add(label);
    out.push({ id, label, target });
  }
  return out;
}

function normalizePromoteTargets(rawList) {
  const list = Array.isArray(rawList) && rawList.length ? rawList : DEFAULT_PROMOTE_TARGETS;
  const out = [];
  const usedIds = new Set();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const label = String(item.label || "").trim();
    const folder = cleanFolderPath(item.folder);
    if (!label || !folder) continue;
    let id = String(item.id || slugifyId(label, "target")).trim() || slugifyId(label, "target");
    while (usedIds.has(id)) id += "-2";
    usedIds.add(id);
    out.push({
      id,
      label,
      folder,
      template: String(item.template || "模板/随心记卡片模板.md").trim(),
      cssclasses: typeof item.cssclasses === "string" ? item.cssclasses : '["article-note"]',
      defaultTags: normalizeTagArray(item.defaultTags || ["随心记"])
    });
  }
  return out.length ? out : cloneJson(DEFAULT_PROMOTE_TARGETS);
}

function normalizeCustomModules(rawList) {
  const reservedNames = new Set(["工作", "运动", "热量", "财务", "活动"]);
  const reservedIds = new Set(["work", "activity", "sport", "calories", "finance"]);
  const list = Array.isArray(rawList) ? rawList : [];
  const out = [];
  const usedIds = new Set(reservedIds);
  const usedNames = new Set(reservedNames);

  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const name = cleanFolderName(raw.name);
    if (!name || usedNames.has(name)) continue;
    let id = String(raw.id || slugifyId(name, "mod"))
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "");
    if (!id || usedIds.has(id)) id = slugifyId(name, "mod");
    while (usedIds.has(id)) id += "x";

    const schemaType = SCHEMA_OPTIONS.some(s => s.id === raw.schemaType) ? raw.schemaType : "bullets";
    let columns = Array.isArray(raw.columns)
      ? raw.columns.map(c => cleanTokenText(c).replace(/\|/g, "")).filter(Boolean)
      : [];
    if (schemaType === "table" && !columns.length) {
      columns = ["项目", "记录内容", "备注"];
    }
    const sectionTitle = cleanTokenText(raw.sectionTitle) || (
      schemaType === "table" ? `${name}记录表`
        : schemaType === "checklist" ? `${name}打卡清单`
        : `${name}笔记与沉淀`
    );

    usedIds.add(id);
    usedNames.add(name);
    out.push({
      id,
      name,
      folderName: cleanFolderName(raw.folderName) || name,
      tone: validTone(raw.tone, "study"),
      badge: cleanTokenText(raw.badge) || "自定义",
      description: String(raw.description || `记录每日「${name}」过程与关键要点`).trim(),
      schemaType,
      sectionTitle,
      columns,
      enabled: raw.enabled !== false
    });
  }
  return out;
}

function normalizeConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    version: 1,
    taskDomains: normalizeTaskDomains(src.taskDomains),
    workProjects: normalizeWorkProjects(src.workProjects),
    memoPresetTags: Array.isArray(src.memoPresetTags)
      ? normalizeTagArray(src.memoPresetTags)
      : [...DEFAULT_MEMO_PRESET_TAGS],
    promoteTargets: normalizePromoteTargets(src.promoteTargets),
    customModules: normalizeCustomModules(src.customModules)
  };
}

function ensureSharedState() {
  let state = app[CONFIG_SYMBOL];
  if (!state) {
    state = {
      loaded: false,
      stamp: "",
      data: defaultConfig(),
      promise: null
    };
    app[CONFIG_SYMBOL] = state;
  }
  return state;
}

function applyNormalizedInPlace(target, next) {
  target.version = next.version;
  target.taskDomains.splice(0, target.taskDomains.length, ...next.taskDomains);
  target.workProjects.splice(0, target.workProjects.length, ...next.workProjects);
  target.memoPresetTags.splice(0, target.memoPresetTags.length, ...next.memoPresetTags);
  target.promoteTargets.splice(0, target.promoteTargets.length, ...next.promoteTargets);
  target.customModules.splice(0, target.customModules.length, ...next.customModules);
  return target;
}

function getConfig() {
  return ensureSharedState().data;
}

async function ensureFolder(path) {
  const clean = cleanFolderPath(path);
  if (!clean) return;
  const parts = clean.split("/");
  let acc = "";
  for (const part of parts) {
    acc = acc ? `${acc}/${part}` : part;
    if (!app.vault.getAbstractFileByPath(acc)) {
      try { await app.vault.createFolder(acc); }
      catch (err) {
        if (!app.vault.getAbstractFileByPath(acc)) throw err;
      }
    }
  }
}

async function loadConfig({ force = false } = {}) {
  const state = ensureSharedState();
  const file = app.vault.getAbstractFileByPath(CONFIG_PATH);
  if (!file) {
    state.loaded = true;
    state.stamp = "";
    return state.data;
  }
  const stamp = `${file.stat?.mtime || 0}:${file.stat?.size || 0}`;
  if (!force && state.loaded && state.stamp === stamp) {
    return state.data;
  }
  if (!force && state.promise) {
    return state.promise;
  }
  const work = (async () => {
    try {
      const raw = await app.vault.cachedRead(file);
      const parsed = raw?.trim() ? JSON.parse(raw) : {};
      applyNormalizedInPlace(state.data, normalizeConfig(parsed));
      state.loaded = true;
      state.stamp = `${file.stat?.mtime || 0}:${file.stat?.size || 0}`;
    } catch (_) {
      state.loaded = true;
    } finally {
      if (state.promise === work) state.promise = null;
    }
    return state.data;
  })();
  state.promise = work;
  return work;
}

function broadcastConfigChange() {
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function" && typeof CustomEvent === "function") {
    window.dispatchEvent(new CustomEvent("diaryos-config-updated", { detail: { ts: Date.now() } }));
  }
  app.workspace?.trigger?.("diaryos-config:updated");
  app.workspace?.trigger?.("quick-memo:updated");
}

async function saveConfig(mutator) {
  const state = ensureSharedState();
  await loadConfig({ force: true });
  const draft = cloneJson(state.data);
  if (typeof mutator === "function") {
    mutator(draft);
  }
  const normalized = normalizeConfig(draft);
  const serialized = JSON.stringify(normalized, null, 2) + "\n";

  let file = app.vault.getAbstractFileByPath(CONFIG_PATH);
  if (!file) {
    await ensureFolder(CONFIG_DIR);
    try {
      file = await app.vault.create(CONFIG_PATH, serialized);
    } catch (_) {
      file = app.vault.getAbstractFileByPath(CONFIG_PATH);
      if (!file) throw _;
    }
  }
  if (file) {
    await app.vault.process(file, () => serialized);
  }
  applyNormalizedInPlace(state.data, normalized);
  state.loaded = true;
  state.stamp = file ? `${file.stat?.mtime || 0}:${file.stat?.size || serialized.length}` : "";
  broadcastConfigChange();
  return state.data;
}

function domainInfo(raw, domainsList = getConfig().taskDomains) {
  const key = String(raw || "").trim();
  if (!key) return null;
  const upper = key.toUpperCase();
  for (const d of (domainsList || [])) {
    if (
      d.id.toUpperCase() === upper ||
      d.label === key ||
      (d.aliases || []).includes(upper) ||
      (d.aliases || []).includes(key)
    ) {
      return d;
    }
  }
  if (OTHER_TASK_DOMAIN.aliases.includes(upper) || OTHER_TASK_DOMAIN.aliases.includes(key)) {
    return OTHER_TASK_DOMAIN;
  }
  return null;
}

function formatTypeToken(domainId, subtype = "", domainsList = getConfig().taskDomains) {
  if (!domainId) return "";
  const info = domainInfo(domainId, domainsList) || (domainId === "other" ? OTHER_TASK_DOMAIN : null);
  if (!info) return "";
  const sub = cleanTokenText(subtype);
  return sub ? `[${info.label}·${sub}]` : `[${info.label}]`;
}

function formatTagList(tags = [], hashTags = [], domainsList = getConfig().taskDomains) {
  const tokens = [];
  const seen = new Set();
  for (const tag of (tags || [])) {
    const domId = typeof tag === "string" ? tag : (tag?.domain || tag?.id || "");
    const sub = typeof tag === "string" ? "" : cleanTokenText(tag?.subtype || "");
    const tok = formatTypeToken(domId, sub, domainsList);
    if (!tok || seen.has(tok)) continue;
    seen.add(tok);
    tokens.push(tok);
  }
  for (const rawHash of (hashTags || [])) {
    const clean = cleanHashTag(rawHash);
    if (!clean) continue;
    const hTok = `#${clean}`;
    if (seen.has(hTok)) continue;
    seen.add(hTok);
    tokens.push(hTok);
  }
  return tokens.join(" ");
}

function parseTagTokens(text, options = {}) {
  const domainsList = options.domainsList || getConfig().taskDomains;
  const stripGoalTags = Boolean(options.stripGoalTags);
  const stripListPrefix = Boolean(options.stripListPrefix);
  const defaultDomain = options.defaultDomain ?? null; // null means no fallback unless resolved

  let source = String(text ?? "");
  if (stripListPrefix) {
    source = source.replace(/^\s*(?:[-*+]\s+|\(\d+\)\s*|\d+[、)]\s*|\d+\.(?:\s+|(?=[\[\u4e00-\u9fa5A-Za-z【])))/, "").trim();
  }

  // Keep Wiki links, Markdown links, and inline code spans intact
  const parts = source.split(/(!?\[\[[^\n]*?\]\]|\[[^\n]*?\]\([^\n]*?\)|\x60+[^\x60\n]+\x60+)/g);
  const bracketRe = /(?<!\[)(?:\[|【)([^\[\]【\]\n]+?)(?:\]|】)(?![\](])/g;
  const hashRe = /(?<![\\#\p{L}\p{N}_/-])#([\p{L}_][\p{L}\p{N}_/-]{0,36})(?![\p{L}\p{N}_/-])/gu;

  const tags = [];
  const seenTags = new Set();
  const hashTags = [];
  const seenHash = new Set();
  const levels = new Set();
  let project = "";

  const pushDomain = (domObj, subText = "") => {
    if (!domObj) return;
    const sub = cleanTokenText(subText);
    const key = `${domObj.id}::${sub}`;
    if (seenTags.has(key)) return;
    seenTags.add(key);
    tags.push({
      domain: domObj.id,
      domainLabel: domObj.label,
      tone: domObj.tone || "other",
      subtype: sub
    });
  };

  const plain = parts.map((part, idx) => {
    if (idx % 2) return part;
    let seg = part.replace(bracketRe, (full, inner) => {
      const content = String(inner || "").trim();
      const projM = /^(?:project|课题)[·:：]\s*(.+)$/iu.exec(content);
      if (projM) {
        if (!project) project = cleanTokenText(projM[1]);
        return "";
      }
      if (/^p[123]$/i.test(content)) {
        levels.add(content.toUpperCase());
        return "";
      }
      const splitM = /^([^·:：]+?)(?:[·:：]\s*(.+))?$/.exec(content);
      if (splitM) {
        const domObj = domainInfo(splitM[1], domainsList);
        if (domObj) {
          pushDomain(domObj, splitM[2] || "");
          return "";
        }
      }
      return full;
    });

    seg = seg.replace(hashRe, (full, tagName) => {
      const name = String(tagName || "").trim();
      if (!name) return full;
      if (stripGoalTags && /^(?:week-goal|quarter-goal|year-goal)$/i.test(name)) {
        return "";
      }
      if (/^p[123]$/i.test(name)) {
        levels.add(name.toUpperCase());
        return "";
      }
      const projTag = /^project\/([\p{L}\p{N}_-]+)$/iu.exec(name);
      if (projTag) {
        if (!project) project = cleanTokenText(projTag[1]);
        return "";
      }
      const domObj = domainInfo(name, domainsList);
      if (domObj) {
        pushDomain(domObj, "");
        return "";
      }
      const clean = cleanHashTag(name);
      if (clean && !seenHash.has(clean)) {
        seenHash.add(clean);
        hashTags.push(clean);
      }
      return "";
    });

    return seg;
  }).join("");

  const label = plain.replace(/[ \t]+\^[A-Za-z0-9-]+$/, "").replace(/\s{2,}/g, " ").trim();
  const priority = ["P1", "P2", "P3"].find(p => levels.has(p)) || "";
  const primary = tags[0] || defaultDomain;
  return {
    label,
    tags,
    hashTags,
    priority,
    project,
    hasExplicitDomain: tags.length > 0,
    domain: primary ? primary.domain : "",
    domainLabel: primary ? primary.domainLabel : "",
    tone: primary ? (primary.tone || "other") : "",
    subtype: primary ? (primary.subtype || "") : ""
  };
}

// ---------- High-level configuration editors ----------

async function upsertDomain({ originalId = "", id = "", label, tone = "study", subtypes = [] }) {
  const cleanLabel = cleanTokenText(label);
  if (!cleanLabel) throw new Error("请填写分类名称。");
  return saveConfig(cfg => {
    const cleanSub = (Array.isArray(subtypes) ? subtypes : String(subtypes || "").split(/[,，、\n]/))
      .map(s => cleanTokenText(s))
      .filter(Boolean);
    const targetId = originalId || id || slugifyId(cleanLabel, "dom");
    const existing = cfg.taskDomains.find(d => d.id === targetId);
    if (existing) {
      const prevLabel = existing.label;
      existing.label = cleanLabel;
      existing.tone = validTone(tone, existing.tone);
      // Keep old label as alias so historical notes remain parseable
      const nextAliases = new Set([...(existing.aliases || []), prevLabel, cleanLabel]);
      existing.aliases = [...nextAliases].filter(Boolean);
      if (subtypes !== undefined) existing.subtypes = [...new Set(cleanSub)];
    } else {
      if (cfg.taskDomains.some(d => d.label === cleanLabel)) {
        throw new Error(`已存在同名分类「${cleanLabel}」`);
      }
      cfg.taskDomains.push({
        id: slugifyId(cleanLabel, "dom"),
        label: cleanLabel,
        tone: validTone(tone, "study"),
        aliases: [cleanLabel],
        subtypes: [...new Set(cleanSub)],
        builtin: false
      });
    }
  });
}

async function removeDomain(domainId) {
  return saveConfig(cfg => {
    const idx = cfg.taskDomains.findIndex(d => d.id === domainId);
    if (idx < 0) return;
    if (["work", "sport"].includes(cfg.taskDomains[idx].id)) {
      throw new Error("「工作」与「运动」为核心模块联动分类，不可删除，但可增删其细分类型。");
    }
    cfg.taskDomains.splice(idx, 1);
  });
}

async function addSubtype(domainId, subtype) {
  const cleanSub = cleanTokenText(subtype);
  if (!cleanSub) throw new Error("请填写具体类型名称。");
  return saveConfig(cfg => {
    const dom = cfg.taskDomains.find(d => d.id === domainId);
    if (!dom) throw new Error("找不到指定分类：" + domainId);
    if (!dom.subtypes.includes(cleanSub)) dom.subtypes.push(cleanSub);
  });
}

async function renameSubtype(domainId, oldSub, newSub) {
  const cleanNew = cleanTokenText(newSub);
  if (!cleanNew) throw new Error("具体类型名称不能为空。");
  return saveConfig(cfg => {
    const dom = cfg.taskDomains.find(d => d.id === domainId);
    if (!dom) return;
    const idx = dom.subtypes.indexOf(oldSub);
    if (idx >= 0) dom.subtypes[idx] = cleanNew;
    else if (!dom.subtypes.includes(cleanNew)) dom.subtypes.push(cleanNew);
    dom.subtypes = [...new Set(dom.subtypes)];
  });
}

async function removeSubtype(domainId, subtype) {
  return saveConfig(cfg => {
    const dom = cfg.taskDomains.find(d => d.id === domainId);
    if (!dom) return;
    dom.subtypes = dom.subtypes.filter(s => s !== subtype);
  });
}

async function upsertWorkProject({ id = "", label, target = "" }) {
  const cleanLabel = cleanTokenText(label);
  if (!cleanLabel) throw new Error("请填写课题名称。");
  const cleanTarget = cleanFolderPath(target).replace(/\.md$/i, "");
  return saveConfig(cfg => {
    const hit = id ? cfg.workProjects.find(p => p.id === id) : null;
    if (hit) {
      hit.label = cleanLabel;
      hit.target = cleanTarget;
    } else {
      if (cfg.workProjects.some(p => p.label === cleanLabel)) {
        throw new Error(`已存在课题「${cleanLabel}」`);
      }
      cfg.workProjects.push({ id: slugifyId(cleanLabel, "proj"), label: cleanLabel, target: cleanTarget });
    }
  });
}

async function removeWorkProject(id) {
  return saveConfig(cfg => {
    cfg.workProjects = cfg.workProjects.filter(p => p.id !== id);
  });
}

async function addMemoPresetTag(tag) {
  const clean = cleanHashTag(tag);
  if (!clean) throw new Error("请输入有效标签名称。");
  return saveConfig(cfg => {
    if (!cfg.memoPresetTags.includes(clean)) cfg.memoPresetTags.push(clean);
  });
}

async function renameMemoPresetTag(oldTag, newTag) {
  const cleanNew = cleanHashTag(newTag);
  if (!cleanNew) throw new Error("标签名称不能为空。");
  return saveConfig(cfg => {
    const idx = cfg.memoPresetTags.indexOf(oldTag);
    if (idx >= 0) cfg.memoPresetTags[idx] = cleanNew;
    else if (!cfg.memoPresetTags.includes(cleanNew)) cfg.memoPresetTags.push(cleanNew);
    cfg.memoPresetTags = normalizeTagArray(cfg.memoPresetTags);
  });
}

async function removeMemoPresetTag(tag) {
  return saveConfig(cfg => {
    cfg.memoPresetTags = cfg.memoPresetTags.filter(t => t !== tag);
  });
}

async function upsertPromoteTarget({ id = "", label, folder, template = "模板/随心记卡片模板.md", cssclasses = '["article-note"]', defaultTags = ["随心记"] }) {
  const cleanLabel = String(label || "").trim();
  const cleanFolder = cleanFolderPath(folder);
  if (!cleanLabel || !cleanFolder) throw new Error("请填写预设名称与目标目录。");
  return saveConfig(cfg => {
    const hit = id ? cfg.promoteTargets.find(t => t.id === id) : cfg.promoteTargets.find(t => t.folder === cleanFolder);
    if (hit) {
      hit.label = cleanLabel;
      hit.folder = cleanFolder;
      hit.template = template;
      hit.cssclasses = cssclasses;
      hit.defaultTags = normalizeTagArray(defaultTags);
    } else {
      cfg.promoteTargets.push({
        id: slugifyId(cleanLabel, "target"),
        label: cleanLabel,
        folder: cleanFolder,
        template,
        cssclasses,
        defaultTags: normalizeTagArray(defaultTags)
      });
    }
  });
}

async function removePromoteTarget(id) {
  return saveConfig(cfg => {
    if (cfg.promoteTargets.length <= 1) throw new Error("至少保留 1 个常用去向预设。");
    cfg.promoteTargets = cfg.promoteTargets.filter(t => t.id !== id);
  });
}

async function upsertCustomModule(modInput) {
  const cleanName = cleanFolderName(modInput?.name);
  if (!cleanName) throw new Error("请填写模块名称。");
  if (["工作", "运动", "热量", "财务", "活动"].includes(cleanName)) {
    throw new Error(`「${cleanName}」为内置核心模块保留名，请更换其他名称。`);
  }
  return saveConfig(cfg => {
    const existing = modInput.id ? cfg.customModules.find(m => m.id === modInput.id) : null;
    const cols = Array.isArray(modInput.columns)
      ? modInput.columns
      : String(modInput.columns || "").split(/[|｜,，、\n]/).map(s => cleanTokenText(s)).filter(Boolean);
    const normalized = {
      id: existing?.id || slugifyId(cleanName, "mod"),
      name: cleanName,
      folderName: cleanFolderName(modInput.folderName || existing?.folderName || cleanName) || cleanName,
      tone: validTone(modInput.tone, existing?.tone || "study"),
      badge: cleanTokenText(modInput.badge) || existing?.badge || "自定义",
      description: String(modInput.description || "").trim() || `记录每日「${cleanName}」过程与关键要点`,
      schemaType: SCHEMA_OPTIONS.some(s => s.id === modInput.schemaType) ? modInput.schemaType : "bullets",
      sectionTitle: cleanTokenText(modInput.sectionTitle || ""),
      columns: cols,
      enabled: modInput.enabled !== false
    };
    if (existing) {
      Object.assign(existing, normalized);
    } else {
      if (cfg.customModules.some(m => m.name === cleanName)) {
        throw new Error(`已存在同名自定义模块「${cleanName}」`);
      }
      cfg.customModules.push(normalized);
    }
  });
}

async function removeCustomModule(id) {
  return saveConfig(cfg => {
    cfg.customModules = cfg.customModules.filter(m => m.id !== id);
  });
}

function buildCustomModuleMarkdown(date, modDef) {
  const name = modDef.name || "自定义模块";
  const sectionTitle = modDef.sectionTitle || (
    modDef.schemaType === "table" ? `${name}记录表`
      : modDef.schemaType === "checklist" ? `${name}打卡清单`
      : `${name}笔记与沉淀`
  );
  const parts = [
    "---",
    `date: ${date}`,
    `diary_module: ${modDef.id}`,
    `tags: [Diary, Module, Custom, ${cleanTokenText(name)}]`,
    `cssclasses: [diary-plan-module, diary-module-${modDef.tone || "study"}, diary-module-custom]`,
    'number headings: "off"',
    "---",
    "",
    `> [!summary]+ ${name} · ${date}`,
    `> [[日记/日记/${date}|← 返回当日主日记]] · [[日记/00_日记中心|日记中心]]`,
    "",
    `## ${sectionTitle}`,
    ""
  ];
  if (modDef.schemaType === "table") {
    const cols = modDef.columns?.length ? modDef.columns : ["项目", "记录内容", "备注"];
    parts.push(
      `| ${cols.join(" | ")} |`,
      `| ${cols.map(() => "---").join(" | ")} |`,
      `| ${cols.map(() => "").join(" | ")} |`,
      ""
    );
  } else if (modDef.schemaType === "checklist") {
    parts.push("- [ ] ", "");
  } else {
    parts.push("- **核心记录**：", "- **收获与发现**：", "");
  }
  parts.push("~~~dataviewjs", 'await dv.view("scripts/diary-plan", {view:"detail"});', "~~~", "");
  return parts.join("\n");
}

// Display-only copy. Never serialized by loadConfig/saveConfig.
const identity = Object.freeze({
  name: "Here & Yonder", chinese: "寰宇", prefix: "Here·Yonder",
  calendar: "Here·Yonder Calendar", memo: "Here·Yonder Memo",
  theme: "Here·Yonder Theme", reminder: "Here·Yonder Reminder",
  verse: Object.freeze({
    home: "落笔记朝夕，举目望星河。",
    work: "事有经纬，行有次第。",
    sport: "动静相宜，贵在有恒。",
    reading: "展卷有得，掩卷有思。",
    daily: "一日长短，几行小记。",
    memo: "偶得一念，且寄纸上。",
    calendar: "日往月来，四时有序。",
    review: "循旧迹，知来路。",
    draft: "拾零成篇，缀字成章。"
  })
});

function titlePage(host) {
  const part = (tag, cls, text) => {
    const node = host.ownerDocument.createElement(tag);
    node.className = "yonder-" + cls;
    node.textContent = text;
    host.appendChild(node);
    return node;
  };
  host.classList.add("yonder-front");
  const h = part("h1", "latin", identity.name);
  h.setAttribute("aria-label", identity.name + " · " + identity.chinese);
  part("div", "chinese", identity.chinese).setAttribute("aria-hidden", "true");
  part("span", "rule", "◇").setAttribute("aria-hidden", "true");
  part("p", "verse", identity.verse.home);
  const today = host.ownerDocument.defaultView?.moment?.();
  if (today) part("div", "today", today.locale("zh-cn").format("YYYY 年 M 月 D 日 · dddd"));
}

return {
  identity, titlePage,
  CONFIG_DIR,
  CONFIG_PATH,
  TONE_OPTIONS,
  SCHEMA_OPTIONS,
  BUILTIN_TASK_DOMAINS,
  OTHER_TASK_DOMAIN,
  DEFAULT_WORK_PROJECTS,
  DEFAULT_MEMO_PRESET_TAGS,
  DEFAULT_PROMOTE_TARGETS,
  cleanTokenText,
  cleanHashTag,
  cleanFolderName,
  cleanFolderPath,
  normalizeTagArray,
  slugifyId,
  defaultConfig,
  getConfig,
  loadConfig,
  saveConfig,
  domainInfo,
  formatTypeToken,
  formatTagList,
  parseTagTokens,
  upsertDomain,
  removeDomain,
  addSubtype,
  renameSubtype,
  removeSubtype,
  upsertWorkProject,
  removeWorkProject,
  addMemoPresetTag,
  renameMemoPresetTag,
  removeMemoPresetTag,
  upsertPromoteTarget,
  removePromoteTarget,
  upsertCustomModule,
  removeCustomModule,
  buildCustomModuleMarkdown
};
