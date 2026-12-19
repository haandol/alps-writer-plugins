# Comprehension support

Include a quiz when the report's purpose is learning or checking
understanding, or when the user or the selected workflow requests it. An
ordinary HTML report omits `comprehensionCheck`, and an explicit request to
exclude the quiz wins; existing `{ "excluded": "<the user's request>" }` records
stay valid. Markdown and plain-text deliveries, where questions and answers would
show together, and chat answers carry no quiz. An unanswered quiz does not change
the original task's verdict.

## Select the core content

After the report's explanation is grounded and coherent, select the concepts
the reader needs to understand its conclusion or use it correctly, including
when the review verdict is PASS. The whole report has one question limit for the
effective reader level: `beginner` 10, `intermediate` 6, or `expert` 5. If areas
use different levels, choose the least advanced one. Include only the questions
the core content needs.

Questions have medium difficulty: ask the reader to apply a central concept,
causal relationship, condition, boundary, or important choice in a small
situation. The answer must follow from the document and its evidence. A new
example may illustrate that content, but must not require outside knowledge or
invent facts about the reviewed system.

Each question has exactly four distinct choices and exactly one correct answer.
Distractors represent plausible misunderstandings of the same core content.
Avoid symbol-name trivia, line-number recall, trick wording, and clues from
option length or tone. Read all four choices against the report to rule out
ambiguous or multiple correct answers. Review topical importance and difficulty
semantically; schema validation cannot establish them.

## Place questions with their explanation

Place each question after the explanation needed to answer it, including child
explanations, and before the owning domain's detailed evidence in the HTML
report. If those explanations can be collapsed, provide a route back to them.
Assign questions by actual subject, not arbitrary numbered batches; they are
not child explanations.

Mark one or two core questions for a later re-check; if there is only one
question, mark that one. Preserve a caller's native audit schema through an
adapter when needed.

## Keep understanding separate from task completion

The shared renderer provides the staged self-check controls; do not hand-build
or alter them. Staged disclosure is a reading aid, not an exam-security
boundary. The quiz measures no learning gain and does not block approval, the
original task's completion, or a code verdict; a report's PASS and a reader's
understanding are different claims. Keep a caller's specific readiness rules in
that caller.

The ordinary completion response delivers the result and report location; it
does not ask quiz questions or request answers. Only when the user explicitly
asks to run the quiz, present one prepared question at a time. A report delivered
only as Markdown or plain text has no prepared questions: prepare them in the
conversation under the same question rules, present them one at a time, and never
add them to the delivered file. Accept one of the question's
four choices. For an incorrect answer, explain the missing concept with that
question's evidence and retry the same question. Keep progress in the conversation,
not in an ADR, mapping, repository, or other authoritative registry.

## Structured quiz data

Set `comprehensionCheck.readerLevel` to the effective reader level and add the
questions to `comprehensionCheck.questions` when adding a quiz to an HTML report.
Each question contains:

- `id`: `Q1` onward in order; `sectionId`: the existing node after whose
  explanation the question belongs; `question`: its visible prompt.
- `options`: exactly four objects with `id` (`A` through `D` in order), `text`,
  and neutral `feedback`; `correctOptionId`: exactly one of those option IDs.
- `explanation`: why that choice follows; `evidence`: the passage or original
  source supporting the answer.
- `revisit`: boolean; one or two questions are true, or the sole question is true.

The CLI accepts HTML without `comprehensionCheck` by default; pass
`--require-quiz` for a learning or self-check report whose quiz must be present.
Markdown always omits the quiz.

For a complete illustrative input, consult [the report with a quiz](examples/report-with-quiz.json).
Its facts and source paths are examples to replace, not evidence of a real review.
