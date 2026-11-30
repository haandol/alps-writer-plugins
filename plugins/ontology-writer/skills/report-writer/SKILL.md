---
name: report-writer
description: Create or revise reports, or manage the project's reader profile on request. Use a report for connected explanations or evidence; answer simple requests in chat. Reports default to standalone HTML opened in the default browser, subject to user preferences.
argument-hint: "[report-topic-or-source] [format] | profile <build|refresh|show|correct|delete>"
---

# Report writing

For a decision or process acceptance task, make the current verdict, supporting evidence and next appropriate action clear. Close the delivery of an acceptance-related report with one recommended action and its target. Report or profile delivery never changes lifecycle Status. For unrelated reporting tasks, stay with the requested subject.

Give the reader an answer they can use from the opening alone. Each branch
explains a part of that answer in more detail.

1. **Purpose and Context.** Open with separate Purpose and Context sections,
   in that order, before the answer. State what the reader should be able to
   decide or do, then the situation that makes the question matter.
2. **Core answer.** Give the outcome and any condition that changes it.
3. **Overview.** Show the subject as a whole: which responsibilities matter
   and how they work together. Name them in terms the reader can recognize
   again in the sections below.
4. **Drill down.** Open one of those responsibilities. Explain how it works,
   then a concrete case or exception. Place source evidence beside the claim
   it verifies. Stop where the evidence ends.

## Reader profile requests

When the user asks to build, refresh, show, correct or delete the reader profile,
follow [reader profile](references/reader-profile.md) and its local script.
`report-writer profile <build|refresh|show|correct|delete>` selects the same path;
natural-language requests need no command syntax. This path manages the profile
only: do not create a report, open a browser or add a quiz. Read sessions only
when the user requested profile creation/refresh or agreed to it.

## Choose the delivery

- **Explicit request:** Create or revise the requested report, including a direct
  skill invocation, even for a short topic. Honor chat-only, no-file, no-open, other-format and browser requests.
- **Complex content:** Create a report when connecting conditions, relationships,
  comparisons or evidence needs structured depth. Do not ask for routine permission.
