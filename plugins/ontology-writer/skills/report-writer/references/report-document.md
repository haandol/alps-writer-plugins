# Structured report document

Every HTML or Markdown report is produced from [the report template](../templates/report.json)
through the included renderer. Do not hand-write the HTML shell, replace the
stylesheet or reorder the fixed regions. The renderer checks hierarchy, source
coverage and unfilled `{{...}}` placeholders; it does not perform editorial judgment.

Use a copy of the template. Replace its placeholders with the report content,
delete unused optional objects and add sections or children with the same node
shape. Revising a report that was not produced from the template rebuilds it
through the template unless the user asks to keep its existing design.

Run from any project with explicit input and output paths. For a review, use
the run directory prepared through [review artifact storage](review-artifacts.md)
for both the source document and rendered output:

```sh
bun <skill-directory>/scripts/render-report.mjs <run-directory>/report.json --new-report --out <run-directory>/report.html
bun <skill-directory>/scripts/render-report.mjs <run-directory>/report.json --new-report --out <run-directory>/report.md --format markdown
```

New and recomposed reports use `--new-report` to check the complete opening.
When reproducing a legacy report as saved, omit the flag to preserve its
original fields. The CLI defaults to HTML and never opens a browser itself; after
verification, follow [final delivery](format-and-layout.md#final-delivery).

## Document fields

- `title`, `language` (`en` or `ko`), `purpose`, `background`, and `summary`:
  one or more paragraphs each for the Purpose, Context and core answer described
  in [explanation design](explanation-design.md#establish-the-readers-question);
  the renderer supplies their headings. An optional `summaryTitle` supplies an
  authored answer heading. Keep `summary` free of implementation identifiers
  ([level budget](reading-path.md#allocate-detail-by-level)). Legacy inputs may
  omit `purpose` or `background`: keep existing text intact without splitting,
  moving or supplementing it. These fields do not alter a caller's audit schema
  or store approval state.
- `overview`: the fixed Overview region ("전체 그림"/"Overview") after the
  answer. `paragraphs` (one or more) explain how the parts the sections open
  connect to produce the answer; an optional `diagram` uses the node diagram
  fields below. The renderer follows it with a reading map of the top-level
  sections, so give every top-level section a `preview` that states the
  question it answers. New reports always include `overview`. Its anchor is
  `#overview`, so no node may use that identifier.
- `sections`: one or more domain nodes. Each has `id`, `title`, `domain`, `scope`,
  optional `preview`, optional `paragraphs`, optional `children`, optional `diagram`, and optional
  `evidence` and `expanded`. A first-level child starts open unless `expanded`
  is `false`; use `false` only for an explicitly requested collapsed view. A
  child at the second level or deeper starts collapsed unless `expanded` is
  `true`; set `true` only when the conclusion cannot be understood without it.
  Required visible findings stay open. Use as many peer sections or children as
  their distinct responsibilities need; attach evidence and optional questions to
  their owning explanation instead of inventing child nodes for them. Preserve
  the owning workflow's mandatory content without adding empty template
  sections. Node identifiers are unique across the document and retained as
  anchors in HTML and Markdown. Report-local fragment links must name an
  existing node.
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

A node's `paragraphs` (and `overview.paragraphs`) is the section body in reading
order. Each entry is either plain text, with blank lines for semantic breaks, or
one presentation block you choose for that passage
([writing style](writing-style.md#choose-the-form-and-visualize-where-it-helps)):

- `{"table": {"caption"?, "headers": [...], "rows": [[...], ...]}}` with one
  text cell per header in every row;
- `{"list": {"ordered"?: true, "items": [...]}}`;
- `{"code": {"language"?, "text"}}` for exact literal text.

A node's `diagram` holds its figure. Plain text must not imitate headings or
bullet lists; use child nodes and list blocks instead.

Use `preview` for a short statement of what a branch adds; it stays visible when
the branch is collapsed. Do not duplicate a whole paragraph or hide a material
limitation only in the preview.

An evidence item has `id`, `label`, `source`, optional `excerpt`, optional `kind`, and optional
boolean `expanded`. `kind` accepts only `excerpt` (the default) and `diff`.
Evidence defaults to collapsed. Set `expanded: true` when the reader needs that
item to understand the result, limitation, or next action, or explicitly
requests it open; do not use `requiredEvidenceIds` as an expansion list, and keep
conclusion-changing facts in the body as well. Keep section descriptions and
line information in `label` or the excerpt; `source` is an actual resolvable
target relative to the delivered report (a local path or fragment), or an
absolute path or HTTP(S) URL, never a label such as `source.md (Section 1)`.
Full originals may remain in companion files. Group sources by the claim they
support, with no count quota and no invented sources.

## Figures, code diffs and comprehension support

Read the relevant module only when authoring or checking that content:

- **Figures:** [diagrams](diagrams.md#structured-renderer) owns the `diagram`
  fields, syntax validation and honest rendering status. Omission is valid.
- **Code diffs:** [code evidence](code-evidence.md#diff-data-example) owns
  `kind: "diff"`, complete patch hunks and their presentation.
- **Quizzes:** [comprehension support](comprehension.md#structured-quiz-data)
  owns the optional `comprehensionCheck`, reader-level limits and staged
  disclosure; render a learning or self-check report with `--require-quiz`.

## Example

Start from [the report template](../templates/report.json).
[The report with a quiz](examples/report-with-quiz.json) is an optional filled
example to open only when a template field stays unclear; replace its facts, review status, source path and question with the
actual report content and verification.
