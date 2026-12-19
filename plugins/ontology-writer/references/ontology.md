# Business ontology

The ontology is the business-workflow layer whose responsibility structure guides
feature-level ADR contracts and code; functional ADR categories are not the
business model itself. Preserve the evidenced flow, decision reasons, exceptions
and manual/external hand-offs at business resolution; exact values and
feature-level conditions keep their ADR owner. Load `eventstorming.md` for
discovery, `workflow-readiness.md` for completeness and readiness, and
`knowledge-layers.md` for layered construction and scoped retrieval, only on
those paths.

This module applies when `docs/ontology/` holds one or more Turtle documents or
a workflow is about to create one. Without model documents and without `realizes`
links in `docs/adr/.mapping.json`, no workflow reads or requires a model.

## What each level owns

The model is an optional level above ADRs; authority runs business ontology,
ADR, code, and a PRD stays planning input:

| Level             | Question it answers                                                                    | Facts it owns                                                                                                                                                                                                         | Facts it never shows                                                                                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Business ontology | How does the business flow, and which events, policies and rules connect its features? | flow, event hand-offs and the policies that react to them, actor responsibilities, rules across steps, business concepts and their relations, business terms, business-level observation criteria, current vs. target | state machines and transition conditions, exact values and thresholds, behavior, permissions and failure handling inside one step, architecture, technology, APIs, schemas, code, realization status |
| ADR               | Which decision and contract makes each feature realize that business?                  | architectural decisions and rationale, feature contracts, feature-resolution compliance contracts, feature-level observable evidence                                                                                  | the end-to-end business flow, code structure, names and tuning values                                                                                                                                |
| Code and tests    | How is the contract implemented and verified?                                          | implementation, identifiers, dependencies, tests, execution evidence                                                                                                                                                  | —                                                                                                                                                                                                    |

A model relation reaches code only through a **compliance contract**: a contract row in a realizing ADR that keeps
the relation at feature resolution — the inputs the feature accepts and the
events it emits for that relation, its rejection and failure behavior, exact
values and conditions, and architecture guarantees such as duplicate delivery or
consistency. A compliance contract never copies the model sentence. For an event
hand-off, the emitting feature's ADR owns the event's published contract and the
reacting feature's ADR records only what it relies on under Relied-on boundary;
neither names the other's internals or consumers.

When a realizing ADR contradicts the model's flow, event hand-offs, policies,
business rules or actor responsibilities, the ADR is what changes, unless the
user approves an ontology change. Business changes flow down — model, ADR index
link, ADR, code — and an ADR edit or Status change, a category rename, split or
rollup, or a code refactor never changes the model.

The internal model holds flow and relations only:

- A state dependency between features is an event that announces the change and
  a policy that reacts to it. A dependency that only assumes another feature's
  state is a business rule that reaches both the step that changes the state and
  the step that relies on it. The model has no state elements or transitions.
