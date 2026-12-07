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

<p align="center">Record the little that code cannot say. Write nothing else.</p>

---

The first two versions of docstrata did the opposite of what it does now.

They helped an agent write documentation for a project: an overview of the code, development notes, a record of requirements, one layer on top of another. The idea was simple. The more complete the docs, the better the agent knows the project.

Then I replayed the commit history of a real project. Across 195 commits, the median number of docs changed on a working day was 16. On the worst day it was 33. On one day I checked, the same note about the environment had been written three times. The docs had become a second codebase that needed maintenance every day.

Around the same time, a study ([arXiv:2602.11988](https://arxiv.org/abs/2602.11988)) measured whether files written for agents help at all. It found that repository overviews do not raise task success, and that they raise inference cost by more than 20% on average. What agents do follow is content that states a specific requirement.

So the third version turned around. It no longer helps you write docs. It helps you write fewer.

> docstrata writes its own output in Chinese: CLI messages, the text it adds to `AGENTS.md`, and the skill. It also checks that human-facing docs under `docs/` have Chinese file names. You can turn that check off.

## What this tool believes

### If code can say it, let code say it

If a constraint can be a test, write the test. If it can be a type, write the type. Failing that, write a comment next to the line.

An explanation in the code has two advantages. The person who changes the code will see it, and it gets changed together with the code. An explanation in a doc has neither.

A sentence like "output is truncated when the limit is below 16000" belongs above that line of configuration. It does not belong in `docs/`.

### Most of what code cannot say is not worth recording either

Some things are left that code cannot explain: why this option was chosen, which option was tried and dropped, under what conditions a number was measured.

You do not need to record all of those. docstrata records only what meets all four conditions:

1. The decision is costly to reverse. If you can reverse it tomorrow, reverse it then.
2. A reader of the code will wonder why. Nobody needs an explanation for the obvious.
3. There was a real alternative, or the conclusion comes from measured data or an external constraint. If there was only one way, there is nothing to record.
4. The decision is still in effect.

If one condition is missing, do not record it. If you are not sure, do not record it. The first three conditions come from [Matt Pocock's domain-modeling skill](https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling). docstrata added the fourth.

What remains becomes an ADR in `docs/adr/`. One decision per file. The body is usually one paragraph.

### Every file in the directory is a current decision

The usual ADR format has a status field: proposed, accepted, deprecated, superseded. docstrata has no such field.

A status must be updated by a person or an agent, and they often forget. This project's own `docs/adr/` once held 58 files, and 25 of them were dead. Matt Pocock recently removed the status field from his format too, after a user found that 5 of the 7 "proposed" ADRs in their repository had shipped long ago.

docstrata has one rule: if the file exists, the decision is in effect. When a decision is reversed, you record a new one. The command deletes the old file and points the old number at the new ADR. For history, read git.

### Data carries the conditions it was measured under

"This approach does not work" is a dangerous sentence. It usually means: on one day, with one version, on one set of samples, this approach did not work.

So docstrata requires measured data to state its date and sample size. If the data has no conditions, the check before a commit fails.

When an agent reads the record later, it first checks whether the conditions have changed. If they have not, it cites the conclusion and tells you why the alternative was rejected. If they have, it says that the conclusion applies only to the old conditions, and it suggests a small new test. An old conclusion is not a permanent ban.

### What a program can do is not left to the agent's discipline

A prompt that says "remember to update the docs" is forgotten as soon as the change gets large.

So the `docstrata` command does the numbering, the file names, the list, the deletion of old files, and the check before a commit. The agent judges only three things: whether something is worth recording, how to write the body, and whether an old conclusion still applies.

## What it looks like in use

Initialize once in the project root:

```bash
docstrata init
```

Then work with your agent as usual. When you settle a decision that is costly to reverse, the agent records it and tells you at the end of its reply what it recorded:

```bash
docstrata record --title "Store sessions in Postgres" \
  --sources "src/session/**" \
  --recheck-when "we deploy to more than one region" <<'EOF'
Sessions are stored in Postgres. The team already operates Postgres, and sessions must survive a restart.
Rejected Redis: without persistence enabled, a restart loses all sessions.
EOF
```

The number and title of the record appear in `AGENTS.md`. Every later session reads a list like this at the start:

```markdown
### ADR（3 条）

全文在 `docs/adr/` 下，文件名以编号开头。

- ADR-0001 Store sessions in Postgres · `src/session/**`
- ADR-0002 Do not look up domains by company name with Hunter · `src/domain.ts`
- ADR-0003 Keep the current model for bounding boxes · `src/pipeline.ts`
```

Each line has only the number, the title, and the code path. The next time someone asks "should sessions move to Redis?", or someone is about to change a file under `src/session/`, the agent opens ADR-0001 first.

Before each commit, a Git hook checks four things: the format of each ADR, whether data carries its conditions, whether any link is broken, and whether the list is up to date.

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

## Commands

| Command | What it does |
|---|---|
| `docstrata init` | Creates the configuration, writes the instructions and the ADR list into `AGENTS.md`, makes `CLAUDE.md` refer to it, and installs the commit hook. You can run it again at any time |
| `docstrata record` | Records one ADR. With `--supersedes <number>`, it replaces and deletes the old ADR |
| `docstrata check` | Checks ADR format, whether data carries its conditions, broken links, the ADR list in `AGENTS.md`, and the directories and file names under `docs/` |
| `docstrata index` | Regenerates the indexes and the list in `AGENTS.md` |
| `docstrata docs` | Lists the docs under `docs/` whose directory or file name breaks the rules |
| `docstrata migrate` | Splits old docs into ADRs and archives them. Before archiving, it verifies that no date, number, or code identifier was lost |

`docstrata` changes only the section of `AGENTS.md` that it generated. It does not change what you wrote by hand.

## It also keeps `docs/` in order

Apart from ADRs, a project always has some documents for people: requirements, integration notes, architecture diagrams. docstrata does not manage their content. It checks two things:

- Each document is in one of the fixed subdirectories: `adr/`, `specs/`, `guides/`, `architecture/`, `knowledge/`, `archive/`.
- Each human-facing document has a Chinese file name.

The path then tells you what a document is and whether it is still in use. You can exempt a file that a program or another team refers to by its original name.

Set the subdirectories and the exempt names in `.docstrata/config.json`, under `docDirs` and `keepOriginalNames`. To turn this check off, set `docGovernance` to `false`.

## Configuration

Common settings in `.docstrata/config.json`:

| Setting | Default | What it does |
|---|---|---|
| `agentsInlineMax` | `30` | When there are more ADRs than this number, `AGENTS.md` lists ADR numbers by code location instead of listing titles |
| `stopHook` | `off` | Whether Claude Code reminds the agent, at the end of a session, to record a decision it did not record. Other values: `report`, `block` |
| `docGovernance` | `true` | Whether to check the directories and file names under `docs/` |

## Credits

The recording conditions and the practice of deleting the old file when a decision is reversed come from [Matt Pocock's engineering skills](https://github.com/mattpocock/skills). docstrata uses the same `docs/adr/` directory, and you can use both together.

## More documentation

These documents are in Chinese.

| Document | Content |
|---|---|
| [docs/prd.md](docs/prd.md) | Positioning, principles, and scope |
| [skills/docstrata/SKILL.md](skills/docstrata/SKILL.md) | The full instructions that the agent reads |
| [docs/adr/](docs/adr/README.md) | This project's own ADRs |
