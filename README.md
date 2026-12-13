[![Here & Yonder · 寰宇，落笔记朝夕，举目望星河。](docs/images/here-yonder-cover.png)](docs/images/here-yonder-cover.png)

[下载示例库](https://github.com/USTC0825HY/obsidian_Life_Management_System/archive/refs/heads/main.zip) · [功能预览](#功能预览) · [11 套主题](#11-套主题实拍) · [安装指南](#安装与迁移) · [常见问题](#常见问题) · [使用指南](vault/日记/日记系统使用指南.md)

[![卫星·宇宙深色模式下的日记中心、今日待办与右侧日历](docs/images/diary-dashboard.png)](docs/images/diary-dashboard.png)

# Here & Yonder · 寰宇

基于 Obsidian 的个人日记、任务管理与创作系统

这是我自己在用的一套 Obsidian 日记、任务管理和随手记录工具。

经常会遇到这种情况，每天要做的工作/运动/活动写在纸上，或者只是记在脑子里。早上列了三件事，晚上只勾掉一件，另外两件呢？有时是做了一半，有时是临时改了安排。只看那两个空框，过几天我自己也想不起来。

所以我给任务加了「阶段完成」和「略过」，又把日程分成两栏。左边留着写计划，右边记实际做了什么。

后来根据平时的使用需求，陆续加入了随心记、周期复盘、日历、定时提醒和主题切换。

## 功能预览

[![Here·Yonder Calendar 宽屏视图，左侧显示 2026 年 12 月，右侧是 8 日的执行情况和本月统计](docs/images/hy-calendar-wide.png)](docs/images/hy-calendar-wide.png)

*12 月 8 日有三条待办，一条完成，一条阶段完成，一条还没开始。右侧可以查看当天的日程和随心记。*

[![工字型日记全景，上方是今日待办和本周焦点，中间按时段对照计划和实际进展](docs/images/daily-overview.png)](docs/images/daily-overview.png)

*同一天的日记。上面是待办和本周目标，下面按上午、下午、晚上对照计划与实际。点击图片可查看原图。*

截图里的内容是示例。按[安装步骤](#安装与迁移)打开示例库，在 Here·Yonder Calendar 里选择 **2026 年 12 月 8 日**，可以对照前两张图查看日记。**12 月 9 日**有一条关联了[训练计划](vault/日记/示例资料/训练计划.md)的运动待办。日历中的「今天」和未来安排以设备日期为准。

### 主题与配色

示例库打开时默认用「青瓷墨竹」。想看首页的效果，先在 Obsidian 的「设置 → 外观」切到深色，再点左侧调色板，选择「卫星·宇宙」。随心记和文章草稿的截图用的是「暗夜星辰」。日历若没有一起变色，在日历设置中选「跟随 Here·Yonder」。

目前内置 11 套主题，每套均提供浅色和深色两种配色。点击左侧的调色板图标，在 **Here·Yonder Theme 主题中心** 选择配色，文件管理器、编辑器、日记、日历和随心记等界面会同步调整。电脑和手机可以共用一套配色，也可以分别设置。

[![Here·Yonder Theme 主题中心，11 张内置配色卡片及创建主题入口](docs/images/theme-center.png)](docs/images/theme-center.png)

[11 套主题的浅色与深色对照](#11-套主题实拍) · [单独安装 Here·Yonder Theme](plugins-standalone/hy-theme/README.md)

## 每日待办与日程

[日记中心](vault/日记/00_日记中心.md)汇总今天的待办和之前没做完的事。昨天没完成的工作，可以直接在历史待办里更新进度。状态会写回昨天的日记。

*日记中心可以打开当天的日记，也可以进入周记、月记、季记和年记。*

### 四种任务状态

拿[示例日记](vault/日记/日记/2026-12-08.md)来说，阅读笔记已经列了提纲，还有几段摘录。这时我就选「阶段完成」。如果确定取消采购，我会选「略过」，这件事就不算进完成率。下面前三行来自示例，最后一行是取消采购的写法。

```markdown
> - [x] [工作·方案设计] 整理本周核心模块与待办结构
> - [/] [学习·技能工具] 梳理最近阅读笔记的底层逻辑骨架
> - [ ] [运动·力量训练] 核心与下肢力量训练 30 分钟
> - [-] [生活] 取消原定的采购
```

普通单击按「待办 → 阶段完成 → 已完成 → 待办」的顺序切换。用 `Shift + 单击` 可以直接标为已完成。临时取消的事项，在编辑器里选「已略过」。

[![任务编辑器可以选择四种状态，并同时选中学习、阅读和自由标签](docs/images/task-management.png)](docs/images/task-management.png)

*一条待办可以同时标记为「学习」和「阅读」，按任一分类都能查到，统计时只计一次。*

### 给待办附上资料

比如明天要去训练，准备做有氧和力量训练，具体安排已经写在《训练计划》里。

在明天的日记里添加一条待办，分类选「运动」，填上「综合训练（有氧 + 力量）」。点「关联资料 → 关联笔记」，搜索并选中《训练计划》，点「完成」后保存待办。

| 分类 | 待办内容 | 关联资料 |
| --- | --- | --- |
| 运动 | 综合训练（有氧 + 力量） | [📘 训练计划](vault/日记/示例资料/训练计划.md) |

[12 月 9 日的示例日记](vault/日记/日记/2026-12-09.md)里已经有这条待办。训练时点旁边的文件名，就能打开计划。

[![运动待办「综合训练（有氧 + 力量）」处于阶段完成状态，点击旁边的训练计划可打开原笔记](docs/images/task-training.png)](docs/images/task-training.png)

<details>
<summary>添加 Word、PDF、图片或网址，修改保存目录和显示名</summary>

- **库内笔记和文件**可通过「关联笔记」搜索文件名或路径，直接引用原文件。网页用「添加网址」，填入完整的 HTTP 或 HTTPS 地址。
- **电脑和手机**都可以通过「添加文件」选择 Word、PDF 或图片。电脑上还可以拖入文件或粘贴截图。提交待办时才会复制文件，设备上的原件保留。打开 Word 等文档需要设备上有对应的应用。
- **保存目录**默认按待办日期生成，位置为 `00_Inbox_收集箱/任务附件/YYYY/MM/YYYY-MM-DD/`。提交前可选择其他目录或新建文件夹。文件可能随仓库同步，请留意资料的共享范围。
- **显示名和顺序**在关联资料面板里修改。点文件名旁的「⋯」可查看位置。文件失效时，编辑原待办并选择「重新关联」。解除关联或删除待办会保留文件。

</details>

### 计划与实际日程

日程分为上午、下午和晚上三个时段。左栏写计划，右栏记实际完成的内容。

在「晚上」一栏点「插入计划」，从「待办快入」选中刚才的综合训练。也可以直接点待办旁的「+晚」。日程会带上同一份《训练计划》。

| 时段 | 计划安排 | 实际完成 |
| --- | --- | --- |
| 上午 | 整理工作资料 | 完成资料整理 |
| 下午 | 整理学习笔记 | 完成笔记整理，部分内容待补充 |
| 晚上 | 综合训练（有氧 + 力量） | 完成有氧训练，力量训练未完成 |

[![12 月 9 日三段日程，晚间计划和实际记录均可打开训练计划](docs/images/schedule.png)](docs/images/schedule.png)

如果当天只完成了有氧训练，可以将待办标为「阶段完成」。左栏仍保留原先的安排，右栏写明哪部分还没做。以后要改训练内容，直接编辑《训练计划》即可。要换一份文件，在原待办里重新关联，日程会跟着更新，已经写好的文字仍然保留。

每个时段可以添加多项安排，序号自动生成。按 `Enter` 提交，`Shift + Enter` 换行。日历上的「计划 / 实际 3 / 3」表示左、右各有三条记录。任务完成率单独按待办状态计算。

## Here·Yonder Calendar 日历

**Here·Yonder Calendar** 在月历上标出每日任务进度、反思和随心记。可单独使用，也可以和社区插件 Calendar 一起使用。

| 日期下方的标记 | 含义 |
| --- | --- |
| ● | 有效任务全部完成 |
| ◐ | 部分任务已完成，或有任务标为阶段完成 |
| ○ | 所有有效任务都还没开始 |
| ◇ | 未来日期已有任务或日程计划 |
| ✓ 和 • | 小勾表示已写反思，圆点表示有随心记 |
| —、空白、? | 依次表示日记没有有效任务、尚未建页、读取不完整 |

月度完成率按「已完成 ÷ 有效任务」计算。阶段完成计入有效任务，略过和空白占位行不计入。当月统计截至今天，之后的安排单独列为未来计划。

| 桌面窄栏，12 月 8 日 | 手机布局预览，12 月 9 日 |
| --- | --- |
| [![桌面窄栏中的紧凑月历和周号](docs/images/hy-calendar-sidebar.png)](docs/images/hy-calendar-sidebar.png) | [![Obsidian 移动模式下的七列月历和选中日期摘要](docs/images/hy-calendar-phone.png)](docs/images/hy-calendar-phone.png) |

电脑上单击日期打开日记，按住 `Ctrl` 或 `Cmd` 再点可在新标签页打开。悬停可查看摘要，右键可打开操作菜单。「定位」返回当前日记对应的日期。通过命令「在独立标签页打开」，可以并排查看月历和详情。

手机上点日期默认先显示摘要，再点「打开日记」。日记、周记、季记和年记缺页时，默认会先确认是否创建。月记有文件时打开原页，缺页时显示当月汇总。

日、周、月、季、年五个入口按选中日期跳转。电脑上也可以直接点周号。周一为一周的开始，周号按 ISO 周年计算。例如 2027 年 1 月 1 日属于 `2026-W53`，对应的季记是 `2027-Q1`。

[![Here·Yonder Calendar 深色模式下展开 12 月 9 日，待办和日程都附有训练计划](docs/images/hy-calendar-dark.png)](docs/images/hy-calendar-dark.png)

*12 月 9 日只有一条待办，标记为「阶段完成」，所以完成数为 0/1。「运动」卡片单独统计运动模块的记录，填写日程不会自动生成运动记录。*

选中 12 月 9 日，摘要里只显示关联资料的数量。点「展开当日计划」，再点「训练计划」即可打开笔记。反思正文需回到当日日记查看，日历不显示财务金额。年度热力图仍在规划中。

## Here·Yonder Memo 随心记

平时工作、学习或者阅读时，有些内容暂时不需要单独建立一篇笔记，可以先保存在随心记中。

点击左侧羽毛笔图标打开 **Here·Yonder Memo**。也可以在命令面板里搜索「快速记录」，写完按 `Ctrl + Enter` 或 `Cmd + Enter` 保存。

<a href="docs/images/memo-capture.png"><img src="docs/images/memo-capture.png" alt="随心记快速记录弹窗，包含正文输入框和标签选择" width="640"></a>

*记录时可以选标签，也可以留到整理时再补。*

[![随心记工作台上的输入区、日期与标签筛选，以及闪念、延伸中、已归档三张卡片](docs/images/memo-workbench.png)](docs/images/memo-workbench.png)

*从日历进入工作台，默认筛选所选日期。点击「清除日期」可查看其他日期的记录。切换日期时，未提交的草稿和正在编辑的内容会保留。*

随心记按月保存在 `00_Inbox_收集箱/个人随记/随心记流/YYYY-MM.md`。打开[示例月流](vault/00_Inbox_收集箱/个人随记/随心记流/2026-12.md)，12 月 7 日的记录有一次追记，8 日有一条闪念和一条归档记录。

[![延伸中的随心记及按时间排列的追记](docs/images/memo-thread.png)](docs/images/memo-thread.png)

*有了新的想法，点「延伸追记」补充在原记录下方。每次追记都有独立的时间，可以单独修改或删除。*

## 随心记的整理与创作

需要长期保留的内容，可以通过「归类升格」整理成独立笔记。选好目录、模板和文件名，保存时可将原卡片标为已归档。也可以把这条记录追加到已有笔记中。

[![归类升格面板中选择目标目录、文件名、模板和归档方式](docs/images/memo-promote.png)](docs/images/memo-promote.png)

*升格后的笔记保留来源链接，点击即可查看原始记录。*

几条记录涉及同一个问题时，可以用「整理成文章」合并素材。勾选相关卡片，填写文章标题和保存目录，生成一份 Markdown 草稿。

[![选中两条素材，准备把草稿保存到作品输出目录](docs/images/memo-assemble.png)](docs/images/memo-assemble.png)

*提交前可以核对所选内容。原始记录仍保存在各自的月流中。*

[![套用作品孵化模板的草稿，列出提纲、正文位置、按时间排列的素材和来源双链](docs/images/article-draft.png)](docs/images/article-draft.png)

*草稿包含提纲、素材原文、追记和来源链接，正文由使用者撰写。*

## 周期复盘

日记中的待办、计划、实际完成情况、随心记和每日反思，可以按周、月、季度和年度汇总。

以运动为例，打开[第 50 周的周记](vault/日记/周记/2026-W50.md)，这一周安排了两次训练。12 月 8 日的力量训练还没开始，9 日的综合训练只完成了有氧。安排下一周的训练时，可以先核对这两条记录。

[![第 50 周待办执行统计和表格下方的训练计划链接](docs/images/weekly-review.png)](docs/images/weekly-review.png)

*表格下方展开「关联资料」，点「训练计划」查看原文件，点日期回到当天的日记。*

时间统计包括日、周、月、季、年。目标按年、季、周、日逐级安排。[月记](vault/日记/月记/2026-12.md)用于汇总已有记录，不参与目标分解。

## 工作、运动与生活记录

日记下方的「子模块联动台」可以打开当天的工作、运动、热量和财务页面。各模块单独保存在 `日记/模块/<模块名>/`。例如，训练计划可以直接关联到待办，具体做了哪些项目、练了多长时间，则记在运动页。

[![工作、运动、热量、财务四个入口和正在设置的阅读摘录表格](docs/images/custom-modules.png)](docs/images/custom-modules.png)

*自定义模块支持要点列表、四态清单和表格。图中展示「阅读摘录」的表格设置。*

工作页记录进度、时长和待跟进事项。热量页按餐记录食物和估算值。财务页提供已有数据的展示入口，示例库不含个人账单和完整的账单导入工具。

## Here·Yonder Reminder 日记提醒

在电脑上启用 **Here·Yonder Reminder** 后，运行「检查今日记录」可查看还有哪些内容没填。选择「写今日反思」，保存后文字会追加到当日日记的 `## 反思` 下。

<a href="docs/images/diary-reminder.png"><img src="docs/images/diary-reminder.png" width="600" alt="今日记录检查窗口列出已记录和待补的事项，下方可以直接写反思"></a>

*提醒前会检查记录状态。提醒时间、重复周期和免打扰时段可在设置中调整。使用示例库时，桌面版 Obsidian 需要保持运行。*

## 电脑与手机

| 随包插件 | 电脑上 | 手机上 |
| --- | --- | --- |
| [Here·Yonder Theme](plugins-standalone/hy-theme/) | 点调色板切换配色，支持复制和编辑 | 可跟随仓库，也可选「仅本机」 |
| [Here·Yonder Calendar](plugins-standalone/hy-calendar/) | 侧边栏或独立标签页 | 默认独立标签页，先选日期再进日记 |
| [Here·Yonder Memo](plugins-standalone/quick-memo/) | 羽毛笔、侧栏、快速记录 | 可以记录、追记和整理 |
| [Here·Yonder Reminder](plugins-standalone/diary-reminder/) | 打卡和反思提醒 | 仅桌面端可用 |

<a href="docs/images/mobile-layout.png"><img src="docs/images/mobile-layout.png" width="342" alt="手机宽度下的随心记输入区、标签和周期筛选"></a>

*随心记的手机布局预览。示例库桌面字号为 15px，手机正文和界面字号默认均为 16px，可分别调整。*

电脑和手机共用 Markdown 文件，跨设备同步需要自行配置。手机截图来自 Obsidian 移动布局模拟。主题中心已检查 320、360、390、430px 四种宽度，尚未在 Android 和 iOS 真机上验收。

## 11 套主题实拍

以下截图均使用 12 月 8 日的示例日记。左侧是文件树，中间是日记，右侧是 Here·Yonder Calendar。点击图片可查看原图。

截图来自 Windows 版 Obsidian 1.15.1。明暗模式跟随当前设备的 Obsidian 设置，切换明暗时保留所选配色。

| 浅色 | 深色 |
| :---: | :---: |
| [![青瓷墨竹浅色，竹叶和浅青纸面，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-qingci-light.png)](docs/images/theme-qingci-light.png)<br>**青瓷墨竹** | [![青瓷墨竹深色，12 月 8 日的任务、标签和日历](docs/images/theme-qingci-dark.png)](docs/images/theme-qingci-dark.png)<br>竹叶和浅青纸面 |
| [![深海湛蓝浅色，远山、海浪，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-ocean-light.png)](docs/images/theme-ocean-light.png)<br>**深海湛蓝** | [![深海湛蓝深色，12 月 8 日的任务、标签和日历](docs/images/theme-ocean-dark.png)](docs/images/theme-ocean-dark.png)<br>远山、海浪 |
| [![紫藤暮色浅色，藤架上的花串，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-wisteria-light.png)](docs/images/theme-wisteria-light.png)<br>**紫藤暮色** | [![紫藤暮色深色，12 月 8 日的任务、标签和日历](docs/images/theme-wisteria-dark.png)](docs/images/theme-wisteria-dark.png)<br>藤架上的花串 |
| [![樱花浅绯浅色，樱花枝与落瓣，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-sakura-light.png)](docs/images/theme-sakura-light.png)<br>**樱花浅绯** | [![樱花浅绯深色，12 月 8 日的任务、标签和日历](docs/images/theme-sakura-dark.png)](docs/images/theme-sakura-dark.png)<br>樱花枝与落瓣 |
| [![秋日琥珀浅色，米黄书页和枫叶，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-amber-light.png)](docs/images/theme-amber-light.png)<br>**秋日琥珀** | [![秋日琥珀深色，12 月 8 日的任务、标签和日历](docs/images/theme-amber-dark.png)](docs/images/theme-amber-dark.png)<br>米黄书页和枫叶 |
| [![森林松绿浅色，雾里的松林，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-forest-light.png)](docs/images/theme-forest-light.png)<br>**森林松绿** | [![森林松绿深色，12 月 8 日的任务、标签和日历](docs/images/theme-forest-dark.png)](docs/images/theme-forest-dark.png)<br>雾里的松林 |
| [![暗夜星辰浅色，弯月与星轨，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-midnight-light.png)](docs/images/theme-midnight-light.png)<br>**暗夜星辰** | [![暗夜星辰深色，12 月 8 日的任务、标签和日历](docs/images/theme-midnight-dark.png)](docs/images/theme-midnight-dark.png)<br>弯月与星轨 |
| [![极简黑白浅色，细线网格，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-monochrome-light.png)](docs/images/theme-monochrome-light.png)<br>**极简黑白** | [![极简黑白深色，12 月 8 日的任务、标签和日历](docs/images/theme-monochrome-dark.png)](docs/images/theme-monochrome-dark.png)<br>细线网格 |
| [![中国科大·红专并进浅色，孺子牛、地球与老北门，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-campus-light.png)](docs/images/theme-campus-light.png)<br>**中国科大·红专并进** | [![中国科大·红专并进深色，12 月 8 日的任务、标签和日历](docs/images/theme-campus-dark.png)](docs/images/theme-campus-dark.png)<br>孺子牛、地球与老北门 |
| [![华中师大·忠诚博雅浅色，桂花枝、桂子山和博雅广场，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-ccnu-light.png)](docs/images/theme-ccnu-light.png)<br>**华中师大·忠诚博雅** | [![华中师大·忠诚博雅深色，12 月 8 日的任务、标签和日历](docs/images/theme-ccnu-dark.png)](docs/images/theme-ccnu-dark.png)<br>桂花枝、桂子山和博雅广场 |
| [![卫星·宇宙浅色，太阳翼和地球弧光，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-satellite-light.png)](docs/images/theme-satellite-light.png)<br>**卫星·宇宙** | [![卫星·宇宙深色，12 月 8 日的任务、标签和日历](docs/images/theme-satellite-dark.png)](docs/images/theme-satellite-dark.png)<br>太阳翼和地球弧光 |

中国科大这套画了两头合力推动地球的孺子牛，旁边是老北门。华中师大这套用了桂子山的金桂和博雅广场。两套都由本地矢量图绘制，没用校徽。校训放在主题中心的卡片上。

<details>
<summary>背景装饰、本机配色和自定义主题</summary>

[![深色主题中心，当前选中卫星·宇宙](docs/images/theme-center-dark.png)](docs/images/theme-center-dark.png)

- **背景装饰**　在命令面板运行「切换纯色模式」可隐藏装饰。只需隐藏日历底图时，在「设置 → Here·Yonder Theme」中关闭「日历背景装饰」。
- **单独设置手机配色**　在手机上勾选「仅本机」，再选择主题。运行「恢复仓库配色」可以取消本机覆盖。跨设备共享配色需要同步 Here·Yonder Theme 的插件配置。
- **自定义主题**　点卡片旁的「…」，选择「复制为新主题」。调整主色和底色，检查浅色与深色预览后点「保存并使用」。自定义主题和收藏保存在仓库设置中。

[![复制华中师大配色后的编辑窗口，左侧调整色值和装饰，右侧预览并显示对比度](docs/images/theme-editor.png)](docs/images/theme-editor.png)

在设置中选择「导出主题」，可复制 JSON 或另存到仓库。导入时粘贴 JSON，或选择不超过 32 KB 的本地文件，点「预览导入」，确认后保存。重名主题另存为副本。导出文件不含收藏和设备设置。

</details>

## 安装与迁移

### 下载与安装

将下载的 ZIP 解压到现有 Obsidian 仓库之外。勾选待办、追记随心记和保存反思都会修改 Markdown 文件，建议先在示例库中试用。

1. 在 Obsidian 里选择「打开本地仓库」，打开与 `README.md` 同级的 **`vault` 文件夹**。库根目录应能看到 `日记`、`模板` 和 `scripts`。复制时请保留隐藏目录 `.obsidian`。
2. 打开「设置 → 第三方插件」，检查脚本并确认可信后再启用插件。同时使用四款自研插件，需要桌面版 **Obsidian 1.8.7 或更高版本**。
3. 按下表启用需要的插件。查看日记看板和训练计划的关联按钮，需要单独安装 Dataview 并开启 JavaScript 查询。

| 功能 | 安装与设置 |
| --- | --- |
| 切换配色 | 启用 **Here·Yonder Theme**，点击调色板或运行「打开主题中心」。无需安装 Dataview。 |
| 日期导航、任务统计和周期入口 | 启用 **Here·Yonder Calendar**，月历可独立于 Dataview 和社区插件 Calendar 运行。 |
| 随心记、追记与整理草稿 | 启用 **Here·Yonder Memo**，点击功能区的羽毛笔打开原生工作台。 |
| 桌面提醒、填写反思 | 启用 **Here·Yonder Reminder**，检查提醒时间和免打扰时段。 |
| 日记看板、周期统计、文档版随心记 | 安装并启用 **Dataview**，在设置里打开 `Enable JavaScript Queries` 和 `Enable Inline JavaScript Queries`。 |
| 调整青瓷竹影和手机字号 | 启用随包提供的 **Style Settings**，在「外观」里核对主题与样式片段。 |

安装后，在 Here·Yonder Calendar 的「年月」中选择 **2026 年 12 月**，切到阅读视图，依次打开两篇示例日记。手机上选择日期后还需点「打开日记」。

- [12 月 8 日](vault/日记/日记/2026-12-08.md)有三条状态不同的待办和三段日程。启用 Here·Yonder Memo 后，点「查看随心记」可看到当天两条记录。点「清除日期」，将时间和状态都切换为「全部」，可查看 7 日的追记。
- [12 月 9 日](vault/日记/日记/2026-12-09.md)的综合训练已排入晚上。分别从待办、日程和日历的「展开当日计划」点击「训练计划」，打开的是同一份笔记。

<details>
<summary>设置核心日记、可选插件和其他日历</summary>

如果习惯用 Obsidian 核心插件的「打开今日日记」，请先在「设置 → 核心插件」启用「日记」，核对下面三项。通过 [日记中心](vault/日记/00_日记中心.md) 或 Here·Yonder Calendar 进入时也能找到同一天的文件。

| 日记设置项 | 填写内容 |
| --- | --- |
| 日期格式 | `YYYY-MM-DD` |
| 新建日记的存放位置 | `日记/日记` |
| 模板文件位置 | `模板/日记模板.md` |

核心「模板」和社区插件 Templater 都可按需启用，模板目录填 `模板`。想用示例里的文档版快捷键，再安装 **QuickAdd**。有些插件目录只放了示例设置，仍需安装对应插件，详见[插件说明](docs/PLUGINS.md)。

社区插件 **Calendar** 可选。如果两套日历都用，先核对各自创建的文件位置。使用 Periodic Notes 时也要检查它的目录和模板。周记建议先从 Here·Yonder Calendar 的「周记」或日记里的「本周焦点」创建，避免两套周编号混用。

</details>

### 迁移到已有仓库

从旧版升级到日记 v2.6，请同时更新待办、日程、周期、日历、日记提醒、共享脚本和看板样式。保留原插件设置与附件目录。已有待办无需转换，首次关联资料或排入日程时才会添加任务标识。

原来使用 Quick Memo、Diary Reminder 的朋友，更新后在插件列表里找 Here·Yonder Memo 和 Here·Yonder Reminder。四款插件都沿用原来的目录，快捷键和设置继续有效。

1. 备份笔记、附件和 `.obsidian`。先用副本测试，暂停副本同步，避免测试记录传回常用设备。
2. 将 `vault/scripts/` 和 `vault/模板/` 复制到目标库根目录。遇到同名文件，先比较内容再合并。按需复制日记中心、使用指南和随心记工作台。示例日记、周期页、随心记流和示例资料可以跳过。
3. 仅复制需要的插件、主题与样式，单独合并 [diary-config.json](vault/日记/配置/diary-config.json)。保留原有快捷键、插件设置和窗口布局。多处脚本按 `日记/日记/` 查找每日笔记，原库路径不同时，先在副本中核对。
4. 在副本中新建待办，关联一份测试笔记，修改状态后重开日记。再保存一条随心记，检查月流是否只新增一条，升格后能否回到来源。确认旧笔记和快捷键仍可用，再更新常用库。

<details>
<summary>单独安装插件时需要复制的文件</summary>

在目标库的 `.obsidian/plugins/` 下放入所选插件的完整目录。下面的其他路径都以目标库根目录为起点。插件最低版本要求可在各自的 `manifest.json` 里查看。

- **[Here·Yonder Theme](plugins-standalone/hy-theme/)** 要求 Obsidian 1.8.7。连同 [scripts/diary-theme/](vault/scripts/diary-theme/) 一起复制，保留其中的主题和装饰文件。启用 [qingci-ink.css](vault/.obsidian/snippets/qingci-ink.css) 可使用原有竹叶和手机触控样式。升级时保留自己的 `data.json`，里面有收藏和自定义主题。
- **[Here·Yonder Calendar](plugins-standalone/hy-calendar/)** 要求 Obsidian 1.7.2。保留 `scripts/diary-calendar/` 和 `scripts/diary-shared/`，以及 `diary-plan`、`diary-tasks`、`diary-memo` 各自的 `data.js` 与 `diary-period/model.js`，它们都在 `scripts/` 下。带上日、周、季、年四套模板与共享配置。装好后运行「检查日历依赖」。要打开并使用完整日记看板，建议保留整个 `scripts/` 并安装 Dataview。
- **[Here·Yonder Memo](plugins-standalone/quick-memo/)** 要求 Obsidian 1.4.0。复制 `scripts/diary-memo/`、`scripts/diary-shared/`、随心记卡片模板和作品孵化模板，合并共享配置。使用文档版时还要保留[工作台笔记](vault/00_Inbox_收集箱/个人随记/00_随心记工作台.md)的相对路径，并安装 Dataview。
- **[Here·Yonder Reminder](plugins-standalone/diary-reminder/)** 要求桌面版 Obsidian 1.4.0。按下文的目录放置笔记和模板。需要在弹窗中写回反思时，保留日记里的二级标题 `## 反思`。使用周期提醒时也要带上对应的周期模板。

</details>

## 按自己的习惯修改

### 目录与模板

每日记录、模块和随心记分别保存在下列目录。页面没显示某条记录时，可先检查对应的 Markdown 文件，再核对日期和筛选条件。

```text
vault/
├── .obsidian/                 插件、主题、样式和快捷键
├── 00_Inbox_收集箱/个人随记/
│   ├── 00_随心记工作台.md
│   └── 随心记流/              每月一个 YYYY-MM.md
├── 00_工作与项目/             示例项目页
├── 02_成长与创作/             阅读、永久笔记与作品输出
├── scripts/                   主题、日历、看板、随心记和测试
├── 日记/
│   ├── 00_日记中心.md
│   ├── 日记/                  每日计划与反思
│   ├── 周记/、月记/、季记/、年记/
│   ├── 示例资料/训练计划.md     12 月 9 日运动待办的关联笔记
│   ├── 模块/                  工作、运动、热量、财务和自定义记录
│   └── 配置/diary-config.json
└── 模板/                      七套运行模板
```

[模板目录](vault/模板/)中的五套日期模板对应日、周、月、季、年，文件名示例分别为 `2026-12-08`、`2026-W50`、`2026-12`、`2026-Q4` 和 `2026`。Here·Yonder Calendar 只打开已有月记，缺页时显示当月统计。另外两套模板用于生成随心记卡片和作品草稿。

### 调整标签、归档和自定义模块

在待办区点「管理标签 → 新建分类」，已有分类下面可点「新细分」。需要关联项目时，填写课题名称和可选的笔记路径，点「添加课题」。点「叠选多标签」后，同一件事可以出现在多个分类里，总进度仍只算一次。

在随心记的「管理标签」中调整常用标签。升格时，选好目录后点「存为常用」，下次可直接选择。

在「子模块联动台 → 自定义扩展模块」中，可以新建阅读摘录表格，列名填 `书名 | 页码 | 想法`。点击模块卡片时才创建当天的记录。删除模块配置后，已写的记录仍保存在 `日记/模块/`。

<details>
<summary>手动合并共享配置</summary>

`taskDomains` 保存分类，`workProjects` 保存项目，`memoPresetTags` 保存常用标签，`promoteTargets` 保存升格目录与模板，`customModules` 保存自定义模块。备份后逐项合并，保留已有条目的 `id`。重新打开工作台，检查原有标签和目录能否选中。

</details>

### 按设备调整外观和提醒

「设置 → Here·Yonder Calendar」可分别指定电脑和手机的打开位置。日历配色有「跟随 Here·Yonder」「青瓷墨竹」「跟随 Obsidian」三项。使用主题中心的配色时，选「跟随 Here·Yonder」，将「明暗模式」设为「跟随 Obsidian」。共享屏幕前可关闭桌面悬停预览，保持任务和计划正文折叠。

示例库的桌面基础字号为 `15px`。手机上可在「Style Settings → 青绿墨竹 · Qingci Ink」分别调整正文字号、工作台与界面字号，默认都是 `16px`。

在「设置 → Here·Yonder Reminder」里按作息调整时间、重复周期和免打扰时段。想在写完反思后停止提醒，开启「仅提醒未完成的事项」，并关闭对应规则的「已完成也提醒」。用「测试提醒」查看弹窗效果。

## 快捷键与命令

| 操作 | 生效位置与结果 |
| --- | --- |
| `Ctrl + Alt + M` | 通过 QuickAdd 打开文档版工作台，需启用 Dataview |
| `Ctrl + Enter` 或 `Cmd + Enter` | 发送随心记。「快速记录」弹窗会在保存后关闭 |
| `Enter` / `Shift + Enter` | 在待办或日程输入框提交 / 换行 |
| `Esc` | 取消待办编辑或收起日程编辑器 |
| `Shift + 单击` | 将未开始或阶段完成的待办直接标为已完成 |
| `Ctrl` 或 `⌘` 加单击 | 在 Here·Yonder Calendar 点日期或周期按钮时用新标签页打开 |

<details>
<summary>命令面板搜索词</summary>

打开命令面板，输入插件名或下列命令名称。常用命令可在「设置 → 快捷键」中绑定。

- **Here·Yonder Theme**　「打开主题中心」查看配色，「切换到下一主题」「切换到上一主题」「切换收藏主题」轮换配色。「切换背景装饰」控制底图，「切换纯色模式」同时关闭透明效果。另有「编辑自定义主题」「恢复青瓷墨竹」和「恢复仓库配色」，最后一项用于关闭本机覆盖。
- **Here·Yonder Calendar**　通过「打开日历」「在右侧栏打开」或「在独立标签页打开」选择视图。「返回今天」选中今天，「定位当前日记」回到当前文件对应的日期。「打开今日日记」「打开本周周记」直接打开笔记。数据不完整时运行「刷新日历」或「检查日历依赖」。
- **Here·Yonder Memo**　「打开随心记」使用默认位置，也可指定「在主窗口标签页打开」「在左侧栏打开」或「在右侧栏打开」。「快速记录」用于即时输入。「打开本月随心记」会在当月文件缺失时创建并写入初始化记录。按日查看可用日历里的「查看随心记」。
- **Here·Yonder Reminder**　「检查今日记录」核对进度，「写今日反思」打开输入框，保存后写入日记。「测试提醒」用于检查弹窗。

</details>

## 常见问题

<details>
<summary>训练计划打不开，或日程没有显示关联资料</summary>

打开 12 月 9 日的示例日记，核对 `日记/示例资料/训练计划.md` 是否存在。链接显示「已失效」时，在原待办中选择「重新关联」。

日程通过待办标识查找资料。手动输入相同标题不会建立关联。新增时可在待办旁选择「+早」「+午」「+晚」，或在「插入计划」中选择「待办快入」。手动修改源码时，保留行尾的块标识和日程来源标记。

</details>

<details>
<summary>找不到调色板，或者日历没跟着换色</summary>

在命令面板中搜索「打开主题中心」。如果命令有效，检查「设置 → Here·Yonder Theme → 显示侧边栏图标」。找不到命令时，请确认已启用插件，且仓库里有 `scripts/diary-theme/registry.js`。只复制插件文件夹会缺少配色和脚本。

日历配色不变时，检查是否固定选择了「青瓷墨竹」。背景缺图时运行 Here·Yonder Theme 设置页中的「检查主题兼容性」，核对 `qingci-ink` 和 `assets/`。停用 Here·Yonder Theme 可恢复原有外观。自定义配色保存在插件配置中，卸载前请备份。

</details>

<details>
<summary>日历没有图标、选错日期、周记跨年或统计不完整</summary>

**看不到日历或羽毛笔怎么办？** 先在命令面板搜「打开日历」或「快速记录」。命令能用时检查功能区是否隐藏，以及 Here·Yonder Calendar 的「显示功能区图标」。命令也找不到时，检查插件是否已启用、版本是否满足要求、目录是否多套了一层。

**为什么 2027 年 1 月 1 日打开的是 2026 年周记？** 这一天属于 ISO 周 `2026-W53`，该周从 12 月 28 日到次年 1 月 3 日。周记用 `GGGG-[W]WW`，周一开周。按当天日期打开季记和年记，则是 `2027-Q1` 与 `2027`。

**点日期后出现两份日记怎么办？** 同一天可能既有旧版星期页，也有标准日期页。日历会让你选择文件，两份都保留。若新文件位置不对，检查核心日记、Calendar 或 Periodic Notes 的设置。已存在的日记不会因改模板而自动重写。

**遇到问号或「数据不完整」怎么办？** 先刷新日历，再到「设置 → Here·Yonder Calendar → 维护」重建索引、检查依赖。核对脚本、模板和当月文件是否同步完整。月度执行率只统计截至当天的有效任务，阶段完成单列，已略过的任务不计入分母，未来计划另列。

</details>

<details>
<summary>日记只显示代码、待办还在回流、看板与源码不同步</summary>

**日记里只有代码块。** 切到阅读视图，确认 Dataview 已开启两项 JavaScript 查询，并且从库根能找到 `scripts/diary-plan/view.js`。新日记还要检查文件开头的 `diary_layout: plan-v2`，以及模板中的待办区和日程表是否齐全。

**勾了一次，为什么还显示未完成？** 第一次从 `[ ]` 变为 `[/]`，表示阶段完成。再点一次才是 `[x]`。取消的任务在编辑器中选「已略过」，或在源码中写 `[-]`。

**修改 Markdown 后看板没有更新。** 示例库关闭了 Dataview 自动刷新，以减少输入时的页面跳动。保存后点待办或日程区的 `↻`。想检查原文，可点「子模块联动台 → 阅读显隐源码」或切到源码模式。手改时保留数据区和表格分隔行。

**为什么没有竹影和配色？** 在「外观」中选择 AnuPpuccin，启用 `qingci-ink`、`diary-dashboard-v2` 和 `article-longform`，再检查主题中心里的背景装饰是否开启。

</details>

<details>
<summary>找不到随心记、想补记旧日期、整理成文章后只有素材</summary>

**快捷键没反应。** 先在 QuickAdd 中运行「打开随心记工作台」。宏能运行就检查按键冲突。宏缺失时检查 `scripts/open_memo_workbench.js` 和工作台笔记的路径。

**从日历选了昨天，现在写的内容会记到昨天吗？** 日历只改变筛选范围，工作台新记录仍写入今天。补记时请打开昨天的日记，在页底的随心记输入框录入。工作台正在编辑或留有草稿时，日历会另开空闲视图。插件不可用时，只尝试打开已有月流。

**归档后卡片去哪了？** 清除日期、关键词和标签筛选，再点「已归档」。原文还在当月的 `YYYY-MM.md` 文件里。

**整理成文章后怎么只有素材？** 生成的草稿会按时间列出原文和追记，附上来源链接。打开「正文草稿」区就可以接着写。若作品目录链接失效，请改选自己的目标目录，或使用示例库的[作品输出](vault/02_成长与创作/07_作品输出/)。

</details>

<details>
<summary>设备同步、退出后的提醒和财务卡片</summary>

同步服务需要自行配置。除了笔记，也请核对另一端的插件、脚本、模板、样式和共享配置。先用一条测试记录检查结果，避免两端同时改写同一个月的随心记流。

**日记提醒**仅在桌面运行，使用示例库时请保持 Obsidian 开启。收不到提醒时，检查系统通知权限、规则启用状态、事项完成状态和免打扰时段。

**财务卡片**需要已有账单数据。示例库仅提供展示入口，没有附带账单或完整导入工具。

</details>

## 开发与贡献

[diary-theme](vault/scripts/diary-theme/) 负责配色。内置主题在 `themes/`，装饰在 `assets/`，对应关系写在 `registry.js`。换色只更新样式，日历仍停在原来的日期，写到一半的追记也会保留。

[脚本目录](vault/scripts/)中的 `diary-calendar` 负责日历，`diary-shared/note-navigation.js` 负责日期跳转和确认创建。`diary-tasks` 与 `diary-plan` 处理待办、日程和模块。`diary-shared/task-links.js` 处理资料导入与引用，`task-links-ui.js` 提供选择和编辑面板。日程按同一天的任务标识关联资料。

`diary-period` 与 `diary-views` 负责周期汇总。原生和文档版随心记工作台共用 `diary-memo`。修改解析规则后，请分别验证这两个入口。

在项目根目录打开终端，使用 **Node.js 22** 运行下面五套测试，只需内置模块。

```sh
cd vault
node scripts/_verify/verify_memo_v1.mjs
node scripts/_verify/verify_v25.mjs
node scripts/_verify/verify_calendar_v1.mjs
node scripts/_verify/verify_theme_v1.mjs
node scripts/_verify/verify_task_links_v1.mjs
```

五套测试覆盖随心记、日记模块、日历、主题与任务资料。确认退出码均为 `0`，再用独立副本试一遍改过的操作。请注明实际测试的平台，特别是手机上的交互。

<details>
<summary>提交前检查代码和隐私</summary>

- 核对 `vault/.obsidian/plugins/` 与 `plugins-standalone/` 中同一插件的程序和样式。Here·Yonder Theme、Here·Yonder Memo 和 Here·Yonder Calendar 使用 Obsidian 仓库接口，避免引入桌面专用依赖。
- 改随心记样式时，核对 `scripts/diary-memo/view.css`、`diary-dashboard-v2.css` 中的随心记区块和 `quick-memo/styles.css`。日历样式只作用于日历自身。
- 请用虚构数据复现问题。检查文件列表、截图四周和暂存差异，排除真实日记、随心记、账单、个人配置、账号、同步凭据和本地备份。`.gitignore` 只能过滤其中一部分。

</details>

欢迎[提交问题](https://github.com/USTC0825HY/obsidian_Life_Management_System/issues)，附上系统与插件版本、复现步骤、预期和实际结果。提交 Pull Request 时，请说明改动前后的使用差异以及做过哪些测试。

## 许可证与第三方组件

本项目的原创代码、模板和文档采用 [MIT 许可证](LICENSE)。示例库另外附带以下第三方组件，各自保留上游许可和署名。

- [AnuPpuccin](https://github.com/AnuPpuccin/AnuPpuccin) 主题由 Anubis 创作，采用 [GPL v3](docs/licenses/GPL-3.0.txt)。[查看 v1.5.0 源码](https://github.com/AnuPpuccin/AnuPpuccin/tree/93edd678ee5f2e090479f1807dfe13c71fc22720) · [支持原作者](https://www.buymeacoffee.com/anubisnekhet)
- [Style Settings](https://github.com/community-archive/obsidian-style-settings) 插件由 mgmeyers 创作，采用 [GPL v3](docs/licenses/GPL-3.0.txt)。[查看 1.0.9 源码及构建说明](https://github.com/community-archive/obsidian-style-settings/tree/4ebec6ae0131a9d5e8307bb5e26d59db5ba2e81c) · [下载源码](https://github.com/community-archive/obsidian-style-settings/archive/4ebec6ae0131a9d5e8307bb5e26d59db5ba2e81c.zip)

**2026-12-12 发行说明**　示例库保留了[本地版本的主题 CSS](vault/.obsidian/themes/AnuPpuccin/theme.css)，与上游同版本的发布文件存在差异。其中 Floating Status Bar 片段由 AnubisNekhet 编写，按文件中的声明采用 [AGPL v3](docs/licenses/AGPL-3.0.txt)。[Style Settings 的 main.js](vault/.obsidian/plugins/obsidian-style-settings/main.js) 比上游发行文件多一行 `/* nosourcemap */` 注释。
