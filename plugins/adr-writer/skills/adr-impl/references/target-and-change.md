# Implementation target and ADR changes

Step numbers refer to the [parent workflow](../SKILL.md).

1. **Identify the target ADR**

   Resolve the argument with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs --resolve <argument> --json` and branch on its `kind`:
   - **`path`** → that ADR file.
   - **`category`** → the category key in `docs/adr/.mapping.json` (an exact key, or an unambiguous last segment such as `login` for `identity/login`).
   - **`moved`** → the path was found at a new location (same title in its category, or Git rename history after a rollup renumber). Confirm: "`<from>` was moved to `<path>` by a rollup. Shall I implement this file?"
   - **`ambiguous`** (exit 3) → the feature segment exists in several contexts or several files share the title; ask once which one.
   - **`not-found`**, an empty argument, or no mapping → offer the Proposed list.

   **Proposed list.** Run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs --list --status Proposed --json` and mention an entry marked untrusted (body and index disagree) rather than dropping it. Also count `--list --status Backlog --json`: Backlog ADRs are never candidates, so show only their count and how to schedule one (name it, or a category whose current ADRs are all Backlog). If the command cannot run, build the list by hand from the mapping or the ADR files. Show it once as a numbered list of category, title and path, accepting a number, several numbers or a category key.

   Treat the answer as the argument and restart step 1. With nothing to list:
   - 0 Proposed but some Backlog — do not report everything as implemented: say that N recorded decisions are in Backlog, not development targets yet, and that naming one to `/adr-impl` schedules it.
   - 0 Proposed and 0 Backlog, or no ADR on disk — say so; a new decision starts with `/adr-new <category>`, or `/feature-to-adr` for ALPS Section 7 features.

   **An `Accepted` target.** Apply the ADR admission gate to the requested change first. A replaceable implementation means (library, SDK, framework, adapter, module layout) or other behavior-preserving reinforcement leaves the ADR and its `Accepted` Status untouched; scope it in the plan. Do not demote an unchanged `Accepted` ADR to `Proposed` merely because code is being edited or reviewed. If it is unclear whether the request is a partial change or a reinforcement, carry that one question into the step 3 baseline approval.

   **An admitted decision or requirement change** — including a change to only a requirement value or rule ("max 7 turns → 10 turns"):
   - Apply the **decision identity check**: the ADR stays the owner while it answers the same architectural question and owns the same requirement or system/data/security/external boundary, even if the provider, adopted alternative, Drivers or direction changed. Supersede **only when the decision topic has branched and the old decision must coexist as a separate record**: create the new ADR with `/adr-new`, mark the old one `Superseded`, and implement the new one. Otherwise edit-in-place (`authoring-rules.md` "Changing an ADR — edit-in-place vs supersede").
   - Before the rewrite's baseline approval, apply the decision-changing assumption check in `${CLAUDE_PLUGIN_ROOT}/skills/adr-new/references/candidate-verification.md` and show what its sources established in the semantic diff.
   - Write the new decision as the current state (`authoring-rules.md` "Final-state wording"); requirement values follow `authoring-rules.md` "Requirements live in the code and in the ADR".
   - A **major** change (`authoring-rules.md` "What to log — minor vs major") gets a one-line entry in the category's `decision-log.md`.
   - Return the Status to `Proposed` with the status script below; step 7 promotes it again after tests and the completion check pass (`concepts.md` "Automatic transition rules").

   **A `Backlog` target is the user's scheduling decision** (`concepts.md` "Backlog — recorded but not scheduled"). Naming a Backlog ADR schedules it; naming a category whose current (non-retired) ADRs are all Backlog schedules each of them. A category that also holds a `Proposed` or `Accepted` ADR implements only its `Proposed` ADRs — or follows the `Accepted` rules above — and leaves its Backlog ADRs as they are; name them in the result with how to schedule them. Before promoting, compare each scheduled ADR with the current index and repository: an ADR that came to own the same question, a vanished prerequisite category, a decision-changing assumption that no longer holds — and, where `docs/ontology/` holds Turtle documents, its business context (`references/business-context.md`); a model meaning that must change goes through `/ontology-edit` first. Never promote a Backlog ADR whose question another ADR came to own: propose deprecating or superseding it with the user's approval, and carry what remains into that owner's update. Present a needed revision through the ordinary ADR change approval; if the user rejects it, leave the body, Status and index untouched and implement nothing. Otherwise promote it with `adr-status-transition.mjs <adr-path> Proposed` (the body changes only in its Status line) and continue with step 2. An admitted request whose question a Backlog ADR owns reuses that ADR: an implementation request schedules it, a decision change revises it through the ordinary change approval; never create a second ADR beside it.

   **Deferring a `Proposed` ADR to `Backlog` happens only on the user's explicit request.** First search the source the ADR governs for an implementation of its contract; if any part is implemented, keep it `Proposed` and say to finish the implementation or remove it, then ask again. Otherwise run `adr-status-transition.mjs <adr-path> Backlog`; if it refuses, relay its guidance as is. `Accepted` ADRs are never deferred.

   **Status changes use the deterministic status script.** After updating the decision text:

   ```bash
   bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-status-transition.mjs <target-adr-path> Proposed --summary "<current one-line decision summary>"
   ```

   Then continue with step 2 — the dependency check — for one target or several.
