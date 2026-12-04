# Recommended review after saving

Read after the approved ADR and mapping are saved and their structure is valid.

The user gets an independent, code-free read of the saved ADR and a clear next
action. Normally continue with `/adr-review <saved-adr-path>` without another
routine permission question, targeting that ADR rather than its category or
repository. Carry its approved intent, requirement sources and any reusable
current document-check evidence, so the review judges from those sources rather
than from the author's self-check; without such evidence it starts from the
saved decision.

Honor an explicit request to skip or defer it. Reuse a completed document review
when the saved decision, contract, sources and checks are unchanged; a pre-save
self-check is not that review. This path reviews only the saved, approved ADR,
never an unsaved/unapproved candidate, with whatever agent topology fits.

The review is report-only and is not another save or approval gate. The ADR
stays `Proposed`: neither a document PASS nor a skipped review proves
implementation completion. Return the verdict and unresolved criteria, or the
actual skip or reuse reason. If the review cannot run, report that limit without
claiming PASS or undoing the save.

Route findings to authoring with their source basis; a changed contract goes
through the existing approval boundary, never a reviewer rewrite. Preserve valid
prior approvals.

Then continue implementation when the user already requested it and contracts
and prerequisites are settled. Otherwise name `/adr-impl <saved-adr-path>` as the
next available action, without starting unrequested code changes or offering to
repeat the review. A `Backlog` ADR is not implemented now: name
`/adr-impl <saved-adr-path>` as the way to schedule it when the user decides to.
