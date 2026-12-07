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

<h1 align="center">docstrata</h1>

<p align="center">把代码里看不出来的决策记进仓库，让之后的每个 agent 会话都能读到。</p>

---

## 它解决什么问题

代码能说明项目现在是什么样，不能说明为什么是这样。上个月否决了哪个方案，某个超时为什么设成 30 秒，这些内容不在代码里。新开的 agent 会话不知道它们，所以你要重新解释，agent 也会重新提出已经被否决的方案。

把说明写成文档可以解决一部分问题，但文档会越写越多。写多了没人读，代码一改它又会过时。

docstrata 的做法是少记，并且只记在一个地方：

- 能写成测试、类型或代码注释的内容，写进代码。
- 写不进代码、改回去代价又高的决策，记成 `docs/adr/` 下的一条 ADR。一条结论一个文件，正文通常只有一段。
- ADR 的清单自动写进 `AGENTS.md`，每个会话开始时都会读到。
- 结论被推翻时删除旧文件。`docs/adr/` 里的每个文件都是现在有效的结论，历史由 git 保存。

## 它由什么组成

| 部分 | 作用 |
|---|---|
| `docstrata` 命令 | 分配编号，生成文件名和清单，检查格式，迁移旧文档时核对数据 |
| skill | 告诉 agent 什么值得记、正文怎么写，以及读到一条旧 ADR 时怎么判断它是否还适用 |
| Git `pre-commit` 钩子 | 每次提交前运行 `docstrata check --no-write`，有错误时提交失败 |

`docstrata` 在项目里写这些文件：

| 文件 | 内容 |
|---|---|
| `docs/adr/NNNN-<标题>.md` | 一条 ADR |
| `AGENTS.md` 中的 docstrata 区段 | 使用说明和 ADR 清单。区段之外的内容不会被改动 |
| `CLAUDE.md` | 一行 `@AGENTS.md`，让 Claude Code 读到同一份内容 |
| `docs/INDEX.md`、`docs/adr/README.md` | 带链接的索引 |
| `.docstrata/config.json` | 配置 |

## 什么会被记成 ADR

先看一件事能否写进代码，能就写进代码。写不进代码的内容，同时满足下面四个条件才记：

1. 改回去的代价高。
2. 读代码的人会想知道原因。
3. 当时有别的可行方案，或者结论来自实测数据和外部限制。
4. 现在仍然有效。

有一个条件不满足时不记。前三个条件来自 [Matt Pocock 的 domain-modeling skill](https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling)。

实验数据要带上日期和样本量。agent 读到一条旧 ADR 时先核对这些条件。条件没变，就引用原结论。条件变了，就建议先重新验证。

## 安装

需要 Node.js 18 或更高版本。

**Claude Code**

```
/plugin install docstrata --marketplace linhai0872/docstrata
```

```bash
npm i -g https://github.com/linhai0872/docstrata/tarball/main
```

两条都要运行。插件提供 skill。提交钩子在终端环境里运行，它需要第二条命令安装的 `docstrata`。

Claude Code 2.1.275 之前的版本，插件要分两步安装：先 `/plugin marketplace add linhai0872/docstrata`，再 `/plugin install docstrata@docstrata`。

**其他 agent**

```bash
npx skills add linhai0872/docstrata
npm i -g https://github.com/linhai0872/docstrata/tarball/main
```

## 使用

在项目根目录初始化一次：

```bash
docstrata init
```

这条命令创建配置，把 docstrata 区段写进 `AGENTS.md`，创建或更新 `CLAUDE.md`，并安装 `pre-commit` 钩子。它可以重复运行。

之后由 agent 在定下决策时记录：

```bash
docstrata record --title "会话存储用 Postgres" \
  --sources "src/session/**" \
  --recheck-when "引入多区域部署时" <<'EOF'
会话存在 Postgres 里。团队已经在运维 Postgres，会话也需要在重启后保留。
否决 Redis：没有开启持久化时，重启会丢失会话。
EOF
```

其他命令：

| 命令 | 作用 |
|---|---|
| `docstrata check` | 检查 ADR 的格式、实验数据是否带条件、失效链接、`AGENTS.md` 清单，以及 `docs/` 的目录和文件名 |
| `docstrata index` | 重新生成索引和 `AGENTS.md` 中的 docstrata 区段 |
| `docstrata docs` | 列出 `docs/` 下目录或文件名不符合规则的文档 |
| `docstrata migrate` | 把旧文档拆成 ADR 并归档，归档前核对日期、数值和代码标识符没有丢失 |

## `docs/` 的目录规则

`docstrata check` 也检查 `docs/` 下的其他文档：

- 文档放进固定的子目录：`adr/`、`specs/`、`guides/`、`architecture/`、`knowledge/`、`archive/`。
- 给人阅读的文档用中文文件名。

被程序或其他团队按原名引用的文件可以豁免。子目录和豁免的文件名在 `.docstrata/config.json` 的 `docDirs` 和 `keepOriginalNames` 中配置。不需要这项检查时，把 `docGovernance` 设为 `false`。

## 配置

`.docstrata/config.json` 中常用的配置项：

| 配置项 | 默认值 | 作用 |
|---|---|---|
| `agentsInlineMax` | `30` | ADR 超过这个数量时，`AGENTS.md` 改为按代码位置列出编号 |
| `stopHook` | `off` | Claude Code 会话结束时，是否提醒记录没有记下的决策。可选 `report` 和 `block` |
| `docGovernance` | `true` | 是否检查 `docs/` 的目录和文件名 |

## 现状

3.0 还是预发布版本。命令和检查有测试覆盖，但这个版本还没有在真实的开发会话里长期使用过。agent 是否会在该记录的时候主动记录，目前没有数据。

## 和 Matt Pocock skills 的关系

[Matt Pocock 的工程 skills](https://github.com/mattpocock/skills) 用同一个 `docs/adr/` 目录，可以和 docstrata 一起使用。docstrata 多做的是这几件事：把 ADR 清单写进 `AGENTS.md`，推翻结论时由命令删除旧文件，以及在提交前检查。

## 更多文档

| 文档 | 内容 |
|---|---|
| [docs/prd.md](docs/prd.md) | 定位、原则、功能范围和 Roadmap |
| [skills/docstrata/SKILL.md](skills/docstrata/SKILL.md) | agent 读到的完整说明 |
| [docs/adr/](docs/adr/README.md) | 这个项目自己的 ADR |
