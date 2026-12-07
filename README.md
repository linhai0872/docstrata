<p align="center">
  <img src="docstrata-logo.svg" alt="docstrata" width="480">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green" alt="License"></a>
  <img src="https://img.shields.io/badge/Agent_Skills-compatible-blue" alt="Agent Skills">
  <img src="https://img.shields.io/badge/Claude_Code-plugin-orange" alt="Claude Code">
</p>

<p align="center">
  <a href="README_EN.md">English</a> | 中文
</p>

# docstrata

**记录代码无法表达的决策信息，使后续任一 agent 会话都能获取相关上下文，并保障其时效性。**

为 coding agent 准备项目文档时，常见做法是尽可能写全：代码概览、开发笔记与需求记录。这类文档大多与代码冗余，既增加 agent 的阅读负担，又随代码变更而失效。

docstrata 采取相反的策略：可由代码表达的内容写入代码；仅当决策回退成本高且无法由代码表达时，才记录为 ADR。ADR 的读取与时效性均由程序保障。

docstrata 是一个极简的项目级 context engine，专注于决策记录，不绑定特定工作流，支持 Claude Code、Cursor、Antigravity、Pi 与 Grok Build，既可独立使用，也可与 Matt Pocock 的 skills 配合使用。

```
产生一项决策
  │
  ├─ 可表达为测试、类型或注释 ───▶ 写入代码
  │
  └─ 无法写入代码
       │
       ├─ 不满足记录条件 ───▶ 不记录
       │
       └─ 满足记录条件 ───▶ docstrata record ───▶ docs/adr/ 中的 ADR
                                                      │
                                                      ▼
                                           AGENTS.md 中的 ADR 清单
                                                      │
                                                      ▼
                                             后续会话启动时加载
```

---

## 快速开始

运行环境要求 Node.js 18 及以上。docstrata 由两部分组成：`docstrata` 命令行工具，以及指导 agent 使用该工具的 skill。

**一键安装**

```bash
npm i -g https://github.com/linhai0872/docstrata/tarball/main
npx skills add linhai0872/docstrata -g -a claude-code -a cursor -a antigravity -a pi -a grok
```

第一条命令安装命令行工具，第二条命令将 skill 安装至上述五个 agent。可按需删减 `-a` 参数；省略全部 `-a` 时，`npx skills` 将自动检测本机已安装的 agent。

| Agent | skill 安装路径 | 加载的项目说明文件 |
|---|---|---|
| Claude Code | `~/.claude/skills/` | `CLAUDE.md`（由 `docstrata init` 配置为引用 `AGENTS.md`） |
| Cursor | `~/.agents/skills/` | `AGENTS.md` |
| Antigravity | `~/.gemini/config/skills/` | `AGENTS.md` |
| Pi | `~/.agents/skills/` | `AGENTS.md` |
| Grok Build | `~/.grok/skills/` | `AGENTS.md` |

**Claude Code 插件（可选）**

```
/plugin install docstrata --marketplace linhai0872/docstrata
```

插件支持 skill 自动更新，并提供会话结束提醒（默认关闭）。仅安装插件时，`docstrata init` 会将插件内命令的路径写入提交钩子；插件升级后需重新执行 `docstrata init`。

**在项目中启用**

```bash
docstrata init
```

该命令创建配置文件，将使用说明与 ADR 清单写入 `AGENTS.md`，使 `CLAUDE.md` 引用该文件，并安装 Git `pre-commit` 钩子。此后按常规方式与 agent 协作，记录工作由 agent 完成。

---

## 为什么需要 docstrata

docstrata 针对 coding agent 长期协作中反复出现的五类问题。

### 1. agent 重复提出已否决的方案

**问题。** 新会话仅能获取代码信息。代码体现了被采纳的方案，却不包含被否决的方案及其理由，导致同一方案被反复提出，用户需要反复解释。

**做法。** docstrata 将每条 ADR 的编号与标题写入 `AGENTS.md`，会话启动时即加载该清单：

