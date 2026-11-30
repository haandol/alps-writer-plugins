---
name: adr-review
description: Review ADR document quality, intent and requirement completeness, and whether observable criteria can establish completion. Applies R1-R20 without reading code; report-only, never edits ADRs or implementation, and first offers to refresh lagging seeded rule documents. Use for ADR quality, abstraction, requirement preservation or provability reviews, and after upgrading the plugin.
argument-hint: "[category-or-adr-path?]"
---

# adr-review

Assess whether this document can guide implementation and a defensible acceptance verdict. Name the contract gap or next implementation step within the document-only review boundary. Follow the [acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action).

> **Review results**: Apply [report-writer](../report-writer/SKILL.md), including when the user asks only for an ADR review.

Read the context's own `docs/adr/<context>/glossary.md` and the root
`docs/adr/glossary.md` only when the selected ADRs need a term definition.
Missing glossaries are normal. Review-only work reports unclear or conflicting meanings without editing.

Review ADRs that already exist **as documents** and return a punch list. With no argument it sweeps every ADR; with an argument it narrows to one category or a single ADR. Each ADR receives an R19 intent-completeness and provability check: whether its obligations and observable criteria suffice to judge completion. This is not proof of implementation or an Accepted Status.

> **This is the document-quality axis.** It asks "should this decision be an ADR at all, is it written at the right abstraction level, and is every requirement it must carry still in it?" — never "does the code match?" The ADR admission gate rejects replaceable libraries, SDKs, frameworks, credential/auth adapters, and module structure even when their prose is polished. Pick the right command:
>
> Both halves of that question come from one principle (`concepts.md` "The abstraction ladder"): **PRD, ADR, and code are the same system at three resolutions**, and an ADR earns its place only while it can be read alone to answer "why this decision, and what must the result honor?" Detail pulled up from the code level makes it untrustworthy alone; a requirement pushed out of it lands in no level at all. Every R1-R20 finding is one of those two leaks, so read the sweep's findings as **"which ADRs stopped being readable at their own level"** rather than as a style audit.
>
> | Question                                                                      | Command                                                          |
> | ----------------------------------------------------------------------------- | ---------------------------------------------------------------- |
> | Is the ADR written correctly? (abstraction level, requirements, alternatives) | **`/adr-review`** (this one)                                     |
> | Does the ADR match the shipping code, and fix the drift?                      | `/adr-sync [category]`                                           |
> | Did the implemented code honor the ADR?                                       | `/adr-impl-review [category]`                                    |
> | Reviewing a brand-new draft before saving it                                  | `/adr-new` (judges its own draft in step 6 — no separate review) |
>
> Reach for this one when you want ADR quality judged **without reading code** — a periodic audit, an inherited ADR set, or a check after hand-editing several ADRs. Since it never opens the codebase, it is far cheaper than `/adr-sync` and does not care whether the code exists yet.
>
> **This reviews saved ADRs, including the recommended follow-up to `/adr-new`.** The authoring path keeps its pre-save self-check and approval; its post-save recommendation targets the exact saved ADR and honors skip/defer or an unchanged completed review. This command derives the document verdict from the ADR and supplied intent sources, without inheriting the author's self-check conclusion. It can also review inherited or hand-edited ADRs when requested.

> **Report-only**: never edit an ADR, `.mapping.json`, or code. Return findings and let the user decide. That is what makes a full sweep safe — a sweep that also edited would fan one misjudgment across every ADR at once. The one write this command may make is step 2a's approved refresh of the seeded rule documents, before any ADR is reviewed.

> **After a plugin upgrade, run this command.** When the repository's seeded rule documents lag the installed plugin, step 2a refreshes them first and then asks whether to review the ADRs against the new rules, so a refresh alone costs no sweep.

> **Language**: this skill and every other harness prompt are written in English. Write the human-facing report in the language the user explicitly requests or currently uses. If the conversation does not establish a language, use the target ADR's dominant language; for a sweep, use the dominant language across the reviewed ADRs. Keep technical terms when translation would reduce precision. Any user-facing phrasing below is a guide, not a literal string.

