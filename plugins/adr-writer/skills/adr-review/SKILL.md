---
name: adr-review
description: Review ADR document quality, intent and requirement completeness, and whether observable criteria can establish completion. Applies R1-R20 without reading code; report-only, never edits ADRs or implementation, and first offers to refresh lagging seeded rule documents. Use for ADR quality, abstraction, requirement preservation or provability reviews, and after upgrading the plugin.
argument-hint: "[category-or-adr-path?]"
---

# adr-review

The reader's question: **can each saved ADR, read alone, guide implementation and a defensible acceptance verdict?** This command returns a punch list with a `PASS` / `FIX_REQUIRED` / `BLOCK` verdict per ADR — including an R19 check that its obligations and observable criteria suffice to judge completion — plus what only a sweep can see across ADRs. With no argument it sweeps every ADR; a category key or ADR path narrows it. It is report-only and reads no code, so it is cheap, safe over the whole set, and indifferent to whether the code exists yet. A document PASS is not proof of implementation or an Accepted Status; name the contract gap or next step within this boundary, following the [acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action).

**Boundaries** — the real constraints; everything else is judgment:

- **Report-only.** Never edit an ADR, `.mapping.json`, `decision-log.md`, a glossary, or code; return findings and let the user decide. A sweep that also edited would fan one misjudgment across every ADR. The one permitted write is step 2a's approved refresh of the seeded rule documents, before any ADR is reviewed.
- **No code reading.** R1's code-reality half and R17 stay unjudged and route to `/adr-sync`. Say so in the report: a clean sweep means the ADRs are well _written_, not that they match the code.
- **Evidence per ADR.** Every ADR gets its own verdict, R19 accounting, evidence and comprehension-load line; one ADR's findings are never evidence for another, and any narrowed scope names the skipped ADRs and why.
- **Requirement values stay.** Never propose deleting a requirement value because it looks like a constant or the code also holds it (`authoring-rules.md` "Requirements live in the code and in the ADR"), and never invent one.

> **This is the document-quality axis**: should this decision be an ADR at all (the ADR admission gate), is it at the right abstraction level, and does it still carry every requirement it must? Per `concepts.md` "The abstraction ladder", every R1-R20 finding is detail pulled up from code or a requirement pushed out, so read the sweep as **"which ADRs stopped being readable at their own level"**, not as a style audit.
>
> | Question                                                                      | Command                                                          |
> | ----------------------------------------------------------------------------- | ---------------------------------------------------------------- |
> | Is the ADR written correctly? (abstraction level, requirements, alternatives) | **`/adr-review`** (this one)                                     |
> | Does the ADR match the shipping code, and fix the drift?                      | `/adr-sync [category]`                                           |
> | Did the implemented code honor the ADR?                                       | `/adr-impl-review [category]`                                    |
> | Reviewing a brand-new draft before saving it                                  | `/adr-new` (judges its own draft in step 6 — no separate review) |
>
> It is also `/adr-new`'s recommended follow-up for the exact saved ADR (honoring skip/defer or an unchanged completed review); derive the verdict from the ADR and supplied intent, not the author's self-check. **After a plugin upgrade, run it**: step 2a refreshes lagging rule documents first, so a refresh alone costs no sweep.

