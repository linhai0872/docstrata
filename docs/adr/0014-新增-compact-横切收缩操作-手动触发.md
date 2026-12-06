---
status: accepted
aliases: [D14]
verified-at: d2db2c7
created: 2026-10-28
---

# 新增 compact 横切收缩操作，手动触发

增加 `compact` 操作，手动触发（`/doc compact [层]`），用来收缩膨胀的层文档。不自动催、不自动跑。

五步循环只有增量更新，只增不减。长期跑下来，dev 会按日期堆成工程实录，requirements 会无限叠决策；2026-06 实测单一 markdown + 自由写回会变乱、前后矛盾。

核心操作：先压（丢 code/git 可复原项 + 去重 + 按主题归并日期块）→ 再拆（压完仍超限才分文件）→ 归档不删（移 `docs/archive/`，可 rehydrate）。

毕业门槛：长期记忆只留 code+git log 复原不出来的——坑、被否方案+原因、非显然决策理由。叙事/统计/一次性流水/working memory 泄漏物丢弃。

保真：叙事可压，硬事实（配置值/错误码/版本号/命令/裁决结论）逐字保留，认知标注不丢。

后果：增量更新管"只增"，compact 管"收缩"，两个合起来才是长期记忆闭环；STAMP 顺手标行数当被动体量信号，由用户判断要不要 compact。
