---
name: feature-to-adr
description: Helper — transfer an ALPS feature's complete implementation contract into one or several ADRs, leaving the PRD as a legacy planning document after handoff. Explicit re-import compares a changed PRD with the authoritative ADRs and applies only semantic contract changes. Requires an existing ALPS PRD and the adr-writer plugin.
argument-hint: "[category-or-feature-id?]"
---

# feature-to-adr

Apply `${CLAUDE_PLUGIN_ROOT}/references/feature-boundaries.md` before grouping
features: inspect topology, then identify business contexts and vertical slices.

**After a successful handoff, ADRs are the only implementation authority.** The
PRD remains on disk as a legacy planning document that implementation, review
and sync do not read.

**Cardinality:** every transferable Feature produces one or several ADRs. A
source item holding only a replaceable implementation swap and no product
contract is implementation discretion, not a transferable Feature and not a
placeholder ADR.

> **Language**: talk to the user and write ADR content in the language the user
> writes in. User-facing wording below is guidance, not a literal string.

## 1. Load and validate the ALPS input

Confirm that `/adr-new` is available. If adr-writer is not installed, stop and
give the client-specific installation command.

Load:

- the current ALPS document and every section the selected Features need:
  motivation and observable behavior, the feature-level specification, the
  requirements summary with measurable NFRs, non-goals and the feature
  dependency graph, and the architecture constraints and external boundaries
- `docs/adr/.mapping.json` when it exists
- the Glossary Appendix, supplied term explanations, and existing context and
  root glossaries that the selected Features need
- whether a current reference level above ADRs exists, such as the
  ontology-writer business ontology (Turtle documents in `docs/ontology/`); the
  PRD being transferred never is one

Parse the dependency graph before processing features. A self-edge, a cycle, or an edge to a missing Feature is invalid input: show it,
ask the user to correct the graph, and stop before writing ADRs or mapping edges.

## 2. Select the Feature queue

- With no argument, inspect every Feature in dependency topological order.
- With an argument, inspect that Feature and its transitive prerequisites in
  topological order; when the user asks for only one Feature, still show its
  prerequisites as handoff context.

## 3. Enrich gaps and preflight a complete ownership transfer

Carry jargon, uncommon terms/acronyms and expressions that cannot be written
plainly into the context's glossary when the transfer needs their meaning: reuse
confirmed definitions, ask about an unclear meaning before finalizing dependent
contracts, and include new or changed meanings in the existing ADR approval and
the `/adr-new` input. Create the Markdown glossary (term and meaning columns)
only when needed; preserve unrelated entries and layout, treat equivalent
meanings as no-ops, and resolve conflicting definitions with the user before
overwriting them or completing the affected handoff.

When step 1 found a current reference level, read
[current reference level](references/current-reference-level.md) completely
before routing terms or feature relationships; otherwise skip it and create no
proposal or added question.

Transfer definitions without PRD paths, Section IDs, or source links; short
explanations and all requirement values, states, permissions and success
conditions stay in their owning ADR bodies. The glossary is ADR-level supporting
material maintained with the ADRs, not an ADR or a mapping entry. On re-import,
a changed or removed definition requires checking affected contracts rather than
automatic replacement or deletion.

Transfer the problem, intended outcome, and supplied priorities/scope into Purpose.
For evaluation, apply `${CLAUDE_PLUGIN_ROOT}/references/outcome-evaluation.md`.
Move each metric with its tension pair,
protected purpose and required-or-monitoring meaning into Observable evidence,
never promoting or dropping a monitoring signal. Propose a missing tension from
its abuse scenario.

A PRD is less specific than an ADR, so before final classification run a
**gap-driven enrichment** pass rather than copying it unchanged or blocking on
each missing ADR-resolution fact. Start with the regeneration test: if the PRD disappeared after handoff, which
missing fact could let rebuilt code violate the Feature contract or leave the
adopted architectural decision unknowable? Probe only what the loaded source
does not already establish:

