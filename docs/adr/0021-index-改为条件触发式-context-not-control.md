---
status: deprecated
aliases: [D21]
verified-at: d2db2c7
created: 2026-10-28
---

# INDEX 改为条件触发式：context not control

INDEX.md 的 Context Contract 从"准入/准出强制清单"改为条件触发式指针：根据 agent 当前任务自行判断是否需要读某层，不是每次开工前走一遍流程。

原版"开发前必须读 X、开发后必须写 Y"是控制语言，与 prd 的非目标（"不做行为约束"）矛盾，也与 docstrata 的定位（提供 context，不指挥执行）不一致。

后果：INDEX.md 从"仪式清单"变成"上下文触发器"——agent 遇到特定场景时知道去哪读，新认知知道该写到哪。

[过期] 2026-10-28 deprecated：INDEX 改由 CLI 生成，context 触发改由条目 sources 承担。见 ADR-0029。
