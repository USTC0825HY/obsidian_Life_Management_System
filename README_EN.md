[![Here & Yonder · 寰宇 — A journal for today, with room for what comes next](docs/images/here-yonder-cover.png)](docs/images/here-yonder-cover.png)

# Here & Yonder · 寰宇

[简体中文](README.md) · The app interface, templates and handbook are in Chinese.

Here & Yonder is the Obsidian vault I use to plan my day, keep a journal and collect ideas for writing. It’s open source, and the notes stay on your device as Markdown files.

[`v1.0.1`](https://github.com/USTC0825HY/obsidian_Life_Management_System/releases/tag/v1.0.1)　`Obsidian 1.8.7+`

**[Try the demo vault](https://github.com/USTC0825HY/obsidian_Life_Management_System/releases/download/v1.0.1/Here-and-Yonder-Demo-v1.0.1.zip)** · **[Start with an empty vault](https://github.com/USTC0825HY/obsidian_Life_Management_System/releases/download/v1.0.1/Here-and-Yonder-Clean-v1.0.1.zip)** · [Setup](#getting-started) · [Handbook in Chinese](docs/index.md)

Both downloads contain the same tools. The demo adds fictional entries to explore. Unzip either one and open the `vault` folder inside it in Obsidian.

[![The Daily dashboard in the dark version of Between Earth and Moon, showing tasks, a linked training plan and a calendar](docs/images/home-daily.png)](docs/images/home-daily.png)

## A quick tour

In the demo, choose **训练示例** (training example), then **运动** (exercise). Open the training plan next to the task. The link at the bottom takes you to that day's journal. Return to Home to review the week or collect writing ideas. The full journal view requires [Dataview setup](docs/getting-started/installation.md).

The clips show the previous header. The steps are unchanged.

![From Home to a workout plan, the daily schedule, a weekly review and the writing dashboard](docs/demos/overview.gif)

[Follow the demo step by step](docs/getting-started/first-use.md) · [Dashboards](#make-home-your-own) · [Themes](#eleven-themes) · [Help](#common-questions)

## Why I built it

I used to jot down work and exercise plans on paper or just try to remember them. If I checked off one task out of three, the two empty boxes looked alike. A few days later, I couldn’t remember which job I’d started and which one I’d called off.

I added two more task states, **partial** and **skipped**. I also split the schedule into two columns so I could keep the morning's plan on the left and write what happened on the right.

## Make Home your own

The Daily and Exercise dashboards can show the same workout. Change its status in either place and the original note is updated.

To put the calendar first on the Exercise page, click the pencil, add **迷你日历** (mini calendar), open its **⋯** menu and move it to the top. Select `12/12` for full width and save.

![Adding a mini calendar to Exercise, moving it to the top and saving a full-width layout](docs/demos/customize-home.gif)

Pick the pages you want at setup. All six layouts are editable.

| Page | What you can keep together |
| --- | --- |
| [Daily · 日常](docs/user-guide/home.md) | Today's tasks, unfinished items from earlier days, schedules and a calendar |
| [Work · 工作](docs/images/home-work.png) | Project tasks, follow-ups and reference files |
| [Exercise · 运动](docs/images/home-sport.png) | Training plans, sessions logged and time spent exercising |
| [Reading · 阅读](docs/images/home-reading.png) | Notes, reading plans and short reflections |
| [Writing · 创作](docs/images/home-writing.png) | Ideas, research material and links to drafts |
| [Review · 复盘](docs/images/home-review.png) | Task progress, days with entries and goals |

Duplicate Work to make a page for a course. Filter cards by category, tag or project. There are 18 card types and you can use any of them more than once. Phones can have their own card order, visibility and start page. Removing a card leaves the notes intact.

[Layout guide](docs/customization/dashboard.md) · [Cards and filters](docs/customization/cards.md) · [Categories and projects](docs/customization/configuration.md)

## Keep the plan and the outcome

Suppose tomorrow's workout includes cardio and strength training. Add an Exercise task, link the training plan and click **+晚** to schedule it for the evening. Use **→实** next to the plan to log what you did. Both entries link to the same file.

![Linking a training plan to an exercise task, scheduling it and logging the actual session](docs/demos/task-to-schedule.gif)

Only finished the cardio? Write that in the right column and mark the task partial. At the end of the week you can still see both the plan and the outcome.

| Open | Partial | Done | Skipped |
| --- | --- | --- | --- |
| `[ ]` | `[/]` | `[x]` | `[-]` |

[Tasks, attachments and schedules](docs/user-guide/tasks-and-schedule.md) · [Work and exercise logs](docs/user-guide/life-records.md)

## Turn short notes into a draft

Click the feather to jot down a thought. Add to the same entry later, or turn it into a separate note with **归类升格**.

![Selecting two ideas in Memo, naming a draft and opening it with links to the source entries](docs/demos/memo-to-draft.gif)

In the demo I select **整理成文章**, pick two entries about reading and give the draft a title. The new note contains both excerpts and a link back to each original. I write the article in the space above them.

[Memo walkthrough](docs/user-guide/memo-and-writing.md) · [Sample draft](docs/images/article-draft.png)

## Look back at the week

When I see a partly finished workout in the weekly note, I can go back to Wednesday’s journal to see which exercises I missed. A partial task counts toward the total. Only finished tasks count as done. Skipped tasks are listed separately.

```mermaid
flowchart LR
  A[Goals] --> B[Daily plan] --> C[Activity] --> D[Journal]
  D --> E[Review] --> A
  D --> F[Short notes] --> G[Notes or drafts]
```

Click a week number in Calendar to open that week's note. Calendar asks before creating missing daily, weekly, quarterly or yearly notes. It can open existing monthly notes and show a summary if the monthly note is missing.

[Calendar](docs/user-guide/calendar.md) · [Reviews](docs/user-guide/review.md) · [Weekly note](docs/images/weekly-review.png)

## Eleven themes

Both vaults open in Qingci. To get the night sky shown above, switch Obsidian to dark mode, click the palette and choose **地月之间** (Between Earth and Moon). On the Daily page, look for the Big Dipper on the left and the Moon above Earth on the right. The phone layout drops the star trails to give the title more room. The Memo screenshots use Midnight.

| Qingci · light | Between Earth and Moon · dark |
| --- | --- |
| [![Qingci in light mode](docs/images/theme-qingci-light.png)](docs/images/theme-qingci-light.png) | [![Between Earth and Moon in dark mode](docs/images/theme-satellite-dark.png)](docs/images/theme-satellite-dark.png) |
| Wisteria · light | Midnight · dark |
| [![Wisteria in light mode](docs/images/theme-wisteria-light.png)](docs/images/theme-wisteria-light.png) | [![Midnight in dark mode](docs/images/theme-midnight-dark.png)](docs/images/theme-midnight-dark.png) |

[See all 22 light and dark previews and customize a theme](docs/user-guide/themes.md)

## Getting started

1. Use Obsidian 1.8.7 or later for the full desktop setup. Extract one of the two ZIP files above to a separate folder. Keep the hidden `.obsidian` folder.
2. Choose **Open folder as vault** and select the inner `vault` folder. Review the bundled code before trusting it and enabling community plugins. Choose **快速开始** (quick start) for the default pages or **自定义设置** to select your own.
3. Add a task in Home. For the full daily dashboard, original journal hub and period views, install and enable Dataview and turn on JavaScript queries. [Detailed setup](docs/getting-started/installation.md)

If you already keep a vault, back it up first. Try the project in a separate copy, then merge the scripts, templates and plugins you need. Preserve your own settings. [Migration notes](docs/getting-started/migration.md)

## Five plugins, one set of notes

All five plugins ship in the ZIPs. They are not currently listed in the Obsidian community catalog. For an existing vault, follow the [manual installation steps](docs/PLUGINS.md), including the shared scripts each plugin needs.

| Plugin | Role | Platform |
| --- | --- | --- |
| [Here·Yonder Home](docs/user-guide/home.md) | Dashboards, task entry and setup checks | Desktop and mobile |
| [Here·Yonder Calendar](docs/user-guide/calendar.md) | Date navigation and daily summaries | Desktop and mobile |
| [Here·Yonder Memo](docs/user-guide/memo-and-writing.md) | Short notes, follow-ups and drafts | Desktop and mobile |
| [Here·Yonder Theme](docs/user-guide/themes.md) | Vault colors, decorations and custom themes | Desktop and mobile |
| [Here·Yonder Reminder](docs/user-guide/reminder.md) | Scheduled prompts and journal check-ins | Desktop only |

Home and the journal read the same Markdown files. Your notes remain readable in a text editor with the plugins disabled. Back up attachments and configuration files too. Some device preferences stay in local storage.

[Dependencies](docs/PLUGINS.md) · [Data and privacy](docs/data-and-privacy.md) · [File structure](docs/developer/data-structure.md)

## Common questions

**Can I just use Home?** Yes. The native dashboard works without Dataview. The ZIPs include settings for Dataview, QuickAdd and Templater. Install the plugins separately for the features you want.

**What works on mobile?** Home, Calendar, Memo and Theme have mobile views. Reminder runs on desktop only. The phone screenshots come from a desktop simulation. Testing on Android and iOS devices is still pending. You’ll need to set up sync separately.

**Why is the finance view empty?** Neither download includes personal statements or a full import tool.

[FAQ](docs/faq.md) · [Troubleshooting](docs/troubleshooting.md) · [Compatibility](docs/compatibility.md) · [Commands](docs/getting-started/first-use.md)

## Development and contributions

Trace a task across views in the [architecture guide](docs/developer/architecture.md). Run the [public checks](docs/developer/testing.md) in a separate copy. To report a problem, include steps and a redacted screenshot in [Issues](https://github.com/USTC0825HY/obsidian_Life_Management_System/issues).

[Contributing](CONTRIBUTING.md) · [Pull requests](https://github.com/USTC0825HY/obsidian_Life_Management_System/pulls) · [Changelog](CHANGELOG.md) · [Documentation](docs/index.md)

## License and credits

The original work is [MIT licensed](LICENSE). AnuPpuccin and Style Settings retain their [GPL v3](docs/licenses/GPL-3.0.txt) terms. The Floating Status Bar section in the theme carries [AGPL v3](docs/licenses/AGPL-3.0.txt) terms. [Credits, source links and distribution notes](docs/developer/development.md)

---

*Here is today. Yonder is where you’d like to go.*
