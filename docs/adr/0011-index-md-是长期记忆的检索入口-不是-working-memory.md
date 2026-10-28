---
status: deprecated
aliases: [D11]
verified-at: d2db2c7
created: 2026-10-28
---

# INDEX.md 是长期记忆的检索入口，不是 Working Memory

`docs/INDEX.md` 是给 coding agent 的文档导航索引：轻量指针指向各层，不复制内容。

CoALA 的 Working Memory 是 agent 运行时的活跃 context 中央枢纽，文档工具不生产它。INDEX.md 优化 agent 检索长期记忆的入口，服务于 working memory 的装填，本身不是那一层。

边界（明确不做）：运行时动态 memory（对话提炼的踩坑/经验）由 agent 运行时自己写，不由本工具生成，避免功能越界。例子见 Anthropic memory tool、Mem0。

与 AGENTS.md 的关系：AGENTS.md 是"怎么干活"的操作契约（命令、约定、红线），定位是精简。实证 ≤150 行，过长反降低 agent 成功率（arXiv:2602.11988）。INDEX.md 是"知识在哪"的导航。两者信息类型不同，不混写。

[过期] 2026-10-28 deprecated：INDEX 改由 CLI 生成。见 ADR-0026。
