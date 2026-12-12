const date = input.date;
const file = app.vault.getAbstractFileByPath("scripts/diary-plan/data.js");
const api = new Function("app", await app.vault.read(file))(app);
const [day, carryover] = await Promise.all([
  api.readDay(date),
  api.previousWorkCarryover(date)
]);

const doc = dv.container.ownerDocument;
const el = (parent, tag, text, cls) => {
  const node = doc.createElement(tag);
  if (cls) node.className = cls;
  if (text != null && text !== "") node.textContent = text;
  parent.appendChild(node);
  return node;
};

const wrap = el(dv.container, "div", "", "diary-home-plan-wrap");
const grid = el(wrap, "div", "", "diary-stat-strip");

const tasks = (day.todoTasks || []).filter(t => !t.canceled);
const doneCount = tasks.filter(t => t.completed).length;
const partialCount = tasks.filter(t => t.partial).length;
const wTasks = (day.workTasks || []).filter(t => !t.canceled);
const sTasks = (day.sportTasks || []).filter(t => !t.canceled);

const openDaily = () => app.commands.executeCommandById("daily-notes");
const openMod = async (key) => {
  const modFile = await api.ensureModule(date, key);
  await app.workspace.getLeaf(false).openFile(modFile);
};

const cards = [
  {
    label: "今日主日记",
    value: day.layout ? (tasks.length ? `已完成 ${doneCount}/${tasks.length}${partialCount ? ` · 阶段${partialCount}` : ""}` : "已创建") : "待创建",
    meta: day.layout
      ? `工作 ${wTasks.filter(t => t.completed).length}/${wTasks.length} · 运动 ${sTasks.filter(t => t.completed).length}/${sTasks.length} · 反思${day.reflection ? "已写" : "待写"}`
      : "点击开启今日工字型计划页",
    tone: day.layout ? "ok" : "warn",
    onClick: openDaily
  },
  {
    label: "工作与工作现场",
    value: day.workLinks?.length
      ? day.workLinks.map(l => l.label).slice(0, 2).join(" · ")
      : day.workFieldLines?.length ? "已记工程结论" : carryover?.items?.length ? `待接续 ${carryover.items.length} 项` : "待记录",
    meta: day.workFieldLines?.length
      ? day.workFieldLines[0].slice(0, 36)
      : carryover?.items?.length ? `来自 ${carryover.date}：${carryover.items[0].text.slice(0, 28)}` : "点击进入当日工作记忆台",
    tone: (day.workFieldLines?.length || day.workLinks?.length) ? "ok" : carryover?.items?.length ? "warn" : "muted",
    onClick: () => openMod("work")
  },
  {
    label: "运动与专项训练",
    value: day.activities?.length
      ? `${day.activities.length} 项${day.activityMinutes ? " · " + day.activityMinutes + " min" : ""}`
      : sTasks.length ? "计划待执行" : "待记录",
    meta: day.activities?.length
      ? day.activities.map(a => a.category).join(" + ") + (day.avgHr ? ` · ${day.avgHr} bpm` : "")
      : sTasks.length ? sTasks[0].label.slice(0, 32) : "点击记录专项、心率与体感反馈",
    tone: day.activities?.length ? "ok" : "muted",
    onClick: () => openMod("activity")
  },
  {
    label: "热量与自动账本",
    value: day.finance
      ? `支出 ¥${Number(day.finance.expense || 0).toFixed(0)}`
      : day.mealCount ? `${day.intake} kcal` : "轻量联动",
    meta: [
      day.mealCount ? `已记 ${day.mealCount} 餐 (${day.intake} kcal)` : "热量未记",
      day.finance
        ? ((day.finance.unclassified || 0) + (day.finance.largePending || 0) > 0
            ? `待核对 ${(day.finance.unclassified || 0) + (day.finance.largePending || 0)} 笔`
            : "账本无待办")
        : "今日暂无流水"
    ].join(" · "),
    tone: day.finance && ((day.finance.unclassified || 0) + (day.finance.largePending || 0) > 0) ? "warn" : "ok",
    onClick: () => openMod(day.finance ? "finance" : "calories")
  }
];

for (const modDef of (api.customModuleDefs?.() || []).filter(m => m.enabled !== false)) {
  const st = day.customModules?.[modDef.id] || { count: 0, done: 0, summaryText: "", exists: false };
  cards.push({
    label: modDef.name,
    value: modDef.schemaType === "checklist"
      ? (st.count ? `完成 ${st.done}/${st.count}` : "待打卡")
      : (st.count ? `已记 ${st.count} 条` : "自定义模块"),
    meta: st.summaryText ? st.summaryText.slice(0, 36) : modDef.description,
    tone: st.count ? "ok" : "muted",
    onClick: () => openMod(modDef.id)
  });
}

