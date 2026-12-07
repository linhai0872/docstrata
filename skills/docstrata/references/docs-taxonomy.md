# 整理 `docs/` 的目录和文件名

文档散放在各处、文件名各不相同时，人和 agent 都很难判断一份文档是什么、现在还有没有用。这份参考说明如何把 `docs/` 下的文档放进固定的子目录，并把给人阅读的文档改成中文文件名。整理之后，`docstrata check` 在每次提交前检查这些规则。

移动、重命名和删除文档之前，都要先得到用户确认。只有用户知道哪些文档还在用，哪些文件名被其他系统引用。

## 规则

`docstrata check` 只检查 `docs/` 下的 `.md` 文件。规则有三条：

1. `docs/` 根目录只放 `docs/INDEX.md`、`docs/prd.md` 和配置中豁免的文件。
2. 其余文档放进规定的子目录。默认的子目录见下表。
3. 给人阅读的文档，文件名要包含中文。被程序或其他团队按原名引用的文件可以豁免。

| 目录 | 存放的内容 | 文件名 |
|---|---|---|
| `docs/adr/` | 决策、被否决的方案、实验数据和外部限制 | 由 `docstrata record` 生成，不检查 |
| `docs/specs/` | 需求文档、设计方案和接口契约 | 中文 |
| `docs/guides/` | 联调说明、测试手册、验收步骤和运维步骤 | 中文，例如 `MIS联调测试指南.md` |
| `docs/architecture/` | 系统架构、数据流和模块说明 | 中文 |
| `docs/knowledge/` | 业务规则和外部参考资料 | 中文。`raw/` 子目录存放原始材料，不检查 |
| `docs/archive/` | 已经归档的旧文档、历史评测和迁移台账 | 不检查 |

`.docstrata/config.json` 的 `docDirs` 决定允许哪些子目录，`keepOriginalNames` 决定豁免哪些文件名。默认豁免的文件名是 `README.md`、`INDEX.md`、`prd.md`、`GLOSSARY.md`、`GLOSSARY-MAP.md`、`CONTEXT.md`、`*.openapi.*` 和 `apifox-*`。

## 步骤

### 1. 列出不符合规则的文档

运行 `docstrata docs`。这个命令只读取文件，不修改任何内容。它列出 `docs/` 下的每份文档，并标明问题：

- “目录不合规”：文档放在根目录，或者放在规定之外的子目录。
- “需中文命名”：文件名中没有中文。

打开每份有问题的文档，判断它现在还有没有用，属于哪一类。

旧版 docstrata 的文件（`docs/dev.md`、`docs/requirements.md`、`docs/wiki.md`、`docs/repo-wiki.md`）也会被标为“目录不合规”。这些文件要拆分内容，不能直接移动，按 [migrate.md](migrate.md) 处理。

### 2. 把建议交给用户确认

修改任何文件之前，先给用户一份建议表：

| 原路径 | 建议的处理 | 目标路径和文件名 | 理由 |
|---|---|---|---|

“建议的处理”有四种：

- 移入对应的子目录并改名。
- 把内容并入某条 ADR。
- 移入 `docs/archive/`。
- 删除。

文件被程序或其他团队按原名引用时，建议保持原名，并在表中注明要把它加入 `keepOriginalNames`。

新增子目录或新增豁免的文件名，都是在修改检查规则。把它们也列在表中，由用户决定。

### 3. 执行用户同意的部分

- 用 `git mv` 移动和重命名文件，保留提交历史。
- 要保持原名的文件，把文件名或通配模式加入 `.docstrata/config.json` 的 `keepOriginalNames`。
- 修正因为移动文件而失效的 Markdown 链接。

用户没有确认的文件保持原样。

### 4. 验收

运行 `docstrata check`，修正所有 `doc-dir`、`doc-name` 和 `broken-link` 错误。这个命令同时更新 `docs/INDEX.md` 中的文档列表。

完成标准：你只执行了用户同意的移动、重命名和删除，`docstrata check` 不再报告 `doc-dir`、`doc-name` 和 `broken-link` 错误。用户决定暂不处理的文档仍然会被报告，在汇报中把它们逐一列出。
