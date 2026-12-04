---
name: adr-impl-review
description: Check that the contract rows a change implements meet the ADR's observable criteria and report a short per-row result; on explicit request, run a deep risk-selected standard or full review with a domain-scoped standalone HTML Evidence Package that exposes contract gaps, test gaps, and excess scope. Report-only; never edits code or ADRs.
argument-hint: "[adr-path-or-category] [--base <ref>] [--deep] [--mode standard|full]"
---

# adr-impl-review

Give the implementation owner an evidence-backed completion verdict and the first unresolved repair or verification step. Only the implementation workflow promotes the ADR. Follow the [acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action).

## Default: completion check

Unless the user explicitly asks for a deep review — `--deep`, a counterexample
search, necessity or sufficiency perspectives, Review Hiking, an Evidence
Package, an HTML report or a quiz — read
`${CLAUDE_PLUGIN_ROOT}/references/completion-check.md`, run it report-only for
the target ADR, report its per-row result and stop. Nothing below applies.

## Deep review (explicit request only)

Everything from here on is the deep review. `--mode` selects its depth.

> **Review results**: Apply [report-writer](../report-writer/SKILL.md).

Read the context's own `docs/adr/<context>/glossary.md` and the root
`docs/adr/glossary.md` only when the selected ADRs need a term definition.
Missing glossaries are normal. Review-only work reports unclear or conflicting meanings without editing.

When `docs/ontology/` holds Turtle documents, apply
`${CLAUDE_PLUGIN_ROOT}/references/business-context.md` for the selected feature:
query its workflow and relevant observation criteria through ontology-writer,
connect the business scenarios to ADR rows and execution evidence — naming, for
each, the evidence checked or why its observation remains unverified — and report
each model/ADR alignment gap separately from the implementation verdict, with the
owning route that resolves it: an ADR change, or the business model through
ontology-writer. A rule, hand-off or criterion on the feature's steps that no
ADR states is such a gap, not something outside the review. Remain
report-only; neither a model-only obligation nor a business fact found only in
code is a code violation, a new gate or a promotion condition: propose the fact
through its owning approval path and judge completion by the ADR rows.

The quiz is required: one or more questions within the effective reader level’s limit, or `comprehensionCheck.excluded`
only when the user explicitly excluded it. Follow
report-writer's [comprehension workflow](../report-writer/references/comprehension.md);
preserve verdicts, native audit fields and PR-specific readiness.

The review establishes the following evidence dependencies; orchestration remains model-selected.

```mermaid
flowchart TD
    ADR["Target ADR"] --> SCOPE["Find complete implementation scope"]
    SCOPE --> RISK
    STANDARD --> CONTEXT["Short Context + behavior and code evidence"]
    FULL --> HIKE["Review Container/Hill → Component → Code"]
    CHANGE["Implementation change context"] --> RISK{"Protected surface?"}
    RISK -->|No| STANDARD["Standard: ledger + sufficiency + targeted tests"]
    RISK -->|Yes or unclear| FULL["Full: necessity + sufficiency + evidence artifacts"]
    CONTEXT --> RULING["Validated HTML Evidence Package"]
    HIKE --> RULING
```

In full mode, the necessity and sufficiency perspectives are grounded separately and do not see each other's conclusions before synthesis (section 3). Start both from the shared baseline concurrently when capacity permits. Standard mode uses the sufficiency perspective and may use compact presentation. This review consumes the approved intent and regeneration checklist and does not reopen it as a routine post-implementation gate.

This is not a mathematical proof of necessity and sufficiency. It is **a disproof-based review that hunts for unnecessary changes and missing behavior from two different perspectives.** A passing test is only evidence that no counterexample was found among the cases actually executed — not a proof of completeness.

> **Language**: this skill and every other harness prompt are written in English. Write the human-facing review report in the language the user explicitly requests or currently uses. If the conversation does not establish a language, use the target ADR's dominant language. Keep stable artifact anchors and technical terms when translation would reduce precision. Any user-facing phrasing below is a guide, not a literal string.