for (const c of cards) {
  const card = el(grid, "div", "", "diary-stat-card is-clickable" + (c.tone ? " is-" + c.tone : ""));
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  el(card, "div", c.label, "diary-stat-label");
  el(card, "div", c.value, "diary-stat-value");
  el(card, "div", c.meta, "diary-stat-meta");
  card.addEventListener("click", c.onClick);
  card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); c.onClick(); } });
}

// Optional integration with diary-reminder plugin
const reminderPlugin = app.plugins?.plugins?.["diary-reminder"];
if (reminderPlugin?.getTodayStatus) {
  const bar = el(wrap, "div", "", "diary-home-reminder-bar");
  const left = el(bar, "div", "", "diary-home-reminder-info");
  el(left, "span", "⏰ 定时哨兵", "diary-goal-kicker");
  const statusTextEl = el(left, "span", "正在读取今日打卡与提醒计划…", "diary-home-reminder-text");
  const actions = el(bar, "div", "", "diary-home-reminder-actions");

  const inspectBtn = el(actions, "button", "今日自检 / 写反思", "diary-ghost-btn");
  inspectBtn.type = "button";
  inspectBtn.addEventListener("click", () => reminderPlugin.openCheckinPanel());

  const cfgBtn = el(actions, "button", "⚙ 调整提醒时间", "diary-ghost-btn");
  cfgBtn.type = "button";
  cfgBtn.addEventListener("click", () => {
    app.setting?.open?.();
    app.setting?.openTabById?.("diary-reminder");
  });

  reminderPlugin.getTodayStatus().then(({ snapshot, nextRule }) => {
    if (!statusTextEl.isConnected) return;
    const pending = ["daily_reflection", "module_work", "module_sport"]
      .filter(id => !snapshot.items[id]?.done)
      .map(id => snapshot.items[id].label.replace("打卡", ""));
    const summary = pending.length ? `尚待完成：${pending.join("、")}` : "✓ 今日核心打卡与反思已闭环";
    const nextHint = nextRule ? `  ｜  下次提醒：${nextRule.time}（${nextRule.rule.name}）` : "  ｜  今日后续无待触发规则";
    statusTextEl.textContent = summary + nextHint;
  }).catch(() => {
    statusTextEl.textContent = "定时提醒哨兵运行中";
  });
}

// Memo multi-period live summary bar (Daily / Weekly / Monthly / Quarterly / Yearly)
const memoDataFile = app.vault.getAbstractFileByPath("scripts/diary-memo/data.js");
if (memoDataFile) {
  const mBar = el(wrap, "div", "", "diary-home-memo-bar");
  const mHead = el(mBar, "div", "", "diary-home-memo-head");
  const mLeft = el(mHead, "div", "", "diary-home-reminder-info");
  el(mLeft, "span", "✦ 随心记全周期", "diary-goal-kicker");
  const mText = el(mLeft, "span", "正在汇总日 / 周 / 月 / 季 / 年灵感记录…", "diary-home-reminder-text");
  const mActs = el(mHead, "div", "", "diary-home-memo-actions");

  const quickPlugin = app.plugins?.plugins?.["quick-memo"];
  if (quickPlugin?.openQuickCaptureModal) {
    const capBtn = el(mActs, "button", "⚡ 极速弹窗", "diary-ghost-btn");
    capBtn.type = "button";
    capBtn.addEventListener("click", () => quickPlugin.openQuickCaptureModal());
  }
  const openWbBtn = el(mActs, "button", "打开随心记工作台 →", "diary-ghost-btn");
  openWbBtn.type = "button";
  openWbBtn.addEventListener("click", async () => {
    if (quickPlugin?.openWorkbenchView) {
      await quickPlugin.openWorkbenchView("tab");
      return;
    }
    const f = app.vault.getAbstractFileByPath("00_Inbox_收集箱/个人随记/00_随心记工作台.md");
    if (f) await app.workspace.getLeaf(false).openFile(f);
  });

  app.vault.cachedRead(memoDataFile).then(async src => {
    const memoApi = new Function("app", src)(app);
    const list = await memoApi.listMemos();
    if (!mText.isConnected) return;
    const st = memoApi.summarizeAllPeriods(list, date);
    const unarch = st.yearly.unarchived;
    mText.textContent = `今日 ${st.daily.total} · 本周 ${st.weekly.total} · 本月 ${st.monthly.total} · 本季 ${st.quarterly.total} · 本年 ${st.yearly.total}  ｜  待整理 ${unarch} 条（🌱${st.yearly.inbox} / 🌿${st.yearly.growing}）`;
  }).catch(() => {
    if (mText.isConnected) mText.textContent = "点击右侧打开随心记工作台";
  });
}
