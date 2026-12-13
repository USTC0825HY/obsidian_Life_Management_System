# 兼容性与验证范围

[文档目录](index.md) · [插件安装](PLUGINS.md) · [测试方法](developer/testing.md)

使用整套功能建议从 **Obsidian 1.8.7** 起。下表列的是插件清单声明的最低版本。若只装其中一款，可按对应行核对。版本号说明加载要求，实际验证范围见下文。

| 插件 | 最低 Obsidian 版本 | 桌面 | 手机 |
| --- | --- | --- | --- |
| [Home](../vault/.obsidian/plugins/hy-home/manifest.json) | 1.8.7 | 可用 | 可启用，支持本机排序和显隐 |
| [Theme](../vault/.obsidian/plugins/hy-theme/manifest.json) | 1.8.7 | 可用 | 可启用，支持本机配色 |
| [Calendar](../vault/.obsidian/plugins/hy-calendar/manifest.json) | 1.7.2 | 可用 | 可启用，点日期先看摘要 |
| [Memo](../vault/.obsidian/plugins/quick-memo/manifest.json) | 1.4.0 | 可用 | 可启用，支持快速记录 |
| [Reminder](../vault/.obsidian/plugins/diary-reminder/manifest.json) | 1.4.0 | 需保持 Obsidian 运行 | 不支持 |

## 已经验证了什么

| 环境 | 验证范围 |
| --- | --- |
| Windows 桌面 | 公开截图来自 Obsidian 1.15.1。可对照截图检查页面和操作 |
| 手机布局模拟 | 桌面版 Obsidian 模拟移动界面。首页有 390px 布局示例，主题中心检查过 320、360、390 和 430px 宽度 |
| Android 与 iOS | 尚未完成真机验收。软键盘、文件选择、后台恢复和同步后的刷新仍需在设备上检查 |
| macOS 与 Linux | 尚无完整的逐项实机验收记录 |
| 自动化 | v1.0.0 两个发行包各通过七套公开测试。测试覆盖脚本逻辑，触控、通知和文件权限需要另验 |

## 接下来值得试什么

在自己的设备上试试第一次开库、手机键盘挡住输入框时的操作、重新打开后的卡片顺序，以及同步后日程里的附件能否找到。记录问题时请附设备、版本和能复现的最短步骤，使用虚构记录。

## 常见差异

**首页能用，打开日记却看到代码。** 原生入口能直接读取配套脚本。日记看板、周期视图和文档版随心记依赖 Dataview。发行包为 Dataview、QuickAdd 和 Templater 提供配置，需要时另行安装插件程序。启用脚本执行前请先确认来源可信。

**手机和电脑想用不同的字号。** 公开库桌面字号默认 15px。启用 `qingci-ink.css` 和 Style Settings 后，手机正文、界面字号可以分别调节，默认均为 16px。字体缺失时使用设备本地字体。11 套主题的明暗跟随当前设备，日历可以单独选配色。

**关机或休眠时没有提醒。** 公开包未附 Windows 外部守护脚本。使用 Reminder 时请保持桌面应用运行，检查系统通知权限、免打扰和错过提醒后的补查时限。
