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

The implementation owner, often a junior developer, needs to know whether the
code and tests honor the ADR, what to fix or verify first, and enough verified
behavior to explain it. Done is a validated, non-empty
`adr-impl-review-report.html` with its native artifacts, plus a short completion
response. This is a disproof-based review, not a proof: two perspectives hunt
for unnecessary changes and missing behavior, and a passing test shows only that
the executed cases found no counterexample.

The **implementation verdict** (do code and tests honor the ADR?) and **PR
comprehension readiness** (can the reader explain the behavior and causal path?)
are separate: `PASS` never implies comprehension readiness. The quiz is required
— one or more questions within the effective reader level's limit, or
`comprehensionCheck.excluded` only when the user explicitly excluded it —
following report-writer's [comprehension workflow](../report-writer/references/comprehension.md)
while preserving verdicts, native audit fields and PR-specific readiness.

Read `docs/adr/<context>/glossary.md` and the root `docs/adr/glossary.md` when a
term needs a definition (missing glossaries are normal); unclear or conflicting
meanings are reported without editing. When `docs/ontology/` holds Turtle
documents, apply `${CLAUDE_PLUGIN_ROOT}/references/business-context.md`: connect
the feature's business scenarios to ADR rows and execution evidence, and report
each model/ADR alignment gap — including a rule, hand-off or criterion no ADR
states — separately from the implementation verdict, with its owning route (an
ADR change, or the model through ontology-writer). Such gaps are not code
violations or promotion conditions; completion is judged by the ADR rows.

Write the human-facing report in the language the user requests or uses, else
the ADR's dominant language, keeping stable anchors and precise technical terms.

Apply `${CLAUDE_PLUGIN_ROOT}/references/non-invasive-harness.md`: mode,
perspectives, evidence and verdicts are contractual; subagent count, execution
style, parallelism and model are yours to choose. Read
`${CLAUDE_PLUGIN_ROOT}/references/subagent-dispatch.md` before planning
execution and pick the smallest strategy that keeps the perspectives and
evidence, recording only material isolation limits.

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

The review consumes the approved intent and regeneration checklist; it is not a
routine post-implementation gate that reopens them.

## The abstraction ladder — which level owns each disagreement

