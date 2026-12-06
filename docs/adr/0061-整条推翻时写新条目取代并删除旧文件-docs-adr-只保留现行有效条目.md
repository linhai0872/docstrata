---
status: accepted
supersedes: [ADR-0054]
aliases: [ADR-0054]
sources: [src/commands.ts, src/check.ts]
created: 2026-12-06
---

# 整条推翻时写新条目取代并删除旧文件，docs/adr/ 只保留现行有效条目

整条推翻旧 ADR 时，运行 `docstrata record --supersedes <id>` 写入新条目，把旧做法和关键证据放进新条目的被否方案，CLI 自动继承旧编号和 `aliases` 并删除旧文件。局部修订仍然直接改写原正文并写明原因。

否决在 `docs/adr/` 里长期保留 `superseded` 和 `deprecated` 文件：旧版仓库曾积累 25 条作废文件造成干扰；只留有效条目后目录更干净，历史记录交给 git 保存。
