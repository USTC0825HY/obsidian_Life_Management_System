# Here·Yonder Theme

在命令面板中运行「打开主题中心」，或点侧栏的调色板。选一张卡片，仓库和日记工作台会一起换色。内置 11 套主题，明暗跟随当前设备的 Obsidian。

## 安装到已有仓库

Here·Yonder Theme 1.0.0 需要 Obsidian 1.8.7 或更新版本，支持桌面和手机。请先在仓库副本中试用，确认信任代码后再启用插件。

「地月之间」沿用原有配色键。要看北斗星图，请启用同一版本的 Here·Yonder Home 和主题中心，在调色板中选「地月之间」，打开日常页。手机使用简化星图。升级时同步更新 Home 脚本、主题资源和青瓷样式片段。

1. 把本目录中的 `manifest.json`、`main.js` 和 `styles.css` 放到 `.obsidian/plugins/hy-theme/`。首次安装可以一并复制 `data.json`。升级时保留原有配置，以免丢失收藏和自定义主题。
2. 把 [主题脚本和资源](../../vault/scripts/diary-theme/) 整个目录放到仓库根目录的 `scripts/diary-theme/`。保留五个脚本、`themes/` 下的配色和 `assets/` 下的装饰文件。插件需要从这个固定位置加载它们。
3. 将 [qingci-ink.css](../../vault/.obsidian/snippets/qingci-ink.css) 放到 `.obsidian/snippets/`，在「设置 → 外观 → CSS 代码片段」中启用，以使用青瓷墨竹底图与手机布局。使用日记看板时也请更新同目录里的 [diary-dashboard-v2.css](../../vault/.obsidian/snippets/diary-dashboard-v2.css)。
4. 重新加载 Obsidian，在「设置 → 第三方插件」启用 Here·Yonder Theme。运行「打开主题中心」，选一套配色，再用「检查主题兼容性」确认资源齐全。

换色本身不依赖 Dataview。若要用示例日记和动态看板，请按 [插件安装说明](../../docs/PLUGINS.md) 配置。已有 Here·Yonder Calendar 用户可在日历外观中选择「跟随 Here·Yonder」，将明暗设为自动。选定青瓷墨竹时，日历会保留自己的配色。

## 常用操作

- **只想让手机换色**。在主题中心勾选「仅本机」，再选主题。想重新跟随仓库，可运行「恢复仓库配色」。收藏和自定义主题仍随插件配置保存。
- **阅读时想关掉底图**。运行「切换纯色模式」，也可以在插件设置中分别调整侧栏、正文和日历的装饰。运行「恢复青瓷墨竹」可以回到初始配色。
- **制作自己的主题**。从卡片菜单复制现有主题，预览浅色和深色下的正文、链接和按钮。确认文字可读后，点「保存并使用」。
- **分享配色**。用「导出主题」复制 JSON，或另存到仓库内的 `HY Theme Exports/`。接收方点「导入主题」，预览后再保存。只需分享这份 JSON。

如果看不到主题卡片，先核对脚本目录的层级。若只有部分装饰缺失，检查对应的 SVG 文件以及青瓷代码片段是否启用。停用 Here·Yonder Theme 可以恢复原来的外观，不会改写笔记正文。
