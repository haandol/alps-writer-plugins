---
name: adr-impl
description: Implement an ADR — check dependencies first, implement prerequisites in topological order, write code, run tests, apply verified low-risk refactors, check the implemented contract rows against the ADR's observable criteria, then auto-promote ADR Status from Proposed to Accepted. Enforces the ADR-first development cycle. Use when the user invokes /adr-impl or asks to implement an ADR / a Proposed feature whose decision is already recorded. Keywords - "/adr-impl", "ADR 구현", "implement ADR", "Proposed ADR 코드 반영".
argument-hint: "[adr-path-or-category]"
---

# adr-impl

The user gets working code that honors an approved ADR contract. Done means:
prerequisites are `Accepted`, every contract row this change implements passes
the completion check, the full suite passes, and a `Proposed` target is promoted
to `Accepted` (an unchanged dated `Accepted` target stays). When evidence is
missing, name the next action that can establish it ([acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action)).

This command writes code and tests, and — when a decision or requirement
changes — the owning ADR and its `decision-log.md` under the approval in
[planning](references/planning.md). Land an edited contract and its code on the
shared branch together (`authoring-rules.md` "change unit").

> **Reports**: Before human-facing reports, apply [report-writer](../report-writer/SKILL.md).

> **Language**: talk to the user and write ADR prose in the user's language (`authoring-rules.md` "Conventions"); phrasing below is a guide, not a literal string.

**ADR first** (business model → ADR → code), so code never silently carries a
decision. With no ADR, apply the ADR admission gate: a durable requirement or
architectural decision needs `/adr-new <category>` first (or `/feature-to-adr`
for ALPS Section 7 features); replaceable libraries, SDKs, frameworks,
credential/auth wiring and other code-level choices need none.

**Status**: `Proposed` = not implemented, `Accepted` = implementation complete,
`Backlog` = recorded, not a development target yet. This command promotes only a
completed `Proposed` target; a `Backlog` target becomes `Proposed` only when the
user schedules it (step 1).

**Terms and business context.** Use the context glossary, then the root glossary;
when an authorized change needs a definition, or ADR content relies on a business
term where `docs/ontology/` holds Turtle documents, follow
`${CLAUDE_PLUGIN_ROOT}/references/glossary.md` under the existing approval. When
`docs/ontology/` holds Turtle documents, read
`${CLAUDE_PLUGIN_ROOT}/references/business-context.md` before planning a change
to a feature linked to a process step: name the checked context in the plan,
connect its scenarios to approved ADR rows and tests, and name what the change
cannot establish. Only ADR rows judge completion and Status, so an open business
path is a separate question, not a precondition.

**Workspace and commits.** Leave the user's default branch and in-progress work
untouched, and leave a history that survives interruption. In a git repository,
before this command's first write (ADR, index, code or tests):

- On the default branch, create a new branch from the current commit in its own
  worktree and make every change there; when the host can move the session into
  a worktree, do so, so later tools run inside it. Prepare it as the repository
  documents (for example, install dependencies) before running tests.
- On any other branch or worktree, continue there. An explicit user request to
  work in place wins.
- If the default branch's tree has uncommitted changes, list them and ask once
  whether to bring them into the new worktree or leave them and start from the
  current commit. Until answered, do not move, discard or commit them.

Commit locally after each verified logical unit — the ADR revision, each Hill or
independently verified change inside it once its targeted tests pass, a refactor
pass, the Status transition — in the repository's message convention; do not
start the next unit with verified work uncommitted. When a commit hook fails,
fix the cause and make a new commit; never bypass hooks or rewrite commits.
Push, pull requests, merges and branch or worktree removal happen only on the
user's request. These commits are not the change unit: the ADR and its code
still reach the shared branch together. Outside git, or when a worktree or
commit is impossible, say why and how to fix it, and continue in place.

## Procedure

First print the rules this command acts on, from the repository root:
`bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs --toc "concepts.md#What an ADR covers — the gray zone between business and code::own" "concepts.md#Status::own" "concepts.md#Automatic transition rules" "authoring-rules.md#Requirements — what the result must honor" "authoring-rules.md#Conventions"`.
It prints the repository's own copy (hand-edited or pinned included) and names
sections taken from the plugin template or a pre-0.5.0 `README.md`. Act on
these, not remembered defaults; print any further cited section the same way.

1. **Identify the target ADR**

   Resolve the argument with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs --resolve <argument>`.
   For a missing or ambiguous target, a `Backlog` target or deferral request,
   or a change to an `Accepted` decision, follow
   [target and change](references/target-and-change.md).

2. **Dependency check before planning**

   Code built on a missing prerequisite cannot work, so for every selected
   target run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-prerequisites.mjs <category>...`
   and act on its exit code through [dependencies](references/dependencies.md)
   before any plan. Implement several targets in the printed order.

