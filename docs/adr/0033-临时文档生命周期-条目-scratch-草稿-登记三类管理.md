---
status: accepted
aliases: [D33]
verified-at: d2db2c7
created: 2026-10-28
---

# 临时文档生命周期：条目 / .scratch 草稿 / 登记三类管理

三类管理：

1. 正式条目由 CLI 管理。
2. 草稿（方案、调研、测试记录）统一放 `.scratch/<主题>/`（gitignore），用 `docstrata promote` 把结论晋升为正式条目（新建 / 佐证 / 细化 / 纠正四种动作），草稿随后删除。
3. 长期非条目文件（ADR 以外的契约、runbook、原始资料、评测数据）须登记类型，登记后自动进 INDEX，未登记的由 CLI 列出；同主题多版本必须标明当前版；数据类不做过期检查。

已堆积的文件用 `docstrata triage` 清理：CLI 列信号，模型给建议，用户批量确认。

盘点 6 个真实项目，层外文档约 250 个：`.scratch/` 已自然成为草稿区；`docs/` 下子目录未进 INDEX、对 agent 隐身；同主题多版本无标记是最大风险。Matt 的 spec 设计为用完即删，阿里 ReMe 用"目录即生命周期"实现草稿升格。

后果：compact 的职责收窄为合并重复或过时条目。
