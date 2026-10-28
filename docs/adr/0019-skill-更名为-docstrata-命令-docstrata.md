---
status: accepted
aliases: [D19]
verified-at: d2db2c7
created: 2026-10-28
---

# skill 更名为 docstrata，命令 /docstrata

skill 名 `doc` → `docstrata`，用户命令 `/doc` → `/docstrata`，仓库目录 `skill/doc/` → `skill/docstrata/`。

`doc` 过于泛化，和任意「文档操作」混淆；项目已名 docstrata，skill 名应对齐产品。

否决"保留 `/doc` 作 alias"：双入口增加认知负担。

后果：历史决策（D1/D12/D14 等）里出现的 `/doc` 是决策当时的事实，不 retroactive 改写。操作入口统一 `/docstrata {子命令}`。
