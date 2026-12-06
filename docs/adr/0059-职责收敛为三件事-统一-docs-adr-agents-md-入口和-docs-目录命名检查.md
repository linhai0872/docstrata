---
status: accepted
supersedes: [ADR-0026, ADR-0029, ADR-0033, ADR-0034, ADR-0036, ADR-0052, ADR-0056]
aliases: [ADR-0026, D26, ADR-0029, D29, ADR-0033, D33, ADR-0034, D34, ADR-0036, D36, ADR-0052, ADR-0056]
sources: [src/entries.ts, src/index-gen.ts, src/check.ts]
created: 2026-12-06
---

# 职责收敛为三件事：统一 docs/adr/、AGENTS.md 入口和 docs/ 目录命名检查

docstrata 只做三件事：把代码里看不出来的决策、被否方案、实验数据和坑统一记进 `docs/adr/`，由 `init` 维护 `AGENTS.md` 和 `CLAUDE.md` 入口，以及检查 `docs/` 的目录归类和中文文件名。

否决独立 `docs/gotchas/` 目录、现状文档 `docs/STATUS.md`、可视化 `view` 和草稿 `promote`。新开会话时 agent 可以自行读取仓库了解现状，不必额外维护高频改写的进度文件；把坑并进 `docs/adr/` 可以减少分类犹豫。

2026-12-01 在海关项目副本 4 题对照实验中，给 `AGENTS.md` 加上 3 行读前指引后 4/4 命中旧结论，没有指引时只有 2/4 碰巧搜到，说明入口指引起关键作用。
