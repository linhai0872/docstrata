---
status: superseded
superseded-by: ADR-0029
aliases: [D6]
verified-at: d2db2c7
created: 2026-10-28
---

# 文档存项目内 docs/，约定固定结构，随 git 走

文档落在项目内 `docs/`，结构固定，随 git 提交。需要分发到别处由用户自行复制。归档冷存放 `docs/archive/`（compact 折叠的时间线/被取代决策）。

[过期] 目录结构见 ADR-0029：v3 条目化后，`docs/adr/`、`docs/gotchas/` 一条一个文件，层文件改为 CLI 生成的索引。
