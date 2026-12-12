# Implementation completion

Step numbers refer to the [parent workflow](../SKILL.md). Completion is decided
by `${CLAUDE_PLUGIN_ROOT}/references/completion-check.md`: every contract row
this change implements has a passing test asserting the ADR's observable
criterion, and the full suite passes. This module adds only what `/adr-impl`
does around that check.

6. **Completion check (completion gate)**
   - On the final tree, validate ADR/index structure first so model work does not run on a malformed baseline:

     ```bash
     bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-structure-lint.mjs <implemented category key>
     ```

     Fix any `error` and verify the repair before continuing.

   - Apply the completion check to the target on the refactored final code; rows in scope are this cycle's approved semantic diff, or every row for a new ADR, and an unchanged `Accepted` ADR under behavior-preserving work has none. In a batch, check each implemented ADR's own rows.
   - Repair within the approved contract without per-repair approval and note each repair for the wrap-up. Ask the user only in the cases the check's loop names, or when a repair would be destructive or exceed the approved scope.
   - Run `/adr-impl-review <target-adr-path> --deep` only when the user asks; its findings follow the same repair and escalation rules.

7. **Automatic Status transition when needed and wrap up**

   Policy: `concepts.md` "Automatic transition rules". Only after the step 6 completion check passes:
   - For a `Proposed` target, run without asking:

     ```bash
     bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-status-transition.mjs <target-adr-path> Accepted --summary "<current one-line decision summary>"
     ```

     It records today's date and updates the body Status line and the exact matching `adrs[]` record in `.mapping.json` together. It fails rather than guessing when the path is absent, duplicated or already inconsistent, and refuses while a prerequisite category is still `Proposed`, dangling or cyclic — implement those first in the order it prints.

   - A custom index stays selected: the script honors `ALPS_ADR_MAPPING`, or pass `--index FILE` (`--adr-dir DIR` selects `DIR/.mapping.json`). Explicit selection overrides the environment; relative paths use `--root` or the current repository.
   - A target that entered as `Accepted` with an unchanged decision and requirement contract keeps its dated `Accepted` Status; skip the script.
   - In a category implemented together, transition only the `Proposed` targets, each after its own completion check passes.
   - Reuse the latest passing structure check for the same target, options and unchanged inputs. After a Status transition, repair or other change to lint inputs, run `adr-structure-lint` on the final tree to verify the dated Status and body/index agreement.
   - For a batch handed over by Ontology Writer, return the last implemented ADR to the existing handoff with the full approved process scope; the ontology owner checks every affected process, including those outside this category. Keep per-process outcomes distinct.
   - When `docs/ontology/` holds Turtle documents and this category realizes steps of a `Proposed` process whose realizing features now all have an `Accepted` ADR and none `Proposed`, run ontology-writer's `/ontology-align <process>` as part of the same cascade; it needs no new approval. Without ontology-writer, report that the process waits for that alignment review.
   - Report completion as the check's Done step describes, plus fixes applied, deferred advisory items, and the `Accepted` transition or the unchanged `Accepted` Status. Name the branch, the worktree path, this run's commits and the next step that brings them to the shared branch (a pull request or merge, on the user's request). With no unresolved decision or material risk left, no further approval is needed.