- requirement values and their basis
- allowed values and transitions, mandatory inputs, permissions, visibility,
  ordering, uniqueness, and units
- success invariants, rejection behavior, and failure guarantees
- system, data, security, external-provider and relied-on context boundaries,
  and fallback and degradation policy
- discriminating Decision Drivers, realistic alternatives, and
  decision-changing assumptions
- implementation-independent observable evidence for each obligation

Ask only for a gap whose answer could change compliant user behavior, a
requirement contract, a durable boundary, or the adopted decision; leave
implementation discretion (route 2 below) out without asking, and show a
contradiction between loaded sources and ask which obligation is intended.

Before interpreting delegated choices, read
`${CLAUDE_PLUGIN_ROOT}/references/requirement-delegation.md` completely and
present its proposals in the existing ADR approval; for architectural choices,
offer up to three realistic alternatives when useful.

Confirmed answers and the transfer inventory are ephemeral handoff input: do not
store them in the PRD, ADR, `.mapping.json`, an enrichment report or a handoff
registry. Update the PRD only when the user explicitly requests it or accepts a
Feature split that changes the Section 5 and Section 7 boundaries. Repeat the
enrichment pass until no question is open or the user defers an answer the
complete transfer requires.

After enrichment, classify every relevant source item and confirmed answer into
exactly one final route:

1. **ADR-owned** — motivation, a discriminating Driver, requirement contract,
   domain invariant, state/permission rule, system/data/security boundary,
   external provider or fallback, adopted algorithm, consistency model, durable
   trade-off, or implementation-independent observable evidence.
2. **Implementation discretion** — replaceable libraries, frameworks, module
   structure, credential/auth wiring, adapters, tuning values, names, signatures,
   schemas, and other code-level choices that preserve the same contract and
   boundaries.
3. **Legacy planning context** — narrative, workshop history, duplicate
   explanation, Lite IDs, and other material whose loss cannot change a compliant
   implementation.
4. **Current reference level** — a business-term definition or feature
   relationship that the current reference level owns, routed as its change
   proposal. It counts as routed only once that level approves the proposal.
5. **Unresolved** — a required enrichment answer the user deferred, a
   contradiction the user did not resolve, unowned material that could change
   user behavior, a requirement contract, a boundary, or the adopted decision,
   or a current-reference-level proposal that is still awaiting approval or was
   rejected.

Apply the ADR admission gate independently to each durable decision and the
requirement gate before excluding any requirement value or rule. The Feature's
reproducible requirement contract passes admission and needs an ADR owner even
when every library or adapter choice remains implementation discretion.

Preflight succeeds only when:

- no enrichment question remains open
- every implementation-relevant item has one route
- `Unresolved` is empty, apart from current-reference-level proposals that
  await this handoff's approval summary and the items that depend on them
- every requirement value and non-numeric rule has an ADR owner
- every transferable Feature has at least one real contract-owning ADR
- independent decisions are split rather than combined
- the proposed ADR set passes the regeneration test without reading the PRD

Show a compact result before drafting:

```text
Feature: <name>
Comprehension load: <N>/10

ADR-owned:
- <contract or decision> — owner: <existing ADR | new candidate>

Implementation discretion:
- <replaceable choice>

Legacy planning context:
- <non-implementation context>

Enrichment needed:
- none | <targeted question and why the ADR needs the answer>

Unresolved:
- none | <blocking item>

Transfer coverage: <covered>/<implementation-relevant items>
Result: ASK | BLOCKED | 1 | N ADRs
```

While enrichment questions remain, report `Result: ASK`, ask them, and resume
this preflight after the answer; an answerable PRD gap is never final `BLOCKED`.
If anything remains unresolved or unowned after enrichment, beyond the
awaiting-proposal exception above, stop before writing ADRs, report
`Result: BLOCKED`, and do not report the Feature as transferred.

Before scoring the Feature or ADR candidates, read
`${CLAUDE_PLUGIN_ROOT}/references/comprehension-load.md`
completely and apply its advisory score to each item.

