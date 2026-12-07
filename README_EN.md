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

**Records the decisions that code cannot express, so that any later agent session can retrieve the relevant context, and keeps that context current.**

Project documentation for coding agents is usually written to be as complete as possible: a code overview, development notes, and a requirements log. Most of it duplicates the code. It adds to what the agent must read, and it becomes outdated as the code changes.

docstrata takes the opposite approach. Content that code can express goes into the code. A decision is recorded as an ADR only when it is costly to reverse and code cannot express it. A program ensures that every ADR is read and remains current.

docstrata is a minimal, project-level context engine. It focuses on decision records, is not tied to any workflow, and supports Claude Code, Cursor, Antigravity, Pi, and Grok Build. It works on its own or together with Matt Pocock's skills.

```
A decision is made
  │
  ├─ Expressible as a test, a type, or a comment ───▶ write it into the code
  │
  └─ Not expressible in code
       │
       ├─ Does not meet the recording conditions ───▶ not recorded
       │
       └─ Meets the recording conditions ───▶ docstrata record ───▶ an ADR in docs/adr/
                                                                          │
                                                                          ▼
                                                              the ADR list in AGENTS.md
                                                                          │
                                                                          ▼
                                                              loaded when a session starts
```

> docstrata produces its own output in Chinese: CLI messages, the text it writes into `AGENTS.md`, and the skill. It also requires Chinese file names for human-facing documents under `docs/`; this check can be turned off.

---

## Quick start

docstrata requires Node.js 18 or later. It consists of two parts: the `docstrata` command-line tool, and a skill that instructs the agent to use it.

**Install**

```bash
npm i -g https://github.com/linhai0872/docstrata/tarball/main
npx skills add linhai0872/docstrata -g -a claude-code -a cursor -a antigravity -a pi -a grok
```

The first command installs the command-line tool. The second installs the skill into the five agents listed. Remove any `-a` flag you do not need; if every `-a` flag is omitted, `npx skills` detects the agents installed on the machine.

| Agent | Skill location | Project instructions file loaded |
|---|---|---|
| Claude Code | `~/.claude/skills/` | `CLAUDE.md` (configured by `docstrata init` to refer to `AGENTS.md`) |
| Cursor | `~/.agents/skills/` | `AGENTS.md` |
| Antigravity | `~/.gemini/config/skills/` | `AGENTS.md` |
| Pi | `~/.agents/skills/` | `AGENTS.md` |
| Grok Build | `~/.grok/skills/` | `AGENTS.md` |

**Claude Code plugin (optional)**

```
/plugin install docstrata --marketplace linhai0872/docstrata
```

The plugin updates the skill automatically and provides an end-of-session reminder, which is off by default. When only the plugin is installed, `docstrata init` writes the path of the plugin's command into the commit hook; run `docstrata init` again after the plugin updates.

**Enable it in a project**

```bash
docstrata init --locale en
```

This command creates the configuration file (with English managed blocks and `docNaming: "any"`), writes the instructions and the ADR list into `AGENTS.md`, makes `CLAUDE.md` refer to that file, and installs a Git `pre-commit` hook. Omit `--locale en` to use the Chinese defaults. From then on, work with the agent as usual; the agent does the recording.

---

## Why docstrata

docstrata addresses five problems that recur in long-term work with a coding agent.

### 1. The agent proposes rejected options again

**Problem.** A new session can obtain only what the code contains. The code reflects the option that was adopted, but not the options that were rejected or the reasons for rejecting them. The same option comes back repeatedly, and the user explains the decision again each time.

**Approach.** docstrata writes the number and title of every ADR into `AGENTS.md`, and each session loads this list when it starts:

