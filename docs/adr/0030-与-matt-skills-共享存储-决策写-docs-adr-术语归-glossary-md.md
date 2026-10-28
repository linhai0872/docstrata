---
status: accepted
supersedes: [ADR-0025]
amends: [ADR-0015]
aliases: [D30]
verified-at: d2db2c7
created: 2026-10-28
---

# 与 Matt skills 共享存储：决策写 docs/adr/，术语归 GLOSSARY.md

决策条目写入 Matt 的 `docs/adr/NNNN-slug.md`，格式兼容 Matt（正文可短至一段），docstrata 只在 frontmatter 追加可选字段。`docstrata record` 的记录门槛比 Matt 宽（用户拍板的取舍都记），Matt 的 domain-modeling 照常写更严门槛的 ADR，两者共存。术语归 Matt 的 `GLOSSARY.md`。旧 D 编号在迁移时作为别名保留。

Matt skills 改版后 `CONTEXT.md` 更名 `GLOSSARY.md`，决策写 `docs/adr/`，工程 skills 开工前会读二者。docstrata 若另建决策目录会与 ADR 重复记录。

否决"各管各的、CLI 统一索引"：双写。否决"docstrata 收编 ADR"：与 Matt 抢写入口。

后果：D15 编号格式由 `D1` 过渡到 ADR 的 `0001`，handle 以别名延续。