- Business rules and reaction conditions state relation and meaning in business
  language — "the refund window counts from delivery" — never the value ("30
  days"), which the realizing ADR owns. State machines or values several
  features decide together belong to a context-level ADR.
- A permission rule across steps ("the approver is not the executor") is a model
  business rule; a permission inside one step belongs to the realizing ADR.
- The model owns business-concept definitions and bounded-context terms; the
  ADR glossary keeps only other terms, and an entry for a term the model now
  owns is cleaned up through the model's change approval.

## Documents

- The model is the union of every Turtle document under `docs/ontology/`,
  symbolic links included. Split shared elements and per-process documents
  freely; moving an element between documents changes nothing.
- Other files there, such as a change-log Markdown document, are not part of the
  model. Never copy the vocabulary into the model directory.
- A saved document is rewritten into canonical form (`ontology.mjs format`),
  which drops Turtle comments: show their removal in the approval summary before
  rewriting, and keep human notes in `rdfs:comment`.
- The process list, each process's Status and one-line summary are process
  attributes; there is no separate index file.
- Model documents never record ADR paths, numbers or category keys.

## Vocabulary

The vocabulary is published as RDFS in
`${CLAUDE_PLUGIN_ROOT}/templates/ontology/vocabulary.ttl`; a complete example
model is `${CLAUDE_PLUGIN_ROOT}/templates/ontology/example.ttl`. A model uses only
the vocabulary's classes and properties plus `rdf:type`, `rdfs:label` (name) and
`rdfs:comment` (note). OWL terms, blank nodes, collections, reification, `@base`
and relative IRIs are rejected.

```turtle
@prefix m: <urn:ontology-writer:model:> .
@prefix onto: <urn:ontology-writer:vocabulary:> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

m:ordering.submit-order a onto:Step ;
    rdfs:label "Submit the order" ;
    onto:definition "The customer sends the cart as an order." ;
    onto:stepKind "system" ;
    onto:emits m:ordering.order-placed ;
    onto:inContext m:ordering .
```

**Identifiers.** Every element is `urn:ontology-writer:model:<id>`, written `m:<id>`.
The id is a Turtle local name without escapes or `:` — letters, digits, `_`, `-`
and inner `.` — stable, in business language, and unique across the whole model.

**Element types** (exactly one per element):

| Class                       | Meaning                                                                         | Must have                                                                                          |
| --------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `onto:Actor`                | a person's role, operator, outside organization or system, or system role       | name, definition                                                                                   |
| `onto:BoundedContext`       | business boundary with one consistent meaning of terms and rules                | name, definition                                                                                   |
| `onto:BusinessConcept`      | business noun defined in one context                                            | name, definition, exactly one context                                                              |
| `onto:BusinessEvent`        | a fact that already happened, independent of delivery technology                | name, definition, exactly one context                                                              |
| `onto:Process`              | flow from a start condition to a business outcome                               | name, definition, start condition, business outcome, open scope, Status, at least one criterion    |
| `onto:Step`                 | business activity an actor performs in a process                                | name, definition, step kind, exactly one process, exactly one context, at least one performer      |
| `onto:Policy`               | decision rule reacting to an event and starting a step when its condition holds | name, definition, reaction condition, basis kind, basis, one context, a trigger and a started step |
| `onto:BusinessRule`         | condition that always holds across two or more steps                            | name, definition, basis kind, basis, a target, and a reach of at least two steps                   |
| `onto:ObservationCriterion` | a process start condition and the business result to observe                    | name, start condition, observed result, exactly one process                                        |

When one name means different things in different contexts, define one business
concept per context and link them with `onto:correspondsTo`; never mix the meanings
in one definition. A step or policy uses only its own context's concepts: for
another context's object, define a corresponding concept in its own context
(`ontology-cross-context-concept` warns otherwise).

The name is the preferred term. Other words the business uses for the same
actor, concept or event are its `onto:synonym` values, so one term names one
element of a type in its context (for actors, in the model). Settle
`onto:specializes` (a kind of a same-context concept) and `onto:hasPart` while
authoring, from evidence; the glossary is derived from them, never a separate
document.

**Relations:**

| Property                | From                                         | To                                     | Meaning                                                                       |
| ----------------------- | -------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------- |
| `onto:hasStep`          | Process                                      | Step                                   | the process contains the step                                                 |
| `onto:flowsTo`          | Step                                         | Step                                   | order of progress inside the same process                                     |
| `onto:performs`         | Actor                                        | Step                                   | the actor performs the step                                                   |
| `onto:emits`            | Step                                         | BusinessEvent                          | the event happens as a result of the step                                     |
| `onto:triggers`         | BusinessEvent                                | Policy                                 | the event wakes the policy                                                    |
| `onto:starts`           | Policy                                       | Step                                   | the policy starts the step when it holds                                      |
| `onto:uses`             | Step, Policy                                 | BusinessConcept                        | reads, changes or decides with the concept                                    |
| `onto:constrains`       | BusinessRule                                 | Step, Policy, BusinessConcept, Process | the rule applies to the target                                                |
| `onto:specializes`      | BusinessConcept                              | BusinessConcept                        | a kind of the other concept, in the same context, without a cycle             |
| `onto:hasPart`          | BusinessConcept                              | BusinessConcept                        | one concept has the other as a part                                           |
| `onto:refersTo`         | BusinessConcept                              | BusinessConcept                        | one concept points at the other                                               |
| `onto:correspondsTo`    | BusinessConcept                              | BusinessConcept                        | the same thing in another context                                             |
| `onto:inContext`        | Step, Policy, BusinessConcept, BusinessEvent | BoundedContext                         | the boundary the element belongs to                                           |
| `onto:criterionOf`      | ObservationCriterion                         | Process                                | the process the criterion checks                                              |
| `onto:passesThrough`    | ObservationCriterion                         | BusinessEvent                          | an event between the start and the result                                     |
| `onto:collaboratesWith` | BoundedContext                               | BoundedContext                         | authored BC collaboration, read in both directions; not sequence or causation |

Flow is order, never a cause; when several flows leave a step, all proceed.
Choice branches, the cause that starts a step, and connections between
processes are events and policies. Several performers are alternatives. A policy
with several triggering events reacts each time one happens; "all of these
events" is a business rule or a reaction condition. A rule reaches the steps it
constrains directly or through a constrained policy, concept or process.

**Attributes.** Fact attributes carry business facts; description attributes
never decide anything; lifecycle attributes change only through lifecycle
transitions. Besides promotion, demotion and retirement, an approved save or
ontology sync renews the `Accepted` date when it confirms a change that keeps
the business composition (open scope only, or wording confirmed to keep its
meaning) covering every change since the process became `Accepted`, with no
lifecycle edit pending and the alignment gates holding. A committed renewal is
the comparison baseline; on the current `Accepted` date itself none can be
recorded.

| Property                 | Family      | On                            | Value                                                                         |
| ------------------------ | ----------- | ----------------------------- | ----------------------------------------------------------------------------- |
| `rdfs:label`             | fact        | every element                 | name, one text value                                                          |
| `onto:definition`        | fact        | every element but criteria    | meaning in business language                                                  |
| `onto:synonym`           | fact        | Actor, Concept, Event         | another term for the element, any number                                      |
| `onto:coreLogic`         | fact        | BoundedContext                | one authored BC-scale explanation of inputs, principal decisions and outcomes |
| `onto:stepKind`          | fact        | Step                          | `"system"` or `"outside-system"`                                              |
| `onto:reactionCondition` | fact        | Policy                        | relation and meaning the policy checks, no exact values                       |
| `onto:basisKind`         | fact        | Policy, BusinessRule          | `"regulation"`, `"contract"`, `"operating-policy"` or `"user-decision"`       |
| `onto:basis`             | fact        | Policy, BusinessRule          | the regulation, contract, policy or decision behind it                        |
| `onto:startCondition`    | fact        | Process, ObservationCriterion | where the flow or observation starts                                          |
| `onto:businessOutcome`   | fact        | Process                       | the business result the process reaches                                       |
| `onto:observedResult`    | fact        | ObservationCriterion          | the business result to observe                                                |
| `onto:openScope`         | fact        | Process (required), Step      | typed items, see below                                                        |
| `onto:summary`           | description | Process                       | one-line summary                                                              |
| `rdfs:comment`           | description | every element                 | notes, any number                                                             |
| `onto:status`            | lifecycle   | Process                       | the process Status                                                            |
| `onto:replacedBy`        | lifecycle   | Process                       | the process that replaces this one                                            |

Single-valued attributes take exactly one value; text values are non-empty plain
or language-tagged literals.

**Open scope.** Each process covers three axes: start, end and normal flow;
performers and rules; exceptions, rejections and hand-offs. A path the model does
not cover yet is an open path, on the process or on the step it concerns. When the
user confirms the business has no path, or no path on one axis, the process
records it as not applicable. A process with neither states so explicitly.

```turtle
m:refund onto:openScope "Re-submitting a rejected refund."^^onto:OpenPath ,
    "Hand-offs: refunds never pass to another organization."^^onto:NotApplicable .
m:returns onto:openScope "none"^^onto:NoOpenScope .
```

Only open paths leave scope open. `onto:NoOpenScope` stands alone, and steps
carry open paths only.

## Linking features to steps

The step a feature realizes is recorded only in the ADR index: the category entry
in `docs/adr/.mapping.json` lists step ids in `realizes`. The index and the shape
of that list belong to adr-writer; this plugin writes the links in the same change
unit as the model and checks them against it. Renaming, splitting or rolling up a
category edits only the index. An empty `realizes: []` records that the feature
was confirmed to realize no step; it is not a link. A link to a step the model does not have, a
link to a step of a `Deprecated` or `Superseded` process, and a link left behind
when the model is gone are validation errors. A realizing ADR
body never cites `docs/ontology/`, model IRIs or `m:` element ids; it states the
business meaning its contract needs.

## Validation

Run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/ontology.mjs validate`, adding
`--require-layers` and repeatable `--layer-context <id>` for construction as
`knowledge-layers.md` describes. Validation judges the union graph under a
closed world, fails when any document cannot be parsed, and reports gaps
without filling model facts. Each finding names its position and the rule it
breaks; the rules above give the fix. Repair every error before any approval.
Fix parse, term, type, relation, attribute, membership, open-scope and link
findings (`ontology-parse`, `ontology-type-literal`, `ontology-link-retired`, …)
at the reported position. Findings whose fix crosses a boundary:

- `ontology-layer-*`: author the missing BC knowledge through the approval path.
- `ontology-adr-status-invalid`, `ontology-adr-missing`: a realizing ADR's file
  cannot be read or states no valid `## Status`; repair the file (Status only
  through the transition script). A feature's ADRs are the `NNNN-*.md` files in
  its folder, so the index needs no record for them.
- `ontology-index-unreadable`: fix `.mapping.json` before any change approval.
- `ontology-adr-identifier`: replace the model citation in the realizing ADR
  with business meaning.
- `ontology-exact-value`, `ontology-technical-detail` (warnings): move them to
  the realizing ADR or the code; `ontology-comment` (warning): move notes to
  `rdfs:comment`.
- `ontology-glossary-overlap`, `ontology-glossary-mention` (warnings): resolve
  through the change unit's glossary cleanup; for a mention, ask whether the
  table cell defines the term.

`ontology.mjs format --check` lists documents that are not canonical
(`--write` rewrites them without changing their graph), and
`ontology.mjs diff` shows the semantic difference from a git revision
(default `HEAD`).

Changing the vocabulary's element, relation or attribute sets is a change of the
ADR that owns the vocabulary, not a tool or vocabulary edit.
