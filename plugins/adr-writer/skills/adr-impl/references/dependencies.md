# Implementation prerequisite gate

Step numbers refer to the [parent workflow](../SKILL.md).

2. **Dependency check (prerequisite ADR gate)**

   Features build on each other — "checkout (`checkout`)" only works once "cart (`cart`)" does — so prerequisites are checked before any planning, for every target. `dependsOn` in `docs/adr/.mapping.json` names prerequisite category keys (from ALPS Section 5.3 via `/feature-to-adr`, or recorded by `/adr-new`). From the repository root:

   ```bash
   bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-prerequisites.mjs <category>... [--index FILE | --adr-dir DIR]
   ```

   It walks `dependsOn` hop by hop, reads each prerequisite's ADR Status, and prints one line per finding with what resolves it. Act on its exit code:
   - **0 — ready.** Every reached prerequisite is complete — at least one `Accepted` and no `Proposed` ADR; a `Backlog` ADR beside them neither completes nor blocks it. Proceed to step 3, relaying notices one line each: `dependsOn is not declared` (undeclared is not "no dependencies" — prerequisites can be recorded in `dependsOn` or through `/feature-to-adr`), a category with no index entry, or no index at all (order unknown; say so and skip the ordering check). An explicit `dependsOn: []` needs no notice.
   - **3 — blocked.** A prerequisite is still `Proposed`. Make the printed order (deepest first) the new target list and implement the prerequisites before the requested target; user confirmation cannot stand in for an unimplemented prerequisite. Tell the user, for example:

     ```
     `checkout` depends on `cart`, which is not implemented yet (Proposed).
     Implementation order: `cart` → `checkout`. `checkout` stays blocked until `cart` is `Accepted`.
     ```

   - **4 — waiting for scheduling.** A prerequisite category's current ADRs are all `Backlog` (others may be `Proposed` too): recorded, not a development target. This is not an index repair. Never promote it on your own — ask the user once whether to schedule the named Backlog prerequisites. Nothing changes until they answer. If they agree, schedule each through [target and change](target-and-change.md) and implement in the printed order; if they decline, the downstream target stays blocked and incomplete — report that and finish without asking again or presenting scheduling as a choice to make now; say only that naming the prerequisite to `/adr-impl` later schedules it.
   - **1 — repair the index.** A dangling hop (no index entry, or not one ADR file on disk), a cycle, a body/index Status mismatch, or a prerequisite holding no `Proposed`, `Accepted` or `Backlog` ADR. Stop, report the printed lines, and repair the mapping before implementing; a placeholder ADR does not close the graph. For a prerequisite with only retired ADRs, ask whether to remove the `dependsOn` link or record a current decision. A `/feature-to-adr` handoff records only prerequisites the transferred contracts need; shared helpers, SDK reuse and convenient work order are not `dependsOn`.

   With several targets, implement in the printed order, not the typed order, and show it in one line ("Implementation order: identity/login → cart → checkout"). `adr-status-transition.mjs` refuses an out-of-order `Accepted` promotion on the same gate.

   The gate reads only `dependsOn`. If a target's contract or Relied-on boundary presumes a decision that is still `Backlog`, the target cannot complete either: stop before the `Accepted` transition, name that Backlog decision and ask the user once whether to schedule it.

   If the script cannot run, say so and apply the same rules by hand: follow `dependsOn` one hop at a time, stop at a dangling node, check each visited ADR's Status, report cycle members, and sort deepest prerequisite first.
