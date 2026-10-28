---
status: accepted
supersedes: [ADR-0006, ADR-0007]
aliases: [D29]
sources: [src/entries.ts, src/frontmatter.ts, src/index-gen.ts]
sources-hash: 5dac34f8f94d
verified-at: d8cafd4
created: 2026-10-28
---

# 存储：条目化 + frontmatter，层文件改为生成的索引

决策与踩坑一条一个文件，frontmatter 记录 id、status、supersedes、sources（对应代码路径）、verified-at（核实时的 commit）。`requirements.md` / `dev.md` 改为 CLI 生成的索引（一条一行），agent 先读索引再按需打开条目。

实测项目里 dev.md 629 行、requirements.md 526 行；整文件存储导致只能靠 compact 收缩、无法按条判定过期/取代、agent 一读就是全文。

否决"保持一层一个大文件只加文件级 frontmatter"。

后果：`last-verified` 日期改由 `verified-at` commit 承担，过期检测由代码判定（STAMP arXiv:2605.06527：模型自判记忆失效的准确率上限约 55%）。
