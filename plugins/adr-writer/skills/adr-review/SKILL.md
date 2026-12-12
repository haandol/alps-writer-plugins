---
name: adr-review
description: Review ADR document quality, intent and requirement completeness, and whether observable criteria can establish completion. Applies R1-R20 without reading code; report-only, never edits ADRs or implementation, and first offers to refresh lagging seeded rule documents. Use for ADR quality, abstraction, requirement preservation or provability reviews, and after upgrading the plugin.
argument-hint: "[category-or-adr-path?]"
---

# adr-review

The reader's question: **can each saved ADR, read alone, guide implementation and a defensible acceptance verdict?** It returns a `PASS` / `FIX_REQUIRED` / `BLOCK` verdict per ADR, with an R19 check that its obligations and observable criteria suffice to judge completion, plus findings only a sweep can see. With no argument it sweeps every ADR; a category key or ADR path narrows it. It reads no code, so it is safe over the whole set whether or not the code exists yet. A document PASS is not proof of implementation or an Accepted Status; name the contract gap or next step within this boundary, following the [acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action).

**Boundaries:**

- **Report-only.** Never edit an ADR, `.mapping.json`, `decision-log.md`, a glossary, or code; return findings and let the user decide. The one permitted write is step 2a's approved refresh of the seeded rule documents, before any ADR is reviewed.
- **No code reading.** R1's code-reality half and R17 stay unjudged and route to `/adr-sync`. Say so in the report: a clean sweep means the ADRs are well _written_, not that they match the code.
- **Evidence per ADR.** Every ADR gets its own verdict, R19 accounting, evidence and comprehension-load line; one ADR's findings are never evidence for another, and any narrowed scope names the skipped ADRs and why.
- **Requirement values stay.** Never propose deleting a requirement value because it looks like a constant or the code also holds it (`authoring-rules.md` "Requirements live in the code and in the ADR"), and never invent one.

This is the document-quality axis: should this decision be an ADR at all (the admission gate), is it at the right abstraction level (`concepts.md` "The abstraction ladder"), and does it still carry every requirement it must? Whether the ADR matches the shipping code belongs to `/adr-sync [category]`, whether the code honored it to `/adr-impl-review [category]`, and an unsaved draft to `/adr-new`'s own pre-save check. This command is `/adr-new`'s recommended follow-up for the exact saved ADR; derive the verdict from the ADR and supplied intent, not the author's self-check. **After a plugin upgrade, run it**: step 2a refreshes lagging rule documents first, with or without a sweep.

