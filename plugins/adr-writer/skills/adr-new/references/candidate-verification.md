# ADR candidate verification

Step numbers refer to the [parent workflow](../SKILL.md). Read this module only
when that workflow selects it.

### 6. Verify before saving — the deterministic harness, then your own R1-R20 pass

The candidate is ready for approval when the deterministic harness has settled the mechanical rules and your judgment pass has found nothing left to repair, with the R18a/R19 result ready as the digest's regeneration checklist. Self-check in the current authoring context is the default. For a long ADR, a new domain, high uncertainty, or an axis you cannot judge independently, an independent reviewer or a separately grounded pass may help. A review after saving, when it runs (`after-save-review.md`), does not replace this pre-save verification or the approval.

**(a) The deterministic harness — `adr-structure-lint`**

Run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-draft.mjs check --run <run>`. It lists what the draft adds or changes and
runs the structure lint from the draft root, so mapping paths such as
`docs/adr/<category>/NNNN-title.md` resolve against the copied tree. For a host-supplied draft
workspace, run the lint from that root:
`(cd "$adr_draft_root" && bun "${CLAUDE_PLUGIN_ROOT}/scripts/adr-structure-lint.mjs" --adr-dir docs/adr --documents-only "$adr_category")`.
Running it from the live repository root against an absolute draft directory would
make the mapping and disk paths disagree.

The run settles the mechanical halves of the rules, so (b) need not repeat them: Status enum and date format (R1), required sections, canonical filename and title number, path depth, anti-pattern segments (R5), advisory Driver/alternative counts (R13/R14), Related links (R10), the `value-as-constant` warning (R18), the `.mapping.json` schema, `dependsOn` integrity (R16), mapping↔disk and status↔body agreement (R8), and ADR→PRD back-references (R15; `--documents-only` skips the code scan). Seeded-doc lag (`rules-doc-stale`, `rules-doc-unstamped`, `rules-doc-layout-legacy`, `rules-doc-layout-duplicated`) is reported once per directory and routes back to step 1.

For the code→ADR check (R17), run `bash "${CLAUDE_PLUGIN_ROOT}/scripts/adr-invariants.sh" --adr-dir docs/adr --code-only` from the live repository root. It is read-only; reuse a current baseline result when the relevant source and scan configuration are unchanged. A candidate-only document pass does not prove the repository code scan passed.

Fix candidate errors by editing only the draft body, mapping or related candidates. Distinguish unchanged baseline findings from draft-introduced failures, report unresolved checks, and leave unrelated source and rule documents alone. Carry warnings into (b) and judge their substance; a count warning is not a reason to invent Drivers or Alternatives.

**(b) Your own pass over the judgment rules**

Walk the **ADR review checklist** in `docs/adr/authoring-rules.md` (falling back to `${CLAUDE_PLUGIN_ROOT}/templates/adr/`) over the draft. It is the rule set the reviewer agent applies as R1-R20, so read it rather than working from memory, and spend the pass on what the harness cannot see — substance, bare numbers, sentences:

- **Missing requirement values and non-numeric requirements (R18a)**: is a limit, quota, cycle, retention period, cap or target implied by Purpose/Drivers/Decision blurred into "appropriately" or "a certain period"? Is an allowed value set, mandatory field, permission or visibility rule, ordering or uniqueness constraint, unit or forbidden transition missing?
- **The regeneration test (R19)**: with only this ADR, could requirement-honoring code be rebuilt and each obligation be reviewed through an implementation-independent observable result? Name every contract and review oracle a rebuild would need and which are absent. A row pending on an upper-level business change is listed as pending, not absent.
- **Tuning-value intrusion (R18b)** and **implementation-detail creep (R3)**: values a developer may change without violating a requirement, code snippets, field-type tables, env var names, pseudocode.
- **The level filters (R4)** in gate-then-filters order: the requirement gate first, then the code-readthrough and litmus tests, so no requirement is deleted for being "visible in the code".
- **Gray-zone substance (R12)**, **discriminating Drivers (R13's quality half)**, **strawman alternatives (R14's quality half)**, **vertical-slice cohesion (R5's latter half)**, **one ADR = one decision (R11)**.
- **ADR admission gate (R12)**: does the core subject change a durable contract, boundary, provider/model/fallback, key design or cross-implementation trade-off? A replaceable implementation means is not saved as an ADR.
- **Final-state wording (R3)**: do the body and mapping summary state the current result without replaced identifiers, previous values or transition narration outside Alternatives and `decision-log.md`, while keeping every current prohibition?
- **Decision identity check (R11/R12)**: did the mapping and plausible bodies reveal an existing owner of this question or boundary? If so, stop and route to edit-in-place; a new provider name, reversed direction or changed Driver is not by itself a new decision.
- **Decision-changing assumptions and alternatives (R13/R14)**: when an assumption that changes the contract, a durable boundary or the adopted alternative can be settled by an authoritative source you can access (a provider guarantee or limit, platform behavior, a regulation), read that source before asking. Show the source and what it established in the approval digest, and cite it under Related when it decides the alternative. A contradicted assumption is not recorded as fact. Search snippets and unread citations confirm nothing, and a confirmed fact does not approve the decision or contract. Ask only about what the sources could not settle, saying why, and persist no research notes. A proposed alternative needs a real basis and enters Alternatives only after the user confirms it. An earlier or advance approval covers only what was settled then: an unsettled assumption that a contract row or durable boundary depends on, including one you raised yourself, keeps that row unapproved, while one that would only change the adopted alternative stays a `reconsider <decision> if false` line.
- **Prose style (R20)**, advisory: apply `reader-first-writing.md`, including its mechanical writing patterns, and accept no cut that drops content.

For **R18a and R19, write the result once, as the Decision Digest's regeneration checklist** (step 7): the obligations and observable criteria a rebuild must honor, each marked present or absent, so the self-check is reviewable without a separate list. Restore omissions from supplied, confirmed sources and ask only about a material requirement or criterion those sources do not settle. **Never invent a number.**

Fix what the pass finds before step 7. If the draft needs splitting, or a DB schema change needs `docs/tables/` updated in the same change, return to step 3. Report the actual harness and R18a/R19 results in the approval digest.
