# INDEX

本项目的 context 入口。决策与踩坑一条一个文件；改动某条目 sources 覆盖的代码前，先打开该条目。

<!-- docstrata:begin 以下由 docstrata index 生成，手改会被覆盖 -->

## 决策 · adr/（有效 33，共 58）

- [ADR-0003](adr/0003-grill-触发条件-缺口驱动.md) grill 触发条件：缺口驱动
- [ADR-0004](adr/0004-grill-动态提问-契约维度稳定-问题临场算.md) grill 动态提问：契约维度稳定，问题临场算
- [ADR-0008](adr/0008-固定骨架-自由内容.md) 固定骨架 + 自由内容
- [ADR-0009](adr/0009-knowledge-层只整理已有材料-不编造业务规则.md) knowledge 层只整理已有材料，不编造业务规则
- [ADR-0010](adr/0010-信息质量问题走统一方法论-不逐个打补丁.md) 信息质量问题走统一方法论，不逐个打补丁
- [ADR-0013](adr/0013-新增-prd-层-产品主张-前瞻-intent.md) 新增 prd 层：产品主张，前瞻 intent
- [ADR-0014](adr/0014-新增-compact-横切收缩操作-手动触发.md) 新增 compact 横切收缩操作，手动触发
- [ADR-0015](adr/0015-决策记录去黑话-保留四段骨-编号当-handle.md) 决策记录去黑话：保留四段骨，编号当 handle
- [ADR-0019](adr/0019-skill-更名为-docstrata-命令-docstrata.md) skill 更名为 docstrata，命令 /docstrata
- [ADR-0022](adr/0022-grill-默认-frontier-轮次-可配置逐个.md) grill 默认 frontier 轮次，可配置逐个
- [ADR-0026](adr/0026-核心收敛到决策-踩坑-按代码能否推出裁层.md) 核心收敛到决策 + 踩坑，按代码能否推出裁层
- [ADR-0027](adr/0027-形态-确定性-cli-内核-薄-skill-claude-code-plugin.md) 形态：确定性 CLI 内核 + 薄 skill + Claude Code plugin
- [ADR-0028](adr/0028-平台-claude-code-优先-cli-保持平台无关.md) 平台：Claude Code 优先，CLI 保持平台无关
- [ADR-0029](adr/0029-存储-条目化-frontmatter-层文件改为生成的索引.md) 存储：条目化 + frontmatter，层文件改为生成的索引
- [ADR-0030](adr/0030-与-matt-skills-共享存储-决策写-docs-adr-术语归-glossary-md.md) 与 Matt skills 共享存储：决策写 docs/adr/，术语归 GLOSSARY.md
- [ADR-0032](adr/0032-执行分工-能机械判定的给-cli-对话上下文内的给当前会话.md) 执行分工：能机械判定的给 CLI，对话上下文内的给当前会话
- [ADR-0033](adr/0033-临时文档生命周期-条目-scratch-草稿-登记三类管理.md) 临时文档生命周期：条目 / .scratch 草稿 / 登记三类管理
- [ADR-0034](adr/0034-可视化-静态-html-会话视图-项目全景.md) 可视化：静态 HTML，会话视图 + 项目全景
- [ADR-0035](adr/0035-老内容转换为-docstrata-格式-不做长期多格式适配.md) 老内容转换为 docstrata 格式，不做长期多格式适配
- [ADR-0036](adr/0036-命令集收敛-agent-日常只用-record-promote.md) 命令集收敛：agent 日常只用 record / promote
- [ADR-0042](adr/0042-批量生成用非交互模式开关-不是测试降级策略.md) 批量生成用非交互模式开关，不是测试降级策略
- [ADR-0043](adr/0043-grill-分工-事实-agent-自查-决策才问人-prototype-spike.md) grill 分工：事实 agent 自查，决策才问人 + prototype spike
- [ADR-0045](adr/0045-不做全链路融合-docstrata-不变成-matt-的-fork.md) 不做全链路融合：docstrata 不变成 Matt 的 fork
- [ADR-0048](adr/0048-写作规范分三层-写什么-怎么写-写完读者测试.md) 写作规范分三层：写什么、怎么写、写完读者测试
- [ADR-0049](adr/0049-stop-hook-每轮触发-新过期条目拦一次-拍板未记录提醒一次.md) Stop hook 每轮触发：新过期条目拦一次，拍板未记录提醒一次
- [ADR-0050](adr/0050-决策当场记录-record-注入规则-拍板时刻提醒.md) 决策当场记录：record + 注入规则 + 拍板时刻提醒
- [ADR-0052](adr/0052-index-全列决策标题-踩坑按代码位置列编号.md) INDEX 全列决策标题，踩坑按代码位置列编号
- [ADR-0053](adr/0053-迁移用台账逐单元登记去向-归档前由-cli-校验.md) 迁移用台账逐单元登记去向，归档前由 CLI 校验
- [ADR-0054](adr/0054-部分推翻直接改写旧条目正文-整条推翻才新建条目取代.md) 部分推翻直接改写旧条目正文，整条推翻才新建条目取代
- [ADR-0055](adr/0055-路线重心-先减少每天要改的文档-再谈过期检测.md) 路线重心：先减少每天要改的文档，再谈过期检测
- [ADR-0056](adr/0056-加入现状文档-固定短骨架-每次整体重写.md) 加入现状文档：固定短骨架，每次整体重写
- [ADR-0057](adr/0057-过期检测保持文件级哈希-不引入符号级绑定.md) 过期检测保持文件级哈希，不引入符号级绑定
- [ADR-0058](adr/0058-使用对象-先只满足作者自己的工作流.md) 使用对象：先只满足作者自己的工作流
- 已取代或废弃的 25 条见 [adr/README.md](adr/README.md)

