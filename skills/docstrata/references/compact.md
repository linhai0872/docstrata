# compact：合并与清理条目

用户要求 compact 时执行，不自动运行。

## 流程

1. 运行 `docstrata check`，记下过期、未核实的条目和写作提示。
2. 通读 `docs/adr/README.md` 和 `docs/gotchas/README.md` 的全部标题，再打开可疑条目全文。找出四类问题：
   - **重复**：两条说同一件事。record 一条合并版，`--supersedes` 两条旧条目。
   - **已失效但未标记**：结论已被代码或新决策推翻。和用户确认后，用新条目 supersede，或把 frontmatter 的 `status` 改为 `deprecated`。
   - **写成了过程记录**：正文是事情经过。改写成结论加理由。
   - **一条多事**：一条里有多个结论。拆成多条，原条目 supersede。
3. 对每条问一句"下一个 agent 看不到这条，会不会做错决策？"。不会，就改为 `deprecated`。
4. 再运行 `docstrata check`，做读者测试（见 [writing.md](writing.md)），向用户汇报改动。

## 保真

- 改写时，配置值、错误码、命令、版本号、裁决结论逐字保留。
- 认知标注跟着内容走，不因改短而删掉。
- 不删条目文件。失效条目改 status，历史留在原处。
