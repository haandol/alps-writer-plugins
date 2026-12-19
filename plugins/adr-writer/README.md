# adr-writer

Record the decisions and exact requirements your code must honor as architecture
decision records (ADRs), then let the agent implement them, test them and prove
the result. ADRs live in `docs/adr/` with an index, so a decision is found
before it is changed and code follows it rather than the other way round.

```mermaid
flowchart LR
    New["/adr-new<br/>or /adr-import"] --> Proposed["ADR: Proposed"]
    Proposed --> Impl["/adr-impl<br/>code + tests"]
    Impl --> Review["/adr-impl-review<br/>evidence report"]
    Review -->|PASS| Accepted["ADR: Accepted"]
    Review -->|gaps| Impl
    Accepted -.->|drift or edits| Sync["/adr-sync"]
```

## What you can do

| Goal                                          | Command                       |
| --------------------------------------------- | ----------------------------- |
| Record a new decision                         | `/adr-new <category>`         |
| Document decisions in an existing codebase    | `/adr-import [scope]`         |
| Find the decision that owns a question        | `/adr-search <query>`         |
| Implement a decision, with tests and review   | `/adr-impl [category]`        |
| Review an implementation against its contract | `/adr-impl-review [category]` |
| Review ADR documents without reading code     | `/adr-review [category]`      |
| Reconcile ADRs with the code after drift      | `/adr-sync [category]`        |
| Consolidate one decision's recorded evolution | `/adr-rollup [category]`      |
| Write a standalone report for a reader        | `/report-writer`              |

## Reports you can read

Reviews end in a standalone HTML report that works offline: the purpose and
context first, then the answer and its limits, figures where they help, the
evidence, and optional self-check questions.

![A report from the bundled example](../../docs/images/report-writer.webp)

Reports start at the easiest level: they explain the background and unpack
project terms at first use. Name another audience or level in the request to
change it.

The screenshot renders the bundled [example report](./skills/report-writer/references/examples/report-with-quiz.json);
`bun run docs:screenshots` regenerates it.

To install only the report skill, without the plugin's hooks or review workflows:

```bash
bunx skills add https://github.com/haandol/alps-writer-plugins/tree/main/plugins/adr-writer/skills/report-writer --global --agent codex
```

Omit `--global` for a project-local installation.

## How it works

ADR-driven development cycle for Codex and Claude Code. The ADR admission gate records only durable requirements and architectural decisions, leaving replaceable libraries, SDKs, frameworks, and credential/auth wiring in code. User-facing authoring leads with decision intent and a Decision Digest, records one reviewable obligation and implementation-independent observable evidence per contract row, and keeps implementation defaults below ADR resolution. Edits and sync lead with semantic changes. Implementation and review use **Hiking**: the complete scope becomes one or more low vertical **Hills**, each representing a user flow, logical capability, or evidence-grounded bounded context. Review uses reading zooms: Context for intent/contracts/scope, Container/Hill for a vertical capability, Component for detailed implementation, and collapsed Code for a focused diff or current excerpt. Contract evidence remains co-located inside the owning Hill.

ADR digests, implementation plans, and document reviews show an ephemeral `Comprehension load: N/10`. The shared rubric is a reading aid: a score alone never delays approved implementation or decides approval/completion. High load may prompt non-blocking split guidance; changing an ADR boundary still follows its existing approval contract.

## Non-invasive by design

Uncommon terminology is explained at first use and, when needed, preserved in
`docs/adr/glossary.md`. ADR authoring requires a clear user meaning, reuses supplied
definitions, and saves new or changed meanings under the existing ADR approval.
Conflicts are resolved before updating entries; unrelated entries are preserved.
The glossary has no ADR number, Status, or mapping entry. It is not a domain
classification exercise and never replaces the contract in an ADR body.

