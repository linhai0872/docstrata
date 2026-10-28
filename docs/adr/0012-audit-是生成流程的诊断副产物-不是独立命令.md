---
status: deprecated
aliases: [D12]
verified-at: d2db2c7
created: 2026-10-28
---

# audit 是生成流程的诊断副产物，不是独立命令

生成过程中 source-criticism 本就会发现跨 context（代码/git/文档/规范文件）的冲突、过期、缺口。把这些汇总成流程末尾的一份"信息健康诊断报告"输出给用户：产出的是判断而非文档，零额外命令。

否决独立 `/doc audit`：我们的结果物是文档，再生成一份文档是冗余；audit 的独特价值是"信任评估/事实说明"，适合做副产物。

[过期] 2026-10-28 deprecated：audit 报告随旧生成流程删除，过期与冲突检测由 `docstrata check` 承担。见 ADR-0027。
