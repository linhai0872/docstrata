---
status: superseded
superseded-by: ADR-0032
aliases: [D24]
verified-at: d2db2c7
created: 2026-10-28
---

# 新增 update 子命令：变更驱动的增量刷新

新增 `update` 横切操作：检测项目变更 → 映射受影响的层 → 报告 → 确认后批量刷新。支持 `--auto`（跳过确认）和 `--dry-run`（只报告）。

v2 的 Context Triggers（D21）解决了"开发后新认知该往哪写"的指引问题，但缺少"写完之后哪些层需要同步"的主动检测。`all` 是暴力全刷，不区分哪些层受影响。workflow 的"结尾自驱"需要一个变更感知的增量刷新机制。

延后"全自动 git hook 每次 commit 触发"：LLM 生成有 token 成本，每次 commit 都跑不现实。`update --auto` 预留了这个路径。
