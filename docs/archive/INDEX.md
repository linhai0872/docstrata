# docstrata — 文档索引

> Project Context System：按知识性质分层管理项目认知资产，让 coding agent 带着正确 context 开发。

last-verified: 2026-08-07

本项目的知识按分层组织。按需取用：

| 想了解 | 读这个 | 内容 |
|---|---|---|
| 产品定位、做什么、roadmap | [docs/prd.md](prd.md) | 对内产品主张（前瞻 intent） |
| 系统是什么、能做什么 | [docs/wiki.md](wiki.md) | 业务全景，所有人可读 |
| 代码架构、模块、技术栈 | [docs/repo-wiki.md](repo-wiki.md) | 代码库索引，给 coding agent 用 |
| 需求共识、为什么这样定 | [docs/requirements.md](requirements.md) | 需求 + 开发计划 + 关键决策 |
| 业务规则、领域知识 | [docs/knowledge/knowledge.md](knowledge/knowledge.md) | 业务原始材料索引 |
| 实现结论、踩坑、已否定方案 | [docs/dev.md](dev.md) | 开发推断与实践事实 |

操作约定（构建/测试/红线）：见项目根目录 README.md 的使用章节。

## 什么场景读哪层

- 不熟悉代码结构、需要定位模块 → repo-wiki
- 碰到非显然约束、历史踩坑、被否方案 → dev.md
- 质疑某个过去的决策或其理由 → requirements.md
- 不确定产品方向或功能范围 → prd.md

## 新认知写到哪

- 踩坑、被否方案、非显然决策 → dev.md
- 架构或模块变更 → 跑 `/docstrata repo-wiki` 刷新
- 术语变更 → 更新 CONTEXT.md，下次 `/docstrata knowledge` 自动回收

## 变更记录
- 2026-06-03 首次生成
- 2026-08-07 v2 重写：新增 repo-wiki 指针、Context Contract 改为条件触发式（context not control）

<!-- docstrata:begin 以下由 docstrata index 生成，手改会被覆盖 -->

## 决策 · adr/（有效 40，共 47）