3. **Build the plan**

   Follow [planning](references/planning.md). When the exact ADR revision is
   already approved, publish the plan as a non-blocking progress update and
   proceed; resolve protected contract choices before implementation.

4. **Implement**

   Work Hill by Hill ([Implementation Hiking](references/implementation-hiking.md)).
   Before creating or materially changing handwritten functions, read
   `${CLAUDE_PLUGIN_ROOT}/references/implementation-evidence.md` and apply its
   documentation, comment and executable-evidence contract.
   - **The ADR is the spec.** Follow its behavior rules, state transitions and
     integration methods. Enforce requirement values at face value: limits,
     quotas, intervals, retention, ceilings and targets get real enforcing code
     (checks, counters, expiry), not approximations. Non-numeric requirements
     are contract too — allowed value sets, transition rules, mandatory inputs,
     permissions, visibility, ordering, uniqueness, units. Enum identifier names
     are yours; the set and its transitions are not.
   - **A row pending on an upper-level business change is not approved**
     (`${CLAUDE_PLUGIN_ROOT}/references/glossary.md`): implement the approved
     rows, report the pending one with the change it awaits, and keep the ADR
     `Proposed`.
   - **Below ADR resolution is your discretion.** Pool sizes, backoff, TTLs,
     worker counts, libraries, SDK clients, frameworks, module structure,
     credential provider chains, signers and adapters serve the recorded intent
     in code and are never written into the ADR. Absence from the ADR does not
     make a product rule discretionary: a choice that passes the admission gate
     (it changes a requirement contract or a durable system/data/security
     boundary) is an ADR change.
   - **Verify externally checkable premises** the code relies on (provider
     guarantees, input provenance, ordering, trust boundaries, platform
     behavior) from code, tests, configuration or an authoritative contract; one
     left unverified that could break the contract or safety stops automatic
     completion as an `Unverified risk`.
   - **Gaps** follow the planning resolution order; a real product-policy gap
     gets one consolidated Decision request and an ADR update before continuing.
   - **Decision changes go to the ADR first.** When a gray-zone decision
     (adoption rationale, domain rules, state transitions, fallback) or a
     requirement value needs to change, re-run the admission gate; a replaceable
     means changes in code only. For an admitted change, ask whether the
     decision should change or the ADR be honored. If it changes, update the ADR
     (edit-in-place, or supersede if the topic branches) in the same commit as
     the code, and log a **major** change (`authoring-rules.md` "What to log —
     minor vs major") as one `decision-log.md` line.

5. **Test**

   Read `${CLAUDE_PLUGIN_ROOT}/references/execution-boundary.md` before running
   tests, evaluations or reproductions; verification stays local or in test
   environments.
   - Account for every obligation with its enforcing path, assertions and result
     per `implementation-evidence.md`; a test name, green suite or line coverage
     does not establish completion.
   - Run each Hill's targeted ideal case and relevant counterexample. Then run
     the project's full test command (from `AGENTS.md` or `package.json`) once
     per tree and record it with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/review-changes.mjs --fingerprint`;
     later steps reuse it while the fingerprint is unchanged.
   - A failure goes back to step 4, or to the ADR first when the ADR decided wrongly.
   - Once tests pass, run `/adr-impl-refactor <category>` when the change spans
     call sites, shows concrete duplication or unnecessary work, is broad, or
     carries non-trivial efficiency/complexity risk; for a small local change,
     skip it and say why. Its gate auto-applies only high-confidence, local,
     behavior-preserving candidates with before/after tests, at any priority.
   - If it changed code, rerun the full test command; on failure, undo or correct
     only that pass's changes. Its proposals are wrap-up advice unless one
     exposes an ADR violation or functional defect (back to step 4).

6. **Completion check (completion gate)**

   Follow [completion](references/completion.md), which applies
   `${CLAUDE_PLUGIN_ROOT}/references/completion-check.md`: each contract row this
   change implements needs a passing test asserting its observable criterion,
   plus the full suite. A deep `/adr-impl-review` runs only on request. Preserve
   the target's lifecycle state throughout.

7. **Automatic Status transition when needed and wrap up**

   Only after the completion check passes, follow the same module to promote a
   `Proposed` target and report per-row results.

## Boundaries

- The dependency check (step 2) precedes planning for every target; prerequisites are implemented first, in `dependsOn` order.
- Do not move an ADR into or out of `Backlog` on your own; only the user defers or schedules a decision.
- Do not demote an unchanged `Accepted` ADR to `Proposed` for behavior-preserving implementation or review work.
- Product policy with several valid outcomes — money, permissions, retention, legal/compliance behavior, irreversible data semantics, public contracts, durable fallback — needs a Decision request and an ADR update, not an invented answer.
- `Accepted` is a fact about code behavior: promote only after tests pass, any refactor rerun passes, and the completion check passes.
- Status fields in the ADR body and `.mapping.json` change only through `adr-status-transition.mjs` with the exact ADR path.
