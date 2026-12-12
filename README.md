# Obsidian Diary & Quick-Memo OS（工字型日记 × 全周期随心记 × 青绿墨竹主题）

一套纯洁净、无个人信息、开箱可试用的开源 Obsidian 日常系统与自研插件合集：
- **工字型日记 + 五级时间联动**：日 (`plan-v2`) / 周 (`YYYY-Www`) / 月 (`YYYY-MM`) / 季 (`YYYY-Qn`) / 年 (`YYYY`) 目标与执行统计；
- **四态青瓷 SVG 复选框 & 自定义多标签体系**：支持 `[ ]` 待办、`[/]` 阶段完成、`[x]` 完成、`[-]` 取消，支持二级分类叠选、`#自由标签` 持久化增删改、自定义日记模块与全宽自动换高日程编辑器；
- **随心记全链路创作工作台（`Quick Memo` 插件 + `scripts/diary-memo`）**：桌面左侧边栏入口与移动端通用，按月流式记录、长链接自动规整、延伸追记（支持编辑/删除）、指定目录与文件名升格卡片、多选拼装成稿，并与日/周/月/季/年统计自动联动；
- **状态感知定时打卡哨兵（`Diary Reminder` 插件）**：桌面端定时检查今日待办、模块与复盘进度，已完成自动静默跳过（移动端已标记 `isDesktopOnly: true` 自动跳过）；
- **青绿墨竹水墨主题 + 移动端独立排版**：基于 `AnuPpuccin` + `qingci-ink.css` + `Style Settings` 参数（含 CodeMirror 6 行高错位防护、Live Preview 编辑防跳动配置，以及仅手机端生效的 `16px` 独立字号与 Style Settings 滑块）。

> 本发行包已彻底脱敏：不含任何个人隐私、真实日记、项目名称、同步密钥或账单文件。

---

## 本机安全试验方法（3 步，不干扰你原来的库）

1. 将本压缩包解压到一个**全新的独立空目录**（例如 `D:\Obsidian_Demo`）；
2. 打开 Obsidian → 左下角 **「打开其他仓库 → 打开本地文件夹」** → 选择 **`D:\Obsidian_Demo\vault`**；
3. 在试验库中启用插件：进入 `设置 → 第三方插件`，关闭安全模式：
   - **已随包提供，可直接启用**：`Quick Memo · 随心记工作台`、`Diary Reminder · 定时打卡与反思提醒`、`Style Settings`；
   - **必备公共插件**（在插件市场点击安装启用，或从你常用库直接复制对应目录过去即可）：`Dataview`（记得打开 `Enable JavaScript Queries`）、`Templater`、`QuickAdd`、`Calendar`。
   - 试验完毕后直接关闭窗口、删除 `D:\Obsidian_Demo` 即可，原库零影响。

## 单独复用插件或模板
- **只装随心记插件**：复制 `plugins-standalone/quick-memo/` 到目标库 `.obsidian/plugins/quick-memo/`，并将 `vault/scripts/diary-memo/` 与 `vault/模板/{随心记卡片模板,作品孵化模板}.md` 复制到对应路径。
- **只装定时提醒插件**：复制 `plugins-standalone/diary-reminder/` 到目标库 `.obsidian/plugins/diary-reminder/`。
- **只复用模板与青绿墨竹主题**：复制 `vault/模板/`、`vault/scripts/` 与 `vault/.obsidian/{themes,snippets,plugins/obsidian-style-settings}/`。

## 许可证与第三方组件

本项目的原创代码、模板和文档采用 [MIT 许可证](LICENSE)。示例库另外附带以下第三方组件，各自保留上游许可和署名。

- [AnuPpuccin](https://github.com/AnuPpuccin/AnuPpuccin) 主题由 Anubis 创作，采用 [GPL v3](docs/licenses/GPL-3.0.txt)。[查看 v1.5.0 源码](https://github.com/AnuPpuccin/AnuPpuccin/tree/93edd678ee5f2e090479f1807dfe13c71fc22720) · [支持原作者](https://www.buymeacoffee.com/anubisnekhet)
- [Style Settings](https://github.com/community-archive/obsidian-style-settings) 插件由 mgmeyers 创作，采用 [GPL v3](docs/licenses/GPL-3.0.txt)。[查看 1.0.9 源码及构建说明](https://github.com/community-archive/obsidian-style-settings/tree/4ebec6ae0131a9d5e8307bb5e26d59db5ba2e81c) · [下载源码](https://github.com/community-archive/obsidian-style-settings/archive/4ebec6ae0131a9d5e8307bb5e26d59db5ba2e81c.zip)

**2026-12-12 发行说明**　示例库保留了[本地版本的主题 CSS](vault/.obsidian/themes/AnuPpuccin/theme.css)，与上游同版本的发布文件存在差异。其中 Floating Status Bar 片段由 AnubisNekhet 编写，按文件中的声明采用 [AGPL v3](docs/licenses/AGPL-3.0.txt)。[Style Settings 的 main.js](vault/.obsidian/plugins/obsidian-style-settings/main.js) 比上游发行文件多一行 `/* nosourcemap */` 注释。