Requirement values that repeat per item, such as the credits each feature
consumes, live in a data document beside the owning ADR: CSV for a flat table,
YAML or JSON only for nested data. The ADR keeps the meaning, units and the
behavior for an unlisted item and links the data from the contract row that uses
it; the data document holds values only and never points back. Features that
only call the owning context rely on its published behavior instead of the data,
so adding an item or changing a value does not ripple through other ADRs.
`adr-structure-lint` parses and checks every data document, and
`adr-data-compare.mjs` compares one with implementation values read from a
structured source. With a business ontology, `/adr-review` also checks ADR
placement and cross-context dependencies against the modeled hand-offs and
reports model-only mismatches apart from its verdicts.

adr-writer is a removable harness over durable artifacts. ADRs retain admitted
decisions, rationale, and requirement contracts; code and tests retain
implementation truth; project conventions remain in README, AGENTS.md, and
CONTRIBUTING. Plans, review transcripts, model choices, and agent topology are
ephemeral. Uninstalling the plugin does not invalidate the artifacts or leave a
hidden approval or execution registry behind.

The shared report skill honors explicit report requests, automatically creates
reports when complex explanations or findings need structured depth, and answers
short, simple requests in chat without files, browser opening or quizzes. If
usefulness is unclear, it asks once and reuses an existing delivery choice for
the same scope. Artifacts explicitly required by a selected specialized workflow
remain required; a generic review request alone does not require a report.

Reports include useful figures whenever evidence and format support them.
Whole-system and multi-step explanations prefer a Mermaid overview before detail,
then expand the same responsibilities. Figures are never a delivery gate, including
for top-down or C4-like requests. User exclusions take precedence; when a figure
is not feasible, preserve the relationships and limitations in prose. Supplied
figures retain syntax checks and separate editorial review of meaning and evidence.

Selected review reports and their evidence stay together in a unique per-run directory
under `.adr-review/` in the reviewed project. The shared report skill verifies
Git exclusion, using a local `.adr-review/.gitignore` when needed so review-only
runs leave tracked configuration unchanged. Repeated reviews preserve earlier
runs; reports are not stored in `docs/` or registered in the ADR mapping.

The skills constrain observable outputs, evidence, allowed actions, escalation,
and lifecycle transitions. They do not request private chain-of-thought or
prescribe a model's internal reasoning sequence. The active model decides
whether a review uses no subagent, one, or several; named or generic roles;
parallel or sequential execution; and which available model performs a role.
The required review perspectives, contract coverage, tests, verdicts, and
Status behavior stay the same.

When an approved ADR revision is unchanged, `/adr-impl` presents a non-blocking plan at every comprehension score. High load can prompt useful split guidance; only a requested split review or a material contract, ownership, publishing or safety choice pauses dependent work. Independent Hills may progress while another verifies. Actual prerequisites, shared-resource conflicts and final verification remain required.

Started on the default branch, `/adr-impl` works in a new branch's own worktree; on any other branch it continues in place, and it asks once before touching uncommitted changes. It commits each verified logical unit (ADR revision, Hill, refactor pass, Status transition) locally and leaves push, pull request, merge and cleanup to you, reporting the branch, worktree and commits at the end.

Every named function or method created or materially changed for ADR behavior uses the repository's language-standard documentation form, such as GoDoc or a Python docstring. The comment explains why the function exists and how it enforces the behavior, reusing contract vocabulary for searchability without citing an ADR number, path, link, or source label. Every implemented behavior also receives an ideal-case test and its relevant edge cases; happy-path-only coverage cannot complete the cycle.

**Standalone**: adr-writer requires no ALPS PRD and never references the `alps-writer` plugin. ADRs are its first-class artifact; code is implemented from ADRs. `docs/adr/.mapping.json` (category metadata; ADRs register by their files) stores no PRD reference. The ADR ↔ code link is not stored anywhere — an agent finds the code an ADR governs by reading the ADR and searching the repo, so refactors never churn a stored mapping.

## Find an existing decision

Use `/adr-search <query>`, or run the local command with Bun 1.4.2 or later:

