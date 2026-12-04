# Implementation target and ADR changes

Step numbers refer to the [parent workflow](../SKILL.md). This module settles
which ADR is implemented and, when the request changes a decision, puts that
change in the ADR before any code.

1. **Identify the target ADR**

   Resolve the argument with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs --resolve <argument> --json` and branch on its `kind`:
   - **`path`** → that ADR file.
   - **`category`** → the category key in `docs/adr/.mapping.json` (an exact key, or an unambiguous last segment such as `login` for `identity/login`). This is literal key matching, not a Feature ID lookup: a key like `f1` is taken as-is; the mapping holds no Feature ID field.
   - **`moved`** → the path was found at a new location (same title in its category, or Git rename history after a rollup renumber). Confirm: "`<from>` was moved to `<path>` by a rollup. Shall I implement this file?"
   - **`ambiguous`** (exit 3) → the feature segment exists in several contexts or several files share the title; ask once which one.
   - **`not-found`**, an empty argument, or no mapping → offer the Proposed list.

   **Proposed list.** Run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs --list --status Proposed --json` (it falls back to scanning `docs/adr/` without a usable index) and mention an entry marked untrusted (body and index disagree) rather than dropping it. Also count `--list --status Backlog --json`: Backlog ADRs are never candidates, so show only their count and how to schedule one (name it, or a category whose current ADRs are all Backlog). If the command cannot run, build the list by hand from the mapping categories, or `find docs/adr -name '[0-9][0-9][0-9][0-9]-*.md'` without one (a non-recursive glob misses feature folders), keeping ADRs whose `## Status` is `Proposed`. Show it once:

   ```
   There are N ADRs that have not been implemented yet. Which ADR should I implement?

   1. identity/login — Email signup (docs/adr/identity/login/0001-email-signup.md)
   2. cart — Cart totals (docs/adr/cart/0003-cart-totals.md)

   Answer with a number or a category key. To implement several, answer like "1,2".
   ```

   Treat the answer as the argument and restart step 1. With nothing to list:
   - 0 Proposed but some Backlog — do not report everything as implemented: say that N recorded decisions are in Backlog, not development targets yet, and that naming one to `/adr-impl` schedules it.
   - 0 Proposed and 0 Backlog, or no ADR on disk — say so; a new decision starts with `/adr-new <category>`, or `/feature-to-adr` for ALPS Section 7 features.

   **An `Accepted` target.** Apply the ADR admission gate to the requested change first. A replaceable implementation means (library, SDK, framework, adapter, module layout) or other behavior-preserving reinforcement leaves the ADR and its `Accepted` Status untouched; scope it in the plan. Do not demote an unchanged `Accepted` ADR to `Proposed` merely because code is being edited or reviewed. If it is unclear whether the request is a partial change or a reinforcement, carry that one question into the step 3 baseline approval.

   **An admitted decision or requirement change** — including a change to only a requirement value or rule ("max 7 turns → 10 turns", "retention 30 days → 90 days"), since that changes system behavior even when the code edit is one constant:
   - Apply the **decision identity check**: the ADR stays the owner while it answers the same architectural question and owns the same requirement or system/data/security/external boundary, even if the provider, adopted alternative, Drivers or direction changed (`concepts.md` gives the provider-change example). Supersede **only when the decision topic has branched and the old decision must coexist as a separate record**: create the new ADR with `/adr-new`, mark the old one `Superseded`, and implement the new one. Otherwise edit-in-place (`authoring-rules.md` "Changing an ADR — edit-in-place vs supersede").
   - Before the rewrite's baseline approval, apply the decision-changing assumption check in `${CLAUDE_PLUGIN_ROOT}/skills/adr-new/references/candidate-verification.md`: settle an externally checkable assumption (provider guarantee or limit, platform behavior, regulation) at an authoritative source, show the source and what it established in the semantic diff, cite it under Related when it decides the alternative, keep contradicted or unconfirmed assumptions out of the facts, and ask only what no source settles.
   - Write the new decision as the current state, applying `authoring-rules.md` "Final-state wording": the body and mapping summary state the result, without replaced identifiers, previous values or migration narration. Rejected choices stay in Alternatives; a current prohibition that passed the requirement gate stays. Requirement values follow `authoring-rules.md` "Requirements live in the code and in the ADR".
   - A **major** change (swapped alternative, reversed Driver, core algorithm/architecture, external provider change or reversion, behavior-changing bug fix, or a supersede — `authoring-rules.md` "What to log — minor vs major") gets a one-line entry in the category's `decision-log.md`.
   - Return the Status to `Proposed` with the status script below; step 7 promotes it again after tests and the completion check pass (`concepts.md` "Automatic transition rules").

   **A `Backlog` target is the user's scheduling decision** (`concepts.md` "Backlog — recorded but not scheduled"). Naming a Backlog ADR schedules it; naming a category whose current (non-retired) ADRs are all Backlog schedules each of them. A category that also holds a `Proposed` or `Accepted` ADR implements only its `Proposed` ADRs — or follows the `Accepted` rules above — and leaves its Backlog ADRs as they are; name them in the result with how to schedule them. Before promoting, compare each scheduled ADR with the current index and repository: an ADR that came to own the same question, a vanished prerequisite category, a decision-changing assumption that no longer holds — and, where `docs/ontology/` holds Turtle documents, its business context (`references/business-context.md`), which was not read while it was deferred; a model meaning that must change goes through `/ontology-edit` first. Never promote a Backlog ADR whose question another ADR came to own: propose deprecating or superseding it with the user's approval, and carry what remains into that owner's update. Present a needed revision through the ordinary ADR change approval; if the user rejects it, leave the body, Status and index untouched and implement nothing. Otherwise promote it with `adr-status-transition.mjs <adr-path> Proposed` (the body changes only in its Status line) and continue with step 2. An admitted request whose question a Backlog ADR owns reuses that ADR: an implementation request schedules it, a decision change revises it through the ordinary change approval; never create a second ADR beside it.

   **Deferring a `Proposed` ADR to `Backlog` happens only on the user's explicit request.** First search the source the ADR governs for an implementation of its contract; if any part is implemented, keep it `Proposed` and say to finish the implementation or remove it, then ask again. Otherwise run `adr-status-transition.mjs <adr-path> Backlog`. The script writes nothing and refuses when the file's committed history shows an `Accepted` Status (it names the commit: finish it with `/adr-impl`, or deprecate or supersede it), in a shallow clone (fetch full history and retry), or when history cannot be read; relay its guidance as is. `Accepted` ADRs are never deferred.

   **Status changes use the deterministic status script**, because `.mapping.json` holds many identical Status values and a textual replace can hit the wrong record. After updating the decision text:

   ```bash
   bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-status-transition.mjs <target-adr-path> Proposed --summary "<current one-line decision summary>"
   ```

   It addresses the mapping record by its exact ADR `path`, requires exactly one match, refuses a pre-existing body/index mismatch, and updates body and index together.

   Then continue with step 2 — the dependency check — for one target or several.
