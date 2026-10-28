# Requirements — docstrata

> 一个 Agent Skill，按知识性质分层为任意项目生成/维护文档。本文件是本项目自身的需求共识，由结对 grill 过程产出（Episodic 层：记录"约定了什么、为什么这样定"，只增不改写）。
>
> 产品主张（要做成什么、roadmap）见 [docs/prd.md](prd.md)——本文件只记已发生的事实，前瞻愿望归 PRD。

last-verified: 2026-10-28 | requirements.md 331 行

## Background

需求方有大量形态各异的项目（全栈服务、Dify DSL 应用、CLI/MCP 服务、Skill 形态等），需要一套 agent 时代的工具自动生成/维护文档。市面无单一工具能覆盖全部需求 `[推断]`（基于调研，未穷尽市场），但可用四个对应知识层的能力组合解决。

理论锚点：

- **CoALA**（Sumers et al., Princeton/CMU, TMLR 2024, arXiv:2309.02427）：Agent 记忆架构。三类**长期记忆**（Episodic / Semantic / Procedural）存持久知识；**Working Memory** 是"为当前决策周期维护活跃信息的中央枢纽"（原文：*central hub connecting different components*），知识从长期记忆被 retrieved into working memory 以支撑推理。它是运行时的临时中转，不是知识本身的存放处。
  - **我们的映射**：五层文档对应三类长期记忆（见下表）。Working Memory 是 agent 运行时的 context，**文档工具不生产它**；我们能做的是给它一个高效检索五层长期记忆的入口（`docs/INDEX.md`），优化 retrieval 路径，而非实现 working memory 本身。详见 D10。
- **Diátaxis**（diataxis.fr）：文档四象限（tutorial/how-to/reference/explanation），验证"固定骨架+自由内容"有效。
- **Anthropic Agent Skills**：渐进式披露三层加载（metadata → SKILL.md → references）。

## Goals

1. 为任意项目按需生成各层文档之一或全部。
2. 工具自动探索项目上下文，仅在信息有缺口时才向人类提问（grill）。
3. 把人类当作获取 context 的一种工具，而非每次都从头问。
4. 增量更新，保留人类手改内容。
5. 做成通用工具供团队使用，有价值则开源。

## Non-goals

- 不限定项目类型，工具自行判断，用户无需声明。
- Knowledge 层不从代码逆推业务规则（实用性存疑，明确不做）。
- 第一版不做平台 API 集成（Notion/Confluence 等），仅支持本地文件 + URL。
- 第一版不做文档发布/静态站导出（CLI 发布能力留待后续评估）。

## 分层定义与 CoALA 映射

五层（wiki/repo-wiki/requirements/knowledge/dev）对应 CoALA 的**长期记忆**（持久知识），不含 Working Memory（那是 agent 运行时 context，见理论锚点与 D10）。`prd` 是这五层之上的**前瞻产品意图**，不属 CoALA 记忆三类（它是当下主张，不是已沉淀记忆），见 D13。

| 子命令 | 类型 | 本质 | 受众 | 内容来源 |
|---|---|---|---|---|
| `prd` | 前瞻 intent（非 CoALA） | 产品主张：定位/价值/功能范围/roadmap | 产品负责人 + agent（对内） | 人定主张，AI 整理 |
| `wiki` | Semantic | 系统全景，快速理解整个系统 | 所有人（含业务，对外） | AI 生成，从代码/需求推导 |
| `repo-wiki` | Semantic（代码缓存） | 代码库索引：架构/模块/技术栈/数据流 | coding agent + 开发者 | 扫描脚本 + AI 语义描述（D20） |
| `requirements` | Episodic | 需求方与开发者的共识约定 + 开发计划（决策留痕：责任与决策） | PM + 开发 | 部分原始需求 + 部分 AI 整理 |
| `knowledge` | Semantic | 业务专属原始材料库（规章制度、业务规则等 raw data） | 技术 + 业务 | **已有文档为主，AI 整理+索引** |
| `dev` | Procedural | 开发推断与实践结论（推断/实践事实，非原始事实） | 开发 + 维护者 | AI 生成，从代码+需求+知识推导 |