PRD, ADR and code are one system at three resolutions (`concepts.md` "The
abstraction ladder"). The ADR says why and what the result must honor; the code
says how. Each finding answers "which level owns this fact?":

| Disagreement                                          | Level that owns it          | Category                   | Route                                    |
| ----------------------------------------------------- | --------------------------- | -------------------------- | ---------------------------------------- |
| The ADR's contract is not honored in code             | ADR (the contract)          | `Spec violation`           | fix the code                             |
| Names, signatures, wire form, field names differ      | Code (implementation facts) | `Impl-fact mismatch`       | remove ADR detail via sync               |
| The code adds an ADR-worthy behavior no level decided | neither yet                 | `Undecided behavior`       | escalate only if contract choice remains |
| The code implemented a different coherent decision    | contested                   | `Decision changed in code` | escalate, then log it                    |

- A differing allowed value set or transition rule is a `Spec violation`; only
  an identifier's name or representation is `Impl-fact mismatch`, because
  routing a set difference to `/adr-sync` would rewrite the contract to match
  the code.
- Code that enforces a contract (caps, transition guards, permission checks,
  required-field validation) is required; "it passes without this" is not
  evidence for removal.
- Apply the ADR admission gate before raising code to the ADR. Replaceable
  libraries, SDKs, frameworks, middleware, module layouts, credential chains,
  signers, auth adapters and tuning are code-level choices while contracts and
  architecture/security boundaries hold, not `Undecided behavior`.
- Material discretion is still reported once, by the sufficiency pass, as
  Notable implementation choices: choices affecting runtime behavior, failure
  handling, operations, cost or maintenance, with the value, code evidence,
  intent fit (via the contract and boundaries it preserves, not invented
  history) and why it matters. An unverified external premise behind a choice
  (provider guarantee, provenance, ordering, uniqueness, trust boundary,
  platform behavior) that could break safety or the contract is an
  `Unverified risk`.

Whether the ADR itself sits at the right resolution is `/adr-review`'s question.

## Boundaries

- **Report-only**: write only the Markdown/JSON/HTML review artifacts. Code,
  tests, ADRs and the mapping stay untouched, and no finding is resolved by
  editing the ADR.
- **Independent perspectives**: in full mode, necessity and sufficiency each
  ground their conclusions in the original ADR, implementation and change
  scope, code, tests and approved baseline, without seeing each other's results
  or the explanation before synthesis. Standard mode grounds sufficiency the
  same way.
- **The approved ADR is the behavioral spec.** Implementation facts in it are
  `Impl-fact mismatch`; concrete evidence that it is incomplete or
  contradictory is a blocking contract issue for ADR authoring.
- **Evidence over assertion**: each finding carries the applicable ADR quote,
  code location and reproduction or execution result; an unreproduced
  conjecture is an `Unverified risk` naming the premise, its consequence and the
  missing verification. Run reproductions and tests only within
  `${CLAUDE_PLUGIN_ROOT}/references/execution-boundary.md`, read first by
  whoever executes them.
- **Escalate only** for a contract change, contradictory premises, an
  unverifiable material risk or a repair beyond the approved scope; code and
  test defects are remediation.

## 1. Fix the target, implementation scope, and change scope

Identify the ADR as `/adr-impl` does: a file path directly, a category key
through `docs/adr/.mapping.json`, or, with no argument, a selection from the
`Accepted` ADRs. A `Proposed` ADR from `/adr-impl` after implementation and
tests is the pre-promotion review; for another `Proposed` target, confirm once
whether this is a partial-implementation review.

The **change scope** is a PR / commit range or `--base`, else the staged +
unstaged changes, else the merge-base diff with the default branch. It explains
before/after behavior and drives the necessity pass but never caps the review;
if it mixes implementations that cannot be mapped onto the ADR, confirm the
base/range.

Build the **complete implementation scope** from the ADR itself, since the
category name, the diff or a caller's file list each miss code:

1. Run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-impl-review-validate.mjs --contract-rows <adr-path> --compact` once and give every perspective its ordered `D0`/`R1..Rn` IDs and labels as the ledger skeleton; each reads the rows themselves in the full ADR. A `requirement-contract-missing` warning means the rows sit under another heading: within `/adr-impl`, move them under `### Requirement contract` through the owning ADR edit (presentation only) before reviewing; a standalone review records the limit.
2. Search from each row's terms, behaviors, states, boundaries, providers and
   failure results; trace direct and indirect callers and callees, including
   renamed symbols, configuration, generated code and older paths.
3. Map ideal and edge-case tests to rows by the behavior they exercise, covering
   compound rows' clauses, derived obligations and guarantees elsewhere in the
   ADR.
4. Record the confirmed files, tests and call paths. A row or core path you
   cannot narrow is a recorded limit, `UNVERIFIED` coverage and `INCONCLUSIVE`.

Give the perspectives the full ADR and its `.mapping.json` entry, the
implementation inventory and call paths, the raw diff as separate change
context, the project's own `AGENTS.md`, `CONTRIBUTING.md` or `CLAUDE.md`
conventions, an executable test command, and the rule sections that decide
which level owns a disagreement, from the repository's own copy:
`bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs --toc "concepts.md#The abstraction ladder::own" "concepts.md#Named applications of the same test" "concepts.md#What an ADR covers — the gray zone between business and code" "authoring-rules.md#The requirement gate and two filters"`.
It prefers a copy under `docs/adr/`; report `rules-doc-stale`,
`rules-doc-layout-legacy` or a template-sourced section in the final report's
review limits. Pass sections already printed this session with
`--skip "<doc>#<heading>"`, and print more the same way when a finding cites them.

Create one artifact directory under
[review artifact storage](../report-writer/references/review-artifacts.md):
`.adr-review/<timestamp>-adr-impl-review-<adr-slug>-<unique>/`, with Git
exclusion verified first. Pass its absolute path to every agent and record the
start time as `metrics.startedAt`; the final artifact also records the mode and
rationale, per-perspective finding counts and executed test-command count.
Record `bun ${CLAUDE_PLUGIN_ROOT}/scripts/review-changes.mjs --fingerprint` there
and give every perspective each observed test run with the fingerprint of the
paths it exercised; evidence synthesis owns reuse.

### 1.1 Select the review mode

Read `${CLAUDE_PLUGIN_ROOT}/references/implementation-review-mode.md` and record
`reviewMode` with its change and impact evidence. Both modes cover every
contract row.

### 1.2 Choose the explanation depth

Standard mode needs a short Context plus each capability's claim, rows and
direct evidence. Read [explanation depth](references/explanation.md) for full
mode or a separate explanation, [Review Hiking](references/review-hiking.md) for
detailed zooms and [visualization](references/visualization.md) for diagrams.

## Standard mode

Only the sufficiency perspective runs; sections 2–3 do not apply. The contract
rows are the ledger, and the obligation accounting in
`${CLAUDE_PLUGIN_ROOT}/references/implementation-evidence.md` applies in both
modes: every clause, counterexample and actual assertion counts, not coverage
or green tests. Give the sufficiency reviewer `standard`, the scoped ADR, rows
and observed evidence through its short handoff. Hills may run concurrently and
are presented in reader-priority order; an unexecuted core path yields
`INCONCLUSIVE`. There is no necessity pass (`necessityFindingCount` is zero),
fixed Mermaid quota or spec-fitness gate, but the validated HTML report is still
required.

## Full mode

Read [full review](references/full-review.md) before building the baseline; it
owns sections 2–3. Return here for section 4.

## 4. Evidence verification and synthesis

Both modes read [evidence synthesis](references/evidence-synthesis.md) after
collecting evidence. It owns deduplication, contradictions, coverage, choice
fields and the verdicts: `PASS` needs every contract-coverage row `PROVEN` with
the required targeted tests executed and passing; missing core evidence is
`INCONCLUSIVE`.

## Report and artifact stage

Only after evidence synthesis and verdict selection, read
`references/artifact-contract.md` completely and follow it. It owns the
artifacts, validation, rendering, opening once, the completion response and the
quiz's relation to publishing, and selects which children to load. Kept out of
scope discovery and the perspectives, it leaves them focused on evidence.

## Finding routing

This command stays report-only. When findings exist or `/adr-impl` needs the
pre-promotion routing result, read `references/remediation-routing.md`
completely; it owns the **Auto-remediate in the caller** and escalation routes.