Present results through [report-writer](../report-writer/SKILL.md), even for a bare ADR review, in the language the user requests or uses (else the reviewed ADRs' dominant language), keeping technical terms where translation loses precision. Phrasing below is a guide, not a literal string.

Consult the context's `docs/adr/<context>/glossary.md` and the root `docs/adr/glossary.md` when an ADR needs a term definition (missing glossaries are normal), and report unclear or conflicting meanings without editing.

Apply `${CLAUDE_PLUGIN_ROOT}/references/non-invasive-harness.md`: the verdict and evidence are contractual; subagent count, type, parallelism and model are the current model's choice.

## Procedure

### 1. Fix the scope

- **No argument** → every ADR on disk: the `documents` array of the step 2 harness run with `--json`, which finds `docs/adr/**/NNNN-*.md` recursively, registered or not, including two-segment feature sub-folders (`docs/adr/identity/login/0001-x.md`). Without the harness, use `find docs/adr -name '[0-9][0-9][0-9][0-9]-*.md'`; a non-recursive glob misses sub-folder ADRs.
- **A category key** (`auth`, `identity/login`) → that category's ADRs. **An ADR file path** → that ADR.
- `decision-log.md` is a convention file, not an ADR (`structure.md` "Decision log"); exclude it here and check it in step 5.
- With no ADRs at all, say so, suggest `/adr-new <category>`, and finish.

Load `docs/adr/.mapping.json` and only the rule sections this session needs, printed with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs "authoring-rules.md#Decision log (decision-log.md)" "authoring-rules.md#Requirements live in the code and in the ADR — layers, not duplication" "structure.md#Anti-pattern categories (forbidden for both context folders and feature sub-folders)" "structure.md#Decision log (decision-log.md) — a convention file not registered in the mapping"` (repository copy first, templates as fallback). The reviewer owns R1-R20, so prefer reusing these sections across the sweep and opening further ones only for a specific decision or aggregation finding, rather than loading whole documents.

Before a full sweep, announce the count and category breakdown, then proceed. Item count alone needs no further approval; ask only for an ambiguous target, new cost, or a change beyond the requested scope.

### 2. Run the deterministic harness once, for the whole scope

```bash
bun "${CLAUDE_PLUGIN_ROOT}/scripts/adr-structure-lint.mjs" --documents-only "$adr_target"   # omit the final argument for a sweep
```

Pass the exact saved path for a single ADR; for a checkpointed review, the step 3 planner with `--with-lint` replaces this call. The harness checks filenames, sections, Status, mapping integrity, Related links, numeric form, ADR→PRD references, and data documents (each violation names its document and line). In a scoped result, report repository index/rule diagnostics apart from the document verdict.

Give each reviewer its ADR's slice so nobody re-derives what the harness proved: an in-scope document error is inherited as `FIX_REQUIRED (confirmed by harness)`. Keep code-side findings from a broader harness run out of this review. The harness deliberately never flags a bare number — whether a value is a requirement or a tuning value is the reviewer's judgment, because pushing an author to delete a requirement value is the failure this plugin guards against hardest.

### 2a. Refresh lagging rule documents first

On `rules-doc-stale`, `rules-doc-unstamped`, `rules-doc-layout-legacy` or `rules-doc-layout-duplicated`, read and apply `${CLAUDE_PLUGIN_ROOT}/references/rule-doc-refresh.md` before reviewing any ADR; otherwise every reviewer judges the set against rules the repository does not hold. After an approved refresh, rerun the harness and ask once whether to continue the sweep; stop if the user only wanted the refresh. If the user declines, continue and lead the report with the lag (step 5).

### 3. Review each ADR against the `adr-reviewer` contract

The `adr-reviewer` role owns R1-R20 and its result format; apply it per ADR rather than restating its criteria here. Read `${CLAUDE_PLUGIN_ROOT}/references/subagent-dispatch.md` before choosing an execution strategy — named reviewers, generic read-only subagents, main-session passes, or a mix — and pick the smallest one that keeps each ADR's contract and findings independently reviewable.

Give each ADR's review: the ADR path, its category's `.mapping.json` entry, its harness slice, the project's review checklist and cited rule sections (resolved once per sweep; changed or locally pinned rules win), and any user-supplied intent/requirement excerpts with their source and qualifications. When none are supplied, say so; intent coverage is then limited to the ADR's own record, and needs no product-code search or separate intent document. Ground the judgment in those inputs only; cross-ADR patterns belong to step 4. Note a context-isolation limitation only when it materially weakens confidence.

One reviewer context may judge up to five independent ADRs so the role and rules load once; give an ADR its own context when it is large or its review needs another ADR's content. Agent count and parallelism are not part of the report. Tell the user the execution grouping for a large scope.

For a long review, use [a task-local checkpoint](references/checkpoints.md). Reuse a completed document only within this unfinished task while the ADR, relied-on contracts, supplied intent, local rules and lint findings still match (batch the commit comparison with `scripts/review-changes.mjs`), and keep the prior verdict and evidence visible.

Read `${CLAUDE_PLUGIN_ROOT}/references/comprehension-load.md` before scoring the first ADR, and apply the same advisory score across the sweep.

### 3a. Check boundaries against the business model (only with one)

When `docs/ontology/` holds Turtle documents, read `${CLAUDE_PLUGIN_ROOT}/references/business-context.md` "Boundary review" and apply it to the scope before aggregating: query through Ontology Writer only, pass each affected ADR's checked context to its review, and keep model-only observations for the business-alignment section. Without model documents, skip this step and say nothing about it.

When the user asks to split an ADR, offer up to three candidates, split only independent decisions, and keep one inherently difficult decision whole with implementation steps instead — technical layers are not split lines.

### 4. Aggregate — where the value of a sweep actually is

A per-ADR punch list is N separate reviews; the sweep's value is what only appears **across** ADRs:

- **Recurring rule violations** — one grouped finding with the ADR list ("R18a: requirement values blurred in 7 of 23 ADRs"), because the fix is a shared habit.
- **Contradictions between ADRs** — different values or rules for the same behavior. Only the sweep can see these; name the ADRs and the conflict and route it to the user for a ruling rather than picking a winner.
- **Cross-category duplication** — usually a wrong category boundary (`structure.md` "Anti-pattern categories") rather than a bad ADR.
- **Weak spots** — categories where every ADR fails R12, or an implied decision boundary with no owner (inferred from the ADR set, not from code).
- **Dependency spread** — a context whose ADRs rely on many other contexts, restate another context's internals or link another context's data documents; name the published element each could rely on instead.
- **Prose style (R20, advisory)** — one grouped finding for the whole sweep: name the house habit, give two or three rewrites, list the affected ADRs. Style never outweighs a `FIX_REQUIRED`, and no suggested cut removes content.

### 5. Companion checks (only where they need no code)

- **`decision-log.md`** in each selected category, if present — the harness already checks its ADR pointers (`decision-log-link-broken`) and PRD citations (`decision-log-prd-reference`); check by eye only that no old ADR number is embedded in prose and that it holds no duplicated current state or implementation constants (`authoring-rules.md` "Decision log").
- **Index hygiene** — report the step 2 harness result (mapping↔disk, status↔body, `dependsOn` integrity).
- **Rule-doc health leads the report**, above per-ADR findings: a rule the repository's docs lack went unjudged across all N ADRs at once. **Version lag** (`rules-doc-stale` / `rules-doc-unstamped`): which docs lag and which rules that costs. **Layout lag** (`rules-doc-layout-legacy` / `rules-doc-layout-duplicated`): the repo predates the `README.md` (index) / `concepts.md` (working model) split or half-migrated; reviewers fell back to `README.md`, but a duplicated copy may have drifted. If step 2a was declined, say that rerunning this command offers it again.

### 6. Report

After the sweep and aggregation, read [report](references/report.md) for the result fields, source coverage and presentation, then route follow-ups under step 7.

### 7. Route the follow-ups

Route what the user approves:

- **R3/R4 (implementation detail, code-readable content)** → edit the ADR body.
- **R18a/R19 (a missing requirement or completion criterion)** → recommend restoration from the ADR or supplied user sources, quoting the basis (`authoring-rules.md` "Concrete numbers" / "Non-numeric requirements" / "Intent completeness and provability"). Ask only for an unresolved material choice; code cannot authorize a new product rule.
- **R12/R13/R14 (admission failure, weak gray zone, Drivers, alternatives)** → retire the ADR and move useful detail down when its core subject is a replaceable implementation means; otherwise strengthen the admitted decision.
- **A contradiction between ADRs** → the user rules; the changed ADR gets a `decision-log.md` line if the change is major (`authoring-rules.md` "What to log — minor vs major").
- **A wrong category boundary or a decision split across categories** → `/adr-sync`, whose `references/repository-hygiene.md` "Category slice integrity" owns realignment.
- **A dependency to narrow** → edit the dependent ADR to rely on the published element; when the provider lacks one, propose that contract to the provider's ADR first.
- **A business boundary or hand-off the model would need to change** → an ontology change proposal through Ontology Writer's `/ontology-edit`; this review changes neither the model nor the ADRs.
- **Anything needing the code** → `/adr-sync [category]`, or `/adr-impl-review [category]` for whether the implementation honored the decision.