```markdown
### ADR 清单（3 条）

全文在 `docs/adr/` 下，文件名以编号开头。

- ADR-0001 会话存储用 Postgres · `src/session/**`
- ADR-0002 不用 Hunter 按公司名查域名 · `src/domain.ts`
- ADR-0003 定位框环节不换成更便宜的模型 · `src/pipeline.ts`
```

agent 在提出方案或修改清单所列代码前，先查阅对应 ADR。清单每行仅含编号、标题与代码路径，全文按需读取。

### 2. 文档持续膨胀却鲜有人读

**问题。** 文档数量与维护成本随项目规模同步增长。对某真实项目 195 个提交的统计显示，每个工作日被修改的文档中位数为 16 份。投入却未必带来收益：一项针对此类文件的研究表明，仓库概览并未提升 agent 的任务成功率，反而使推理成本平均增加 20% 以上（[arXiv:2602.11988](https://arxiv.org/abs/2602.11988)）。

**做法。** 内容须经两道筛选方可成为 ADR。

第一道：可表达为测试、类型或代码注释的内容写入代码，使其随代码同步更新，并确保修改代码者必然看到。

第二道：无法写入代码的内容，须同时满足以下四项条件方予记录。

| 条件 | 不满足时的处理 |
|---|---|
| 回退成本高 | 需要时直接回退 |
| 读代码者会追问其原因 | 无需解释 |
| 存在真实取舍：当时有其他可行方案，或结论源自实测数据与外部约束 | 无取舍可记录 |
| 当前仍然有效 | 属于历史信息，由 git 保存 |

前三项条件源自 [Matt Pocock 的 ADR 规范](https://github.com/mattpocock/skills/blob/main/skills/engineering/domain-modeling/ADR-FORMAT.md)。ADR 正文通常仅一段。

### 3. 难以判断结论是否仍然有效

**问题。** 通行的 ADR 格式包含状态字段（提议中、已采纳、已废弃、已被取代），需在结论变化时人工更新，而更新常被遗漏。Matt Pocock 的仓库曾收到一份报告：某项目中 7 条“提议中”的 ADR 有 5 条早已上线，agent 据其中一条过时的 ADR 做出了推理。Matt 随后从规范中删除了状态字段。

**做法。** docstrata 的 ADR 不设状态字段，以文件是否存在作为唯一判据：位于 `docs/adr/` 中即视为有效。结论被推翻时，通过 `docstrata record --supersedes <旧编号>` 记录新的 ADR，命令自动删除旧文件并将旧编号指向新 ADR，历史版本由 git 保存。

### 4. 单次实验失败沦为永久禁令

**问题。** “该方案不可行”往往仅在特定日期、特定版本与特定样本下成立。若记录时省略这些条件，模型升级或依赖更新后，该结论仍会阻碍本已可行的方案。

**做法。** docstrata 要求实验数据注明日期与样本量，或注明需重新验证的触发条件，缺失时无法通过提交前检查。agent 读取 ADR 时先核对条件：条件未变则引用原结论并说明否决理由；条件已变则指出原结论仅适用于旧条件，并建议先以小样本复测。

### 5. 提示词中的要求未被执行

**问题。** “记得更新文档”之类的要求写在提示词中，能否执行取决于 agent 当时是否想起，改动越多越容易遗漏。

**做法。** 凡可由程序判定的工作均由 `docstrata` 命令完成，包括分配编号、生成文件名、更新清单与删除被取代的文件；Git `pre-commit` 钩子在每次提交前执行检查，发现错误即阻止提交。agent 仅需判断三件事：内容是否值得记录、正文如何撰写、所读结论是否仍然适用。

---

## 命令

| 场景 | 命令 | 原则 |
|---|---|---|
| 在项目中启用 docstrata | `docstrata init` | 可重复执行，仅修改 `AGENTS.md` 中由其生成的部分 |
| 记录一项决策 | `docstrata record` | 一条结论对应一个文件，标题即结论 |
| 推翻已有结论 | `docstrata record --supersedes <编号>` | 以文件存在表示有效，旧文件由命令删除 |
| 提交代码 | `docstrata check`（由钩子自动执行） | 可检查的规则不依赖自觉 |
| 手动修改 ADR 标题后 | `docstrata index` | 清单由程序生成，不做人工维护 |
| 查看 `docs/` 中不合规的文档 | `docstrata docs` | 只读，不修改文件 |
| 将旧文档拆分为 ADR | `docstrata migrate` | 归档前核对日期、数值与代码标识符无遗漏 |

完整的记录示例：

```bash
docstrata record --title "会话存储用 Postgres" \
  --sources "src/session/**" \
  --recheck-when "引入多区域部署时" <<'EOF'
会话存储于 Postgres：团队已具备 Postgres 运维经验，且会话须在重启后保留。
否决 Redis：未开启持久化时，重启将导致会话丢失。
EOF
```

---

## `docs/` 目录规范

除 ADR 外，`docstrata check` 还检查 `docs/` 下其他文档的存放位置与文件名，不检查其内容。

| 目录 | 存放内容 |
|---|---|
| `docs/adr/` | ADR |
| `docs/specs/` | 需求文档、设计方案与接口契约 |
| `docs/guides/` | 联调说明、测试手册、验收与运维步骤 |
| `docs/architecture/` | 系统架构、数据流与模块说明 |
| `docs/knowledge/` | 业务规则与外部参考资料 |
| `docs/archive/` | 已归档的旧文档 |

规则有两条：文档须存放于上表所列子目录；文件名遵循 `docNaming` 策略（默认 `zh`，面向人阅读的文档须使用中文文件名，可改为 `ascii` 或 `any`）。被程序或其他团队按原名引用的文件可通过 `keepOriginalNames` 豁免。

---

## 配置

配置文件为 `.docstrata/config.json`。

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `locale` | `zh` | 写入仓库的托管文档语言（`AGENTS.md`、`docs/INDEX.md`、`docs/adr/README.md`），可选 `zh`、`en` |
| `docNaming` | 随 `locale`（`zh` → `zh`，`en` → `any`） | `docs/` 非 ADR 文档文件名策略：`zh` 要求含中文，`ascii` 要求纯 ASCII，`any` 不限语言 |
| `agentsInlineMax` | `30` | ADR 数量超过该值时，`AGENTS.md` 改为按代码位置列出编号 |
| `stopHook` | `off` | Claude Code 会话结束时是否提醒补记决策，可选 `report` 与 `block` |
| `docGovernance` | `true` | 是否检查 `docs/` 的目录与文件名 |
| `docDirs` | 上表所列六个目录 | 允许使用的子目录 |
| `keepOriginalNames` | `README.md`、`GLOSSARY.md` 等 | 豁免文件名语言规则与根目录限制的文件，支持 `*` 通配 |

---

## 组成

| 部分 | 路径 | 说明 |
|---|---|---|
| 命令行工具 | `src/`、`dist/docstrata.js` | 承担所有可由程序判定的工作 |
| skill | `skills/docstrata/` | 指导 agent 判断记录范围、撰写正文，以及执行迁移与整理流程 |
| Claude Code 插件 | `.claude-plugin/`、`hooks/` | 插件元数据与可选的会话结束提醒 |
| 测试 | `test/` | 命令行工具的行为测试 |

---

## 与 Matt Pocock 的 domain-modeling 有何区别

docstrata 的记录条件与“推翻即删除”机制源自 Matt Pocock 的 [domain-modeling](https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling)。两者对记录范围的界定一致，差异在于记录时机、读取方式与规则执行机制。

| | domain-modeling | docstrata |
|---|---|---|
| 记录时机 | 设计讨论中，由 `/grill-with-docs` 或 `/improve-codebase-architecture` 触发 | 任意时机，涵盖日常开发、实验与问题排查 |
| 写入决定 | agent 提议，经用户同意后写入 | agent 自行判断写入，并在回复末尾告知用户 |
| 读取方式 | 规则文件要求 agent 动手前查阅 `docs/adr/` 中的相关 ADR | `AGENTS.md` 直接列出每条 ADR 的标题与代码路径 |
| 规则执行 | 依赖 agent 遵循文字要求 | 命令完成编号、清单维护与删除，提交钩子检查遗漏 |
| 实验数据 | 无专门要求 | 须注明日期与样本量，读取时先核对条件 |
| 附加功能 | 术语表 `GLOSSARY.md` | `docs/` 目录与文件名检查 |
| 安装 | 仅含 Markdown 文件，任何 agent 可直接使用 | 需安装 Node.js 18 与 `docstrata` 命令，并通过 `npx skills` 安装 skill |
| 依赖 | 需先运行 `setup-matt-pocock-skills`，记录由其他 skill 触发 | 可独立使用，不依赖其他 skill |

**domain-modeling 适用于：** 已采用 Matt 的整套 skills，习惯先讨论设计再实施，并希望每条 ADR 均经本人确认。

**docstrata 适用于：** 决策多在开发过程中形成；项目包含大量实验结论，如模型选型与阈值设定；或仅需保障决策被记录与读取，而不希望引入完整的工作流。

**两者可配合使用。** 二者共用 `docs/adr/` 目录，docstrata 可正常读取无文件头的 Matt 格式 ADR 并列入清单。可由 domain-modeling 负责设计讨论与术语表维护，由 docstrata 负责清单、提交检查与实验数据的条件约束。

---

## 更多文档

| 文档 | 内容 |
|---|---|
| [docs/prd.md](docs/prd.md) | 定位、原则与功能范围 |
| [skills/docstrata/SKILL.md](skills/docstrata/SKILL.md) | agent 加载的完整说明 |
| [docs/adr/](docs/adr/README.md) | 本项目自身的 ADR |

---

## License

MIT
