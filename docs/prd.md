# PRD — docstrata

> docstrata 是项目级 context 管理工具。它把 vibe coding 中用户拍板的决策和踩过的坑当场固化成仓库里的条目。确定性代码保证它们不漏记、不过期、被 agent 读到，让需求决策稳定地作用到 agent 的产物上。

last-verified: 2026-10-28 | prd.md 73 行

## 定位

docstrata 管理一个项目的 context：仓库里的文件，对模型无状态，不是运行时 memory，也不是跨项目的全局记忆。核心只记代码推不出来的两类东西：**决策**（含被否方案）和**踩坑**。代码能推出的概览类内容交给 CLI 零成本生成，或干脆不写。

形态是"确定性 CLI 内核 + 薄 skill + hooks"：能机械判定的事交给代码（扫描、校验、过期检测、索引生成、状态管理）。模型只做需要判断的事：grill、裁决、写条目正文。

与相邻工具的差异：

- **vs spec 框架（spec-kit / BMAD / OpenSpec）**：它们编排需求→任务→实现全流程。docstrata 只管 context，执行交给 agent 和工程 skills。
- **vs memory 服务（claude-mem / OpenViking / Hy-Memory）**：它们是用户级、LLM 提炼、向量检索的记忆。docstrata 是项目级、随 git 走、确定性索引导航。
- **vs 代码 wiki（openwiki / DeepWiki）**：它们让模型写代码库散文。docstrata 认为代码能推出的内容对 agent 收益有限，只生成薄索引。
- **与 Matt Pocock skills 互补**：Matt 管执行纪律；docstrata 与其共享 `docs/adr/` 和 `GLOSSARY.md`，补上过期检测、当场记录、踩坑、可视化。

## 目标用户

用 coding agent（主力 Claude Code）结对开发、跑长周期项目的人。主要读者是 agent；人通过可视化了解 context 现状，而不是逐份读文档。

## 价值主张与优先级原则

核心主张：用户的需求决策是最高杠杆的输入，docstrata 负责让它被可靠记录、保持新鲜、在该读的时候被 agent 读到。

优先级原则（用来裁决"该不该加某个机制"）：

- **只记代码推不出的**：决策理由、被否方案、踩坑。与代码或已有文档冗余的内容会让 agent 变差（arXiv:2602.11988）。
- **确定性优先**：能由代码判定的不交给模型；规则写成 CLI 校验或 hook，而不是文字指令。
- **高封装**：agent 可见的入口越少越好，日常只有 `record` / `promote`。
- **当场记录 > 事后回忆**：决策在拍板时写下。
- **增量更新，保留手改**：更新只改有实质变化的部分，不全量重写。
- **按需加载 > always-on**：会话开始只注入轻量 INDEX，条目按需打开。
- **约束可废弃**：每条强制机制注明防的是哪种失误，模型变强后可删。
- **郑重操作手动**：自动化默认开启但可关；改写或删除内容的操作（compact、迁移确认）由用户触发。
- **诚实 > 完整**：事实与推断分开标注，宁缺毋造。

## 功能范围

- **条目化 context**：决策、踩坑一条一个文件，frontmatter 记状态、取代关系、对应代码、核实 commit；层文件是生成的索引。
- **当场记录**：`record` 一步写入；会话开始注入规则；用户回答选择题后本轮没有记录时提醒补录，覆盖任意形式的 grill 与拍板。
- **过期检测**：条目 sources 覆盖的文件内容（含未提交改动）与核实时不同即判定过期，由 CLI 计算。
- **会话 hooks**：开始注入 INDEX、记录 context 读写、结束时硬性规则拦一次。
- **临时文档治理**：草稿进 `.scratch/` 并可晋升为条目；长期文件登记类型；多版本标当前版；`triage` 清理存量。
- **可视化**：静态 HTML，会话视图（读了 / 改了 / 应读未读）与项目全景（类型、状态、过期、未登记、膨胀）。
- **转换接入**：`init` 少量自动转换已有 context，规模大时 `migrate` 手动转换。
- **可选层**：prd（产品意图）、knowledge（业务原始材料索引），由 skill 引导生成。

## 非目标

- **不做全流程编排**：任务拆分、代码生成、测试交给 agent 与工程 skills。
- **不做运行时 / 全局 memory**：对话即时经验由 agent 运行时自己写。
- **不让模型写代码库散文 wiki**：只生成薄索引。
- **不做长期多格式适配**：已有 context 转换为 docstrata 格式，不维护外部格式的兼容层。
- **不做行为约束文件**：AGENTS.md / CLAUDE.md 的操作契约不归 docstrata 管。
- **暂不做平台集成与静态站发布**：不接 Notion / Confluence，仅支持本地文件 + URL。
- **knowledge 不从代码逆推业务规则**：只整理用户提供的原始材料。
- **用户无需声明项目类型**：工具按文件树自行判断，探索策略相同。

## Roadmap

按近→远排列。

- **2026-10-28 定向（v3）**：完成方向 grill，决策见 ADR-0026 至 ADR-0036（`docs/adr/`，别名 D26–D36）。
- **第 1 期**：条目数据模型、`record`、CLI 生成 INDEX、`check`、Claude Code hooks（注入 + 结束拦截）、skill 重写、`init` / `migrate`，在一个真实项目试点。
- **第 2 期**：`view` 可视化与 context 读写记录；会话边界提取漏记候选，下次会话开始由用户确认（ADR-0050）。
- **第 3 期**：`triage` / `promote` 临时文档治理。
- **第 4 期**：tree-sitter 版 repo-wiki 索引。
- **之后**：Codex / Cursor 等平台的 hooks 适配。

## 变更记录
- 2026-10-28 v3 重写：定位收敛为"决策 + 踩坑"的项目级 context 管理；形态改为 CLI 内核 + 薄 skill + hooks；原则"手动 > 自动"改写为"确定性优先、郑重操作手动"[过期]；wiki 移出功能范围；Roadmap 换为四期计划
- 2026-08-07 v2 定位升级为 Project Context System；新增 repo-wiki 层、context contract、facts/decisions 分离、frontier grill
- 2026-06-24 首次生成（dogfood 新增的 prd 层；产品主张前瞻 intent，与 requirements 的已发生决策分离）
