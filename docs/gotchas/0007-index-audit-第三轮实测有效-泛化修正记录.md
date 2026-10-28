---
status: deprecated
verified-at: d2db2c7
created: 2026-10-28
---

# index/audit 第三轮实测有效 + 泛化修正记录

第三轮实测（dida365-agent-mcp + dify-dsl-pipe）验证：

- index 纯派生顺畅：17 行、只放指针、与已有 README 边界处理得当。
- audit 真发现真问题且克制：dida 测出日志"21 V2 tools"实际 25 个；dify-pipe 测出端点描述与代码不符、版本号三处漂移。测试者都遵守"不夸大""有限度声明"。
- 准则1 交付物形态判断正确：区分"项目交付物（TS代码）vs 处理对象（Dify DSL）"，未混淆。

据实测做的泛化修改：index 骨架的操作约定兜底（AGENTS.md→CLAUDE.md→README，都没有则删行）、行数改"目标 20-30 上限 60"；audit 新增"版本漂移""待验证外部假设"两类、补单跑 index 无 audit、补输出时序。

2026-06 实测。

[过期] 2026-10-28 deprecated：index 与 audit 的生成流程已删除。见 ADR-0026。
