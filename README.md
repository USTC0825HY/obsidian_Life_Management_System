[![Here & Yonder · 寰宇，落笔记朝夕，举目望星河。](docs/images/here-yonder-cover.png)](docs/images/here-yonder-cover.png)

# Here & Yonder · 寰宇

*落笔记朝夕，举目望星河。*　[English](README_EN.md)

这是我自己在用的一套 Obsidian 日记、任务管理和随手记录工具。日记、待办和文章草稿都保存在本地 Markdown 文件里。

[`v1.0.1`](https://github.com/USTC0825HY/obsidian_Life_Management_System/releases/tag/v1.0.1)　`Obsidian 1.8.7+`　`中文界面`

**[下载示例体验版](https://github.com/USTC0825HY/obsidian_Life_Management_System/releases/download/v1.0.1/Here-and-Yonder-Demo-v1.0.1.zip)**　·　**[下载空白起步版](https://github.com/USTC0825HY/obsidian_Life_Management_System/releases/download/v1.0.1/Here-and-Yonder-Clean-v1.0.1.zip)**　·　[快速开始](#安装与迁移)　·　[使用手册](docs/index.md)

第一次用，建议先看**体验版**里的训练计划。想直接开始记，选**空白版**。解压后用 Obsidian 打开里面的 `vault` 文件夹。

[![地月之间深色主题下的日常首页，左边是待办和训练计划，右边是月历](docs/images/home-daily.png)](docs/images/home-daily.png)

## 功能预览

点首页的「训练示例」，日历会跳到 12 月 9 日。切到「运动」，点待办旁的《训练计划》，就能看到这天原本要练什么。沿着笔记末尾的链接回到日记，还能看到当天实际练了什么。

首页可以直接用。要看动图里的完整日记，先[安装 Dataview](docs/getting-started/installation.md)。

动图录自上一版，首页题签以本页新版截图为准。操作步骤相同。

![从首页打开训练计划，查看当天日程、本周复盘和创作页](docs/demos/overview.gif)

[跟着示例操作](docs/getting-started/first-use.md) · [自定义首页](#自定义首页) · [11 套主题](#11-套主题实拍) · [常见问题](#常见问题)

## 我为什么做寰宇

经常会遇到这种情况，每天要做的工作/运动/活动写在纸上，或者只是记在脑子里。早上列了三件事，晚上只勾掉一件，另外两件呢？有时是做了一半，有时是临时改了安排。只看那两个空框，过几天我自己也想不起来。

所以我给任务加了「阶段完成」和「略过」，又把日程分成两栏。左边留着写计划，右边记实际做了什么。

## 自定义首页

同一条「综合训练」会出现在「日常」和「运动」两页。在运动页改了状态，回到日常页也能看到，周记里只算一次。

比如想把日历放在运动页最上面，点右上角的铅笔，添加「迷你日历」。再点卡片上的「⋯」，选「移至顶部」，把宽度调到 `12/12` 后保存。

![在运动页添加迷你日历，移到页首，调成全宽并保存](docs/demos/customize-home.gif)

第一次打开时，点「自定义设置」就能从这六页里挑出常用的几页。

| 页面 | 页面内容 |
| --- | --- |
| [日常](docs/user-guide/home.md) | 今日待办、以前没做完的事、日程和日历 |
| [工作](docs/images/home-work.png) | 同一项目的任务、跟进事项和资料 |
| [运动](docs/images/home-sport.png) | 训练计划、本周实际训练次数和时长 |
| [阅读](docs/images/home-reading.png) | 在读笔记、阅读安排和随心记 |
| [创作](docs/images/home-writing.png) | 零散想法、文章素材和草稿入口 |
| [复盘](docs/images/home-review.png) | 任务进展、记录天数和阶段目标 |

如果想单独看一门课的作业和笔记，可以复制「工作」页，改名叫「课程」，再按分类、标签或课题筛选。

18 种卡片都能重复添加。移除卡片后，笔记还在原处。手机上可以另选启动页，把常用的卡片排在前面，暂时用不到的藏起来。

[图解布局编辑](docs/customization/dashboard.md) · [卡片和筛选条件](docs/customization/cards.md) · [标签、课题与模块](docs/customization/configuration.md)

## 每日待办与日程

比如明天晚上要去训练，有氧和力量的具体安排都写在《训练计划》里。

打开明天的日记，在「运动」分类下填「综合训练（有氧 + 力量）」。点「关联笔记」选中《训练计划》。添加待办后，点这一行的「+晚」，就把它排到了晚上。

训练结束，点计划旁的「→实」。如果只做了有氧，就在右栏记一句「有氧练完了，力量没练」，把待办标成「阶段完成」。左栏的计划照旧留着。

![添加运动待办，关联训练计划，排入晚上，再写实际完成的内容](docs/demos/task-to-schedule.gif)

待办和日程都能打开同一份《训练计划》。直接看 Markdown 时，四种状态是这样写的。

| 待办 | 阶段完成 | 已完成 | 略过 |
| --- | --- | --- | --- |
| `[ ]` | `[/]` | `[x]` | `[-]` |

[待办、附件和日程的操作步骤](docs/user-guide/tasks-and-schedule.md) · [工作、运动与生活记录](docs/user-guide/life-records.md)

## 随心记的整理与创作

「整理笔记时，先合上书，用自己的话写一遍。」

像这样一句话，点左边的羽毛笔，先存进随心记。以后有了补充，点「延伸追记」，就能接着往下写。

![在随心记里选择相关记录，填写题目，生成带来源链接的文章草稿](docs/demos/memo-to-draft.gif)

一条想法值得单独写成笔记时，用「归类升格」。动图里，我点「整理成文章」，勾选两条相关的随心记，给草稿起名《读完之后，试着写一遍》。打开草稿就能看到两段原文和各自的来源链接，接下来自己写正文。

[随心记图解](docs/user-guide/memo-and-writing.md) · [查看示例草稿](docs/images/article-draft.png)

## 周期复盘

周末翻周记，看到周三的训练标了「阶段完成」，点回当天的日记，就知道落下的是力量训练。要不要补练，可以在安排下周计划时一起考虑。

算完成率时，「阶段完成」算进任务总数，只有「已完成」算完成。「略过」单独列出。

```mermaid
flowchart LR
  A[阶段目标] --> B[每日计划] --> C[实际行动] --> D[日记与反思]
  D --> E[周期复盘] --> A
  D --> F[随心记] --> G[笔记或文章草稿]
```

点日历左边的周号可以打开周记。日记、周记、季记和年记还没建时，日历会先问你要不要创建。月记有现成的就打开，没有就显示当月汇总。

[日历与日期导航](docs/user-guide/calendar.md) · [周月季年统计](docs/user-guide/review.md) · [周记实拍](docs/images/weekly-review.png)

## 11 套主题实拍

两份下载默认都是「青瓷墨竹」。想换成首页的星空，在 Obsidian「设置 → 外观」选深色，点调色板，选「地月之间」。打开「日常」，左边是北斗七星，右边是月亮、卫星和地球的弧光。手机上省去了同心星轨，给文字多留一点空间。随心记截图用的是「暗夜星辰」。

| 青瓷墨竹 · 浅色 | 地月之间 · 深色 |
| --- | --- |
| [![青瓷墨竹浅色界面](docs/images/theme-qingci-light.png)](docs/images/theme-qingci-light.png) | [![北斗星图和地球弧光的深色首页](docs/images/theme-satellite-dark.png)](docs/images/theme-satellite-dark.png) |
| 紫藤暮色 · 浅色 | 暗夜星辰 · 深色 |
| [![紫藤暮色浅色界面](docs/images/theme-wisteria-light.png)](docs/images/theme-wisteria-light.png) | [![暗夜星辰深色界面](docs/images/theme-midnight-dark.png)](docs/images/theme-midnight-dark.png) |

[看全部 22 张明暗对照图，了解如何改配色和关闭装饰](docs/user-guide/themes.md)

## 安装与迁移

1. 安装 Obsidian，建议使用 1.8.7 或更新版本。从本页顶部选一份 ZIP，解压到独立目录。两份的功能相同，体验版多了虚构的日记、随心记、周期记录和训练计划。
2. 在 Obsidian 选「打开本地仓库」，选择 `vault`。检查随附代码，确认信任后再允许社区插件运行。点「快速开始」进入首页。
3. 先试着在首页加一条待办。要打开完整日记看板、原日记中心和周期视图，另装并启用 Dataview，打开 JavaScript 查询。[查看开关和安装步骤](docs/getting-started/installation.md)

已有笔记库请先备份。建议先在独立副本试用，再按需合并脚本、模板和插件，保留自己的 `.obsidian` 配置。[迁移与更新](docs/getting-started/migration.md)

## 五款插件与本地文件

这五款插件都在 ZIP 里，暂时还没上架 Obsidian 社区插件市场。只想装其中一款，可以照着[安装说明](docs/PLUGINS.md)把插件和它用到的脚本一起复制到自己的库里。

| 插件 | 日常操作 | 平台 |
| --- | --- | --- |
| [Here·Yonder Home](docs/user-guide/home.md) | 切换首页、添加待办、检查配置 | 桌面和移动 |
| [Here·Yonder Calendar](docs/user-guide/calendar.md) | 翻日历、查日程、按日期找记录 | 桌面和移动 |
| [Here·Yonder Memo](docs/user-guide/memo-and-writing.md) | 快记、追记、整理素材 | 桌面和移动 |
| [Here·Yonder Theme](docs/user-guide/themes.md) | 切换和自定义主题 | 桌面和移动 |
| [Here·Yonder Reminder](docs/user-guide/reminder.md) | 检查当天记录、到点提醒、填写反思 | 仅桌面 |

在首页把任务标为「阶段完成」，当天日记里那一行就会变成 `[/]`。即使停用插件，也能用文本编辑器打开这些 Markdown 文件。备份时记得带上附件和配置。手机单独设置的卡片顺序只保存在本机。

[插件与可选依赖](docs/PLUGINS.md) · [数据与隐私](docs/data-and-privacy.md) · [目录和数据结构](docs/developer/data-structure.md)

## 常见问题

**要一口气装完所有插件吗？** 不用。先启用 Home，就能在首页加待办、改状态。想看完整日记再装 Dataview。QuickAdd 和 Templater 等用到再装。包里只带这三款插件的设置。

**手机能用吗？** 除了日记提醒，另外四款插件都能在移动端启用。这里的手机截图来自桌面模拟，Android 和 iOS 还没做完真机测试。手机和电脑之间的同步需要另行设置。

**财务页为什么是空的？** 下载包里没有个人账单，也没附完整的账单导入工具。

[常见问题](docs/faq.md) · [排查显示与写入问题](docs/troubleshooting.md) · [平台和版本](docs/compatibility.md) · [快捷键与命令](docs/getting-started/first-use.md)

## 开发与贡献

想了解一条待办在首页、日记和日历间怎样传递，可以从[架构图](docs/developer/architecture.md)看起。修改后按[测试指南](docs/developer/testing.md)在独立副本验证。

遇到问题可在 [Issues](https://github.com/USTC0825HY/obsidian_Life_Management_System/issues) 留下操作步骤和脱敏截图。提交改动前请看[贡献说明](CONTRIBUTING.md)。[查看 Pull Requests](https://github.com/USTC0825HY/obsidian_Life_Management_System/pulls) · [更新记录](CHANGELOG.md) · [完整文档](docs/index.md)

## 许可证与第三方组件

自研部分采用 [MIT](LICENSE)。随附的 AnuPpuccin 和 Style Settings 各自保留原作者署名与 [GPL v3](docs/licenses/GPL-3.0.txt) 许可，主题内的 Floating Status Bar 片段使用 [AGPL v3](docs/licenses/AGPL-3.0.txt)。[作者、上游源码及发行差异](docs/developer/development.md)

---

Here 是眼前的日常，Yonder 是还想去的地方。
