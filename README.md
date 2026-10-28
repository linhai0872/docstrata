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

<h1 align="center">docstrata — coding agent 的项目级 context 管理</h1>

<p align="center">把你拍板的决策和踩过的坑当场记成条目，用确定性检查保证它们不漏记、不过期、被 agent 读到。</p>

---

## 问题

现在代码生成已经很快了，真正的瓶颈其实在 context。

每次新开一个 agent session，它都是冷启动——上个月你否掉的方案、三个模块之间的隐含约束、当初选架构 B 的理由，这些它全都不知道。你得重新解释一遍，它再重新踩一遍坑，旧错误就这样反复出现。

大部分开发者都是靠手动管理 context 的：这里放个 `CONTEXT.md`，那里写几个 ADR，也许还有个共享文档。项目小的时候确实够用，但项目一大，人自己的记忆其实也靠不住。时间一长你就记不清当时的理由了，内容一多更是想不起来。三周后你说不出为什么做了那个决定，三个月后你可能连做过这个决策都忘了。

纯靠提示词让 agent "记得写文档" 也不可靠：项目越大，模型越容易漏步骤；写下来的文档也会随代码变化悄悄过期。

---

## 设计思路

### 只记代码推不出来的

代码能看出的东西（目录结构、模块关系、技术栈）不需要再写一遍：研究显示，和代码冗余的 context 文件不提升 agent 成功率，反而增加约 20% 成本（[arXiv:2602.11988](https://arxiv.org/abs/2602.11988)）。docstrata 只管两类代码推不出的 context：

- **决策**：你拍板的取舍，以及被否掉的方案和原因。
- **踩坑**：不知道就会重踩的坑：误导人的现象、外部系统的非显然行为。

### 确定性优先

能由代码判定的事不交给模型：编号、索引、校验、过期检测都由 CLI 完成；hooks 在会话开始注入索引，在回合结束时检查过期和漏记。模型只做需要判断的事：什么值得记、正文怎么写、过期条目是否仍成立。

### 当场记录

决策在拍板的那一刻写下，不等会话结束再回忆。任何形式的讨论都算：grill、方案评审、你随口一句"就用 X"。

---

## 怎么工作

```
会话开始  SessionStart hook → 注入规则 + docs/INDEX.md + 过期条目
会话中    你拍板 / agent 踩坑 → docstrata record decision|gotcha（一步写入、编号、重建索引）
回合结束  Stop hook → 本会话改动让条目过期？→ 拦一次让 agent 复核
                     你回答了 agent 的选择题、但本轮没记录？→ 提醒 agent 补录一次
```

| 产物 | 位置 | 说明 |
|---|---|---|
| 决策 | `docs/adr/NNNN-slug.md` | 一条一个文件，格式兼容 Matt Pocock 的 ADR |
| 踩坑 | `docs/gotchas/NNNN-slug.md` | 现象、原因、正确做法 |
| 索引 | `docs/INDEX.md`、各目录 `README.md` | CLI 生成，手写内容放在生成区外 |
| 产品主张（可选） | `docs/prd.md` | 由 skill 引导 grill 生成 |
| 业务材料（可选） | `docs/knowledge/` | 由 skill 引导整理 |

条目 frontmatter 记录状态、取代关系、旧编号别名和 `sources`（这条结论约束哪些代码）。`sources` 覆盖的文件内容一变，条目就被判定为过期，需要复核。

### 和 Matt Pocock Skills 的关系

docstrata 和 [Matt Pocock 的工程 skills](https://github.com/mattpocock/skills) 互补：Matt 管执行纪律（TDD、review、grilling），docstrata 管让 agent 有效工作的项目 context。两者共用 `docs/adr/`（同一编号序列）和 `GLOSSARY.md`；Matt 的 grilling 里拍板的结论，同样会被当场记录。

---

## 安装

**Claude Code（推荐，含 hooks）**

```
/plugin install docstrata --marketplace linhai0872/docstrata
```

Claude Code 2.1.275 之前的版本分两步：`/plugin marketplace add linhai0872/docstrata`，再 `/plugin install docstrata@docstrata`。

**其他 agent（skill + CLI，无 hooks）**

```bash
npx skills add linhai0872/docstrata
npm i -g github:linhai0872/docstrata
```

需要 Node.js 18+。

---

## 使用

在项目里初始化一次：

```bash
docstrata init        # 创建 .docstrata/config.json，检测旧 context
```

之后 agent 日常只用两个命令，hooks 会提醒它：

```bash
docstrata record decision --title "会话存储用 Postgres" --sources "src/session/**" <<'EOF'
会话存 Postgres：团队已有运维经验，会话需要持久化。
否决 Redis：重启会丢会话。
EOF

docstrata verify ADR-0007   # 复核过期条目后刷新核实记录
```

你偶尔手动用：

| 命令 | 作用 |
|---|---|
| `docstrata check` | 校验条目、列出过期与未核实条目、写作提示 |
| `docstrata migrate` | 旧版 docstrata 文档（requirements.md、dev.md 等）的迁移计划、迁移台账与归档 |
| `docstrata index` | 重建索引（record / verify / check 会自动做） |

配置在 `.docstrata/config.json`：`stopHook` 可设为 `block`（默认）、`report`（只提示你）或 `off`。

---

## 设计文档

这个项目的文档用 docstrata 自己管理：

| 文档 | 内容 |
|------|------|
| [产品主张](docs/prd.md) | 定位、价值原则、功能范围、roadmap |
| [文档索引](docs/INDEX.md) | 全部决策与踩坑条目 |
| [写作规范](skills/docstrata/references/writing.md) | 写什么、怎么写、认知标注、读者测试 |
