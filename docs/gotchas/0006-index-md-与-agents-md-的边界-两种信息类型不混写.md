---
status: accepted
verified-at: d2db2c7
created: 2026-10-28
---

# INDEX.md 与 AGENTS.md 的边界：两种信息类型不混写

AGENTS.md 是事实标准（AAIF 治理），但它的定位是"怎么干活"的操作契约，且实证 ≤150 行、过长反降低 agent 成功率（arXiv:2602.11988）。

INDEX.md 是"知识在哪"的导航——不塞进 AGENTS.md，两者信息类型不同。本工具只生成 INDEX.md，不碰 AGENTS.md，更不生成运行时动态 memory：边界清晰，避免越界（D11）。

2026-06 实测。
