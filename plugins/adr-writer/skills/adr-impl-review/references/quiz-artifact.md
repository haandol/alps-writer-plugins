# Comprehension artifacts

Read when writing or revising a review's quiz. It maps the
[common comprehension workflow](../../report-writer/references/comprehension.md),
which owns generation, count, difficulty, placement and self-check, onto this
review's native schema. A quiz never starts [the interactive check](interactive-check.md);
that needs an explicit request.

The quiz is required: keep the generated `Comprehension check` audit section.
Only when the user explicitly excluded the quiz, set `comprehensionCheck` to
`{ "excluded": "<the user's request>" }` and write no quiz section.

Set `comprehensionCheck.readerLevel` to the common workflow's effective level
and apply its question limit. Each question keeps these native fields:

- `id` — `Q1` onward in order
- `question` — the visible application prompt
- `options` — exactly four `{ "id": "A".."D", "text": "...", "feedback": "..." }` objects
- `revisit` — boolean; mark one or two questions for later re-check (the sole question when there is just one)
- `correctOptionId` — the one correct option id
- `explanation` — why the correct option follows from the contract and evidence
- `evidence` — the ADR, code, or test evidence used to grade it

For direct compact HTML, give each question the report writer's `sectionId`
(`flow-1` through the last Hill, `behavior`, `findings` or `limits`); questions
without a matching placement use the rich composition route.

`prGuidance` states:

- the code verdict and comprehension readiness are separate;
- a `PASS` verdict does not prove the reader understands the implementation;
- unverified or failed comprehension does not block PR publishing by default;
- publishing still requires user authorization and repository checks;
- only an explicitly selected user/team quiz gate requires every prepared
  question to pass without consulting answers or criteria before publishing.

A gate names its basis in the current user instruction or team convention.
Do not infer a publishing gate from a quiz request or the presence of questions.
Do not infer permission to start an interactive quiz from gate selection.

The materializer writes the PR guidance and, per question,
only the visible prompts and four options; feedback, answers and grading
evidence stay hidden in `findings.json`. The HTML uses the common recall,
teach-back, revisit and neutral feedback controls, and its self-check cannot
establish PR comprehension readiness.

The page background is white on screen and in print. The printed handout holds
the narrative, diagrams and questions with all four choices, but no answers,
feedback, selections or controls; it uses print margins, fits figures to the
page, and keeps a question with its choices when they fit. Revisit marks invite
the reader back without reminders or stored progress, and the quiz gives no
scores, praise, grades or ability judgments.
