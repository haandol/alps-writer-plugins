# ADR candidate verification

Step numbers refer to the [parent workflow](../SKILL.md).

### 6. Verify before saving — the deterministic harness, then your own R1-R20 pass

The candidate is ready for approval when the deterministic harness has settled the mechanical rules and your judgment pass has found nothing left to repair, with the R18a/R19 result ready as the digest's regeneration checklist. Self-check is the default; an independent pass is optional. A review after saving, when it runs (`after-save-review.md`), does not replace this pre-save verification or the approval.

**(a) The deterministic harness — `adr-structure-lint`**

Run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-draft.mjs check --run <run>`. It lists what the draft adds or changes and
runs the structure lint from the draft root. For a host-supplied draft
workspace, run the lint from that root, not the live repository root:
`(cd "$adr_draft_root" && bun "${CLAUDE_PLUGIN_ROOT}/scripts/adr-structure-lint.mjs" --adr-dir docs/adr --documents-only "$adr_category")`.

The run settles the mechanical halves of R1, R5, R8, R10, R13/R14 (counts), R15, R16 and R18 (`value-as-constant`) and the `.mapping.json` schema, so (b) need not repeat them; `rules-doc-*` lag routes back to step 1.

For the code→ADR check (R17), run `bash "${CLAUDE_PLUGIN_ROOT}/scripts/adr-invariants.sh" --adr-dir docs/adr --code-only` from the live repository root. It is read-only; reuse a current baseline result when the relevant source and scan configuration are unchanged. A candidate-only document pass does not prove the repository code scan passed.

Fix candidate errors by editing only the draft body, mapping or related candidates. Distinguish unchanged baseline findings from draft-introduced failures, report unresolved checks, and leave unrelated source and rule documents alone. Carry warnings into (b) and judge their substance; a count warning is not a reason to invent Drivers or Alternatives.

**(b) Your own pass over the judgment rules**

Walk the **ADR review checklist** in `docs/adr/authoring-rules.md` (falling back to `${CLAUDE_PLUGIN_ROOT}/templates/adr/`) over the draft. Read it rather than working from memory, and spend the pass on what the harness cannot see. These axes carry the most risk:

- **Missing requirement values and non-numeric requirements (R18a)** and **the regeneration test (R19)**: name every contract and review oracle a rebuild would need and which are absent. A row pending on an upper-level business change is listed as pending, not absent.
- **Tuning-value intrusion (R18b)**, **implementation-detail creep (R3)** and **the level filters (R4)**, in the rules' gate-then-filters order.
- **Gray-zone substance and the ADR admission gate (R12)**, **discriminating Drivers (R13's quality half)**, **strawman alternatives (R14's quality half)**, **vertical-slice cohesion (R5's latter half)**, **one ADR = one decision (R11)**.
- **Final-state wording (R3)** in the body and the mapping summary.
- **Decision-changing assumptions and alternatives (R13/R14)**: settle an assumption that changes the contract, a durable boundary or the adopted alternative from an authoritative source you can open before asking; show what it established in the approval digest and cite it under Related when it decides the alternative. Only an opened source confirms anything, a contradicted assumption is not recorded as fact, and a confirmed fact approves nothing. Ask only what sources could not settle, saying why, and persist no research notes. A proposed alternative needs a real basis and enters Alternatives only after the user confirms it. An unsettled assumption a contract row or durable boundary depends on keeps that row unapproved regardless of earlier approval; one that would only change the adopted alternative stays a `reconsider <decision> if false` line.
- **Prose style (R20)**, advisory: apply `reader-first-writing.md`, including its mechanical writing patterns, and accept no cut that drops content.

For **R18a and R19, write the result once, as the Decision Digest's regeneration checklist** (step 7): the obligations and observable criteria a rebuild must honor, each marked present or absent. Restore omissions from supplied, confirmed sources and ask only about a material requirement or criterion those sources do not settle.

Fix what the pass finds before step 7. If the draft needs splitting, or a DB schema change needs `docs/tables/` updated in the same change, return to step 3.