Apply `${CLAUDE_PLUGIN_ROOT}/references/non-invasive-harness.md`: review mode,
required perspectives, evidence, and verdicts are contractual. Subagent count,
named/generic/main-session execution, parallelism, and model selection are chosen
by the current model.

Distinct outputs:

- **Implementation verdict** — whether the code and tests honor the ADR.
- **PR comprehension readiness** — whether the reader can explain the important
  behavior and causal path.

`PASS` never implies comprehension readiness. Quiz passing blocks publishing
only under an explicit user/team gate; authorization and repository checks
remain required. Interactive quizzes require explicit request. The report-stage
artifact contract governs gate application and self-check.

## The abstraction ladder — which level owns each disagreement

Most findings in this review are a disagreement between the ADR and the code, and **every routing call below is really the question "which level owns this fact?"** So hold the principle (`authoring-rules.md` / `concepts.md` "The abstraction ladder") while reading the findings.

PRD, ADR, and code are the same system at three resolutions, and each level exists to be **read alone**. The ADR's question is "why this decision, and what must the result honor?"; the code's is "how is it done?" That split decides every category:

| Disagreement                                          | Level that owns it          | Category                   | Route                                    |
| ----------------------------------------------------- | --------------------------- | -------------------------- | ---------------------------------------- |
| The ADR's contract is not honored in code             | ADR (the contract)          | `Spec violation`           | fix the code                             |
| Names, signatures, wire form, field names differ      | Code (implementation facts) | `Impl-fact mismatch`       | remove ADR detail via sync               |
| The code adds an ADR-worthy behavior no level decided | neither yet                 | `Undecided behavior`       | escalate only if contract choice remains |
| The code implemented a different coherent decision    | contested                   | `Decision changed in code` | escalate, then log it                    |

So the recurring judgment is **not "is the code good?" but "at which resolution does this belong?"** Two guards follow, and they are the same guards `/adr-new` writes under, seen from the other side:

- **Never absorb a contract violation as an implementation fact.** An allowed value set or transition rule differing is `Spec violation` (the ADR owns it); only the identifier name or representation is `Impl-fact mismatch`. Routing a set difference to `/adr-sync` silently rewrites the contract to match whatever the code did.
- **Never treat code that enforces a contract as removable.** Cap checks, transition guards, permission checks, and required-field validation are the code level's job of honoring the ADR level's contract, so "it passes without this" is not evidence.
- **Never promote implementation discretion into `Undecided behavior`.** Before raising extra code to the ADR, apply the ADR admission gate. Replaceable libraries, SDKs, frameworks, middleware, module layouts, credential provider chains, signers, authentication adapters, and tuning choices are expected code-level decisions when contracts and architecture/security boundaries stay unchanged. They are not findings merely because the ADR does not name them.
- **Do not hide material implementation discretion either.** The sufficiency pass records Notable implementation choices once from code outward. Keep only choices that affect runtime behavior, failure handling, operations, cost, or future maintenance, with the selected value or behavior, code evidence, why it fits the ADR intent, and why it matters. Explain intent fit only through the contract and boundaries the choice preserves; never invent historical rationale. Separately inspect externally checkable premises the choice relies on, such as provider guarantees, input provenance, ordering, uniqueness, trust boundaries, or platform behavior. Missing historical rationale or alternatives is not a risk by itself, but an unverified premise whose falsehood could violate safety or the ADR contract is an `Unverified risk`, not an ordinary implementation choice.

A note on scope: `/adr-impl-review` judges the **code** level against the ADR level. Whether the ADR itself is written at the right resolution is `/adr-review`'s question, and the implementation cycle confirms the decision and regeneration checklist before code begins. Never rewrite an ADR from inside this command to make a finding go away.

## Invariant principles

