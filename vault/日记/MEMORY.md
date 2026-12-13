# Here & Yonder · 寰宇系统结构（MEMORY）

- **自研插件**：
  - `hy-theme`（Here·Yonder Theme 1.0.0）：11 套配色，22 种明暗组合。正文、侧栏、日历三处可单独显示装饰。示例库使用青瓷墨竹，日历预设跟随主题。
  - `hy-calendar`（Here·Yonder Calendar 1.0.0）：桌面和手机均可查看月历。通过 `scripts/diary-calendar/` 与 `scripts/diary-shared/note-navigation.js` 打开日记和对应周期页。
  - `quick-memo`（Here·Yonder Memo，桌面和手机）用羽毛笔打开随心记，也可以在命令面板运行「快速记录」。
  - `diary-reminder`（Here·Yonder Reminder，仅桌面）按时间提醒，可以跳过已完成的事项。
- **核心脚本模块**：
  - `scripts/diary-theme/` 保存主题注册表、配色校验、切换引擎、编辑器与设置界面。`themes/` 对应内置配色，`assets/` 存放 36 张 SVG，其中 6 张用于「地月之间」的首页题签。青瓷墨竹的底图由 `qingci-ink.css` 提供。
  - `scripts/diary-shared/{config,tag-ui}.js` + `日记/配置/diary-config.json`：共享分类、多标签叠选与自定义模块配置；
  - `scripts/diary-tasks/`、`scripts/diary-plan/`、`scripts/diary-period/`、`scripts/diary-views/`、`scripts/diary-memo/`。
- **视觉与跨端体验**：
  - `AnuPpuccin`（浅色、`#2f6954`）+ `.obsidian/snippets/{qingci-ink,diary-dashboard-v2,article-longform}.css` + `obsidian-style-settings/data.json`；
  - v2.6.0 宽幅画布（`1480px`）、3 列日程网格防越界、全宽自动换高 `<textarea>`、Live Preview 防跳动与手机端独立 `16px` 排版。


## Here·Yonder Home

首页共六套预设，卡片和页面在插件设置中保存，手机排序可以只留本机。修改首页时同步检查两个 Home 专项，补齐仅限所选的缺失项，保留已有文件。原始待办继续以日记为准。
