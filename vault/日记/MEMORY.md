# 系统结构快照（MEMORY）

- **自研插件**：
  - `hy-theme`（HY Theme 1.0.0）：11 套配色，22 种明暗组合。正文、侧栏、日历三处可单独显示装饰。示例库使用青瓷墨竹，日历预设跟随主题。
  - `hy-calendar`（HY Calendar 1.0.0）：桌面和手机均可查看月历。通过 `scripts/diary-calendar/` 与 `scripts/diary-shared/note-navigation.js` 打开日记和对应周期页。
  - `quick-memo`（`.obsidian/plugins/quick-memo/`，桌面 + 手机通用）：左边栏羽毛笔图标、多视图停靠与极速捕获弹窗；
  - `diary-reminder`（`.obsidian/plugins/diary-reminder/`，`isDesktopOnly: true`）：状态感知型定时打卡与反思弹窗。
- **核心脚本模块**：
  - `scripts/diary-theme/` 保存主题注册表、配色校验、切换引擎、编辑器与设置界面。`themes/` 对应内置配色，`assets/` 存放 30 张 SVG。青瓷墨竹的底图由 `qingci-ink.css` 提供。
  - `scripts/diary-shared/{config,tag-ui}.js` + `日记/配置/diary-config.json`：共享分类、多标签叠选与自定义模块配置；
  - `scripts/diary-tasks/`、`scripts/diary-plan/`、`scripts/diary-period/`、`scripts/diary-views/`、`scripts/diary-memo/`。
- **视觉与跨端体验**：
  - `AnuPpuccin`（浅色、`#2f6954`）+ `.obsidian/snippets/{qingci-ink,diary-dashboard-v2,article-longform}.css` + `obsidian-style-settings/data.json`；
  - v2.5.1 宽幅画布（`1480px`）、3 列日程网格防越界、全宽自动换高 `<textarea>`、Live Preview 防跳动与手机端独立 `16px` 排版。
