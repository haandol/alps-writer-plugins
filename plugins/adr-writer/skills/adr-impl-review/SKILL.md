---
name: adr-impl-review
description: Check that the contract rows a change implements meet the ADR's observable criteria and report a short per-row result; on explicit request, run a deep risk-selected standard or full review with a domain-scoped standalone HTML Evidence Package that exposes contract gaps, test gaps, and excess scope. Report-only; never edits code or ADRs.
argument-hint: "[adr-path-or-category] [--base <ref>] [--deep] [--mode standard|full]"
---

# adr-impl-review

Give the implementation owner an evidence-backed completion verdict and the first unresolved repair or verification step. Only the implementation workflow promotes the ADR. Follow the [acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action).

Resolve the ADR path or category key with
`bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs --resolve <argument>`.
With no argument, offer the Accepted ADRs for selection.
Read `${CLAUDE_PLUGIN_ROOT}/references/execution-boundary.md` before running
tests or reproductions.

## Review scope

- **Deep review.** For an explicit deep review, `--deep`, `--mode standard|full`,
  counterexample search, necessity or sufficiency review, Review Hiking, or an
  Evidence Package, follow the [deep review workflow](references/deep-review.md).
  It selects the mode by risk and covers the whole ADR.
- **Completion check (default).** Run [the completion check](../../references/completion-check.md)
  report-only. Return the scoped row results, full-suite result and missing evidence.
  A request for HTML or a quiz alone uses this path. Give those same results to
  [report-writer](../report-writer/SKILL.md) for the requested format.
