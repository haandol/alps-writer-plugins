# Completion check

Judge implementation completion by the ADR's own observable criteria for the
contract rows this change implements. The ADR's authoring and document review
already settled what each row must show; do not re-derive the whole
implementation, search counterexamples or write a report here. Those belong to
the deep review in `/adr-impl-review`, run only when the user asks for it.

1. **No contract change, no check.** A change outside the ADR admission gate, or
   behavior-preserving work under an unchanged `Accepted` ADR, has no rows to
   check: run the full project test command and finish without a Status change.
2. **Rows in scope.** For a new ADR, check `D0` and every row from
   `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-impl-review-validate.mjs --contract-rows <adr-path> --compact`.
   For a revision, check the rows the approved semantic diff added or changed,
   rows whose meaning the revision changed, and `D0` when the Decision changed.
   Without that diff, add `--changed-since <base>` with the default branch or the
   user's base and take the rows it marks `changed`; a row that only moved is
   `unchanged`.
3. **Each row.** Read the row's observable evidence in the ADR. Find the test, or
   the execution the criterion names (live model evidence for natural-language
   behavior), whose assertions check that observable result, and run it. Reuse
   a result whose `review-changes.mjs --fingerprint` for the exercised paths is
   unchanged. A row passes only when such an assertion ran and passed; a test
   name, a green suite or code reading alone is not a pass.
4. **Loop.** In `/adr-impl`, repair a missing test, an assertion that does not
   check the criterion, or a failure within the approved contract, then check
   that row again. Send a row with no observable criterion, or one its evidence
   cannot decide, back to ADR authoring instead of inventing a criterion from
   code. Ask the user only for a contract change, a contradiction, an
   undecidable criterion or an unverified premise that could break the contract
   or safety. A row marked pending an upper-level business change is not an
   approved contract: report it as pending, do not implement or count it, and
   leave the ADR `Proposed`.
5. **Regression.** Do not re-audit rows out of scope; the full project test
   command must pass on the final tree.
6. **Done.** Every row in scope passes and the full suite passes. Only then may
   `/adr-impl` promote a `Proposed` target. Report one line per row — contract
   ID, `PASS`, `FAIL` or `MISSING`, and the test that decided it — plus the
   full-suite result. Create an HTML report or a quiz only on request.

A standalone `/adr-impl-review` runs steps 2, 3, 5 and 6 report-only and names
each repair instead of making it.
