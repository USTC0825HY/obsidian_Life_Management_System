# 公开测试与界面检查

[文档目录](../index.md) · [开发指南](development.md) · [发布核对](release.md)

## 跑完七套测试

在项目根目录打开终端，使用 **Node.js 22**。脚本只用内置模块。若当前目录已经是 `vault/`，跳过第一行。

```sh
cd vault
node scripts/_verify/verify_memo_v1.mjs
node scripts/_verify/verify_v25.mjs
node scripts/_verify/verify_calendar_v1.mjs
node scripts/_verify/verify_theme_v1.mjs
node scripts/_verify/verify_task_links_v1.mjs
node scripts/_verify/verify_home_setup_v1.mjs
node scripts/_verify/verify_home_v1.mjs
```

请逐条查看结果，七次退出码都应为 `0`。批量粘贴时，终端最后一次退出码只代表最后一条命令。遇到文件找不到的错误，先检查当前目录下能否直接看到 `scripts/` 和隐藏目录 `.obsidian/`。

## 哪些操作还要手动试

[自动化测试](../../vault/scripts/_verify/)用虚构数据和模拟接口检查逻辑。要检查实际显示、触控和输入能否保留，请用 Obsidian 打开独立副本，按改动范围选下面的操作。

| 对应脚本 | 实际操作与预期 |
| --- | --- |
| `verify_home_setup_v1` | 不装 Dataview，先启动 Home。在测试副本中准备一个缺失项，运行「检查与补齐」，只选这一项。再次检查应不再提示缺失，原有配置不变 |
| `verify_home_v1` | 复制工作页，改卡片标题和宽度，分别试取消、保存、重开。调整本机顺序后确认共享页面内容未变 |
| `verify_v25` | 查看早、中、晚三段计划与实际，输入多行文字并保存。阅读视图核对换行，源码核对四态和占位行 |
| `verify_task_links_v1` | 在体验版打开 `2026-12-09`，从待办和晚间日程分别打开训练计划。改关联显示名后，日程应显示新名称并保留原文 |
| `verify_calendar_v1` | 切到 2027 年 1 月 1 日，检查周号归入 `2026-W53`。取消建页后日期目录不应多出文件 |
| `verify_memo_v1` | 先在原生随心记中追记，再用安装了 Dataview 的文档工作台核对。整理成文章后打开来源链接，确认原记录保留 |
| `verify_theme_v1` | 输入一段未保存的追记，切换主题及明暗，检查文字、日历日期和按钮位置。关闭主题后检查原有界面能否使用 |

调试时记录操作系统、Obsidian 和插件版本、实际运行过的命令与失败位置。手机要注明是真机还是桌面模拟。提交日志和截图前请看[隐私清单](../data-and-privacy.md)。
