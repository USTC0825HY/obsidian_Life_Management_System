# 下载与安装

[文档目录](../index.md) · [首次使用](first-use.md) · [已有库迁移](migration.md)

第一次试用，建议选体验版，解压到原有笔记库之外。两份下载都可以单独打开，不必先把文件复制进常用库。

| v1.0.1 下载 | 打开后能看到什么 |
| --- | --- |
| [示例体验版 · Demo](https://github.com/USTC0825HY/obsidian_Life_Management_System/releases/download/v1.0.1/Here-and-Yonder-Demo-v1.0.1.zip) | 有 2026 年 12 月的示例记录，可以点开综合训练的计划、对照日程、读随心记和周记。 |
| [空白起步版 · Clean](https://github.com/USTC0825HY/obsidian_Life_Management_System/releases/download/v1.0.1/Here-and-Yonder-Clean-v1.0.1.zip) | 保留首页、插件、模板和默认配置。没有示例日记、训练计划和随心记，适合从今天开始写。 |

如果已拿到 ZIP，直接从下一步开始。GitHub 的源代码归档和这里的两个下载入口用途不同，选版本时认准文件名里的 `Demo` 或 `Clean`。

## 打开正确的文件夹

1. 安装或更新 Obsidian。要用齐桌面版的五款插件，请使用 **Obsidian 1.8.7 或以上版本**。
2. 将 ZIP 完整解压。在解压目录中找到与 `README.md` 同级的 **`vault`**。复制文件时保留隐藏目录 `.obsidian`。
3. 在 Obsidian 的仓库切换器中选择「打开本地仓库」，选中 `vault`。成功后，文件列表顶层能看到 `日记`、`模板` 和 `scripts`。如果先看到 `docs` 和 `plugins-standalone`，请重新选择下一层的 `vault`。
4. 先核对来源和随附的脚本。社区插件和 JavaScript 查询可以访问库内文件，确认信任后再允许运行。到「设置 → 第三方插件」检查启用状态。
5. 点击功能区的房子，或在命令面板运行「打开寰宇首页」。先在这里看页面、试着切换到「运动」。只浏览不会创建今日日记。

手机上也需保留完整的 `vault` 目录和 `.obsidian`。按设备允许的方式把文件夹放入 Obsidian 可访问的位置，再打开该库。手机端跳过日记提醒。手机布局的演示使用桌面移动模式，具体设备的验证范围见[兼容性说明](../compatibility.md)。

## 按需要启用插件

| 想先做的事 | 需要启用或安装的内容 |
| --- | --- |
| 编辑首页、添加待办、查看当日安排 | 随包的 Here·Yonder Home |
| 看月历、按日期打开日记与周期笔记 | 随包的 Here·Yonder Calendar |
| 用羽毛笔记录想法，追记和整理素材 | 随包的 Here·Yonder Memo |
| 切换整库配色 | 随包的 Here·Yonder Theme |
| 设置提醒、在弹窗中写反思 | 随包的 Here·Yonder Reminder，仅桌面端 |
| 调整手机字号和竹影 | 随包的 Style Settings，配合 `qingci-ink` 样式片段 |
| 打开完整日记看板、原日记中心、周期视图和文档版随心记 | 另行安装 Dataview 并启用下述两个开关 |

### 打开完整日记看板

解压后能看到 Dataview、QuickAdd 和 Templater 的文件夹，里面只有设置。要看完整日记，先从社区插件市场安装 Dataview。QuickAdd 和 Templater 可以等用到时再装。

1. 在「设置 → 第三方插件」中进入社区插件市场，搜索 **Dataview**，安装并启用。
2. 进入「设置 → Dataview」，打开 `Enable JavaScript Queries` 和 `Enable Inline JavaScript Queries`。保留默认包中关闭自动刷新的设置。
3. 体验版打开 `日记/日记/2026-12-08.md`，切到阅读视图。空白版可在[首次使用](first-use.md)时创建自己的第一篇日记。能看到待办列表和上午、下午、晚上的日程，就可以继续使用。
4. 如果还看到代码，按[看板排障](../troubleshooting.md)核对插件和目录。

### 对齐其他入口

如果习惯从 Obsidian 自带的「打开今日日记」进入，先在「设置 → 核心插件」启用「日记」，核对三项设置。

| 核心日记设置 | 值 |
| --- | --- |
| 日期格式 | `YYYY-MM-DD` |
| 新建日记的存放位置 | `日记/日记` |
| 模板文件位置 | `模板/日记模板.md` |

- 使用核心「模板」或 Templater 时，将模板目录设为 `模板`。避免对已由日历套用模板的文件再次自动插入模板。
- 想用 `Ctrl + Alt + M` 打开文档版随心记，再安装 QuickAdd。直接用羽毛笔打开原生工作台可以跳过这一步。
- 社区插件 Calendar 可选。如果同时使用 Calendar 或 Periodic Notes，请对照[周记设置](../PLUGINS.md)检查每周起始日、周号和目录。

## 换成演示图的颜色

两版下载默认使用青瓷墨竹。在「设置 → 外观」选择深色，再点调色板，选「地月之间」。若日历仍保留原配色，在 Here·Yonder Calendar 设置中将配色改为「跟随 Here·Yonder」，明暗模式选择「跟随 Obsidian」。

接下来可以[试一次日常记录](first-use.md)，或先读[数据保存和备份](../data-and-privacy.md)。
