# Implementation completion

Step numbers refer to the [parent workflow](../SKILL.md). Read this module only
when that workflow selects it.

6. **Completion check (completion gate)**
   - After the final tests, verify the ADR / mapping structure with the deterministic harness:

     ```bash
     bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-structure-lint.mjs <implemented category key>
     ```

     This check mechanically catches malformed ADR/index state, broken dependencies, and new ADR back-references before the completion check spends model work on an invalid baseline. If an `error` comes out, fix it before continuing.

   - Apply `${CLAUDE_PLUGIN_ROOT}/references/completion-check.md` to the target on the refactored final code. Its rows in scope are this cycle's approved semantic diff, or every row for a new ADR. Reuse the executed test commands and results from the final tree, each with the `review-changes.mjs --fingerprint` of the paths it exercised.
   - Repair a missing test, an assertion that does not check the row's criterion, or a failure within the approved contract without per-repair approval, then check that row again. Rerun the full project test command once on the final tree. Keep each repair for the wrap-up.
   - Ask the user only when a row needs a new or changed ADR decision, its criterion is missing or undecidable, premises contradict, a contract- or safety-affecting premise stays unverified, or a repair would be destructive or exceed the approved scope.
   - A behavior-preserving reinforcement of an unchanged `Accepted` ADR has no rows in scope: the passing full suite completes it and its Status stays. If the decision or requirement contract changed, step 1 already returned the ADR to `Proposed`.
   - In a batch, check each implemented ADR's own rows; do not expand to unrelated category members.
   - Run a deep `/adr-impl-review <target-adr-path> --deep` only when the user asks; its findings follow the same repair and escalation rules.

7. **Automatic Status transition when needed and wrap up**

   For the detailed policy see `concepts.md` "Automatic transition rules". Only after the step 6 completion check passes:
   - If the target is `Proposed`, without asking the user run the deterministic transition command:

     ```bash
     bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-status-transition.mjs <target-adr-path> Accepted --summary "<current one-line decision summary>"
     ```

   - The script records today's date, updates the Status line in the target ADR body and the `status` of the exact matching `adrs[]` record in `.mapping.json` together, and fails instead of guessing when the path is absent, duplicated, or already inconsistent. It also refuses the promotion while a prerequisite category is still `Proposed`, dangling or cyclic; implement those first in the order it prints.
   - Keep a custom current index selected: the script honors `ALPS_ADR_MAPPING`,
     or pass `--index FILE` explicitly (`--adr-dir DIR` selects `DIR/.mapping.json`).
     Explicit selection overrides the environment; relative paths use `--root` or the current repository.
   - For a batch handed over by Ontology Writer, return the last implemented
     ADR to the existing handoff with the full approved process scope. The
     ontology owner checks every affected process, including those unrelated
     to this last ADR's category. Keep per-process outcomes distinct.
   - If the target entered the cycle as `Accepted` and its decision and requirement contract remained unchanged, do not run the transition script. Keep the existing dated `Accepted` Status and verify body/index lockstep with `adr-structure-lint`.
   - If several ADRs in one category were implemented together, transition only the `Proposed` targets and only after each one's completion check passes; retain unchanged `Accepted` targets as-is.
   - Run `adr-structure-lint` once more after any transition, or after an unchanged-`Accepted` completion, to verify the dated Status format and body/index lockstep.
   - When `docs/ontology/` holds Turtle documents and this category realizes steps of a `Proposed` process whose realizing features now all have an `Accepted` ADR and no `Proposed` one, run ontology-writer's `/ontology-align <process>` as part of the same cascade; it needs no new approval. Without ontology-writer, report that the process waits for that alignment review.
   - Tell the user the work is complete. Surface one line per checked row (contract ID, result and the deciding test), the full-suite result, fixes applied, deferred advisory items, and either the ADR's `Accepted` transition or its unchanged `Accepted` Status. Create an HTML report or a comprehension quiz only on request. Do not ask for another approval when no unresolved decision or material risk remains.