wiki 与 knowledge 同属 Semantic 层但视角不同：wiki 是"系统能做什么"，knowledge 是"做这件事需要的业务背景知识"。prd 与 wiki 在定位/价值上重叠，以 prd 为源、wiki 引用不复制（见 D13）。

## 关键决策（决策留痕）

> 决策记录用四段骨：决策 · 背景 · 备选 · 后果。编号（D1…）是项目里实际流通的交叉引用 handle（commit/对话/文档都在引），保留。去掉的是 ADR/BDR 这类术语黑话，不是结构本身（见 D15）。

### D1 — 一个 skill，多个子命令

一个 skill、多个子命令，共享同一套"探索→评估缺口→grill→生成"逻辑，避免拆成四个 skill 重复维护。

用 SKILL.md 路由表分派，各层契约放 references/ 渐进加载。

- 命令：`/doc wiki | requirements | knowledge | dev | all`
- 支持显式指定单层，也支持 `all` 一键全生成。
- 后续扩展：D13 加 `prd` 层、D14 加 `compact` 收缩操作、D20 加 `repo-wiki` 层。当前操作入口 `/docstrata`（D19），完整列表 `/docstrata prd | requirements | knowledge | wiki | repo-wiki | dev | index | compact | update | all`。一 skill 多子命令的结构不变。

### D2 — 层间有依赖顺序，但每层可独立触发

层与层之间有上下游（requirements → wiki/knowledge → dev），跑单层时不强制先跑上游；上游层若存在则自动引用。

### D3 — Grill 触发条件：缺口驱动

先探索、后提问——只有契约维度填不满时才 grill。

工具先自动探索上下文（读文件/现有文档/代码），把信息映射到每层的 **completeness contract**（信息维度），仅对缺失/低置信维度动态提问。信息够则跳过 grill 直接生成。默认用 frontier 轮次（每轮问出所有已解锁问题，3-5 轮完成），可配置为一次一个。附 AI 推荐答案。见 D22。

### D4 — Grill 方法论：动态提问，不用固定清单

契约维度稳定，具体问题临场算——不用固定必问清单。

每层声明一份 completeness contract（稳定的信息维度），具体问什么由"契约维度 − 已探索信息 = 缺口"临场算出。场景灵活，契约稳定。

各层 completeness contract：

- **PRD**：定位 · 目标用户 · 价值主张与优先级原则 · 功能范围 · 非目标 · roadmap（D13 新增）
- **Wiki**：系统存在的理由 · 目标用户 · 核心能力边界 · 关键概念 · 如何上手
- **Requirements**：原始需求意图 · 共识约定 · 开发计划 · 关键取舍
- **Knowledge**：原始材料来源 · 业务规则提炼 · 分类索引
- **Dev**：需求→实现的推导链 · 实践得出的事实 · 已验证/已否定的方案

### D5 — 输入是路径，工具自判项目类型

用户只给目录路径，项目类型由工具自己判断。

输入一个目录（代码仓库或文档目录均可）。对工具而言都是文件树，探索策略相同，用户无需声明类型。

### D6 — 文档存项目内，约定固定结构

文档落在项目内 `docs/`，结构固定，随 git 走。

```
docs/
├── prd.md                # 产品主张（D13 新增）
├── wiki.md
├── repo-wiki.md          # 代码库索引（D20 新增）
├── requirements.md
├── knowledge/
│   ├── knowledge.md      # 整理后的索引（导读层）
│   ├── raw/              # 本地原始文档（不改动）
│   └── sources.yaml      # 外部 URL 列表
├── dev.md
└── INDEX.md              # coding agent 检索入口
```

随 git 提交。需要分发到别处由用户自行复制。归档冷存放 `docs/archive/`（compact 折叠的时间线/被取代决策，见 D14）。

### D7 — 增量更新，保留手改

再次生成时 diff 现有文档，只改有实质变化的部分，保留人工修改。

再次触发已存在的层：diff 现有文档与当前上下文，只重写有实质变化的段落，文末记录更新时间与变更摘要。不全量重写。

### D8 — 固定骨架 + 自由内容

section 标题固定（增量锚点 + 跨项目一致），内容由 AI 按上下文生成。

