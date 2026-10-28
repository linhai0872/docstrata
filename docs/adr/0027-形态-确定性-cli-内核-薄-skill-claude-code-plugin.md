---
status: accepted
supersedes: [ADR-0001, ADR-0023]
aliases: [D27]
verified-at: d2db2c7
created: 2026-10-28
---

# 形态：确定性 CLI 内核 + 薄 skill + Claude Code plugin

用 CLI 承担一切可机械判定的工作：扫描、校验、过期检测、INDEX/索引生成、状态管理。skill 只保留需要模型判断的部分：grill、裁决、写条目正文。Claude Code 端用 plugin 打包 hooks 与 skill。封装程度要高：agent 需要手动执行的步骤越少越好。

CLI 用 TypeScript/Node，npm 分发，代码解析用 tree-sitter。

纯 skill 依赖模型自觉执行流程，项目越大越漏步骤。业界共识是流程与校验交给确定性代码，模型只做稀疏判断。

依据：

- OpenAI harness engineering
- Anthropic "a real guardrail needs to be deterministic"
- Blueprint First（arXiv:2508.02721）

否决"纯 skill 写更细的规则"：解决不了漏步骤。否决 openwiki 式完整 MCP 运行时：工程量过大。

Python/Go 里选 TS：Claude Code 环境必有 Node，与 plugin/Agent SDK 同生态。

取代范围：D1 的"一个 skill 承载全部子命令"，以及 D23 的"质量只靠写作规范约束"。D23 删除 eval 的结论仍成立。

后果：每条强制机制需注明它防的是哪种失误，模型变强后可删（Anthropic 2026-07 删除 Claude Code 80% 系统提示无损）。
