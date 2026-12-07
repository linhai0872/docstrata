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

**记下代码无法表达的决策，让之后的每个 agent 会话都读到，并且读到的都仍然有效。**

给 coding agent 准备项目文档，常见的做法是写得越全越好：代码概览、开发笔记、需求记录。这些文档大多在重复代码，既增加 agent 的阅读量，又会在代码修改后过时。

docstrata 反其道而行：能写进代码的写进代码，只有改回去代价高、代码又无法表达的决策，才记成 ADR。每条 ADR 是否被读到、是否仍然有效，由程序保证。

docstrata 是一个极简的项目级 context engine：只做这一件事，不绑定任何工作流，支持 Claude Code、Cursor、Antigravity、Pi 和 Grok Build。它可以单独使用，也可以与 Matt Pocock 的 skills 一起使用。

```
定下一个决策
  │
  ├─ 能写成测试、类型或注释 ───▶ 写进代码
  │
  └─ 写不进代码
       │
       ├─ 不满足记录条件 ───▶ 不记
       │
       └─ 满足记录条件 ───▶ docstrata record ───▶ docs/adr/ 下的一条 ADR
                                                      │
                                                      ▼
                                           AGENTS.md 中的 ADR 清单
                                                      │
                                                      ▼
                                          之后的每个会话在开始时读到
```

---

## 快速开始

需要 Node.js 18 或更高版本。docstrata 由两部分组成：`docstrata` 命令，以及告诉 agent 如何使用它的 skill。

**一键安装**

```bash
npm i -g https://github.com/linhai0872/docstrata/tarball/main
npx skills add linhai0872/docstrata -g -a claude-code -a cursor -a antigravity -a pi -a grok
```

第一条安装 `docstrata` 命令，第二条把 skill 装进这五个 agent。只用其中几个时，删掉多余的 `-a`。省略全部 `-a` 时，`npx skills` 会自动检测本机装了哪些 agent。

| Agent | skill 安装位置 | 读取的项目说明文件 |
|---|---|---|
| Claude Code | `~/.claude/skills/` | `CLAUDE.md`（`docstrata init` 让它引用 `AGENTS.md`） |
| Cursor | `~/.agents/skills/` | `AGENTS.md` |
| Antigravity | `~/.gemini/config/skills/` | `AGENTS.md` |
| Pi | `~/.agents/skills/` | `AGENTS.md` |
| Grok Build | `~/.grok/skills/` | `AGENTS.md` |

**Claude Code 插件（可选）**

```
/plugin install docstrata --marketplace linhai0872/docstrata
```

插件会自动更新 skill，并提供可选的会话结束提醒（默认关闭）。只装插件时，`docstrata init` 会把插件中命令的路径写进提交钩子；插件升级后，重新运行一次 `docstrata init`。

**在项目中启用**

```bash
docstrata init
```

这条命令创建配置，把使用说明和 ADR 清单写进 `AGENTS.md`，让 `CLAUDE.md` 引用它，并安装 Git `pre-commit` 钩子。之后照常与 agent 协作，记录由 agent 完成。

---

## 为什么需要 docstrata

docstrata 针对的是与 coding agent 长期协作时反复出现的五种情况。

### 1. agent 重新提出已经否决的方案

**问题。** 新开的会话只能读到代码。代码记录了被选中的方案，没有记录被否决的方案和否决的原因。同一个方案每隔一段时间就被重新提出，你需要再解释一遍。

**做法。** docstrata 把每条 ADR 的编号和标题写进 `AGENTS.md`。每个会话在开始时读到这份清单：

