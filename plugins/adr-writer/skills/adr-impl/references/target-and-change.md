# Implementation target and ADR changes

Step numbers refer to the [parent workflow](../SKILL.md). Read this module only
when that workflow selects it.

1. **Identify the target ADR**

   Resolve the argument with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs --resolve <argument> --json` and branch on its `kind`:
   - **`path`** → target that single ADR file.
   - **`category`** → the category key in `docs/adr/.mapping.json` (an exact key, or an unambiguous last segment such as `login` for `identity/login`). This is literal category-key matching, not a Feature ID lookup: a key like `f1` (a numeric workshop fallback key) is interpreted as-is, and the mapping holds no Feature ID field.
   - **`moved`** → the path no longer exists and was found at its new path (by the same title in its category, or by Git rename history after a rollup renumber). Confirm with "`<from>` was moved to `<path>` by a rollup. Shall I implement this file?" and take the new path as the target.
   - **`ambiguous`** (exit 3) → the same feature segment exists in several contexts, or several files share the title; ask once which one is meant.
   - **`not-found`**, an empty argument, or no mapping → show the Proposed list below and ask which ADR to implement.

   **Procedure for printing the Proposed list**:
   1. Run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs --list --status Proposed --json`. It reads each registered ADR's body Status, or — without a usable index — every decision file under `docs/adr/` recursively, two-segment feature folders included. Mention an entry marked untrusted (body and index Status disagree) instead of silently dropping it.
   2. If the command cannot run, build the same list by hand: iterate the mapping categories (or `find docs/adr -name '[0-9][0-9][0-9][0-9]-*.md'` without one — never a non-recursive glob) and keep only ADRs whose `## Status` is `Proposed`.
   3. Show the user the following format once and take their selection:

      ```
      There are N ADRs that have not been implemented yet. Which ADR should I implement?

      1. identity/login — Email signup (docs/adr/identity/login/0001-email-signup.md)
      2. identity/password-reset — Password reset (docs/adr/identity/password-reset/0001-password-reset.md)
      3. cart — Cart totals (docs/adr/cart/0003-cart-totals.md)

      Answer with a number or a category key (e.g. `identity/login`). To implement several at once, answer like "1,2" or "identity/login, cart".
      ```

   4. Once the user answers, take that selection as the category argument and go back to the beginning of step 1.
   5. **If there are 0 Proposed ADRs**, tell the user _"Every ADR is already implemented. To record a new decision, write the ADR first with `/adr-new <category>`. You can also use `/feature-to-adr` to batch-convert ALPS Section 7 features."_ and finish.
   6. **If there is not a single ADR on disk at all**, tell the user _"There are no ADRs yet. Write one directly with `/adr-new <category>`, or if you have ALPS Section 7 features, convert them with `/feature-to-adr` and call this again."_ and finish.

   Once the target ADR is identified, check its current Status — this command handles the `Proposed → Accepted` transition automatically. If an ADR that is already `Accepted` is given as the implementation target, apply the ADR admission gate to the requested change before treating it as an ADR change. A replaceable library, SDK, framework, middleware, module layout, credential provider chain, signer, authentication adapter, or other behavior-preserving reinforcement leaves the ADR and its `Accepted` Status untouched throughout implementation and review; scope it in the implementation plan instead. Do not demote an unchanged `Accepted` ADR to `Proposed` merely because code is being edited or reviewed. If an admitted decision or requirement changed, classify from the request whether the intent is a partial change or reinforcement; if that distinction is ambiguous, carry the one unresolved question into the single step 3 baseline approval instead of asking separately here. At this point, apply the **decision identity check**: the target remains the owner when it still answers the same architectural question and owns the same requirement or system/data/security/external boundary, even if the provider, adopted alternative, Decision Drivers, or direction changed. If **the decision itself changed because of a requirement or architectural change** (not a mere implementation correction — for the judgment call see `authoring-rules.md` "Changing an ADR — edit-in-place vs supersede"), reflect the new decision in that ADR body as the current state (edit-in-place), revert Status to `Proposed`, and proceed with this implementation. Before that rewrite's baseline approval, apply the decision-changing assumption check in `${CLAUDE_PLUGIN_ROOT}/skills/adr-new/references/candidate-verification.md` to the changed decision: settle an externally checkable assumption (a provider guarantee or limit, platform behavior, a regulation) at an accessible authoritative source before asking, show the source and what it established in the semantic diff, cite it under Related when it decides the alternative, keep a contradicted or unconfirmed assumption out of the facts, and ask only what no source settles, naming why. A provider replacement is the usual case. A GPT-5.6 provider change from Amazon Bedrock to the OpenAI API, and a later return to Bedrock, both update the same provider-boundary ADR when one current-state record still describes the choice. During that rewrite, apply `authoring-rules.md` "Final-state wording": state the requested result directly in the body and mapping summary, and remove replaced identifiers, previous values, and migration narration that add no current contract. Keep rejected choices in Alternatives and major old → new history in `decision-log.md`; never delete a current prohibition that passed the requirement gate. **A request that changes only a requirement value or rule ("max 7 turns → 10 turns", "retention 30 days → 90 days") also falls here** — even though it looks like editing a single constant in the code, a system behavior requirement has changed, so do not touch the code first; update the ADR's requirement contract to the new value first (`authoring-rules.md` "Requirements live in the code and in the ADR") (after the tests and step 6 completion review pass, step 7 will auto-promote it back to `Accepted` — `concepts.md` "Automatic transition rules"). If that decision change is **major** (swapping the adopted alternative, reversing a Driver, changing the core algorithm/architecture, changing an external provider, reverting to a former provider, or a bug fix that changes behavior — `authoring-rules.md` "What to log — minor vs major"), leave a one-line entry in the category's `decision-log.md`. Judge it a supersede **only when the decision topic has branched and the old decision must coexist as a separate record**; in that case create a new ADR with `/adr-new`, leave the old one as `Superseded`, and take that new ADR as the implementation target (a supersede is also major, so log it).

   **Every Status transition in this workflow must use the deterministic status script.** Do not edit a Status value with `apply_patch`, regex replacement, or a search for the first matching string — `.mapping.json` commonly contains many identical `Proposed` or dated `Accepted` values. After updating the ADR decision text, use:

   ```bash
   bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-status-transition.mjs <target-adr-path> Proposed --summary "<current one-line decision summary>"
   ```

   The script addresses the mapping record by its exact ADR `path`, requires exactly one match, refuses a pre-existing body/index mismatch, and updates the body and index together.

   **Once the target is identified, never go straight to step 3 (planning) under any circumstances. You must perform the step 2 dependency check first.** Whether it is a single ADR or the user picked several at once like `1,2` / `f1, f2`, step 2 is taken without exception.
