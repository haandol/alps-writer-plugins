# Implementation evidence contract

Read this when implementing, refactoring or reviewing code an ADR governs. It
sets the floor for documentation, tests and evidence accounting where project
conventions and established sibling style are silent; a stricter convention
wins.

## Documentation at meaningful boundaries

Document public interfaces; material contract, state, permission and failure
boundaries, including contract-relevant ordering and fallback; and nonobvious
rationale. Use the language-native doc form (docstring, JSDoc and the like) to
explain why the boundary exists and how its
contract-relevant behavior works, at whatever length that takes; restating the
name or signature does not count. Ordinary internal
functions rely on clear names, types and tests unless project rules ask for
more.

Use the ADR's domain and contract vocabulary so search finds the
implementation, but keep the ADR itself out of code: no ADR number, path, link,
`ADR` source label or “the ADR requires” wording in comments or docstrings.

## Inline comments and executable explanation

Keep ordinary inline comments to about three lines; when a longer block
enumerates behavior, move those cases into tests and keep the comment's why. A comment recording an external constraint, platform quirk, upstream
guarantee or trap the code cannot express may stay long.

## Ideal and relevant edge tests

Every implemented ADR behavior has at least one ideal-case automated test and a
test for every edge case relevant to its contract: requirement boundaries, empty
or invalid input, forbidden transitions, failure and fallback, duplicates,
reordering, concurrency, partial failure and restart, as they apply. Name each
test for the behavior it proves and keep unrelated behaviors apart.

Before selecting or executing validation, read and apply
`${CLAUDE_PLUGIN_ROOT}/references/outcome-evaluation.md` for case, evidence,
aggregation and repair rules. Before running any test, evaluation or
reproduction, read and apply `${CLAUDE_PLUGIN_ROOT}/references/execution-boundary.md`.

If the repository has no automated path, add the smallest local,
dependency-free one; a new dependency, broad harness or destructive expansion
needs a scope decision. A manual check is not completion evidence.

### Account for the obligation, not the test name

Use the rows selected for this change by the [completion check](completion-check.md).
A deep review covers the whole ADR. Within the selected scope, identify every clause and derived obligation from
the ADR's intent, outcome and guarantees, including those stated outside the
requirement list; a test name or mechanically extracted row does not establish
coverage. Keep this accounting
disposable.

For each obligation, connect input and starting state, observable result and
pass/fail criterion to the enforcing code path and to the test's actual setup,
assertions, mocks and skipped branches, including before/after state (an error
response does not show that nothing was written). Derive expected results from
the contract, not current output. Ask whether a contract-breaking implementation
could still pass, including through interacting obligations, bypass entry
points and shared state. In a deep review, confirm concrete counterexamples
with existing tools or a non-destructive reproduction when feasible, without
new mutation tooling or exhaustive enumeration. Keep review reproductions in
the review artifact directory and leave product code and existing tests
untouched during review. Record each
considered edge category's cases or a grounded exclusion. A mock proves only the
behavior exercised through it, not the provider guarantee or omitted entry path
it assumes.

Keep partial evidence visible:

- A compound source row is `PROVEN` only when every clause and derived
  obligation is accounted for.
- A review reproduction can expose current behavior but does not replace a
  missing required regression test; until that gap closes, the parent stays
  `UNVERIFIED` for completion, with code-supported behavior reported separately.
- Report code inspection and test verification as separate coverage axes over
  all in-scope obligations, counting a repeated guarantee once while
  keeping every source-row link.
- Test counts, line/branch coverage and average scores cannot discharge a
  missing required obligation.

### Only when values live in a data document

When an obligation's values live in a data document an ADR links, compare its
rows with the implementation's values using
`bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-data-compare.mjs --expected <data-doc> --actual <values>`,
under `outcome-evaluation.md`'s structured-source rule; it adds no obligation
and changes no count. Implementation code never reads the data document; it
holds its own copy of the values.

## Review classification

- `Best practice` weighted `now`, preventing `PASS`: missing or inadequate
  documentation at a required boundary or under project conventions, or an ADR
  reference in code. Name the missing contract or rationale.
- `Test gap`, preventing `PASS`: a missing ideal case, relevant edge case or
  adequate assertion. It does not imply a code violation.
- `Spec violation`: an observed contract violation.
- `UNVERIFIED`: an obligation whose adequate test is unavailable solely because
  of environment, access or unresolved scope; the review is `INCONCLUSIVE` when
  that prevents judgment. Recover the verification path within authorization,
  rerun it, and keep confirmed findings.
- Decision-neutral `Refactor` candidate: a fully tested long inline behavior
  comment, a test name that does not state its behavior, or one test covering
  unrelated behaviors.
- Run existing property, mutation, static or security tooling only against the
  target invariants. Do not install new tools during review.