每层有约定 section 标题（增量更新的锚点 + 跨项目一致性），section 内容由 AI 按上下文生成，不是填表。

### D9 — Knowledge 层只整理不生成

knowledge 只整理已有材料，不从零编造业务规则。

用户把原始材料放 `docs/knowledge/raw/`（任意格式）或在 `sources.yaml` 列 URL。工具扫描后生成结构化 `knowledge.md`：每份材料的摘要、关键规则提炼、标签分类、原文件链接。原始文件不动。其他层引用 knowledge.md 摘要，无需重读原始 PDF。

### D10 — 信息批判方法论统一处理信息质量问题

信息质量问题走统一方法论，不靠逐个打补丁。

统一由 `references/source-criticism.md` 四准则处理：来源可信度排序、矛盾处理、认知状态标注、打破 LLM 先验偏向。理论来源经实测精简，砍掉过度设计（完整 ACH、Admiralty 双轴打分、Wang&Strong 全维、W3C PROV）。EXPLORE/MAP/GENERATE 三步引用它。

### D11 — INDEX.md 是长期记忆的检索入口，非 Working Memory 层

INDEX.md 是 coding agent 检索四层长期记忆的轻量导航，不是 Working Memory 本身。

`docs/INDEX.md` 是给 coding agent 的文档导航索引（轻量指针，指向各层，不复制内容）。

CoALA 的 Working Memory 是 agent **运行时**的活跃 context 中央枢纽，文档工具不生产它。INDEX.md 只是优化 agent 检索四层**长期记忆**的入口，服务于 working memory 的装填，本身不是那一层。

边界（明确不做）：运行时动态 memory（对话提炼的踩坑/经验，如 Anthropic memory tool、Mem0、Qoder 的"记忆"）由 agent 运行时自己写，不由本工具生成：避免功能越界。

与 AGENTS.md 的关系：AGENTS.md（事实标准，AAIF 治理）是"怎么干活"的操作契约（命令、约定、红线），定位是精简（实证 ≤150 行，过长反降低 agent 成功率，arXiv:2602.11988）。INDEX.md 是"知识在哪"的导航，两者信息类型不同，不混写。

### D12 — audit 是生成流程的诊断副产物，非独立命令

audit 是生成流程末尾的诊断报告，不是独立命令。

生成过程中 source-criticism 本就会发现跨 context（代码/git/文档/规范文件）的冲突、过期、缺口。把这些汇总成流程末尾的一份"信息健康诊断报告"输出给用户：产出的是判断而非文档。零额外命令。否决了独立 `/doc audit`：我们的结果物是文档，再生成一份文档是冗余；audit 的独特价值是"信任评估/事实说明"，适合做副产物。

### D13 — 新增 prd 层（产品主张，前瞻 intent）

- **决策**：增加 `prd` 层，专门承载产品主张——定位、目标用户、价值原则、功能范围、非目标、roadmap——产出 `docs/prd.md`，放在依赖链最上游。
- **背景**：原来的四层只管"已经定了什么"，缺一个说清楚"要做成什么"的源头；grilling 卡在产品方向时，没有文件可参照。
- **备选**：把产品愿望写进 requirements 的决策记录——否决。下次会话很容易把"还没定的想法"当成"已经拍板的事"。
- **铁律**：prd 记主张（认知更新时直接重写），requirements 记事实（只增不改写）。**prd 不写历史，requirements 不写愿望。**「考虑过 X 但放弃」是事实 → requirements；「未来要支持 Y」是主张 → prd。
- **非 CoALA**：CoALA 三类是已沉淀的长期记忆，prd 是当下前瞻主张，是四层之上的意图锚点。不进 always-on context，同走 INDEX 按需加载，grilling 卡住才读。
- **后果**：prd 与 wiki 在定位/用户/价值上重叠，**以 prd 为源、wiki 引用不复制**——两处各写一份迟早漂移；项目没有 prd 时，wiki 自行覆盖这些维度。

### D14 — 新增 compact 横切收缩操作

