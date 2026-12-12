# Business context before ADR and code changes

Read this module when the repository has a business ontology — one or more
Turtle documents in `docs/ontology/` — and the current workflow creates or
changes an ADR decision or contract, implements or reviews a feature linked to a process step, or reviews ADR documents (see [Boundary review](#boundary-review-in-document-review)). A file listing tells whether model documents exist; without
them, skip this module silently: no mention that it was skipped, and no
question, link judgment or index change. The model, its vocabulary, its
validation and the query belong to the separate ontology-writer plugin; this
plugin never reads the model. Take model content only from Ontology Writer's
scoped query, and keep repository text searches out of `docs/ontology/`; a query
result supplied to you already is that content.

## When to check

These paths query the target feature's business context before finalizing ADR
content: a new ADR (except one saved as `Backlog`), an edit-in-place change, an `/adr-sync` body change, an
`/adr-import` adoption, a PRD handoff, and a user-approved deprecation or
supersede. A deprecation or supersede also shows, in its approval summary, the
steps that lose their realizing feature.

A category split or merge that keeps every meaning, and a rollup, do not query;
they only move `realizes` links in `docs/adr/.mapping.json`:

- A merge unites the links. A split moves each step's link to the category whose
  ADR holds that step's compliance contract; when no ADR or several ADRs hold it,
  show the assignment in the approval summary.
- A category created by a split or merge starts without an empty record; merged
  into a linked category, only the links remain. A rollup keeps the category, its
  links and its empty record.

Automatic lifecycle transitions — `/adr-impl` promoting to `Accepted`,
`/adr-sync` returning an ADR to `Proposed` — never wait for a query, and neither
moves an ADR into or out of `Backlog`. Saving a Backlog ADR neither queries the
model nor adds a `realizes` link, and a model change never revises it; run this
check when the user schedules it, before implementing.

Run ontology-writer's query (its session directive names the command),
choosing the scope below; for the whole feature:

```bash
bun <ontology-writer>/scripts/ontology.mjs query --category <key>
```

When ontology-writer is not available, state in the approval summary or report
that the business context was not checked, and continue; the missing query never
blocks the work. The exemption covers only the query: a change to a meaning the
model owns still needs Ontology Writer's model change approval first, so rows
that rely on it stay pending with the awaited business change in business
language, independent rows proceed, and the ADR stays `Proposed`.

The query also takes `--include-retired`. Never persist a result; it is not a record or a second
authority.

## Retrieve only the context needed for the change

Choose the entry point from what is already known:

- **Unlocated work:** use `query --overview`, then `query --context <id> --search <business wording>` in relevant BCs.
- **Known process or element:** query it directly with `--process`, `--step`,
  `--concept` or `--event`.
- **Known feature:** use its confirmed `realizes` links to locate affected
  steps; use `--category` for feature-wide changes, uncertain scope or link
  diagnosis. Category names and code folders do not establish the business
  boundary.
- **Further evidence:** follow only relevant hand-offs, shared concepts, rules,
  neighboring BCs or missing observation criteria. `--search`, `--limit` and
  `--offset` page overview/context queries only. Follow returned `next` when
  more evidence is needed; keep the same search and custom `--adr-dir`.

Search and page summaries locate candidates; they do not establish the full
contract. Read the selected detail and the owning ADRs' full contracts, keeping
relevant cross-boundary conditions, warnings and diagnostics. Stop expanding
when the change's business question and relevant dependencies are understood.
This does not replace the ADR admission gate's required mapping/ADR reads,
prerequisites or review coverage.

Within the same active change, reuse checked context while its sources remain
current; refresh affected queries when relevant model facts, realization links,
ADR contracts or Status, or the requested business scope change. Do not repeat a
query before each file edit. Retrieval itself never starts a model build, sync,
save or alignment review.

## Unlinked features

When the target feature realizes no step, judge one of three outcomes and show
it with its reason in the approval summary or report: it realizes an existing
step (name the candidate), the model needs a new step (an ontology change
proposal), or it is unrelated to the business flow. Skip the judgment for a
deprecation without a replacement. When the user confirms the feature stays
unlinked, record `"realizes": []` for its category; never store a link candidate
or an empty record before approval. A category with an empty record is not asked
again.

## Using the context

Carry the actual business logic into ADR contracts, code and tests, preserving
confirmed business responsibilities and dependencies in the owning contracts so
they guide code organization as well as behavior.

- **Connect workflow to verification.** In authoring, identify the starting
  condition, performer, event hand-offs, outcome and relevant observation
  criteria; propose feature-level contracts for relevant normal, exception,
  rejection and hand-off paths. In implementation, map approved contracts to
  business scenarios and tests. In review, check those scenarios against the
  contracts and actual evidence, and name for each the evidence checked or why
  its business observation remains unverified. If the category query omits
  criteria, query the connected process through ontology-writer; an authoring
  summary waits for that result and does not hand the work to implementation
  before it.
  A model-only obligation missing from an ADR is an alignment issue; missing
  behavior or tests for an approved row is an ordinary implementation finding. Report business alignment separately from
  the ADR implementation verdict; PASS is not whole-process execution proof.
  Newly discovered business facts go through the owning approval path before
  becoming model facts, ADR requirements or new test pass/fail conditions.
- **Choose within the model.** Pick details the ADR leaves open so they do not
  contradict the model's flow, events, policies, responsibilities, cross-feature
  rules or terms.
- **Propose, do not absorb.** When no such choice exists, or the change needs a
  different flow, event, policy, actor responsibility, cross-feature rule, or a
  business concept or term the model defines, raise an ontology change proposal through
  ontology-writer's `/ontology-edit`. Until it is approved do not finalize
  ADR content that depends on it: save that contract row with a visible pending
  marker and the awaited business change in business language. A pending row is not implemented, keeps
  the ADR `Proposed`, and is reported as pending by implementation review and
  ontology sync. After a rejection, rewrite the row with the model's current
  meaning or keep it pending until the user decides. A PRD handoff leaves that
  Feature unresolved. A user-requested change that itself alters such meaning
  takes this path before the ADR is drafted: where Ontology Writer is
  available, run `/ontology-edit` through its validated draft and `impact`
  review, then present that model proposal with the dependent ADR revision for
  one approval. Apply an approved bundle whole: when one part cannot be saved,
  save none of it and ask about what blocks it.
- **Keep ADR-owned changes in the ADR.** A change to an exact value, a state
  machine, or one step's behavior, permissions or failure handling that leaves
  the step's performer unchanged needs no ontology proposal and never moves into the model, as long as the meaning of
  every rule it touches stays the same. When such a value accompanies a model
  change, the proposal carries only the meaning and the pending ADR row keeps
  the value. This waives only the proposal: where Ontology Writer is available,
  the context retrieval, observation-criteria and compliance-contract checks
  still run before contract rows are proposed.
- **Compliance contracts.** For an event hand-off, the emitting feature's ADR
  owns the event's published contract — meaning, values and delivery guarantees —
  and the reacting feature's ADR records only the part it relies on under
  Relied-on boundary, in its own words.
  When an approval-bound authoring path — new ADR,
  edit-in-place, import, PRD handoff — finds that the context's event hand-off,
  policy or business rule has no compliance contract in the realizing ADR,
  propose one in the draft at feature resolution: the inputs the feature accepts
  and the events it emits for that relation, with the outcomes that emit them and
  those that emit nothing, what each event must carry for the receiving step's
  rule to apply, rejection and failure behavior, exact values and
  conditions, and guarantees such as duplicate delivery. Report
  other realizing ADRs missing the same contract as alignment issues. In the
  context of a `Proposed` process, first check model meaning no realizing ADR
  reflects yet; the compliance contracts it needs are asked once in
  `/ontology-sync`'s propagation approval, which drafts the affected ADR edits —
  not in this ADR's own approval — and are not saved to the ADR before it.
  `/adr-sync` never adds a compliance contract itself; it reports the gap as an
  alignment issue for `/ontology-sync`.
- **Report contradictions.** An ADR or code change that learns of a
  contradiction with the context reports it in its completion report — as an
  alignment issue (the model and the realizing ADR contract differ) or as an
  ontology change proposal. Completion is still judged by ADR contract rows only.
  Before coding, a contradiction is not implemented by default: pause the
  affected part for the user's ADR-first choice. A contradiction the requested
  change creates follows **Propose, do not absorb** rather than ending with the
  report.
- **Not settled.** When the context shows validation errors, uncommitted model
  edits, unsynced direct edits or a lifecycle edit of an `Accepted` process,
  report that and do not treat that part as settled. Propose
  compliance contracts for it only after presenting `/ontology-sync` and its
  approval. When the change flags are unavailable or unknown for part of the
  scope, say so and treat the `Accepted` processes there as possibly edited
  directly until `/ontology-sync` has checked them with the history.
- **State what you checked.** Name the business context you checked in the ADR
  approval summary and in the implementation plan. Keep model locations and
  element ids out of ADR bodies.

## Boundary review in document review

With model documents, `/adr-review` checks that the reviewed ADRs' boundaries
follow the business flow. Run `query --overview` once for the review scope, then
`query --category <key>` only for in-scope categories with a cross-context
dependency (a `dependsOn` edge into another context, a Relied-on boundary naming
another context, a link to another context's data) or confirmed `realizes`
links. Check:

- **Placement:** the ADR's context matches the BC of the steps its feature realizes.
- **Grounding:** each cross-context dependency corresponds to a hand-off — an
  event or policy — that the model records between those BCs.
- **Direction:** the dependency follows the business flow: the downstream side
  reacts to the upstream side's events. A query or call against the flow is a
  candidate for relying on the event instead.
- **Translation:** a concept the BCs share carries its meaning in the dependent
  context's language.

A defect the ADR set alone proves — an undeclared dependency, or reliance on a
provider's internals where the ADR set shows a narrower published element —
enters the document verdict. A mismatch only the model shows goes to the
report's business-alignment section and never changes a `PASS`. A boundary or
hand-off that would have to change is reported as an ontology change candidate
for `/ontology-edit`. Without Ontology Writer, report that business boundaries were not checked and continue.

## Limits

- Absence from the model is not absence from the business: a flow, policy or
  rule the model lacks is never evidence that no rule applies, and an open path
  stays something to confirm.
- A not-applicable item is evidence only that the business-level path does not
  exist; do not turn it back into a question or use it to drop a failure
  guarantee inside a step.
- The business context is never an implementation obligation or completion
  condition by itself; only ADR contract rows are. An open path or other
  model-only content never becomes a Status or promotion condition.