Apply `${CLAUDE_PLUGIN_ROOT}/references/non-invasive-harness.md`: the document
verdict and evidence are contractual, while the number and type of subagents,
parallelism, and model selection are execution details chosen by the current
model.

## Procedure

### 1. Fix the scope

- **No argument** → every ADR on disk. Take the list from the step 2 harness run with `--json`: its `documents` array holds every `docs/adr/**/NNNN-*.md` found recursively, registered or not, flat keys (`docs/adr/auth/0001-x.md`) and two-segment feature sub-folders (`docs/adr/identity/login/0001-x.md`) alike. Without the harness, use `find docs/adr -name '[0-9][0-9][0-9][0-9]-*.md'`; a non-recursive glob (`docs/adr/*/*.md`) silently misses the sub-folder ADRs.
- **A category key** (`auth`, `identity/login`) → the ADRs in that category.
- **An ADR file path** → that one ADR.
- `decision-log.md` is a convention file, not an ADR (`structure.md` "Decision log") — exclude it from the sweep. It gets its own lightweight check in step 5.
- If there are no ADRs at all, say so and suggest `/adr-new <category>`, then finish.

Then load `docs/adr/.mapping.json`, plus **only the rule-document sections this session itself needs**, printed with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs "authoring-rules.md#Decision log (decision-log.md)" "authoring-rules.md#Requirements live in the code and in the ADR — layers, not duplication" "structure.md#Anti-pattern categories (forbidden for both context folders and feature sub-folders)" "structure.md#Decision log (decision-log.md) — a convention file not registered in the mapping"` (repository copy first, templates as fallback):

- `authoring-rules.md` — "Decision log" (step 5's by-eye check) and "Requirements live in the code and in the ADR" (the step 7 routing and the Prohibited guard).
- `structure.md` — "Anti-pattern categories" (the step 4 duplication finding) and "Decision log" (the step 1 exclusion).

**Do not load the rule documents whole here.** The reviewer owns R1-R20. Reuse the original project sections across the sweep and open further sections for specific decisions or aggregation findings.

**Announce the scope before starting a full sweep.** Show the count and category
breakdown, then proceed when the requested scope is clear. Item count alone does
not require another approval. Ask only for an ambiguous target, newly introduced
cost, or a change beyond the requested scope. Keep the review read-only.

### 2. Run the deterministic harness once, for the whole scope

```bash
bun "${CLAUDE_PLUGIN_ROOT}/scripts/adr-structure-lint.mjs" --documents-only "$adr_target"   # omit the final argument for a sweep
```

Run this **once for the entire scope**, passing the exact saved path for a single ADR. For a checkpointed review use the step 3 planner with `--with-lint` in place of this invocation. The structural and ADR→PRD checks use that scope. In a scoped result, report repository index/rule diagnostics separately from the document verdict; the overall lint still reports both. The harness checks filenames, sections, Status, mapping integrity, Related links, numeric form, and ADR→PRD references. Each reference violation names its document and source line.

Keep the result and pass each ADR's slice of it to that ADR's reviewer, so the LLM never re-derives what the harness already proved. **Inherit, do not re-diagnose**: an in-scope document error goes into the final report as `FIX_REQUIRED (confirmed by harness)`. Do not import code-side findings from a broader harness run; use the document-only invocation above.

**The harness never flags a bare number** — whether a value is a requirement (keep) or a tuning value (drop) is judgment, so it stays with the reviewer in step 3. This is deliberate: pushing an author to delete a requirement value is the failure mode this plugin guards against hardest.

### 2a. Refresh lagging rule documents first

If the harness reports `rules-doc-stale`, `rules-doc-unstamped`, `rules-doc-layout-legacy` or `rules-doc-layout-duplicated`, read and apply `${CLAUDE_PLUGIN_ROOT}/references/rule-doc-refresh.md` before reviewing any ADR: otherwise every reviewer would judge the set against rules the repository does not hold. After an approved refresh, rerun the harness and ask once whether to continue the sweep against the refreshed rules; stop there when the user only wanted the refresh. If the user declines the refresh, continue and lead the report with the lag (step 5).

### 3. Review each ADR against the `adr-reviewer` contract

For each ADR in scope, apply the `adr-reviewer` role contract. The role owns rules R1-R20 and is the source of truth for them; do not restate its criteria here.

Before choosing the execution strategy, read `${CLAUDE_PLUGIN_ROOT}/references/subagent-dispatch.md` completely. The model may use named reviewers, generic read-only subagents, main-session passes, or a mixture. It chooses the smallest strategy that keeps each ADR's contract and findings independently reviewable.

Whichever strategy is chosen, ground each ADR's judgment only in that ADR, its mapping entry, its harness slice, the rule docs, and any supplied user intent/requirement sources for this decision. Do not use another ADR's findings as evidence for this ADR. Cross-ADR patterns and contradictions are synthesized only in step 4. Record a context-isolation limitation only when it materially weakens confidence.

Resolve the current project's review checklist and cited rule sections once per sweep. Share those original sections or references with reviewers, and let each read any missing rule for its own decision. Reuse within this run only; changed or locally pinned rules take precedence.

For a long review, use [a task-local checkpoint](references/checkpoints.md).
Resume completed documents only within this unfinished task when
the ADR, relied-on contracts, supplied intent, local rules and lint findings
still match. Batch the verified commit comparison with `scripts/review-changes.mjs`.
Keep the prior verdict and its evidence visible for every reused document.

Pass each reviewer, for every ADR it judges: the ADR path, that category's `.mapping.json` entry, and **that ADR's slice of the harness result**.

Also pass any user-supplied intent/requirement excerpts relevant to this decision,
preserving their source and qualifications. When none are supplied, say so;
do not search product code or require a separate intent document. The reviewer
applies `authoring-rules.md`'s "Intent completeness and provability" under R19
and records the limits of any intent-coverage claim.

- Independent ADRs can enter review together once their harness slices are available. One reviewer context may judge up to five independent ADRs, so the role and its rule sections load once. Give an ADR its own context when its review needs another ADR's content or the ADR is large. Combine their results at step 4. Agent count and parallelism are not part of the report contract; each ADR retains its own R19 regeneration check.
- Never collapse several ADRs into one combined verdict. Every ADR receives its own verdict, regeneration check, evidence, and comprehension-load line even when the execution strategy batches work.
- Require only the agent file's existing review-result format in the response.
- If the scope is large, tell the user the execution grouping, rather than silently reviewing a subset. Never truncate the scope without saying so.

Before scoring the first ADR, read
`${CLAUDE_PLUGIN_ROOT}/references/comprehension-load.md` completely. Apply the
same advisory score to every ADR in the sweep.

Only when the user asks to split, offer up to three candidates. Split ADRs only
for independent decisions. Keep one inherently difficult decision in one ADR
and offer implementation steps instead; never split by technical layer.

### 4. Aggregate — where the value of a sweep actually is

A per-ADR punch list is just N separate reviews. What a sweep adds is what only becomes visible **across** ADRs, so spend the aggregation effort here:

- **Recurring rule violations** — the same rule failing across many ADRs is a signal about the team's authoring habit, not about one document. Report it as one grouped finding with the ADR list ("R18a: requirement values blurred in 7 of 23 ADRs"), because the fix is a shared habit, not 7 unrelated edits.
- **Contradictions between ADRs** — two ADRs stating different values or rules for the same behavior (thresholds, allowed value sets, state transitions, error handling). Neither ADR's own review can see this, so only the sweep catches it. Record which ADRs conflict and on what, and route it to the user for a ruling — never pick a winner yourself.
- **Cross-category duplication** — the same decision recorded in two categories, which usually means the category boundary is wrong (`structure.md` "Anti-pattern categories") rather than that one ADR is bad.
- **Weak spots in the set** — categories where every ADR fails R12 (gray-zone substance), or an expected decision boundary implied by the ADR set has no owner. Do not infer missing decisions from code in this document-only command.
- **Prose style across the set (R20, advisory)** — report it as **one grouped finding for the whole sweep**, not per ADR: a house habit like passive-voice decisions or padded openers shows up everywhere at once, and N separate style nags would bury the findings that actually matter. Name the habit, give two or three representative rewrites, and list the affected ADRs. Never let style suggestions outweigh a `FIX_REQUIRED`, and never propose a cut that removes content.

### 5. Companion checks (cheap, and only where they need no code)

- **`decision-log.md`** in each selected category of a category review or sweep, if present — the harness already verifies its ADR pointers resolve (`decision-log-link-broken`) and reports PRD citations (`decision-log-prd-reference`), so trust that and only check by eye that no old ADR number is embedded in the prose and it holds no duplicated current state or implementation constants (`authoring-rules.md` "Decision log").
- **Index hygiene** is fully covered by the step 2 harness (mapping↔disk, status↔body, `dependsOn` integrity) — report its result rather than re-checking.
- **Rule-doc health leads the report, above the per-ADR findings.** A sweep is the one command that reveals this as a set-wide fact: if the repo's rules predate an upstream rule, every reviewer in this run judged that axis against a document the project does not have, so the axis is unjudged across all N ADRs at once — a far larger hole than any single ADR's finding. Two kinds, both from the step 2 harness:
  - **Version lag** (`rules-doc-stale` / `rules-doc-unstamped`) — report which docs lag and which rules that costs.
  - **Layout lag** (`rules-doc-layout-legacy` / `rules-doc-layout-duplicated`) — the repo predates the `README.md` (index) / `concepts.md` (working model) split, or half-migrated and left duplicate sections behind. Say so plainly: the reviewers still found the material (they fall back to `README.md`), but a duplicated copy can drift from the one `concepts.md` holds, so a rule may have been judged against the stale half.

  When step 2a's refresh was declined, say that rerunning this command offers it again. Never refresh without that approval.

- **Do not open the codebase.** R1's code-reality half and R17 (code→ADR back-references) need code, so they are out of scope here — say so explicitly in the report and route them to `/adr-sync`. Suppressing that boundary would let a reader mistake a clean `/adr-review` for "the ADRs match the code".

### 6. Report

After completing the sweep and aggregation, read [report](references/report.md)
for the full result fields, source coverage and presentation. Keep the document
review verdict and each finding intact; remain report-only. Then route follow-ups
under step 7.

### 7. Route the follow-ups

This command stays report-only. Route what the user approves:

- **R3/R4 (implementation detail, code-readable content)** → edit the ADR body directly.
- **R18a/R19 (a missing requirement or completion criterion)** → recommend restoration from the ADR or supplied user sources when they settle it, quoting the basis. Ask only for an unresolved material choice; the code cannot authorize a new product rule. Keep the recommendation report-only (`authoring-rules.md` "Concrete numbers" / "Non-numeric requirements" / "Intent completeness and provability"). **Never invent a number.**
- **R12/R13/R14 (admission failure, weak gray zone, Drivers, alternatives)** → if the core subject is a replaceable implementation means, recommend retiring the ADR and moving useful detail down; otherwise strengthen the admitted decision.
- **A contradiction between ADRs** → the user rules on which value holds; then whichever ADR changes gets a `decision-log.md` line if the change is major (`authoring-rules.md` "What to log — minor vs major").
- **A wrong category boundary or a decision split across categories** → `/adr-sync`; its `references/repository-hygiene.md` "Category slice integrity" rules own category realignment.
- **Anything needing the code** → `/adr-sync [category]`, or `/adr-impl-review [category]` when the question is whether the implementation honored the decision.

## Prohibited

- Never edit an ADR, `.mapping.json`, `decision-log.md`, a glossary, or code — this command reports only. Step 2a's approved rule-document refresh is the only write.
- Never collapse several ADRs into one verdict or use one ADR's findings as evidence for another.
- Never silently narrow the scope. If you review a subset, say which ADRs were skipped and why.
- Never report a clean sweep as "the ADRs are correct" — it means the ADRs are well _written_. Consistency with code is `/adr-sync`'s verdict.
- Never propose deleting a requirement value because it looks like a constant, or a number because the code also holds it (`authoring-rules.md` "Requirements live in the code and in the ADR").
