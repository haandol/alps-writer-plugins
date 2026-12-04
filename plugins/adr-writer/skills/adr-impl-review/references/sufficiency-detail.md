# Detailed sufficiency handoff

The sufficiency result synthesis consumes in full review or a requested detailed
presentation, organized by Hill, using the sufficiency role's contract rows and
evidence classifications.

For each Hill (expanding zooms only when supplied or required by full mode):

1. Restate its one review question.
2. Verify the Container responsibility, interactions and outcome, then every
   Component's implementation, verification result and focused Code evidence.
3. Select the counterexample that could break the vertical result.
4. Execute the linked targeted tests or a non-destructive reproduction within
   `${CLAUDE_PLUGIN_ROOT}/references/execution-boundary.md`, read before the first execution.
5. Account for every contract id assigned to the Hill before the verdict.

```
## ADR Impl Review: <ADR path>

### Verdict
PASS | FIX_REQUIRED | INCONCLUSIVE | BLOCK

### Scope
- ADR: <path> (Status: <Proposed|Accepted ...>)
- Code scope reviewed: <folder/file list>
- Project conventions: <documents referenced, or "none">
- Decision ledger: <N obligations — M implementation-supported / K unresolved; code-inspected and test-verified counts separately> — confirmed missing/different behavior is `[Spec violation]`; unconfirmed scope or execution is `UNVERIFIED`, never an observed violation. PASS requires 0 unresolved

### Findings
- [Spec violation] <short diagnosis> (confidence: high|medium|low) — ADR decision: "<one-line quote>" ↔ code: <file:line + the real code fragment (or "no such code")>
  Evidence: <comparison or reproduction basis>
  Test: <command run, or proposed>
  Test result: <PASS|FAIL|NOT RUN + what was observed>
  Fix: <one line — what to do to the code>
- [Decision changed in code] <diagnosis> — ADR: "<...>" ↔ code: <file:line + fragment>
  Branch: update the ADR vs revert the code — user decision needed. An ADR update here is major, so it also takes one decision-log line; the edit itself belongs to `/adr-impl` or `/adr-sync` (supersede via `/adr-new` only if the topic forked)
- [Undecided behavior] <diagnosis — what ADR-worthy behavior the code adds without a decision, and why it passes the admission gate> — code: <file:line + fragment>
  Branch: add the decision to the ADR (in place via `/adr-impl`/`/adr-sync`, or a new ADR via `/adr-new`) vs remove it from the code — user decision needed
- [Impl-fact mismatch] <diagnosis> — ADR table/enum ↔ what exists in code: <file:line>
  Route: /adr-sync <category> (remove stale code-level detail; correct only an admitted public/architectural contract)
- [Best practice] <diagnosis> — basis: <AGENTS.md item or sibling-code practice> — code: <file:line> (weight: now|next-cycle)
  Fix: <one line>
- [Refactor] <diagnosis — which code hurts and why> (weight: now|next-cycle · impact: low-effort/high-payoff etc.)
- [Test gap] <which decision is unverified> (weight: now|next-cycle · impact: ...)
- [Unverified risk] <concrete failure hypothesis or externally checkable premise> (confidence: low|medium)
  Impact if false: <ADR contract row or safety property that could fail>
  Evidence missing: <why it could not be verified and what verification is needed>

### Notable implementation choices

Judge choices against the recorded Purpose too: a conventional choice can still
defeat the intended outcome, shown by an observable effect. Intent cannot justify
a new protected policy; report a product choice the purpose leaves open as
ambiguity.

| Selected value or behavior | Code evidence | Why it fits the ADR intent | Why it matters |
| -------------------------- | ------------- | -------------------------- | -------------- |

Include only choices below ADR resolution after the admission gate. Write `none found` when no material implementation choice exists.

### Contract coverage

| Requirement | Status | ADR basis | How the implementation meets it | Evidence | Tests |
| ----------- | ------ | --------- | ------------------------------- | -------- | ----- |

Use exactly `PROVEN`, `VIOLATED`, `UNVERIFIED`, or `CONTRADICTED`, one row per independent decision-ledger row. PASS requires every row to be `PROVEN`.

Keep parent IDs for compound source rows, with each clause's proof obligation,
enforcing path, test assertions/results and edge coverage in the parent's
evidence. Reconcile obligations from the rest of the ADR with the ledger.

### Review Hiking

- Context
  - intent: `<ADR intent and adopted direction>`
  - preconditions: `<shared conditions and surrounding systems>`
  - contracts: `<core contract baseline>`
  - scopeAndRisk: `<review scope and material uncertainty>`
- H1 `<title>` — Container slice: `<type / name>` — question: `<one review question>` — contracts: `<D0, R1...>`
  - responsibility/interactions/outcome: `<Container-level behavior>`
  - Components: `<C1..Cn detailed implementation and verification>`
  - Code: `<focused diff or excerpt, location, explanation, tests>`

### Tests executed
- `<command>` → PASS|FAIL|NOT RUN — <key result>

### Notes
- Derived obligations: <parent contract → implication and basis; omit if none>
- Auto-resolved domain defaults: <choice → project/domain basis; omit if none>
- Decision request: <gap; recommendation + basis; 2-3 alternatives; impact; exact ADR wording; omit if none>
```

Verdicts follow [evidence synthesis](evidence-synthesis.md), with these sufficiency splits:

- `PASS`: **every contract-coverage row is `PROVEN`**, the required targeted tests ran and passed, and no evidence-backed must-fix remains — a finding that no counterexample was found, not proof of sufficiency. Leftover `next-cycle` `[Best practice]` items alone are advisory and keep PASS.
- `FIX_REQUIRED` items are **code fixes** (`[Spec violation]`, `[Undecided behavior]`, `[Best practice]` weighted `now`), **ADR corrections** (`[Impl-fact mismatch]` → sync) or **human decisions** (`[Decision changed in code]`, `[Undecided behavior]`).
- `INCONCLUSIVE`: an important row or failure path could not be accounted for or executed in this environment.
- `BLOCK`: the ADR's vertical slice is fragmented by layer beyond tracing, the category is an anti-pattern, or a `[Decision changed in code]` **forks the decision topic itself** so old and new decisions must coexist and need a superseding ADR; tell the main session which restructuring is needed. A merely reversed direction is an in-place ADR edit with one decision-log line when major (`authoring-rules.md` "Changing an ADR — edit-in-place vs supersede").
