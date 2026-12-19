---
name: report-writer
description: Create or revise reports. Use a report for connected explanations or evidence; answer simple requests in chat. Reports default to standalone HTML opened in the default browser, subject to user preferences.
argument-hint: "[report-topic-or-source] [format]"
---

# Report writing

For a decision or process acceptance task, make the current verdict, supporting evidence and next appropriate action clear, and close the delivery with one recommended action and its target. Report delivery never changes lifecycle Status. For other reporting tasks, stay with the requested subject.

Give the reader an answer they can use from the opening alone; each branch
explains a part of that answer in more detail.

1. **Purpose and Context.** Open with separate Purpose and Context sections,
   in that order, before the answer. State what the reader should be able to
   decide or do, then the situation that makes the question matter.
2. **Core answer.** Give the outcome and any condition that changes it.
3. **Overview.** Show the subject as a whole: which responsibilities matter
   and how they work together, named in terms the reader recognizes again in
   the sections below.
4. **Drill down.** Open one of those responsibilities: how it works, then a
   concrete case or exception, with source evidence beside the claim it
   verifies. Stop where the evidence ends.

## Choose the delivery

- **Explicit request:** Create or revise the requested report, including a direct
  skill invocation, even for a short topic. Honor chat-only, no-file, no-open, other-format and browser requests.
- **Complex content:** Create a report when connecting conditions, relationships,
  comparisons or evidence needs structured depth. Do not ask for routine permission.
- **Short, simple content:** Answer in chat when a short explanation or small list
  conveys the complete answer and evidence: no file, browser or quiz. Technical
  vocabulary, review labels and length alone do not determine complexity.
- **Unclear usefulness:** Ask one brief delivery question before generating a
  report. Reuse the user's choice for the same scope, continue independent work
  while waiting, and do not treat silence as permission.

Apply these criteria without narrating routing. Stop here for chat delivery.
Preserve artifacts explicitly required by a specialized workflow the user chose;
its scope, findings, verdict, permissions and native schema remain authoritative.
A review-only request does not authorize changes to the subject.

## Compose a selected report

Write model-facing instructions in English and the report in the user's language.
Keep the report self-contained, preserve exact evidence and the caller's scope,
and keep terms stable. Use the reading order above in every format: the renderer
localizes the fixed headings, and plain text written without it uses the same
headings in that order, localized as [format and layout](references/format-and-layout.md#plain-text-delivery)
lists. Give the sections below the Overview subject-specific names. The template
owns the regions, their order and each one's abstraction level; you own each
section's title, content and form
([writing style](references/writing-style.md#choose-the-form-and-visualize-where-it-helps)).

Write at the `beginner` level unless the current request names another audience
or level ([reader guidance](references/explanation-design.md#establish-the-readers-question)).

For HTML or Markdown, fill [the report template](templates/report.json),
remove unused optional blocks, replace every `{{...}}` placeholder and render
new or recomposed reports with `scripts/render-report.mjs --new-report` as
described in [the document contract](references/report-document.md).

Include a quiz in HTML only when the reader is learning or checking
understanding, or when the user or the selected workflow requests it; then add
`comprehensionCheck` with the effective `readerLevel`
([comprehension support](references/comprehension.md)) and render with
`--require-quiz`. An ordinary report omits that field, and an explicit exclusion
wins. Markdown (`--format markdown`) and plain text carry no quiz. Never start a
conversational quiz without an explicit request.

Use HTML interaction proactively where exploring a responsibility, condition or
case helps the reader understand it. Add modules inside the owning section;
controls must reveal meaningful relationships or behavior.

Read the common references once; load every other module only when its
condition holds for this report:

- **Common:** [reading path](references/reading-path.md) (level budget),
  [writing style](references/writing-style.md) (register and form),
  [explanation design](references/explanation-design.md) (opening, intent and
  domain hierarchy), [editorial review](references/editorial-review.md)
  (meaning, terminology and continuity checks), [format and layout](references/format-and-layout.md)
  (verification and delivery), [the document contract](references/report-document.md)
  (template fields and `scripts/render-report.mjs`, which runs on Bun with no
  package installation) and [comprehension support](references/comprehension.md)
  (the quiz).
- **Explanation-specific:** [abstraction and analogy](references/abstraction-and-analogy.md)
  when connecting a familiar starting point to an unfamiliar part;
  [diagrams](references/diagrams.md) when choosing, drawing or reviewing figures
  (figures never gate delivery); [quantitative claims](references/quantitative-claims.md)
  when a quantitative claim supports a judgment; [interactive explanations](references/interactive-explanations.md)
  for HTML exploration; [HTML layout](references/html-layout.md) only when a
  static layout check fails or the page departs from the template.
- **Review content**, only when the report presents review findings: [review presentation](references/review-results.md),
  [artifact storage](references/review-artifacts.md), and
  [code evidence](references/code-evidence.md) when actual code matters.

Worked examples under `references/examples/` are optional: open one only when
applying a module's rule stays unclear for this report.

## Review and deliver

Review the latest whole output with the applicable editorial and format guidance.
The renderer checks field presence and order; assess meaning, continuity and
source fidelity by reading the result.
Correct confirmed in-scope problems and recheck; for review-only work, describe
corrections without editing the subject. Honor limits on redrawing or rephrasing.
Never invent verification, weaken findings, or add paid calls or publication to
complete a report. A renderer pass or general LLM PASS cannot overrule an evidenced
mismatch or establish reader understanding.

Follow [verification and final delivery](references/format-and-layout.md#final-delivery).
If a specialized renderer forces a flat legacy layout, preserve it as audit input
and compose the human view through this skill without losing native schemas,
findings, coverage identifiers, complete evidence, required interactions or the
caller's verdict, and without conflating a code verdict with comprehension readiness.
