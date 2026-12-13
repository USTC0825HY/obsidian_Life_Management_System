# 软件架构

[文档目录](../index.md) · [数据结构](data-structure.md) · [开发指南](development.md)

下面的路径都从 [vault](../../vault/) 算起。Obsidian 从 `.obsidian/plugins/` 加载原生插件。打开日记的阅读视图时，Dataview 也能通过 `dv.view(...)` 加载库根目录里的脚本。两种入口可以读写同一篇日记。

## 一条待办经过哪些文件

在首页把「综合训练」改成阶段完成，再打开当天的日记，看到的还是原来那一行任务。下面的箭头表示加载或调用关系，最后一层表示访问的文件。为方便查找，只画与这条任务相关的路径。

```mermaid
flowchart TD
    H["Home 插件"] --> HD["diary-home/data.js"]
    DV["日记中的 DataviewJS"] --> TV["diary-tasks/view.js"]
    DV --> PV["diary-plan/view.js"]
    C["Calendar 插件"] --> CI["diary-calendar/index.js"]
    HD --> PD["diary-plan/data.js"]
    HD --> CI
    PV --> PR["diary-plan/render.js"]
    PR --> PD
    CI --> PD
    TV --> PD
    PD --> TD1["diary-tasks/data.js"]
    TD1 --> MD["原日期的日记 Markdown"]
    PD --> MD
    PD --> L["diary-shared/task-links.js"]
    HD --> N["diary-shared/note-navigation.js"]
    C --> N
    N --> T["确认后使用模板建页"]
```

- [首页的数据层](../../vault/scripts/diary-home/data.js) 从日程模块取得任务接口与共享配置。卡片可以继承页面筛选、使用自己的条件或查看全部。卡片只决定显示哪些任务。修改历史待办会写回原日期。
- [日历索引](../../vault/scripts/diary-calendar/index.js) 读取任务、日程、反思和随心记，按日期汇总。月历格子只缓存摘要。展开详情后，日程用同一天的任务标识查找关联资料，协议见[数据结构](data-structure.md)。
- [日期导航](../../vault/scripts/diary-shared/note-navigation.js) 先查现有笔记。同日多份候选由用户选择。日、周、季、年缺页时先确认，月记缺页时打开汇总。翻月和查看统计无需建页。

## 其他入口

| 要改的功能 | 先看这里 |
| --- | --- |
| 首页卡片或预设 | [diary-home](../../vault/scripts/diary-home/) 的 `registry.js`、`cards/` 与 `presets.js`。`pages.js` 管理页面，`editor.js` 处理编辑。改初始布局时用新建的预设页验证，已有页面保留原配置 |
| 分类、细分类和课题 | [diary-shared](../../vault/scripts/diary-shared/) 的 `config.js` 和 `tag-ui.js`。在这里核对选项，避免不同入口维护多份分类 |
| 关联资料 | `task-links.js` 管理解析、引用和导入，`task-links-ui.js` 管理选择与编辑 |
| 随心记 | [diary-memo](../../vault/scripts/diary-memo/) 的 `data.js`、`render.js` 供原生工作台和文档版共同使用。文档版入口是 `view.js` |
| 周期复盘 | [diary-period](../../vault/scripts/diary-period/) 处理周期模型、目标与视图，[diary-views](../../vault/scripts/diary-views/) 提供日、周、月、年等汇总视图 |
| 主题切换 | [diary-theme](../../vault/scripts/diary-theme/) 的 `registry.js` 登记配色与装饰，`themes/` 放配色，`assets/` 放本地素材。切换时更新样式，保留工作台输入与日历选中日期 |
| 桌面提醒 | [Reminder 的 main.js](../../vault/.obsidian/plugins/diary-reminder/main.js) 负责定时检查、弹窗和反思写回，可独立打开 |

`plugins-standalone/` 是手动安装用的插件副本。复制到已有库时还要带上对应的脚本、模板和配置，详见[安装依赖](development.md)。
