# 整理 `docs/` 目录与文件名

把散乱的文档按用途放进固定子目录，把给人读的文档改成清晰的中文文件名，之后交由 `docstrata check` 在提交前持续把关。

## 目录分工和命名规则

以下是默认结构，可以在 `.docstrata/config.json` 的 `docDirs` 和 `keepOriginalNames` 里按项目调整：

| 目录 | 存放内容 | 命名要求 |
|---|---|---|
| `docs/adr/` | 决策、被否方案、实验数据和外部限制 | 由 `docstrata record` 自动生成 `0001-<结论标题>.md` |
| `docs/specs/` | 需求文档、设计方案和接口契约（如 `*.openapi.yaml`） | 给人读的 `.md` 用中文名；程序或跨团队按原名引用的保持原名 |
| `docs/guides/` | 联调说明、测试手册、验收和运维步骤 | 中文名，例如 `MIS联调测试指南.md` |
| `docs/architecture/` | 系统架构图、数据流和模块说明 | 中文名（非 `.md` 图表或 HTML 文件不检查） |
| `docs/knowledge/` | 业务规则和外部参考资料（`raw/` 放原始材料，不检查） | 中文名 |
| `docs/archive/` | 已归档的历史评测、原型记录、旧文档和迁移台账 | 不检查命名和断链 |

`docs/` 根目录只放 `docs/INDEX.md`、`docs/prd.md` 以及 `keepOriginalNames` 豁免的文件（如 `README.md`、`GLOSSARY.md`、`*.openapi.*`）。

## 操作步骤

1. **先只读盘点。** 运行 `docstrata docs`（或 `docstrata docs --json`），列出 `docs/` 下目录或文件名不合规的文档，快速浏览内容判断它们现在还有没有用。
2. **把建议表交给用户确认。** 动手移动或删除之前，先输出一份四列建议表：
   - `原路径`
   - `建议动作`（保留归位、并入 ADR、移入 archive 或删除）
   - `目标路径与文件名`（程序或外部团队按原名引用的文件注明保持原名，并建议加入 `keepOriginalNames`）
   - `理由`（一句话）
3. **等用户点头后再改。**
   - 用 `git mv` 移动和重命名文件，保留提交历史。
   - 需要保持原名的文件，把文件名模式写进 `.docstrata/config.json` 的 `keepOriginalNames`，不强行改中文名。
   - 同步修正因为移动文件而失效的 Markdown 链接。
4. **运行检查验收。** 运行 `docstrata check`，修掉所有 `doc-dir`、`doc-name` 和 `broken-link` 错误，并刷新 `docs/INDEX.md`。

完成标准：只执行了用户同意的移动和删除，没有擅自动未确认的文件，`docstrata check` 退出码为 0。
