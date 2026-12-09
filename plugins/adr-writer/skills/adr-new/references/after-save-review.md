# Review after saving, when it is worth it

Read after the approved ADR and mapping are saved and their structure is valid.

The pre-save verification and the user's approval already checked the decision,
so a small, clear ADR needs no second read: name the next action and stop.
Spend an independent, code-free read only where the author's own check is most
likely to miss something:

- the ADR is long or its comprehension load is high (7/10 or more);
- it opens a new context or domain, or its decision rests on high uncertainty;
- it adds or removes a dependency on another context, or links data documents.

Then continue with `/adr-review <saved-adr-path>` without another routine
permission question, targeting that ADR rather than its category or repository.
Run it as well when the user asks for it, and skip it when they ask to skip or
defer it. Carry the approved intent, requirement sources and any reusable current
document-check evidence, so the review judges from those sources rather than from
the author's self-check. Reuse a completed document review when the saved
decision, contract, sources and checks are unchanged; a pre-save self-check is
not that review. This path reviews only the saved, approved ADR, never an
unsaved/unapproved candidate, with whatever agent topology fits.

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
next available action, and mention `/adr-review <saved-adr-path>` as available on
request when no review ran, without starting unrequested code changes. A
`Backlog` ADR is not implemented now: name `/adr-impl <saved-adr-path>` as the
way to schedule it when the user decides to.
