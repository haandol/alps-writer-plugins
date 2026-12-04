# Current-state reconstruction

Read this file completely in deep mode when an ADR body or mapping summary
contains evolution narration, replaced identifiers or values, migration steps,
comparison carriers, embedded changelog/history text, or duplicated descriptions
from different points in time.

The goal is an ADR and `.mapping.json` summary of direct current-state assertions,
so a reader never derives the result from replaced terms or intermediate steps
(`authoring-rules.md` "Final-state wording"). This is compression, not information
loss: adoption rationale, alternatives, domain rules, state transitions, fallback
and the complete requirement contract all survive.

## Evolution phrasing

Rewrite chronological narration — "it was X at first, then changed to Y", "added Z
in v2", "changed to B compared with the previous A", "as of 2024-…", "the
deprecated …" — as what holds now. Before deleting an old stage, classify it:

- **Major** — it replaces the adopted alternative, inverts a Decision Driver, or
  changes a requirement value, core algorithm, architecture or behavior. Harvest one
  line into the category's `decision-log.md`, newest first (create it from
  `decision-log.template.md` if absent), linking only the current ADR and keeping
  old ADR numbers out of the prose.
- **Minor** — it rephrases the boundary or corrects an implementation fact. Delete
  it; Git keeps the diff.

## Comparison carriers

State the final result instead of the contrast:

- "`LEGACY_EVENT`와 `CURRENT_EVENT`를 혼용하지 않고 `CURRENT_EVENT`만
  사용한다" becomes "이벤트 이름은 `CURRENT_EVENT`다."
- "타임아웃을 10초에서 30초로 변경한다" becomes "타임아웃은 30초다."

Drop "instead of", "rather than", "no longer", "without mixing", "기존 … 대신" and
similar carriers when the earlier term adds no current contract. Alternatives may
keep rejected choices, and `decision-log.md` a major old → new transition.
Negative wording that still constrains rebuilt code is a current requirement, not
narration: "PII never leaves the region" and "a cancelled order never moves to
shipping" stay.

## Consolidation

- Remove Changelog, History, Revision and Update paragraphs or sub-headings from
  the body; supersede/replace information stays as one line in Status and Related.
- Merge duplicated or contradictory descriptions into one statement following
  `references/reconciliation-boundary.md` and the shared
  `references/decision-reconciliation.md`; newer implementation alone cannot
  approve a contract change.
- Arrange the body in the standard order from `README.md`: Status, Purpose,
  Decision Drivers, Decision, alternatives, Consequences, Related.

## Rationale stays in the body

Keep the current Purpose and every applicable Decision Driver beside the choice and
its adoption rationale. A historical reason that still explains the current choice
stays in the body as a current statement, even when the log records its role in the
transition. Then read the body without the log: does Purpose explain the present
problem, do the Drivers discriminate the choice, and does Decision say what was
chosen and why? Restore supported rationale left only in the log; when sources do
not establish a reason, report the gap rather than inventing a driver or inferring
a motive from the implementation.
