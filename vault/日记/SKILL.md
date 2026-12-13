---
name: obsidian-diary-memo-system
description: 维护 Obsidian 工字型日记（v2.6.0）、五级周期统计、随心记工作台、定时提醒、日历和 Here·Yonder Theme 的工作流指南。
---

# 日记与随心记系统技能指南（SKILL）

1. 修改任务/日程/共享配置/周期统计前，先阅读 `日记/AGENTS.md` 与 `日记/MEMORY.md`。
2. 若调整 `scripts/diary-memo/view.css`，须同步更新 `.obsidian/snippets/diary-dashboard-v2.css` 与 `.obsidian/plugins/quick-memo/styles.css`。
3. 若调整手机端字号，请仅修改 `qingci-ink.css` 中的 `body.is-phone` 区块或在 Style Settings 中拖动滑块，不要破坏桌面端排版。
4. 调整配色时，在 Here·Yonder Theme 中复制一套主题，分别预览浅色和深色。确认文字、标签、按钮和输入框清晰可读，检查「仅本机」、日历跟随、纯色模式和停用恢复。分享时导出单套主题，避免分享个人插件配置。
5. 在示例库根目录使用 Node.js 22 依次运行 `node scripts/_verify/verify_memo_v1.mjs`、`node scripts/_verify/verify_v25.mjs`、`node scripts/_verify/verify_calendar_v1.mjs`、`node scripts/_verify/verify_theme_v1.mjs`、`node scripts/_verify/verify_task_links_v1.mjs`、`node scripts/_verify/verify_home_setup_v1.mjs` 和 `node scripts/_verify/verify_home_v1.mjs`。自动化使用模拟窗口，仍需在实际设备核对阅读视图和实时预览。


## Here·Yonder Home

首页共六套预设，卡片和页面在插件设置中保存，手机排序可以只留本机。修改首页时同步检查两个 Home 专项，补齐仅限所选的缺失项，保留已有文件。原始待办继续以日记为准。
