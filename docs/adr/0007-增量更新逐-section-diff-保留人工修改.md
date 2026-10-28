---
status: superseded
superseded-by: ADR-0029
aliases: [D7]
verified-at: d2db2c7
created: 2026-10-28
---

# 增量更新逐 section diff，保留人工修改

再次触发已存在的层：diff 现有文档与当前上下文，只重写有实质变化的段落，文末记录更新时间与变更摘要。不全量重写。section 骨架固定 = 增量锚点。

[过期] 见 ADR-0029：v3 条目化后，过期检测改为按条目 sources 判定，逐 section diff 的层文件更新方式不再适用。
