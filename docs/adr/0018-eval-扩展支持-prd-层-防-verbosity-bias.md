---
status: deprecated
aliases: [D18]
verified-at: d2db2c7
created: 2026-10-28
---

# eval 扩展支持 prd 层 + 防 verbosity bias

eval 扩展支持 prd 层：

- 加 `rubric/prd.md`：按 intent 文档校准 source_fidelity/epistemic_accuracy；layer_specific 考核可判定性 + 主张/事实分离。
- structure_gate 加 prd 骨架与白名单。
- tests.yaml 加 prd 用例。
- `_judge.md` 加"只按 rubric 打分、不被表面特征带偏"。

prd 是 intent 文档，不像其余层能靠代码溯源，需要单独校准的评分维度；LLM judge 还有 verbosity/style bias。

后果：prd 层进打分闭环；eval 仍 reference-free——项目本身是 ground truth，不维护 golden answer。

[过期] 2026-10-28 deprecated：eval 已在 D23 删除。见 ADR-0023。
