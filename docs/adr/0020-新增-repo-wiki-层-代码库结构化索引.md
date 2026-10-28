---
status: superseded
superseded-by: ADR-0026
aliases: [D20]
verified-at: d2db2c7
created: 2026-10-28
---

# 新增 repo-wiki 层：代码库结构化索引

新增 `repo-wiki` 层，产出 `docs/repo-wiki.md`。EXPLORE 阶段调用 `scripts/scan-codebase.py` 输出结构化 JSON（目录树、import 关系、模块边界、PageRank、技术栈）。LLM 在 GENERATE 阶段补充语义描述和 Mermaid 架构图。

coding agent 进入项目时最缺的是代码层面的全局认知——架构/模块/数据流。之前只有 wiki（业务语言）和 dev（工程踩坑），没有面向 agent 的代码结构索引。

后果：repo-wiki 与 wiki 平行（互不依赖），同属 Semantic 层但视角不同：wiki 是"系统能做什么"，repo-wiki 是"代码怎么组织的"。CoALA 映射表从四层扩展到五层。

[过期] 生成方式见 ADR-0026：repo-wiki 改为 CLI 零成本生成的薄索引，"脚本 + LLM 补语义"的方式废弃。
