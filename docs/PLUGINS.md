# Here & Yonder · 寰宇｜插件与安装说明

解压空白版或体验版后，用 Obsidian 打开项目中的 [vault](../vault/) 文件夹，保留隐藏目录 `.obsidian/`。已有仓库只想加入一项功能，可以从下表进入相应的独立安装指南。先在副本中试用，确认信任代码后再启用第三方插件。

## 随包提供的插件

| 插件 | 版本 | 清单声明的最低 Obsidian 版本 | 适用设备 | 先试哪个命令 |
| --- | --- | --- | --- | --- |
| [Here·Yonder Home](../plugins-standalone/hy-home/README.md) | 1.0.0 | 1.8.7 | 桌面、手机 | 打开寰宇首页 |
| [Here·Yonder Theme](../plugins-standalone/hy-theme/README.md) | 1.0.0 | 1.8.7 | 桌面、手机 | 打开主题中心 |
| [Here·Yonder Calendar](../plugins-standalone/hy-calendar/README.md) | 1.0.0 | 1.7.2 | 桌面、手机 | 检查日历依赖 |
| [Here·Yonder Memo](../plugins-standalone/quick-memo/README.md) | 1.0.0 | 1.4.0 | 桌面、手机 | 快速记录 |
| [Here·Yonder Reminder](../plugins-standalone/diary-reminder/README.md) | 1.0.0 | 1.4.0 | 仅桌面 | 检查今日记录 |

升级时请保留原有的 `quick-memo/`、`diary-reminder/` 目录和各自的 `data.json`，直接更新对应插件与脚本即可。随心记仍从原来的月文件读取。

示例库还附带 **Style Settings** 和 **AnuPpuccin** 主题。需要调节青绿墨竹样式时，在「设置 → 第三方插件」启用 Style Settings。Here·Yonder Calendar 的配色选「跟随 Here·Yonder」时，日历会跟着 Here·Yonder Theme 一起换色。布局和明暗仍可在日历里单独调整。

## 还需要安装什么

**要看日记、周期统计和文档版随心记的动态页面，请从社区插件市场安装并启用 Dataview。** 打开它的 `Enable JavaScript Queries` 和 `Enable Inline JavaScript Queries`。首页、主题中心、原生日历、原生随心记工作台和提醒窗口可独立打开。

| 可选插件 | 何时使用 | 需要核对的设置 |
| --- | --- | --- |
| QuickAdd | 用 `Ctrl + Alt + M` 打开文档版随心记 | 示例宏「打开随心记工作台」调用 [open_memo_workbench.js](../vault/scripts/open_memo_workbench.js)。迁移时另行合并宏和快捷键 |
| Templater | 使用个人的扩展模板或自动化 | 模板目录设为 `模板`。为相同文件夹配置自动插入规则前，先检查日记是否已有内容 |
| Calendar | 希望保留社区版日历的操作方式 | 完全可选。Here·Yonder Calendar 可自行创建日记、周记、季记和年记 |

## 对齐日记和周记位置

示例库已预设核心插件「日记」的路径。迁移到已有仓库时，请在核心插件中启用「日记」，确认日期格式为 `YYYY-MM-DD`，目录为 `日记/日记`，模板为 `模板/日记模板.md`。已有插件配置请逐项合并，保留原有快捷键和个人偏好。

如果也使用社区插件 Calendar，可将每周起始日设为周一，打开 `Show week number`，再设置以下三项。大写的 `GGGG` 和 `WW` 代表 ISO 周所属年份和周号，跨年时可能与日历年份不同。

| Calendar 设置 | 值 |
| --- | --- |
| `Weekly note format` | `GGGG-[W]WW` |
| `Weekly note folder` | `日记/周记` |
| `Weekly note template` | `模板/周记模板` |

## 确认安装结果

在命令面板搜索「打开寰宇首页」。点「添加待办」，检查日期，取消创建时不会生成空日记。在已有库中可先运行「检查与补齐」。升级请保留本来的首页配置，离线清单与插件一起更新。

以下示例日期和记录仅在体验版中提供。

1. 打开 [示例日记](../vault/日记/日记/2026-12-08.md) 的阅读视图，检查待办清单和三段日程。若只看到代码，先检查 Dataview 的两个开关和 `scripts/` 所在层级。
2. 在命令面板运行「检查日历依赖」，再打开日历，定位到 2026 年 12 月。点 12 月 8 日所在行的周号可以前往 [示例周记](../vault/日记/周记/2026-W50.md)。
3. 启用 Here·Yonder Memo，运行「打开随心记」。回到日历，点 12 月 8 日摘要中的「查看随心记」，检查当天的两条记录。点「清除日期」恢复原来的筛选。
4. 点调色板，选「深海湛蓝」。如果日历选了「跟随 Here·Yonder」，文件树、日记和日历会一起变蓝。
5. 在电脑上运行 Here·Yonder Reminder 的「检查今日记录」。只想看看识别结果时，可以直接关闭窗口。

## 在已有仓库里使用 Here·Yonder Theme

[Here·Yonder Theme 1.0.0](../plugins-standalone/hy-theme/README.md) 支持桌面和手机，最低需要 Obsidian 1.8.7。示例库已包含插件、11 套主题与全部装饰。启用插件后，运行「打开主题中心」，点卡片即可切换。所有主题都有浅色和深色版本，明暗跟随当前设备。

迁移到已有仓库时，请把插件放到 `.obsidian/plugins/hy-theme/`，同时复制 [scripts/diary-theme/](../vault/scripts/diary-theme/) 整个目录，启用 [qingci-ink.css](../vault/.obsidian/snippets/qingci-ink.css)。升级时保留已有的 `data.json`。Here·Yonder Theme 可独立换色，无需安装 Dataview。

示例库中的 Here·Yonder Calendar 默认选择「跟随 Here·Yonder」。已有日历可以单独选择配色和明暗。若想让一台设备使用不同的配色，先勾选「仅本机」再切换。插件设置里的「检查主题兼容性」可以帮助排查缺失的配色和装饰文件。

[返回项目说明](../README.md)