- **决策**：增加 `compact` 操作，手动触发（`/doc compact [层]`），用来收缩膨胀的层文档。不自动催、不自动跑。
- **背景**：五步循环只有增量更新，只增不减。长期跑下来，dev 会按日期堆成工程实录，requirements 会无限叠决策；实测单一 markdown + 自由写回会变乱、前后矛盾。
- **核心操作**：先压（丢 code/git 可复原项 + 去重 + **按主题归并**日期块）→ 再拆（压完仍超限才分文件）→ 归档不删（移 `docs/archive/`，可 rehydrate）。
- **毕业门槛**：长期记忆只留 code+git log 复原不出来的——坑、被否方案+原因、非显然决策理由。叙事/统计/一次性流水/working memory 泄漏物丢弃。
- **保真**：叙事可压，硬事实（配置值/错误码/版本号/命令/裁决结论）逐字保留，认知标注不丢。
- **后果**：增量更新管"只增"，compact 管"收缩"，两个合起来才是长期记忆闭环；STAMP 顺手标行数当被动体量信号，由用户判断要不要 compact。

### D15 — 决策记录去黑话，保留四段骨 + 编号当 handle

- **决策**：requirements 里的决策记录保留四段结构（决策/背景/备选/后果），去掉 ADR/BDR 这类术语；编号（D1…）继续当交叉引用 handle。
- **背景**：grill-with-docs 的 ADR 结构（上下文/决策/备选/后果）好用，但"ADR""BDR"对读者是噪音；编号已经在 commit、对话、其他文档里流通了。
- **备选**：再引入 BDR（业务决策记录）等术语做分类——否决，多一层黑话，收益为零。编号 + 四段骨够用。
- **后果**：compact 折叠决策时保留编号，删了会断引用；去掉的是术语，不是编号。

### D16 — 可读性：先修关系，再修表达

- **决策**：doc-conventions 加可读性约束——可选**向上指针**（条目链回上游 requirements/prd）+ **两段式**（自然语言摘要在前、密集细节在后）+ **可读性预算**（箭头链/嵌套括号/slug 上下文设上限）+ 声明式可判定写法。
- **背景**：实测反馈文档"读起来累"。主因是关系链断了——找不到背景和原始需求的映射，理解成本高；次因才是文风太密太干。
- **后果**：表达问题先查关系链，再改文风。文档面向 agent 为主、人偶尔读，两段式两边都能兼顾。

### D17 — dev 层定位收窄：纯引用 + 毕业门槛

- **决策**：dev 层定位收窄为"纯引用、agent 面向"。毕业门槛：只记 code+git log 复原不出来的事实。`现状快照`、`本期进度`这类在途易失状态不写 dev。
- **背景**：长期项目的 dev 容易被运行时记忆污染——比如 claude code 自身记忆——变成臃肿 devlog，混进叙事、统计、一次性流水、进度快照。
- **后果**：进度追踪走 loop 工作区/todos，不写 dev.md。dev 膨胀时 compact 收得最狠。

### D18 — eval 扩展支持 prd 层 + 防 verbosity bias

- **决策**：eval 扩展支持 prd 层——加 `rubric/prd.md`（按 intent 文档校准 source_fidelity/epistemic_accuracy，layer_specific 考核可判定性 + 主张/事实分离）、structure_gate 加 prd 骨架与白名单、tests.yaml 加 prd 用例、`_judge.md` 加"只按 rubric 打分、不被表面特征带偏"。
- **背景**：prd 是 intent 文档，不像其余层能靠代码溯源，需要单独校准的评分维度；LLM judge 还有 verbosity/style bias。
- **后果**：prd 层进打分闭环；eval 仍 reference-free——项目本身是 ground truth，不维护 golden answer。

### D19 — skill 更名为 docstrata

- **决策**：skill 名 `doc` → `docstrata`，用户命令 `/doc` → `/docstrata`，仓库目录 `skill/doc/` → `skill/docstrata/`。
- **背景**：`doc` 过于泛化，和任意「文档操作」混淆；项目已名 docstrata，skill 名应对齐产品。
- **备选**：保留 `/doc` 作 alias——否决，双入口增加认知负担。
- **后果**：历史决策（D1/D12/D14 等）里出现的 `/doc` 是决策当时的事实，不 retroactive 改写。当前操作入口统一 `/docstrata {子命令}`，如 `/docstrata wiki`、`/docstrata compact dev`。

