---
sources: [src/config.ts, src/check.ts, src/index-gen.ts]
created: 2026-12-07
---

# 项目级配置拆分 locale 与 docNaming

在 `.docstrata/config.json` 中拆分 `locale`（`zh` / `en`）与 `docNaming`（`zh` / `ascii` / `any`），分别控制托管文档语言与文件名校验。省略 `docNaming` 时按 `locale` 自动派生（`zh` 对应 `zh`，`en` 对应 `any`），不在运行期读取本机全局配置。

否决单一语种布尔开关 `requireChineseNames`，因为每种新语言规范都会引入新开关。否决单一 `locale` 绑定全部行为，否则无法表达中文协作说明配英文文件名的混合项目。否决运行时合并用户目录配置，因为 `docstrata check` 跑在 `pre-commit` 与 CI 中，规则必须由仓库配置确定。ADR 标题长度按文本是否含 CJK 字符自动区分上限（30 字与 72 字符），不另设配置项。
