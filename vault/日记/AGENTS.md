# Here & Yonder · 寰宇维护规则（AGENTS）

1. **单一真源**：`scripts/diary-memo/` 是随心记业务唯一真源，`.obsidian/plugins/quick-memo/` 与工作台文档共同调用它；共享分类/标签配置统一收口在 `scripts/diary-shared/{config,tag-ui}.js` 与 `日记/配置/diary-config.json`。
2. **模板目录唯一**：所有运行模板统一位于 `模板/`，保持日记模板 frontmatter 中的 `diary_layout: plan-v2` 与四态复选框（`[ ]` / `[/]` / `[x]` / `[-]`）不被破坏。
3. **CM6 渲染安全**：禁止向 `.cm-line` 或 `.HyperMD-header-*` 添加非零垂直 `margin`，保持 `obsidian-style-settings` 的 `anp-header-margin-toggle: false`。
4. **Live Preview 防跳动**：保持 `.obsidian/plugins/dataview/data.json` 中的 `refreshEnabled: false`，避免输入停顿触发全局重绘跳转；看板通过原地局部刷新与 `↻` 手动同步源码按钮更新。
5. **双端独立排版**：手机端字号在 `.obsidian/snippets/qingci-ink.css` 中通过 `body.is-phone` 与 Style Settings 滑块（默认 `16px`）独立控制，不与桌面端 `appearance.json` 冲突。
6. **QuickAdd 约定**：宏脚本须采用 `module.exports = async (params) => { ... };`。
7. **日历**：沿用共享引擎解析四态任务、日程、反思及随心记。仅在内存中缓存摘要，缺页默认先确认。
8. **主题**：Here·Yonder Theme 的配色、装饰和命令依赖 `scripts/diary-theme/`。沿用 `body[data-hu-theme]` 和 `--hu-*` 变量。停用插件应恢复原样，避免用全局字号调整手机显示。
9. **测试验收**：在示例库根目录用 Node.js 22 运行 `node scripts/_verify/verify_memo_v1.mjs`、`node scripts/_verify/verify_v25.mjs`、`node scripts/_verify/verify_calendar_v1.mjs`、`node scripts/_verify/verify_theme_v1.mjs`、`node scripts/_verify/verify_task_links_v1.mjs`、`node scripts/_verify/verify_home_setup_v1.mjs` 和 `node scripts/_verify/verify_home_v1.mjs`。


## Here·Yonder Home

首页共六套预设，卡片和页面在插件设置中保存，手机排序可以只留本机。修改首页时同步检查两个 Home 专项，补齐仅限所选的缺失项，保留已有文件。原始待办继续以日记为准。
