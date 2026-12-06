# 项目上下文与协作规范

<!-- docstrata:begin 以下由 docstrata 生成，手改会被覆盖 -->

## 项目上下文（docstrata）

- 确定了方案取舍、测出关键数据，或遇到代码里看不出来的外部限制和坑时，当场运行 `docstrata record` 写进 `docs/adr/`（写法见 `docstrata` skill），并在收尾时用一句话告诉用户记了什么。
- 触及下方列出的结论或改动对应代码路径前，先打开那条 ADR 核对当时的测试条件。条件没变就按既有结论劝阻重提；条件变了就说明原结论测于旧条件，建议先做小样本重测；结论被推翻时用 `--supersedes` 更新。
- `docs/` 下的文档按用途放进固定子目录（`adr/`、`specs/`、`guides/`、`architecture/`、`knowledge/`、`archive/`），由人阅读的文档使用中文文件名，程序或跨团队按原名引用的文件除外；提交前先通过 `docstrata check`。

### 现行 ADR（19 条 · 完整索引见 [docs/INDEX.md](docs/INDEX.md)）

- [ADR-0008](docs/adr/0008-固定骨架-自由内容.md) 固定骨架 + 自由内容
- [ADR-0010](docs/adr/0010-信息质量问题走统一方法论-不逐个打补丁.md) 信息质量问题走统一方法论，不逐个打补丁
- [ADR-0014](docs/adr/0014-新增-compact-横切收缩操作-手动触发.md) 新增 compact 横切收缩操作，手动触发
- [ADR-0015](docs/adr/0015-决策记录去黑话-保留四段骨-编号当-handle.md) 决策记录去黑话：保留四段骨，编号当 handle
- [ADR-0019](docs/adr/0019-skill-更名为-docstrata-命令-docstrata.md) skill 更名为 docstrata，命令 /docstrata
- [ADR-0027](docs/adr/0027-形态-确定性-cli-内核-薄-skill-claude-code-plugin.md) 形态：确定性 CLI 内核 + 薄 skill + Claude Code plugin
- [ADR-0028](docs/adr/0028-平台-claude-code-优先-cli-保持平台无关.md) 平台：Claude Code 优先，CLI 保持平台无关
- [ADR-0030](docs/adr/0030-与-matt-skills-共享存储-决策写-docs-adr-术语归-glossary-md.md) 与 Matt skills 共享存储：决策写 docs/adr/，术语归 GLOSSARY.md
- [ADR-0032](docs/adr/0032-执行分工-能机械判定的给-cli-对话上下文内的给当前会话.md) 执行分工：能机械判定的给 CLI，对话上下文内的给当前会话 · `src/hooks.ts` +1
- [ADR-0035](docs/adr/0035-老内容转换为-docstrata-格式-不做长期多格式适配.md) 老内容转换为 docstrata 格式，不做长期多格式适配 · `src/commands.ts` +1
- [ADR-0045](docs/adr/0045-不做全链路融合-docstrata-不变成-matt-的-fork.md) 不做全链路融合：docstrata 不变成 Matt 的 fork
- [ADR-0048](docs/adr/0048-写作规范分三层-写什么-怎么写-写完读者测试.md) 写作规范分三层：写什么、怎么写、写完读者测试 · `skills/docstrata/references/writing.md` +1
- [ADR-0053](docs/adr/0053-迁移用台账逐单元登记去向-归档前由-cli-校验.md) 迁移用台账逐单元登记去向，归档前由 CLI 校验 · `src/ledger.ts` +1
- [ADR-0055](docs/adr/0055-路线重心-先减少每天要改的文档-再谈过期检测.md) 路线重心：先减少每天要改的文档，再谈过期检测
- [ADR-0058](docs/adr/0058-使用对象-先只满足作者自己的工作流.md) 使用对象：先只满足作者自己的工作流
- [ADR-0059](docs/adr/0059-职责收敛为三件事-统一-docs-adr-agents-md-入口和-docs-目录命名检查.md) 职责收敛为三件事：统一 docs/adr/、AGENTS.md 入口和 docs/ 目录命名检查 · `src/entries.ts` +2
- [ADR-0060](docs/adr/0060-取消-sources-hash-过期拦截-改用条件核对与-git-pre-commit-检查.md) 取消 sources-hash 过期拦截，改用条件核对与 Git pre-commit 检查 · `src/check.ts` +2
- [ADR-0061](docs/adr/0061-整条推翻时写新条目取代并删除旧文件-docs-adr-只保留现行有效条目.md) 整条推翻时写新条目取代并删除旧文件，docs/adr/ 只保留现行有效条目 · `src/commands.ts` +1
- [ADR-0062](docs/adr/0062-开放列举-lint-的-等-仅匹配紧跟标点或行尾-排除-幂等-相等-等复合词.md) 开放列举 lint 的“等”仅匹配紧跟标点或行尾，排除“幂等”“相等”复合词 · `src/lint.ts`

<!-- docstrata:end -->
