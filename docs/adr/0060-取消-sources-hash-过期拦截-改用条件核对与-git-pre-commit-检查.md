---
status: accepted
supersedes: [ADR-0049, ADR-0050, ADR-0057]
aliases: [ADR-0049, ADR-0050, ADR-0057]
sources: [src/check.ts, src/commands.ts, src/hooks.ts]
created: 2026-12-06
---

# 取消 sources-hash 过期拦截，改用条件核对与 Git pre-commit 检查

取消按 `sources-hash` 自动判过期和 `verify` 命令，`sources` 只用来提示改代码前该读哪几条 ADR，仅在匹配 0 个文件时发出提醒。提交前改由 Git `pre-commit` 运行 `docstrata check --no-write`，统一检查断链、入口缺失、`empirical-condition`、目录和中文文件名。

实验数据写入时要带日期、样本量或 `recheck-when`，读取时先核对条件决定劝阻还是建议重测。Claude Code Stop hook 默认设为 `off`，试用两周对账漏记情况后再决定是否打开。

否决改代码就阻断会话判过期：这会迫使条目拆得过细（试点曾拆出 68 条坑），也覆盖不了外部依赖升级导致的失效。
