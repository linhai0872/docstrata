# INDEX

本项目的 context 入口。决策与踩坑一条一个文件；改动某条目 sources 覆盖的代码前，先打开该条目。

<!-- docstrata:begin 以下由 docstrata 生成，手改会被覆盖 -->

## ADR（22 条）

- [ADR-0008](adr/0008-固定骨架-自由内容.md) 固定骨架 + 自由内容
- [ADR-0010](adr/0010-信息质量问题走统一方法论-不逐个打补丁.md) 信息质量问题走统一方法论，不逐个打补丁
- [ADR-0014](adr/0014-新增-compact-横切收缩操作-手动触发.md) 新增 compact 横切收缩操作，手动触发
- [ADR-0015](adr/0015-决策记录去黑话-保留四段骨-编号当-handle.md) 决策记录去黑话：保留四段骨，编号当 handle
- [ADR-0019](adr/0019-skill-更名为-docstrata-命令-docstrata.md) skill 更名为 docstrata，命令 /docstrata
- [ADR-0027](adr/0027-形态-确定性-cli-内核-薄-skill-claude-code-plugin.md) 形态：确定性 CLI 内核 + 薄 skill + Claude Code plugin
- [ADR-0028](adr/0028-平台-claude-code-优先-cli-保持平台无关.md) 平台：Claude Code 优先，CLI 保持平台无关
- [ADR-0030](adr/0030-与-matt-skills-共享存储-决策写-docs-adr-术语归-glossary-md.md) 与 Matt skills 共享存储：决策写 docs/adr/，术语归 GLOSSARY.md
- [ADR-0032](adr/0032-执行分工-能机械判定的给-cli-对话上下文内的给当前会话.md) 执行分工：能机械判定的给 CLI，对话上下文内的给当前会话
- [ADR-0035](adr/0035-老内容转换为-docstrata-格式-不做长期多格式适配.md) 老内容转换为 docstrata 格式，不做长期多格式适配
- [ADR-0045](adr/0045-不做全链路融合-docstrata-不变成-matt-的-fork.md) 不做全链路融合：docstrata 不变成 Matt 的 fork
- [ADR-0048](adr/0048-写作规范分三层-写什么-怎么写-写完读者测试.md) 写作规范分三层：写什么、怎么写、写完读者测试
- [ADR-0053](adr/0053-迁移用台账逐单元登记去向-归档前由-cli-校验.md) 迁移用台账逐单元登记去向，归档前由 CLI 校验
- [ADR-0055](adr/0055-路线重心-先减少每天要改的文档-再谈过期检测.md) 路线重心：先减少每天要改的文档，再谈过期检测
- [ADR-0058](adr/0058-使用对象-先只满足作者自己的工作流.md) 使用对象：先只满足作者自己的工作流
- [ADR-0059](adr/0059-职责收敛为三件事-统一-docs-adr-agents-md-入口和-docs-目录命名检查.md) 职责收敛为三件事：统一 docs/adr/、AGENTS.md 入口和 docs/ 目录命名检查
- [ADR-0060](adr/0060-取消-sources-hash-过期拦截-改用条件核对与-git-pre-commit-检查.md) 取消 sources-hash 过期拦截，改用条件核对与 Git pre-commit 检查
- [ADR-0061](adr/0061-整条推翻时写新条目取代并删除旧文件-docs-adr-只保留现行有效条目.md) 整条推翻时写新条目取代并删除旧文件，docs/adr/ 只保留现行有效条目
- [ADR-0062](adr/0062-开放列举-lint-的-等-仅匹配紧跟标点或行尾-排除-幂等-相等-等复合词.md) 开放列举 lint 的“等”仅匹配紧跟标点或行尾，排除“幂等”“相等”复合词
- [ADR-0063](adr/0063-AGENTS-md清单每行只留编号标题和代码路径.md) AGENTS.md 清单每行只留编号、标题和代码路径
- [ADR-0064](adr/0064-ADR文件名按标题原样生成不转小写.md) ADR 文件名按标题原样生成，不转小写
- [ADR-0065](adr/0065-项目级配置拆分locale与docNaming.md) 项目级配置拆分 locale 与 docNaming

## 按代码位置

修改这些文件之前，先打开对应的 ADR。

- `hooks/hooks.json`：ADR-0032
- `skills/docstrata/SKILL.md`：ADR-0048
- `src/`
  - `check.ts`：ADR-0059、ADR-0060、ADR-0061、ADR-0065
  - `commands.ts`：ADR-0035、ADR-0053、ADR-0060、ADR-0061、ADR-0064
  - `config.ts`：ADR-0065
  - `entries.ts`：ADR-0059、ADR-0064
  - `hooks.ts`：ADR-0032、ADR-0060
  - `index-gen.ts`：ADR-0059、ADR-0063、ADR-0065
  - `ledger.ts`：ADR-0053
  - `lint.ts`：ADR-0048、ADR-0062
- `test/migrate.test.ts`：ADR-0035

## 其他文档

- [prd.md](prd.md)

<!-- docstrata:end -->
