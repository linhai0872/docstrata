---
status: accepted
aliases: [D9]
verified-at: d2db2c7
created: 2026-10-28
---

# knowledge 层只整理已有材料，不编造业务规则

knowledge 只整理已有材料，不从零编造业务规则。

用户把原始材料放 `docs/knowledge/raw/`（任意格式）或在 `sources.yaml` 列 URL。工具扫描后生成结构化 `knowledge.md`：每份材料的摘要、关键规则提炼、标签分类、原文件链接。原始文件不动。其他层引用 knowledge.md 摘要，无需重读原始文件。
