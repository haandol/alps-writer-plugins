### 1.2 Choose the explanation depth

A local standard review needs a short Context and each capability's claim,
contract rows and direct code evidence; Container/Component zooms are optional.
Read [Review Hiking](review-hiking.md) for detailed zooms and
[visualization](visualization.md) for diagrams, reusing Implementation Hill
boundaries that still match shipping behavior. Full mode applies both.

### 1.3 Prepare optional explanation input

For broad or high-load reviews, the `adr-impl-explainer` role can write an
optional `explanation.md` from the ADR, both scopes and related tests. It starts
with `Context`, then follows each Container/Hill through Component and Code
evidence in reader-priority order (see `references/review-hiking.md`), under
headings named for the actual behavior, and keeps failure paths, state and
concurrency even when they complicate the story.

It feeds the report and quiz only: the review perspectives never see it, so
they do not anchor on it, and it needs no user reconfirmation. At composition,
the common report-writer comprehension workflow draws questions from it under
this review's native fields and readiness rules (`references/artifact-contract.md`).