```bash
bun <plugin>/scripts/adr-search.mjs --query "payment recovery" --json
bun <plugin>/scripts/adr-search.mjs --query "결제 확정" --category ordering
bun <plugin>/scripts/adr-search.mjs --list --status Proposed       # decisions not yet implemented
bun <plugin>/scripts/adr-search.mjs --list --status Backlog        # recorded decisions not scheduled yet
bun <plugin>/scripts/adr-search.mjs --resolve docs/adr/cart/0007-cart-totals.md  # a renumbered path
```

`--list` reads each registered ADR's body Status (every decision file on disk when
there is no usable index). `--resolve` takes an `/adr-impl` argument — a category
key, its unambiguous last segment or a path — and finds a path a renumber moved by
its title in the same category, then by Git rename history. Exit 3 means the
argument is ambiguous.

The search reads registered ADR titles, summaries and sections. Unquoted terms
match in any order; quoted phrases remain adjacent. Short Korean and substring
matches remain supported. Results group each document once and include its
matched fields, source ranges and both current and indexed Status. Follow the
page continuation to inspect further candidates.

Every search reads the current registered files and keeps no index or cache, so
file changes, moves and deletions show in the next search. No database, embedding
provider or package installation is required.

Search never edits a source or changes approval. For an admitted change, read
diagnostics, the relevant categories' index entries and full candidate
documents, then check prerequisites. Widen the lookup when the owner is unclear
or several boundaries are involved.

## Adopt an existing project

Use `/adr-import [project-path-or-feature-scope]` to inspect an existing codebase.
It identifies repository and deployment shape, then builds four reviewable
views: business workflows and events, context boundaries, decision/contract
candidates, and contract prerequisites. Start with important business outcomes
and deepen local source evidence incrementally; a complete detailed system map
is not a prerequisite for preparing independent candidates. One report collects missing
purpose, rationale, contract confirmation and conflicts. Reply with its visible
decision IDs; confirmed work continues through document/index validation without
another routine proceed question. The application code stays unchanged.

Workflow and context maps explain observed behavior and ownership; the
decision-level graph explains which guarantee each prerequisite supplies.
Request/result timing alone does not create an ADR dependency. The existing
index registers individual ADRs but `dependsOn` connects categories; ambiguous
or cyclic projections remain questions rather than silently changing the schema.
Discovery maps stay in the disposable report, while confirmed contracts belong
in their owning ADRs.

For a cycle, the report compares three contract-level options: extract an
independent shared concept, merge one inseparable decision, or orient around an
existing contract owner. It explains applicability, recommends a concrete draft,
and shows the guarantee owners and document changes before asking. All pending
questions are collected once by domain and bounded context; cross-context cycles
appear once with their affected owners. Adding an interface or relabeling a link
does not resolve an ADR decision cycle.

New ADRs are saved as `Proposed`; existing equivalent contracts are unchanged on
repeat import. Known later semantic decisions resolve stale accounts, while
unknown intent remains pending. `/adr-sync` and `/adr-rollup` reuse the same batch
question and automatic-continuation flow within their existing scope and approval
boundaries. A single HTML report opens with the default operating-system opener;
no automation browser or report server is required.

## Consolidate existing decisions

`/adr-rollup` consolidates adopted evolution chains of the same decision within
each category. It starts with the target ADRs and their related contracts,
expanding only for a concrete ownership, conflict or reference question. Source
and tests verify the candidate contracts; it does not require an application-wide
event or context map. Clear chains use contract tables and summaries, with small
local diagrams only when they help a difficult judgment. Global index/link/cycle
checks, complete contract preservation and exact approval remain required.
The agent chooses suitable tools and work order within those boundaries.
Unchanged evidence is reused, changed evidence is refreshed, and detailed
renumbering instructions are loaded only for an explicit number-cleanup request.

## Install

**Codex**

```bash
codex plugin marketplace add haandol/alps-writer-plugins
codex plugin add adr-writer@alps-writer
```

**Claude Code**

```text
/plugin marketplace add haandol/alps-writer-plugins
/plugin install adr-writer@alps-writer
```

## Slash commands