- [ADR-0002](adr/0002-层间有依赖顺序-每层可独立触发.md) 层间有依赖顺序，每层可独立触发
- [ADR-0003](adr/0003-grill-触发条件-缺口驱动.md) grill 触发条件：缺口驱动
- [ADR-0004](adr/0004-grill-动态提问-契约维度稳定-问题临场算.md) grill 动态提问：契约维度稳定，问题临场算
- [ADR-0005](adr/0005-输入是路径-工具自判项目类型.md) 输入是路径，工具自判项目类型
- [ADR-0008](adr/0008-固定骨架-自由内容.md) 固定骨架 + 自由内容
- [ADR-0009](adr/0009-knowledge-层只整理已有材料-不编造业务规则.md) knowledge 层只整理已有材料，不编造业务规则
- [ADR-0010](adr/0010-信息质量问题走统一方法论-不逐个打补丁.md) 信息质量问题走统一方法论，不逐个打补丁
- [ADR-0011](adr/0011-index-md-是长期记忆的检索入口-不是-working-memory.md) INDEX.md 是长期记忆的检索入口，不是 Working Memory
- [ADR-0012](adr/0012-audit-是生成流程的诊断副产物-不是独立命令.md) audit 是生成流程的诊断副产物，不是独立命令
- [ADR-0013](adr/0013-新增-prd-层-产品主张-前瞻-intent.md) 新增 prd 层：产品主张，前瞻 intent
- [ADR-0014](adr/0014-新增-compact-横切收缩操作-手动触发.md) 新增 compact 横切收缩操作，手动触发
- [ADR-0015](adr/0015-决策记录去黑话-保留四段骨-编号当-handle.md) 决策记录去黑话：保留四段骨，编号当 handle
- [ADR-0016](adr/0016-可读性-先修关系链-再修表达.md) 可读性：先修关系链，再修表达
- [ADR-0017](adr/0017-dev-层定位收窄-纯引用-毕业门槛.md) dev 层定位收窄：纯引用 + 毕业门槛
- [ADR-0018](adr/0018-eval-扩展支持-prd-层-防-verbosity-bias.md) eval 扩展支持 prd 层 + 防 verbosity bias
- [ADR-0019](adr/0019-skill-更名为-docstrata-命令-docstrata.md) skill 更名为 docstrata，命令 /docstrata
- [ADR-0021](adr/0021-index-改为条件触发式-context-not-control.md) INDEX 改为条件触发式：context not control
- [ADR-0022](adr/0022-grill-默认-frontier-轮次-可配置逐个.md) grill 默认 frontier 轮次，可配置逐个
- [ADR-0026](adr/0026-核心收敛到决策-踩坑-按代码能否推出裁层.md) 核心收敛到决策 + 踩坑，按代码能否推出裁层
- [ADR-0027](adr/0027-形态-确定性-cli-内核-薄-skill-claude-code-plugin.md) 形态：确定性 CLI 内核 + 薄 skill + Claude Code plugin
- [ADR-0028](adr/0028-平台-claude-code-优先-cli-保持平台无关.md) 平台：Claude Code 优先，CLI 保持平台无关
- [ADR-0029](adr/0029-存储-条目化-frontmatter-层文件改为生成的索引.md) 存储：条目化 + frontmatter，层文件改为生成的索引 · `src/entries.ts` +2
- [ADR-0030](adr/0030-与-matt-skills-共享存储-决策写-docs-adr-术语归-glossary-md.md) 与 Matt skills 共享存储：决策写 docs/adr/，术语归 GLOSSARY.md
- [ADR-0031](adr/0031-决策当场记录-不限-grill-形式.md) 决策当场记录，不限 grill 形式 · `src/commands.ts` +2
- [ADR-0032](adr/0032-执行分工-能机械判定的给-cli-对话上下文内的给当前会话.md) 执行分工：能机械判定的给 CLI，对话上下文内的给当前会话 · `src/hooks.ts` +1
- [ADR-0033](adr/0033-临时文档生命周期-条目-scratch-草稿-登记三类管理.md) 临时文档生命周期：条目 / .scratch 草稿 / 登记三类管理
- [ADR-0034](adr/0034-可视化-静态-html-会话视图-项目全景.md) 可视化：静态 HTML，会话视图 + 项目全景
- [ADR-0035](adr/0035-老内容转换为-docstrata-格式-不做长期多格式适配.md) 老内容转换为 docstrata 格式，不做长期多格式适配 · `src/commands.ts` +1
- [ADR-0036](adr/0036-命令集收敛-agent-日常只用-record-promote.md) 命令集收敛：agent 日常只用 record / promote · `src/cli.ts`
- [ADR-0037](adr/0037-交付形态-claude-code-skill-cli-留待后续.md) 交付形态：Claude Code Skill，CLI 留待后续
- [ADR-0038](adr/0038-文档须-agent-友好-渐进式披露-小文档-每节摘要-自包含.md) 文档须 agent 友好：渐进式披露、小文档、每节摘要、自包含
- [ADR-0039](adr/0039-核心方法论下沉-references-methodology-md-skill-md-只留路由与.md) 核心方法论下沉 references/methodology.md，SKILL.md 只留路由与骨架
- [ADR-0040](adr/0040-测试反馈统一走-methodology-通用规则-不给契约逐条加维度.md) 测试反馈统一走 methodology 通用规则，不给契约逐条加维度
- [ADR-0041](adr/0041-不枚举封闭项目类型清单-类型是启发式.md) 不枚举封闭项目类型清单：类型是启发式
- [ADR-0042](adr/0042-批量生成用非交互模式开关-不是测试降级策略.md) 批量生成用非交互模式开关，不是测试降级策略
- [ADR-0043](adr/0043-grill-分工-事实-agent-自查-决策才问人-prototype-spike.md) grill 分工：事实 agent 自查，决策才问人 + prototype spike
- [ADR-0044](adr/0044-writing-for-agents-七条质量标准约束-generate-输出.md) writing-for-agents 七条质量标准约束 GENERATE 输出
- [ADR-0045](adr/0045-不做全链路融合-docstrata-不变成-matt-的-fork.md) 不做全链路融合：docstrata 不变成 Matt 的 fork
- [ADR-0046](adr/0046-context-md-不直接作为-knowledge-层载体.md) CONTEXT.md 不直接作为 knowledge 层载体
- [ADR-0047](adr/0047-repo-wiki-不做独立-skill-统一走-docstrata.md) repo-wiki 不做独立 skill：统一走 docstrata

## 踩坑 · gotchas/（有效 7，共 7）

- [GOTCHA-0001](gotchas/0001-completeness-contract-三列模型实测有效-勿改机制.md) completeness contract 三列模型实测有效，勿改机制
- [GOTCHA-0002](gotchas/0002-信息充分的项目整层跳过-grill-全维度-medium-直接生成.md) 信息充分的项目整层跳过 grill：全维度 ≥medium 直接生成
- [GOTCHA-0003](gotchas/0003-开发记忆文件是踩坑金矿-优先级高于-git-log.md) 开发记忆文件是踩坑金矿，优先级高于 git log
- [GOTCHA-0004](gotchas/0004-信息质量问题统一走-source-criticism-四准则-别逐个打补丁.md) 信息质量问题统一走 source-criticism 四准则，别逐个打补丁
- [GOTCHA-0005](gotchas/0005-拿框架术语贴标签前回原文核对-coala-working-memory-概念误用.md) 拿框架术语贴标签前回原文核对：CoALA Working Memory 概念误用
- [GOTCHA-0006](gotchas/0006-index-md-与-agents-md-的边界-两种信息类型不混写.md) INDEX.md 与 AGENTS.md 的边界：两种信息类型不混写
- [GOTCHA-0007](gotchas/0007-index-audit-第三轮实测有效-泛化修正记录.md) index/audit 第三轮实测有效 + 泛化修正记录

## 其他文档

- [prd.md](prd.md)

<!-- docstrata:end -->
