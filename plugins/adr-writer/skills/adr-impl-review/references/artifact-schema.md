# Native implementation review artifacts

The serialization contract for `findings.json` and `implementation-review.md`,
read when writing them after evidence synthesis or repairing validation errors.
The materializer, validator and renderers parse these names, so fields, anchors
and literal strings stay exactly as written. Verdicts and clause coverage belong
to [evidence synthesis](evidence-synthesis.md), Code evidence kinds and Hill
boundaries to [Review Hiking](review-hiking.md); the
[worked example](artifact-example.md) is optional.

## Compact standard presentation

For either mode, obtain the ordered `contractId` and exact `adrBasis` fields
once with `bun "${CLAUDE_PLUGIN_ROOT}/scripts/adr-impl-review-validate.mjs" --contract-rows <adr-path>`.
Use that output, or leave `adrBasis` empty for the materializer to fill; a
written one is compared exactly. The reviewer supplies meaning, implementation,
observations, tests and verdict, and final validation re-checks every row
against the current ADR.

In `standard`, Context may be `{ "summary": "<intent, preconditions, contract, scope and risk>" }`.
Each Hill needs `id`, a behavior-specific `title`, `claim`, `contractIds` and
nonempty direct `codeEvidence` (the same kind/location/content/explanation/tests
fields used by a Component). Container, Components, slice metadata and
workedExample/counterexample/assessment are optional; counterexample execution
still belongs to contract coverage. Supplied detailed fields are validated and
kept, and full mode uses the detailed schema below.

Both modes reject missing/duplicate contract assignments, missing code/test
evidence, or PASS with an unproven row, and a changed scope needs an actual
diff. Compact standard may omit unused comparison and diagram metadata; selected
diagrams and comparisons keep their checks. For a compact standard report with
a placed or explicitly excluded quiz and no diagrams or human-decision controls,
`adr-impl-review-article.mjs <findings.json> <report.html>` validates the native
artifacts and creates the final shared-report HTML directly; richer hierarchies
and selected interactions take the composition path.

## Narrative source and generated sections

The source starts with `# ADR implementation review`. Keep these required
anchors in order: `## At a glance`, `## Review mode`, `## Scope`, `## Context`,
the Hill headings, `## Findings`, `## ADR contract coverage`,
`## Notable implementation choices`, `## Tests`, `## Residual risks`.
`## Comprehension check` follows only when included. Write the selected mode,
complete and change scopes, actual test results and residual risks under their
anchors. Each Hill's heading exactly matches its title and includes its review
question before the generated blocks documented below.

Under `## Findings`, keep `<!-- generated review diagnostics from findings.json -->`
for the materializer, followed by the verified findings (or `None.`). Diagnostics
are required even for a finding-free report; they do not replace findings.

For `FIX_REQUIRED` or `BLOCK`, give findings native level-three anchors such as
`### F1. <finding summary>`. The validator counts headings matching
`^### F\d+\.\s+` and requires at least one per entry in `findings` (an ordinary
`### <summary>` does not count; numbers need not be sequential or match JSON
IDs). These verdicts also require `## Repair guide` and the literal labels
`Files and symbols to change:`, `Scope not to touch:`, `Completion criteria:`,
and `Needs confirmation:`; [repair guidance](repair-guide.md) owns the content.
`PASS` and `INCONCLUSIVE` skip this check, even with a requested repair guide.

Under `At a glance` (displayed as Abstract), `ADR contract coverage`, `Notable implementation
choices`, and (only when included) `Comprehension check`, write only:

```html
<!-- generated from findings.json -->
```

The report is the narrative source. The deterministic materializer writes the
Context, Container, Component, Code, each Hill's contract evidence cards, and
the global coverage summary from `findings.json`.

Order the page prose first, evidence second. Context and each implementation
section are connected paragraphs: trigger, important action and branch, system
response, observable result, verification. The validation section says which
test covered which behavior and what it observed; results and limitations cover
contract gaps, test gaps, excess scope, residual risk and future work.
Structured fields stay complete in JSON and collapsed evidence.

`relatedAdrComparisons` is always an array of zero to two entries, each with
`adr`, `title`, `similarity`, `difference`, `reviewImpact`, and `evidence`. A
candidate shares the target's architectural question, requirement contract,
state/failure rule or durable boundary — keyword, technology or call similarity
is not enough — and appears as one short paragraph in the related-context prose,
not a table, card or approval item. An empty array needs a non-empty
`relatedAdrComparisonOmissionReason`. Narrow candidates from the loaded mapping
summaries and dependency/Related links and read at most two bodies, closest
first.

## Diagram and evidence fields

When diagrams are selected or need repair, read
[native diagram fields](artifact-diagrams.md) for `diagramRequirements`, each
Hill's `diagramIds` and figure checks.

Findings render after the narrative, grouped as `fix`, `decide`, `verify`, and
`note` tasks in synthesis order. Each has a `contractIds` array linking it to
the affected coverage rows, empty only for a genuinely decision-neutral item.

