---
name: adr-sync
description: Verify that ADRs in docs/adr/ accurately describe the repository implementation and fix any drift. Uses the ADR index at docs/adr/.mapping.json (categories → adrs with path/status/summary + dependsOn; no code paths and no PRD reference — the implementation an ADR governs is found by reading the ADR and searching the repo). Use when the user invokes /adr-sync or asks to audit ADRs against shipping code or IaC. Keywords - "/adr-sync", "ADR sync", "ADR drift check", "ADR 동기화", "ADR drift 검사".
argument-hint: "[category?] [--quick]"
---

# adr-sync

The user wants each ADR in `docs/adr/` to describe the code that ships today.
Sync is done when every ADR in scope states its admitted decision and requirement
contract as one final-state document, code-level detail has left it,
`docs/adr/.mapping.json` agrees with the bodies, and remaining intent questions
sit in one report. Sync may edit ADR bodies, `decision-log.md` files and the index,
and corrects Status. It cannot establish implementation acceptance, so route an
open implementation or verification gap as in the
[acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action).

For how ADRs are written, `/adr-review` is cheaper: it applies R1-R20 without
opening code and only reports. Write to the user and in ADR bodies in the user's
language (`authoring-rules.md` "Conventions"). Before human-facing reports, apply
[report-writer](../report-writer/SKILL.md).

## Boundaries

These hold in every mode: crossing one changes meaning the user owns or touches
systems outside the repository.

- **Source of truth.** Code is authoritative for Status and code-level facts, which
  usually leave the ADR rather than being mirrored. Admitted gray-zone decisions
  and requirements, numeric or non-numeric, are the ADR's authority. A contract
  difference is a decision, not drift: never rewrite an admitted decision or
  contract to match code. The
  [reconciliation boundary](references/reconciliation-boundary.md) owns the split.
- **Approval.** Changing a decision or contract, adding a requirement found only in
  code, moving files and editing source outside `docs/adr/` wait for the user.
- **Status.** Every Status correction goes through
  `${CLAUDE_PLUGIN_ROOT}/scripts/adr-status-transition.mjs` with the exact ADR path.
  Never promote `Proposed` merely because code and tests exist: `Accepted` also
  requires a passing `/adr-impl-review`, so route that case to `/adr-impl <category>`.
- **Live environments.** Evidence is the repository: source, tests, IaC, manifests
  and local configuration. Never access live infrastructure, provider APIs,
  consoles, remote state, clusters, databases or SaaS administration, even
  read-only or with existing credentials; a claim only they could settle is
  `[Runtime state unverified]`. For infrastructure, deployment, cloud or IaC scope,
  read the [local evidence boundary](references/local-evidence-boundary.md) first.
- **Backlog.** A `Backlog` ADR is not a current contract, and sync never moves an
  ADR into or out of `Backlog`.
- **Questions.** Open intent, conflicts and change approvals go into one report per
  `${CLAUDE_PLUGIN_ROOT}/references/decision-questions.md`; "ask" or "confirm"
  below means add to that batch. After answers, apply the confirmed scope and
  continue, preserving the caller's read-only/quick modes and destructive approval
  boundaries.

## Modes and entry

| Flag      | Mode  | When to use                                                          |
| --------- | ----- | -------------------------------------------------------------------- |
| (default) | Deep  | Periodic audits, after a large refactor, onboarding cleanup          |
| `--quick` | Quick | Regression check after a small code change, token-budget constraints |

A category argument narrows the target (`/adr-sync auth`). Quick mode is Pass 1
alone: it loads no deep authoring rules, drafts no edits and moves no files.

**Reusing a prior check.** When an earlier check names its verified commit and
scope, compare it with the current ADR, code, tests and configuration using
`bun "${CLAUDE_PLUGIN_ROOT}/scripts/review-changes.mjs" <commit-id> <path>...`,
including owning directories where new files could appear. Prior findings carry
over only when the reviewed inputs were clean, the scope complete, and intent and
external inputs unchanged; an empty diff or commit dates alone prove nothing.
Recheck the affected contract for any changed file. This applies in both modes.

**Meanings.** Use the context glossary, then the root glossary, and report term
conflicts on read-only paths. For an authorized definition change, or a business
term where `docs/ontology/` holds Turtle documents, follow
`${CLAUDE_PLUGIN_ROOT}/references/glossary.md` under the existing approval. With
Turtle documents present, read `${CLAUDE_PLUGIN_ROOT}/references/business-context.md`
before changing an ADR body or realigning categories; report a missing compliance
contract as an alignment issue rather than adding it. Returning an ADR to
`Proposed` does not wait for that query.

## Workflow

### 1. Load the index and find the code

Read `docs/adr/.mapping.json`, the single ADR index (categories → `adrs[]` with
path, status and summary, plus `dependsOn`; no code paths or PRD reference). If it
is absent or empty, infer categories from the `docs/adr/<category>/` directories
rather than asking the user for code globs.

Run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-structure-lint.mjs --documents-only --json`
once. Its `documents` array lists the numbered `NNNN-*.md` ADRs, and its
`index-orphan-mapping` and `mapping-dangling-adr` findings are the two-way
disk ↔ mapping drift to report. `decision-log.md` is a convention file
(`structure.md` "Decision log"), not an ADR, so it is never orphan drift.

**Finding the related code.** Narrow each ADR's implementation scope with
`structure.md` "Finding the related code": domain keywords from the Decision,
Mermaid and title, then `Glob`/`Grep`, then a cross-check against the Decision.
Reuse a found scope for the whole run and keep it out of the mapping.

### 2. Pass 1 — quick drift detection

Check each ADR's index summary against its scope (the glossary or `structure.md`
scope-finding help when needed) and mark **In Sync**, **Drift Suspected** or
**Unverified**; an owner the evidence cannot locate stays Unverified. `In Sync`
means ADR ↔ repository implementation only.

If index paths show stale `fN` naming, read
[repository hygiene](references/repository-hygiene.md) and apply its "Canonical
stale Feature-ID naming" detection and proposal. Quick mode ends here.

### 3. Pass 2 — deep verification (deep mode)

Follow [deep verification](references/deep-verification.md). It owns structural
checks, per-ADR claim comparison, the ADR admission gate, the requirement gate and
regeneration test, current-state reconstruction, rationale preservation and
reconciliation.

### 4. Report and resume

Present the result with [result presentation](references/report.md) and
`${CLAUDE_PLUGIN_ROOT}/references/review-report-writing.md`; the chat summary leads
with At a glance and each changed ADR's semantic diff. When user input is needed,
present the one decision report, apply the answers and continue rather than
ending at the question list.

## Notes

- An ADR records why a decision was made; a small bug fix or style change leaves
  it alone.
- Numbers increase within a category, and a number vacated by a split stays a gap;
  closing gaps belongs to `adr-rollup`. Removing an `fN-` prefix or re-keying a
  folder under "Canonical stale Feature-ID naming" keeps `NNNN`, so it is not a
  renumber.
- Before suggesting `[New ADR needed?]`, apply the ADR admission gate: a library,
  SDK, framework, credential/auth adapter or module-structure choice that keeps the
  same contracts and boundaries is implementation discretion. Then apply the
  decision identity check: if an existing ADR answers the same architectural
  question for the same boundary, the change is edit-in-place there, including
  provider changes and reversals. A new ADR fits only when no owner exists or the
  topic truly forks.
