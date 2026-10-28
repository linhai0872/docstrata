---
status: accepted
amends: [ADR-0003]
aliases: [D22]
verified-at: d2db2c7
created: 2026-10-28
---

# grill 默认 frontier 轮次，可配置逐个

grill 默认采用 frontier 轮次：每轮问出所有前置条件已满足的问题。可配置为一次一个。

逐个提问在维度多时轮次太多，用户等待成本高。frontier 批量解锁，通常 3-5 轮完成。

后果：D3 更新，frontier 为默认；用户可在 CLAUDE.md/AGENTS.md 声明 `grill-style: one-at-a-time` 退回逐个模式。