Every finding has two layers. The model provides non-empty `category`,
`perspective`, `summary`, `confidence`, `code`, `evidence`, `test`, and
`testResult`, and a `contractIds` array, with an applicable ADR quote and a
concrete fix or route in the core evidence. `perspective` is `necessity`,
`sufficiency`, or `both`; standard mode findings use only `sufficiency`.
`confidence` is `high`, `medium`, or `low`.
`whyItMatters`, `expectedBehavior`, `observedBehavior`, `requestedChange`,
`editTargets`, and `completionCriteria` are optional precision fields; when
absent, the renderer derives concise defaults from core evidence and linked
contract requirements. Supply them when the evidence cannot yield a concrete
action, target, expected behavior or verification condition, and keep an
explicit clarification request when evidence is insufficient. Current `FAIL` or
`NOT RUN` results are evidence, not completion criteria; explicit criteria and
domain states such as `FAILED` stay exact. The technical layer (category,
confidence, perspective, ADR quote, code fragment, evidence, test command,
result) is collapsed beneath the default action layer.

Keep ADR contract coverage in structured JSON with `Contract ID`, `Requirement`,
`Status`, `ADR basis`, `How the implementation meets it`, `Evidence`, and
`Tests`. Their JSON keys are `contractId`, `requirement`, `status`, `adrBasis`,
`implementation`, `evidence`, and `tests`, all non-empty strings. `status` is
`PROVEN`, `VIOLATED`, `UNVERIFIED`, or `CONTRADICTED`.
Keep one row per distinct source row in recognizable ADR wording, with each
obligation's evidence separate. `reviewHike.hills[].contractIds` assigns every
row to exactly one Hill. The materializer writes the full row inside that Hill
and only contract id, status, Hill and requirement in the global summary; the
other fields stay in JSON and collapsed technical evidence, not seven visible
columns.

Context, Container, Component and Code are report zoom levels: Context holds
intent, preconditions, core contracts and scope/risk; each Hill is the
Container zoom (responsibility, interactions, outcome); Components hold
implementation and verification; collapsed Code evidence holds focused `diff`
or `excerpt` content, location, explanation and tests, with at least one `diff`
for a non-empty change scope.

Keep Notable implementation choices in structured JSON with `Selected value or
behavior`, `Code evidence`, `Why it fits the ADR intent`, and `Why it matters`.
Their JSON keys are `choice`, `evidence`, `intentFit`, and `whyItMatters`, all
non-empty strings.
The materializer writes them as a read-only four-column table. They sit below
ADR resolution; one that would alter the contract or a durable boundary is an
`Undecided behavior` finding instead.

The HTML is one responsive page with a table of contents, rendering Markdown,
code blocks and supported Mermaid (unsupported syntax keeps a warning and source
fallback). Each Hill leads with its flow title and aggregate status. Evidence
for non-`PROVEN` Hills and rows opens by default; `PROVEN` evidence, scope,
metrics and Notable implementation choices stay collapsed. The report language
sets `lang` and interface labels. Ruling controls and feedback export appear only for `Decision
changed in code`, admitted `Undecided behavior`, material `Unverified risk`, and
`Contradiction`.

## Required fields and validation

`title` is an optional headline; without it the renderer uses the reviewed
document's heading or the localized review label, not the file path. The
following top-level fields are mandatory in both modes, including `PASS` with
zero findings or zero choices. Empty arrays are allowed only as stated.

### Required top-level fields

| Field                   | Shape and meaning                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| `language`              | Non-empty report-language string.                                                                          |
| `reviewMode`            | `standard` or `full`.                                                                                      |
| `adr`                   | Non-empty path to the reviewed ADR, readable by the validator.                                             |
| `verdict`               | `PASS`, `FIX_REQUIRED`, `INCONCLUSIVE`, or `BLOCK`, as synthesized.                                        |
| `report`                | Path resolving to this artifact directory's `implementation-review.md`; that relative filename is valid.   |
| `scope`                 | Array of non-empty strings identifying the complete implementation scope; non-empty for `PASS`.            |
| `changeScope`           | Array of non-empty strings identifying the separate change scope; empty when no code changed.              |
| `atAGlance`             | Object with non-empty `impact`, `action`, and `risk`; use `None` only for an axis checked and found empty. |
| `relatedAdrComparisons` | Array of zero to two comparisons under the contract above.                                                 |
| `diagramRequirements`   | Array of selected diagram records; empty only with each Hill's local omission metadata.                    |
| `reviewHike`            | Context and non-empty Hills under the nested contract below.                                               |
| `reviewDiagnostics`     | Object with all three diagnostic entries defined below.                                                    |
| `contractCoverage`      | Non-empty array of the seven-field coverage rows; `D0` always represents the ADR Decision.                 |
| `implementationChoices` | Array of four-field choice records; empty when no notable choices were found.                              |
| `findings`              | Array of evidence-complete findings; empty when none were found.                                           |
| `comprehensionCheck`    | [Quiz or explicit exclusion](quiz-artifact.md).                                                            |

