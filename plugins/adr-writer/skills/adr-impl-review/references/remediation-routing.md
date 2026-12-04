# Implementation review remediation routing

Read completely when the review produced a finding or `/adr-impl` needs the
routing result. It tells the caller which findings it repairs itself and which
need a human; `/adr-impl-review` itself stays report-only.

- **Auto-remediate in the caller**: `Unnecessary change`, `Simpler alternative`,
  `Refactor`, `Spec violation`, `Best practice` weighted `now`, `Test gap`, and
  confirmed `Impl-fact mismatch`, when the fix is evidence-backed, within the
  approved scope and leaves the ADR contract unchanged. `/adr-impl` applies,
  records and retests them.
- **Escalate**: a changed/new ADR decision, contradictory premises, a material
  `Unverified risk`, destructive migration, or a broad repair outside the
  approved scope.

Routes:

- `Unnecessary change` → remove the code and re-run related tests.
- `Simpler alternative` / `Refactor` → simplify while the ADR decision and
  observable behavior stay unchanged.
- `Spec violation` / `Best practice` → fix the code; `next-cycle` advice may
  stay advisory when it does not affect PASS.
- `Decision changed in code` → the user chooses between updating the ADR and
  reverting the code. An ADR update is **major** by definition (replaced
  alternative, inverted Driver, changed requirement value), so it also takes one
  line in the category's `decision-log.md`. The edit goes to `/adr-impl <category>`
  when the code is reworked this cycle, `/adr-sync <category>` when only the ADR
  must catch up, or `/adr-new` only when the topic forked and the old decision
  must stay separately referenceable.
- `Undecided behavior` → apply the ADR admission gate first; replaceable
  discretion needs no ADR change. Otherwise the user decides between adding the
  decision (in place via `/adr-impl` or `/adr-sync`, or separately via
  `/adr-new`) and removing it from the code.
- A blocking ADR-completeness gap → one consolidated Decision request
  (recommendation, basis, alternatives, impact, exact contract wording); the
  caller revises the ADR after the user answers.
- `Impl-fact mismatch` → `/adr-sync <category>` removes the stale detail, or
  corrects it when it is an admitted public/architectural contract.
- `Test gap` → add or strengthen the assertion that detects the contract
  failure; fix code only when evidence shows a code defect.
- Unavailable environment/access or unresolved scope → keep the obligation
  `UNVERIFIED`, recover the evidence path within authorization and rerun; an
  adequate test that could not run is not a `Test gap`. Escalate only a
  remaining material risk or missing authorization.
- `Unverified risk` → verify the hypothesis or premise (or have the risk
  explicitly accepted), naming the contract or safety property at stake, before
  fixing.
- `Contradiction` → a human decides which premise holds before any fix.

Confirm each repaired finding by rerunning the reproduction or test that
established it plus the changed units' tests. Repeat the whole review path only
when a repair touched a protected surface beyond the finding, added a unit the
perspectives never saw, or a confirmation fails. With every finding resolved and
no must-fix left, the verdict is `PASS` and the caller completes the Status
transition with no routine post-implementation approval.

Comprehension follows the [delivery spine's boundary](artifact-contract.md#3-completion-response):
unverified or failed comprehension does not block PR publishing by default, and
only an explicitly selected user/team quiz gate adds that condition;
user authorization and repository checks remain required. The quiz never delays
remediation or a valid Status transition.
