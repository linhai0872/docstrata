---
status: proposed
sources: [src/hooks.ts, hooks/hooks.json]
sources-hash: 147a28111b82
verified-at: d2db2c7
created: 2026-10-28
---

# Stop hook 每轮触发：新过期条目各提醒一次，漏记自查每 4 轮一次

Stop hook 在每轮回复结束都会触发，不是会话结束才触发。因此拦截规则按轮设计，两条规则同时命中时合并成一次拦截：

- 过期复核：本会话内新变为过期的条目（会话开始时不过期、本会话未 verify），每条只提醒一次。会话开始前就过期的条目只在会话开始时注入和 `check` 报告里出现，不每轮打扰。
- 漏记自查：距上次新增条目或上次自查，用户已发言 4 轮（`selfCheckEvery` 可配）时拦一次，让模型回顾是否有已确认未记录的决策或踩坑。用户发言从会话日志统计，排除工具结果、子代理通知、命令输出。

放行条件：subagent 内（输入带 `agent_id`）、`stop_hook_active` 为真、项目未 init、`stopHook: off`。`stopHook: report` 时只提示用户，不拦模型。hook 出错一律放行。

否决"会话结束拦一次"：Stop 没有会话结束语义，按会话计数会让第一轮之后再也不检查。否决每轮都要求自查：打扰过多，模型会敷衍。

过期判定用 sources 匹配文件的内容哈希（含未提交改动），不用 `git diff verified-at..HEAD`：后者会把"会话中记录、稍后提交"误判为过期。