```markdown
### ADR 清单（3 条）

全文在 `docs/adr/` 下，文件名以编号开头。

- ADR-0001 会话存储用 Postgres · `src/session/**`
- ADR-0002 不用 Hunter 按公司名查域名 · `src/domain.ts`
- ADR-0003 定位框环节不换成更便宜的模型 · `src/pipeline.ts`
```

agent 在提出方案或修改清单中列出的代码之前，先打开对应的 ADR。清单每行只有编号、标题和代码路径，全文按需打开。

### 2. 文档越写越多，却没有人读

**问题。** 文档的数量会随项目增长，维护它的成本也随之增长。统计一个真实项目的 195 个提交，每个工作日被修改的文档中位数是 16 份。投入并没有换来效果：一项针对这类文件的研究发现，仓库概览不提高 agent 的任务成功率，推理成本平均增加 20% 以上（[arXiv:2602.11988](https://arxiv.org/abs/2602.11988)）。

**做法。** 一项内容要通过两道筛选才会成为 ADR。

第一道：能写成测试、类型或代码旁注释的内容，写进代码。代码里的说明会随代码一起修改，修改代码的人也一定会读到。

第二道：写不进代码的内容，同时满足四个条件才记录。

| 条件 | 不满足时 |
|---|---|
| 改回去的代价高 | 到时直接改回去 |
| 读代码的人会想知道原因 | 没有人需要这个解释 |
| 当时有别的可行方案，或者结论来自实测数据和外部限制 | 没有可记录的取舍 |
| 现在仍然有效 | 它已经是历史，由 git 保存 |

前三个条件来自 [Matt Pocock 的 ADR 规范](https://github.com/mattpocock/skills/blob/main/skills/engineering/domain-modeling/ADR-FORMAT.md)。一条 ADR 的正文通常只有一段。

### 3. 分不清哪条结论仍然有效

**问题。** ADR 的通行格式有一个状态字段：提议中、已采纳、已废弃、已被取代。这个字段需要有人在结论变化时更新，而更新经常被遗漏。Matt Pocock 的仓库收到过一份报告：一个项目中 7 条“提议中”的 ADR 有 5 条早已上线，agent 随后依据其中一条过时的 ADR 做了推理。他因此从规范中删除了状态字段。

**做法。** docstrata 的 ADR 没有状态字段。规则只有一条：文件在 `docs/adr/` 中，就表示这条结论现在有效。

结论被推翻时，用 `docstrata record --supersedes <旧编号>` 记一条新的 ADR。命令删除旧文件，并让旧编号指向新的 ADR。历史由 git 保存。

### 4. 一次失败的实验成了永久的禁令

**问题。** “这个方案不可行”通常的含义是：在某一天，用某个版本，在某一批样本上，这个方案不可行。记录时省略了这些条件，结论就会在模型升级、依赖更新之后继续阻止本来可行的方案。

**做法。** docstrata 要求实验数据写明日期和样本量，或者写明在什么条件变化后需要重新验证。数据没有带条件时，提交前的检查不通过。

agent 读到一条 ADR 时先核对条件。条件没有变化，它引用原结论，并说明当时否决其他方案的原因。条件已经变化，它说明原结论只适用于旧条件，并建议先做一次小样本的重新验证。

### 5. 写在提示词里的要求没有被执行

**问题。** “记得更新文档”这类要求写在提示词里，是否执行取决于 agent 在当时是否想起它。改动越多，它越容易被跳过。

**做法。** 程序能够判定的工作全部由 `docstrata` 命令完成：分配编号、生成文件名、更新清单、删除被取代的文件。Git `pre-commit` 钩子在每次提交前运行检查，有错误时提交失败。

留给 agent 判断的只有三件事：一项内容是否值得记录，正文怎么写，读到的结论现在是否仍然适用。

---

## 命令

| 你在做什么 | 命令 | 原则 |
|---|---|---|
| 在项目中启用 docstrata | `docstrata init` | 可以重复运行，只修改 `AGENTS.md` 中由它生成的部分 |
| 定下一个决策 | `docstrata record` | 一条结论一个文件，标题就是结论 |
| 推翻一个旧结论 | `docstrata record --supersedes <编号>` | 文件存在就表示有效，旧文件由命令删除 |
| 提交代码 | `docstrata check`，由钩子自动运行 | 能检查的规则不依赖自觉 |
| 手工修改了 ADR 的标题 | `docstrata index` | 清单由程序生成，不手工维护 |
| 查看 `docs/` 中哪些文档不符合规则 | `docstrata docs` | 只读取，不修改文件 |
| 把旧文档拆成 ADR | `docstrata migrate` | 归档前核对日期、数值和代码标识符没有丢失 |

一次记录的完整写法：

```bash
docstrata record --title "会话存储用 Postgres" \
  --sources "src/session/**" \
  --recheck-when "引入多区域部署时" <<'EOF'
会话存在 Postgres 里。团队已经在运维 Postgres，会话也需要在重启后保留。
否决 Redis：没有开启持久化时，重启会丢失会话。
EOF
```

---

## `docs/` 的目录规则

除了 ADR，`docstrata check` 还检查 `docs/` 下其他文档的位置和文件名。它不检查这些文档的内容。

| 目录 | 存放的内容 |
|---|---|
| `docs/adr/` | ADR |
| `docs/specs/` | 需求文档、设计方案和接口契约 |
| `docs/guides/` | 联调说明、测试手册、验收步骤和运维步骤 |
| `docs/architecture/` | 系统架构、数据流和模块说明 |
| `docs/knowledge/` | 业务规则和外部参考资料 |
| `docs/archive/` | 已经归档的旧文档 |

规则有两条：文档放进上表中的子目录，给人阅读的文档使用中文文件名。被程序或其他团队按原名引用的文件可以豁免。

---

## 配置

配置文件是 `.docstrata/config.json`。

| 配置项 | 默认值 | 作用 |
|---|---|---|
| `agentsInlineMax` | `30` | ADR 超过这个数量时，`AGENTS.md` 改为按代码位置列出编号 |
| `stopHook` | `off` | Claude Code 会话结束时，是否提醒记录没有记下的决策。可选 `report` 和 `block` |
| `docGovernance` | `true` | 是否检查 `docs/` 的目录和文件名 |
| `docDirs` | 上表中的六个目录 | 允许的子目录 |
| `keepOriginalNames` | `README.md`、`GLOSSARY.md` 等 | 豁免中文文件名的文件，支持 `*` 通配 |

---

## 组成

| 部分 | 路径 | 作用 |
|---|---|---|
| CLI | `src/`、`dist/docstrata.js` | 完成程序能够判定的工作 |
| skill | `skills/docstrata/` | 告诉 agent 什么值得记录、正文怎么写，以及迁移和整理的步骤 |
| Claude Code 插件 | `.claude-plugin/`、`hooks/` | 插件元数据和可选的会话结束提醒 |
| 测试 | `test/` | CLI 的行为测试 |

---

## 与 Matt Pocock 的 domain-modeling 有什么区别

docstrata 的记录条件和“推翻即删除”的做法，来自 Matt Pocock 的 [domain-modeling](https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling)。两者对“记什么”的看法一致，区别在于何时记录、如何被读到，以及由谁保证规则被执行。

| | domain-modeling | docstrata |
|---|---|---|
| 何时记录 | 设计讨论中，通过 `/grill-with-docs` 等 skill 触发 | 任何时候，包括日常开发、实验和排查问题 |
| 谁决定写 | agent 提议，用户同意后写入 | agent 判断后写入，并在回复末尾告知用户 |
| 之后如何被读到 | 规则文件要求 agent 动手前查阅 `docs/adr/` 中的相关 ADR | `AGENTS.md` 直接列出每条 ADR 的标题和代码路径 |
| 规则由谁执行 | agent 按文字要求执行 | 命令完成编号、清单和删除，提交钩子检查遗漏 |
| 实验数据 | 不作专门要求 | 必须写明日期和样本量，读取时先核对条件 |
| 其他功能 | 术语表 `GLOSSARY.md` | `docs/` 目录与文件名检查 |
| 安装 | 只有 Markdown 文件，任何 agent 可直接使用 | 需要 Node.js 18 和 `docstrata` 命令，再用 `npx skills` 装 skill |
| 依赖 | 需要先运行 `setup-matt-pocock-skills`，记录由其他 skill 触发 | 独立使用，不依赖其他 skill |

**适合 domain-modeling 的情况：** 你已经在用 Matt 的整套 skills，习惯先讨论设计再动手，并希望每条 ADR 都经过你确认。

**适合 docstrata 的情况：** 决策常常在开发过程中随手定下；项目里有大量实验结论，例如模型选型和阈值；或者你只需要“决策被记下并被读到”这一件事，不想引入一整套工作流。

**两者也可以一起使用。** 它们共用 `docs/adr/` 目录。Matt 格式的 ADR 没有文件头，docstrata 可以正常读取并列入清单。你可以用 domain-modeling 做设计讨论和维护术语表，由 docstrata 负责清单、提交检查和实验数据的条件。

---

## 更多文档

| 文档 | 内容 |
|---|---|
| [docs/prd.md](docs/prd.md) | 定位、原则和功能范围 |
| [skills/docstrata/SKILL.md](skills/docstrata/SKILL.md) | agent 读到的完整说明 |
| [docs/adr/](docs/adr/README.md) | 本项目自己的 ADR |

---

## License

MIT
