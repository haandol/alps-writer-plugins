# Full implementation review

Step numbers refer to the [parent workflow](../SKILL.md). Read this module only
when that workflow selects it.

## 2. Build the review baseline without a post-implementation gate

Create `review-baseline.md` from:

- the current ADR and mapping summary
- the Decision, Decision Drivers, every numeric and non-numeric requirement row, explicit out-of-scope items, and recorded risk tolerance
- any decision-changing assumption recorded in Purpose (legacy Context) or a Decision Driver, including what must be reconsidered if it is false
- the intent bounding autonomous choices, using the sufficiency guidance; convention or test success alone does not establish intent fit
- the pre-implementation approval summary supplied by `/adr-impl`, when available
- a regeneration checklist marking where each contract is stated in the ADR
- the implementation-independent observable evidence recorded for each contract row
- the targeted test results already observed on the reviewed tree, one entry per test file with its command, pass/fail counts, the files it exercises and their `review-changes.mjs --fingerprint`, so each perspective can cite or reuse them instead of rerunning a suite whose log does not name its files
- the business context checked for the feature, so the perspectives do not query the model again

Reconcile the row list with the entire ADR, including Purpose and guarantees in
prose. Associate each independent clause with its parent contract; keep the
input/preconditions, observable result and pass/fail criterion explicit. A
missing policy or criterion is a contract issue, not a license to derive a new
policy from shipping code. Prior document-review PASS establishes reviewability,
not implementation completion.

Self-check the baseline against `authoring-rules.md` R18a/R19. A missing contract that can be recovered from the already approved ADR wording is corrected in the baseline. Concrete evidence that the ADR itself is incomplete, contradictory, or requires a new product choice is a blocking contract issue routed to ADR authoring before any code repair; it is not a reason to ask the routine three confirmation questions again. When `/adr-impl-review` is invoked standalone and no approval summary exists, record that limit and use the current ADR as the review baseline.

Before declaring an ADR-completeness gap, apply the same resolution ladder as `/adr-impl`: derive obligations already required by an explicit contract, reuse established project conventions, apply authoritative domain rules, and accept reversible low-risk defaults below ADR resolution. Attach a derived obligation to its parent `D0` or `Rn` coverage row rather than inventing a new contract ID. Keep a domain default as a Notable implementation choice. Only a gap with multiple domain-valid outcomes or protected product-policy impact becomes a blocking contract issue.

For every blocking contract issue, return one consolidated **Decision request** to the caller. Each item states the missing decision, a recommended option with its domain basis, two or three realistic alternatives, user/data/security/operational impact, and exact ADR contract wording. Do not merely say "ask the user" and do not interrupt once per gap.

## 3. Derive the two review perspectives independently

Give both perspectives, in common, **only the original ADR, complete
implementation scope, separate change scope, tests and their observed outputs, project rules, and
`review-baseline.md`.** Do not give either perspective `explanation.md` or the
other perspective's result. That is what keeps them from anchoring on an earlier
interpretation. The model may run them in parallel or sequentially and may use
zero, one, or several subagents.

Both perspectives can start as soon as these inputs are available. Share factual
test output from the reviewed tree; each perspective interprets the assertions
and counterexamples for its own question. Join the conclusions at synthesis.

### 3.1 The necessity review

Apply the `adr-impl-necessity-reviewer` role contract.

- The question: "is each review unit strictly necessary to achieve the ADR's goal?"
- Success condition: finding changes that can be removed or shrunk, with evidence.
- Forbidden: style preferences, a taste for future extensibility, unjustified "make it simpler", and filing **code that enforces a requirement the ADR records** — a number, a value set, a transition guard, a permission or a required field — as unnecessary.
- The core attempt: when a change scope exists, test each changed unit; for a
  standalone existing-implementation review, test each ADR-related
  implementation unit. Ask, "does the ADR and the approved review baseline still
  hold if this is deleted?"

### 3.2 The sufficiency review and tests

Apply the `adr-impl-sufficiency-reviewer` role contract. It owns the
value-by-value and item-by-item requirement comparisons, the enum split, the
hidden-premise inspection and the gap-resolution order; do not restate them in
the handoff.

- The question: "is there a counterexample that makes this implementation fail?"
- Success condition: accounting for every row of the ADR decision ledger, and reproducing omissions, boundaries, errors, races, and partial failures.
- **Complete every Hill's evidence before synthesis** — apply "Build the route"
  steps 7–8 and "Preserve review boundaries" of
  `${CLAUDE_PLUGIN_ROOT}/skills/adr-impl-review/references/review-hiking.md`;
  the visual plan belongs to the report stage. Independent Hills may run in
  parallel or batches; missing status, evidence, or test results prevent `PASS`
  regardless of order.
- Before checking documentation and tests, read
  `${CLAUDE_PLUGIN_ROOT}/references/implementation-evidence.md` completely and
  apply its completion and review classifications. Run the related targeted
  tests and any already-configured verification tooling it permits, reusing a
  baseline test entry under the role's reuse rule.
- Create temporary reproduction files only in the artifact directory, and never change repository files.

Choose the orchestration from current capability, risk, context size, latency,
and cost. Do not require a provider family, reasoning tier, fixed agent count,
or fixed parallelism. The observable requirement is that the two perspectives
are separately grounded and do not read each other's conclusions before
synthesis. Save their results as `necessity-review.md` and
`sufficiency-review.md`.