- **Short, simple content:** Answer in chat when a short explanation or small list
  conveys the complete answer and evidence. Do not create a file, open a browser
  or add a quiz. Technical vocabulary, review labels and length alone do not
  determine complexity.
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
and use stable terms whose definitions connect to their examples and later uses.
Use the reading order above in HTML, Markdown and plain text. The renderer localizes the
fixed headings; plain text written without it uses the same fixed headings in that order,
localized as [format and layout](references/format-and-layout.md#plain-text-delivery) lists.
Give the sections below the Overview subject-specific names.

The template owns the structure: which regions exist, their order and the
abstraction level each one carries. You own what goes inside each section: its
title, what to say, in what order, and in which form (prose, diagram, table,
list or code). Choose that form by what helps this reader understand; prefer a
diagram for flows, relationships and states, and a table for comparisons,
mappings, before/after differences or several attributes per item, whenever
that is clearer than sentences.

Write in this order; do not start prose before the plan holds:

0. **Calibrate to the reader.** Run `scripts/reader-profile.mjs status` and follow
   [reader profile](references/reader-profile.md): use the profile section for the
   report's area to set the starting level, analogies and which terms to unpack.
   If it is missing, ask once whether to build it;
   on no answer or a decline, write at the `beginner` level. For revisions,
   follow the profile reference before saving any durable preference.
1. **Plan the reading path.** Following [reading path](references/reading-path.md),
   fix the reader's goal, a one-sentence core message, the parts (at most four)
   that produce it, each section's question and its paragraph flow. Keep the plan
   as a working step, not a saved artifact.
2. **Fill the template.** Copy [the report template](templates/report.json) and
   replace every `{{...}}` placeholder from the plan. Keep each region at its
   level: the core answer carries no implementation identifiers, the Overview
   shows how the parts connect, sections open one part each, and children hold
   concrete cases and exact values. Delete optional blocks you do not use and
   add the diagrams, tables, lists or code each section needs.
3. **Write the content.** Apply [writing style](references/writing-style.md):
   one register (the Korean plain declarative form), one claim per sentence, each
   paragraph led by its point, and a visual form wherever it explains better.
4. **Render.** Produce HTML and Markdown through `scripts/render-report.mjs`
   with `--new-report` for new or recomposed reports
   ([document contract](references/report-document.md)). Never hand-write the
   page shell or its styles; the renderer embeds the shared template and stylesheet
   and rejects unfilled placeholders.

Before rendering HTML, fill the template's `comprehensionCheck` with the effective
`readerLevel` and core questions within that level's limit. An HTML report requires the quiz. Only when the user
explicitly excluded the quiz for this report, replace it with
`{ "excluded": "<the user's request>" }`; the renderer refuses anything else.
A report delivered only as Markdown or plain text (for example read in a CLI) has no quiz,
because its questions and answers would show together. For a Markdown file, omit
`comprehensionCheck` and render with `--format markdown`; for plain text shown only in the
conversation or terminal, write it there without the renderer or a file, keeping the fixed
headings and reading order. Markdown renderings
never include the quiz.

Preserve evidenced domain boundaries in reviews, comparisons and concept
explanations. Lead each explanatory section with its answer in one or
two sentences, including conditions that change it. Use visualization as far
as it helps understanding: give the Overview and sections explaining flows,
data paths, classifications or decisions focused figures, and present
comparisons and mappings as tables, when evidence and format support them.

Use HTML interaction proactively where exploring a responsibility, condition or
case helps the reader understand that subject. Add modules inside the owning
section of the rendered page; controls must reveal meaningful relationships or
behavior, and their presence does not establish explanation depth.

Reuse loaded guidance. Read the common references once, then load additional
modules only for the content or format being handled:

- **Common writing and review:** [reading path](references/reading-path.md) and
  [writing style](references/writing-style.md) own the plan, level budget and
  register; [explanation design](references/explanation-design.md) owns the
  opening, intent and domain hierarchy; [editorial review](references/editorial-review.md)
  owns meaning, terminology and continuity checks; [format and layout](references/format-and-layout.md)
  owns paragraph layout, verification and delivery.
- **Explanation-specific guidance:** when choosing a familiar starting point or
  connecting it to an unfamiliar part, use
  [abstraction and analogy](references/abstraction-and-analogy.md). When choosing,
  drawing or reviewing figures, use [diagrams](references/diagrams.md); when a
  quantitative claim supports a judgment, use [quantitative claims](references/quantitative-claims.md).
  Figures never gate delivery. For HTML exploration, use
  [interactive explanations](references/interactive-explanations.md) to connect
  controls, explanation states and their evidence.
- **Review content**, only when the report presents review findings: use [review presentation](references/review-results.md),
  prepare files through [artifact storage](references/review-artifacts.md), and
  read [code evidence](references/code-evidence.md) when actual code matters.
- **Template and rendering:** [the document contract](references/report-document.md)
  owns the template fields and `scripts/render-report.mjs`, which runs on Bun with
  no package installation. Read [HTML layout](references/html-layout.md) only when a static layout check fails or the page departs from the template.

Read [comprehension support](references/comprehension.md) for the quiz's
content, schema and disclosure. Never start a conversational quiz without
an explicit request. Each module above is read only when its condition holds for
this report. Worked examples under `references/examples/` are optional: open one
only when applying a module's rule stays unclear for this report.

## Review and deliver

Review the latest whole output with the applicable editorial and format guidance.
Read the opening on its own, then follow one part of the Overview down to its
behavior and evidence. Fix a missing relationship or a repeated summary at the
level where the reader needs it. The renderer checks field presence and order. Assess meaning and continuity
by reading the result.
Then check source fidelity as a separate pass, not while drafting: for each
condition, actor, timing, limit or prohibition in the prose, tables and figure
paths, find the source sentence that states it. Rewrite a statement with no such
sentence to what the source says, or mark it unknown; "when P, Q is possible"
supports neither "Q only when P" nor "no Q without P".
Correct confirmed in-scope problems and recheck; for review-only work, describe
corrections without editing the subject. Honor limits on redrawing or rephrasing.
Never invent verification, weaken findings, or add paid calls or publication to
complete a report. A renderer pass or general LLM PASS cannot overrule an evidenced
mismatch or establish reader understanding.

Follow [verification and final delivery](references/format-and-layout.md#final-delivery).
Default delivery uses semantic and static checks, creates a nonempty standalone
HTML file, opens its absolute path once in the operating system's default browser,
and returns that path. Honor delivery overrides and report actual opening failures.
Requested browser, interaction and print checks have separately reported results.
If a specialized renderer forces a flat legacy layout, preserve it as audit input
and compose the human view through this skill without losing native schemas,
complete evidence, required interactions or the caller's verdict.
