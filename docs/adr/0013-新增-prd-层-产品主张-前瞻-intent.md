---
status: accepted
amended-by: [ADR-0026]
amends: [ADR-0004]
aliases: [D13]
verified-at: d2db2c7
created: 2026-10-28
---

# 新增 prd 层：产品主张，前瞻 intent

增加 `prd` 层，专门承载产品主张——定位、目标用户、价值原则、功能范围、非目标、roadmap——产出 `docs/prd.md`，放在依赖链最上游。

原来的四层只管"已经定了什么"，缺一个说清楚"要做成什么"的源头；grilling 卡在产品方向时，没有文件可参照。

否决"把产品愿望写进 requirements 的决策记录"：下次会话很容易把"还没定的想法"当成"已经拍板的事"。

铁律：prd 记主张（认知更新时直接重写），requirements 记事实（只增不改写）。prd 不写历史，requirements 不写愿望。「考虑过 X 但放弃」是事实 → requirements；「未来要支持 Y」是主张 → prd。

非 CoALA：CoALA 三类是已沉淀的长期记忆，prd 是当下前瞻主张，是四层之上的意图锚点。不进 always-on context，同走 INDEX 按需加载，grilling 卡住才读。

后果：prd 与 wiki 在定位/用户/价值上重叠，以 prd 为源、wiki 引用不复制——两处各写一份迟早漂移。项目没有 prd 时，wiki 自行覆盖这些维度。
