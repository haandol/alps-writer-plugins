### 1.3 Prepare optional explanation input

For broad or high-load reviews, the `adr-impl-explainer` role can write an
optional `explanation.md` from the ADR, both scopes and related tests.

It feeds the report and quiz only: the review perspectives never see it, so
they do not anchor on it, and it needs no user reconfirmation. At composition,
the common report-writer comprehension workflow draws questions from it under
this review's native fields and readiness rules (`references/artifact-contract.md`).
