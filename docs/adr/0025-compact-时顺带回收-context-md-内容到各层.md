---
status: superseded
superseded-by: ADR-0030
aliases: [D25]
verified-at: d2db2c7
created: 2026-10-28
---

# compact 时顺带回收 CONTEXT.md 内容到各层

compact 时顺带回收 CONTEXT.md 的内容到 docstrata 各层：

- 术语 → knowledge Glossary
- ADR → dev 层
- 模块描述 → 标记 repo-wiki 需刷新

回收后 CONTEXT.md 本身不删不改。

Matt domain-modeling 维护的 CONTEXT.md 是工作面文件（快照），docstrata 各层是权威源。两者内容会逐渐漂移，需要定期同步。

否决"每次跑 `update` 时自动回收"：CONTEXT.md 变更频率高，每次都回收噪音大。compact 是低频的人工触发操作，适合做这种整理。

后果：compact.md 新增"CONTEXT.md 回收"章节。CONTEXT.md 继续由 Matt skills 维护，docstrata 只读取不写入。
