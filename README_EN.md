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

# docstrata

**Record the decisions that code cannot express, so that every later agent session reads them, and everything it reads is still in effect.**

The usual way to prepare project docs for a coding agent is to write as much as possible: a code overview, development notes, a requirements log. Most of it repeats the code. It adds to what the agent must read, and it goes stale when the code changes.

docstrata takes the opposite approach. What can go in the code goes in the code. Only a decision that is costly to reverse, and that code cannot express, becomes an ADR. A program makes sure that each ADR is read and is still in effect.

docstrata is a minimal, project-level context engine. It does only this one job, is not tied to any workflow, and works with Claude Code, Cursor, Antigravity, Pi, and Grok Build. You can use it on its own, or together with Matt Pocock's skills.

```
A decision is made
  │
  ├─ It can be a test, a type, or a comment ───▶ put it in the code
  │
  └─ It cannot go in the code
       │
       ├─ It does not meet the conditions ───▶ do not record it
       │
       └─ It meets the conditions ───▶ docstrata record ───▶ one ADR in docs/adr/
                                                                  │
                                                                  ▼
                                                      the ADR list in AGENTS.md
                                                                  │
                                                                  ▼
                                                 every later session reads it at the start
```

> docstrata writes its own output in Chinese: CLI messages, the text it adds to `AGENTS.md`, and the skill. It also checks that human-facing docs under `docs/` have Chinese file names. You can turn that check off.

---

## Quick start

docstrata requires Node.js 18 or later. It has two parts: the `docstrata` command, and a skill that tells the agent how to use it.

**Install**

```bash
npm i -g https://github.com/linhai0872/docstrata/tarball/main
npx skills add linhai0872/docstrata -g -a claude-code -a cursor -a antigravity -a pi -a grok
```

The first command installs `docstrata`. The second installs the skill into these five agents. Remove the `-a` flags for agents you do not use. If you omit every `-a`, `npx skills` detects the agents on your machine.

| Agent | Skill location | Project instructions file |
|---|---|---|
| Claude Code | `~/.claude/skills/` | `CLAUDE.md` (`docstrata init` makes it refer to `AGENTS.md`) |
| Cursor | `~/.agents/skills/` | `AGENTS.md` |
| Antigravity | `~/.gemini/config/skills/` | `AGENTS.md` |
| Pi | `~/.agents/skills/` | `AGENTS.md` |
| Grok Build | `~/.grok/skills/` | `AGENTS.md` |

**Claude Code plugin (optional)**

```
/plugin install docstrata --marketplace linhai0872/docstrata
```

The plugin updates the skill automatically, and it adds an optional end-of-session reminder, which is off by default. If you install only the plugin, `docstrata init` writes the path of the plugin's command into the commit hook. After the plugin updates, run `docstrata init` again.

**Enable it in a project**

```bash
docstrata init
```

This command creates the configuration, writes the instructions and the ADR list into `AGENTS.md`, makes `CLAUDE.md` refer to it, and installs a Git `pre-commit` hook. After that, work with your agent as usual. The agent does the recording.

---

## Why docstrata exists

docstrata addresses five situations that recur when you work with a coding agent over a long period.

### 1. The agent proposes an option you already rejected

**The problem.** A new session can read only the code. The code records the option that was chosen. It does not record the options that were rejected, or why. The same option comes back every few weeks, and you explain it again.

**What docstrata does.** docstrata writes the number and title of each ADR into `AGENTS.md`. Every session reads this list at the start:

```markdown
### ADR 清单（3 条）

全文在 `docs/adr/` 下，文件名以编号开头。

- ADR-0001 Store sessions in Postgres · `src/session/**`
- ADR-0002 Do not look up domains by company name with Hunter · `src/domain.ts`
- ADR-0003 Keep the current model for bounding boxes · `src/pipeline.ts`
```

Before the agent proposes an option or changes code that the list names, it opens the matching ADR. Each line has only a number, a title, and a code path. The agent opens the full text when it needs it.

### 2. The docs keep growing, and nobody reads them

**The problem.** The number of docs grows with the project, and so does the cost of maintaining them. In 195 commits of one real project, the median number of docs changed on a working day was 16. The effort does not pay off. A study of such files found that repository overviews do not raise an agent's task success, and that they raise inference cost by more than 20% on average ([arXiv:2602.11988](https://arxiv.org/abs/2602.11988)).

**What docstrata does.** A piece of content must pass two filters before it becomes an ADR.

First filter: if it can be a test, a type, or a comment next to the code, it goes in the code. An explanation in the code changes together with the code, and the person who changes the code is certain to read it.

Second filter: content that cannot go in the code is recorded only when it meets all four conditions.

| Condition | If the condition is not met |
|---|---|
| The decision is costly to reverse | Reverse it when you need to |
| A reader of the code will wonder why | Nobody needs the explanation |
| There was a real alternative, or the conclusion comes from measured data or an external constraint | There is no trade-off to record |
| The decision is still in effect | It is history, and git keeps it |

The first three conditions come from [Matt Pocock's ADR format](https://github.com/mattpocock/skills/blob/main/skills/engineering/domain-modeling/ADR-FORMAT.md). The body of an ADR is usually one paragraph.

### 3. You cannot tell which decisions are still in effect

**The problem.** The usual ADR format has a status field: proposed, accepted, deprecated, superseded. Someone must update the field when a decision changes, and that update is often missed. Matt Pocock's repository received a report about a project in which 5 of 7 "proposed" ADRs had shipped long before. An agent then reasoned from one of those stale ADRs. He removed the status field from his format.

**What docstrata does.** A docstrata ADR has no status field. There is one rule: if a file is in `docs/adr/`, the decision is in effect.

When a decision is reversed, run `docstrata record --supersedes <old number>` to record the new ADR. The command deletes the old file and points the old number at the new ADR. Git keeps the history.

### 4. One failed experiment becomes a permanent ban

**The problem.** "This approach does not work" usually means that the approach did not work on one day, with one version, on one set of samples. If the record leaves out those conditions, the conclusion keeps blocking an approach that would work after a model upgrade or a dependency update.

**What docstrata does.** docstrata requires measured data to state its date and sample size, or to state which change in conditions calls for a new test. If the data has no conditions, the check before a commit fails.

When the agent reads an ADR, it first checks the conditions. If they have not changed, the agent cites the conclusion and says why the other options were rejected. If they have changed, the agent says that the conclusion applies only to the old conditions, and it suggests a small new test.

### 5. A requirement in the prompt is not carried out

**The problem.** A requirement such as "remember to update the docs" lives in the prompt. Whether it is carried out depends on whether the agent recalls it at that moment. The larger the change, the more likely the agent is to skip it.

**What docstrata does.** The `docstrata` command does every job that a program can decide: it assigns numbers, generates file names, updates the list, and deletes superseded files. A Git `pre-commit` hook runs the check before each commit. The commit fails when the check finds an error.

The agent judges only three things: whether a piece of content is worth recording, how to write the body, and whether a conclusion it reads still applies.

---

## Commands

| What you are doing | Command | Principle |
|---|---|---|
| Enabling docstrata in a project | `docstrata init` | You can run it again. It changes only the part of `AGENTS.md` that it generated |
| Settling a decision | `docstrata record` | One decision per file. The title is the conclusion |
| Reversing an old decision | `docstrata record --supersedes <number>` | If the file exists, it is in effect. The command deletes the old file |
| Committing code | `docstrata check`, run by the hook | A rule that can be checked does not depend on discipline |
| You edited an ADR title by hand | `docstrata index` | The program generates the list. Nobody maintains it by hand |
| Finding docs under `docs/` that break the rules | `docstrata docs` | It only reads. It changes no files |
| Splitting old docs into ADRs | `docstrata migrate` | Before archiving, it verifies that no date, number, or code identifier was lost |

A complete record looks like this:

```bash
docstrata record --title "Store sessions in Postgres" \
  --sources "src/session/**" \
  --recheck-when "we deploy to more than one region" <<'EOF'
Sessions are stored in Postgres. The team already operates Postgres, and sessions must survive a restart.
Rejected Redis: without persistence enabled, a restart loses all sessions.
EOF
```

---

## Rules for `docs/`

Apart from ADRs, `docstrata check` also checks the location and file name of the other documents under `docs/`. It does not check their content.

| Directory | Content |
|---|---|
| `docs/adr/` | ADRs |
| `docs/specs/` | Requirements, design proposals, and interface contracts |
| `docs/guides/` | Integration notes, test manuals, acceptance steps, and operations steps |
| `docs/architecture/` | System architecture, data flow, and module descriptions |
| `docs/knowledge/` | Business rules and external reference material |
| `docs/archive/` | Archived old documents |

There are two rules. Each document is in one of the subdirectories in the table. Each human-facing document has a Chinese file name. You can exempt a file that a program or another team refers to by its original name.

---

## Configuration

The configuration file is `.docstrata/config.json`.

| Setting | Default | What it does |
|---|---|---|
| `agentsInlineMax` | `30` | When there are more ADRs than this number, `AGENTS.md` lists ADR numbers by code location instead of listing titles |
| `stopHook` | `off` | Whether Claude Code reminds the agent, at the end of a session, to record a decision it did not record. Other values: `report`, `block` |
| `docGovernance` | `true` | Whether to check the directories and file names under `docs/` |
| `docDirs` | The six directories in the table above | The allowed subdirectories |
| `keepOriginalNames` | `README.md`, `GLOSSARY.md`, and others | Files that are exempt from the Chinese file name rule. `*` is a wildcard |

---

## What it consists of

| Part | Path | What it does |
|---|---|---|
| CLI | `src/`, `dist/docstrata.js` | Does every job that a program can decide |
| Skill | `skills/docstrata/` | Tells the agent what is worth recording, how to write the body, and the steps for migrating and tidying docs |
| Claude Code plugin | `.claude-plugin/`, `hooks/` | Plugin metadata and the optional end-of-session reminder |
| Tests | `test/` | Behavior tests for the CLI |

---

## How it differs from Matt Pocock's domain-modeling

docstrata's recording conditions, and the practice of deleting an ADR when it is reversed, come from Matt Pocock's [domain-modeling](https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling). The two agree on what to record. They differ in when a decision is recorded, how later sessions find it, and what enforces the rules.

| | domain-modeling | docstrata |
|---|---|---|
| When a decision is recorded | During a design discussion, triggered by skills such as `/grill-with-docs` | At any time, including everyday development, experiments, and debugging |
| Who decides to write it | The agent proposes, and writes after you agree | The agent decides, writes, and tells you at the end of its reply |
| How later sessions find it | A rules file asks the agent to look up relevant ADRs in `docs/adr/` before it starts | `AGENTS.md` lists the title and code path of every ADR |
| What enforces the rules | The agent follows written instructions | The command handles numbering, the list, and deletion. A commit hook catches omissions |
| Measured data | No specific requirement | Must state date and sample size. The agent checks the conditions before it relies on the result |
| Other features | A `GLOSSARY.md` of domain terms | Checks on the directories and file names under `docs/` |
| Installation | Markdown files only. Any agent can use them directly | Requires Node.js 18 and the `docstrata` command |
| Dependencies | Run `setup-matt-pocock-skills` first. Other skills trigger the recording | Works on its own. No other skill is required |

**domain-modeling fits when** you already use Matt's full set of skills, you discuss a design before you build it, and you want to approve every ADR.

**docstrata fits when** decisions are often made in the middle of development, the project produces many measured conclusions such as model choices and thresholds, or you want only "decisions are recorded and read" without adopting a whole workflow.

**You can also use both.** They share the `docs/adr/` directory. Matt's ADRs have no front matter, and docstrata reads them and lists them normally. Use domain-modeling for design discussions and the glossary, and let docstrata handle the list, the commit check, and the conditions on measured data.

---

## More documentation

These documents are in Chinese.

| Document | Content |
|---|---|
| [docs/prd.md](docs/prd.md) | Positioning, principles, and scope |
| [skills/docstrata/SKILL.md](skills/docstrata/SKILL.md) | The full instructions that the agent reads |
| [docs/adr/](docs/adr/README.md) | This project's own ADRs |

---

## License

MIT