| Command                          | Role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/adr-import [scope]`            | Discover existing business features, gather intent and conflicts in one report, and save confirmed ADR contracts without changing application code.                                                                                                                                                                                                                                                                                                                                                                                                             |
| `/adr-new <category>`            | Apply the admission gate, then author a durable architectural decision directly; assumptions that could change the decision stay in Purpose or Decision Drivers and are checked at an authoritative source before asking when one is available, while implementation-only choices create no ADR                                                                                                                                                                                                                                                                 |
| `/adr-impl [category]`           | Implement vertical capabilities with contract and code/test evidence. Choose independent Hill order or parallelism from actual dependencies and conflicts. Complete full verification and risk-selected review before Status promotion.                                                                                                                                                                                                                                                                                                                         |
| `/adr-impl-refactor [category]`  | Review efficiency, complexity, coupling, duplication, and proportionate reuse; apply only high-confidence local behavior-preserving refactors with before/after tests, using the smallest model-selected review strategy that preserves the safety gates                                                                                                                                                                                                                                                                                                        |
| `/adr-impl-review [category]`    | Check the contract rows a change implements against their observable criteria and report one line per row. With `--deep`: derive the complete implementation scope, write Context, classify question-level diagram requirements, and review each vertical Container/Hill through Component detail and focused Code diff/excerpt evidence. Select `standard` or `full` by risk and open the validated report through a content-fingerprinted local URL. The report always carries comprehension questions unless the user explicitly excludes them (report-only) |
| `/adr-review [category]`         | Review saved ADRs as documents, including the recommended exact-target follow-up after `/adr-new`; honor explicit skip/defer and reuse an unchanged completed review. Code-free and report-only for ADRs; no arg reviews every ADR. After a plugin upgrade it first offers to refresh lagging rule documents (`docs/adr/*.md`), keeping hand edits. Document PASS leaves a new ADR Proposed.                                                                                                                                                                    |
| `/adr-sync [category] [--quick]` | Detect/repair drift between code and ADR, lead with semantic changes, and visualize complex decision, dependency, or unresolved contradiction flows                                                                                                                                                                                                                                                                                                                                                                                                             |
| `/adr-rollup [category]`         | Consolidate ADR groups whose evolution history of one logical decision is split (no arg → all categories)                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

The shared authoring rules and procedures (category-split, Status transitions, finding the code an ADR governs) live in `docs/adr/` (`concepts.md` — the principle, dependency model, and Status transitions; `authoring-rules.md`; `structure.md`; plus `README.md` as the index) — seeded from this plugin's `templates/adr/` on first run. Every command reads them as the single source of truth.

Document review checks intent completeness and **provability**: whether each
requirement states conditions, observable outcomes and criteria that distinguish
compliance from a violation. It compares supplied intent sources when available;
without them, it limits its claim to the ADR's recorded intent. It never reads
code or certifies implementation completion.

A long document review can keep one local checkpoint. A fresh session can resume
the same task there. A new review starts from its current ADRs and inputs. If
its checkpoint is missing, regenerate the plan and review from those sources.
Changed or unverified inputs return to review, and the current scope is checked
together for contradictions. See [document checkpoints](skills/adr-review/references/checkpoints.md).

Implementation and its completion check connect each in-scope obligation to enforcing paths,
actual test assertions and execution results. Coverage distinguishes code
inspection from verified behavior, accounts for all clauses in a compound row,
and includes relevant edges and interactions. A green suite or line-coverage
number cannot replace this evidence. Temporary reproductions do not repair
missing repository regression assertions, and unavailable execution stays
unverified. Evidence remains disposable; no new coverage registry is required.

## Deterministic self-test harness

Six dependency-free scripts let the cycle verify ADRs and deliver implementation-review evidence without an LLM judgment call. The first two check that ADRs are well-formed. The materializer derives repeated Markdown evidence views from `findings.json`, the validator gates `/adr-impl-review` artifacts, the renderer builds a standalone HTML report, and the open helper validates that report before one default-browser open attempt.

| Script                                    | Scope                                                  | Checks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/adr-invariants.sh`               | repo-wide, one-way dependency oracle                   | code→ADR (a) and ADR→PRD (b) reverse references; rollup stale citations (c)/(d). Exit 0/1/2, fail-closed on grep error. A consuming repo can wire it into pre-commit/CI. Its optional root `.adr-invariants-code-ignore` file excludes intentional examples or fixtures from code→ADR scanning only; ADR→PRD and rollup checks remain unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `scripts/adr-structure-lint.mjs`          | per-ADR body + `.mapping.json` + disk state (Node ESM) | Status enum/date (R1), required sections, filename `NNNN-kebab` (no `fN-`), path depth ≤2, anti-pattern key segments (R5a), Decision Drivers count (R13), alternatives ≥2 (R14), Related-link existence (R10), `dependsOn` integrity (R16), category metadata ↔ folders and each ADR's `Summary:` line (R8; ADRs register by their files), values written as code constants (R18 form half — `MAX_TURNS = 20` should read as a domain sentence; the harness never flags a bare number, because deleting a requirement value is the failure mode this plugin guards hardest against), and each `decision-log.md`'s ADR pointer resolving on disk — the one thing checked in an otherwise unindexed convention file, because a rollup renumber can orphan it and no other oracle sees it. Invokes `adr-invariants.sh` and folds its exit. |
| `scripts/adr-status-transition.mjs`       | one ADR body (its category is its folder)              | Moves Status only along the `concepts.md` lifecycle (rewriting the same value refreshes the summary), rejects impossible or future dates, records today's date for a bare `Accepted`/`Deprecated`, and refuses `Accepted` while the category's prerequisites are Proposed, Backlog-only, dangling, cyclic or without a current ADR. It refuses `Backlog → Accepted` and `Accepted → Backlog`, and defers a Proposed ADR to `Backlog` only when its git history never shows `Accepted` (a shallow clone or an unreadable history is refused; outside git there is no history to check). The body's Status (and with `--summary`, its `Summary:` line) is the only write; a legacy index record is kept in line until migrated or not at all.                                                                                             |
| `scripts/adr-prerequisites.mjs`           | target categories in `.mapping.json`                   | The `/adr-impl` step 2 gate: walks `dependsOn` hop by hop, reports dangling hops with their path, cycle members and prerequisites without a current ADR (each category's ADRs are read from its folder), and prints the implementation order deepest first. Exit 0 ready, 3 a prerequisite is Proposed, 4 a prerequisite holds only Backlog ADRs and waits for the user to schedule it, 1 repair the index.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `scripts/adr-index.mjs`                   | the ADR index derived from disk                        | `list` prints category metadata with each category's ADRs read from its folder (path, body Status, `Summary:` line). `migrate` moves a legacy index's `adrs` summaries into the ADR bodies and drops the lists, idempotently; `--check` reports a pending migration without writing (exit 1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `scripts/adr-draft.mjs`                   | one `/adr-new` draft run                               | `init` copies the ADR tree and Related targets into an ignored run, records the baseline and returns the next number (highest plus one; gaps stay). `check` lists the draft's changes and lints it. `apply`, after approval, refuses targets changed or occupied since `init`, a new ADR that is neither Proposed nor Backlog or whose new category has no metadata entry, and conflicting metadata edits; merges the category metadata field by field into the current index (no ADR records — ADRs register by their files), writes every file or none and lints the repository.                                                                                                                                                                                                                                                      |
| `scripts/rule-sections.mjs`               | named sections of the seeded rule docs                 | Prints each requested `doc#heading` section from the repository's copy, falls back to the installed template (or a pre-split `README.md`) and says so, and lists the other headings not already printed, so a workflow reads the rules it cites instead of whole documents. `doc#Heading::own` stops at the first subsection; `--set <name>` prints a named working set of `/adr-new` (`author`, `author-draft`, `author-write`, `author-check`, `layout`) or the ADR reviewer (`reviewer`, `reviewer-check`), each within a host's inline tool output; `--skip doc#Heading` prints a one-line marker for a section the session already holds. Exit 1 when a section is in neither copy.                                                                                                                                                |
| `scripts/rules-doc-diff.mjs`              | seeded rule docs vs installed templates                | Compares each heading-path section: identical, changed (lines only the repository or the template has), template-only or repository-only, with both rules-version stamps. Read-only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `scripts/adr-impl-review-materialize.mjs` | narrative `implementation-review.md` + `findings.json` | Deterministically fills the Abstract, Introduction, each educational Container/Hill, Components, Code diff/excerpt evidence, review diagnostics, contract cards, implementation choices, and visible four-option self-check prompts. It also fills an empty contract `adrBasis` from the ADR and the computed metrics (`unverifiedRiskCount`, `completedAt`, `elapsedSeconds`); a written basis stays for the validator to compare.                                                                                                                                                                                                                                                                                                                                                                                                     |
| `scripts/adr-impl-review-validate.mjs`    | `/adr-impl-review` artifact directory                  | Validates Context, vertical Container/Hill types, Components, focused Code evidence, exact contract assignment, question-level diagram triggers and requirements, hidden-answer comprehension questions, and evidence-complete `findings.json`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `scripts/adr-impl-review-report.mjs`      | validated `findings.json`                              | Renders a self-contained `adr-impl-review-report.html` with Context, Container/Hills, question-specific diagrams, Component detail, collapsed Code evidence, contract cards, findings, and an optional recall-first objective self-check with non-persistent revisit guidance.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `scripts/adr-impl-review-open.mjs`        | rendered HTML report                                   | Rejects a missing or empty report, then opens a valid report through a size/mtime-fingerprinted local URL; unavailable openers keep the verified path and report the reason.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

Run over a project's live ADRs:

```bash
bun <plugin>/scripts/adr-structure-lint.mjs [category]   # deterministic structure + invariants
bash <plugin>/scripts/adr-invariants.sh                   # reverse-reference oracle only
```

`adr-structure-lint` handles the deterministic half of the reviewer's R-rules. By default `/adr-impl-review` runs the completion check (`references/completion-check.md`) that `/adr-impl` uses as its gate. A request for HTML or a quiz presents that check’s results at the same scope. A deep review (`--deep`) derives complete implementation scope from the ADR, keeps the diff as separate change context, builds Context, selects visual questions and records each Hill’s diagram assignment or local omission, assigns every contract row exactly once across vertical Container/Hills, and records Component implementation plus focused Code evidence before synthesizing the verdict. Standard mode uses a decision ledger and sufficiency perspective; full mode adds separately grounded necessity and sufficiency perspectives. Both modes render the same validated Evidence Package and open it once in the host's default browser.

Independent reviews and checks can use the same observed test output while
deriving their own conclusions. With capacity available, run them concurrently
and assemble the findings in reading order after their evidence arrives.

When a previous review identifies its clean commit and relevant inputs,
`bun scripts/review-changes.mjs <commit-id> <path>...` compares those paths
with the working tree, including staged, unstaged and untracked work. Include
the affected contracts, source directories, tests and configuration. Reuse prior
evidence only when intent, scope and non-Git inputs still match. A new request,
uncertain history or incomplete coverage calls for a scoped review. File dates
alone do not determine whether a contract needs updating.

Artifact delivery has a small core contract and a separate native schema.
Worked JSON, quizzes, interactive checks, detailed repair guidance and requested
browser QA load only for the selected operation. The direct report-writer role
uses those same owners, keeping required evidence separate from derived display
wording. Changed-code diffs and unchanged-code excerpts can share one review.
The abstract shows the verdict and next action before detailed evidence. Expand
the table of contents to navigate, or a comparison's evidence to inspect its
source. Diagrams use the bundled official Mermaid parser and browser renderer,
including UML class relations, state transitions, ER cardinality and other
supported views. There is no separate type allowlist. HTML renders offline and
keeps source visible while pending or failed; syntax validation alone is not
reported as SVG completion. Invalid syntax retains the complete source for repair. In the optional
self-check, changing an answer hides the previous result until the next check.

The report uses a readable headline, sans-serif text, generous spacing, and thin
section rules. Its single stylesheet lives in `scripts/adr-impl-review-report.css`
and is embedded in the exported HTML, so sharing or reopening the report needs no
additional assets. Optional `findings.json.title` supplies a review-specific
headline; otherwise the document heading is used.

The materializer and HTML renderer share the same Hill prose composition. An
identical explanation field is shown once within that Hill; distinct actors,
conditions, units, code evidence, and other Hills are retained. The final writing
pass checks the generated output as well as the author's source.

## Business ontology (optional)

A repository may keep a business ontology above its ADRs: Turtle documents
in `docs/ontology/`, maintained with the separate [`ontology-writer`](../ontology-writer)
plugin. It owns business flows, event hand-offs, policies, cross-step rules and
business terms; ADRs stay the only implementation authority and keep values,
state machines and detailed conditions. A category's `realizes` list in
`.mapping.json` is the only link between a feature and the steps it realizes.
This plugin never reads the model: `adr-structure-lint` checks only the shape of
`realizes`, ADR work moves those links when categories split or merge, and the
business-context checks of ADR work run through ontology-writer's query. Scope
other text searches to the ADRs or code being inspected so they cannot return
model content. Without model documents nothing changes.

For development, use the smallest known business scope: unfamiliar work starts
with the BC overview and scoped search; known steps/processes go directly to
detail, and feature-wide work can use the category query. Expand for relevant
dependencies, then read the owning ADR contracts. The
[business-context guide](./references/business-context.md#retrieve-only-the-context-needed-for-the-change)
keeps retrieval selective without replacing required ADR reads or review coverage.

## Hook

One hook supports the main session — **no external LLM calls**; the main model classifies text and decides.

| Hook           | When it fires                          | Role                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SessionStart` | Startup, resume, clear, and compaction | Inject a compact ADR admission directive; admitted work reads `docs/adr/.mapping.json` before code changes. With a business ontology, one more line says that business context is checked through ontology-writer, that a change to business flow, hand-offs, policies, responsibilities, cross-step rules, concepts or terms goes through its model change approval before the ADR, and that work states when it could not be checked |

The directive first applies the ADR admission gate. Requirement contracts, durable boundaries, provider/model choices, key designs, algorithms, and fallback policies enter the cycle and trigger an on-demand lookup: the category metadata in the mapping, the ADRs of the relevant categories (`adr-index.mjs list --category`), widening when the owner is unclear, then plausible ADR bodies in full with their prerequisites; replaceable SDKs, libraries, frameworks, and credential/auth adapters stay in code. The hook never blocks an edit, injects mapping contents, or dictates private reasoning or agent topology. Running at session start, resume, clear, and compaction recovery keeps the directive available without executing on every user message.

Claude Code discovers `hooks/hooks.json` automatically; its manifest does not register the file a second time. Codex registers the same file once through its client-specific manifest. In both clients the only event is `SessionStart` — there is no `UserPromptSubmit` hook.

## Troubleshooting

### Amazon Bedrock rejects a subagent request

Codex sessions using Amazon Bedrock can fail immediately after a review skill starts a subagent:

```text
{"error":{"code":"validation_error","message":"invalid request body: Invalid 'input': value did not match any expected variant","type":"invalid_request_error"}}
```

Codex multi-agent workflows use a hosted Responses API orchestration action. The [Codex Bedrock guide](https://developers.openai.com/codex/amazon-bedrock) explains that the Bedrock path does not use OpenAI's hosted Responses API and that hosted features are unavailable there; the [multi-agent guide](https://developers.openai.com/api/docs/guides/responses-multi-agent) describes that orchestration action. With the current Bedrock transport, disable multi-agent before starting the session so the invalid request is never sent:

```toml
[features]
multi_agent = false
```

Put that setting in the `~/.codex/config.toml` used by the Bedrock session, then start a new Codex session. Existing subagent threads may retain the failed request state.

The review skills degrade as follows:

| Skill                | Bedrock / no-subagent behavior                                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `/adr-review`        | Reviews ADRs sequentially in the main session and reports that isolated contexts were absent                                     |
| `/adr-impl-review`   | Runs the required perspectives as separate main-session passes and reports the isolation limit                                   |
| `/adr-impl-refactor` | Uses the available review path; automatic application still requires local scope, exact evidence, and passing before/after tests |

If provider identity was unavailable and the validation error occurs once, the skills do not retry another named or generic subagent in that command. The plugin never edits a user's Codex configuration automatically.

## Relationship to alps-writer

The companion [`alps-writer`](https://github.com/haandol/alps-writer-plugins) plugin writes ALPS documents. `/feature-to-adr` transfers each implementable Feature's complete contract into one or several ADRs and delegates new decision owners to this plugin's `/adr-new`. After handoff, ADRs are the implementation authority and the PRD is a legacy planning document. Explicit re-import is an ALPS-side semantic comparison; this standalone plugin never reads the PRD.

## License

[MIT](../../LICENSE)

For handouts, the report uses a white background and print styles that fit diagrams
inside the page. When included, the comprehension check follows its owning explanation. On screen, choices remain hidden until requested; in print, questions
and choices are visible while answers, feedback, selected-option marks, controls,
and detailed audit disclosures are omitted. The full evidence stays in HTML.

## Report writing

Use `/report-writer` (or `$report-writer` in Codex) for standalone reports. Review,
sync, rollup and implementation skills also load it before final human delivery.
The opening connects the concrete problem, answer, and material limitations.
Organize peer sections by responsibility and state the outcome before behavior
and evidence. Learning or self-check reports can include a quiz. The skill uses Mermaid for meaningful relationships and checks
reading order, prose, worked calculations, paragraph breaks, and source support.
Its helper renders HTML or Markdown without installing packages. Existing
structured review artifacts remain complete audit inputs.

The default responsive layout centers prose and gives figures and code evidence
more width. Code-review evidence supports diff2html-rendered unified diffs with
old/new line numbers and change highlighting. The library and styles are bundled;
the delivered HTML already contains the diff and works offline. Key evidence
marked for printing remains included, with long lines wrapped to the paper width.

ADR authoring keeps the required sections: Purpose opens with the problem,
intended outcome, and a brief direction preview; the adjacent Decision Drivers
state all currently applicable selection criteria; Decision connects the choice
to its discriminating reason before the exact requirement contract. Current
reasons stay in the body even when the log explains their role in a change. The author
and reviewer check both a fast read of the openings and the complete document.
The Decision Digest likewise presents intent and choice before category or score.

Purpose preserves the judgment context agents need for unspecified details:
whose problem matters, the intended outcome, and supplied priorities or scope.
Agents can choose purpose-aligned reversible details within the explicit
contract and authority; intent cannot justify new policy or scope. Reports
explain how material choices and evidence serve that original purpose. This
adds no fixed framework headings, approval stage, or schema fields.
The ADR structure checker also accepts legacy `Context`; a heading-only rename
preserves the ADR's content and Status. C4 Context and agent context keep their names.

### Local standard reviews

Review mode follows changed protected surfaces and actual impact, not the size of
the existing implementation. Standard still checks the complete contract. A local
review can use a short Context, capability claims, contract rows and direct code
evidence without Container/Component zooms. After materialization,
`adr-impl-review-article.mjs <findings.json> <report.html>` validates and renders
plain standard reports directly through the shared article layout. Selected
diagrams, quizzes, human-decision controls or broader explanation hierarchies use
the rich composition route. Both routes preserve the native evidence and PASS gates.

Implementation, review and repair pass each test run with
`review-changes.mjs --fingerprint`, a content fingerprint of the paths it
exercised, so a later step reruns only what changed. `adr-structure-lint` warns
with `requirement-contract-missing` when an ADR has no `### Requirement contract`
heading, because the review can then extract only its Decision row.
