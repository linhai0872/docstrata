---
status: accepted
aliases: [D28]
verified-at: d2db2c7
created: 2026-10-28
---

# 平台：Claude Code 优先，CLI 保持平台无关

hooks 与可视化先只做 Claude Code；CLI 内核不绑平台，后续为 Codex/Cursor 等补适配层。

hooks/plugin 能力 Claude Code 最成熟，作者主力使用 Claude Code；作者预计后续需要多平台。

后果：Constraints 中"跨 agent 平台同等可用"降级为"基础能力（CLI + skill）跨平台，增强能力 Claude Code 先行"。
