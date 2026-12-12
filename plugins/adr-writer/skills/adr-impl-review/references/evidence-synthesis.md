# Implementation review evidence synthesis

Section 4 of the [deep review workflow](./deep-review.md), for both modes: turn the
collected evidence into verified findings, normalized coverage and choices, and
one verdict. Verify findings by these rules rather than merging perspectives by
vote. For outcome claims, apply `${CLAUDE_PLUGIN_ROOT}/references/outcome-evaluation.md`;
monitoring is not a required gate.

## 4. Evidence verification and synthesis

Use execution evidence from this task or a supplied final result, else verify
from current sources. A prior run applies while its intent, dependencies, inputs
and environment match: an unchanged `review-changes.mjs --fingerprint` of the
paths it exercised shows that within this task, and for an earlier run record
its clean Git commit and compare with `scripts/review-changes.mjs <commit-id> <path>...`
(including owning directories for new files). A clean tree or an ADR's Status
date supplies no result.

1. Merge the same problem into one finding, keeping every source in `perspective`.
2. Record contradictory conclusions as a `Contradiction` finding.
3. Confirm a high-impact finding with a test, a reproduction, or an exact code/ADR comparison.
4. A claim whose proof needs unconfirmed execution or call paths stays
   `Unverified risk`; a violation shown by exact code/ADR comparison stands even
   when another test cannot run, with that limit reported.
5. A test existing is not a test detecting the defect: read assertions and
   execution conditions against the obligation, since labels, names, coverage
   and mocks do not show the enforcing path. For model behavior, compare the
   prompt, tool permissions and fixture; a scorer-only change may rejudge
   captured outputs (recorded as a rejudgment), while changed behavior inputs
   need a fresh sample.
6. A necessity PASS means "no unnecessary change was found"; a sufficiency PASS means "no counterexample was found at present and the decision ledger is accounted for."
7. Normalize coverage independently from findings. Take the IDs and exact bases from the `--contract-rows` output (`D0` is the Decision; `R1..Rn` are the Requirement contract rows in source order). Each ID has exactly one `contractId`, `requirement`, `status`, `adrBasis`, `implementation`, `evidence`, and `tests` row; an empty `adrBasis` is filled by the materializer, and a hand-written one keeps a bullet verbatim or joins a table row's trimmed cells with the literal separator `" | "`. Use `PROVEN`, `VIOLATED`, `UNVERIFIED`, or `CONTRADICTED`. `PROVEN` means inspected/executed evidence supports the obligation without a found counterexample, not mathematical proof. Reject omissions, duplicates, and invented IDs.
8. Check each implementation choice's externally checkable premises. A premise
   that is unverified and could violate safety or a contract row when false
   becomes an `Unverified risk`, marks the coverage `UNVERIFIED` and blocks
   `PASS`.
9. Each Notable implementation choice has a concrete value or behavior, code
   evidence, intent fit (the preserved contract or boundary, not a guessed
   motive) and why it matters. One that changes a requirement contract or
   durable boundary becomes `Undecided behavior` instead.
10. Normalize Context and capability evidence under the artifact schema: compact
    standard may omit Container/Component and repeated fields; full mode follows
    Review Hiking; both keep every contract assignment and actual Code evidence.
11. Keep every finding's core evidence and contract links. [The native schema](artifact-schema.md)
    owns required fields and optional derived wording; derive presentation from
    the evidence. Optional wording never makes substantive evidence optional.

### Preserve proof coverage within the existing artifact

**Contract compliance:** preserve the verified comparison of every recorded
value, allowed set, transition, permission, mandatory field, ordering rule,
uniqueness rule, and unit against the actual code. Similar logic is not enough
when its value or rule differs. Keep each obligation's observable evidence in
the ledger before normalizing to source rows; the report must not summarize away a mismatch.

In each `D0`/`Rn` row, `requirement` and `implementation` name every clause,
condition and derived obligation; `evidence` connects them to enforcing paths,
test inputs, assertions, observed results, counterexamples and excluded-edge
basis, and holds quoted domain states such as `FAILED` and mutant failures;
`tests` lists only commands and their actual required outcomes, including
failed or unexecuted checks. Guarantees outside the extracted rows go under
their parent or `D0` with the source quote.

A parent row is `PROVEN` only when every clause and required verification is
supported; no average overrides one clause's gap. A temporary reproduction does
not repair a missing regression test, so that parent stays `UNVERIFIED`. Report
code-inspected and test-verified obligation counts against the full semantic
inventory alongside source-row counts, derived from the clause accounting
rather than from the validator accepting the shape, and explain gaps in the
same Hill.

Missing tests or ineffective assertions are `Test gap`; confirmed behavior
mismatches are `Spec violation`; unavailable execution or unfixed scope is
`UNVERIFIED`; missing policy follows the contract-decision route. Incomplete
evidence is reported as incomplete, not filled with a manufactured violation,
requirement or execution.

The synthesized verdict:

- `PASS`: there is no evidence-backed must-fix, every contract-coverage row is `PROVEN`, and the required targeted tests passed.
- `FIX_REQUIRED`: there is a finding requiring concrete follow-up in the code, the ADR, or the tests.
- `INCONCLUSIVE`: an important path could not be executed or the scope could not be fixed, so PASS/FIX cannot be judged honestly. Separately confirmed must-fix findings are retained.
- `BLOCK`: a fork in the decision itself, or a structural collapse, requires a human architectural decision before any individual code fix.
