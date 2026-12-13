# 在已有仓库里使用寰宇

[文档目录](../index.md) · [插件依赖表](../PLUGINS.md) · [数据与隐私](../data-and-privacy.md)

先决定要保留哪些入口。只想体验一次，直接在原库之外打开解压后的 `vault`。想沿用已有笔记和设置，请先在原库的副本上走一遍下面的步骤。

## 先为原库留一份可恢复的副本

1. 让各设备完成同步，关闭正在编辑的文件。备份整个库，包括隐藏的 `.obsidian`、附件和自定义脚本。另取一份副本用来试迁移。
2. 在副本中启用插件前，先确保它不会连回常用库的同步目标。不要让测试写入传到其他设备。
3. 记下当前日记目录、日期格式、模板位置、周记命名和常用快捷键。若日记在其他位置，先决定今后从哪个入口创建新笔记。
4. 把下载包另行解压。下文的路径都从库根开始。例如从下载包复制 `vault/scripts/`，在目标库应得到 `scripts/`，避免多出一层 `vault/`。

## 只加入首页

1. 在副本的 `.obsidian/plugins/hy-home/` 中放入[同一版本的 Home 文件](../../plugins-standalone/hy-home/README.md)，即 `manifest.json`、`main.js`、`styles.css` 和 `resources.json`。保留原有 `data.json`。首次加入时也无需复制体验版的启动偏好。
2. 确认代码可信后，启用 Here·Yonder Home，运行「检查与补齐」。先看目录和设置差异，再选择缺失项。
3. 「选择缺失目录与配置」和「选择缺失的运行资源」分开操作。逐项核对目标位置，脚本和动态模板可以执行代码。确认来源与版本后，再点「确认创建」。
4. 查看已创建、跳过和失败的数量，重新检查一次。已有同名文件、损坏的配置和其他位置的笔记都需要手动核对。不要用重新生成的默认设置覆盖原文件。

检查工具只补标准位置中缺少的资源。若原来把每日笔记放在其他目录，单独改核心日记路径不能让所有看板都识别它。先在副本里试用一篇笔记，检查日历、首页和日记看板是否指向同一文件，再决定如何处理旧记录。

## 合并完整系统或升级

推荐从空白版选取所需文件。使用体验版作参考时，跳过日期示例、周期页、训练计划、随心记月流和示例附件。

| 内容 | 怎样处理 |
| --- | --- |
| [共享脚本](../../vault/scripts/) | 同一版本的插件和脚本一起核对。已有改动先比较差异，避免混用两版解析和渲染脚本。 |
| [模板](../../vault/模板/) | 七套运行模板放到库根 `模板/`。同名模板逐段合并，保留个人字段及 `diary_layout: plan-v2`、待办数据区和日程表。 |
| 笔记入口 | 按需复制[日记中心](../../vault/日记/00_日记中心.md)、[工作台笔记](../../vault/00_Inbox_收集箱/个人随记/00_随心记工作台.md)和随包使用指南。保留相对位置。 |
| [分类与模块配置](../../vault/日记/配置/diary-config.json) | 核对 `taskDomains`、`workProjects`、`memoPresetTags`、`promoteTargets` 和 `customModules`。逐项合并并保留自己的 ID，见[配置说明](../customization/configuration.md)。 |
| 插件与外观 | 按需合并 `.obsidian/plugins/`、`themes/` 和 `snippets/`。保留旧插件的 `data.json`、快捷键、窗口布局和个人同步设置。 |
| 创建入口 | 按[核心日记设置](installation.md)和[周记命名](../PLUGINS.md)核对目录。若原库同时用了多个日历，先用其中一个入口建页，再检查其余入口能否找到它。 |

以前安装过随心记或日记提醒的用户，可以继续使用 `quick-memo` 和 `diary-reminder` 目录。现在插件列表里的显示名分别为 Here·Yonder Memo 和 Here·Yonder Reminder。原有快捷键和设置仍按插件 ID 查找。

## 只需要某个插件时

以下是要一并核对的文件。手动组合不同版本前，请先在副本中测试各个入口。完整日记、周期看板和文档版随心记还需启用 Dataview 及两个 JavaScript 查询选项。

| 安装说明 | 最低 Obsidian 版本 | 与插件目录一起核对 |
| --- | --- | --- |
| [Home](../../plugins-standalone/hy-home/README.md) | 1.8.7 | 同版离线清单及上面的「检查与补齐」结果。 |
| [Theme](../../plugins-standalone/hy-theme/README.md) | 1.8.7 | `scripts/diary-theme/` 下的脚本、配色和装饰，另有 [qingci-ink.css](../../vault/.obsidian/snippets/qingci-ink.css) 中的竹叶与手机样式。 |
| [Calendar](../../plugins-standalone/hy-calendar/README.md) | 1.7.2 | 从 `scripts/` 复制整个 `diary-calendar/`，以及 `diary-shared/` 中的 `config.js`、`note-navigation.js` 和 `task-links.js`。再分别复制 `diary-plan/`、`diary-tasks/`、`diary-memo/` 下的 `data.js` 和 `diary-period/model.js`。保留原目录结构、日记和周季年模板，以及共享配置。 |
| [Memo](../../plugins-standalone/quick-memo/README.md) | 1.4.0 | `scripts/diary-memo/`、`scripts/diary-shared/`、随心记卡片模板、作品孵化模板和共享配置。文档版另需工作台笔记。 |
| [Reminder](../../plugins-standalone/diary-reminder/README.md) | 桌面 1.4.0 | 日记目录和模板。要从弹窗写回反思，保留二级标题 `## 反思`。使用周期提醒时带上对应模板。 |

## 在副本中验收

- 用一个测试日期添加待办，关联一篇测试笔记，切换状态后重开原日记。检查只多了一条任务，资料可以打开。
- 在日历运行「检查日历依赖」，试一次日期导航。遇到同日多份文件，先查两份记录的内容，保留原件。
- 写一条测试随心记，核对月流只新增一条。归类升格后，从新笔记返回来源。
- 重新打开库，检查首页、收藏配色、快捷键和旧笔记。确认这些操作符合预期，再把验证过的更改逐项应用到常用库。

出现异常时先暂停迁移。保留新写的记录和原始备份，在另一份副本中对照[故障排查](../troubleshooting.md)，避免用旧备份直接覆盖后来写入的内容。