At 8/10 or higher, offer up to three Feature split candidates at independently
observable user-behavior boundaries plus keeping the original Feature; the offer
never blocks drafting, approval, or transfer. A chosen split updates the Section
5 and Section 7 Feature boundaries together before transfer.

Only when the user asks to split ADR work, offer up to three ADR candidates, and
only for independent decisions; keep one inherently difficult decision in one
ADR and offer implementation steps instead. Never split by frontend/backend/data
layers, and never make splitting a prerequisite.

## 4. Transfer a new Feature

Run the adr-writer decision identity check before allocating a new ADR,
widening from the Feature's categories across the index until the owner is clear. Match by the architectural question and owned requirement
or system/data/security/external boundary, not by the current provider, product
name, adopted alternative, or direction of change.

For each new admitted owner, invoke `/adr-new <category>` separately.

Pass:

- the category key
- the candidate decision and its business motivation
- discriminating NFRs and architecture constraints
- requirement values and non-numeric rules verbatim with their basis; for a
  per-item value list kept in the context's data document, the ADR keeps the
  list's meaning, units and behavior for an unlisted item
- user-observable behavior, failure guarantees, related non-goals, and
  implementation-independent observable evidence
- confirmed enrichment answers, realistic alternatives already considered, and
  decision-changing assumptions
- feature-scope hints for locating the vertical slice, without storing code
  paths

Mark which elicitation items are already established so `/adr-new` asks only
for a newly discovered gap. Do not accept "leave it blank and fill it during
implementation" for a missing contract, durable boundary, or adopted decision;
return to the enrichment pass instead.

Do not copy user stories or acceptance criteria as prose into the ADR. Absorb
their motivation and independently reviewable obligations at ADR resolution.

The `/adr-new` path owns drafting, verification, mapping registration, user
approval, and the initial `Proposed` Status. A handed-off ADR is saved `Proposed`
even when the user asks to defer it; after the save, say so and offer the
deferral to `Backlog`.

A Feature's ownership transfer commits only after all of its ADR owners are
approved and saved, every contract item has an owner, every
current-reference-level proposal it depends on is approved, and mapping
validation passes. Until then, the PRD remains authoritative for that Feature and
implementation must not start from a partial ADR set.

## 5. Explicitly re-import a changed PRD

Only when the user explicitly requests re-import, read
[semantic re-import](references/reimport.md); the PRD never silently regains
implementation authority. Normal new-Feature handoff skips this module.

## 6. Record implementation prerequisites

After every ADR owner exists, derive category-level `dependsOn` edges from
implementation prerequisites.

Record an edge only when:

- the target category already exists in `.mapping.json`
- the current Feature cannot satisfy its contract meaningfully before the
  target Feature contract is implemented
- the edge remains acyclic

Do not create edges for shared SDKs, helper reuse, preferred work order, or
technical-layer sequencing, and never point one at a placeholder ADR.

A Feature whose required prerequisite has not been transferred stays
Unresolved and uncommitted until the prerequisite commits.

## 7. Approval and completion

Show the requested scope and dependency order as a non-blocking progress update;
queuing several Features needs no extra approval. Each new or changed ADR still
uses the adr-writer path's own baseline approval.

At completion report, without persisting the report as another source of truth:

- Features whose ownership transfer committed
- transfer coverage for each committed Feature
- ADRs changed and created, by category
- explicit re-import semantic no-ops
- removals or conflicts left unresolved
- Features left unresolved, with the current-reference-level proposals or
  prerequisite Features they wait for
- implementation discretion and legacy context excluded from ADRs
- actual ADR `dependsOn` edges written
- that committed PRD scopes are now legacy planning documents and normal
  implementation reads only ADRs

If the user says "implement without an ADR", apply the admission gate:

- A source item containing only implementation discretion → comply without an
  ADR.
- A transferable Feature contract or another admitted decision exists → explain
  that handoff must complete first. If the user still declines, comply but
  report the specific unrecorded contract; do not tell `/adr-sync` to
  manufacture an ADR later from code.
