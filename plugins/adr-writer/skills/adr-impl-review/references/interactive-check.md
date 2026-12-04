# Explicitly requested interactive comprehension check

Load this when the user explicitly asks to run the comprehension check; a quiz
in the report or a publishing gate alone does not select it. It decides whether
the PR is comprehension-ready, using the prepared quiz under the
[quiz contract](quiz-artifact.md) (prepared first if none exists).

Ask one question at a time with all four choices, keeping the answer, feedback,
explanation and evidence hidden until the user answers.

- On a correct selection, state the supporting concept and ask the next question
  without praise, celebration, scoring, grading, or ability judgment.
- On an incorrect selection, state that the PR is not comprehension-ready,
  explain the missing concept from the stored evidence, and let the reader retry
  the same question.
- A skipped question or early end leaves readiness unverified; the PR is
  comprehension-ready only after every prepared question passes.

The check leaves the verdict, remediation and a valid Status transition
untouched. A failed or skipped question blocks publishing only under an
explicitly selected user/team quiz gate, and passing grants no publishing
permission or waiver of repository checks. HTML self-check does not
establish comprehension readiness or satisfy the opt-in publishing gate.
Do not persist quiz progress or pass/fail state in the ADR, mapping,
repository, or another registry.