- **Report-only**: never auto-modify code, ADRs, or the mapping. Write only the Markdown/JSON/HTML review artifacts.
- **Independently grounded conclusions**: in full mode, necessity and sufficiency derive conclusions from the original ADR, complete implementation scope, separate change scope, code, tests, and approved baseline without reading each other's results before synthesis. In standard mode, preserve the same grounding for sufficiency. A fixed number or type of agent is not required.
- **The approved ADR is the behavioral spec**: right after implementation, the ADR's admitted decision and requirement contract are authoritative because the implementation cycle confirmed their intent and regeneration checklist before code began. Implementation facts such as API names and actual field names should not be in that spec; when they appear, separate them as `Impl-fact mismatch` and route them for removal. If review finds concrete evidence that the ADR baseline itself is incomplete or contradictory, return it as a blocking contract issue; do not perform a routine confirmation or silently fix the ADR inside impl-review.
- **Evidence over assertion**: every finding includes the applicable basis among an ADR quote, the actual diff or code location, and a reproduction procedure or execution result. Report a conjecture you could not reproduce only as `Unverified risk`. Run reproductions and tests only within `${CLAUDE_PLUGIN_ROOT}/references/execution-boundary.md`; whoever executes them reads it completely first. For an assumption risk, state the externally checkable premise, the contract or safety consequence if it is false, and the missing verification; never request or fabricate private chain-of-thought.
- **Escalation is exceptional**: ask for human judgment only when the approved contract must change, premises contradict, a material risk cannot be verified, or the repair would exceed the approved scope. Evidence-backed implementation and test defects are remediation work, not approval questions.

Before planning execution, read `${CLAUDE_PLUGIN_ROOT}/references/subagent-dispatch.md` completely. Choose the smallest available strategy that preserves the selected perspectives and evidence. Record only material isolation limits.

## 1. Fix the target, implementation scope, and change scope

ADR identification follows the same rules as `/adr-impl`.

- If it is a file path, use that ADR.
- If it is a category key, look it up in `docs/adr/.mapping.json`.
- With no argument, show the list of `Accepted` ADRs and take a selection.
- If it is a `Proposed` ADR invoked by `/adr-impl` after implementation, refactoring, and tests, treat it as the selected pre-promotion completion review and do not ask whether it is partial. For any other `Proposed` target, confirm once whether this is a partial-implementation review.

Determine the **change scope** by this priority:

1. A PR / commit range the user supplied, or `--base`.
2. The current staged + unstaged changes.
3. For a clean worktree, the merge-base diff between the current branch and the default branch.

The change scope explains before/after behavior and is the primary input to a
change-focused necessity pass. It is never the ceiling of the implementation review.

Independently build the **complete implementation scope** for the selected ADR:

1. Run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-impl-review-validate.mjs --contract-rows <adr-path> --compact` once and pass its ordered `D0`/`R1..Rn` IDs and labels to every perspective as the ledger skeleton; each perspective reads the rows themselves in the full ADR. A `requirement-contract-missing` warning means the rows sit under another heading: within `/adr-impl`, move them under `### Requirement contract` through the owning ADR edit (presentation only) before reviewing; a standalone review records the limit.
2. Extract domain terms, behaviors, states, boundaries, providers, and failure
   results from each row.
3. Search the repository from those terms, open the actual code, and trace
   direct and indirect callers and callees. Check differently named symbols,
   configuration, generated code, and surviving older paths where relevant.
4. Find every related ideal and edge-case test by the behavior it exercises, not
   just its name, and map it to its rows; the sufficiency perspective reads its
   setup, actual assertions, mocks and results against each obligation. Cross-check
   each contract row from decision to implementation and back to every relevant
   entry point. Include independent clauses and derived obligations in compound
   rows; search the rest of the ADR for guarantees the mechanical row list misses.
5. Record the confirmed production files, tests, and call paths as the
   implementation scope. A caller-provided file list is a starting floor, never
   a search limit.

Do not infer scope from the ADR category name or the current diff. If any
contract row or core call path cannot be fully narrowed, record the search
limit, mark the affected coverage `UNVERIFIED`, and return `INCONCLUSIVE` rather
than `PASS`.

