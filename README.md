# Hu OS · Obsidian Life Management System

这是我自己在用的一套 Obsidian 日记、任务管理和随手记录工具。

我写日记时经常遇到一个问题。早上列了三件事，晚上只勾掉一件，另外两件呢？有时是做了一半，有时是临时改了安排。只看那两个空框，过几天我自己也想不起来。

所以我给任务加了「阶段完成」和「略过」，又把日程分成两栏。左边留着早上的打算，右边记实际做了什么。翻到上周，日历上哪天的事情还没做完，也能一眼看到。

[下载示例库 ZIP](https://github.com/USTC0825HY/obsidian_Life_Management_System/archive/refs/heads/main.zip) · [功能预览](#功能预览) · [11 套主题实拍](#11-套主题实拍) · [安装与迁移](#安装与迁移) · [快捷键](#快捷键与命令) · [常见问题](#常见问题)

## 功能预览

[![HY Calendar 宽屏视图，左侧显示 2026 年 12 月，右侧是 8 日的执行情况和本月统计](docs/images/hy-calendar-wide.png)](docs/images/hy-calendar-wide.png)

*选中 12 月 8 日。三件事做完了一件，另一件还在进行中。点「查看随心记」能找到当天记下的两条想法。*

[![工字型日记全景，上方是今日待办和本周焦点，中间按时段对照计划和实际进展](docs/images/daily-overview.png)](docs/images/daily-overview.png)

*同一天的日记。上午、下午、晚上各有一行，临时改过的安排也看得出来。图片都可以点开看原图。*

截图用的是包里的虚构记录。想跟着试，可以先看[安装步骤](#安装与迁移)，再打开 HY Calendar，选 **2026 年 12 月 8 日**。日历里的「今天」和未来安排会随本机日期变化。

### 换个颜色看看

最初这套日记只有青瓷墨竹一个配色。后来加了日历和随心记，几处颜色得分开调。我把这些设置放到 **HY Theme** 里。点左侧的调色板，选一张卡片，文件树、日记和日历就一起换了。

[![HY Theme 主题中心，11 张内置配色卡片及创建主题入口](docs/images/theme-center.png)](docs/images/theme-center.png)

[对照看 11 套主题的浅色和深色](#11-套主题实拍) · [只安装 HY Theme](plugins-standalone/hy-theme/README.md)

## 每天怎么安排事情

我把[日记中心](vault/日记/00_日记中心.md)放在书签里。早上点开它，先看昨天剩下的事。能接着做的就从历史待办里处理，省得每天把同一行字抄一遍。

[![日记中心的今日概览、待办、随心记入口和五个周期的导航](docs/images/diary-dashboard.png)](docs/images/diary-dashboard.png)

*日记中心跟着今天走。图中底部还能看到早期的 Calendar 提示，现在直接用随包的 HY Calendar 就行。*

### 一件事做了一半，怎么记

拿[示例日记](vault/日记/日记/2026-12-08.md)来说，阅读笔记已经列了提纲，还欠几段摘录，我就先标成「阶段完成」。如果决定取消另一件事，则打开任务编辑器选「略过」。下面把四种写法放在一起，最后一行是补充示例。

```markdown
> - [x] [工作·方案设计] 整理本周核心模块与待办结构
> - [/] [学习·技能工具] 梳理最近阅读笔记的底层逻辑骨架
> - [ ] [运动·力量训练] 核心与下肢力量训练 30 分钟
> - [-] [生活] 取消原定的采购
```

点复选框会从待办转到阶段完成，再到完成，再点一次回到待办。想直接勾完，用 `Shift + 单击`。在历史列表里改状态，写回的是任务原来那天的日记。

[![任务编辑器可以选择四种状态，并同时选中学习、阅读和自由标签](docs/images/task-management.png)](docs/images/task-management.png)

*一件事可以同时属于几个分类。按标签找它时，几个入口都能找到，日历总数只算一件。*

### 计划留在左边

在待办旁点「+早」「+午」「+晚」，就能把它排进对应时段。也可以在日程里直接点「插入计划」。同一时段有好几项时，按 `Enter` 提交，`Shift + Enter` 在当前项里换行，序号会自动排好。

[![三段日程左右对照，晚上原定力量训练，会议推迟后改成散步和拉伸](docs/images/schedule.png)](docs/images/schedule.png)

*比如晚上原定练半小时力量，开会拖晚了，只出去走了一圈。我会把散步写在右边，左边的训练计划照旧留着。*

一天排了三项，右边也写了三条，日历就显示「计划 / 实际 3 / 3」。散步算一条实际记录，力量训练是否完成，还得看那条待办。两边都写满，完成率也可能只有三分之一。

## 用日历查看过去和未来

我之前用社区插件 Calendar，点日期开日记很方便。后来我想在翻月份的时候顺便看看进度，尤其想分清「建了空白页」「一件没动」和「做了一半」，就写了 **HY Calendar**（`hy_calendar`）。习惯原来日历的朋友可以继续留着它，两款插件可以一起用。

| 日期下面的标记 | 怎么读 |
| --- | --- |
| ● | 当天的有效任务都做完了 |
| ◐ | 有任务做了一部分，或只完成了其中几件 |
| ○ | 列了待办，还没开始 |
| ◇ | 将来这一天已有任务或排了日程 |
| ✓ 和 • | 小勾表示写过反思，圆点表示有随心记 |
| —、空白、? | 依次表示已建日记但没有有效任务、没有日记、数据没读全 |

月度回顾里，完成率按「已完成 ÷ 有效任务」算。阶段完成还算在分母里，略过的另计，空模板里的占位行直接忽略。当月只统计到今天。比如已经约好下周三开会，先把它写进那天的计划，就会单列在未来安排里。

| 桌面右侧栏，局部 | 手机布局预览 |
| --- | --- |
| [![右侧栏中的紧凑月历和周号](docs/images/hy-calendar-sidebar.png)](docs/images/hy-calendar-sidebar.png) | [![Obsidian 移动模式下的七列月历和选中日期摘要](docs/images/hy-calendar-phone.png)](docs/images/hy-calendar-phone.png) |

在电脑上，我一般把日历放在右边。鼠标停在日期上能看到摘要，右键可以先看详情。单击打开日记，按住 `Ctrl` 或 `Cmd` 再点会开新标签页。「定位」可以回到正在读的那篇日记。做月末回顾时，用命令面板里的「在独立标签页打开」，月历和详情就能并排看。

手机上点日期默认只选中，读过摘要，再点「打开日记」。没建过的日记、周记、季记和年记默认会先问一次。月记有对应文件时打开原页，没有就看当月汇总。

日期下面的五个按钮都跟着选中的那天走。电脑上还可以直接点周号。周一开周，按 ISO 周编号，所以 2027 年 1 月 1 日落在 `2026-W53`，季记则是 `2027-Q1`。

[![HY Calendar 深色模式下的日期标记、当日数据与月度回顾](docs/images/hy-calendar-dark.png)](docs/images/hy-calendar-dark.png)

*示例库里的日历默认跟着 HY Theme 换色。喜欢一直用这张图里的绿色，可以在日历设置里单独选「青瓷墨竹」。*

默认先显示数字，点「展开当日计划」才看任务和日程。日历里能看出有没有写反思，想读原文就从下方跳过去。财务只留入口，不显示金额。年度热力图还在计划里。

## 随手记下的想法

读到一段好文字，我常常只想记一句话。要是这时让我先给它起标题、选目录，我多半会先把书读完，回头又忘了想记什么。

点左边的羽毛笔可以打开 Quick Memo。只想记一句就从命令面板调出极速输入，写完保存，等有空再整理。

<a href="docs/images/memo-capture.png"><img src="docs/images/memo-capture.png" alt="极速输入弹窗，读书时记下一个问题并选一个标签" width="640"></a>

*正文和标签在同一个窗口里。还没想好怎么分类，也可以先记下来。*

[![随心记工作台上的输入区、日期与标签筛选，以及闪念、延伸中、已归档三张卡片](docs/images/memo-workbench.png)](docs/images/memo-workbench.png)

*从日历点「查看随心记」会带上日期。清掉日期筛选，就能回到其他日子的记录。切换日期时，没提交的草稿和正在编辑的内容会保留。*

记录按月写入 `00_Inbox_收集箱/个人随记/随心记流/YYYY-MM.md`。在[示例月流](vault/00_Inbox_收集箱/个人随记/随心记流/2026-12.md)里，12 月 7 日那条有一次追记，8 日有一条闪念和一条已归档的记录。

[![一条延伸中的随心记，下方按时间显示追记和下一次要讨论的问题](docs/images/memo-thread.png)](docs/images/memo-thread.png)

*过两天对同一个问题有了新想法，点「延伸追记」。原话还在，补充的那一段有自己的时间，也能单独修改或删除。*

## 从几条随心记写成一篇文章

单独一条就值得留下的，我用「归类升格」。比如读完一本书，想把其中一个问题单独写成笔记，就选永久笔记目录，改好文件名，再决定要不要把原卡片标为已归档。

[![归类升格面板中选择目标目录、文件名、模板和归档方式](docs/images/memo-promote.png)](docs/images/memo-promote.png)

*升格后的笔记保留来源链接。回去看原话时，不必凭印象猜是哪天记的。*

有时一条读书摘录和几天前的工作记录，放在一起刚好能讲清楚一件事。这时在工作台里勾选几张卡片，点「多选拼装成稿」，填好标题和输出目录。

[![选中两条素材，准备把草稿保存到作品输出目录](docs/images/memo-assemble.png)](docs/images/memo-assemble.png)

*提交前可以核对选了哪几条，原始记录仍留在各自的月流里。*

[![套用作品孵化模板的草稿，列出提纲、正文位置、按时间排列的素材和来源双链](docs/images/article-draft.png)](docs/images/article-draft.png)

*打开生成的草稿，提纲下面能找到素材原文和出处。正文留给自己写。*

## 每周怎么复盘

打开[第 50 周的周记](vault/日记/周记/2026-W50.md)，我先找那些做了一半的事，再翻几天的实际日程。如果原定晚上的训练接连被会议挤掉，下周我会试着把其中一次挪到早上。这比只给自己留一句「多运动」好查得多。

[![周记里汇总的随心记、追记、每日反思和本周复盘表](docs/images/weekly-review.png)](docs/images/weekly-review.png)

*展开周记里的随心记明细，能从一周的记录里挑出值得接着写的话题。*

按时间查记录，有日、周、月、季、年五种范围。拆目标时走的是年、季、周、日这条线。月记保留原有的汇总功能，想查这个月记了多少条灵感，可以直接翻[示例月记](vault/日记/月记/2026-12.md)。

## 工作之外的记录

主日记写到反思就可以收笔了。需要多记几项时，从下面的「子模块联动台」打开当天的模块页。每页单独存在 `日记/模块/<模块名>/`，以后找训练记录就只看运动目录。

[![工作、运动、热量、财务四个入口和正在设置的阅读摘录表格](docs/images/custom-modules.png)](docs/images/custom-modules.png)

*图里给「阅读摘录」加了几列。只想记读了哪几页，用要点列表就够了，习惯打卡可以用四态清单。*

工作页可以记进度、时长和待跟进事项。运动页记训练项目和时长，热量页按餐填食物和估算值。财务页预留了已有数据的展示入口，下载包里没有个人账单，也没附完整的账单导入工具。

## 定时提醒

在电脑上用 Diary Reminder，可以先从命令面板打开「今日打卡与反思自检窗口」，看看今天还缺哪一项。提醒出现时，能直接补一句反思，保存到当日日记的 `## 反思`。手头还在忙，就把提醒往后推。

<a href="docs/images/diary-reminder.png"><img src="docs/images/diary-reminder.png" width="600" alt="桌面自检窗口列出已记录和待补的事项，下方可以直接写反思"></a>

*提醒会先检查相关记录。哪些时段要提醒、什么时候免打扰，都可以自己设。使用时请保持桌面版 Obsidian 运行。*

## 电脑和手机上的使用体验

| 随包插件 | 电脑上 | 手机上 |
| --- | --- | --- |
| [HY Theme](plugins-standalone/hy-theme/) | 点调色板切换配色，支持复制和编辑 | 可跟随仓库，也可选「仅本机」 |
| [HY Calendar](plugins-standalone/hy-calendar/) | 侧边栏或独立标签页 | 默认独立标签页，先选日期再进日记 |
| [Quick Memo](plugins-standalone/quick-memo/) | 羽毛笔、侧栏、极速输入 | 可以记录、追记和整理 |
| [Diary Reminder](plugins-standalone/diary-reminder/) | 打卡和反思提醒 | 仅桌面端可用 |

<a href="docs/images/mobile-layout.png"><img src="docs/images/mobile-layout.png" width="342" alt="手机宽度下的随心记输入区、标签和周期筛选"></a>

*随心记在窄屏上的排版预览。示例库电脑字号为 15px，手机正文和界面字号默认都是 16px，能分开调。*

电脑和手机共用同一套 Markdown 文件，跨设备同步需要自己配置。手机截图来自 Obsidian 移动布局模拟。主题中心测过 320、360、390、430px 四种宽度，Android 和 iOS 真机还没验收。

## 11 套主题实拍

我用 12 月 8 日那篇示例日记拍了下面这组图。每张图的左边是文件树，右边是同一个月的日历。选颜色时，我会先看中间那条只做了一半的任务，看看小字和半格的勾选框在深色背景下够不够清楚。

这些图截自 Windows 上的 Obsidian 1.15.1。点图可以看原尺寸。明暗跟随你这台设备上的 Obsidian，晚上切到深色，选过的配色会保留。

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
| [![中科大·红专并进浅色，红砖楼、书页与原子轨道，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-campus-light.png)](docs/images/theme-campus-light.png)<br>**中科大·红专并进** | [![中科大·红专并进深色，12 月 8 日的任务、标签和日历](docs/images/theme-campus-dark.png)](docs/images/theme-campus-dark.png)<br>红砖楼、书页与原子轨道 |
| [![华中师大·忠诚博雅浅色，桂花和校舍，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-ccnu-light.png)](docs/images/theme-ccnu-light.png)<br>**华中师大·忠诚博雅** | [![华中师大·忠诚博雅深色，12 月 8 日的任务、标签和日历](docs/images/theme-ccnu-dark.png)](docs/images/theme-ccnu-dark.png)<br>桂花和校舍 |
| [![卫星·宇宙浅色，太阳翼和地球弧光，左侧为文件树，中间是日记，右侧为日历](docs/images/theme-satellite-light.png)](docs/images/theme-satellite-light.png)<br>**卫星·宇宙** | [![卫星·宇宙深色，12 月 8 日的任务、标签和日历](docs/images/theme-satellite-dark.png)](docs/images/theme-satellite-dark.png)<br>太阳翼和地球弧光 |

两套校园配色里，中科大的「红专并进」用了红砖楼和深蓝标题，华中师大的「忠诚博雅」配了桂花和校园绿。图案是为这套日记画的，没用学校的校徽。「暗夜星辰」画的是月亮和星轨，「卫星·宇宙」里能看到太阳翼和地球的弧光。

<details>
<summary>怎么调竹影、给手机单独换色，或者做一套自己的配色？</summary>

[![深色主题中心，当前选中卫星·宇宙](docs/images/theme-center-dark.png)](docs/images/theme-center-dark.png)

- **想留着颜色，去掉底图**，在命令面板里搜「切换纯色模式」。如果只是日历上的装饰挡了日期，在「设置 → HY Theme」里单独关掉「日历背景装饰」。
- **只想改手机**，先勾「仅本机」，再选卡片。以后想跟电脑用同一套，运行「恢复仓库配色」。两边要同步配色，所用的同步工具还得传输 HY Theme 的插件设置。
- **想自己调色**，点卡片旁的「…」，选「复制为新主题」。改完主色和底色，分别看看浅色和深色下的文字、链接和按钮。点「保存并使用」才会应用到仓库。

[![复制华中师大配色后的编辑窗口，左侧调整色值和装饰，右侧预览并显示对比度](docs/images/theme-editor.png)](docs/images/theme-editor.png)

分享时用「导出主题」得到一份 JSON。接收方可以粘贴，也可以选择本地文件，先预览再保存。重名会另存一份。自己的收藏和设备设置不用一起发出去。

</details>

## 安装与迁移

### 先用示例库试一遍

我建议先试着改一条示例待办，再决定要把哪些功能带到自己的库里。勾选任务、追加随心记、保存反思都会改动 Markdown 文件，所以请把下载的 ZIP 解压到现有 Obsidian 库之外。

1. 在 Obsidian 里选择「打开本地仓库」，找到和 `README.md` 同级的 **`vault` 文件夹**。打开后应该直接看到 `日记`、`模板` 和 `scripts`。复制文件时记得带上隐藏目录 `.obsidian`。
2. 打开「设置 → 第三方插件」。先检查包里的脚本，确认可信后再允许第三方插件运行。四款插件都想试，桌面版请用 **Obsidian 1.8.7 或更高版本**。
3. 四款自研插件都在包里，按需启用。只想换配色，可以直接试第一项。

| 想先试什么 | 需要什么 |
| --- | --- |
| 切换整套配色 | 启用 **HY Theme**，点调色板或运行「打开主题中心」。先试配色无需安装 Dataview。 |
| 选日期、看进度、翻周记 | 启用 **HY Calendar**。月历自己读取库里的脚本，无需先装 Dataview 或社区插件 Calendar。 |
| 记一条随心记、追记、整理草稿 | 启用 **Quick Memo**，点功能区的羽毛笔。原生工作台可独立打开。 |
| 桌面定时打卡、写反思 | 启用 **Diary Reminder**，先看一遍提醒时间和免打扰时段。 |
| 日记看板、周期统计、文档版随心记 | 安装并启用 **Dataview**，在设置里打开 `Enable JavaScript Queries` 和 `Enable Inline JavaScript Queries`。 |
| 调整青瓷竹影和手机字号 | 启用随包提供的 **Style Settings**，在「外观」里核对主题与样式片段。 |

**试一遍日期跳转。** 打开 HY Calendar，点「年月」，输入 `2026`，选 12 月，再点 **8 日**。桌面会打开[示例日记](vault/日记/日记/2026-12-08.md)，手机默认先显示摘要，再点「打开日记」。切到阅读视图，可以看到三条进度不同的待办和早、中、晚三段日程。把一条任务改成已完成，关掉这篇日记再打开，看看状态有没有保存。

接着点「查看随心记」。启用 Quick Memo 后，应该能看到 12 月 8 日的两条记录，其中一条已归档。点「清除日期」，把时间和状态都切到「全部」，还能看到 12 月 7 日那条带追记的记录。这样就能分清哪些卡片只是暂时被筛掉了。

<details>
<summary>设置核心日记、可选插件和其他日历</summary>

如果习惯用 Obsidian 的「打开今日日记」命令，或常点[日记中心](vault/日记/00_日记中心.md)的「今日主日记」，请先在「设置 → 核心插件」启用「日记」，再填好这三项。

| 日记设置项 | 填写内容 |
| --- | --- |
| 日期格式 | `YYYY-MM-DD` |
| 新建日记的存放位置 | `日记/日记` |
| 模板文件位置 | `模板/日记模板.md` |

核心「模板」和社区插件 Templater 都可按需启用，模板目录填 `模板`。想用示例里的文档版快捷键，再安装 **QuickAdd**。有些插件目录只放了示例设置，仍需安装对应插件，详见[插件说明](docs/PLUGINS.md)。

社区插件 **Calendar** 可选。如果两套日历都用，先核对各自创建的文件位置。使用 Periodic Notes 时也要检查它的目录和模板。周记建议先从 HY Calendar 的「周记」或日记里的「本周焦点」创建，避免两套周编号混用。

</details>

### 迁移到已有仓库

1. **备份并试用副本。** 保留笔记、附件和 `.obsidian`，暂停副本同步。先选一天做试验，别让测试记录传回常用设备。
2. **合并脚本与模板。** 把 `vault/scripts/` 和 `vault/模板/` 放到目标库根目录。同名文件先比较。按需加入日记中心、使用指南和随心记工作台，跳过示例日记、周期页和随心记流。
3. **保留个人设置。** 只复制需要的插件、主题与样式，单独合并 [diary-config.json](vault/日记/配置/diary-config.json)。原有快捷键、插件设置和窗口布局都留着。原库采用其他目录结构时，可先另建 `日记/日记/` 试用。多个脚本依赖这个位置。
4. **验证一次写入和回读。** 新建一条测试待办，改状态后重开。再记一条随心记，检查月流里是否只新增了一条，升格后能否回到来源。确认旧笔记和常用快捷键仍可用，再把同样的改动带到常用库。

<details>
<summary>只想装其中一个插件，需要复制哪些文件？</summary>

在目标库的 `.obsidian/plugins/` 下放入所选插件的完整目录。下面的其他路径都以目标库根目录为起点。插件最低版本要求可在各自的 `manifest.json` 里查看。

- **[HY Theme](plugins-standalone/hy-theme/)** 要求 Obsidian 1.8.7。连同 [scripts/diary-theme/](vault/scripts/diary-theme/) 一起复制，保留其中的主题和装饰文件。启用 [qingci-ink.css](vault/.obsidian/snippets/qingci-ink.css) 可使用原有竹叶和手机触控样式。升级时保留自己的 `data.json`，里面有收藏和自定义主题。
- **[HY Calendar](plugins-standalone/hy-calendar/)** 要求 Obsidian 1.7.2。保留 `scripts/diary-calendar/` 和 `scripts/diary-shared/`，以及 `diary-plan`、`diary-tasks`、`diary-memo` 各自的 `data.js` 与 `diary-period/model.js`，它们都在 `scripts/` 下。带上日、周、季、年四套模板与共享配置。装好后运行「检查日历依赖」。要打开并使用完整日记看板，建议保留整个 `scripts/` 并安装 Dataview。
- **[Quick Memo](plugins-standalone/quick-memo/)** 要求 Obsidian 1.4.0。复制 `scripts/diary-memo/`、`scripts/diary-shared/`、随心记卡片模板和作品孵化模板，合并共享配置。使用文档版时还要保留[工作台笔记](vault/00_Inbox_收集箱/个人随记/00_随心记工作台.md)的相对路径，并安装 Dataview。
- **[Diary Reminder](plugins-standalone/diary-reminder/)** 要求桌面版 Obsidian 1.4.0。按下文的目录放置笔记和模板。需要在弹窗中写回反思时，保留日记里的二级标题 `## 反思`。使用周期提醒时也要带上对应的周期模板。

</details>

## 按自己的习惯修改

### 目录与模板

我把用来记录的文件和生成它们的模板分开放。找不到一条记录时，可以先看对应的 Markdown 文件，再去检查页面上的筛选条件。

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
│   ├── 模块/                  工作、运动、热量、财务和自定义记录
│   └── 配置/diary-config.json
└── 模板/                      七套运行模板
```

[模板目录](vault/模板/)里的五个日期模板分别对应 `2026-12-08`、`2026-W50`、`2026-12`、`2026-Q4` 和 `2026` 这样的文件名。月记保留给已有记录。没有月记时，HY Calendar 会显示当月统计。另两套模板用于把单条随心记升格为卡片，或把多条素材拼成带来源的作品草稿。

### 调整标签、归档和自定义模块

在待办区点「管理标签 → 新建分类」，已有分类下面可点「新细分」。需要关联项目时，填写课题名称和可选的笔记路径，点「添加课题」。点「叠选多标签」后，同一件事可以出现在多个分类里，总进度仍只算一次。

随心记里的「管理标签」可调整常用标签。升格时选好目标目录，点「存为常用」，下次就能直接选。想每天记一点阅读进度，可以在日记下方的「子模块联动台 → 自定义扩展模块」建一个表格，列名填 `书名 | 页码 | 想法`。点模块卡片才创建当天的记录。移除配置后，已经写好的模块页仍在 `日记/模块/`。

<details>
<summary>手动合并共享配置时，各字段管什么？</summary>

`taskDomains` 管分类，`workProjects` 管项目，`memoPresetTags` 管常用标签，`promoteTargets` 管升格目录与模板，`customModules` 管自定义模块。先备份配置，再保留原有条目的 `id` 逐项合并。保存后重开工作台，检查旧标签和目标目录能否选到。

</details>

### 按设备调整外观和提醒

在「设置 → HY Calendar」里能分别指定电脑和手机的打开位置。日历配色有「跟随 Diary & Memo OS」「青瓷墨竹」「跟随 Obsidian」三项。选第一项，明暗设为自动，就能跟着主题中心一起切换。共享屏幕时，可以关掉悬停预览，保持任务和计划正文折叠。

示例库的桌面基础字号为 `15px`。手机上可在「Style Settings → 青绿墨竹 · Qingci Ink」分别调整正文字号、工作台与界面字号，默认都是 `16px`。

桌面提醒可按作息修改时刻、重复周期和免打扰时段。希望写完反思就跳过提醒，可以开启「仅在事项未完成时提醒」，同时取消对应规则的「忽略已完成直接强制提醒」。点「立即测试提醒弹窗」检查效果。

## 快捷键与命令

| 操作 | 生效位置与结果 |
| --- | --- |
| `Ctrl + Alt + M` | 通过 QuickAdd 打开文档版工作台，需启用 Dataview |
| `Ctrl + Enter` 或 `Cmd + Enter` | 在随心记输入区发送，极速弹窗保存后关闭 |
| `Enter` / `Shift + Enter` | 在待办或日程输入框提交 / 换行 |
| `Esc` | 取消待办编辑或收起日程编辑器 |
| `Shift + 单击` | 将未开始或阶段完成的待办直接标为已完成 |
| `Ctrl` 或 `⌘` 加单击 | 在 HY Calendar 点日期或周期按钮时用新标签页打开 |

<details>
<summary>在命令面板里搜哪些词？</summary>

从命令面板先搜插件名，再选操作。常用的可以在「设置 → 快捷键」里自己绑定。

- **HY Theme** 可以搜「打开主题中心」「切换收藏主题」「切换纯色模式」「恢复青瓷墨竹」或「恢复仓库配色」。默认没绑快捷键。
- **HY Calendar** 提供「打开日历」「在右侧边栏打开」「在独立标签页打开」「返回今天」「打开今日日记」「定位当前日记」「打开本周周记」「刷新日历」「检查日历依赖」。「返回今天」只改变选中的日期。
- **Quick Memo** 可按默认配置打开，也能指定主标签页、左侧栏或右侧栏。另有「打开极速输入弹窗」与「打开当月灵感流文件」。后一条命令会在当月文件缺失时写入一条初始化记录。只想查看某天时，用日历的「查看随心记」即可。
- **Diary Reminder** 可搜索「打开今日打卡与反思自检窗口」「快速记录今日总结与反思」或「测试当前打卡定时提醒」。

</details>

## 常见问题

<details>
<summary>找不到调色板，或者日历没跟着换色</summary>

在命令面板里搜「打开主题中心」。能打开就检查「设置 → HY Theme → 显示侧边栏图标」。找不到命令时，请确认已启用插件，且仓库里有 `scripts/diary-theme/registry.js`。只复制插件文件夹会缺少配色和脚本。

日历一直是绿色时，先看看是否固定选了「青瓷墨竹」。缺图可以运行 HY Theme 设置页里的「检查主题兼容性」，再核对 `qingci-ink` 和 `assets/`。想恢复原来的样式，停用 HY Theme 即可，保留插件配置就能留下自定义配色。

</details>

<details>
<summary>日历没有图标、选错日期、周记跨年或统计不完整</summary>

**看不到日历或羽毛笔怎么办？** 先在命令面板搜「打开日历」或「打开极速输入弹窗」。命令能用时检查功能区是否隐藏，以及 HY Calendar 的「显示功能区图标」。命令也找不到时，检查插件是否已启用、版本是否满足要求、目录是否多套了一层。

**为什么 2027 年 1 月 1 日打开的是 2026 年周记？** 这一天属于 ISO 周 `2026-W53`，该周从 12 月 28 日到次年 1 月 3 日。周记用 `GGGG-[W]WW`，周一开周。按当天日期打开季记和年记，则是 `2027-Q1` 与 `2027`。

**点日期后出现两份日记怎么办？** 同一天可能既有旧版星期页，也有标准日期页。日历会让你选择文件，两份都保留。若新文件位置不对，检查核心日记、Calendar 或 Periodic Notes 的设置。已存在的日记不会因改模板而自动重写。

**遇到问号或「数据不完整」怎么办？** 先刷新日历，再到「设置 → HY Calendar → 维护」重建索引、检查依赖。核对脚本、模板和当月文件是否同步完整。月度执行率只统计截至当天的有效任务，阶段完成单列，已略过的任务不计入分母，未来计划另列。

</details>

<details>
<summary>日记只显示代码、待办还在回流、看板与源码不同步</summary>

**日记里只有代码块。** 切到阅读视图，确认 Dataview 已开启两项 JavaScript 查询，并且从库根能找到 `scripts/diary-plan/view.js`。新日记还要检查文件开头的 `diary_layout: plan-v2`，以及模板中的待办区和日程表是否齐全。

**勾了一次，为什么还在历史未完成里？** 第一次从 `[ ]` 变为 `[/]`，表示阶段完成。再点一次才是 `[x]`。决定取消时，在编辑器中选「已略过」，或把源码改为 `[-]`。

**改过 Markdown 后看板没变。** 示例库关闭了 Dataview 自动刷新，以减少输入时的页面跳动。保存后点待办或日程区的 `↻`。想检查原文，可点「子模块联动台 → 阅读显隐源码」或切到源码模式。手改时保留数据区和表格分隔行。

**为什么没有竹影和配色？** 在「外观」中选择 AnuPpuccin，启用 `qingci-ink`、`diary-dashboard-v2` 和 `article-longform`。只想试一下配色，可以先开 `qingci-ink`。

</details>

<details>
<summary>找不到随心记、想补记旧日期、拼装后只有素材</summary>

**快捷键没反应。** 先在 QuickAdd 中运行「打开随心记工作台」。宏能运行就检查按键冲突。宏缺失时检查 `scripts/open_memo_workbench.js` 和工作台笔记的路径。

**从日历选了昨天，现在写的内容会记到昨天吗？** 日历只改变筛选范围，工作台新记录仍写入今天。补记时请打开昨天的日记，在页底的随心记输入框录入。工作台正在编辑或留有草稿时，日历会另开空闲视图。插件不可用时，只尝试打开已有月流。

**归档后卡片去哪了？** 清除日期、关键词和标签筛选，再点「已归档」。原文还在当月的 `YYYY-MM.md` 文件里。拼装会按时间排列正文和追记，保留来源链接。打开「正文草稿」区就可以接着写。若作品目录链接失效，请改选自己的目标目录，或使用示例库的[作品输出](vault/02_成长与创作/07_作品输出/)。

</details>

<details>
<summary>设备同步、退出后的提醒和财务卡片</summary>

同步服务需要自行配置。除了笔记，也请核对另一端的插件、脚本、模板、样式和共享配置。先用一条测试记录检查结果，避免两端同时改写同一个月的随心记流。

Diary Reminder 只在桌面运行，使用这个发行包时请保持 Obsidian 开启。若收不到提醒，先检查系统通知权限、规则启用状态、完成状态和免打扰时段。财务卡片保留了展示入口，示例库不含个人账单或账单导入程序，可以跳过。

</details>

## 开发与贡献

[diary-theme](vault/scripts/diary-theme/) 负责配色。内置主题在 `themes/`，装饰在 `assets/`，对应关系写在 `registry.js`。换色只更新样式，日历仍停在原来的日期，写到一半的追记也会保留。

[脚本目录](vault/scripts/)中，`diary-calendar` 负责日历，`diary-shared/note-navigation.js` 负责日期跳转和确认创建。`diary-tasks` 与 `diary-plan` 处理待办、日程和模块，`diary-period` 与 `diary-views` 负责周期汇总。原生和文档版工作台共用 `diary-memo`。调整解析规则后，请在两个入口都试一次。

在项目根目录打开终端，使用 **Node.js 22** 运行下面四套测试，只需内置模块。

```sh
cd vault
node scripts/_verify/verify_memo_v1.mjs
node scripts/_verify/verify_v25.mjs
node scripts/_verify/verify_calendar_v1.mjs
node scripts/_verify/verify_theme_v1.mjs
```

四套测试依次检查随心记与创作、共享配置与模块、日历导航与隐私，以及主题切换、导入和恢复。确认退出码均为 `0`，再用独立副本试一遍改过的操作。请注明实际测试的平台，特别是手机上的交互。

<details>
<summary>提交前检查代码和隐私</summary>

- 核对 `vault/.obsidian/plugins/` 与 `plugins-standalone/` 中同一插件的程序和样式。HY Theme、Quick Memo 和 HY Calendar 使用 Obsidian 仓库接口，避免引入桌面专用依赖。
- 改随心记样式时，核对 `scripts/diary-memo/view.css`、`diary-dashboard-v2.css` 中的随心记区块和 `quick-memo/styles.css`。日历样式只作用于日历自身。
- 请用虚构数据复现问题。检查文件列表、截图四周和暂存差异，排除真实日记、随心记、账单、个人配置、账号、同步凭据和本地备份。`.gitignore` 只能过滤其中一部分。

</details>

欢迎[提交问题](https://github.com/USTC0825HY/obsidian_Life_Management_System/issues)，附上系统与插件版本、复现步骤、预期和实际结果。提交 Pull Request 时，请说明改动前后的使用差异以及做过哪些测试。

## 许可证与第三方组件

本项目的原创代码、模板和文档采用 [MIT 许可证](LICENSE)。示例库另外附带以下第三方组件，各自保留上游许可和署名。

- [AnuPpuccin](https://github.com/AnuPpuccin/AnuPpuccin) 主题由 Anubis 创作，采用 [GPL v3](docs/licenses/GPL-3.0.txt)。[查看 v1.5.0 源码](https://github.com/AnuPpuccin/AnuPpuccin/tree/93edd678ee5f2e090479f1807dfe13c71fc22720) · [支持原作者](https://www.buymeacoffee.com/anubisnekhet)
- [Style Settings](https://github.com/community-archive/obsidian-style-settings) 插件由 mgmeyers 创作，采用 [GPL v3](docs/licenses/GPL-3.0.txt)。[查看 1.0.9 源码及构建说明](https://github.com/community-archive/obsidian-style-settings/tree/4ebec6ae0131a9d5e8307bb5e26d59db5ba2e81c) · [下载源码](https://github.com/community-archive/obsidian-style-settings/archive/4ebec6ae0131a9d5e8307bb5e26d59db5ba2e81c.zip)

**2026-12-12 发行说明**　示例库保留了[本地版本的主题 CSS](vault/.obsidian/themes/AnuPpuccin/theme.css)，与上游同版本的发布文件存在差异。其中 Floating Status Bar 片段由 AnubisNekhet 编写，按文件中的声明采用 [AGPL v3](docs/licenses/AGPL-3.0.txt)。[Style Settings 的 main.js](vault/.obsidian/plugins/obsidian-style-settings/main.js) 比上游发行文件多一行 `/* nosourcemap */` 注释。
