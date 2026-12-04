## Build four discovery views

The four views give the user a reviewable path from workflow evidence to
boundaries, decisions and prerequisites. They organize observable results, not
private reasoning or a fixed reading order. EventStorming here means
reconstructing business events and rules from local evidence, not a claim that
domain experts confirmed their meaning. Start with a thin overview of actors,
important outcomes and scope, then deepen representative flows as evidence
arrives; independent candidates can be prepared before the whole system is
mapped. Maps and code evidence live in the ignored run report.

### 1. Reconstruct business workflows

Build an evidence-backed event/rule map: actor or trigger → requested action →
applicable rule → business event or observable result. A business event is
something that happened, not necessarily a broker message. Cover relevant
rejection, cancellation, retry and partial-failure paths as well as success, and
include queries, operator actions and batch jobs through their results and
access rules. Mark paths not inspected rather than inventing outcomes.

For each feature, identify its user/operational result, rule owner, trigger,
allowed/rejected behavior, failure guarantees and external boundaries, reading
enough connected source and tests to tell implemented behavior from
declarations. Event mapping is a discovery lens, not a proposal to move to
event-driven architecture or event sourcing.

### 2. Review business boundaries

Build a context map from changes in term meaning, rule ownership, data-change
authority, external contracts and conditions that must hold together, following
`feature-boundaries.md`. Event adjacency, shared storage, or service and
repository boundaries alone do not establish a bounded context. Distinguish
observed coupling from a proposed boundary, keep confirmed grouping, and add
material ownership ambiguity to the intent questions.

### 3. Extract decisions and contract candidates

Apply the **ADR admission gate**: a replaceable library, helper, folder layout,
adapter or tuning choice is not an ADR merely because it exists. One feature may
need several ADRs, and a shared contract has one actual owner. The **decision
identity check** reuses an existing owner even when names or alternatives
differ, so the index gains no duplicate or placeholder.

Apply the **requirement gate → code-readthrough test → litmus test** in order.
Exact observed limits and units, required inputs, permissions, visibility,
allowed states and transitions, ordering, uniqueness and failure behavior are
contract candidates; an observed constant or passing test alone does not prove a
requirement. Distinguish:

- established intent/requirements already supplied by the user or an adopted ADR;
- observed implementation behavior with its source evidence;
- proposed contracts and current reasons for retaining that behavior;
- unknown or conflicting intent that requires a user decision.

Original motivations, pressures, historical alternatives and adoption dates come
from evidence or the user, not inference. A user can give a current reason to
retain a behavior without claiming it was the original one; keep that
distinction in Purpose, Drivers and Alternatives. An exact rule with an unknown
historical reason still appears as a candidate, asking whether it must remain.

When accounts conflict, read
[decision reconciliation](../../../references/decision-reconciliation.md): prefer
the later recorded or committed semantic change to the same obligation; current
user intent overrides that default, and newer code alone does not approve a
contract change.

Account for every discovered feature — covered by an existing owner, new/changed
ADR candidate, implementation-only item, or deferred for missing evidence/intent
— and state the inspected and uninspected scope, so inaccessible input is not
reported as complete coverage.

### 4. Establish contract prerequisites

Draw the decision-level prerequisite graph over existing ADR owners or
report-local candidate IDs, labeling each edge with its required guarantee and
direction. For each edge ask: which guarantee from B is necessary to satisfy A's
contract? Calls, event chronology, round trips, imports and convenient work order
alone are interaction, not prerequisites; with none established, show isolated
decisions, since an invented edge would become a false `dependsOn`.

`dependsOn` targets category keys, not individual ADRs, so it does not encode
exact ADR-to-ADR edges and its schema stays as is; explain within-category
relationships in the report without self-edges. If the projection introduces a
cycle or distorts a required guarantee, read
`${CLAUDE_PLUGIN_ROOT}/references/import-cycle-resolution.md` — it owns the three
options and how they are asked — keep the affected documents pending, and
continue independent candidates.
