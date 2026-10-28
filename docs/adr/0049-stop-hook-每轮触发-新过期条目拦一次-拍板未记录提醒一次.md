---
status: accepted
sources: [src/hooks.ts, src/config.ts, hooks/hooks.json]
sources-hash: f8c88f15a38d
verified-at: e98c020
created: 2026-10-28
---

# Stop hook 每轮触发：新过期条目拦一次，拍板未记录提醒一次

Stop hook 在每轮回复结束都会触发，不是会话结束才触发。两条规则都只在条件成立时出声：

- 过期复核：本会话内新变为过期的条目（会话开始时不过期、本会话未 verify），每条只拦一次，输出 `decision: block`。会话开始前就过期的条目只在会话开始时注入和 `check` 报告里出现。
- 拍板提醒：上一条 agent 回复在请用户选择（或本轮用了 AskUserQuestion），且本轮既没有新增条目、也没有改写已有条目正文时，每轮最多提醒一次。原为只看新增条目，ADR-0054 把部分修订改为直接改写正文后，改写正文也算记录；`verify` 只改 frontmatter，不算。输出 `hookSpecificOutput.additionalContext`，记录里显示为 hook 反馈，不是 hook 错误。"请用户选择"按格式判断：`❓`、`Q1` 这类编号、两个以上 A/B 选项行、带"推荐/建议"的问句、含"还是"的问句。只问"要我继续吗？"不算。
- 两条同时命中时合并成一次 block。

放行条件：subagent 内（输入带 `agent_id`）、`stop_hook_active` 为真、项目未 init、`stopHook: off`。`stop_hook_active` 为真时仍更新状态，续接回合里记的条目不会抵消下一轮的提醒。`stopHook: report` 时只提示用户，不让模型续接。hook 出错一律放行。

否决"每 4 轮拦一次让模型自查漏记"（原提案）：业内没有周期性打断主会话的先例，模型例行自查易敷衍。否决"会话结束拦一次"：Stop 没有会话结束语义。

已知盲区：用户没被提问就主动拍板时，本规则抓不到，只靠会话开始注入的规则；第 2 期的会话边界候选提取兜底。

过期判定用 sources 匹配文件的内容哈希（含未提交改动），不用 `git diff verified-at..HEAD`：后者会把"会话中记录、稍后提交"误判为过期。
