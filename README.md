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

<p align="center">代码说不出来的那一点，记下来。其余的不写。</p>

---

docstrata 的前两个版本，做的事情和现在相反。

那时它帮 agent 给项目写文档：代码结构的概览、开发笔记、需求记录，一层一层往上加。当时的想法很直接，文档越全，agent 就越了解项目。

后来我回放了一个真实项目的提交历史。195 个提交里，每个工作日被改动的文档中位数是 16 份，最多的一天改了 33 份。抽查其中一天，同一条环境说明被写了三遍。文档成了每天都要维护的另一份代码。

差不多同一时间，一项研究（[arXiv:2602.11988](https://arxiv.org/abs/2602.11988)）测了给 agent 写的这类文件到底有没有用。结论是：仓库概览不提高任务成功率，推理成本平均增加 20% 以上。agent 会认真照做的，是那些写明了具体要求的内容。

所以第三版把方向反了过来。它不再帮你写文档，它帮你少写。

## 这个工具相信的几件事

### 代码能说的，让代码说

一条限制如果能写成测试，就写成测试。能写成类型，就写成类型。再不行，写成那一行代码旁边的注释。

写在代码里的说明有两个好处。改代码的人一定会看到它，它也会跟着代码一起被修改。写在文档里的说明两样都做不到。

“输出上限低于 16000 时会截断”这样一句话，应该出现在那行配置的上面，不应该出现在 `docs/` 里。

### 写不进代码的，大部分也不用记

代码说明不了的内容还剩下一些：为什么选了这个方案，哪个方案试过并且放弃了，某个数字是在什么条件下测出来的。

这些也不用全记。docstrata 只记同时满足四个条件的：

1. 改回去的代价高。明天就能改回去的决定，到时直接改。
2. 读代码的人会想知道原因。没有人会疑惑的事，不需要解释。
3. 当时有别的可行方案，或者结论来自实测数据和外部限制。只有一条路可走时，没有东西可记。
4. 现在仍然有效。

少一个条件就不记，拿不准也不记。前三条来自 [Matt Pocock 的 domain-modeling](https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling)，第四条是 docstrata 加的。

留下来的内容记成 ADR，放在 `docs/adr/`。一条结论一个文件，正文通常只有一段。

### 目录里的每个文件，都是现在有效的结论

ADR 的通行格式里有一个状态字段：提议中、已采纳、已废弃、已被取代。docstrata 没有这个字段。

状态要靠人或 agent 记得去改，而它们经常不记得。这个项目自己的 `docs/adr/` 曾经有 58 个文件，其中 25 个已经作废。Matt Pocock 最近也从他的格式里删掉了状态字段，起因是有人发现自己仓库里 7 条“提议中”的 ADR 有 5 条早就上线了。

docstrata 的规则只有一条：文件在，就是有效。结论被推翻时，你记一条新的，旧文件由命令删除，旧编号自动指向新的那条。想看历史，去看 git。

### 数据要带着测出它的条件

“这个方案不行”是一句很危险的话。它通常的意思是：某一天，用某个版本，在某批样本上，这个方案不行。

所以 docstrata 要求实验数据写明日期和样本量。数据没有带条件时，提交前的检查不会通过。

agent 之后读到这条记录，先核对条件有没有变。条件没变，它会引用原结论，并告诉你当时为什么否决。条件变了，它会说明原结论只适用于旧条件，并建议先做一次小样本的重测。旧结论不是永久的禁令。

### 能交给程序的，不交给 agent 自觉

提示词里写一句“记得更新文档”，改动一多就会被忘掉。

所以编号、文件名、清单、删除旧文件和提交前的检查，全部由 `docstrata` 命令完成。agent 只需要判断三件事：这件事值不值得记，正文怎么写，读到的旧结论现在还适不适用。

## 用起来是什么样

在项目根目录初始化一次：

```bash
docstrata init
```

之后你照常和 agent 一起工作。定下一个改回去代价很高的决策时，agent 自己记录，并在回复末尾告诉你记了什么：

```bash
docstrata record --title "会话存储用 Postgres" \
  --sources "src/session/**" \
  --recheck-when "引入多区域部署时" <<'EOF'
会话存在 Postgres 里。团队已经在运维 Postgres，会话也需要在重启后保留。
否决 Redis：没有开启持久化时，重启会丢失会话。
EOF
```

这条记录的编号和标题会出现在 `AGENTS.md` 里。之后的每个会话，开始时都会读到这样一份清单：

```markdown
### ADR（3 条）

全文在 `docs/adr/` 下，文件名以编号开头。

- ADR-0001 会话存储用 Postgres · `src/session/**`
- ADR-0002 不用 Hunter 按公司名查域名 · `src/domain.ts`
- ADR-0003 定位框环节不换成更便宜的模型 · `src/pipeline.ts`
```

清单每行只有编号、标题和代码路径。下一次有人提出“会话要不要换成 Redis”，或者有人要修改 `src/session/` 下的文件，agent 会先打开 ADR-0001。

每次提交前，Git 钩子会检查一遍：ADR 的格式对不对，数据有没有带条件，链接有没有失效，清单是不是最新的。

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

## 命令

| 命令 | 作用 |
|---|---|
| `docstrata init` | 创建配置，把说明和 ADR 清单写进 `AGENTS.md`，让 `CLAUDE.md` 引用它，安装提交钩子。可以重复运行 |
| `docstrata record` | 记一条 ADR。加 `--supersedes <编号>` 时取代并删除旧的那条 |
| `docstrata check` | 检查 ADR 的格式、数据是否带条件、失效链接、`AGENTS.md` 清单，以及 `docs/` 的目录和文件名 |
| `docstrata index` | 重新生成索引和 `AGENTS.md` 中的清单 |
| `docstrata docs` | 列出 `docs/` 下目录或文件名不符合规则的文档 |
| `docstrata migrate` | 把旧文档拆成 ADR 并归档。归档前核对日期、数值和代码标识符没有丢失 |

`docstrata` 只修改 `AGENTS.md` 中它自己生成的那一段，你手写的内容不会被改动。

## 顺带管一下 `docs/`

除了 ADR，项目里总还有一些给人看的文档：需求、联调说明、架构图。docstrata 不管它们的内容，只管两件事：

- 文档放进固定的子目录：`adr/`、`specs/`、`guides/`、`architecture/`、`knowledge/`、`archive/`。
- 给人阅读的文档用中文文件名。

这样一份文档是什么、还有没有用，看路径就知道。被程序或其他团队按原名引用的文件可以豁免。

子目录和豁免的文件名在 `.docstrata/config.json` 的 `docDirs` 和 `keepOriginalNames` 中配置。不需要这项检查时，把 `docGovernance` 设为 `false`。

## 配置

`.docstrata/config.json` 中常用的配置项：

| 配置项 | 默认值 | 作用 |
|---|---|---|
| `agentsInlineMax` | `30` | ADR 超过这个数量时，`AGENTS.md` 改为按代码位置列出编号 |
| `stopHook` | `off` | Claude Code 会话结束时，是否提醒记录没有记下的决策。可选 `report` 和 `block` |
| `docGovernance` | `true` | 是否检查 `docs/` 的目录和文件名 |

## 致谢

记录条件和“推翻时删除旧文件”的做法来自 [Matt Pocock 的工程 skills](https://github.com/mattpocock/skills)。docstrata 用同一个 `docs/adr/` 目录，可以和它们一起使用。

## 更多文档

| 文档 | 内容 |
|---|---|
| [docs/prd.md](docs/prd.md) | 定位、原则和功能范围 |
| [skills/docstrata/SKILL.md](skills/docstrata/SKILL.md) | agent 读到的完整说明 |
| [docs/adr/](docs/adr/README.md) | 这个项目自己的 ADR |