### D20 — 新增 repo-wiki 层（代码库结构化索引）

- **决策**：新增 `repo-wiki` 层，产出 `docs/repo-wiki.md`，EXPLORE 阶段调用 `scripts/scan-codebase.py` 输出结构化 JSON（目录树、import 关系、模块边界、PageRank、技术栈），LLM 在 GENERATE 阶段补充语义描述和 Mermaid 架构图。
- **背景**：coding agent 进入项目时最缺的是代码层面的全局认知——架构/模块/数据流。之前只有 wiki（业务语言）和 dev（工程踩坑），没有面向 agent 的代码结构索引。
- **后果**：repo-wiki 与 wiki 平行（互不依赖），同属 Semantic 层但视角不同：wiki 是"系统能做什么"，repo-wiki 是"代码怎么组织的"。CoALA 映射表从四层扩展到五层。

### D21 — INDEX 改为条件触发式（context not control）

- **决策**：INDEX.md 的 Context Contract 从"准入/准出强制清单"改为条件触发式指针：根据 agent 当前任务自行判断是否需要读某层，不是每次开工前走一遍流程。
- **背景**：原版"开发前必须读 X、开发后必须写 Y"是控制语言，与 prd 的非目标（"不做行为约束"）矛盾，也与 docstrata 的定位（提供 context，不指挥执行）不一致。
- **后果**：INDEX.md 从"仪式清单"变成"上下文触发器"——agent 遇到特定场景时知道去哪读，新认知知道该写到哪。

### D22 — GRILL 默认 frontier 轮次

- **决策**：GRILL 默认采用 frontier 轮次（每轮问出所有前置条件已满足的问题），可配置为一次一个。
- **背景**：逐个提问在维度多时轮次太多，用户等待成本高。frontier 批量解锁，通常 3-5 轮完成。
- **后果**：D3 更新，frontier 为默认；用户可在 CLAUDE.md/AGENTS.md 声明 `grill-style: one-at-a-time` 退回逐个模式。

### D23 — 删除 eval，writing-for-agents 质量标准替代

- **决策**：删除 `eval/` 目录及相关评测机制。生成质量改由 writing-for-agents 原则（doc-conventions.md）约束，实际使用中的人工审阅替代自动评分。
- **背景**：eval 在实际迭代中收益低于维护成本——rubric 调校本身需要大量精力，reference-free 评分对文档质量的区分度有限。
- **后果**：D18 成为历史记录（eval 曾支持 prd 层）。质量保障从自动评分转向写作规范约束 + 人工审阅。

### D24 — 新增 update 子命令（变更驱动的增量刷新）

- **决策**：新增 `update` 横切操作，检测项目变更 → 映射受影响的层 → 报告 → 确认后批量刷新。支持 `--auto`（跳过确认）和 `--dry-run`（只报告）。
- **背景**：v2 的 Context Triggers（D21）解决了"开发后新认知该往哪写"的指引问题，但缺少"写完之后哪些层需要同步"的主动检测。`all` 是暴力全刷，不区分哪些层受影响。workflow 的"结尾自驱"需要一个变更感知的增量刷新机制。
- **备选**：全自动 git hook 每次 commit 触发——延后。LLM 生成有 token 成本，每次 commit 都跑不现实。`update --auto` 预留了这个路径。
- **后果**：D1 子命令列表扩展为 `/docstrata prd | requirements | knowledge | wiki | repo-wiki | dev | index | compact | update | all`。workflow 闭环：开发前 INDEX 触发读 → 开发中 Matt skills → 开发后 `update` 检测并刷新。

### D25 — CONTEXT.md 回收机制（compact 时执行）

