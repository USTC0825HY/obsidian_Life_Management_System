# 开发指南

[文档目录](../index.md) · [软件架构](architecture.md) · [测试](testing.md) · [贡献指南](../../CONTRIBUTING.md)

先用独立副本做一次小改动。比如给新建的「工作」页改一个卡片标题，在 [presets.js](../../vault/scripts/diary-home/presets.js) 里找到 `work` 下的「工作待办」。重新加载 Home，从预设再添加一页，比较新旧两页的卡片标题。原来的工作页应该继续使用它自己保存的标题。只想改自己的首页，在页面编辑器中修改就够了。

## 运行目录

从项目根目录进入 `vault/`，用 Obsidian 将它作为仓库打开。插件执行的是 `.obsidian/plugins/<插件 ID>/main.js`。只编辑项目根目录下的 `plugins-standalone/`，当前仓库不会随之改变。

五款插件都带 `manifest.json`、`main.js` 和 `styles.css`。迁入已有库前备份自己的 `data.json`，按下表保留配套资源。表内路径从 `vault/` 起算，插件名链接到具体安装步骤。

| 插件 | 运行时还需要什么 |
| --- | --- |
| [Home](../../plugins-standalone/hy-home/README.md) | 同一版 `resources.json` 必须与 `main.js` 配套。可先运行「检查与补齐」补上缺失的首页脚本、共享模块、模板和公开配置。工作台、主题等入口还要启用相应的插件 |
| [Theme](../../plugins-standalone/hy-theme/README.md) | 完整 `scripts/diary-theme/`，包括 `themes/` 和 `assets/`。启用 [qingci-ink.css](../../vault/.obsidian/snippets/qingci-ink.css) 保留竹叶底图和手机触控样式 |
| [Calendar](../../plugins-standalone/hy-calendar/README.md) | `scripts/` 下的 `diary-calendar/`、`diary-shared/`，以及 `diary-plan`、`diary-tasks`、`diary-memo` 各自的 `data.js` 和 `diary-period/model.js`。保留日、周、季、年模板与共享配置，运行「检查日历依赖」 |
| [Memo](../../plugins-standalone/quick-memo/README.md) | `scripts/diary-memo/`，`scripts/diary-shared/` 的 `config.js` 和 `tag-ui.js`，共享配置以及随心记卡片、作品孵化模板。文档版另需[工作台笔记](../../vault/00_Inbox_收集箱/个人随记/00_随心记工作台.md)和 Dataview |
| [Reminder](../../plugins-standalone/diary-reminder/README.md) | 仅桌面端。提醒窗口可独立打开。使用完整建页功能时带上日、周、季、年模板。反思写入日记的 `## 反思` 段 |

共享配置位于 `日记/配置/diary-config.json`。完整日记看板还要安装 Dataview 并启用两种 JavaScript 查询，见[插件与安装说明](../PLUGINS.md)。

## 修改与验证

1. **选对文件。** 新增一种待办筛选，先核对 [diary-home/data.js](../../vault/scripts/diary-home/data.js) 的 `matches` 和 `scope`，再检查编辑器提供的可选项。不同卡片能显示同一条任务，无需另存一份。
2. **保留旧记录。** 调整解析时提供修改前后的虚构样例。检查已有四态字符、标签、资料链接、块 ID 和同日排程标记。日记与文档版工作台依赖原来的路径和模板名。
3. **控制样式范围。** 日历规则限于 `.hy-cal-` 前缀，首页限于 `.hy-home-`。修改随心记公共样式时，同步 `scripts/diary-memo/view.css`、`.obsidian/snippets/diary-dashboard-v2.css` 中的随心记区块和 `.obsidian/plugins/quick-memo/styles.css`。保留插件外壳的专用规则。
4. **同步安装副本。** 对照 `plugins-standalone/` 和 `vault/.obsidian/plugins/` 中同一插件的程序、样式和清单。Home 的离线资源有摘要校验，改动资源源文件时请在提交中列出影响范围，由维护者统一重建，勿跳过校验。
5. **运行测试。** 使用[公开测试](testing.md)和界面检查。手机可用的插件通过 Obsidian 仓库与工作区接口访问文件，避免在入口加载 Node.js 或 Electron 专用模块。

## 许可证与第三方组件

本项目的原创代码、模板和文档采用 [MIT 许可证](../../LICENSE)。示例库另外附带以下第三方组件，各自保留上游许可和署名。

- [AnuPpuccin](https://github.com/AnuPpuccin/AnuPpuccin) 主题由 Anubis 创作，采用 [GPL v3](../licenses/GPL-3.0.txt)。[查看 v1.5.0 源码](https://github.com/AnuPpuccin/AnuPpuccin/tree/93edd678ee5f2e090479f1807dfe13c71fc22720) · [支持原作者](https://www.buymeacoffee.com/anubisnekhet)
- [Style Settings](https://github.com/community-archive/obsidian-style-settings) 插件由 mgmeyers 创作，采用 [GPL v3](../licenses/GPL-3.0.txt)。[查看 1.0.9 源码及构建说明](https://github.com/community-archive/obsidian-style-settings/tree/4ebec6ae0131a9d5e8307bb5e26d59db5ba2e81c) · [下载源码](https://github.com/community-archive/obsidian-style-settings/archive/4ebec6ae0131a9d5e8307bb5e26d59db5ba2e81c.zip)

**2026-12-12 发行说明**　示例库保留了[本地版本的主题 CSS](../../vault/.obsidian/themes/AnuPpuccin/theme.css)，与上游同版本的发布文件存在差异。其中 Floating Status Bar 片段由 AnubisNekhet 编写，按文件中的声明采用 [AGPL v3](../licenses/AGPL-3.0.txt)。[Style Settings 的 main.js](../../vault/.obsidian/plugins/obsidian-style-settings/main.js) 比上游发行文件多一行 `/* nosourcemap */` 注释。
