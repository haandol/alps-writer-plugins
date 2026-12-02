# Implementation prerequisite gate

Step numbers refer to the [parent workflow](../SKILL.md). Read this module only
when that workflow selects it.

2. **Dependency check (prerequisite ADR gate) — a mandatory step that cannot be skipped**

   Features depend on each other — implementing "checkout (`checkout`)" is only meaningful once "cart (`cart`)" already works. Starting with the requested ADR stacks code on a missing prerequisite, so **check dependencies before implementing or planning — this step cannot be omitted or deferred.** `dependsOn` in `docs/adr/.mapping.json` names prerequisite category keys (carried over from ALPS Section 5.3 by `/feature-to-adr`, or recorded by `/adr-new`).

   Run the gate for every selected target from the repository root:

   ```bash
   bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-prerequisites.mjs <category>... [--index FILE | --adr-dir DIR]
   ```

   It walks `dependsOn` hop by hop, reads each visited prerequisite's ADR Status, and prints one line per finding with what resolves it. Act on its exit code:
   - **0 — ready.** Every reached prerequisite is complete — at least one `Accepted` and no `Proposed` ADR; a `Backlog` ADR beside them neither completes nor blocks it; proceed to step 3. Relay its notices as one line each: `dependsOn is not declared` (an undeclared entry is not the same as "no dependencies" — say that prerequisites can be recorded in `dependsOn` or through `/feature-to-adr`), a category with no index entry, or no index at all (the order is unknown; say so and skip the ordering check). An explicit `dependsOn: []` prints nothing and needs no notice.
   - **3 — blocked.** A prerequisite is still `Proposed`. Stop the downstream implementation, take the printed order (deepest prerequisite first) as the new target list, and implement the prerequisites before returning to the requested target. User confirmation cannot turn an unimplemented prerequisite into a completed one. For example:

     ```
     `checkout` depends on `cart`, but `cart` is not implemented yet (Proposed).
     By dependency order, `cart` has to be implemented first for `checkout` to work properly.

     Implementation order: `cart` → `checkout`.
     The downstream ADR remains blocked until `cart` is `Accepted`.
     ```

   - **4 — waiting for scheduling.** A prerequisite category's current ADRs are all `Backlog` (other prerequisites may be `Proposed` too): it is recorded but not a development target. This is not an index repair. Never promote it on your own — ask the user once whether to schedule the named Backlog prerequisites. Until they answer, nothing changes. If they agree, schedule each one through [target and change](target-and-change.md) (compare, then `Proposed`) and implement in the printed order; if they decline, the downstream target stays blocked and incomplete — report that instead of implementing it, and finish without asking again or presenting scheduling as a choice to make now; say only that naming the prerequisite to `/adr-impl` later schedules it.

   - **1 — repair the index.** A dangling hop (no index entry, or not one ADR file on disk), a cycle, a body/index Status mismatch, or a prerequisite that holds no `Proposed`, `Accepted` or `Backlog` ADR. Stop and report the printed lines. Repair the mapping before implementing; never create a placeholder ADR to close the graph. For a prerequisite with only retired ADRs, ask the user whether to remove the `dependsOn` link or record a current decision. A completed `/feature-to-adr` handoff records only prerequisites needed to satisfy the transferred contracts; shared helpers, SDK reuse and convenient work order are not `dependsOn`.

   With several targets, always implement in the printed order, never in the order the user typed (`checkout, identity/login, cart`); show it in one line ("Implementation order: identity/login → cart → checkout") and proceed. `adr-status-transition.mjs` refuses an `Accepted` promotion on the same gate, so a skipped check still cannot complete out of order.

   The gate reads only `dependsOn`. If a target's contract or Relied-on boundary presumes a decision that is still `Backlog`, the target cannot complete either: stop before the `Accepted` transition, name that Backlog decision and ask the user once whether to schedule it.

   If the script cannot run, say so and apply the same rules by hand: visit `dependsOn` one hop at a time, stop at a dangling node, check each visited ADR's Status, report cycle members, and sort deepest prerequisite first.