- **决策**：compact 时顺带回收 CONTEXT.md 的内容到 docstrata 各层：术语 → knowledge Glossary，ADR → dev 层，模块描述 → 标记 repo-wiki 需刷新。回收后 CONTEXT.md 本身不删不改。
- **背景**：Matt domain-modeling 维护的 CONTEXT.md 是工作面文件（快照），docstrata 各层是权威源。两者内容会逐渐漂移，需要定期同步。
- **备选**：每次跑 `update` 时自动回收——否决。CONTEXT.md 变更频率高，每次都回收噪音大。compact 是低频的人工触发操作，适合做这种整理。
- **后果**：compact.md 新增"CONTEXT.md 回收"章节。CONTEXT.md 继续由 Matt skills 维护，docstrata 只读取不写入。

### D26 — 核心收敛到"决策 + 踩坑"，按"代码能否推出"裁层

- **决策**：docstrata 的核心价值收敛到代码推不出来的两类 context：决策（含被否方案）与踩坑。各层去留：决策、踩坑为核心；prd、knowledge 保留为可选层；**删除 wiki 层**；repo-wiki 改为 CLI 生成的薄索引（目录/模块/入口，不由模型写散文）；INDEX 改为 CLI 生成。
- **背景**：作者长期使用发现 wiki 对 coding agent 无可见正向作用。ETH 研究（arXiv:2602.11988）实测：仓库概览类 context 文件不提升成功率、成本 +20%，有害性来自与已有信息冗余；WikiBench 显示 wiki 只在"与源码同用"时作为索引起点有效，单独使用明显更差。
- **备选**：维持 7 层只提升质量——否决，补不上"agent 用不上"的根因。repo-wiki 一并删除——否决，CLI 零成本生成的索引仍有"起点"价值。
- **后果**：D20 的 repo-wiki 生成方式（脚本 + LLM 补语义）[过期]；wiki 相关的 D13 后果段（wiki 引用 prd）随 wiki 删除失效。给人看的全景交给可视化（D34）。

### D27 — 形态：确定性 CLI 内核 + 薄 skill + Claude Code plugin

- **决策**：用 CLI 承担一切可机械判定的工作（扫描、校验、过期检测、INDEX/索引生成、状态管理）；skill 只保留需要模型判断的部分（grill、裁决、写条目正文）；Claude Code 端用 plugin 打包 hooks 与 skill。封装程度要高，agent 需要手动执行的步骤越少越好。CLI 用 TypeScript/Node，npm 分发，代码解析用 tree-sitter。
- **背景**：纯 skill 依赖模型自觉执行流程，项目越大越漏步骤。业界共识（OpenAI harness engineering、Anthropic "a real guardrail needs to be deterministic"、Blueprint First arXiv:2508.02721）是流程与校验交给确定性代码，模型只做稀疏判断。
- **备选**：纯 skill 写更细的规则——否决，解决不了漏步骤。openwiki 式完整 MCP 运行时——否决，工程量过大。Python/Go 实现——选 TS：Claude Code 环境必有 Node，与 plugin/Agent SDK 同生态。
- **后果**：D1（一个 skill 承载全部子命令）与 D23（质量只靠写作规范约束）[过期]。每条强制机制需注明它防的是哪种失误，模型变强后可删（Anthropic 2026-07 删除 Claude Code 80% 系统提示无损）。

### D28 — 平台：Claude Code 优先，CLI 保持平台无关

- **决策**：hooks 与可视化先只做 Claude Code；CLI 内核不绑平台，后续为 Codex/Cursor 等补适配层。
- **背景**：hooks/plugin 能力 Claude Code 最成熟，作者主力使用 Claude Code；作者预计后续需要多平台。
- **后果**：Constraints 中"跨 agent 平台同等可用"降级为"基础能力（CLI + skill）跨平台，增强能力 Claude Code 先行"。

### D29 — 存储：条目化 + frontmatter，层文件改为生成的索引

- **决策**：决策与踩坑一条一个文件，frontmatter 记录 id、status、supersedes、sources（对应代码路径）、verified-at（核实时的 commit）。`requirements.md` / `dev.md` 改为 CLI 生成的索引（一条一行），agent 先读索引再按需打开条目。
- **背景**：实测项目里 dev.md 629 行、requirements.md 526 行；整文件存储导致只能靠 compact 收缩、无法按条判定过期/取代、agent 一读就是全文。
- **备选**：保持一层一个大文件只加文件级 frontmatter——否决。
- **后果**：D6 目录结构与 D7 逐 section diff 的增量更新方式 [过期]；`last-verified` 日期改由 `verified-at` commit 承担，过期检测由代码判定（STALE arXiv:2605.06527：模型自判记忆失效的准确率上限约 55%）。

