# 决策（ADR）

用户拍板的取舍与被否方案。格式兼容 Matt Pocock 的 ADR。

<!-- docstrata:begin 以下由 docstrata index 生成，手改会被覆盖 -->

有效 33 条，共 58 条。

- [ADR-0001](0001-一个-skill-承载多个子命令-共享同一套生成逻辑.md) 一个 skill 承载多个子命令，共享同一套生成逻辑 · superseded · → ADR-0027 · 别名 D1
- [ADR-0002](0002-层间有依赖顺序-每层可独立触发.md) 层间有依赖顺序，每层可独立触发 · deprecated · 别名 D2
- [ADR-0003](0003-grill-触发条件-缺口驱动.md) grill 触发条件：缺口驱动 · accepted · 别名 D3
- [ADR-0004](0004-grill-动态提问-契约维度稳定-问题临场算.md) grill 动态提问：契约维度稳定，问题临场算 · accepted · 别名 D4
- [ADR-0005](0005-输入是路径-工具自判项目类型.md) 输入是路径，工具自判项目类型 · deprecated · 别名 D5
- [ADR-0006](0006-文档存项目内-docs-约定固定结构-随-git-走.md) 文档存项目内 docs/，约定固定结构，随 git 走 · superseded · → ADR-0029 · 别名 D6
- [ADR-0007](0007-增量更新逐-section-diff-保留人工修改.md) 增量更新逐 section diff，保留人工修改 · superseded · → ADR-0029 · 别名 D7
- [ADR-0008](0008-固定骨架-自由内容.md) 固定骨架 + 自由内容 · accepted · 别名 D8
- [ADR-0009](0009-knowledge-层只整理已有材料-不编造业务规则.md) knowledge 层只整理已有材料，不编造业务规则 · accepted · 别名 D9
- [ADR-0010](0010-信息质量问题走统一方法论-不逐个打补丁.md) 信息质量问题走统一方法论，不逐个打补丁 · accepted · 别名 D10
- [ADR-0011](0011-index-md-是长期记忆的检索入口-不是-working-memory.md) INDEX.md 是长期记忆的检索入口，不是 Working Memory · deprecated · 别名 D11
- [ADR-0012](0012-audit-是生成流程的诊断副产物-不是独立命令.md) audit 是生成流程的诊断副产物，不是独立命令 · deprecated · 别名 D12
- [ADR-0013](0013-新增-prd-层-产品主张-前瞻-intent.md) 新增 prd 层：产品主张，前瞻 intent · accepted · 别名 D13
- [ADR-0014](0014-新增-compact-横切收缩操作-手动触发.md) 新增 compact 横切收缩操作，手动触发 · accepted · 别名 D14
- [ADR-0015](0015-决策记录去黑话-保留四段骨-编号当-handle.md) 决策记录去黑话：保留四段骨，编号当 handle · accepted · 别名 D15
- [ADR-0016](0016-可读性-先修关系链-再修表达.md) 可读性：先修关系链，再修表达 · superseded · → ADR-0048 · 别名 D16
- [ADR-0017](0017-dev-层定位收窄-纯引用-毕业门槛.md) dev 层定位收窄：纯引用 + 毕业门槛 · deprecated · 别名 D17
- [ADR-0018](0018-eval-扩展支持-prd-层-防-verbosity-bias.md) eval 扩展支持 prd 层 + 防 verbosity bias · deprecated · 别名 D18
- [ADR-0019](0019-skill-更名为-docstrata-命令-docstrata.md) skill 更名为 docstrata，命令 /docstrata · accepted · 别名 D19
- [ADR-0020](0020-新增-repo-wiki-层-代码库结构化索引.md) 新增 repo-wiki 层：代码库结构化索引 · superseded · → ADR-0026 · 别名 D20
- [ADR-0021](0021-index-改为条件触发式-context-not-control.md) INDEX 改为条件触发式：context not control · deprecated · 别名 D21
- [ADR-0022](0022-grill-默认-frontier-轮次-可配置逐个.md) grill 默认 frontier 轮次，可配置逐个 · accepted · 别名 D22
- [ADR-0023](0023-删除-eval-质量改由写作规范-人工审阅保障.md) 删除 eval，质量改由写作规范 + 人工审阅保障 · superseded · → ADR-0027 · 别名 D23
- [ADR-0024](0024-新增-update-子命令-变更驱动的增量刷新.md) 新增 update 子命令：变更驱动的增量刷新 · superseded · → ADR-0032 · 别名 D24
- [ADR-0025](0025-compact-时顺带回收-context-md-内容到各层.md) compact 时顺带回收 CONTEXT.md 内容到各层 · superseded · → ADR-0030 · 别名 D25
- [ADR-0026](0026-核心收敛到决策-踩坑-按代码能否推出裁层.md) 核心收敛到决策 + 踩坑，按代码能否推出裁层 · accepted · 别名 D26
- [ADR-0027](0027-形态-确定性-cli-内核-薄-skill-claude-code-plugin.md) 形态：确定性 CLI 内核 + 薄 skill + Claude Code plugin · accepted · 别名 D27
- [ADR-0028](0028-平台-claude-code-优先-cli-保持平台无关.md) 平台：Claude Code 优先，CLI 保持平台无关 · accepted · 别名 D28
- [ADR-0029](0029-存储-条目化-frontmatter-层文件改为生成的索引.md) 存储：条目化 + frontmatter，层文件改为生成的索引 · accepted · 别名 D29 · `src/entries.ts` +2
- [ADR-0030](0030-与-matt-skills-共享存储-决策写-docs-adr-术语归-glossary-md.md) 与 Matt skills 共享存储：决策写 docs/adr/，术语归 GLOSSARY.md · accepted · 别名 D30
- [ADR-0031](0031-决策当场记录-不限-grill-形式.md) 决策当场记录，不限 grill 形式 · superseded · → ADR-0050 · 别名 D31 · `src/commands.ts` +2
- [ADR-0032](0032-执行分工-能机械判定的给-cli-对话上下文内的给当前会话.md) 执行分工：能机械判定的给 CLI，对话上下文内的给当前会话 · accepted · 别名 D32 · `src/hooks.ts` +1
- [ADR-0033](0033-临时文档生命周期-条目-scratch-草稿-登记三类管理.md) 临时文档生命周期：条目 / .scratch 草稿 / 登记三类管理 · accepted · 别名 D33
- [ADR-0034](0034-可视化-静态-html-会话视图-项目全景.md) 可视化：静态 HTML，会话视图 + 项目全景 · accepted · 别名 D34
- [ADR-0035](0035-老内容转换为-docstrata-格式-不做长期多格式适配.md) 老内容转换为 docstrata 格式，不做长期多格式适配 · accepted · 别名 D35 · `src/commands.ts` +1
- [ADR-0036](0036-命令集收敛-agent-日常只用-record-promote.md) 命令集收敛：agent 日常只用 record / promote · accepted · 别名 D36 · `src/cli.ts`
- [ADR-0037](0037-交付形态-claude-code-skill-cli-留待后续.md) 交付形态：Claude Code Skill，CLI 留待后续 · deprecated · 别名 C1
- [ADR-0038](0038-文档须-agent-友好-渐进式披露-小文档-每节摘要-自包含.md) 文档须 agent 友好：渐进式披露、小文档、每节摘要、自包含 · superseded · → ADR-0048 · 别名 C2
- [ADR-0039](0039-核心方法论下沉-references-methodology-md-skill-md-只留路由与.md) 核心方法论下沉 references/methodology.md，SKILL.md 只留路由与骨架 · deprecated
- [ADR-0040](0040-测试反馈统一走-methodology-通用规则-不给契约逐条加维度.md) 测试反馈统一走 methodology 通用规则，不给契约逐条加维度 · deprecated
- [ADR-0041](0041-不枚举封闭项目类型清单-类型是启发式.md) 不枚举封闭项目类型清单：类型是启发式 · deprecated
- [ADR-0042](0042-批量生成用非交互模式开关-不是测试降级策略.md) 批量生成用非交互模式开关，不是测试降级策略 · accepted
- [ADR-0043](0043-grill-分工-事实-agent-自查-决策才问人-prototype-spike.md) grill 分工：事实 agent 自查，决策才问人 + prototype spike · accepted
- [ADR-0044](0044-writing-for-agents-七条质量标准约束-generate-输出.md) writing-for-agents 七条质量标准约束 GENERATE 输出 · superseded · → ADR-0048
- [ADR-0045](0045-不做全链路融合-docstrata-不变成-matt-的-fork.md) 不做全链路融合：docstrata 不变成 Matt 的 fork · accepted
- [ADR-0046](0046-context-md-不直接作为-knowledge-层载体.md) CONTEXT.md 不直接作为 knowledge 层载体 · deprecated
- [ADR-0047](0047-repo-wiki-不做独立-skill-统一走-docstrata.md) repo-wiki 不做独立 skill：统一走 docstrata · deprecated
- [ADR-0048](0048-写作规范分三层-写什么-怎么写-写完读者测试.md) 写作规范分三层：写什么、怎么写、写完读者测试 · accepted · `skills/docstrata/references/writing.md` +1
- [ADR-0049](0049-stop-hook-每轮触发-新过期条目拦一次-拍板未记录提醒一次.md) Stop hook 每轮触发：新过期条目拦一次，拍板未记录提醒一次 · accepted · `src/hooks.ts` +2
- [ADR-0050](0050-决策当场记录-record-注入规则-拍板时刻提醒.md) 决策当场记录：record + 注入规则 + 拍板时刻提醒 · accepted · `src/hooks.ts` +2
- [ADR-0051](0051-部分推翻用-amends-指向旧条目-旧条目保持有效-正文不改.md) 部分推翻用 amends 指向旧条目，旧条目保持有效、正文不改 · superseded · → ADR-0054 · `src/entries.ts` +3
- [ADR-0052](0052-index-全列决策标题-踩坑按代码位置列编号.md) INDEX 全列决策标题，踩坑按代码位置列编号 · accepted · `src/index-gen.ts`
- [ADR-0053](0053-迁移用台账逐单元登记去向-归档前由-cli-校验.md) 迁移用台账逐单元登记去向，归档前由 CLI 校验 · accepted · `src/ledger.ts` +1
- [ADR-0054](0054-部分推翻直接改写旧条目正文-整条推翻才新建条目取代.md) 部分推翻直接改写旧条目正文，整条推翻才新建条目取代 · accepted · `src/check.ts` +1
- [ADR-0055](0055-路线重心-先减少每天要改的文档-再谈过期检测.md) 路线重心：先减少每天要改的文档，再谈过期检测 · accepted
- [ADR-0056](0056-加入现状文档-固定短骨架-每次整体重写.md) 加入现状文档：固定短骨架，每次整体重写 · accepted
- [ADR-0057](0057-过期检测保持文件级哈希-不引入符号级绑定.md) 过期检测保持文件级哈希，不引入符号级绑定 · accepted · `src/stale.ts` +1
- [ADR-0058](0058-使用对象-先只满足作者自己的工作流.md) 使用对象：先只满足作者自己的工作流 · accepted

<!-- docstrata:end -->
