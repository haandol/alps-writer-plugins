# ADR concepts — how ADRs work in this project

**Read this before writing, reviewing, or changing an ADR.** It states the principle the authoring rules follow from, how a decision moves through the cycle, and which artifact owns which fact. [`README.md`](./README.md) is the index and template; the detailed rules live in [`authoring-rules.md`](./authoring-rules.md) and [`structure.md`](./structure.md).

## The abstraction ladder — the principle every rule follows from

PRD, ADR, and code are **the same system at three resolutions**, like the zoom levels of a C4 diagram, and each level's value comes from what it **refuses to show**.

- **ALPS PRD** (zoom out) — WHAT / WHY, the user's view: "Add email signup. Target +10% new-signup conversion"
- **ADR** (middle) — HOW, the architectural view: "JWT rotates as a short-lived access token plus a 7-day refresh"
- **Design docs / tokens** (middle) — HOW, visual and interaction: "Primary color, input field height 48px, error toast pattern"
- **Code / AGENTS.md** (zoom in) — HOW, detailed implementation: "File structure, signatures, connection pool size, setup commands"

**The goal: a reader can load one level and stop there** ("why a 7-day refresh window?" needs no code; "how is rotation implemented?" needs no PRD). That holds only while each level keeps its own resolution, which the [exclusion rules](./authoring-rules.md#what-to-exclude-from-an-adr) protect. Two failure modes:

- **Detail leaking up into the ADR** (signatures, field types, pool sizes, pseudocode) — the ADR asserts things the code may already have changed, so it cannot be trusted alone.
- **A requirement leaking out of the ADR** ("the PRD or code has the number, so drop it") — code shows enforcement and the PRD user intent, but neither holds the admitted contract and rationale. This costs more, so [the requirement gate](#the-requirement-gate-comes-before-any-exclusion-filter) comes before any exclusion filter.

> **The single-level read test**: can this level be read alone and answer its own question — with nothing in it that belongs to a level below, and nothing missing that no other level holds?

### Harnesses are removable; artifacts are authoritative

`Purpose` carries the judgment context for unspecified details; the requirement
contract fixes what must hold ([`authoring-rules.md` "Reading order"](./authoring-rules.md#reading-order--intent-before-detail)).
Skills, hooks, reviewers, reports and evals are a removable harness over the
ladder, not another rung: removing the plugin leaves each level readable.

**Never maintain the same information as two current authorities.** Before handoff, the PRD owns the planning intent. `/feature-to-adr` transfers every implementation-relevant obligation into ADRs and proves that nothing required was left behind. After that commit, the ADR set is the only implementation authority and the PRD remains a legacy planning document that implementation, review, and sync do not read. A user may explicitly re-import a changed PRD; the importer compares it with the current ADR target state and proposes only semantic contract changes, and repeating equivalent input is a no-op. The one deliberate overlap is a requirement contract in the ADR and its enforcement in code — [different things, not a duplicate](#requirements-live-in-both-the-adr-and-the-code--and-the-adr-comes-first).

Design token values go to the design docs; function signatures and file paths go to the code and its docstrings.

### Optional terminology support at the ADR level

A context's own `docs/adr/<context>/glossary.md` keeps the confirmed meanings
that context uses, so each context stays readable on its own; the root
`docs/adr/glossary.md` keeps terms that mean the same everywhere. Create one only
when a jargon term, acronym or hard-to-explain expression needs it; it is not an
indexed ADR or a DDD exercise. Ask the user when a needed meaning is unclear,
include new or changed meanings in the existing ADR approval, and resolve
conflicting meanings before replacing them. The ADR body keeps short first-use
explanations and every requirement, so a glossary edit cannot silently change a
contract.

### Optional business ontology level above ADRs

A repository may keep a **business ontology** above its ADRs: one or more
Turtle documents in `docs/ontology/`. Then the levels with a current authority
depend in this order — business ontology, ADR, code — and a PRD stays
planning input. The model answers how the business flows across features: flows,
event hand-offs and the policies that react to them, actor responsibilities,
business rules across steps, business concepts and terms, and business-level
observation criteria. State machines, exact values, detailed conditions,
permissions and failure guarantees inside one step, and architecture stay in ADRs.

ADRs remain the only implementation authority. A model relation reaches code only
through a compliance contract in a realizing ADR, written at feature resolution.
When a realizing ADR contradicts the model's flow, event hand-offs, policies,
business rules or actor responsibilities, the model is the reference and the ADR
changes unless the user approves an ontology change. ADR edits, category moves and
code refactors never change the model. In such a repository the model owns
business-term definitions, so the glossaries keep only other terms. Without model
documents nothing in this section applies. The model is kept with the separate
ontology-writer plugin, whose `references/ontology.md` holds the vocabulary
and validation rules; ADR Writer never reads the model.

### Named applications of the same test

Each name below is this test applied at a different moment; reviewers cite them by name.

- **ADR admission gate** — before creating or updating an ADR: is this a durable decision, or only one replaceable implementation means?
- **Decision identity check** — after admission, before a new ADR: does an existing ADR already own this architectural question and boundary?
- **Regeneration test** — finishing or reviewing an ADR draft: delete all code — can requirement-honoring code be rebuilt from this ADR?
- **Requirement gate → code-readthrough → litmus** — writing each line: which level owns this one fact?
- **Stability gradient** (`Code >> ADR >> PRD`) — after the fact: did a volatile-level change drag a stable level with it?
- **`Spec violation` vs `Impl-fact mismatch`** — reviewing an implementation: which level must change to resolve this disagreement?

## The ADR admission gate — decide whether an ADR should exist

Line-level filters cannot repair an ADR whose **core subject is already at code resolution**. Before writing a new ADR, updating one because code changed, or raising code as an undecided decision, apply the **ADR admission gate** and its **implementation substitution test** ([`authoring-rules.md` "ADR admission gate"](./authoring-rules.md#adr-admission-gate--decide-whether-the-decision-belongs-here)): a choice another library, SDK, framework, module structure or adapter could replace under the same contract and boundaries stays in code.

## The decision identity check — update before create

After admission, the **decision identity check** ([`authoring-rules.md` "Decision identity check — update before create"](./authoring-rules.md#decision-identity-check--update-before-create)) decides whether an existing ADR already owns the architectural question: one logical decision is one current-state ADR, and `/adr-rollup` repairs legacy chains.

## What an ADR covers — the gray zone between business and code

An ADR fills the gray zone between **business requirements (WHY)** and **code (WHAT/HOW)**, and only that: the rationale code cannot show, plus **the requirement contract the result must honor.**

**What belongs to the gray zone:**

- Among **several approaches** to the same requirement, **why this one was chosen** (alternatives and adoption rationale)
- **Cross-cutting decisions** invisible unless gathered in one place (the token rotation policy, the key design pattern, a whole state machine)
- How a business rule is **translated into system behavior** ("7-day grace period after signup" → which triggers, tables and state values express it)
- **Requirement values** — max turns, count limits, retention periods, size caps, response targets — that a developer changing at will would violate, recorded verbatim with their basis; tuning values chosen for performance stay out ([criteria](./authoring-rules.md#concrete-numbers--keep-requirement-values-drop-tuning-values))
- **Non-numeric requirements** — allowed value sets and transitions, mandatory fields, permission and visibility rules, ordering and uniqueness, units of money or time — kept by the same question. **Split enums — the allowed set and transitions belong to the ADR, the identifier name and representation to the code** ([`authoring-rules.md`](./authoring-rules.md#non-numeric-requirements--value-sets-mandatory-fields-permissions-ordering))
- **Conceptual relationships** between domain models ("Flashcard and Vocabulary are linked by phrase hash", not field definitions)
- The **fallback / degradation policy** for an external system or service
- The **intended trade-offs and risks** a decision carries

**What does not belong** — anything an agent can learn by reading the governed code that is **also not a requirement**: responsibilities, signatures, field types, design patterns, directory layout, error wording, env var names, pseudocode, tuning values. Code, docstrings and AGENTS.md own them; copying them into an ADR only accumulates drift ([forbidden/keep tables](./authoring-rules.md#what-to-exclude-from-an-adr)).

### The regeneration test — the single standard for ADR completeness

An ADR's goal is **not to reproduce the same code, but to make regenerated code satisfy the business requirements.**

> If all the code were deleted and only this ADR survived, could someone read it and rebuild code that honors the requirements exactly?

- **Implementation, structure, and names may differ** — they are not in the ADR, so they are discretionary.
- **Nothing the result must honor may be missing** — if it is, the regenerated code violates a requirement.

Write each obligation independently with implementation-independent **observable evidence**: the result a reviewer sees when it is met or violated — not a test plan, since tests, commands, files, libraries and internal data representation stay below ADR resolution. Implementation review derives a disposable Evidence Package from these rows. Document review establishes reviewable completion criteria; code paths, actual assertions and execution evidence establish implemented completion (`authoring-rules.md` "Intent completeness and provability").

This test takes precedence over the code-readthrough test below ([full definition](./authoring-rules.md#what-an-adr-must-satisfy--the-regeneration-test)).

### Requirements live in both the ADR and the code — and the ADR comes first

A requirement that also lives in the code stays in the ADR: **the ADR is the contract** ("a chat session is capped at 7 turns — pricing policy") and **the code its enforcement**. Code alone shows "7 turns today", **not whether that is a contract or a value the implementation happened to pick.**

Changing that value changes a system behavior requirement, so **fix the ADR first (plus one line in `decision-log.md`, since it is major), then bring the code into line** — even for a single constant. A tuning value absent from the ADR carries no such order ([details](./authoring-rules.md#requirements-live-in-the-code-and-in-the-adr--layers-not-duplication)).

### The requirement gate comes before any exclusion filter

Ask the **requirement gate** first — "if this fact were missing, could code rebuilt from the ADR alone violate a requirement?" YES means **keep it unconditionally**. Only a line that failed the gate meets the **code-readthrough test** — "would an agent reading the code this ADR governs discover this fact?" YES → leave it out (the code is the source of truth); NO → a gray-zone candidate that must still pass [the litmus test](./authoring-rules.md#the-requirement-gate-and-two-filters). Only what the gate kept plus what passed both filters stays in the body.

## Dependencies run one way; references are written in neither direction

PRD → ADR → code is a **one-way ownership transfer followed by a logical dependency.** Before handoff the PRD supplies planning intent; after it, ADRs own the implementation contract, code depends on them and the PRD is a legacy planning document. A later PRD edit has no effect until the user explicitly re-imports it — a semantic comparison against the ADRs — and approves an ADR contract change.

References are **written on neither edge (PRD↔ADR, ADR↔code)**:

- **No ADR → code references**: never write files, functions, or line numbers in an ADR ([folder level only](./authoring-rules.md#code-references--folder-level-only)).
- **No code → ADR references**: never put an ADR ID or path in comments, constants, or imports. ADR numbers move through split / rollup / supersede, which would force code edits when no decision changed.
- **No ADR → PRD references**: never write an ALPS file path, section number, or feature ID in the ADR body (Purpose and Related included). An ADR _absorbs_ the PRD's motivation but never _points at_ it, so it stands alone when the legacy PRD is stale, moved, or absent. Never copy the PRD's user stories or acceptance-criteria prose either; transfer independently reviewable obligations at ADR resolution.
- **ADR → [data document](./authoring-rules.md#data-documents--values-that-repeat-per-item) only**: the data document never points back, and code never reads it.
- **No PRD → ADR references**: an ALPS document never names an ADR ID or path. Handoff evidence is ephemeral, and the legacy PRD does not track downstream artifacts.
- **An ADR decision change changes the code; a PRD edit alone changes nothing after handoff.** Only an explicit re-import may propose an ADR contract change, and the existing ADR stays authoritative until that change is approved. A code change never drags the ADR, nor an ADR change the legacy PRD.
- **A business ontology, when present, sits above ADRs under the same one-way rule**: the model records no ADR paths, numbers or category keys, and a realizing ADR body records neither the model's file location nor its element identifiers. The only link is the category's `realizes` list in `.mapping.json`, so category renames, splits and rollups never touch the model.
- **Each context stays readable without the linkage layer**: a context's ADR bodies, read with the code they govern, explain each other without another context's documents, the mapping or another repository. A dependency's meaning lives in the dependent ADR's Relied-on boundary; the mapping only indexes and orders.
- **The only linkage is the external mapping layer**: [`docs/adr/.mapping.json`](./structure.md#the-adr-registry-mappingjson) holds category metadata and the `dependsOn` between categories; the ADRs of a category are the `NNNN-*.md` files in its folder, each carrying its own Status and `Summary:` line. It stores **no PRD reference** (adr-writer does not reference ALPS) and no code paths (the code is searched for as needed).
- **Verifying the stability gradient**: change frequency follows `Code >> ADR >> PRD` while the PRD is active planning input, and `Code >> ADR` after handoff, where a legacy PRD revision enters only through explicit re-import. A volatile-layer change that drags a stable layer means an arrow is drawn wrong — usually an ADR holding code detail, code holding an ADR ID, or an ADR holding an ALPS path.

## Kinds of decisions an ADR covers

Write an ADR when the decision falls into one of these.

| Kind                     | Examples                                                                                                        |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- |
| **Domain decisions**     | Login or payment model, permission scheme, core domain entity relationships and state machines                  |
| **Infrastructure**       | Deployment topology, cache ownership/consistency policy, monitoring boundaries, CDN/image handling policy       |
| **Data decisions**       | DB key design (PK/SK/GSI), single-table vs multi-table, migration safety policy                                 |
| **External integration** | Choosing an external service/provider/model (for example GPT-5.6 through Bedrock) and its degradation policy    |
| **Security and ops**     | Security trust boundaries, token rotation policy, audit scope, backup/recovery RPO and RTO                      |
| **UX architecture**      | Routing ownership, client/server state boundary, design system adoption — specific state libraries stay in code |
| **Migration**            | API compatibility policy, backfill safety, acceptable downtime                                                  |

ADR folders follow **two axes: DDD domain (bounded context) × feature (vertical slice)** — the top-level folder (`docs/adr/<context>/`) is a bounded context and a sub-folder (`<context>/<feature>/`) one user action's vertical slice, onto which an ALPS Section 7 feature maps 1:1 (or onto the flat context folder when there is only one feature). Technical-layer folders, subdomain classification and cross-cutting contexts: [`structure.md`](./structure.md#directory-structure--ddd-domain-bounded-context--feature-vertical-slice).

## What an ADR is not (anti-patterns)

Do not turn these into ADRs:

- **Bug-fix decisions** — "added a null check to this function"; the code and the commit message suffice
- **Style/formatting changes** — Prettier or ESLint rules belong in the PR description or CONTRIBUTING.md
- **Dependency patch upgrades** — `lodash 4.17.20 → 4.17.21`; a major upgrade (`React 17 → 18`) is an ADR candidate
- **Replaceable implementation choices** — libraries, SDKs, adapters, credential wiring and module structure that the [ADR admission gate](#the-adr-admission-gate--decide-whether-an-adr-should-exist)'s implementation substitution test finds replaceable
- **Refactoring** — a behavior-preserving structural change (extracting a function, renaming, relocating modules) belongs to the coding agent's plan; a refactor that **changes the decision itself** (the adopted alternative, a state machine or key design, an external-dependency fallback) updates the relevant ADR
- **Temporary experiments and POCs** — write the ADR once the decision is settled
- **Personal working guides** — conventions such as "this module always lives under internal/" belong in AGENTS.md or README

When the judgment is ambiguous, apply [the requirement gate and two filters](./authoring-rules.md#the-requirement-gate-and-two-filters).

## Status

```mermaid
stateDiagram-v2
    [*] --> Proposed: /adr-new
    [*] --> Backlog: /adr-new, user deferred it
    Backlog --> Proposed: user schedules it
    Proposed --> Backlog: user defers it (unimplemented)
    Backlog --> Deprecated: dropped
    Backlog --> Superseded: replaced
    Proposed --> Accepted: /adr-impl (implementation + tests + final review PASS)
    Proposed --> Deprecated: dropped before implementation
    Proposed --> Superseded: replaced before implementation
    Accepted --> Proposed: decision changed, awaiting reimplementation
    Accepted --> Deprecated: retired with no replacement ADR
    Accepted --> Superseded: the decision topic forked
    Deprecated --> [*]
    Superseded --> [*]
```

| Status     | Meaning                                                                                                                           |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Backlog    | Recorded and approved but **not a development target yet**, so not a current contract (see Backlog below)                         |
| Proposed   | Even when the decision itself is agreed, **the code implementation or its completion review is not finished**                     |
| Accepted   | **Implementation complete**: the behavior exists, required tests pass, and the final necessity/sufficiency review returned `PASS` |
| Deprecated | No longer valid; retired with no replacement ADR                                                                                  |
| Superseded | Replaced by a new ADR, named as `Superseded by [ADR XXXX](link)`                                                                  |

### Automatic transition rules

The cycle updates Status; nobody asks about it or changes it by hand.

- `/adr-new` (also when `/feature-to-adr` delegates to it) saves a new ADR as `Proposed`; never ask the user "shall I make it Accepted?" Only `/adr-new` saves one as `Backlog`, when the user explicitly defers it.
- When `/adr-impl` completes implementation, required tests, verified refactoring, and the final `/adr-impl-review` with `PASS`, it updates Status to `Accepted` without separate confirmation.
- `/adr-sync` reverts an `Accepted` ADR to `Proposed` when its behavior or tests are absent. It does **not** promote a `Proposed` ADR merely because code and tests exist — the final review result is not persisted in the ADR or mapping — and routes that case to `/adr-impl` to complete the review gate.
- **When a requirement change changes the decision of an `Accepted` ADR** (even in place, if the decision's direction changed — see [`authoring-rules.md` "Changing an ADR — edit-in-place vs supersede"](./authoring-rules.md#changing-an-adr--edit-in-place-vs-supersede)), revert Status to `Proposed` until code, tests, and the final implementation review reflect it; `/adr-impl` then promotes it again. A supersede instead marks the old ADR `Superseded` and starts the new one as `Proposed`. Removing or correcting stale implementation detail does not change the admitted decision, so it keeps `Accepted`.
- Record the date with the transition: `Accepted (YYYY-MM-DD)`, `Deprecated (YYYY-MM-DD)`. **The parentheses hold the date only** (`adr-structure-lint` reports anything else as `date-only`). `Superseded` carries the successor link instead. `Proposed` and `Backlog` carry no date; the body's `Date:` is the authoring date.
- A `Proposed` or `Backlog` decision dropped or replaced before implementation moves straight to `Deprecated` or `Superseded`, never through `Accepted`. `Deprecated` and `Superseded` are final.
- Never use informal statuses such as `Implemented`, `Done`, or `Completed`.

### Backlog — recorded but not scheduled

`Backlog` keeps a decision the user has settled but not scheduled, so its rationale and contract stay findable in ADR search and lists (shown with their Status) without becoming a development target. Every move into or out of it starts from an explicit user request or an approved retirement: implementation completion, `/adr-sync`'s Status corrections, `/adr-import`, `/adr-rollup` and ontology change propagation never move an ADR into or out of `Backlog`.

- **Saving.** A Backlog ADR passes the same admission gate, decision identity check, authoring rules, structure checks and approval as any new ADR. It answers only a question no current ADR owns: a deferred change to an existing ADR's decision is not a Backlog ADR — it updates the owner when it is developed. A decision whose contract the repository already implements, even in part, is not saved as `Backlog`.
- **Deferring.** `Proposed → Backlog` happens only on the user's request, through `adr-status-transition.mjs <adr> Backlog`. It is refused, writing nothing, for an ADR that was ever `Accepted` (its committed history shows the state; the refusal names the commit), in a shallow clone (fetch the full history first) or when the history cannot be read. Outside version control only the implementation check applies. An ADR whose contract is partly implemented is not deferred either: finish the implementation or remove it, then ask again. `Accepted → Backlog` and `Backlog → Accepted` are never allowed.
- **Scheduling.** `Backlog → Proposed` happens when the user makes the decision a development target: naming the Backlog ADR to `/adr-impl`, or naming a category whose current ADRs are all Backlog (which schedules each of them). Naming a category that also holds a `Proposed` or `Accepted` ADR leaves its Backlog ADRs where they are and names them in the result. Before promoting, compare the ADR with the current index and repository — an ADR that came to own the same question, a vanished prerequisite category, an assumption that no longer holds, and the business context where a model exists. A needed revision goes through the ordinary ADR change approval first; if the user rejects it, the ADR stays `Backlog` and nothing is implemented.
- **Gate.** In the prerequisite gate a Backlog ADR neither completes nor blocks a category that has a current decision: a category is complete with at least one `Accepted` and no `Proposed` ADR. A prerequisite category whose current ADRs are all Backlog blocks downstream work and its `Accepted` promotion; that is not an index repair — the resolution is to ask the user once whether to schedule it, never to promote it unasked. An `Accepted` category over a Backlog-only prerequisite is reported like one over a `Proposed` prerequisite. A development-target ADR whose contract or Relied-on boundary presumes a Backlog decision is not complete until that decision is `Accepted`; implementation stops before promotion and names it.
- **Not a current contract.** Code is never required to implement a Backlog contract. The business model never reads one: no ontology query, view, change propagation or alignment review shows, binds, revises or counts it, and saving one adds no `realizes` link. A new ADR another workflow delegates is saved `Proposed` and deferred afterwards. Code that already implements one is reported, with its Status left unchanged, so the user can schedule it and run the completion review.

### Where evolution history lives — decision-log.md

The ADR body keeps the current decision and every still-valid reason, so it reads alone. **Three layers preserve different things**: the ADR body = current state / `decision-log.md` = the timeline of major changes / Git = the verbatim diff. Edit-in-place versus supersede: [`authoring-rules.md` "Changing an ADR — edit-in-place vs supersede"](./authoring-rules.md#changing-an-adr--edit-in-place-vs-supersede); what to log: [`authoring-rules.md` "Decision log (decision-log.md)"](./authoring-rules.md#decision-log-decision-logmd); file policy: [`structure.md`](./structure.md#decision-log-decision-logmd--a-convention-file-not-registered-in-the-mapping).

<!-- adr-writer:rules-version 0.20.1 — seeded by /adr-new. `adr-structure-lint` warns when this trails the installed plugin; refresh with /adr-new (it re-seeds a stale doc set). Keep this line on re-seed. -->
