---
status: accepted
verified-at: d2db2c7
created: 2026-10-28
---

# 拿框架术语贴标签前回原文核对：CoALA Working Memory 概念误用

设计 INDEX.md 时一度把它称作"Working Memory 层"。核查 CoALA 原文（§4.1）后否定：Working Memory 是 agent 运行时的活跃 context 枢纽，不是静态文件。

知识从长期记忆 retrieved into working memory。

更正：文档对应长期记忆（episodic/semantic/procedural），INDEX 是检索入口，服务于 working memory 的装填，本身不是那一层（D11）。

教训：拿框架术语给自己的设计贴标签前，回原文核对定义，别用类比凑等号。