If the change scope mixes several implementations and cannot be mapped onto the
ADR, do not guess about the necessity pass — get the base/range confirmed. The
complete implementation scope still comes from the ADR itself. After fixing
both scopes, prepare the following original material.

- The full ADR text and its entry in `.mapping.json`
- The complete implementation file/test inventory and confirmed direct and indirect call paths
- The raw diff and changed-file list as separate change context
- **The rule sections that decide which level owns a disagreement**, from the repository's own copy: `bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs --toc "concepts.md#The abstraction ladder::own" "concepts.md#Named applications of the same test" "concepts.md#What an ADR covers — the gray zone between business and code" "authoring-rules.md#The requirement gate and two filters"`. A reviewer working from remembered defaults can route a contract violation as an implementation fact. The command reads a hand-edited or pinned copy under `docs/adr/` first and names any section it took from the template instead; if the copy's stamp lags the installed plugin (`rules-doc-stale`) or a section came from the template or from `README.md` (`rules-doc-layout-legacy`), **say so in the final report's review limits** — the reviewers judged against those rules, so the reader needs to know which version. Pass each section this session already printed (for example in `/adr-impl`) with `--skip "<doc>#<heading>"`, and print a further section the same way when a finding cites it.
- Whichever project conventions exist among `AGENTS.md`, `CONTRIBUTING.md`, `CLAUDE.md` — note these are the **project's own** conventions file, a different thing from `docs/adr/concepts.md` above
- An executable project test command

Create one review artifact directory using
[review artifact storage](../report-writer/references/review-artifacts.md):
`.adr-review/<timestamp>-adr-impl-review-<adr-slug>-<unique>/` under the reviewed
project, with Git exclusion verified before writing artifacts. Pass its absolute
path to every agent that follows. Record the review start time when this directory
is created. The final artifact records the selected mode and rationale,
`metrics.startedAt`, per-perspective finding counts, and executed test-command count; the materializer computes the unverified-risk count, completion time and elapsed seconds.

Record `bun ${CLAUDE_PLUGIN_ROOT}/scripts/review-changes.mjs --fingerprint` with
the directory and give every perspective, in either mode, each observed test run
with the fingerprint of the paths it exercised; evidence synthesis owns its reuse.

### 1.1 Select the review mode

Read `${CLAUDE_PLUGIN_ROOT}/references/implementation-review-mode.md` and record
`reviewMode` with change and impact evidence. Select this before preparing the
explanation structure. Both modes retain the complete contract coverage.

### 1.2 Choose the explanation depth

For standard mode, a short Context plus each vertical capability’s claim,
contract rows and direct evidence suffice. Read [explanation depth](references/explanation.md)
for full mode or when the reader needs a separate explanation or detailed zoom.
Use [Review Hiking](references/review-hiking.md) for detailed zooms and
[visualization](references/visualization.md) when diagrams help the reader.

## Standard mode

For `standard`, execute this section and then continue at **Report and artifact stage**. The full-mode baseline and perspective sections below do not apply.

1. Use the decisions and contract rows identified during scoping as the ledger. The sufficiency pass reconciles each independent obligation and its observable evidence against the ADR and extracts Notable implementation choices once.
   Apply the obligation accounting in `${CLAUDE_PLUGIN_ROOT}/references/implementation-evidence.md`
   in both modes. Code coverage and test success alone never establish contract
   completeness; all clauses, relevant counterexamples and actual assertions matter.
