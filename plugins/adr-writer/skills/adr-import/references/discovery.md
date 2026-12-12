## Build four discovery views

The four views give the user a reviewable path from workflow evidence to
boundaries, decisions and prerequisites, in no fixed order. EventStorming here means
reconstructing business events and rules from local evidence, not a claim that
domain experts confirmed their meaning. Independent candidates can be prepared
before the whole system is mapped. Maps and code evidence live in the ignored run report.

### 1. Reconstruct business workflows

Build an evidence-backed event/rule map: actor or trigger → requested action →
applicable rule → business event or observable result. A business event is
something that happened, not necessarily a broker message. Cover relevant
rejection, cancellation, retry and partial-failure paths as well as success, and
include queries, operator actions and batch jobs through their results and
access rules. Mark paths not inspected rather than inventing outcomes.

For each feature, identify its rule owner, failure guarantees and external
boundaries, reading enough connected source and tests to tell implemented
behavior from declarations.

### 2. Review business boundaries

Build a context map from changes in term meaning, rule ownership, data-change
authority, external contracts and conditions that must hold together, following
`feature-boundaries.md`. Event adjacency, shared storage, or service and
repository boundaries alone do not establish a bounded context. Distinguish
observed coupling from a proposed boundary, keep confirmed grouping, and add
material ownership ambiguity to the intent questions.

### 3. Extract decisions and contract candidates

Apply the **ADR admission gate** and the **decision identity check**
(`authoring-rules.md`): one feature may need several ADRs, and a shared contract
has one owner.

Apply the **requirement gate → code-readthrough test → litmus test** in order.
Exact observed limits and units, required inputs, permissions, visibility,
allowed states and transitions, ordering, uniqueness and failure behavior are
contract candidates; an observed constant or passing test alone does not prove a
requirement. State each candidate as narrowly as its evidence: a check the code
performs is the rule, not a closed set of states or a guarantee it might imply.
Distinguish:

- established intent/requirements already supplied by the user or an adopted ADR;
- observed implementation behavior with its source evidence;
- proposed contracts and current reasons for retaining that behavior;
- unknown or conflicting intent that requires a user decision.

Original motivations, pressures, historical alternatives and adoption dates come
from evidence or the user, not inference. A user can give a current reason to
retain a behavior without claiming it was the original one; keep that
distinction in Purpose, Drivers and Alternatives. An exact rule with an unknown
historical reason still appears as a candidate, asking whether it must remain.

When accounts conflict, apply
[decision reconciliation](../../../references/decision-reconciliation.md).

Account for every discovered feature — covered by an existing owner, new/changed
ADR candidate, implementation-only item, or deferred for missing evidence/intent
— and state the inspected and uninspected scope.

### 4. Establish contract prerequisites

Draw the decision-level prerequisite graph over existing ADR owners or
report-local candidate IDs, labeling each edge with its required guarantee and
direction. For each edge ask: which guarantee from B is necessary to satisfy A's
contract? Calls, event chronology, round trips, imports and convenient work order
alone are interaction, not prerequisites; with none established, show isolated
decisions.

`dependsOn` holds category keys, so explain within-category relationships in the
report without self-edges. If the projection introduces a
cycle or distorts a required guarantee, read
`${CLAUDE_PLUGIN_ROOT}/references/import-cycle-resolution.md`, keep the affected documents pending, and
continue independent candidates.
