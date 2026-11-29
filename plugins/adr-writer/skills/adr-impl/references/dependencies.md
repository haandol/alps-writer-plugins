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
   - **0 — ready.** Every reached prerequisite is `Accepted`; proceed to step 3. Relay its notices as one line each: `dependsOn is not declared` (an undeclared entry is not the same as "no dependencies" — say that prerequisites can be recorded in `dependsOn` or through `/feature-to-adr`), a category with no index entry, or no index at all (the order is unknown; say so and skip the ordering check). An explicit `dependsOn: []` prints nothing and needs no notice.
   - **3 — blocked.** A prerequisite is still `Proposed`. Stop the downstream implementation, take the printed order (deepest prerequisite first) as the new target list, and implement the prerequisites before returning to the requested target. User confirmation cannot turn an unimplemented prerequisite into a completed one. For example:

     ```
     `checkout` depends on `cart`, but `cart` is not implemented yet (Proposed).
     By dependency order, `cart` has to be implemented first for `checkout` to work properly.

     Implementation order: `cart` → `checkout`.
     The downstream ADR remains blocked until `cart` is `Accepted`.
     ```

   - **1 — repair the index.** A dangling hop (no index entry, or not one ADR file on disk), a cycle, a body/index Status mismatch, or a prerequisite that holds no `Proposed` or `Accepted` ADR. Stop and report the printed lines. Repair the mapping before implementing; never create a placeholder ADR to close the graph. For a prerequisite with only retired ADRs, ask the user whether to remove the `dependsOn` link or record a current decision. A completed `/feature-to-adr` handoff records only prerequisites needed to satisfy the transferred contracts; shared helpers, SDK reuse and convenient work order are not `dependsOn`.

   With several targets, always implement in the printed order, never in the order the user typed (`checkout, identity/login, cart`); show it in one line ("Implementation order: identity/login → cart → checkout") and proceed. `adr-status-transition.mjs` refuses an `Accepted` promotion on the same gate, so a skipped check still cannot complete out of order.

   If the script cannot run, say so and apply the same rules by hand: visit `dependsOn` one hop at a time, stop at a dangling node, check each visited ADR's Status, report cycle members, and sort deepest prerequisite first.
