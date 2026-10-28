---
status: accepted
supersedes: [ADR-0031]
sources: [src/hooks.ts, src/commands.ts, hooks/hooks.json]
sources-hash: 4ab51a4556bb
verified-at: e98c020
created: 2026-10-28
---

# 决策当场记录：record + 注入规则 + 拍板时刻提醒

三层机制，覆盖任意形式的 grill 与拍板：

1. `docstrata record` 一步写入条目（模板、自动编号、校验）。
2. 会话开始注入一行规则：用户拍板即 record，docstrata 自己的 grill 每轮结束自动写入。
3. 拍板时刻提醒：agent 上一轮请用户选择（编号问题、A/B 选项、带推荐的提问、"X 还是 Y？"，或用了 AskUserQuestion），用户作答后本轮没有新增或改写条目，Stop hook 提醒一次补录。规则细节见 ADR-0049。

第 2 期补一层：压缩前或会话结束时由独立模型从会话日志提取"疑似拍板未记录"的候选，下次会话开始交给用户批量确认，确认的才 record。用于兜住第 3 层抓不到的用户主动拍板。

否决"每隔 N 轮打断 agent 自查漏记"（取代 ADR-0031 第 3 条）。调研的主流工具（Claude Code auto memory、Cursor、Devin、Mem0、OpenViking）都没有周期性打断主会话的做法。模型例行自查倾向敷衍或凑数。STALE 研究里模型判断记忆是否失效的准确率约 55%；A-MAC 主张写入由显式规则把关，不交给模型自评。

否决"只在会话结束时从会话日志统一提取"：日志过长且无法回头问用户。第 2 期的提取只产出候选，由用户确认，不直接写入。
