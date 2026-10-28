# 迁移旧 context

把旧版 docstrata 的层文件（`requirements.md`、`dev.md`、`wiki.md`、`repo-wiki.md`、旧 `INDEX.md`）拆成条目。CLI 给出计划并校验，你负责拆分。

## 流程

1. 运行 `docstrata migrate` 查看逐文件计划（`init` 判定规模小时会直接给出）。规模大时，先向用户说明文件数和行数，用户确认后再动手。
2. 一次处理一个文件：
   1. 运行 `docstrata migrate --ledger <文件>`，生成台账 `docs/archive/<文件名>.map.md`。台账列出文件里每个标题和顶层列表项。
   2. 通读全文，按下文规则拆分，逐条 `docstrata record`。每处理完一个单元，在台账那一行填去向：条目编号、文件路径或 `删除：<理由>`。
   3. 运行 `docstrata migrate --archive <文件>`。归档前 CLI 做三项检查，不通过就拒绝：
      - 台账每一行都填了去向，条目编号和文件路径都存在；
      - 每个 `### Dn` 都有别名为 `Dn` 的条目；
      - 仓库里没有对旧文件的引用。代码、测试、文档里的引用会被逐处列出，改为指向对应条目；内容没有拆成条目的，改为指向 `docs/archive/<文件名>`。

   归档后台账留在 `docs/archive/`，记录旧内容去了哪里。`wiki.md`、`repo-wiki.md`、旧 `INDEX.md` 不拆分，不需要台账。
3. 全部文件处理完，运行 `docstrata check`，修掉错误和断链；record 时打印的写作提示会被后续输出冲掉，统一在这一步看，再做一次读者测试（见 [writing.md](writing.md)）。
4. 向用户汇报：每个文件拆成了哪些条目，丢弃了哪些内容、为什么。按台账汇总，不凭记忆复述。

## 拆分规则

### requirements.md

- 每个 `### Dn` 拆成一条 decision，加 `--alias Dn`。标题写决策结论。正文保留结论、理由、被否方案，"背景"压成一句理由。
- 按编号顺序迁移。Dm 推翻了 Dn 时，迁移 Dm 加 `--supersedes Dn`；推翻多条时用逗号分隔，例如 `--supersedes D1,D23`。被推翻的 Dn 也要迁移，保留别名与历史。
- Dn 只有一部分被推翻时，照常迁移 Dn，但删掉原文里"[过期] 见 Dm"这类注释；迁移 Dm 时加 `--amends Dn`。INDEX 会在 Dn 那一行显示"部分修订：Dm"。有效条目正文里留着 `[过期]` 时，`check` 会提示。
- Dn 描述的机制在当前版本已被删除、又没有一条明确推翻它的决策时：照常迁移（保留别名），再把 frontmatter 的 `status` 改为 `deprecated`，正文末尾加一行 `[过期] <删除原因>。见 <相关条目>`。INDEX 只列有效条目，deprecated 条目不会干扰后续会话。
- Background、Goals、Non-goals 并入 `docs/prd.md` 对应章节。prd 已有同义内容时丢弃。
- 需求与验收标准（`R1`、`R2` 这类编号条目）并入 `docs/prd.md` 的"需求"节，保留原编号：代码、测试和其他文档会按编号引用它们。需求不是决策，不拆成 decision。
- Constraints 每条拆成一条 decision。
- 变更记录丢弃，git 能复原。

### dev.md

- 踩坑、实践结论拆成 gotcha，一个坑一条，`--sources` 指向相关代码。原文把多个坑写在同一节里时，也逐个拆开，不按章节合并成一条。
- 关键实现决策拆成 decision。已否定的方案写进相关决策的正文；没有相关决策时单独成条。
- 需求到实现的映射、延伸知识：代码能推出的丢弃；外部系统的非显然行为拆成 gotcha。
- 现状快照、进度、待办丢弃。

### 其他文件

- `wiki.md`、`repo-wiki.md`：内容代码能推出，不迁移，直接 `--archive`。
- 旧 `INDEX.md`：直接 `--archive`，CLI 会重新生成。旧文件里 CLI 推不出的阅读顺序说明，移到新 INDEX 生成区之外。
- `prd.md`、`knowledge/`：留在原位，它们不是条目。

## sources 怎么填

- 逐条判断这条结论约束哪些文件，找不到对应代码就不填。
- 填 sources 会把条目标记为"已按当前代码核实"。所以先确认结论与当前代码一致再填；不一致的，问用户，或者迁移后用新条目 supersede。

## 编号

旧 D 编号作为别名保留：commit 和对话里出现的 "D12" 仍可用 `docstrata verify D12` 定位到条目。新编号接在 `docs/adr/` 现有最大编号之后。
