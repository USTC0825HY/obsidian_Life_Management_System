# 更新记录

[项目首页](README.md) · [文档目录](docs/index.md) · [核对下载文件](docs/developer/release.md)

## v1.0.1 · 地月之间 · 2026-12-13

- 重画了「日常」页的星空。左侧是北斗七星和北极星，右侧是地球弧光、卫星和月旁双星。手机保留简化星图。其余首页、文件栏和日历不再重复显示卫星。
- 「卫星·宇宙」更名为「地月之间」。沿用原有配色和收藏。新库默认仍是青瓷墨竹，想看星图可以按[配色说明](docs/user-guide/themes.md)切换。
- 两份 ZIP 都附中英文首页、完整手册和静态操作图。校验值见本版 Release 的 `SHA256SUMS.txt`。

**从 v1.0.0 更新**　先备份已有库，关闭 Obsidian。同步更新 `vault/scripts/diary-home/`、`vault/scripts/diary-theme/`、`vault/.obsidian/snippets/qingci-ink.css`、`hy-home` 和 `hy-theme` 的程序与样式。Home 的 `main.js` 和 `resources.json` 要一起换。保留原来的 `data.json`、工作区和笔记。详见[迁移说明](docs/getting-started/migration.md)。

## v1.0.0 · 2026-12-13

这次发布提供两个独立下载。空白起步版可以直接写自己的记录，示例体验版多了一组虚构日记、训练计划、随心记和周期记录。两版都使用同一套插件、脚本和模板。

- **首页**可从日常、工作、运动、阅读、创作、复盘六套预设开始。18 种卡片能自由组合。原有日记中心仍可打开。
- **待办和日程**共用关联资料。计划与实际分栏记录，按四种状态回看执行情况。
- **日历和随心记**可按日期联动。随心记支持追记、整理成独立笔记和文章草稿。
- **主题和提醒**提供 11 套配色，每套都有浅色和深色。日记提醒仅供桌面端使用。各平台验证情况见[兼容性](docs/compatibility.md)。

### 原始发行附件

版本标签对应提交 `7c8f2d8`。以下值用于核对从 GitHub Releases 下载的原始 ZIP。

| 附件 | SHA-256 |
| --- | --- |
| `Here-and-Yonder-Clean-v1.0.zip` | `575cda608bff5eea1c171ee802243c3bcb8eefa58eac186a2c7c8dbbe1334a07` |
| `Here-and-Yonder-Demo-v1.0.zip` | `4bdcf02b9e4853606b065a3df09c522b4b1d5a446c3057797a85cbbbe50bf6b5` |

已发布的附件保留发布时的文档。之后对首页、手册和演示图的调整，以各自所在版本为准。