## 踩坑 · gotchas/（有效 7，共 8）

- [GOTCHA-0001](gotchas/0001-completeness-contract-三列模型实测有效-勿改机制.md) completeness contract 三列模型实测有效，勿改机制
- [GOTCHA-0002](gotchas/0002-信息充分的项目整层跳过-grill-全维度-medium-直接生成.md) 信息充分的项目整层跳过 grill：全维度 ≥medium 直接生成
- [GOTCHA-0003](gotchas/0003-开发记忆文件是踩坑金矿-优先级高于-git-log.md) 开发记忆文件是踩坑金矿，优先级高于 git log
- [GOTCHA-0004](gotchas/0004-信息质量问题统一走-source-criticism-四准则-别逐个打补丁.md) 信息质量问题统一走 source-criticism 四准则，别逐个打补丁
- [GOTCHA-0005](gotchas/0005-拿框架术语贴标签前回原文核对-coala-working-memory-概念误用.md) 拿框架术语贴标签前回原文核对：CoALA Working Memory 概念误用
- [GOTCHA-0006](gotchas/0006-index-md-与-agents-md-的边界-两种信息类型不混写.md) INDEX.md 与 AGENTS.md 的边界：两种信息类型不混写
- 另有 1 条有 sources，列在"按代码位置"；按现象查找时搜 gotchas/ 下的标题
- 已取代或废弃的 1 条见 [gotchas/README.md](gotchas/README.md)

## 按代码位置 · 改动这些文件前，先打开对应条目

- `hooks/hooks.json`：ADR-0032、ADR-0049、ADR-0050
- `skills/docstrata/references/writing.md`：ADR-0048
- `src/`
  - `check.ts`：ADR-0054
  - `cli.ts`：ADR-0036
  - `commands.ts`：ADR-0035、ADR-0050、ADR-0053
  - `config.ts`：ADR-0049
  - `entries.ts`：ADR-0029
  - `frontmatter.ts`：ADR-0029
  - `git.ts`：ADR-0057
  - `hooks.ts`：ADR-0032、ADR-0049、ADR-0050、ADR-0054
  - `index-gen.ts`：ADR-0029、ADR-0052
  - `ledger.ts`：ADR-0053
  - `lint.ts`：ADR-0048、GOTCHA-0008
  - `stale.ts`：ADR-0057
- `test/migrate.test.ts`：ADR-0035

## 其他文档

- [prd.md](prd.md)

<!-- docstrata:end -->
