---
status: accepted
aliases: [D35]
sources: [src/commands.ts, test/migrate.test.ts]
sources-hash: 37915c50ba8a
verified-at: e98c020
created: 2026-10-28
---

# 老内容转换为 docstrata 格式，不做长期多格式适配

`init` 扫描现有 context 文件，少量（默认 ≤5 个文件且 ≤300 行，可配置）自动转换并给出变更摘要，原文件移入 `docs/archive/`。规模较大时列清单，由用户手动 `docstrata migrate`（模型辅助拆分、CLI 校验），先在一个项目试点。

作者希望工具放进任何已有 context 的项目都能开始管理，但倾向转换到统一格式，而非长期兼容各种外部格式。

否决适配层方案（识别器 + 外置登记表 + 大文件按标题当条目、分级接入）：复杂度高且偏离"统一格式发挥效果"。

后果：新条目一律用 docstrata 格式（决策格式本身兼容 Matt ADR，见 D30）。
