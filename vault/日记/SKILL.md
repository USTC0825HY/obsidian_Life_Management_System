---
name: obsidian-diary-memo-system
description: 维护与扩展 Obsidian 工字型日记（v2.5.1）、五级周期统计、自定义模块与多标签、随心记工作台、定时提醒插件与青绿墨竹主题（含手机独立排版）的工作流指南。
---

# 日记与随心记系统技能指南（SKILL）

1. 修改任务/日程/共享配置/周期统计前，先阅读 `日记/AGENTS.md` 与 `日记/MEMORY.md`。
2. 若调整 `scripts/diary-memo/view.css`，须同步更新 `.obsidian/snippets/diary-dashboard-v2.css` 与 `.obsidian/plugins/quick-memo/styles.css`。
3. 若调整手机端字号，请仅修改 `qingci-ink.css` 中的 `body.is-phone` 区块或在 Style Settings 中拖动滑块，不要破坏桌面端排版。
4. 修改完成后在库根目录运行 `node scripts/_verify/verify_memo_v1.mjs`、`node scripts/_verify/verify_v25.mjs` 和 `node scripts/_verify/verify_calendar_v1.mjs` 进行语法、DOM 与全周期统计回归校验。
