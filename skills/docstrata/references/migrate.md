# 迁移旧版文档

把旧版 `docs/dev.md`、`docs/requirements.md`、`docs/gotchas/`、`docs/wiki.md`、`docs/repo-wiki.md` 和旧 `docs/INDEX.md` 迁到新版 `docs/adr/`。

## 开始之前

1. 运行 `docstrata init` 或 `docstrata migrate`，查看待迁移的文件数量和行数。超过自动转换上限时，先向用户说明规模，确认后再动手。
2. `docs/wiki.md`、`docs/repo-wiki.md` 和旧 `docs/INDEX.md` 属于代码能推导出来或自动生成的文件，直接运行 `docstrata migrate --archive <文件>` 归档，不需要建台账。

## 逐文件、逐节迁移

一次只处理一个待拆分文件。超过 150 行的文件按二级标题一节一节做，做完一节再进下一节，防止一次塞入过多内容导致遗漏：

1. **生成台账。** 运行 `docstrata migrate --ledger <文件>`，生成 `docs/archive/<文件名>.map.md`。台账列出文件里每个标题和顶层列表单元。
2. **按节拆分并回填台账。** 每处理一节：
   - 通读这一节，对每个单元按四条标准筛选：关键、代码里看不出来、有参考价值、现在仍然有效。
   - 符合标准的单元，运行 `docstrata record` 记进 `docs/adr/`。
     - `requirements.md` 里的 `### D<n>` 用 `--alias D<n>` 保留编号；已经被推翻的旧决策，把旧做法和证据并入现行 ADR 的被否方案，并把旧 `D<n>` 一并写进 `--alias`。
     - 实验数据和坑原样保留日期、样本数、比例、命令、配置值和代码标识符，需要重测的补上 `--recheck-when`。
     - `requirements.md` 中的背景、目标和 `R<n>` 需求并入 `docs/prd.md`。
   - 不符合标准的单元（代码能看出来、纯进度流水、已经失效的过程记录），在台账里写 `删除：<具体理由>`。
   - 当场填完这一节所有台账行的 `→`：写条目编号（`ADR-xxxx` 或 `D<n>`）、目标文件路径，或 `删除：<理由>`。如果某个单元只需保留结论、主动舍弃了旧标识符或次要数字，在去向后加注 `（删细节：<理由>）`。
   - 本节完成标准：这一节对应的台账行都已填完，新写的 ADR 通过 `docstrata check` 且没有实测条件报错，再进入下一节。
3. **校验硬数据并归档。** 整份文件拆完后，运行 `docstrata migrate --archive <文件>`。CLI 会检查三件事，任一项不通过都会拒绝归档：
   - 台账每行都有去向，且目标条目或文件存在。
   - 未标删除的单元里，所有日期、带单位或比例的数值以及行内代码标识符都出现在目标文档中。
   - 仓库里没有指向旧文件的残留引用；如有，按输出逐处改为指向新 ADR 或 `docs/archive/<文件名>`。
4. **合并旧 `docs/gotchas/`。** 逐条检查 `docs/gotchas/` 里的条目，仍然有效的用 `docstrata record --alias GOTCHA-xxxx` 迁进 `docs/adr/`，然后删除旧文件和 `docs/gotchas/` 目录。

完成标准：待迁文件全部归档进 `docs/archive/` 且保留台账，`docstrata check` 退出码为 0，并向用户给出一份简短汇总，列出新建的 ADR、删除的内容和理由以及 `docstrata check` 的结果。
