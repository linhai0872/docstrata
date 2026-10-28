---
status: accepted
amended-by: [ADR-0013]
aliases: [D4]
verified-at: d2db2c7
created: 2026-10-28
---

# grill 动态提问：契约维度稳定，问题临场算

每层声明一份 completeness contract（稳定的信息维度），具体问什么由"契约维度 − 已探索信息 = 缺口"临场算出。不用固定必问清单：场景灵活，契约稳定。

各层 completeness contract：

- PRD：定位 · 目标用户 · 价值主张与优先级原则 · 功能范围 · 非目标 · roadmap
- Wiki：系统存在的理由 · 目标用户 · 核心能力边界 · 关键概念 · 如何上手
- Requirements：原始需求意图 · 共识约定 · 开发计划 · 关键取舍
- Knowledge：原始材料来源 · 业务规则提炼 · 分类索引
- Dev：需求→实现的推导链 · 实践得出的事实 · 已验证/已否定的方案