2. Pass `standard`, the scoped ADR, its rows and observed evidence to the sufficiency reviewer. Use the short handoff in the role; the full baseline file and preliminary Trail map belong to the full path.
3. Review independent Hills concurrently when capacity permits. Present them in reader-priority order with contract status, implementation evidence and targeted test results. An unexecuted core path yields `INCONCLUSIVE`.
4. Verify and synthesize findings using section 4's evidence rules. Standard mode has no necessity pass, mandatory separate reporting role, fixed Mermaid quota, or post-implementation spec-fitness gate. The validated HTML report remains required.
5. Continue at **Report and artifact stage** below. In standard mode,
   `reviewMode` is `standard`, `necessityFindingCount` is zero, and `PASS`
   requires every contract-coverage row to be `PROVEN`, all required targeted
   tests passing, no evidence-backed must-fix finding, and no unverified core
   risk.

## Full mode

Sections 2 and 3 apply only to `full`. Section 4's evidence rules serve both modes.

For full mode, read [full review](references/full-review.md) before building the
baseline or deriving either perspective. It owns sections 2–3: the approved
contract baseline, independent necessity and sufficiency, exact numeric and
non-numeric comparison, premise verification and targeted tests. Keep the
perspectives separately grounded; neither sees the explanation or the other's
conclusions before synthesis. Return here for section 4.

## 4. Evidence verification and synthesis

Both modes read [evidence synthesis](references/evidence-synthesis.md) after
collecting their evidence. It owns deduplication, contradictions, exact coverage
and implementation-choice fields, action cards, and verdict selection. Missing
core evidence is `INCONCLUSIVE`, never `PASS`; unverified contract/safety premises
remain risks. Normalize every contract row and preserve original evidence.

## Report and artifact stage

Only after evidence synthesis and verdict selection, read
`references/artifact-contract.md` completely and follow it exactly. It owns the
common standard/full delivery of `implementation-review.md`, `findings.json`,
materialization, validation, HTML rendering/opening and completion response.
Load its schema, example, quiz, repair and interactive children only for the
operations it selects. Do not load it during scope
discovery or the independent review perspectives.

At this stage, build the optional related-ADR comparison under that contract;
perform any additional source reads needed to ground it before reporting.

## Finding routing

This command itself remains report-only. Only when findings exist or
`/adr-impl` needs the pre-promotion routing result, read
`references/remediation-routing.md` completely. It owns the
**Auto-remediate in the caller** and escalation routes. Do not load it for a
finding-free standalone review.

## Prohibited

- The explainer must not omit failure paths, state, or concurrency to "look simple."
- Never pass a reviewer the explanation document or the other reviewer's result.
- Never use ASCII or box-drawing diagrams instead of Mermaid in the junior-facing report.
- Never invent components or call relationships in Mermaid that were not confirmed in the actual code.
- Never expose raw Markdown list markers or a supported Mermaid fence as the primary human-facing rendering.
- Never sort the human report by technical category. Group findings as fix, decision, verification, and suggestion tasks, then preserve the report writer's importance order inside each group.
- Never show ruling controls for ordinary evidence-backed remediation or read-only context.
- Never put implementation chronology ahead of Context and the most
  important verified user or operational behavior.
- Never call technical layers, files, modules, reviewer roles, or review
  lifecycle phases Hills.
- Never synthesize the final verdict while a Hill has an unaccounted contract
  row or unexecuted core vertical path.
- Never use generic `Background`, `Intuition`, and `Code walkthrough` headings
  as a mandatory report template.
- Never invent a user reaction, measurement, project outcome, or causal
  relationship that the ADR, code, tests, configuration, or user did not establish.
- Never include a comprehension question, grading criterion, evidence, or answer
  request in the ordinary main-session completion response.
- Never start the interactive comprehension check unless the user explicitly
  requests it.
- Never state that sufficiency is proven merely because the tests passed.
- Never report an unreproduced conjecture as though it were a confirmed finding.
- Never treat the current diff or a caller-provided file list as the ceiling of the ADR implementation scope.
- Never report either review mode complete without a validated, non-empty `adr-impl-review-report.html`.
- Follow the delivery spine for the default one-time `adr-impl-review-open.mjs`
  and honest `OPENED` or `NOT_OPENED` result; honor explicit delivery overrides.
- Never modify product code, ADRs, the mapping, or existing tests during the review.
