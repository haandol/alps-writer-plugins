# Resolve ADR cycles through one domain-grouped decision report

Use this when project import finds a decision-prerequisite cycle, or a category
projection that loses the meaning of decision-level guarantees. The outcome is a
user choice per cycle group among three contract-level options, asked in the
import's batch report; until then the affected decisions stay drafts. It works
within `decision-questions.md` and the caller's permissions, schema and
lifecycle rules. An interface, adapter, new label or module rearrangement does
not resolve a decision prerequisite.

## Establish what is cyclic

Keep the observed graph with each edge's required guarantee, owner and evidence.
Separate business interaction from a genuine prerequisite, and a decision-level
cycle from one created by category grouping; a round trip or shared vocabulary
is not a prerequisite. Explain a proven misclassification, but keep a real
dependency named and in `dependsOn` — moving it to `Related` only hides it from
the cycle checks.

Group mutually dependent decisions by strongly connected component: write the
projected category graph as an index (categories with `dependsOn`) in the run
directory and run
`bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-prerequisites.mjs <category>... --index <projected.json> --json`;
its `cycles` names each group's members. A group is not automatically one ADR,
context or deployment unit, and edges crossing its boundary stay in view.

## Compare three distinct options

Show all three options for each unresolved group, give an inapplicable one its
concrete reason instead of inventing a policy to fill the table, and recommend
one applicable option with its remaining risks and contract changes. If none is
supportable, the group stays pending and the missing decision joins the batch.

1. **Extract an independent shared concept.** A common architectural or domain
   contract gets its own owner C; A and B depend on C and keep their own
   decisions. State C's meaning, rules and guarantees, what moves from A/B, and
   what each consumer still owns. C must stand independently of the consumers'
   results — C depending back on A/B just moves the cycle. Apply the **ADR
   admission gate** and **decision identity check**: reuse an existing owner, and
   create a new ADR only for a genuinely independent durable decision.
2. **Merge one inseparable decision.** When A and B are parts of one
   architectural choice, combine their full contracts and still-valid reasons
   into one current-state ADR, naming the survivor and proposed removals. A
   cyclic graph alone does not make independent decisions one.
3. **Orient around an existing owner.** The base or duplicated contract goes to
   its natural owner A; B keeps its additional rules and depends on A. Explain
   what A takes back and why A no longer needs B. If nothing independent remains
   in B, this is a merge. Deleting an edge while its guarantee stays unresolved
   is not a solution.

For each applicable option, show the contract changes and a before/after graph
with explicit arrow meaning, tracing each original obligation to its retained or
proposed owner and naming any change of meaning (values, states, permissions,
ordering, failure guarantees), plus added, moved and removed documents and
affected index/Related links. Choosing an option approves only what it showed.

Check the decision graph and its `dependsOn` projection: a new C leaves no
unexplained return edge or other cycle. A category-only conflict may need a
separately approved grouping change rather than merging unrelated decisions.
Until that grouping question is answered, every decision in the projected
cycle's categories stays pending, even one whose own save would be acyclic —
saving it fixes a grouping the answer may change and makes its category edge a
prerequisite of unrelated decisions there. Decisions outside those categories
proceed. The dependency schema and prerequisite completion rules stay as they
are; an impossible pair of temporal preconditions needs an explicit contract
change, not an extra node.

## Explain an abstraction through its contract

When the shared concept is unfamiliar, use a relevant, clearly labeled example.
This one is hypothetical: active project members may read documents, and active
members with an editor role may edit them. Reading policy A delegates member
eligibility to editing policy B, which delegates it back to A. A candidate common
concept is **project membership and roles** — membership state,
activation/termination and authority over roles — valid through its own rules,
not through whether reading or editing succeeded.

```mermaid
flowchart LR
    A[Document reading decision] -->|Needs active membership definition| C[Project membership and roles]
    B[Document editing decision] -->|Needs active membership and editor role| C
```

Arrows mean consumer decision → prerequisite owner. If membership is no
independent decision, a merge fits better; if reading eligibility is the natural
base and editing adds a restriction, orienting B around A suffices. The
project's own decision boundaries and evidence choose the option, not a
preference for more or fewer ADR files or this example's roles.

## Ask once after preparing all independent groups

After independent discovery and drafts across the requested scope, put every
pending cycle group in the import's one report by domain and bounded context,
with report-local question IDs (reusing user-supplied ones). A cross-context
cycle is one joint group naming all affected contexts and owners, linked from
other scopes rather than asked twice. Each group's question follows its
evidence, three-option comparison, recommended draft, exact changes and
validation limits; the user may pick options by ID, revise, defer, or approve
the recommendations for an explicit set of IDs. Still-blocked groups stay drafts
with their cycles intact, and the import is not reported complete while they
remain.
