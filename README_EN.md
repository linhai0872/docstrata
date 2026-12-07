<p align="center">
  <img src="docstrata-logo.svg" alt="docstrata" width="480">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green" alt="License"></a>
  <img src="https://img.shields.io/badge/Agent_Skills-compatible-blue" alt="Agent Skills">
  <img src="https://img.shields.io/badge/Claude_Code-plugin-orange" alt="Claude Code">
</p>

<p align="center">
  English | <a href="README.md">中文</a>
</p>

<h1 align="center">docstrata</h1>

<p align="center">Record the decisions your code cannot show, so that every later agent session reads them.</p>

---

> docstrata writes its own output in Chinese: CLI messages, the text it adds to `AGENTS.md`, and the skill. It also checks that human-facing docs under `docs/` have Chinese file names. You can turn that check off.

## The problem

Code shows what a project is. Code does not show why. The option you rejected last month is not in the code, and neither is the reason a timeout is 30 seconds. A new agent session knows none of that. You explain it again, and the agent proposes the rejected option again.

Writing docs helps for a while. Then the docs pile up, nobody reads them, and they go stale when the code changes.

docstrata records less, and records it in one place:

- If you can express something as a test, a type, or a code comment, put it in the code.
- If a decision cannot go in the code and is costly to reverse, record it as one ADR under `docs/adr/`. One decision per file. The body is usually one paragraph.
- docstrata writes the list of ADRs into `AGENTS.md`. Every session reads that list at the start.
- When a decision is reversed, docstrata deletes the old file. Every file in `docs/adr/` is a current decision. Git keeps the history.

## What it consists of

| Part | What it does |
|---|---|
| The `docstrata` command | Assigns numbers, generates file names and the ADR list, checks format, and verifies data when you migrate old docs |
| The skill | Tells the agent what is worth recording, how to write the body, and how to judge whether an old ADR still applies |
| A Git `pre-commit` hook | Runs `docstrata check --no-write` before each commit. The commit fails when the check finds an error |

docstrata writes these files in your project:

| File | Content |
|---|---|
| `docs/adr/NNNN-<title>.md` | One ADR |
| The docstrata section in `AGENTS.md` | Instructions and the ADR list. docstrata does not change anything outside that section |
| `CLAUDE.md` | One line, `@AGENTS.md`, so that Claude Code reads the same content |
| `docs/INDEX.md`, `docs/adr/README.md` | Indexes with links |
| `.docstrata/config.json` | Configuration |

## What becomes an ADR

First check whether the decision can go in the code. If it can, put it there. Otherwise, record an ADR only when all four conditions are true:

1. The decision is costly to reverse.
2. A reader of the code will wonder why it was done this way.
3. There was a real alternative, or the conclusion comes from measured data or an external constraint.
4. The decision is still in effect.

If one condition is false, do not record it. The first three conditions come from [Matt Pocock's domain-modeling skill](https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling).

Measured data must carry its date and sample size. When an agent reads an old ADR, it checks those conditions first. If the conditions still hold, the agent cites the conclusion. If the conditions changed, the agent suggests a new test.

## Install

docstrata requires Node.js 18 or later.

**Claude Code**

```
/plugin install docstrata --marketplace linhai0872/docstrata
```

```bash
npm i -g https://github.com/linhai0872/docstrata/tarball/main
```

Run both commands. The plugin provides the skill. The commit hook runs in your shell, and it needs the `docstrata` command that the second command installs.

On Claude Code versions before 2.1.275, install the plugin in two steps: `/plugin marketplace add linhai0872/docstrata`, then `/plugin install docstrata@docstrata`.

**Other agents**

```bash
npx skills add linhai0872/docstrata
npm i -g https://github.com/linhai0872/docstrata/tarball/main
```

## Use

Initialize once in the project root:

```bash
docstrata init
```

This command creates the configuration, writes the docstrata section into `AGENTS.md`, creates or updates `CLAUDE.md`, and installs the `pre-commit` hook. You can run it again at any time.

After that, the agent records a decision when the decision is made:

```bash
docstrata record --title "Store sessions in Postgres" \
  --sources "src/session/**" \
  --recheck-when "we deploy to more than one region" <<'EOF'
Sessions are stored in Postgres. The team already operates Postgres, and sessions must survive a restart.
Rejected Redis: without persistence enabled, a restart loses all sessions.
EOF
```

Other commands:

| Command | What it does |
|---|---|
| `docstrata check` | Checks ADR format, whether measured data carries its conditions, broken links, the ADR list in `AGENTS.md`, and the directories and file names under `docs/` |
| `docstrata index` | Regenerates the indexes and the docstrata section in `AGENTS.md` |
| `docstrata docs` | Lists the docs under `docs/` whose directory or file name breaks the rules |
| `docstrata migrate` | Splits old docs into ADRs and archives them. Before archiving, it verifies that no date, number, or code identifier was lost |

## Rules for `docs/`

`docstrata check` also checks the other documents under `docs/`:

- Each document is in one of the fixed subdirectories: `adr/`, `specs/`, `guides/`, `architecture/`, `knowledge/`, `archive/`.
- Each human-facing document has a Chinese file name.

You can exempt a file that a program or another team refers to by its original name. Set the subdirectories and the exempt names in `.docstrata/config.json`, under `docDirs` and `keepOriginalNames`. To turn this check off, set `docGovernance` to `false`.

## Configuration

Common settings in `.docstrata/config.json`:

| Setting | Default | What it does |
|---|---|---|
| `agentsInlineMax` | `30` | When there are more ADRs than this number, `AGENTS.md` lists ADR numbers by code location instead of listing titles |
| `stopHook` | `off` | Whether Claude Code reminds the agent, at the end of a session, to record a decision it did not record. Other values: `report`, `block` |
| `docGovernance` | `true` | Whether to check the directories and file names under `docs/` |

## Status

Version 3.0 is a pre-release. The commands and checks are covered by tests. This version has not yet been used in real development sessions over a long period. There is no data yet on whether agents record a decision when they should.

## Relation to Matt Pocock's skills

[Matt Pocock's engineering skills](https://github.com/mattpocock/skills) use the same `docs/adr/` directory, and you can use them together with docstrata. docstrata adds three things: it writes the ADR list into `AGENTS.md`, it deletes the old file when a decision is reversed, and it checks before each commit.

## More documentation

These documents are in Chinese.

| Document | Content |
|---|---|
| [docs/prd.md](docs/prd.md) | Positioning, principles, scope, and roadmap |
| [skills/docstrata/SKILL.md](skills/docstrata/SKILL.md) | The full instructions that the agent reads |
| [docs/adr/](docs/adr/README.md) | This project's own ADRs |
