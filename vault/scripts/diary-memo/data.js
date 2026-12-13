// Here·Yonder Memo ("随心记") data layer: stream storage, thread CRUD, custom promote routing & draft assembly.
const MEMO_ROOT = "00_Inbox_收集箱/个人随记";
const STREAM_DIR = "00_Inbox_收集箱/个人随记/随心记流";
const WORKBENCH_PATH = "00_Inbox_收集箱/个人随记/00_随心记工作台.md";
const sharedCfgSym = Symbol.for("diaryos.diary.sharedConfig.api.v1");
const sharedCfgStampSym = Symbol.for("diaryos.diary.sharedConfig.stamp.v1");

function sharedCfg() {
  return app?.[sharedCfgSym] || null;
}

const PRESET_TAGS = [
  "方法论",
  "灵感火花",
  "深度思考",
  "读书感悟",
  "文学叙事",
  "金句摘录",
  "录音纪要",
  "生活随感"
];

const STATUS_META = {
  inbox: { id: "inbox", token: "🌱 闪念", label: "闪念", tone: "inbox" },
  growing: { id: "growing", token: "🌿 延伸中", label: "延伸中", tone: "growing" },
  archived: { id: "archived", token: "🌲 已归档", label: "已归档", tone: "archived" }
};

const PROMOTE_TARGETS = [
  {
    id: "evergreen",
    label: "永久笔记 / 方法论卡片",
    folder: "02_成长与创作/05_永久笔记",
    template: "模板/随心记卡片模板.md",
    cssclasses: '["article-note"]',
    defaultTags: ["Evergreen", "随心记"]
  },
  {
    id: "work",
    label: "工作与项目灵感笔记",
    folder: "00_工作与项目",
    template: "模板/随心记卡片模板.md",
    cssclasses: "[]",
    defaultTags: ["Work", "随心记"]
  },
  {
    id: "writing",
    label: "作品输出 / 叙事写作草稿",
    folder: "02_成长与创作/07_作品输出",
    template: "模板/作品孵化模板.md",
    cssclasses: '["article-note"]',
    defaultTags: ["Writing", "随心记"]
  },
  {
    id: "article",
    label: "阅读感悟 / 长文思考稿",
    folder: "02_成长与创作/01_阅读沉淀",
    template: "模板/作品孵化模板.md",
    cssclasses: '["article-note"]',
    defaultTags: ["Article", "Reading", "随心记"]
  },
  {
    id: "growth",
    label: "日常成长与阶段复盘",
    folder: "02_成长与创作/02_感悟复盘",
    template: "模板/随心记卡片模板.md",
    cssclasses: '["article-note"]',
    defaultTags: ["Life", "随心记"]
  }
];

function syncFromSharedConfig() {
  const sc = sharedCfg();
  if (!sc?.getConfig) return;
  const cfg = sc.getConfig();
  if (Array.isArray(cfg.memoPresetTags)) {
    PRESET_TAGS.splice(0, PRESET_TAGS.length, ...cfg.memoPresetTags);
  }
  if (Array.isArray(cfg.promoteTargets) && cfg.promoteTargets.length) {
    PROMOTE_TARGETS.splice(0, PROMOTE_TARGETS.length, ...cfg.promoteTargets);
  }
}

async function ensureSharedConfig() {
  const cfgFile = app.vault.getAbstractFileByPath("scripts/diary-shared/config.js");
  if (cfgFile) {
    const stamp = `${cfgFile.stat?.mtime || 0}:${cfgFile.stat?.size || 0}`;
    if (!app[sharedCfgSym] || app[sharedCfgStampSym] !== stamp) {
      const src = await app.vault.cachedRead(cfgFile);
      app[sharedCfgSym] = new Function("app", src)(app);
      app[sharedCfgStampSym] = stamp;
    }
    await app[sharedCfgSym].loadConfig();
    syncFromSharedConfig();
  }
  return sharedCfg();
}

syncFromSharedConfig();

function pad2(n) {
  return String(n).padStart(2, "0");
}

function nowParts(now = new Date()) {
  const yyyy = now.getFullYear();
  const mm = pad2(now.getMonth() + 1);
  const dd = pad2(now.getDate());
  const hh = pad2(now.getHours());
  const mi = pad2(now.getMinutes());
  const ss = pad2(now.getSeconds());
  return {
    date: `${yyyy}-${mm}-${dd}`,
    monthKey: `${yyyy}-${mm}`,
    time: `${hh}:${mi}`,
    stamp: `${mm}${dd}${hh}${mi}${ss}`
  };
}

