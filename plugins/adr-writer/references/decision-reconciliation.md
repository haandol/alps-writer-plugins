# Resolve the current decision from evidence

Use this reference when sync, rollup or an existing-project import finds different
accounts of the same decision. It selects the current meaning, so the ADR records
what was most recently decided. It does not widen the caller's write permissions
or replace the ADR admission gate, requirement gate, code-readthrough test or
regeneration test.

## Compare the same obligation

Identify the decision owner, the affected user or system, and the conditions under
which each rule applies. Different contexts, tenants, plans or failure conditions
may legitimately have different rules, so keep distinct decisions and scopes
apart. A later statement replaces only the obligation it actually changes; every
unaffected requirement and still-valid reason remains.

Prefer the later recorded or committed **semantic change** to the same obligation.
Read the original passages and the local history that introduced each meaning — an
explicit replacement, a decision-log entry, the introducing diff, followed across
renames. File modification time, ADR number, formatting commits, file moves or a
stricter value are not semantic history.

Use commit ancestry for ordering when history is available. Divergent branches,
equal or contradictory recorded dates, incomplete history, or a record date that
disagrees with commit sequence can leave ordering uncertain; state that limit and
recommend a candidate with its basis rather than manufacturing an order from
timestamps. An uncommitted edit of unknown provenance is not automatically the
latest intentional decision.

The user's current explicit intent or conflict resolution overrides this default,
and an answer already given for the same obligation and scope is reused. A
deliberate reversal is the current decision even when it reinstates an older
alternative.

## Separate recency from authority

A known later **adopted decision** may restore a stale account without another
routine question, within the caller's authorized scope; report the old meaning,
current meaning and the evidence for the choice. `Proposed` alone proves neither
adoption nor rejection: it records incomplete implementation or review, not the
user's approval.

When newer code differs from the ADR and intent is unestablished, recommend the
newer behavior as the default candidate and ask whether it is an intended contract
change or an implementation violation. A commit shows what changed, not why it
should remain a requirement, so the existing contract stays authoritative until
the change is confirmed.

Keep unresolved intent, conflicting evidence and uncertain ordering with the
affected decision for the caller's consolidated question report while preparing
independent decisions. Settle what local inspection can settle, and leave missing
historical motives as gaps rather than inferring them from plausible benefits.

## Apply within the owning workflow

After confirmation, update the existing decision owner and its summary, keep exact
values and non-numeric rules, and record major transitions from the original
evidence; the current rationale stays in the body even when it also explains a
logged transition. Recency cannot make an incomplete decision Accepted.

Rollup still selects the survivor and merge scope under its own rules. Before
deleting an original, account for each obligation as retained, explicitly
replaced, retired or unresolved; an unresolved residual obligation keeps its
source. The latest content does not authorize merging unrelated features,
deleting files, renaming paths or overwriting concurrent edits.

Recheck affected sources before applying a prepared candidate: preserve changes
made while questions were pending, rebase the candidate and revalidate, and
reconfirm only a new material conflict, changed contract or expanded approval
scope. Comparison notes, source excerpts and answer routing are disposable review
evidence, never an approval registry or another contract authority.
