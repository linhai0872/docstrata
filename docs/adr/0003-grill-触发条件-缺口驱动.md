---
status: accepted
aliases: [D3]
verified-at: d2db2c7
created: 2026-10-28
---

# grill 触发条件：缺口驱动

先探索、后提问。工具先自动探索上下文（读文件/现有文档/代码），把信息映射到每层的 completeness contract（信息维度），仅对缺失/低置信维度动态提问。信息够则跳过 grill 直接生成。

默认用 frontier 轮次（每轮问出所有已解锁问题，3-5 轮完成），可配置为一次一个。附 AI 推荐答案。原为一次问一个，D22 改为 frontier 轮次：维度多时逐个提问轮次太多。