function generateId(now = new Date()) {
  const { stamp } = nowParts(now);
  const rnd = Math.random().toString(36).slice(2, 6);
  return `m-${stamp}-${rnd}`;
}

function cleanFileName(raw) {
  return String(raw ?? "")
    .replace(/[\\/:*?"<>|\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function normalizeTag(t) {
  return String(t ?? "")
    .replace(/^[#\s]+/, "")
    .replace(/[\s\[\]()`|#\r\n]+/g, "")
    .trim();
}

function normalizeTags(tags) {
  const out = [];
  const seen = new Set();
  for (const raw of (tags || [])) {
    const clean = normalizeTag(raw);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

function statusFromToken(tokenStr) {
  const s = String(tokenStr || "");
  if (s.includes("已归档") || s.includes("archived") || s.includes("🌲")) return "archived";
  if (s.includes("延伸") || s.includes("growing") || s.includes("🌿")) return "growing";
  return "inbox";
}

function statusToken(status) {
  return STATUS_META[status]?.token || STATUS_META.inbox.token;
}

function smartNormalizeInput(rawText) {
  // Collapse 长链接/share style "Title\nhttps://..." gracefully if user pasted bare URL right below a title line
  const lines = String(rawText ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const cur = lines[i].trimEnd();
    const next = (lines[i + 1] ?? "").trim();
    if (cur && !/^https?:\/\//i.test(cur) && !/\[.*\]\(https?:\/\//i.test(cur) && /^https?:\/\/\S+$/i.test(next)) {
      out.push(`[${cur.trim()}](${next})`);
      i++;
      continue;
    }
    out.push(cur);
  }
  return out.join("\n").trim();
}

function formatMemoHeader({ time, tags, status, id }) {
  const tagText = tags.length ? tags.map(t => "#" + t).join(" ") : "#未分类";
  return `### ${time} · ${tagText} · ${statusToken(status)} · \`${id}\``;
}

function formatMemoBlock(memo) {
  const lines = [formatMemoHeader(memo)];
  if (memo.content) lines.push(memo.content);
  for (const th of (memo.threads || [])) {
    lines.push(`- ↳ \`${th.time}\` ${th.text}`);
  }
  for (const lk of (memo.links || [])) {
    lines.push(`- ↗ **${lk.kind}**：${lk.targetText}`);
  }
  return lines;
}

const DATE_H2_RE = /^##[ \t]+(\d{4}-\d{2}-\d{2})[ \t]*$/;
const MEMO_H3_RE = /^###[ \t]+(\d{2}:\d{2})[ \t]+·[ \t]+(.+?)[ \t]+·[ \t]+([^·\n]+?)[ \t]+·[ \t]+`([A-Za-z0-9_-]+)`[ \t]*$/;
const THREAD_RE = /^- ↳ `([^`]+)`[ \t]+(.+)$/;
const LINK_RE = /^- ↗ \*\*(已升格|已归档|已拼装)\*\*[：:][ \t]*(.+)$/;

function parseStreamMarkdown(text, filePath) {
  const lines = String(text ?? "").replace(/^\uFEFF/, "").split(/\r?\n/);
  const memos = [];
  let currentDate = "";
  let inYaml = lines[0]?.trim() === "---";

  let active = null;
  const flush = (endLine) => {
    if (!active) return;
    active.endLine = endLine;
    active.content = active.bodyLines.join("\n").trim();
    delete active.bodyLines;
    memos.push(active);
    active = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (inYaml) {
      if (i > 0 && /^(---|\.\.\.)$/.test(trimmed)) inYaml = false;
      continue;
    }

    const dm = DATE_H2_RE.exec(trimmed);
    if (dm) {
      flush(i);
      currentDate = dm[1];
      continue;
    }

    const hm = MEMO_H3_RE.exec(trimmed);
    if (hm) {
      flush(i);
      const rawTags = hm[2]
        .split(/\s+/)
        .map(x => x.trim())
        .filter(x => x.startsWith("#") && x !== "#未分类")
        .map(x => x.slice(1));
      active = {
        id: hm[4],
        filePath,
        date: currentDate || filePath.slice(-10, -3) + "-01",
        time: hm[1],
        tags: normalizeTags(rawTags),
        status: statusFromToken(hm[3]),
        startLine: i,
        endLine: i + 1,
        bodyLines: [],
        threads: [],
        links: []
      };
      continue;
    }

    if (!active) continue;
    if (/^##?[ \t]+/.test(trimmed)) {
      flush(i);
      continue;
    }
    const tm = THREAD_RE.exec(trimmed);
    if (tm) {
      active.threads.push({ time: tm[1], text: tm[2].trim() });
      continue;
    }
    const lm = LINK_RE.exec(trimmed);
    if (lm) {
      active.links.push({ kind: lm[1], targetText: lm[2].trim() });
      continue;
    }
    active.bodyLines.push(raw);
  }
  flush(lines.length);
  return memos;
}

async function ensureFolder(folderPath) {
  if (app.vault.getAbstractFileByPath(folderPath)) return;
  const parts = folderPath.split("/").filter(Boolean);
  let cur = "";
  for (const part of parts) {
    cur = cur ? `${cur}/${part}` : part;
    if (!app.vault.getAbstractFileByPath(cur)) {
      try { await app.vault.createFolder(cur); } catch (_) {}
    }
  }
}

function streamPathForMonth(monthKey) {
  return `${STREAM_DIR}/${monthKey}.md`;
}

async function ensureStreamFile(monthKey) {
  const path = streamPathForMonth(monthKey);
  let file = app.vault.getAbstractFileByPath(path);
  if (file) return file;
  await ensureFolder(STREAM_DIR);
  const initial = [
    "---",
    `month: ${monthKey}`,
    "tags: [Inbox, MemoStream]",
    "cssclasses: [diary-memo-stream]",
    "---",
    "",
    `# 随心记流 · ${monthKey}`,
    "",
    `> 返回工作台：[[${WORKBENCH_PATH}|00_随心记工作台]]`,
    ""
  ].join("\n");
  try {
    file = await app.vault.create(path, initial);
  } catch (_) {
    file = app.vault.getAbstractFileByPath(path);
  }
  return file;
}

async function listMemos() {
  const folder = app.vault.getAbstractFileByPath(STREAM_DIR);
  if (!folder?.children?.length) return [];
  const files = folder.children
    .filter(f => f.path.endsWith(".md") && /^\d{4}-\d{2}\.md$/.test(f.name))
    .sort((a, b) => b.name.localeCompare(a.name));
  const all = [];
  for (const f of files) {
    const text = await (app.vault.cachedRead ? app.vault.cachedRead(f) : app.vault.read(f));
    all.push(...parseStreamMarkdown(text, f.path));
  }
  return all.sort((a, b) =>
    b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || b.id.localeCompare(a.id)
  );
}

async function addMemo({ content, tags = [], status = "inbox", now = new Date() }) {
  const normalized = smartNormalizeInput(content);
  if (!normalized) throw new Error("请先写点内容再记录。");
  const { date, monthKey, time } = nowParts(now);
  const cleanTags = normalizeTags(tags);
  const id = generateId(now);
  const blockLines = formatMemoBlock({
    id,
    time,
    tags: cleanTags,
    status: STATUS_META[status] ? status : "inbox",
    content: normalized,
    threads: [],
    links: []
  });

  const file = await ensureStreamFile(monthKey);
  await app.vault.process(file, current => {
    const newline = current.includes("\r\n") ? "\r\n" : "\n";
    const lines = current.split(/\r?\n/);
    const h2Idx = lines.findIndex(l => l.trim() === `## ${date}`);
    if (h2Idx < 0) {
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      lines.push("", `## ${date}`, "", ...blockLines, "");
      return lines.join(newline);
    }
    let sectionEnd = lines.findIndex((l, idx) => idx > h2Idx && /^##[ \t]+\d{4}-\d{2}-\d{2}/.test(l.trim()));
    if (sectionEnd < 0) sectionEnd = lines.length;
    while (sectionEnd > h2Idx + 1 && !lines[sectionEnd - 1].trim()) sectionEnd--;
    lines.splice(sectionEnd, 0, "", ...blockLines);
    return lines.join(newline);
  });

  return { id, date, time, tags: cleanTags, status, content: normalized, filePath: file.path };
}

async function mutateMemoById(filePath, memoId, mutator) {
  const file = app.vault.getAbstractFileByPath(filePath);
  if (!file) throw new Error("找不到原随心记文件：" + filePath);
  let updatedMemo = null;
  await app.vault.process(file, current => {
    const newline = current.includes("\r\n") ? "\r\n" : "\n";
    const parsed = parseStreamMarkdown(current, filePath);
    const target = parsed.find(m => m.id === memoId);
    if (!target) throw new Error("该条随心记已变动或已被删除，请刷新列表。");

    const lines = current.split(/\r?\n/);
    const next = mutator({ ...target, tags: [...target.tags], threads: [...target.threads], links: [...target.links] });
    if (next === null) {
      // Remove block + trailing blank line
      let removeCount = target.endLine - target.startLine;
      if (target.startLine > 0 && !lines[target.startLine - 1].trim()) {
        lines.splice(target.startLine - 1, removeCount + 1);
      } else {
        lines.splice(target.startLine, removeCount);
      }
      updatedMemo = null;
    } else {
      const replacement = formatMemoBlock(next);
      // Preserve one blank line if previous line was non-empty
      const hasTrailingBlank = target.endLine < lines.length && !lines[target.endLine].trim();
      lines.splice(target.startLine, target.endLine - target.startLine, ...replacement, ...(hasTrailingBlank ? [] : [""]));
      updatedMemo = next;
    }
    return lines.join(newline);
  });
  return updatedMemo;
}

async function appendThread(memo, threadText, now = new Date()) {
  const clean = smartNormalizeInput(threadText);
  if (!clean) throw new Error("请填写延伸追记内容。");
  const np = nowParts(now);
  const stampLabel = np.date === memo.date ? np.time : `${np.date.slice(5)} ${np.time}`;
  return mutateMemoById(memo.filePath, memo.id, cur => {
    cur.threads.push({ time: stampLabel, text: clean.replace(/\n+/g, " ") });
    if (cur.status === "inbox") cur.status = "growing";
    return cur;
  });
}

async function updateThread(memo, threadIndex, nextText) {
  const clean = smartNormalizeInput(nextText);
  if (!clean) throw new Error("延伸追记内容不能为空。");
  return mutateMemoById(memo.filePath, memo.id, cur => {
    if (!Number.isInteger(threadIndex) || threadIndex < 0 || threadIndex >= cur.threads.length) {
      throw new Error("找不到要修改的延伸追记，请刷新后重试。");
    }
    cur.threads[threadIndex] = {
      ...cur.threads[threadIndex],
      text: clean.replace(/\n+/g, " ")
    };
    return cur;
  });
}

async function deleteThread(memo, threadIndex) {
  return mutateMemoById(memo.filePath, memo.id, cur => {
    if (!Number.isInteger(threadIndex) || threadIndex < 0 || threadIndex >= cur.threads.length) {
      throw new Error("找不到要删除的延伸追记，请刷新后重试。");
    }
    cur.threads.splice(threadIndex, 1);
    return cur;
  });
}

async function setMemoStatus(memo, status) {
  if (!STATUS_META[status]) throw new Error("无效状态：" + status);
  return mutateMemoById(memo.filePath, memo.id, cur => {
    cur.status = status;
    return cur;
  });
}

async function updateMemo(memo, { content, tags, status, threads }) {
  const normalized = smartNormalizeInput(content);
  if (!normalized) throw new Error("正文不能为空。");
  return mutateMemoById(memo.filePath, memo.id, cur => {
    cur.content = normalized;
    if (tags !== undefined) cur.tags = normalizeTags(tags);
    if (status && STATUS_META[status]) cur.status = status;
    if (Array.isArray(threads)) {
      cur.threads = threads
        .map(th => ({
          time: String(th?.time || nowParts().time).trim(),
          text: smartNormalizeInput(th?.text || "").replace(/\n+/g, " ")
        }))
        .filter(th => th.text);
    }
    return cur;
  });
}

async function deleteMemo(memo) {
  return mutateMemoById(memo.filePath, memo.id, () => null);
}

function cleanFolderInput(rawFolder) {
  return String(rawFolder ?? "")
    .replace(/\\/g, "/")
    .split("/")
    .map(seg => seg.trim())
    .filter(seg => seg && seg !== "." && seg !== "..")
    .join("/");
}

function resolveUniqueNotePath(folder, rawTitle) {
  const normFolder = cleanFolderInput(folder);
  const clean = cleanFileName(String(rawTitle || "").replace(/\.md$/i, "")) || "未命名笔记";
  const prefix = normFolder ? `${normFolder}/` : "";
  const desiredPath = `${prefix}${clean}.md`;
  let candidate = desiredPath;
  let idx = 2;
  while (app.vault.getAbstractFileByPath(candidate)) {
    candidate = `${prefix}${clean} (${idx++}).md`;
  }
  return {
    folder: normFolder,
    desiredPath,
    notePath: candidate,
    noteTitle: candidate.slice(prefix.length, -3),
    hasConflict: candidate !== desiredPath
  };
}

function previewPromoteTargetPath(folder, rawTitle) {
  return resolveUniqueNotePath(folder, rawTitle);
}

async function promoteToNewNote(memo, { title, targetId = "evergreen", customFolder = "", templatePath = "", markArchived = true } = {}) {
  syncFromSharedConfig();
  const target = PROMOTE_TARGETS.find(t => t.id === targetId) || PROMOTE_TARGETS[0];
  const folder = cleanFolderInput(customFolder || target.folder);
  if (folder) await ensureFolder(folder);

  const fallbackTitle = memo.content.split(/\n/)[0].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").slice(0, 28);
  const { notePath, noteTitle } = resolveUniqueNotePath(folder, title || fallbackTitle);
  const { date } = nowParts();

  const mergedTags = normalizeTags([...(target.defaultTags || []), ...(memo.tags || [])]);
  const chosenTplPath = templatePath || target.template;
  const tplFile = app.vault.getAbstractFileByPath(chosenTplPath);
  const bodyLines = [memo.content];
  if (memo.threads?.length) {
    bodyLines.push("", "## 延伸脉络", "");
    for (const th of memo.threads) {
      bodyLines.push(`- **${th.time}**：${th.text}`);
    }
  }
  const sourceLink = `[[${memo.filePath}#${memo.date}|随心记 ${memo.date} ${memo.time} (${memo.id})]]`;

  let noteText = "";
  if (tplFile) {
    const rawTpl = await app.vault.read(tplFile);
    noteText = rawTpl
      .replace(/\{\{title\}\}/g, noteTitle)
      .replace(/\{\{date\}\}/g, date)
      .replace(/\{\{tags\}\}/g, JSON.stringify(mergedTags))
      .replace(/\{\{cssclasses\}\}/g, target.cssclasses || "[]")
      .replace(/\{\{source\}\}/g, sourceLink)
      .replace(/\{\{body\}\}/g, bodyLines.join("\n"));
  } else {
    noteText = [
      "---",
      `title: "${noteTitle.replace(/"/g, '\\"')}"`,
      `created: ${date}`,
      `tags: ${JSON.stringify(mergedTags)}`,
      `cssclasses: ${target.cssclasses || "[]"}`,
      "status: growing",
      "---",
      "",
      `# ${noteTitle}`,
      "",
      bodyLines.join("\n"),
      "",
      "## 灵感来源",
      "",
      `- ${sourceLink}`,
      ""
    ].join("\n");
  }

  const created = await app.vault.create(notePath, noteText);
  const targetNoExt = notePath.replace(/\.md$/, "");
  await mutateMemoById(memo.filePath, memo.id, cur => {
    cur.links.push({ kind: "已升格", targetText: `[[${targetNoExt}|${noteTitle}]]` });
    if (markArchived) cur.status = "archived";
    else if (cur.status === "inbox") cur.status = "growing";
    return cur;
  });
  return created;
}

async function appendToExistingNote(memo, targetPath, { markArchived = true } = {}) {
  const file = app.vault.getAbstractFileByPath(targetPath);
  if (!file) throw new Error("找不到目标笔记：" + targetPath);
  const { date, time } = nowParts();
  const baseName = file.name.replace(/\.md$/, "");

  const block = [
    "",
    `> [!note]- 随心记沉淀 · ${memo.date} ${memo.time}（归档于 ${date} ${time}）`,
    ...memo.content.split(/\r?\n/).map(l => `> ${l}`),
    ...(memo.threads || []).map(th => `> - ↳ \`${th.time}\` ${th.text}`),
    `> 来源：[[${memo.filePath}#${memo.date}|${memo.id}]]`
  ];

  await app.vault.process(file, current => {
    const newline = current.includes("\r\n") ? "\r\n" : "\n";
    return current.replace(/\s+$/, "") + newline + block.join(newline) + newline;
  });

  const targetNoExt = targetPath.replace(/\.md$/, "");
  await mutateMemoById(memo.filePath, memo.id, cur => {
    cur.links.push({ kind: "已归档", targetText: `[[${targetNoExt}|${baseName}]]` });
    if (markArchived) cur.status = "archived";
    else if (cur.status === "inbox") cur.status = "growing";
    return cur;
  });
  return file;
}

async function assembleDraftFromMemos(memos, { title, targetId = "article", customFolder = "", markArchived = false } = {}) {
  if (!memos?.length) throw new Error("请至少选择一条随心记，再整理成文章。");
  syncFromSharedConfig();
  const target = PROMOTE_TARGETS.find(t => t.id === targetId) || PROMOTE_TARGETS.find(t => t.id === "article") || PROMOTE_TARGETS[0];
  const folder = cleanFolderInput(customFolder || target.folder);
  if (folder) await ensureFolder(folder);

  const { notePath, noteTitle } = resolveUniqueNotePath(folder, title || `随笔汇编_${nowParts().date}`);
  const { date } = nowParts();

  // Order chronologically (oldest -> newest) so narrative builds naturally
  const ordered = [...memos].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const tagUnion = normalizeTags(["作品草稿", "随心记汇编", ...ordered.flatMap(m => m.tags || [])]);

  const sections = ordered.map((m, idx) => {
    const tagLine = m.tags.length ? m.tags.map(t => `#${t}`).join(" ") : "";
    const parts = [
      `### 片段 ${idx + 1}（${m.date} ${m.time}${tagLine ? " · " + tagLine : ""}）`,
      "",
      m.content
    ];
    if (m.threads?.length) {
      parts.push("");
      for (const th of m.threads) {
        parts.push(`- **延伸（${th.time}）**：${th.text}`);
      }
    }
    return parts.join("\n");
  }).join("\n\n");

  const sourcesList = ordered
    .map(m => `- [[${m.filePath}#${m.date}|${m.date} ${m.time} (${m.id})]]`)
    .join("\n");

  const draftTpl = app.vault.getAbstractFileByPath("模板/作品孵化模板.md");
  let draftText = "";
  if (draftTpl) {
    const rawTpl = await app.vault.read(draftTpl);
    draftText = rawTpl
      .replace(/\{\{title\}\}/g, noteTitle)
      .replace(/\{\{date\}\}/g, date)
      .replace(/\{\{tags\}\}/g, JSON.stringify(tagUnion))
      .replace(/\{\{cssclasses\}\}/g, '["article-note"]')
      .replace(/\{\{count\}\}/g, String(ordered.length))
      .replace(/\{\{sections\}\}/g, sections)
      .replace(/\{\{sources\}\}/g, sourcesList);
  } else {
    draftText = [
      "---",
      `title: "${noteTitle.replace(/"/g, '\\"')}"`,
      `created: ${date}`,
      `tags: ${JSON.stringify(tagUnion)}`,
      'cssclasses: ["article-note"]',
      "status: draft",
      "---",
      "",
      `# ${noteTitle}`,
      "",
      "> [!abstract]+ 创作骨架与中心命题",
      `> 由 ${ordered.length} 条随心记聚合孵化，请在下方梳理核心论点后串写成正文。`,
      "",
      "## 1 核心立意与结构提纲",
      "",
      "- **核心观点**：",
      "- **目标读者 / 场景**：",
      "- **结构脉络**：引入现象 → 核心拆解 → 案例/重构 → 收束金句",
      "",
      "## 2 正文草稿",
      "",
      "*在此基于第 3 节的原始灵感片段展开连贯写作……*",
      "",
      "## 3 聚合原始灵感片段",
      "",
      sections,
      "",
      "## 4 随心记原始来源",
      "",
      sourcesList,
      ""
    ].join("\n");
  }

  const created = await app.vault.create(notePath, draftText);
  const targetNoExt = notePath.replace(/\.md$/, "");
  for (const m of ordered) {
    await mutateMemoById(m.filePath, m.id, cur => {
      cur.links.push({ kind: "已拼装", targetText: `[[${targetNoExt}|${noteTitle}]]` });
      if (markArchived) cur.status = "archived";
      else if (cur.status === "inbox") cur.status = "growing";
      return cur;
    });
  }
  return created;
}

function searchVaultMarkdownFiles(query = "", limit = 15) {
  const q = String(query || "").trim().toLowerCase();
  const files = app.vault.getMarkdownFiles ? app.vault.getMarkdownFiles() : [];
  const candidates = files.filter(f =>
    !f.path.startsWith(".diary-os-backups/") &&
    !f.path.startsWith("模板/") &&
    !f.path.startsWith(STREAM_DIR + "/") &&
    f.path !== WORKBENCH_PATH
  );
  const scored = [];
  for (const f of candidates) {
    const pLow = f.path.toLowerCase();
    const bLow = f.basename.toLowerCase();
    if (q) {
      if (!pLow.includes(q)) continue;
    }
    const score = bLow.startsWith(q) ? 3 : bLow.includes(q) ? 2 : 1;
    scored.push({ file: f, score, mtime: f.stat?.mtime || 0 });
  }
  scored.sort((a, b) => b.score - a.score || b.mtime - a.mtime);
  return scored.slice(0, limit).map(x => x.file);
}

function listVaultFolders(query = "", limit = 30) {
  const q = String(query || "").trim().toLowerCase();
  const folderSet = new Set(PROMOTE_TARGETS.map(t => t.folder).filter(Boolean));
  const files = app.vault.getAllLoadedFiles ? app.vault.getAllLoadedFiles() : (app.vault.getMarkdownFiles ? app.vault.getMarkdownFiles() : []);
  for (const f of files) {
    const isFolder = Array.isArray(f.children);
    const p = isFolder ? f.path : (f.parent?.path || (f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/")) : ""));
    if (!p || p === "/") continue;
    if (/^\.(?:obsidian|git|stfolder|diary-os-backups)/.test(p) || p.startsWith("模板/") || p === "模板" || p.startsWith(STREAM_DIR)) continue;
    folderSet.add(p);
  }
  const all = [...folderSet].filter(f => !q || f.toLowerCase().includes(q));
  all.sort((a, b) => {
    const aPre = PROMOTE_TARGETS.some(t => t.folder === a) ? 0 : 1;
    const bPre = PROMOTE_TARGETS.some(t => t.folder === b) ? 0 : 1;
    return aPre - bPre || a.localeCompare(b, "zh-CN");
  });
  return all.slice(0, limit);
}

function periodKey(dateStr, kind) {
  const d = String(dateStr || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return "";
  if (kind === "daily") return d;
  if (kind === "yearly") return d.slice(0, 4);
  if (kind === "monthly") return d.slice(0, 7);
  if (kind === "quarterly") {
    const q = Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1;
    return `${d.slice(0, 4)}-Q${q}`;
  }
  if (kind === "weekly") {
    const thursday = new Date(`${d}T00:00:00Z`);
    thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
    const y = thursday.getUTCFullYear();
    const days = (thursday.getTime() - Date.UTC(y, 0, 1)) / 86400000;
    return `${y}-W${String(Math.ceil((days + 1) / 7)).padStart(2, "0")}`;
  }
  return "";
}

function isoUtcStr(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function notePathForPeriod(kind, key) {
  const map = {
    daily: `日记/日记/${key}.md`,
    weekly: `日记/周记/${key}.md`,
    monthly: `日记/月记/${key}.md`,
    quarterly: `日记/季记/${key}.md`,
    yearly: `日记/年记/${key}.md`
  };
  return map[kind] || "";
}

function periodRange(kind, key = "", refDate = nowParts().date) {
  const cleanKind = String(kind || "all").trim();
  if (cleanKind === "all") {
    return { kind: "all", key: "all", start: "", end: "", label: "全部时间", diaryPath: "日记/00_日记中心.md" };
  }
  const targetKey = key || periodKey(refDate, cleanKind);
  if (cleanKind === "daily") {
    return {
      kind: "daily",
      key: targetKey,
      start: targetKey,
      end: targetKey,
      label: `今日 (${targetKey})`,
      diaryPath: notePathForPeriod("daily", targetKey)
    };
  }
  if (cleanKind === "weekly") {
    const m = /^(\d{4})-W(\d{2})$/.exec(targetKey);
    if (m) {
      const y = Number(m[1]);
      const w = Number(m[2]);
      const jan4 = new Date(Date.UTC(y, 0, 4));
      const week1Mon = jan4.getTime() - ((jan4.getUTCDay() || 7) - 1) * 86400000;
      const monMs = week1Mon + (w - 1) * 7 * 86400000;
      return {
        kind: "weekly",
        key: targetKey,
        start: isoUtcStr(monMs),
        end: isoUtcStr(monMs + 6 * 86400000),
        label: `本周 (${targetKey})`,
        diaryPath: notePathForPeriod("weekly", targetKey)
      };
    }
  }
  if (cleanKind === "monthly") {
    const m = /^(\d{4})-(\d{2})$/.exec(targetKey);
    if (m) {
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const endDay = new Date(Date.UTC(y, mo, 0)).getUTCDate();
      return {
        kind: "monthly",
        key: targetKey,
        start: `${targetKey}-01`,
        end: `${targetKey}-${String(endDay).padStart(2, "0")}`,
        label: `本月 (${targetKey})`,
        diaryPath: notePathForPeriod("monthly", targetKey)
      };
    }
  }
  if (cleanKind === "quarterly") {
    const m = /^(\d{4})-Q([1-4])$/.exec(targetKey);
    if (m) {
      const y = Number(m[1]);
      const q = Number(m[2]);
      const sm = (q - 1) * 3 + 1;
      const em = sm + 2;
      const endDay = new Date(Date.UTC(y, em, 0)).getUTCDate();
      return {
        kind: "quarterly",
        key: targetKey,
        start: `${y}-${String(sm).padStart(2, "0")}-01`,
        end: `${y}-${String(em).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`,
        label: `本季 (${targetKey})`,
        diaryPath: notePathForPeriod("quarterly", targetKey)
      };
    }
  }
  if (cleanKind === "yearly") {
    const m = /^(\d{4})$/.exec(targetKey);
    if (m) {
      return {
        kind: "yearly",
        key: targetKey,
        start: `${targetKey}-01-01`,
        end: `${targetKey}-12-31`,
        label: `本年 (${targetKey})`,
        diaryPath: notePathForPeriod("yearly", targetKey)
      };
    }
  }
  return { kind: cleanKind, key: targetKey, start: "", end: "", label: targetKey, diaryPath: "" };
}

function summarizeMemos(list, range = null) {
  const src = Array.isArray(list) ? list : [];
  const items = range?.start && range?.end
    ? src.filter(m => m.date >= range.start && m.date <= range.end)
    : src;

  let inbox = 0;
  let growing = 0;
  let archived = 0;
  let threadsCount = 0;
  let promotedCount = 0;
  const days = new Set();
  const tagMap = new Map();

  for (const m of items) {
    if (m.status === "archived") archived++;
    else if (m.status === "growing") growing++;
    else inbox++;

    threadsCount += (m.threads || []).length;
    if ((m.links || []).length > 0 || m.status === "archived") promotedCount++;
    if (m.date) days.add(m.date);
    for (const t of (m.tags || [])) {
      tagMap.set(t, (tagMap.get(t) || 0) + 1);
    }
  }

  const topTags = [...tagMap.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "zh-CN"));

  return {
    total: items.length,
    inbox,
    growing,
    archived,
    unarchived: inbox + growing,
    threadsCount,
    promotedCount,
    activeDays: days.size,
    topTags,
    items
  };
}

function summarizeAllPeriods(list, refDate = nowParts().date) {
  const periods = {};
  for (const kind of ["daily", "weekly", "monthly", "quarterly", "yearly"]) {
    const r = periodRange(kind, "", refDate);
    periods[kind] = { ...r, ...summarizeMemos(list, r) };
  }
  return { refDate, ...periods };
}

async function listMemosByPeriod(kind, key = "", refDate = nowParts().date) {
  const all = await listMemos();
  const r = periodRange(kind, key, refDate);
  return { ...r, ...summarizeMemos(all, r) };
}

return {
  MEMO_ROOT,
  STREAM_DIR,
  WORKBENCH_PATH,
  PRESET_TAGS,
  STATUS_META,
  PROMOTE_TARGETS,
  ensureSharedConfig,
  sharedConfig: sharedCfg,
  syncFromSharedConfig,
  nowParts,
  normalizeTags,
  smartNormalizeInput,
  parseStreamMarkdown,
  listMemos,
  addMemo,
  appendThread,
  updateThread,
  deleteThread,
  setMemoStatus,
  updateMemo,
  deleteMemo,
  promoteToNewNote,
  previewPromoteTargetPath,
  appendToExistingNote,
  assembleDraftFromMemos,
  searchVaultMarkdownFiles,
  listVaultFolders,
  periodKey,
  periodRange,
  notePathForPeriod,
  summarizeMemos,
  summarizeAllPeriods,
  listMemosByPeriod
};