### D30 — 与 Matt skills 共享存储：决策写 `docs/adr/`，术语归 `GLOSSARY.md`

- **决策**：决策条目写入 Matt 的 `docs/adr/NNNN-slug.md`，格式兼容 Matt（正文可短至一段），docstrata 只在 frontmatter 追加可选字段；`docstrata record` 的记录门槛比 Matt 宽（用户拍板的取舍都记），Matt 的 domain-modeling 照常写更严门槛的 ADR，两者共存。术语归 Matt 的 `GLOSSARY.md`。旧 D 编号在迁移时作为别名保留。
- **背景**：Matt skills 改版后 `CONTEXT.md` 更名 `GLOSSARY.md`，决策写 `docs/adr/`，工程 skills 开工前会读二者。docstrata 若另建决策目录会与 ADR 重复记录。
- **备选**：各管各的、CLI 统一索引——否决，双写。docstrata 收编 ADR——否决，与 Matt 抢写入口。
- **后果**：D25（compact 时回收 CONTEXT.md）[过期]；D15 编号格式由 `D1` 过渡到 ADR 的 `0001`，handle 以别名延续。

### D31 — 决策当场记录，不限 grill 形式

- **决策**：三层机制：① `docstrata record` 一步写入条目（模板、自动编号、校验）；② 会话开始注入一行规则——用户拍板即 record，docstrata 自己的 grill 每轮结束自动写入；③ 会话结束兜底：CLI 先做廉价过滤（本次有实质性用户回复），再由当前会话模型自查是否有已确认未记录的决策或踩坑，有则拦一次要求补录或声明无需记。
- **背景**：开发中的决策多发生在 Matt 的 grilling、grill-me、grill-with-docs 或自由对话里，不在 docstrata 自己的 grill 中。会话结束时回忆受长上下文稀释影响，当场记录更可靠。
- **备选**：只在会话结束时从会话日志统一提取——否决，日志过长且无法回头问用户。
- **后果**：兜底判断交给当前会话模型而非格式匹配，以覆盖任意形式的拍板。

### D32 — 执行分工与自动化程度

- **决策**：能机械判定的交给 CLI；需要对话上下文的（记决策、记踩坑）由当前会话完成，hook 负责督促与验收；无需对话上下文的重活（compact、audit）交给 subagent。hooks 默认开启：会话开始注入 INDEX、记录 context 读写；会话结束触发硬性规则时拦一次（可配置关闭），其余只报告；compact 仍手动。
- **背景**：subagent 不能向用户提问，且 Anthropic 2026-10 建议能并回主循环的不拆 subagent；拦截是保证流程不被跳过的最低成本手段。
- **后果**：prd 原则"手动 > 自动"改写为"确定性优先、郑重操作手动"。D24 的 `update` 由 `check` 取代 [过期]。

### D33 — 临时文档生命周期：三类管理

- **决策**：① 正式条目由 CLI 管理；② 草稿（方案、调研、测试记录）统一放 `.scratch/<主题>/`（gitignore），用 `docstrata promote` 把结论晋升为正式条目（新建 / 佐证 / 细化 / 纠正四种动作），草稿随后删除；③ 长期非条目文件（ADR 以外的契约、runbook、原始资料、评测数据）须登记类型，登记后自动进 INDEX，未登记的由 CLI 列出；同主题多版本必须标明当前版；数据类不做过期检查。已堆积的文件用 `docstrata triage` 清理（CLI 列信号，模型给建议，用户批量确认）。
- **背景**：盘点 6 个真实项目，层外文档约 250 个：`.scratch/` 已自然成为草稿区；`docs/` 下子目录未进 INDEX、对 agent 隐身；同主题多版本无标记是最大风险。Matt 的 spec 设计为用完即删，阿里 ReMe 用"目录即生命周期"实现草稿升格。
- **后果**：compact 的职责收窄为合并重复或过时条目。

### D34 — 可视化：静态 HTML，两个视图

