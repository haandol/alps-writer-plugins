# ADR document review report

Step numbers refer to the [parent workflow](../SKILL.md); it loads this module at step 6.

### 6. Report

Before writing the human-facing report or chat summary, read and apply
`${CLAUDE_PLUGIN_ROOT}/references/review-report-writing.md`. Keep the reviewers'
raw punch lists unchanged; this aggregation layer owns the junior-facing
explanation and any Mermaid visualization. Put the At a glance result in the
core answer and use the Overview to connect the affected decisions before
expanding each finding.

```
## ADR Review Sweep

### At a glance
- Verdict: <what the sweep concluded>
- Impact: <what this means for a developer or reviewer>
- Action: <the next required action, or "None">
- Risk: <what remains uncertain or unjudged, or "None">

### Scope
- ADRs reviewed: <n> (categories: <list>)
- Rule docs: <in sync at X.Y.Z | STALE — <docs> lag the installed X.Y.Z, so <rules> went unjudged across all <n> ADRs → refresh via /adr-new>
- Doc layout: <README index + concepts working model | PRE-SPLIT — no concepts.md, reviewers fell back to README.md → /adr-new | DUPLICATED — README.md still holds <sections> that concepts.md owns, so a rule may have been judged against the stale copy → /adr-new>
- Harness: <pass | n errors, m warnings>
- Unjudged axes: <none | <rules> — <why: the repo's rule docs lack that section, a reviewer could not reach it, or the scope was batched>, so those rules went unjudged across <n> ADRs>
- Not covered here: ADR↔code consistency (R1 code-reality, R17) → /adr-sync
- Intent coverage basis: <supplied intent/requirements compared, or ADR-internal only; name missing source limits without assuming a defect>

### Verdict
<n> PASS · <n> FIX_REQUIRED · <n> BLOCK

### Visual map
<the smallest grounded Mermaid required by the shared report guide, or omit this section>
Notice: <the one relationship the reader should verify>

### Cross-ADR findings
- [Recurring] R18a — requirement values blurred: <adr list>
- [Contradiction] <ADR A> ↔ <ADR B> — <what conflicts> (user ruling needed)
- [Duplication] <ADR A> ↔ <ADR B> — same decision in two categories, category boundary suspect
- [Gap] <category> — no ADR for <decision the set implies>

### Business alignment (only with a business ontology)
- Business context checked: <BC overview and the categories queried, or "not checked — Ontology Writer unavailable">
- [Placement] <ADR> — realizes steps of <BC> but sits in <context>
- [Ungrounded dependency] <ADR> → <context>: no hand-off in the model; unnecessary coupling or a missing model hand-off
- [Against the flow] <ADR> queries or calls <context> where the model's hand-off runs the other way; candidate: rely on <event>
- [Translation] <ADR> — shared concept <concept> without its meaning in this context
These observations never change a document verdict.

### Per-ADR
- <path> — FIX_REQUIRED — Comprehension load: <N>/10
  - [R18a] <short diagnosis> — <quote>
    Fix: <one line>
- <path> — PASS — Comprehension load: <N>/10

### Completion criteria (R19)
- <per ADR: intent → independent obligations → conditions/input → observable result and pass/fail criterion, with source evidence>
- <related normal/edge/failure conditions, missing criteria or counterexamples; "none found" when examined and clear>
- <document PASS establishes reviewable completion criteria only; code, tests and actual implementation completion were not assessed>

### Prose style (R20, advisory)
- <the house habit, with 2-3 rewrites and the affected ADRs — or "clean">

### Suggestions
- <the shared habit worth changing, or the next command to run>
```

Order Per-ADR **worst first** (BLOCK, FIX_REQUIRED, PASS) so the reader meets the expensive problems first; one line per PASS.

Keep each ADR's detailed provability accounting reachable in its domain section, PASS included. A missing policy or observable criterion is a document completeness finding, not a request for code-level tests, and unsupplied user intent is reported as unchecked.

**A `PASS` count is not a clean bill of health while an axis went unjudged.** The verdict vocabulary stays the reviewer's three values (`PASS` / `FIX_REQUIRED` / `BLOCK`), but a rule nobody could reach rides along silently inside `PASS`. That is why `Unjudged axes` sits in Scope above the verdict, and why, when it is non-empty, **the chat summary says the PASS count excludes those rules** — the same discipline `/adr-impl-review` applies with `INCONCLUSIVE`: unverified never reads as verified.

**Summarize in chat rather than dumping the report**: open with At a glance, then compress the two or three ADRs that most need attention through **Decision** (what was chosen), **Contract** (what the result must honor), **Rationale** (why this option won), and **Risk** (what remains costly, uncertain, or unjudged). For a large sweep, write the full report to a file and give the path. Rule IDs, quotations, paths, confidence and detailed evidence can stay in the full report unless an actionable finding needs them, but progressive disclosure never hides a requirement value, a `BLOCK`, or an unjudged axis.
