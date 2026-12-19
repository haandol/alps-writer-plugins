---
name: adr-rollup
description: Consolidate adopted evolution chains of the same decision within each category, preserving contracts, verified history and approval boundaries. Inspect target ADRs and necessary related evidence; default scope is all categories.
argument-hint: "[category-or-adr-bundle?]"
disable-model-invocation: true
---

# adr-rollup

Turn each adopted evolution chain — ADRs recording successive answers to the
same architectural question — into **one logical decision = one current-state
ADR**, with the evidence-backed major transitions in the category's
`decision-log.md`; Git keeps the individual diffs.

The run is done when every still-applicable contract, its rationale, verified
Status and verification results survive in the survivor or the log; distinct
decisions are untouched; and no official file was overwritten, deleted, moved or
repointed beyond the exact scope the user approved. Pending work stays visible
and goes to its owning completion workflow
([acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action)).

**Reducing the ADR count is not the goal.** When it is unclear whether ADRs
answer the same question, keep them separate.

> **Reports**: Before human-facing reports, apply [report-writer](../report-writer/SKILL.md).

Write to the user and in ADR bodies in the user's language (`authoring-rules.md`
"Conventions"). Read the context's own `docs/adr/<context>/glossary.md` and the
root `docs/adr/glossary.md` when the selected ADRs need a term definition, and
preserve that optional file. For permitted definition edits, and for business
terms the merged ADR relies on where `docs/ontology/` holds Turtle documents,
apply `${CLAUDE_PLUGIN_ROOT}/references/glossary.md` under existing approval.
Review-only work reports unclear or conflicting meanings without editing. With
Turtle documents present, a rollup keeps each category's `realizes` links and
empty record unchanged and does not query business context
(`${CLAUDE_PLUGIN_ROOT}/references/business-context.md`).

## Scope

- **No argument → every ADR** (default): every category under `docs/adr/`.
- **A category** (`adr-rollup auth`): that category only.
- **An ADR bundle** ("merge auth/0001, 0002, 0003"): that bundle only.

**Consolidation happens within a single leaf category** (a feature sub-folder or
a single-feature context), however alike the decisions look: `identity/login`
and `identity/signup` stay apart though they share a bounded context. A cross-cutting ADR directly under a context merges its
chain in place. A category that looks wrongly split is reported under
`Suggestions` instead (re-classification follows `adr-sync` / `structure.md`).

## Evidence selection and reuse

Original ADRs, history and user decisions establish adoption; local code and
tests verify contracts and implementation state; replaceable implementation
details stay in code. Before choosing current content, read
`${CLAUDE_PLUGIN_ROOT}/references/decision-reconciliation.md`. Raw dates or newer
code alone do not establish a contract or grant destructive permission.

Start from the requested scope, the index, all original chain content and
directly related contracts, and go farther for an actual ownership, conflict or
reference question. Reuse complete evidence and verified results while
their sources are unchanged — an absent or failed check is not reusable success.

Three orderings are fixed: approval before
mutation; a comparison of every affected source and destination with the
preparation baseline immediately before apply, which reused evidence does not
replace; and validated history written before any original source is
overwritten or deleted.

## What to merge and what to leave

A merge requires the same architectural question, owned contract boundary and
applicable scope, plus an established succession of adopted decisions.
Replacement links, shared subjects and dates locate candidates; none alone shows
that every contract in a source was replaced. **Superseded is a locator, not
deletion authority**: a full replacement can form a chain, while a partial
replacement or fork may leave both decisions current with separate owners.

Reconcile each original contract as retained, replaced, retired or unresolved,
with scope and source evidence, and verify the owner of every residual contract;
a source stays while residual ownership is unresolved. Rules for different
populations, operations or time windows can coexist, so compare conflicts only
under the same conditions. Broken replacement links, cycles and competing
successors hold the affected decision while independent candidates proceed.

Normal, leave alone: several decisions in one category (**the existence of a
chain is the signal**, not the count); one feature seen from different aspects; a
single ADR whose Status went `Proposed` → `Accepted`.

## Questions and continuation

When intent, conflicts or change approval remain open, read
`${CLAUDE_PLUGIN_ROOT}/references/decision-questions.md`. Prepare independent
work first and collect the questions by feature in one report; every "ask" or
"confirm" below uses that batch, written as `decision-questions.md` specifies. Reuse confirmed
answers and exact existing approval; after answers, apply the authorized scope
and continue validation without another routine prompt.

## Workflow

Steps 1–9 leave official repository files unchanged and keep source passages and
drafts in a disposable directory per
[review artifact storage](../report-writer/references/review-artifacts.md).
Step 10 obtains approval for the concrete paths, checks freshness, then applies;
preparation order is not file-write order.

### 1. Load the index and mapping

- Print the rules a consolidation must keep: `bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs --toc "concepts.md#The abstraction ladder::own" "concepts.md#Named applications of the same test" "concepts.md#What an ADR covers — the gray zone between business and code" "authoring-rules.md#Requirements — what the result must honor" "authoring-rules.md#What to exclude from an ADR" "authoring-rules.md#What to keep in an ADR"` and `bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs --own "structure.md#Directory structure — DDD domain (bounded context) × feature (vertical slice)"`. Print each further section a step cites the same way before applying it.
- Read `docs/adr/.mapping.json` and locate implementation evidence with `structure.md` "Finding the related code". Without an index, infer categories from `docs/adr/<category>/` directory names.
- With no argument, target every `docs/adr/<category>/` on disk; global structure, link and cycle checks belong to the deterministic tools.

### 2. Identify chains per category

In each category, read all ADR bodies with their `Summary:` and `## Status` lines,
`Related` and `Superseded by` links, and group them by the same logical decision;
a category may hold several groups or none. A `Backlog` ADR is a deferred decision, not a current contract: never merge it into a consolidated ADR or change its Status; it stays a separate record, and its body changes only where step 8 repoints a link to a removed or renumbered ADR.

| Outcome                                                                                 | Continuation                                                                                                                                      |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **No chain** — the ADRs own independent current decisions                               | Explain their distinct questions, leave official files unchanged and report the checks performed.                                                 |
| **Unresolved candidate** — adoption, replacement scope or residual ownership is unclear | Gather the evidence in step 3; hold the decision out of destructive changesets, present the concrete choice, and continue independent candidates. |
| **Adopted chain** — successive answers to the same owned question are established       | Prepare steps 3–9, then apply what step 10 approves.                                                                                              |

Follow a delegated owner or residual obligation until resolved or explicitly
held; direct references are a starting point, not a one-hop cap.

### 3–5. Prepare and verify a candidate contract

For an adopted or unresolved candidate, read [candidate contract](references/candidate-contract.md).

### 6–9. Prepare removals, references and history

For a candidate that can be consolidated, read
[references and history](references/references-and-history.md). Numbers and
gaps stay unless renumbering was explicitly requested.

### 10. Confirm the changeset and apply

When a concrete changeset is ready, read [approval and apply](references/approval-and-apply.md)
before presenting it or writing official files.