`relatedAdrComparisonOmissionReason` is conditionally required when comparisons
are empty and must be omitted when comparisons exist. [Quiz artifacts](quiz-artifact.md)
own the quiz schema; the `excluded` form applies only when the user explicitly
excluded the quiz for this review.

### Required diagnostics

`reviewDiagnostics` contains `contractCompleteness`, `testSufficiency`, and
`necessity`, each an object with `status`, `assessment`, and `evidence`.
`status` is exactly `CLEAR`, `ISSUE`, or `UNVERIFIED`; `assessment` and `evidence`
are non-empty strings describing the selected mode's actual assessment and
limits (standard mode reports that no independent necessity review ran). They
are distinct from row statuses and the verdict.

### Contract source and nested evidence

Contract IDs and bases come from `--contract-rows`: `R1..Rn` are the top-level
bullets and table data rows under the canonical Requirement contract in source
order. Set `D0.adrBasis` to the literal `Decision`. A hand-written basis keeps a
bullet verbatim; a table row's trimmed cells are joined
with the literal separator `" | "` (one space on each side of the pipe),
excluding the header and separator.
Retain both the obligation and its observable evidence.

Evidence synthesis's clause accounting lives in these fields: every clause and
guarantee sits under its parent or `D0`, with code paths, test
inputs/assertions/results, edge applicability and limits in the row's evidence
and tests, and the explanation reports code-inspected and test-verified counts
against the full inventory. A valid schema does not show an assertion detects a
violation; that is judged before materialization.

Each `diagramRequirements` entry has a sequential `V1..Vn` id, one review
question, a supported Mermaid type, an owning section, selection reason, and
grounded evidence. An empty list is valid only when every Hill has empty
`diagramIds` and its own concrete `diagramOmissionReason`.

`explanation` is optional. When present it points to a temporary
`explanation.md` whose structure the validator checks; the final
`implementation-review.md` remains responsible for the complete human-facing
narrative.

`reviewHike.context` contains non-empty `intent`, `preconditions`, `contracts`,
and `scopeAndRisk` fields. `reviewHike.hills` is non-empty.
Hill ids are sequential `H1..Hn`; titles are unique and match the corresponding
Markdown `##` headings exactly. Every Hill has one allowed `sliceType`
(`user-flow`, `logical-capability`, or `bounded-context`), one non-empty
`sliceName`, one non-empty `reviewQuestion`, and non-empty `claim`,
`workedExample`, `counterexample`, and `assessment`. Every Hill also has a
`container` with non-empty `responsibility`, `interactions`, and `outcome`,
one or more sequential Components, and one or more contract ids.
Every Component has `id`, non-empty `name`, `responsibility`, `implementation`,
`verification`, and a non-empty `codeEvidence` array. Component ids are sequential
`C1..Cn`, restarting within each Hill. Every Code evidence item
has non-empty `kind`, `location`, `content`, `explanation`, and `tests`;
`content` contains actual code without fenced-code delimiters. A `diff` contains
at least one added or removed line.
Code evidence kinds are `diff` or `excerpt`; a non-empty change scope requires
at least one `diff`. Across all Hills, every `contractCoverage.contractId` appears
exactly once. Hill boundaries follow behavior, not technical layers, file
groups, modules or review lifecycle phases. `Context` contains
`<!-- generated review context from findings.json -->` and any assigned overall component diagram; each Hill contains
`<!-- generated container zoom from findings.json -->`,
`<!-- generated component zoom from findings.json -->`, and
`<!-- generated hill evidence from findings.json -->` before materialization.

`metrics` and expanded action wording are optional derived views, validated when
supplied and otherwise computed by tooling.

The artifact validator reads the ADR, derives `D0/R1..Rn`, rejects missing or
duplicate IDs, validates an optional explanation artifact when supplied, rejects
missing or reordered report/check sections, rejects
a missing or inconsistent Hill assignment, rejects invalid question counts or exposed answer criteria,
and rejects `PASS` when tests were not executed, a coverage row is not `PROVEN`,
an unverified risk remains, or a blocking finding remains. Count the raw findings each independent
perspective produced before deduplication and count distinct test or reproduction
commands actually executed; the materializer sets `unverifiedRiskCount` from the
synthesized findings, `completedAt` when absent, and `elapsedSeconds`.
In standard mode the necessity count is zero by definition.

Allowed categories:

- Necessity: `Unnecessary change`, `Simpler alternative`
- Sufficiency: `Spec violation`, `Decision changed in code`, `Undecided behavior`, `Impl-fact mismatch`, `Test gap`
- Shared quality: `Best practice`, `Refactor`
- Verification state: `Unverified risk`, `Contradiction`

The validator checks serialization and declared states — PASS requires CLEAR
contract-completeness and test-sufficiency diagnostics — but infers nothing from
prose, so the reviewer establishes those states from actual code, assertions and
execution; a structurally valid self-declaration is not evidence.
