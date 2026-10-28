---
name: docstrata
description: "项目级 context 管理：把用户拍板的决策和踩过的坑当场记成条目（docs/adr/、docs/gotchas/），由 docstrata CLI 编号、校验、检测过期、生成 INDEX。用于：用户拍板一个取舍、grill 或讨论得出结论、踩到代码里看不出来的坑、复核过期条目、迁移旧版 docstrata 文档、写 prd 或整理业务材料、合并重复条目（compact）、初始化项目 context。Use for: record a decision or ADR, record a gotcha, stale context, project memory, docstrata init / check / migrate."
---

# docstrata

docstrata 只记代码推不出来的两类 context：**决策**（取舍与被否方案）和**踩坑**。一条一个文件。CLI 负责编号、索引、校验和过期检测；你负责判断什么值得记、写正文、复核过期条目。

前提：`docstrata` 命令可用（Claude Code 插件自动加入 PATH；其他平台用 `npm i -g github:linhai0872/docstrata`）。项目没有 `.docstrata/config.json` 时，先问用户是否运行 `docstrata init`。

## 什么时候 record

当场记，不等会话结束。

- **decision**：用户拍板了一个取舍：在多个可行方案里选定一个、否决一个方案、或定下一条约束。任何形式的对话都算，包括各种 grill、方案讨论、用户随口一句"就用 X"。只记用户确认过的；你的提议用户没表态时不记。
- **gotcha**：你踩到一个代码里看不出来的坑：误导人的现象、外部系统的非显然行为、必须按特定顺序执行的步骤。修完 bug 后问一句"下一个 agent 不知道这条会不会重踩？"，会就记。

不记：代码能直接看出的事实、git log 能复原的过程、在途进度与待办（放 `.scratch/` 或 todo）、AGENTS.md / CLAUDE.md 里的操作规则。术语定义写进 `GLOSSARY.md`（Matt Pocock 格式），不记成条目。

## 怎么 record

```bash
docstrata record decision --title "会话存储用 Postgres" --sources "src/session/**" <<'EOF'
会话存 Postgres：团队已有 Postgres 运维经验，会话需要持久化。

否决 Redis：重启会丢会话，补持久化的成本高于直接用 Postgres。
EOF
```

- **标题**：结论本身，一句话。不写"关于 X 的讨论"。
- **decision 正文**：结论、理由、被否方案及原因，一到三段。格式兼容 Matt 的 ADR。
- **gotcha 正文**：现象、原因、正确做法，各一段。
- **一条一事**：一个决策或一个坑记一条。同一模块的多个坑也分开记，不按主题合并：合并后 sources 变宽，任何一处改动都会让整条过期，读者也找不到具体的坑。
- **`--sources`**：这条结论约束哪些代码，写相对仓库根的 glob，多个用逗号分隔。这些文件内容一变，CLI 就判定条目过期。范围要窄：写 `src/session/store.ts`，不写 `src/**`。没有对应代码的取舍（产品方向、流程约定）不写 sources。
- **`--supersedes <id>`**：新结论整条推翻旧条目时用，旧条目自动改为 superseded。
- **部分修订**：新结论只推翻旧条目的一部分时，不新建条目，直接改写旧条目正文，让它读起来就是现行结论，并写明修订理由，例如"原为保留 30 天，改为长期保留：……"。修订时间由 git 记录。有 sources 的条目改完运行 `docstrata verify <id>`。
- **`--alias <旧编号>`**：迁移时保留旧编号，例如 `D12`。
- 记录后读 CLI 输出的写作提示，按 [references/writing.md](references/writing.md) 修正条目文件。

Matt domain-modeling 写的 ADR 与 docstrata 的决策条目在同一目录、同一编号序列，可以混排。

## 复核过期条目

条目 sources 覆盖的文件内容变了，条目就过期。会话开始和结束时 hook 会列出过期条目；手动查看用 `docstrata check`。

打开条目，对照当前代码判断结论是否仍然成立：

- **仍成立**（改动没碰到结论）：`docstrata verify <id>`。sources 范围不准时加 `--sources` 修正。
- **整条不成立**：和用户确认新结论，再 `docstrata record ... --supersedes <id>`。
- **部分不成立**：和用户确认后，直接改写该条目正文并写明修订理由，再 `docstrata verify <id>`。
- **判断不了**：问用户。不为了消掉提示而 verify。

## 拍板提醒

你请用户做了选择、用户回答后本轮没有新增条目时，Stop hook 会提醒一次。用户的回答定下了取舍，就 `docstrata record decision` 记下，写明被否方案；只改了已有决策的一部分时，直接改写那条正文；用户只是同意执行、或问题还没定，直接结束，不必解释。

## 其他任务

| 任务 | 做法 |
|---|---|
| 初始化 | `docstrata init`，按输出处理旧 context |
| 迁移旧版文档（requirements.md、dev.md 等） | [references/migrate.md](references/migrate.md) |
| 合并重复条目、清理失效条目（用户要求 compact） | [references/compact.md](references/compact.md) |
| 生成或更新 `docs/prd.md` | [references/layer-prd.md](references/layer-prd.md) |
| 整理业务原始材料 | [references/layer-knowledge.md](references/layer-knowledge.md) |
| 和用户 grill 出决策 | [references/grill.md](references/grill.md)：每轮用户回答后，先 record 本轮结论，再问下一轮 |
| 写任何进项目的文档 | [references/writing.md](references/writing.md) |
