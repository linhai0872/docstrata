---
status: accepted
aliases: [D36]
sources: [src/cli.ts]
sources-hash: c1abb92bee00
verified-at: 169a79c
created: 2026-10-28
---

# 命令集收敛：agent 日常只用 record / promote

agent 日常只用 `record`、`promote`，其余由 hooks 调用。用户偶尔手动用 `init`、`check`、`compact`、`triage`、`view`、`migrate`。删除 `all` 与各层生成子命令（prd、knowledge 由 skill 引导生成）。

agent 可见入口越少越不易漏步骤（作者要求高封装）。

后果：D1、D24 的子命令列表过期。分期见 prd Roadmap。