```markdown
### ADR 清单（3 条）

全文在 `docs/adr/` 下，文件名以编号开头。

- ADR-0001 Store sessions in Postgres · `src/session/**`
- ADR-0002 Do not look up domains by company name with Hunter · `src/domain.ts`
- ADR-0003 Keep the current model for bounding boxes · `src/pipeline.ts`
```

Before the agent proposes an option or modifies code named in the list, it consults the corresponding ADR. Each line contains only a number, a title, and a code path; the full text is read on demand.

### 2. Documentation keeps growing, but is rarely read

**Problem.** The number of documents, and the cost of maintaining them, grow with the project. In 195 commits of one real project, the median number of documents modified per working day was 16. The effort does not necessarily pay off: a study of such files found that repository overviews do not improve an agent's task success rate, while they increase inference cost by more than 20% on average ([arXiv:2602.11988](https://arxiv.org/abs/2602.11988)).

**Approach.** Content must pass two filters before it becomes an ADR.

First filter: content expressible as a test, a type, or a code comment goes into the code, where it is updated together with the code and is certain to be seen by whoever changes that code.

Second filter: content that cannot go into the code is recorded only when it meets all four of the following conditions.

| Condition | If the condition is not met |
|---|---|
| The decision is costly to reverse | Reverse it when needed |
| A reader of the code will ask why | No explanation is needed |
| A real trade-off existed: another viable option was available, or the conclusion rests on measured data or an external constraint | There is no trade-off to record |
| The decision is still in effect | It is history, and git keeps it |

The first three conditions come from [Matt Pocock's ADR format](https://github.com/mattpocock/skills/blob/main/skills/engineering/domain-modeling/ADR-FORMAT.md). The body of an ADR is usually a single paragraph.

### 3. It is unclear whether a conclusion still holds

**Problem.** The common ADR format includes a status field (proposed, accepted, deprecated, superseded) that must be updated by hand when a conclusion changes, and the update is often missed. Matt Pocock's repository received a report that in one project, 5 of 7 "proposed" ADRs had long since shipped, and an agent had reasoned from one of those outdated ADRs. Matt then removed the status field from his format.

**Approach.** docstrata ADRs have no status field. The existence of the file is the only criterion: an ADR in `docs/adr/` is in effect. When a conclusion is overturned, `docstrata record --supersedes <old number>` records the new ADR; the command deletes the old file and points the old number at the new ADR, while git preserves the history.

### 4. One failed experiment becomes a permanent ban

**Problem.** "This approach does not work" usually holds only for a particular date, version, and sample. If the record omits those conditions, the conclusion continues to block an approach that has become viable after a model upgrade or a dependency update.

**Approach.** docstrata requires measured data to state its date and sample size, or the condition that calls for re-verification; data without conditions fails the pre-commit check. When the agent reads an ADR, it checks the conditions first. If they are unchanged, it cites the original conclusion and explains why the alternatives were rejected; if they have changed, it points out that the conclusion applies only to the old conditions and recommends a small-sample retest.

### 5. Requirements in a prompt are not carried out

**Problem.** A requirement such as "remember to update the docs" lives in the prompt, and whether it is carried out depends on whether the agent recalls it at the time. The larger the change, the more likely it is to be skipped.

**Approach.** Every task that a program can decide is performed by the `docstrata` command, including assigning numbers, generating file names, updating the list, and deleting superseded files. A Git `pre-commit` hook runs the check before each commit and blocks the commit when it finds an error. The agent judges only three things: whether content is worth recording, how to write the body, and whether a conclusion it reads still applies.

---

## Commands

| Scenario | Command | Principle |
|---|---|---|
| Enabling docstrata in a project | `docstrata init` | Safe to run again; modifies only the part of `AGENTS.md` that it generated |
| Recording a decision | `docstrata record` | One conclusion per file; the title is the conclusion |
| Overturning a conclusion | `docstrata record --supersedes <number>` | A file's existence means it is in effect; the command deletes the old file |
| Committing code | `docstrata check` (run automatically by the hook) | A rule that can be checked does not rely on discipline |
| After editing an ADR title by hand | `docstrata index` | The list is generated by the program, not maintained by hand |
| Finding non-compliant documents in `docs/` | `docstrata docs` | Read-only; modifies no files |
| Splitting old documents into ADRs | `docstrata migrate` | Before archiving, verifies that no date, number, or code identifier is lost |

A complete recording example:

```bash
docstrata record --title "Store sessions in Postgres" \
  --sources "src/session/**" \
  --recheck-when "multi-region deployment is introduced" <<'EOF'
Sessions are stored in Postgres: the team already operates Postgres, and sessions must survive a restart.
Redis rejected: without persistence enabled, a restart loses all sessions.
EOF
```

---

## `docs/` directory rules

Apart from ADRs, `docstrata check` also checks the location and file name of the other documents under `docs/`. It does not check their content.

| Directory | Content |
|---|---|
| `docs/adr/` | ADRs |
| `docs/specs/` | Requirements, design proposals, and interface contracts |
| `docs/guides/` | Integration notes, test manuals, and acceptance and operations procedures |
| `docs/architecture/` | System architecture, data flow, and module descriptions |
| `docs/knowledge/` | Business rules and external reference material |
| `docs/archive/` | Archived documents |

There are two rules: documents must be stored in one of the subdirectories above, and file names follow `docNaming` (`zh` by default when `locale` is `zh`; `any` by default when `locale` is `en`; set `ascii` to enforce ASCII-only file names). Files that programs or other teams refer to by their original names can be exempted via `keepOriginalNames`.

---

## Configuration

The configuration file is `.docstrata/config.json`.

| Setting | Default | Description |
|---|---|---|
| `locale` | `zh` | Language of managed repo files (`AGENTS.md`, `docs/INDEX.md`, `docs/adr/README.md`); `zh` or `en` |
| `docNaming` | Derived from `locale` (`zh` → `zh`, `en` → `any`) | File name rule for non-ADR docs under `docs/`: `zh` requires Chinese characters, `ascii` requires ASCII-only names, `any` allows any language |
| `agentsInlineMax` | `30` | When the number of ADRs exceeds this value, `AGENTS.md` lists ADR numbers by code location |
| `stopHook` | `off` | Whether Claude Code reminds the agent to record decisions at the end of a session; `report` and `block` are also available |
| `docGovernance` | `true` | Whether to check the directories and file names under `docs/` |
| `docDirs` | The six directories above | The allowed subdirectories |
| `keepOriginalNames` | `README.md`, `GLOSSARY.md`, and others | Files exempt from file name language and root-directory rules; `*` is supported as a wildcard |

---

## Components

| Component | Path | Description |
|---|---|---|
| Command-line tool | `src/`, `dist/docstrata.js` | Performs every task that a program can decide |
| Skill | `skills/docstrata/` | Guides the agent in deciding what to record, writing the body, and carrying out migration and tidying |
| Claude Code plugin | `.claude-plugin/`, `hooks/` | Plugin metadata and the optional end-of-session reminder |
| Tests | `test/` | Behavior tests for the command-line tool |

---

## How it differs from Matt Pocock's domain-modeling

docstrata's recording conditions and its "overturn and delete" mechanism come from Matt Pocock's [domain-modeling](https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling). The two agree on what should be recorded; they differ in when a decision is recorded, how later sessions find it, and how the rules are enforced.

| | domain-modeling | docstrata |
|---|---|---|
| When a decision is recorded | During design discussion, triggered by `/grill-with-docs` or `/improve-codebase-architecture` | At any time, including everyday development, experiments, and debugging |
| Who decides to write | The agent proposes; it writes after the user agrees | The agent decides and writes, then informs the user at the end of its reply |
| How later sessions find it | A rules file asks the agent to consult relevant ADRs in `docs/adr/` before starting | `AGENTS.md` lists the title and code path of every ADR |
| Rule enforcement | Relies on the agent following written instructions | The command handles numbering, the list, and deletion; the commit hook catches omissions |
| Measured data | No specific requirement | Must state date and sample size; conditions are checked before the conclusion is relied on |
| Additional features | A `GLOSSARY.md` of domain terms | Directory and file name checks for `docs/` |
| Installation | Markdown files only; usable directly by any agent | Requires Node.js 18 and the `docstrata` command, plus the skill installed with `npx skills` |
| Dependencies | `setup-matt-pocock-skills` must run first; recording is triggered by other skills | Works on its own; depends on no other skill |

**domain-modeling suits** users who already adopt Matt's full set of skills, discuss a design before implementing it, and want to approve every ADR.

**docstrata suits** projects where decisions are mostly made during development, projects with many measured conclusions such as model choices and thresholds, and users who need only to ensure that decisions are recorded and read, without adopting a complete workflow.

**The two can be used together.** They share the `docs/adr/` directory, and docstrata reads Matt-format ADRs without front matter and includes them in the list. domain-modeling can handle design discussion and the glossary, while docstrata handles the list, the commit check, and the conditions on measured data.

---

## More documentation

These documents are in Chinese.

| Document | Content |
|---|---|
| [docs/prd.md](docs/prd.md) | Positioning, principles, and scope |
| [skills/docstrata/SKILL.md](skills/docstrata/SKILL.md) | The full instructions loaded by the agent |
| [docs/adr/](docs/adr/README.md) | This project's own ADRs |

---

## License

MIT
