# Full implementation review

Sections 2–3 of the [deep review workflow](./deep-review.md) for `full` mode. They write
`review-baseline.md`, `necessity-review.md` and `sufficiency-review.md` to the
artifact directory: one contract baseline, then two independently grounded
conclusions for synthesis.

## 2. Build the review baseline without a post-implementation gate

`review-baseline.md` holds:

- the current ADR and mapping summary
- the Decision, Decision Drivers, every numeric and non-numeric requirement row, explicit out-of-scope items, and recorded risk tolerance
- decision-changing assumptions in Purpose (legacy Context) or a Driver, with what must be reconsidered if one is false
- the intent bounding autonomous choices; convention or test success alone does not establish intent fit
- the pre-implementation approval summary from `/adr-impl`, when available
- a regeneration checklist marking where each contract is stated in the ADR
- the implementation-independent observable evidence for each contract row
- targeted test results already observed on the reviewed tree, one entry per test file with its command, pass/fail counts, exercised files and their `review-changes.mjs --fingerprint`, so perspectives can reuse them instead of rerunning a suite whose log does not name its files
- the business context checked for the feature, so the perspectives do not query the model again

Reconcile the rows with the whole ADR, attaching each clause to its parent with
its preconditions, observable result and pass/fail criterion. A missing policy
or criterion is a contract issue, because deriving it from shipping code lets
the code define its own spec. A prior document-review PASS shows reviewability,
not completion.

Self-check the baseline against `authoring-rules.md` R18a/R19, correcting what
the approved wording already implies. Evidence that the ADR is incomplete,
contradictory or needs a new product choice is a blocking contract issue routed
to ADR authoring before code repair, not a rerun of the routine confirmation.
A standalone review without an approval summary records that limit.

Before declaring an ADR-completeness gap, apply `/adr-impl`'s resolution ladder:
obligations an explicit contract implies, project conventions, authoritative
domain rules, then reversible low-risk defaults below ADR resolution. Derived
obligations attach to their `D0` or `Rn` row; domain defaults are Notable
implementation choices. Only a gap with several domain-valid outcomes or
protected product-policy impact blocks. Return blocking issues as one
consolidated **Decision request**: per item the missing decision, a recommended
option with its basis, two or three realistic alternatives, impact, and exact
ADR contract wording.

## 3. Derive the two review perspectives independently

Both perspectives receive the original ADR, complete implementation scope,
separate change scope, tests and observed outputs, project rules and
`review-baseline.md` — but not `explanation.md` or each other's results before
synthesis, so neither anchors on another interpretation. Factual test output
may be shared; each interprets it for its own question. Orchestration is chosen
from capability, risk, context size, latency and cost.

### 3.1 The necessity review

Apply the `adr-impl-necessity-reviewer` role contract. Question: "is each review
unit strictly necessary to achieve the ADR's goal?" — for each changed unit, or
each ADR-related unit in a standalone review, does the ADR and baseline still
hold if it is deleted? Success is removable or shrinkable changes with evidence.
Style preferences, extensibility taste, unjustified "make it simpler" and
**code that enforces a requirement the ADR records** (a number, value set,
transition guard, permission or required field) are not necessity findings.

### 3.2 The sufficiency review and tests

Apply the `adr-impl-sufficiency-reviewer` role contract, which owns the
value-by-value comparisons, enum split, hidden-premise inspection and
gap-resolution order. Question: "is there a counterexample that makes this
implementation fail?" Success is every decision-ledger row accounted for, with
omissions, boundaries, errors, races and partial failures reproduced.

Complete every Hill's evidence before synthesis under "Build the route" steps
7–8 and "Preserve review boundaries" in
`${CLAUDE_PLUGIN_ROOT}/skills/adr-impl-review/references/review-hiking.md`;
missing status, evidence or test results prevent `PASS`. Read
`${CLAUDE_PLUGIN_ROOT}/references/implementation-evidence.md` before checking
documentation and tests, run the targeted tests and configured tooling it
permits (reusing baseline entries under the role's rule), and keep temporary
reproduction files in the artifact directory.
