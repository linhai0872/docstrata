---
status: superseded
superseded-by: ADR-0050
aliases: [D31]
sources: [src/commands.ts, src/hooks.ts, hooks/hooks.json]
sources-hash: 48139d93a0df
verified-at: a3cbf35
created: 2026-10-28
---

# 决策当场记录，不限 grill 形式

三层机制：

1. `docstrata record` 一步写入条目（模板、自动编号、校验）。
2. 会话开始注入一行规则：用户拍板即 record，docstrata 自己的 grill 每轮结束自动写入。
3. 会话结束兜底：CLI 先做廉价过滤（本次有实质性用户回复），再由当前会话模型自查是否有已确认未记录的决策或踩坑，有则拦一次要求补录或声明无需记。

开发中的决策多发生在 Matt 的 grilling、grill-me、grill-with-docs 或自由对话里，不在 docstrata 自己的 grill 中。会话结束时回忆受长上下文稀释影响，当场记录更可靠。

否决"只在会话结束时从会话日志统一提取"：日志过长且无法回头问用户。

后果：兜底判断交给当前会话模型而非格式匹配，以覆盖任意形式的拍板。
