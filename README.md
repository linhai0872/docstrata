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

<h1 align="center">docstrata — coding agent 的项目级上下文管理</h1>

<p align="center">把代码里看不出来的决策、实验数据和坑当场记进仓库，用确定性检查让新会话读得到、用得对。</p>

---

## 问题

每次新开一个 agent 会话，它都要重新了解项目背景。上个月否决过的方案、模块之间的隐含限制、当初为什么没选另一个做法，代码本身通常反映不出来，于是人要反复解释，agent 也会重踩旧坑。

手工在仓库里散放说明文件，项目一长就会失控：文档越积越乱、目录和文件名五花八门，几个月后连自己都记不清哪条结论还算数。单靠提示词让 agent“记得更新文档”也不稳，改动一多就容易漏掉。

---

## 设计思路

### 只记代码里看不出来的内容

目录结构、模块关系和技术栈可以直接从代码读到。研究显示，和代码重复的说明文件不会提高 agent 的任务成功率，反而增加约 20% 的成本（[arXiv:2602.11988](https://arxiv.org/abs/2602.11988)）。因此 docstrata 只记录四条同时满足的内容：关键、代码反映不出、有参考价值、现在仍然有效。

### 确定性检查优先

编号、索引生成、`AGENTS.md` 入口同步、断链检测、实验条件核验，以及 `docs/` 目录和中文文件名检查都由 CLI 完成，并通过 Git `pre-commit` 在提交前把关。模型只做需要判断的事：值不值得记、怎么写清楚，以及旧记录的测试条件有没有变化。

### 当场记录，保持现行

决策、实验数据和坑在发生时当场记下，不等会话结束再回忆。旧结论被推翻时，用 `--supersedes` 写一条新 ADR 并删除旧文件，`docs/adr/` 里只保留当前有效的条目，完整历史留在 git 里。

---

## 怎么工作

```
初始化    docstrata init → 写入 AGENTS.md 入口、CLAUDE.md（@AGENTS.md）和 git pre-commit 钩子
开发中    定下取舍、测出数据或遇到坑 → docstrata record（写入 docs/adr/、自动编号并同步索引）
提交前    git pre-commit → 运行 docstrata check --no-write 检查断链、实验条件、索引同步和文档命名
```

| 产物 | 位置 | 说明 |
|---|---|---|
| ADR 记录 | `docs/adr/NNNN-<标题>.md` | 一条一个文件，记录决策、被否方案、实验数据和外部限制；推翻旧条用 `--supersedes` 写新删旧 |
| 入口与索引 | `AGENTS.md`、`CLAUDE.md`、`docs/INDEX.md` | 托管区由 CLI 生成，手写说明放在标记区之外 |
| 规范文档目录 | `docs/{specs,guides,architecture,knowledge,archive}/` | 给人读的文档使用中文文件名，程序或外部团队按原名引用的文件在配置里豁免 |

条目没有状态字段，文件在 `docs/adr/` 中就是现行结论。frontmatter 记录 `supersedes`、`aliases`、`sources`（提示改这些代码前先读这条 ADR）和 `recheck-when`（什么条件变了需要重测）。读到旧记录时，先核对当时的条件：没变就按原结论劝阻重提，变了就建议先做小样本重测。

### 和 Matt Pocock Skills 的关系

docstrata 与 [Matt Pocock 的工程 skills](https://github.com/mattpocock/skills) 互补：后者关注执行纪律（TDD、review、grilling），docstrata 负责随仓库流转的项目上下文。两者共用 `docs/adr/` 目录和 `GLOSSARY.md`。

---

## 安装

**Claude Code**

```
/plugin install docstrata --marketplace linhai0872/docstrata
```

Claude Code 2.1.275 之前的版本分两步执行：先 `/plugin marketplace add linhai0872/docstrata`，再 `/plugin install docstrata@docstrata`。

**其他 agent（skill + CLI）**

```bash
npx skills add linhai0872/docstrata
npm i -g https://github.com/linhai0872/docstrata/tarball/main
```

需要 Node.js 18 及以上版本。

---

## 使用

在项目根目录初始化一次（已有项目升级后也重跑一次，补齐 `AGENTS.md` 和 `pre-commit`）：

```bash
docstrata init        # 创建配置、写入 AGENTS.md 和 CLAUDE.md、安装 pre-commit 钩子
```

日常由 agent 当场记录：

```bash
docstrata record --title "会话存储用 Postgres" --sources "src/session/**" --recheck-when "引入多区域部署时" <<'EOF'
会话存 Postgres：团队已有运维经验，会话需要持久化。
否决 Redis：重启会丢会话。
EOF
```

其他常用命令：

| 命令 | 作用 |
|---|---|
| `docstrata check [--no-write]` | 检查条目、实验条件、断链、入口和 `docs/` 目录命名；`--no-write` 为只读模式，供 `pre-commit` 调用 |
| `docstrata docs` | 只读盘点 `docs/` 下待整理或缺少中文名的存量文档 |
| `docstrata migrate` | 生成旧版文档（`dev.md`、`requirements.md`）的迁移计划、硬数据核验台账并归档 |
| `docstrata index` | 重建 `docs/INDEX.md`、`docs/adr/README.md` 和 `AGENTS.md` 托管区 |

配置文件位于 `.docstrata/config.json`：可选的 Claude Code Stop 提醒 `stopHook` 默认设为 `off`（需要时可改为 `report` 或 `block`）；`docDirs` 和 `keepOriginalNames` 可按项目自定义允许的目录与豁免文件名。

---

## 设计文档

本仓库的文档由 docstrata 自己维护：

| 文档 | 内容 |
|------|------|
| [产品主张](docs/prd.md) | 定位、原则、功能范围和演进记录 |
| [文档索引](docs/INDEX.md) | 现行 ADR 清单和按代码位置索引 |
| [Skill 说明](skills/docstrata/SKILL.md) | 记录标准、读法、写法和专项任务入口 |
