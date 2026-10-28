---
status: accepted
aliases: [D15]
verified-at: d2db2c7
created: 2026-10-28
---

# 决策记录去黑话：保留四段骨，编号当 handle

requirements 里的决策记录保留四段结构（决策/背景/备选/后果），去掉 ADR/BDR 这类术语；编号（D1…）继续当交叉引用 handle。

grill-with-docs 的 ADR 结构（上下文/决策/备选/后果）好用，但"ADR""BDR"对读者是噪音；编号已经在 commit、对话、其他文档里流通了。

否决再引入 BDR（业务决策记录）等术语做分类：多一层黑话，收益为零。编号 + 四段骨够用。

后果：compact 折叠决策时保留编号，删了会断引用；去掉的是术语，不是编号。

编号格式原为 `D1`，D30 改为 ADR 的 `0001`：决策改写进 `docs/adr/`。旧 D 编号作为别名保留，仍可当 handle。
