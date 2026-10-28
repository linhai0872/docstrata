---
status: superseded
superseded-by: ADR-0027
aliases: [D1]
verified-at: d2db2c7
created: 2026-10-28
---

# 一个 skill 承载多个子命令，共享同一套生成逻辑

一个 skill、多个子命令，共享同一套"探索→评估缺口→grill→生成"逻辑。避免拆成四个 skill 重复维护。

用 SKILL.md 路由表分派，各层契约放 references/ 渐进加载。后续随 D13/D14/D20/D24 扩展子命令，一 skill 多子命令的结构不变。
