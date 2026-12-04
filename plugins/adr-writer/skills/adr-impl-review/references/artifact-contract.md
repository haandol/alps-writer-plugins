# Implementation review artifact contract

The delivery spine, read completely once evidence is synthesized and the verdict
is known. It turns verified results into `implementation-review.md`,
`findings.json` and a validated, non-empty `adr-impl-review-report.html`, opens
the report once and gives the completion response, adding no new conclusions.
Load a child only for its operation:

- **Writing or repairing native artifacts:** read [artifact schema](artifact-schema.md);
  the [worked JSON example](artifact-example.md) only when an example helps.
- **Quiz:** read [quiz artifacts](quiz-artifact.md). The quiz is required; the
  [common comprehension workflow](../../report-writer/references/comprehension.md)
  owns its content. Only a user's explicit exclusion replaces it with
  `comprehensionCheck.excluded`, and then no quiz section is written.
- **Repair guide:** read [repair guidance](repair-guide.md) only for `FIX_REQUIRED`,
  `BLOCK`, or requested detailed repair guidance.
- **Explicit interactive request:** read [interactive check](interactive-check.md)
  only when the user asks to run it; a quiz or a gate alone does not authorize
  conversational grading.

## 1. Prepare the evidence package

Apply the `adr-impl-review-report-writer` role contract by whatever execution
path, reading `${CLAUDE_PLUGIN_ROOT}/agents/adr-impl-review-report-writer.md` in
every case. Supply the original ADR, both scopes, `review-baseline.md` when full
mode produced one, any explanation and necessity/sufficiency artifacts,
normalized Notable implementation choices, and verified findings and test
results. Save exactly `implementation-review.md` and `findings.json`; tooling
reads those names, so `final-review.md`, `review.md` or `explanation.md` cannot
stand in for them.

Read `${CLAUDE_PLUGIN_ROOT}/references/review-report-writing.md` completely and
apply `${CLAUDE_PLUGIN_ROOT}/skills/report-writer/SKILL.md`. On the compact route,
`adr-impl-review-article.mjs` composes the page, so report-writer's template
copy and `report-document.md` are unnecessary while its reading-path,
writing-style, comprehension and editorial rules still apply. Order the page
prose first, evidence second: Purpose and Context, the native `At a glance` core
answer, an Overview connecting the capabilities, then behavior, findings and
evidence. Native sections are complete audit inputs, not an outline; keep all
`contractCoverage`, `implementationChoices`, findings, code/test proof, source
identifiers, clause-level gaps, verification limits, Markdown anchors and
selected controls.

Build the optional related-ADR comparison under the schema's bounded reads, and
follow [visualization](visualization.md) for diagrams. Figures never gate
delivery.

## 2. Materialize, validate, compose, and open

A compact report — standard or full, with quiz questions that name their
sections or an excluded quiz, and no diagram or human-decision control —
renders directly:

```bash
bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-impl-review-materialize.mjs <artifact-dir>
bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-impl-review-article.mjs <artifact-dir>/findings.json <artifact-dir>/adr-impl-review-report.html
bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-impl-review-open.mjs <artifact-dir>/adr-impl-review-report.html
```

The article command validates before writing but does not review the prose.
With diagrams or decision controls, keep them and the quiz on the composition
path:

```bash
bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-impl-review-materialize.mjs <artifact-dir>
bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-impl-review-validate.mjs <artifact-dir>
bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-impl-review-report.mjs <findings.json> --out <artifact-dir>/adr-impl-review-audit.html
# Apply report-writer to compose and check the final adr-impl-review-report.html
# from the validated audit inputs, preserving all required interactions.
bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-impl-review-open.mjs <artifact-dir>/adr-impl-review-report.html
```

The review is complete only when materialization and validation exit 0 and the
HTML is non-empty. On failure, fill what the tools name — notably `perspective`,
`code`, `evidence`, `test` and `testResult` for every finding, with
`NOT RUN — <reason>` for a test that could not run — and re-run.

Before the final check, inspect the materialized Markdown and generated HTML
narrative with the common owner's semantic and static checks, removing
paraphrases that add nothing while keeping exact contracts, distinct conditions,
examples, code evidence and independently readable Hills; after prose changes,
materialize, validate and render again. Browser and viewport QA run only on
request; opening is not visual verification.

Then run `adr-impl-review-open.mjs` once, honoring explicit no-open or browser
overrides from report-writer, even when the environment looks headless. It
prints `OPENED <path>` or `NOT_OPENED <path> — <reason>`; a `NOT_OPENED` valid
artifact is still a valid review, reported with the reason and exact path.

## 3. Completion response

The ordinary main-session completion response contains the verdict, key
impact/action/risk, applied fixes, tests, lifecycle result, and the HTML path
with its `OPENED` or `NOT_OPENED` result. Quiz questions, answers, feedback and
grading evidence stay in the artifacts. Contract coverage and Notable
implementation choices are read-only context, so a pre-promotion `/adr-impl`
run asks for no `apply / skip / defer` ruling on `PROVEN` rows, choices or
ordinary repairs — the caller owns remediation — and the HTML shows ruling
controls and feedback export only when a finding needs human judgment.

Only an explicitly requested interactive check may grade answers or call the PR
comprehension-ready; a local HTML self-check may only reveal stored criteria.
Do not automatically begin the comprehension check after the report or
lifecycle result. Unverified readiness does not block publishing by default; an
explicitly selected user/team quiz gate is reported as a publishing condition.
Publishing permission and repository checks remain required either way.
