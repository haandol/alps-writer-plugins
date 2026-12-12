# Structured report document

HTML is the default delivery format unless the user requests otherwise. Every
HTML or Markdown report is produced from [the report template](../templates/report.json)
through the included renderer, so all reports share one page shell, stylesheet
and fixed reading order. Do not hand-write the HTML shell, replace the stylesheet
or reorder the fixed regions. The renderer checks hierarchy, source coverage and
unfilled `{{...}}` placeholders; it does not perform editorial judgment. Complete
the semantic review in `editorial-review.md` before calling the report complete.

Use a copy of the template for the structured report. Replace its placeholders
with the report content, delete unused optional objects and add sections or
children with the same node shape. Check the [reading path](reading-path.md)
in the finished report.
Revising a report that was not produced from the template rebuilds it through
the template unless the user asks to keep its existing design.

Run from any project with explicit input and output paths. For a review, use
the run directory prepared through [review artifact storage](review-artifacts.md)
for both the source document and rendered output:

```sh
bun <skill-directory>/scripts/render-report.mjs <run-directory>/report.json --new-report --out <run-directory>/report.html
bun <skill-directory>/scripts/render-report.mjs <run-directory>/report.json --new-report --out <run-directory>/report.md --format markdown
```

New and recomposed reports use `--new-report` to check the complete opening.
When reproducing a legacy report as saved, omit the flag to preserve its
original fields. The CLI defaults to HTML and never opens a browser itself. After verification,
follow [final delivery](format-and-layout.md#final-delivery).

## Document fields

- `title`, `language` (`en` or `ko`), `purpose`, `background`, and `summary`.
  Newly authored reports put the intended reading outcome in `purpose`:
  what this report should enable the reader to understand, distinguish, decide,
  explain or do. Put the confirmed problem, situation and request trigger in
  `background`, including relevant scope and priorities. Each is one or more paragraphs.
  A request recap or product aspiration alone is insufficient; apply the
  [opening meaning checks](editorial-review.md#check-the-openings-intended-use).
  Put the answer, implication, and material limitations
  in `summary` (one or more paragraphs). The renderer presents `purpose` under
  "Purpose" ("목표"), then `background` under a separate "Context" ("배경")
  heading, followed by the answer in its own area before navigation.
  An optional `summaryTitle` supplies an
  authored answer heading; no default title is imposed. Keep `summary` free of
  implementation identifiers; see the [level budget](reading-path.md#allocate-detail-by-level). Do not repeat headings
  as paragraph labels or invent missing context. Legacy inputs may omit
  `purpose` or `background`: existing text remains intact without being split,
  moved between fields or supplemented by a guessed meaning. Omitted fields
  produce no empty sections. These presentation fields do not alter a caller's
  original audit schema or store approval state.
- `overview`: the fixed Overview region ("전체 그림"/"Overview") after the
  answer. `paragraphs` (one or more) explain how the parts the sections open
  connect to produce the answer; an optional `diagram` uses the node diagram
  fields below. The renderer follows it with a reading map listing each
  top-level section with its `preview`, so give every top-level section a
  preview that states the question it answers. New reports always include
  `overview`; legacy inputs without it keep a plain section link bar. Its anchor
  is `#overview`, so no node may use that identifier.
- `sections`: one to four domain nodes. Each has `id`, `title`, `domain`, `scope`,
  optional `preview`, optional `paragraphs`, optional `children`, optional `diagram`, and optional
  `evidence` and `expanded`. A first-level child starts open unless `expanded`
  is `false`; use `false` only for an explicitly requested collapsed view. A
  child at the second level or deeper starts collapsed unless `expanded` is
  `true`; set `true` only when the conclusion cannot be understood without it.
  Required visible findings stay open. Evidence uses its separate item-level
  `expanded` flag below; printing always includes the explanatory subsections.
  Each parent has at most four child explanation nodes. Supporting evidence
  and quizzes are counted separately, so adding a source or question does not
  force another explanation level. Paragraph groups have no numeric limit; use semantic breaks without
  inventing child nodes to accommodate paragraphs.
  Authors choose node titles and organization for the subject and reader's
  questions; there is no prescribed set of body section names. Preserve the
  owning workflow's mandatory content without adding empty template sections.
  Node identifiers are unique across the document and retained as anchors in
  HTML and Markdown. Report-local fragment links must name an existing node.
- `requiredEvidenceIds`: the report's complete evidence-ID inventory, preserving
  every identifier required by the caller. Include IDs for any additional source
  items the report cites. Every listed ID must occur in exactly one node's
  `evidence`, and every evidence item's ID must be listed. If the caller supplies
  no IDs, assign IDs to the actual sources you use and list them here; do not
  leave `[]` while adding evidence items below. Use `[]` only when the report has
  no evidence items and the caller has no required IDs. Do not drop required
  evidence or invent source content to make the sets match.
- `review`: `status` is `reviewed` or `draft`; describe the actual `basis` and
  unresolved `limitations`. These are temporary report metadata, never approval
  state or a claim of independent human review.

Follow [explanation design](explanation-design.md) for domain scope, intent and
meaningful descent. A node's `paragraphs` (and `overview.paragraphs`) is the
section body in reading order. Each entry is either plain text, with blank lines
for semantic breaks, or one presentation block you choose for that passage:

- `{"table": {"caption"?, "headers": [...], "rows": [[...], ...]}}` with one
  text cell per header in every row;
- `{"list": {"ordered"?: true, "items": [...]}}`;
- `{"code": {"language"?, "text"}}` for exact literal text.

Choose blocks by what helps the reader ([writing style](writing-style.md#choose-the-form-and-visualize-where-it-helps));
a node's `diagram` holds its figure. Blocks render in HTML and Markdown, and
their rows and items do not count toward the four-child limit. Plain text must
not imitate headings or bullet lists; use child nodes and list blocks instead.
No intent registry or depth fields are needed.

Use `preview` for a short statement of what a branch adds. HTML
shows it with the title even if the reader collapses the branch; older nodes fall back to their existing
`scope`. Markdown includes it below the title. Do not duplicate a whole paragraph
or hide a material limitation only in the preview. Substantive parents explain
their children's relationship; structural validity alone cannot verify this,
and simple source lists need no artificial summary.

An evidence item has `id`, `label`, `source`, optional `excerpt`, optional `kind`, and optional
boolean `expanded`. `kind` accepts only `excerpt` (the default) and `diff`; omit it
or use `excerpt` for ordinary sources.
Evidence defaults to collapsed. Set `expanded: true` when the
reader needs that item to understand the result, limitation, or next action, or
explicitly requests it open. Its enclosing group also opens, while sibling items
remain collapsed unless independently marked. Printing includes marked evidence
even if the reader later collapses it; other evidence is included only when both
the item and its group are open. Do not use requiredEvidenceIds as an expansion
list, and keep conclusion-changing facts in the body as well.
Use a local path, fragment, or HTTP(S) source. Full originals may remain in
companion files. Empty evidence is permitted only when the caller has no
required evidence identifiers; do not invent sources.
Keep section descriptions and line information in `label` or the excerpt;
`source` is an actual resolvable target relative to the delivered report, or an
absolute path/URL. A label such as `source.md (Section 1)` is not a file path.
Sources appear in an evidence group after the owning explanation and its quiz.
There is no source-count quota; preserve every required source and group by the
claim it supports rather than inventing explanation nodes to fit a count.

## Figures, code diffs and comprehension support

Read the relevant module only when authoring or checking that content:

- **Figures:** [diagrams](diagrams.md#structured-renderer) owns the `diagram`
  fields, syntax validation and honest rendering status. Omission is valid.
- **Code diffs:** [code evidence](code-evidence.md#diff-data-example) owns
  `kind: "diff"`, complete patch hunks and their presentation.
- **Quizzes:** [comprehension support](comprehension.md#structured-quiz-data)
  owns `comprehensionCheck`, question rules and staged disclosure. In an HTML report include the effective
  `readerLevel` and its permitted question count, or the user's explicit exclusion for this report;
  a report delivered only as Markdown or plain text omits `comprehensionCheck`.

## Compatibility with specialized reports

Keep the caller's findings, coverage identifiers, tests, lifecycle verdict, raw
files and required interactions intact. If its renderer cannot express the
hierarchy, retain its output as audit input and compose the human view here.
Use existing fields and content modules without changing a caller's native audit
schema or conflating code verdict with comprehension readiness.

## Example

Start from [the report template](../templates/report.json).
[The report with a quiz](examples/report-with-quiz.json) is an optional filled
example to open only when a template field stays unclear; replace its facts, review status, source path and question with the
actual report content and verification.