Present results through [report-writer](../report-writer/SKILL.md), even for a bare ADR review, in the language the user requests or uses (else the reviewed ADRs' dominant language), keeping technical terms where translation loses precision.

Consult the context's `docs/adr/<context>/glossary.md` and the root `docs/adr/glossary.md` when an ADR needs a term definition (missing glossaries are normal), and report unclear or conflicting meanings without editing.

## Procedure

### 1. Fix the scope

- **No argument** → every ADR on disk: the `documents` array of the step 2 harness run with `--json`, which finds `docs/adr/**/NNNN-*.md` recursively, registered or not, including feature sub-folders (`docs/adr/identity/login/0001-x.md`). Without the harness, use `find docs/adr -name '[0-9][0-9][0-9][0-9]-*.md'`.
- **A category key** (`auth`, `identity/login`) → that category's ADRs. **An ADR file path** → that ADR.
- `decision-log.md` is a convention file, not an ADR; exclude it here and check it in step 5.
- With no ADRs at all, say so, suggest `/adr-new <category>`, and finish.

Load `docs/adr/.mapping.json` and only the rule sections this session needs, printed with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs "authoring-rules.md#Decision log (decision-log.md)" "authoring-rules.md#Requirements live in the code and in the ADR — layers, not duplication" "structure.md#Anti-pattern categories (forbidden for both context folders and feature sub-folders)" "structure.md#Decision log (decision-log.md) — a convention file not registered in the mapping"` (repository copy first, templates as fallback). Reuse them across the sweep; open further sections only for a specific decision or aggregation finding, never whole documents.

Before a full sweep, announce the count and category breakdown, then proceed. Ask only for an ambiguous target, new cost, or a change beyond the requested scope.

### 2. Run the deterministic harness once, for the whole scope

```bash
bun "${CLAUDE_PLUGIN_ROOT}/scripts/adr-structure-lint.mjs" --documents-only "$adr_target"   # omit the final argument for a sweep
```

Pass the exact saved path for a single ADR; a checkpointed review's step 3 planner with `--with-lint` replaces this call. In a scoped result, report repository index/rule diagnostics apart from the document verdict.

Give each reviewer its ADR's slice: an in-scope document error is inherited as `FIX_REQUIRED (confirmed by harness)`, not re-derived; code-side findings from a broader run stay out.

### 2a. Refresh lagging rule documents first

On `rules-doc-stale`, `rules-doc-unstamped`, `rules-doc-layout-legacy` or `rules-doc-layout-duplicated`, read and apply `${CLAUDE_PLUGIN_ROOT}/references/rule-doc-refresh.md` before reviewing any ADR. After an approved refresh, rerun the harness and ask once whether to continue the sweep; stop if the user only wanted the refresh. If the user declines, continue and lead the report with the lag (step 5).

### 3. Review each ADR against the `adr-reviewer` contract

Apply the `adr-reviewer` role (R1-R20 and its result format) per ADR. Read `${CLAUDE_PLUGIN_ROOT}/references/subagent-dispatch.md` before choosing an execution strategy, and pick the smallest one that keeps each ADR's verdict grounded in its own sources; independent ADRs may share a reviewer context while that holds.

Give each ADR's review: the ADR path, its category's `.mapping.json` entry, its harness slice, the project's review checklist and cited rule sections (resolved once per sweep; changed or locally pinned rules win), and any user-supplied intent/requirement excerpts with their source and qualifications. When none are supplied, say so; intent coverage is then limited to the ADR's own record, with no product-code search. Ground the judgment in those inputs only; cross-ADR patterns belong to step 4.

For a long review, use [a task-local checkpoint](references/checkpoints.md). Reuse a completed document only within this unfinished task while the ADR, relied-on contracts, supplied intent, local rules and lint findings still match (batch the commit comparison with `scripts/review-changes.mjs`), and keep the prior verdict and evidence visible.

Read `${CLAUDE_PLUGIN_ROOT}/references/comprehension-load.md` before scoring the first ADR, and apply the same advisory score across the sweep.

### 3a. Check boundaries against the business model (only with one)

When `docs/ontology/` holds Turtle documents, read `${CLAUDE_PLUGIN_ROOT}/references/business-context.md` "Boundary review" and apply it to the scope before aggregating: query through Ontology Writer only, pass each affected ADR's checked context to its review, and keep model-only observations for the business-alignment section. Without model documents, skip this step and say nothing about it.

### 4. Aggregate across ADRs

Report what only appears across ADRs:

- **Recurring rule violations** — one grouped finding with the ADR list.
- **Contradictions between ADRs** — different values or rules for the same behavior; name the ADRs and the conflict and route it to the user for a ruling rather than picking a winner.
- **Cross-category duplication** — usually a wrong category boundary (`structure.md` "Anti-pattern categories") rather than a bad ADR.
- **Weak spots** — categories where every ADR fails R12, or an implied decision boundary with no owner (inferred from the ADR set, not from code).
- **Dependency spread** — a context whose ADRs rely on many other contexts, restate another context's internals or link another context's data documents; name the published element each could rely on instead.
- **Prose style (R20, advisory)** — one grouped finding: name the house habit, give two or three rewrites, list the affected ADRs. Style never outweighs a `FIX_REQUIRED`, and no suggested cut removes content.

### 5. Companion checks (only where they need no code)

- **`decision-log.md`** in each selected category, if present — the harness checks its ADR pointers and PRD citations; check by eye only that no old ADR number is embedded in prose and that it holds no duplicated current state or implementation constants (`authoring-rules.md` "Decision log").
- **Index hygiene** — report the step 2 harness result.
- **Rule-doc health leads the report** (report.md Scope rows `Rule docs` / `Doc layout`), above per-ADR findings. If step 2a was declined, say that rerunning this command offers it again.

### 6. Report

After the sweep and aggregation, read [report](references/report.md) for the result fields, source coverage and presentation, then route follow-ups under step 7.

### 7. Route the follow-ups

Route what the user approves:

- **R3/R4 (implementation detail, code-readable content)** → edit the ADR body.
- **R18a/R19 (a missing requirement or completion criterion)** → recommend restoration from the ADR or supplied user sources, quoting the basis (`authoring-rules.md` "Concrete numbers" / "Non-numeric requirements" / "Intent completeness and provability"). Ask only for an unresolved material choice; code cannot authorize a new product rule.
- **R12/R13/R14 (admission, gray zone, Drivers, alternatives)** → retire the ADR and move useful detail down when its core subject is a replaceable implementation means; otherwise strengthen the decision.
- **A contradiction between ADRs** → the user rules; the changed ADR gets a `decision-log.md` line if the change is major (`authoring-rules.md` "What to log — minor vs major").
- **A wrong category boundary or a decision split across categories** → `/adr-sync`, whose `references/repository-hygiene.md` "Category slice integrity" owns realignment.
- **A dependency to narrow** → edit the dependent ADR to rely on the published element; when the provider lacks one, propose that contract to the provider's ADR first.
- **A business boundary or hand-off the model would need to change** → an ontology change proposal through Ontology Writer's `/ontology-edit`.
- **Anything needing the code** → `/adr-sync [category]` or `/adr-impl-review [category]`.
