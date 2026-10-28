---
status: superseded
superseded-by: ADR-0054
sources: [src/entries.ts, src/check.ts, src/index-gen.ts, src/commands.ts]
sources-hash: 78f41abe2b8a
verified-at: 3f302e4
created: 2026-10-28
---

# 部分推翻用 amends 指向旧条目，旧条目保持有效、正文不改

新结论只推翻旧条目的一部分时，新条目用 `record --amends <旧编号>` 记录。新条目写 `amends`，旧条目自动加 `amended-by`。旧条目状态不变、正文不改。INDEX 和条目目录 README 在旧条目那一行显示"部分修订：<新编号>"。

`check` 校验 `amends` 与 `amended-by` 双向一致。有效条目出现以下情况时报 `stale-note`：正文含 `[过期]`；正文引用更晚的同类条目（编号或别名）。条目里的引用只指向更早的条目，反向关系由 `amends` 表达。

试点项目把部分推翻写成旧条目正文里的 `[过期] 见 Dm` 注释，或事后给旧条目补 `见 Dm`。INDEX 只显示标题，读者会把整条当作仍成立。stale-note 规则在试点项目上标出 24 条有效条目，抽查均为事后补的修订说明。

否决"旧条目改 superseded，新条目整条重写"：旧条目其余结论仍有效，重写会把同一事实复制到两处。否决"直接改旧条目正文"：丢掉"何时、因何修订"的记录。否决"保留 `[过期]` 注释"：注释只在打开条目时可见，INDEX 上看不到。