- **决策**：`docstrata view` 生成本地静态 HTML。会话视图：本次读了 / 改了哪些 context，以及应读未读（改动代码命中某条目的 sources 但未读）。项目全景：所有 context 的类型、状态、过期、未登记、膨胀。数据来自 hooks 记录（`.docstrata/trace/`，gitignore）与条目 frontmatter。
- **背景**：人没有精力逐份审阅分层文档；Cursor 社区高频需求"agent 读了哪些 context"官方未解决；ContextBench（arXiv:2602.05892）显示检索到不等于用到，值得度量。
- **备选**：实时 Web 服务——延后；只做终端报告——否决。

### D35 — 老内容转换为 docstrata 格式，不做长期多格式适配

- **决策**：`init` 扫描现有 context 文件，少量（默认 ≤5 个文件且 ≤300 行，可配置）自动转换并给出变更摘要，原文件移入 `docs/archive/`；规模较大时列清单，由用户手动 `docstrata migrate`（模型辅助拆分、CLI 校验），先在一个项目试点。
- **背景**：作者希望工具放进任何已有 context 的项目都能开始管理，但倾向转换到统一格式，而非长期兼容各种外部格式。
- **备选**：适配层（识别器 + 外置登记表 + 大文件按标题当条目、分级接入）——否决，复杂度高且偏离"统一格式发挥效果"。
- **后果**：新条目一律用 docstrata 格式（决策格式本身兼容 Matt ADR，见 D30）。

### D36 — 命令集收敛

- **决策**：agent 日常只用 `record`、`promote`，其余由 hooks 调用；用户偶尔手动用 `init`、`check`、`compact`、`triage`、`view`、`migrate`。删除 `all` 与各层生成子命令（prd、knowledge 由 skill 引导生成）。
- **背景**：agent 可见入口越少越不易漏步骤（作者要求高封装）。
- **后果**：D1、D24 的子命令列表 [过期]。分期见 prd Roadmap。

## Constraints

交付形态：Claude Code Skill（开放标准，跨 agent 平台可用）。CLI 留待后续。[过期] 见 D27、D28。

Agent 友好文档规范（来自调研）：渐进式披露、小文档、每节带摘要、上下文自包含、Markdown 优先、避免大表格改用多级列表、文档带 last-verified 时间戳。

## 变更记录
- 2026-06-03 首次生成（结对 grill 产出 D1-D9）
- 2026-06-03 更新 理论锚点 + CoALA 映射表（核查 CoALA 原文，更正"Working Memory 层"误用，四层均为长期记忆）；新增 D10（信息批判方法论）、D11（INDEX.md 检索入口定位）、D12（audit 诊断副产物）
- 2026-06-04 Background 市场判断补 [推断] 标注；D4 修正 Wiki 契约（补回"如何上手"第 5 维，与 layer-wiki 对齐）
- 2026-06-24 dogfood 本轮：四层→分层框架，新增 prd 层定义与 CoALA 边界；追加 D13（prd 层）、D14（compact 收缩）、D15（去黑话留四段骨）、D16（可读性）、D17（dev 毕业门槛）、D18（eval 支持 prd）；D1/D6 补扩展指针
- 2026-06-24 文风重构
- 2026-06-24 D19：skill 更名为 docstrata，命令 `/docstrata`，目录 `skill/docstrata/`
- 2026-08-07 v2 落地：追加 D20（repo-wiki 层）、D21（INDEX context not control）、D22（frontier 轮次）、D23（删除 eval）；D3 更新 frontier 默认；D6 目录结构加 repo-wiki.md；CoALA 映射表四层→五层
- 2026-08-07 v2 补充：追加 D24（update 子命令）、D25（CONTEXT.md 回收）；D1 子命令列表更新
- 2026-10-28 v3 方向 grill：追加 D26–D36（核心收敛决策+踩坑、CLI 内核 + plugin、条目化存储、与 Matt 共享 ADR/GLOSSARY、当场记录、hooks 自动化、临时文档生命周期、可视化、转换而非适配、命令收敛）；取代关系：D1、D6、D7、D20 生成方式、D23、D24、D25 [过期]，Constraints 交付形态 [过期]
