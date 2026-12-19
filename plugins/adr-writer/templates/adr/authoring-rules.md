# ADR authoring rules and review checklist

What goes into an ADR body and what stays out. The principle these rules follow from, the gray zone, and the dependency model: [`concepts.md`](./concepts.md). Directory and mapping policy: [`structure.md`](./structure.md). The directory index and the ADR template: [`README.md`](./README.md). Terminology and glossaries: [`concepts.md` "Optional terminology support at the ADR level"](./concepts.md#optional-terminology-support-at-the-adr-level).

**Every rule here asks whether a fact belongs to the ADR's resolution** ([`concepts.md` "The abstraction ladder"](./concepts.md#the-abstraction-ladder--the-principle-every-rule-follows-from)): implementation detail stays out, and every requirement stays in.

## ADR admission gate — decide whether the decision belongs here

Apply this gate **before creating an ADR, before updating one because code changed, and before classifying code as an undecided decision**; line-level filters cannot rescue an ADR whose core subject is a library or wiring choice.

Keep the decision at the ADR level only when it changes at least one of:

- a requirement contract, domain invariant, allowed state/transition, permission, or visibility rule
- a system boundary, deployment topology, data/key design, or security trust boundary
- the adopted external system, provider, or model and its fallback/degradation policy
- an algorithm, consistency model, or operating trade-off that constrains multiple implementations

Then ask the **implementation substitution test**:

> Could a developer replace this library, SDK, framework, middleware, module layout, credential-loading mechanism, signer, or adapter while preserving the same requirement contract, system boundaries, trust boundaries, and accepted trade-offs?

- **Yes → implementation detail.** Do not create or update an ADR. Keep the choice and its verification in code, tests, dependency metadata, or project conventions.
- **No → architectural candidate.** Continue with the requirement gate and the two line-level filters below.

For example, "use GPT-5.6 through Amazon Bedrock as the external model/provider boundary" and "private boards are visible only to invited members" are ADR-level; which SDK client, wrapper, request builder or retry helper performs the call, and which middleware or authorization library performs the check, are code-level.

A technology name alone decides nothing: a provider/model selection fixes an external boundary, while a library or authentication adapter usually stays replaceable. A choice whose change would make behavior-preserving code work drag an ADR edit fails the **stability check** and belongs one level down.

An existing ADR whose core subject fails this gate gets a retirement proposal, not a wording cleanup, and its useful implementation guidance moves to code or project documentation. An unrecorded implementation choice in code needs no ADR; review or sync raises it as `Undecided behavior` or `New ADR needed` only when it passes this gate.

## Decision identity check — update before create

Admission answers **whether an ADR should exist**, not **whether the requested decision already has one**. After admission, run this check before creating a category, allocating the next number, or drafting a new file:

1. Pick the categories that can own the request from `.mapping.json` (category metadata) and compare the request with their ADR summaries (each ADR's `Summary:` line; `adr-index.mjs list --category <key>` prints a category's ADRs with Status and summary). Then search the request's terms (`adr-search.mjs --query`) so a renamed or miscategorized owner elsewhere is not missed. Widen to other categories — the whole index (`adr-index.mjs list`) if needed — while the owner is unclear or the change spans boundaries; an empty search does not prove the decision is new.
2. Read every plausible ADR body. Identify a decision by the architectural question it answers and the requirement, system, data, security, or external boundary it owns — never by its current provider, product name, adopted alternative, or direction of change.
3. If one existing ADR can be rewritten as a single current-state record, update it in place: keep its path and number, refresh its body and its `Summary:` line, record a major transition in `decision-log.md` when required, and return an implemented `Accepted` ADR to `Proposed` before changing code.
4. Create a new ADR only when no existing ADR owns the topic, or when the topic forks so multiple decisions must remain independently valid and separately referenceable. When unsure, update the existing ADR.

A `Backlog` ADR owns its question too: a request answering it schedules or revises (through the ordinary change approval) that ADR instead of creating another. A deferred change to a question a current ADR owns is not a Backlog ADR; it updates that owner when developed.

A provider replacement, or its reversal, evolves the same provider-boundary ADR; so does a change of Decision Drivers or adopted alternative.

**Do not create a new ADR and immediately supersede or deprecate the old one merely to preserve history.** The current body owns the present decision, `decision-log.md` owns major transitions, and Git owns the verbatim diff.

## Resolving conflicting accounts of a decision

For the same obligation and scope, prefer the later recorded or committed
semantic change, never file time, formatting, moves, numbering or a stricter
value. Current explicit user intent wins; a newer implementation alone is only a
default candidate to confirm, and unclear chronology stays a visible question.
Recency never changes decision ownership, merge scope, Status gates or
destructive approval. Unaffected requirements, still-valid rationale,
unresolved obligations and concurrent edits survive.

## What an ADR must satisfy — the regeneration test

An ADR's goal is **not to reproduce the same code, but to make regenerated code satisfy the business requirements.** Completeness reduces to one question:

> **Regeneration test**: "If all the code were deleted and only this ADR survived, could someone read it and rebuild code that honors the business requirements exactly?"

- **Implementation, structure, file layout, and names may differ** — they are the implementer's discretion, and an ADR must not pin them.
- **Nothing the result must honor may be missing** — a missing one makes regenerated code violate a requirement, which is an ADR defect.

### Reviewable contract rows and observable evidence

Write each requirement-contract row as **one independently reviewable obligation**. Do not bundle values, permissions, transitions, or failure guarantees into a sentence whose partial implementation could look complete.

For each obligation, record implementation-independent **observable evidence**: the result that distinguishes a conforming implementation from a violating one. Example — requirement "Free plan users upload at most 5 files per month"; evidence "the sixth upload in one month is rejected and the stored file count remains 5". Evidence is a review oracle, not a test prescription: name no test files, commands, libraries, functions, classes, fixtures, internal tables, or data representations.

**Metric signals keep their intent.** A metric is only a proxy: optimized alone, it can rise while the purpose is defeated. When the outcome is judged or improved through a metric, record it under Observable evidence with the purpose it stands for, and always propose a **tension metric** derived from an abuse, shortcut or opposite-failure scenario: it protects the same purpose and worsens when the primary metric is pushed up that way (resolved-request rate with incorrect-answer or unjustified-refusal rate). Record the adopted pair with that scenario. Mark each signal **required** (a confirmed condition with its value and basis) or **monitoring** (observed, not a gate). Keep a transferred pair together; never promote a monitoring signal into a required row or drop it as non-binding. The user decides adoption; do not invent a target or block the ADR on a declined candidate. Calculation code, dashboards and run results stay below ADR resolution.

### Relied-on boundaries — each context stands on its own

At any snapshot, a context's ADRs with the code they govern must explain each other without another context's documents, the root `.mapping.json` or another repository. When a decision relies on another context, repository or external system, record under **Relied-on boundary** in the requirement contract:

- the received or called element (event, command, query, API) in business terms, and the context or system providing it
- the meaning and values relied on, with their units
- ordering, duplicate-delivery, availability and failure assumptions, and what this context does when they fail (under Failure guarantees)
- how this context translates the element into its own language, when the meanings differ

Example: "Shipping relies on Ordering's _order paid_ event: one event per paid order, carrying the order identifier and the paid amount in KRW; it may arrive more than once and out of order. Shipping creates at most one shipment per order and treats a repeated event as already handled."

**Keep the relied-on surface minimal.** A fact about another context, repository or external system stays only when all three hold: its change would change this decision's behavior or verdict; it is a published event, command, query or API meaning, not the provider's internal state, field, processing step or data row; and it is declared under Relied-on boundary. A mention that only locates something names the element and stops. When the decision seems to need a provider's internals, propose the published contract to the provider's ADR instead of copying them. Never prescribe how another context behaves: state what this context relies on and does when that assumption fails. Narrow a dependency by relying on a more stable published element, never by blurring a value or assumption that passed the requirement gate. An approval summary names each cross-context dependency the change adds or removes, with its basis. A providing ADR states its published contract and never names its consumers; a cross-cutting decision carries no single feature's rule; `dependsOn` lists only decisions that must be implemented first, and a cited decision in the same context is a Related link.

Record only the relied-on part, in this context's words. The providing ADR owns its contract: a disagreement is a contradiction resolved against the owner, never by editing the owner from the copy. `dependsOn` and Related links order and navigate but replace none of this content. When you change a contract that another category's Relied-on boundary restates, find those categories (reverse `dependsOn` and a search for the element) and check or update their rows in the same change unit, naming them in the approval summary.

**No single point of change.** Adding or moving a decision must not require editing any ADR body it does not own; an ADR registers by its file and carries its own Status and summary, so not even the `.mapping.json` index changes, the way a module that is discovered automatically needs no entry in a hand-kept registry. Only a new category adds its metadata entry. A parent, providing or cross-cutting ADR therefore lists no child, sibling or consumer ADRs in Related or the body. A growing set (features, skills, categories) appears only in an ADR whose decision depends on that set. A Superseded ADR and its successor may link each other; that link records the lifecycle, not a dependency.

**Coupling: minimal inside a context, removed across contexts.** Inside a bounded context, keep links and `dependsOn` to what the decision needs. Across contexts, remove coupling by default:

- never link another context's ADR file from Related or the body; when the decision cannot stand without another context's published element, name that element and its providing context in business terms under Relied-on boundary, which survives any move, split or renumbering of the provider's ADRs
- when several ADRs in one context rely on the same external element, one ADR in that context owns the translation and the others rely on that same-context decision, so a provider change updates one ADR per consuming context
- when all of a decision's cross-context dependencies point at one other context, or two contexts rely on each other, first propose re-placing the decision in the context it actually belongs to; a move follows the document-management approval path

In a multirepo system each repository keeps the ADRs for its own code and records dependencies on other repositories the same way; a link to another repository's documents is navigation, never a prerequisite for understanding. No business ontology is needed; one, when present, helps verify the boundaries against the cross-context flow.

### Intent completeness and provability

The regeneration test also asks whether completion can be judged from the
contract. Connect the user's problem and intended outcome in Purpose to the
decision's independent obligations, each with enough starting conditions/input,
observable result and pass/fail meaning to distinguish a conforming result from
a violation, in domain behavior rather than a prescribed test suite. Preserve
exact values, units, permissions, state/ordering rules, failure guarantees and
decision-changing premises where they determine that judgment.

Look for a result that satisfies the written rows yet defeats the recorded
intent, and for relevant normal, boundary or failure conditions whose expected
outcome cannot be determined. A missing rule or oracle is an R19 completeness
gap; a missing required value/set also belongs to R18a. Do not fill product-policy
gaps from guessed implementation behavior. Derivable obligations need no new
policy, while unresolved material choices follow the existing decision route.

#### What a document review establishes

When user intent or requirement source material is supplied, compare it with
the ADR and identify omitted or conflicting obligations with source evidence.
Do not discover a PRD or require an external intent document for every review.
Without supplied sources, judge the ADR's internal completeness and explicitly
limit any claim about intent coverage to what is recorded. Unknown intent is
not proof of a missing requirement and is not a reason to invent one.

Document-review PASS means the decision is self-contained and its completion
criteria are reviewable within that evidence boundary. It does not establish
implemented behavior, executed tests or an `Accepted` lifecycle state. Keep
document review code-free and report-only. Evidence-based implementation
completion belongs to implementation review; finite tests do not establish
mathematical completeness.

## The requirement gate and two filters

Apply three questions to each line of the body, **in this order**:

0. **Requirement gate**: "If this fact were missing, could code rebuilt from the ADR alone violate a requirement?" — YES → **always keep it.** Do not apply the filters below.
1. **Code-readthrough test**: "Would an agent reading the code this ADR governs discover this fact?" — YES → leave it out (code is the source of truth).
2. **Litmus test**: "If this value/detail changed in the code, would the architectural decision itself change?" — NO → leave it out.

Requirements are never subject to the code-readthrough test: code shows what the system does today, not whether it is a contract or a value the implementation happened to pick.

## Requirements — what the result must honor

### Concrete numbers — keep requirement values, drop tuning values

**A number that is a requirement belongs in the ADR verbatim** — or, when it is one row of a list that repeats per item, in the [data document](#data-documents--values-that-repeat-per-item) the ADR links; a number the implementation picked belongs in the code. One question decides: **"If a developer changed this value at will, would that violate a requirement?"**

- **Yes → requirement value. Write the number and unit verbatim.** Product, business, contract, or regulation set it, so regenerated code must use the same value.
- **No → implementation tuning value. Leave it out.** The implementation chose it for performance or stability; changing it leaves the requirement intact.

| Requirement value — put in the ADR           | Tuning value — leave in code |
| -------------------------------------------- | ---------------------------- |
| A chat session is capped at 20 turns         | HTTP connection pool size 10 |
| Attachments up to 25MB (pricing/UX contract) | Upload streaming chunk 64KB  |

A retry count or timeout promised to users or billing is a requirement value; one that only absorbs transient errors is tuning (write "retries are finite"). When unsure, **lean toward writing it** — a missing requirement builds the wrong product; an extra value is only noise.

**Write values as domain sentences, never as code identifiers** — constant names, environment variable names, and config keys stay banned. Not `MAX_TURNS = 20` but "a chat session is capped at 20 turns; exceeding it starts a new session." **Attach its basis** ("pricing policy", "security rule", "contract §4.2"), or the next reader mistakes the value for tuning and deletes it.

### Non-numeric requirements — value sets, mandatory fields, permissions, ordering

Apply the **same deciding question** ("would a developer changing this at will violate a requirement?") to non-numeric facts. YES means it passes the requirement gate and stays; when unsure, keep it. Requirement facts for the ADR, with the implementation's choice that stays in code:

- **Allowed value set**: an order is paid, shipping, delivered, or cancelled (code: constant names, wire-string casing)
- **Mandatory or not**: a refund request must state a reason — regulation (code: whether zod or the ORM validates)
- **Permission/visibility**: only invited members can read a private board (code: whether the check sits in middleware)
- **Ordering/uniqueness**: payment succeeds at most once per order (code: which hash builds the idempotency key)
- **Unit/format**: amounts in integer KRW, timestamps stored UTC — billing (code: internal DTO field types)
- **Allowed/forbidden transitions**: a cancelled order never goes to shipping (code: a switch or a table)

**The key split — the business-defined set vs the name the implementation gave it**: the _set_ of order states and its _transition rules_ are a business contract, so the ADR is authoritative; the **constant name, enum identifier, and wire representation** (`StatusPaid` vs `"PAID"`) are implementation facts, so the code is. Never apply "enums are code-authoritative" wholesale: **set and transitions belong to the ADR, names and representation to the code.** This split also governs the [source-of-truth scope](#changing-an-adr--edit-in-place-vs-supersede) decision and the code-reconciliation steps in `/adr-sync` and `/adr-rollup`.

### Requirements live in the code and in the ADR — layers, not duplication

A requirement value or rule exists in **both the ADR and the code.** This is not the duplication the [code-readthrough test](#the-requirement-gate-and-two-filters) removes:

- **ADR = the contract** ("a chat session is capped at 7 turns — pricing policy"). What must be honored, and why.
- **Code = enforcement of that contract** (counting turns and starting a new session past 7). How it is honored.

Code alone shows "7 turns today", **not whether that is a contract or a value the implementation happened to pick**, so dropping the value from the ADR because the code has it destroys the only basis for telling them apart.

#### So the change order is fixed — ADR first, code second

Changing a requirement value or rule **changes a system behavior requirement.** Therefore:

1. **Update the ADR's requirement contract to the new value or rule** (7 turns → 10 turns).
2. Record the transition as one line in the category's `decision-log.md` — a requirement value or rule change is major at minimum ([logging criteria](#what-to-log--minor-vs-major)).
3. **Bring the code to that value in the same change unit.**

A **change unit** is what reaches the shared branch together: one merged pull request, or one push when the team works without them. Every snapshot of the shared branch must show each ADR with code that follows it. A new ADR whose code has not landed stays `Proposed` — or `Backlog` when the user deferred the decision and no code implements it — so its Status says the code does not follow it yet. An edit to an implemented contract, of a value or any other rule, lands together with the code that follows it and never alone on the shared branch, which would leave that code undocumented. When the edit needs review before implementation, review it on its branch.

**Never change the code first and reconcile the ADR later** — that lets a code change redefine the requirement after the fact, inverting the PRD → ADR → code direction ([stability gradient](./concepts.md#dependencies-run-one-way-references-are-written-in-neither-direction)). This holds even for "one constant": the order is set by **whether it is a contract**, not by the size of the change. Tuning values absent from the ADR carry no such order.

## Code references — folder level only

When an ADR points at code, **folder (directory) granularity is the limit** — in prose, tables, and Mermaid diagrams alike. Allowed: `packages/api/handlers/`, `services/<domain>/`. Forbidden: `services/auth/auth_service.go`, or a filename or line-number citation (`prompt_template.md:42`). Diagrams describe the behavior (`increment sourceCounts.<source>`), not function or method calls (`stats.IncrementSourceCount("chat")`). A decision that seems to need a function, class, or file name probably belongs in a docstring, README, or inline comment instead.

Symmetrically, **code never carries ADR IDs or paths** (comments, constants, imports), and **an ADR body never carries PRD (ALPS) paths, section numbers, or feature IDs** (Purpose and Related included): an ADR absorbs the PRD's motivation once and never points back. The category → ADR → (searched-for) code link lives only in the category folders and [`.mapping.json`](./structure.md#the-adr-registry-mappingjson), which stores no PRD reference ([the dependency model](./concepts.md#dependencies-run-one-way-references-are-written-in-neither-direction)).

## What to exclude from an ADR

Exclude everything discoverable by reading the code, plus detail outside the gray zone. **Items that passed the requirement gate override this table**: "forbidden" is the default for a fact that is _not_ a requirement, and each item names its **exception when it is a requirement**.

**Forbidden with no exception** (→ where it lives instead):

- File paths or deeper (`apps/web/src/Login.tsx` → folder level `apps/web/src/`)
- Code snippets — signatures, interfaces, structs (state a contract as prose or a table)
- Function/class responsibilities ("AuthService calls SessionStore"), module/package dependency graphs, design patterns used (→ code, imports, docstrings)
- Detailed entity field tables (→ `docs/tables/`; key design is under "What to keep")
- Migration/ops commands (→ the script itself; record only constraints such as zero-downtime)
- Full API JSON examples (→ OpenAPI and schemas; state only the **meaning** of required fields)
- Directory/file naming conventions (→ AGENTS.md / CONTRIBUTING.md); CSS classes and Tailwind utilities (→ design-token docs)

**Forbidden unless the exception holds**:

- Libraries, SDKs, frameworks (→ dependency metadata and code) — except the external provider/system boundary or a mandated platform constraint
- Credential/auth wiring: provider chain, signer, middleware (→ code and security configuration) — except a required trust boundary or security policy, never its plumbing
- Field types, validation, defaults (`email: string, max 255` → schema/ORM definitions) — except **business-set limits, formats, and mandatory fields** (10-char password, 25MB attachment, required refund reason)
- Enum identifiers and wire form (`StatusPaid`, `"PAID"` → type and constant definitions) — except **the business-set allowed value set and transition rules**, as domain sentences
- Implementation tuning values (pool of 10, backoff 200ms → only "retries are finite") — except **requirement values** (20 turns, 5/month, 7 days), verbatim
- Env var names and config keys (`AUTH_TOKEN_TTL`) — names stay banned; a requirement value is written **only as a sentence**
- Error messages, UI labels, logs ("Invalid credentials" → message catalog) — wording stays banned; **what the user must be told** goes in
- API paths/method tables (`POST /v1/auth/session` → OpenAPI, routes, tests) — except a public compatibility contract as a domain statement
- Algorithm pseudocode (→ the function body) — except an ordering that is a **domain rule**, written as transitions and invariants

## What to keep in an ADR

Keep only the gray zone — what code cannot reveal, or what loses its intent unless gathered in one place — **plus everything that passed the requirement gate**, even when it looks obvious in the code.

- **Requirements the result must honor** — [requirement values](#concrete-numbers--keep-requirement-values-drop-tuning-values) (limits, quotas, cycles, retention, allowed ranges), [non-numeric requirements](#non-numeric-requirements--value-sets-mandatory-fields-permissions-ordering), user-visible behavior contracts and required validation conditions — enough, with the code gone, to rebuild code honoring the same contract
- **Problem background and motivation** (WHY) — the constraints and assumptions that forced this choice, including [decision-changing assumptions](#decision-changing-assumptions--use-the-existing-structure)
- **[Decision Drivers](#decision-drivers)**, the **decision summary** with why it beats the alternatives (the decision shows in code; "why not the other way" does not), and the [alternatives](#alternatives--realistic-comparison-not-a-quota) considered
- **Business rules translated into system behavior** — how "7-day grace period after signup" maps onto triggers, state values, and events (conceptual, not a call chain). **Values carried by the rule (7 days) are written verbatim, never blurred into "a certain period"**
- **Entity relationships** (conceptual) — "Flashcard is a separate entity from Vocabulary, linked by phrase hash" (not a field list)
- **DB key design** — PK/SK/GSI patterns, whether an index is sparse (per-field types go in `docs/tables/`) — and **access patterns** (purpose, query type such as Table/GSI/GetItem/BatchGet, call frequency) that validate it
- **Behavioral rules and state transitions** — grading schemes, state machines, domain invariants scattered across the code
- **Cross-system integration** — "completing a quiz triggers an SRS review" (domain-event level, not a call chain)
- **Fallback / degradation policy for external dependencies** — "on LLM failure return the last cached result; if none, degrade gracefully to empty"
- **Consequences** — positive and negative effects, intended trade-offs, risks
- **Public interface compatibility policy** — only when consumers or a requirement depend on it; internal methods, paths, and request/response shapes stay in OpenAPI and code

## Decision Drivers

Record only the pressures, constraints, and requirements that **actually discriminate** between options — not mandatory, but almost always needed for the alternatives comparison to read as more than taste.

Keep every currently governing driver beside Purpose in the ADR body, including
still-valid drivers established before the latest revision. When a driver
changes, update Purpose, Decision Drivers, and the adoption rationale together;
the reader must understand why the current choice holds without
`decision-log.md`, which records the transition, never the only copy of a
current reason. Retire obsolete drivers from the current explanation and
preserve their historical role in the log when the transition is major.

- 3-5 is a useful default, not a validity threshold; fewer are valid when the decision is tightly constrained and says why
- Include business and technical drivers only when they affect the choice, never to balance a list
- State facts and constraints; opinions and preferences ("we like a modern stack") are not drivers

| Bad                   | Good                                             |
| --------------------- | ------------------------------------------------ |
| "It must be scalable" | "10k concurrent users, p99 latency within 200ms" |

**Keep a driver's numbers and constraints intact** — blurred, it no longer discriminates. A target used as a driver ("p95 within 3s") is itself a requirement, so the Decision keeps it exact too.

## Decision-changing assumptions — use the existing structure

An assumption is neither a requirement nor an implementation default: it is a fact or expectation the alternatives comparison relies on (an upstream provider guarantees idempotent requests; the organization cannot operate a second data store).

Record an assumption only when changing it could change the adopted architecture, as one short line in Purpose or the relevant Decision Driver — never a separate assumptions section:

`Assumption: <fact> — reconsider <decision or trade-off> if false`

- A value or rule the result must honor goes in the requirement contract.
- An unresolved assumption that changes a contract or durable boundary is a question to resolve before approval.
- A library, SDK, adapter, pool size, timeout chosen only for implementation convenience, internal module shape, or other replaceable default stays in code. The implementation review may expose it in its ephemeral Notable implementation choices, but the ADR does not persist it.

## Alternatives — realistic comparison, not a quota

Record realistic alternatives when they existed. Two or more usually make the trade-off clear, but a constrained decision may record one credible rejected alternative or explain why policy, regulation, or an external boundary left no other valid path. Never invent a strawman to satisfy a count; a single option with no such explanation fails review rule R14.

- Weigh each alternative's pros and cons **against the [Decision Drivers](#decision-drivers)**, not generalities
- Describe each in one or two paragraphs at the architecture level, without signatures or directory layout
- Assess vertical-slice viability — which option lets one feature be built and tested independently from UI → API → Data
- If neither realistic alternatives nor a constraining reason is established, report the missing rationale; consider a different document only if the core subject fails the ADR admission gate

## API section

Record a public interface only as a compatibility contract in domain terms, when consumers or a requirement depend on it ([What to exclude](#what-to-exclude-from-an-adr)). Endpoint paths, payload examples, headers and error payloads stay in OpenAPI and code.

## DB schema and access patterns — one change unit

Key design (PK/SK/GSI) is core to the decision, so it stays in the ADR. An ADR that adds an entity or changes a key pattern updates **as a single change unit** its key design and access-pattern table, that entity in `docs/tables/{table}.md` (field definitions, SK prefix patterns, examples), and the bidirectional links (the table document's **Related ADRs** section and the ADR's Related section). Without `docs/tables/`, the equivalent schema document (`prisma/schema.prisma`, `db/schema.sql`, an OpenAPI spec) moves with the ADR the same way.

## Data documents — values that repeat per item

Some requirement values form a list that repeats one structure per item: the credits each feature consumes, the quota of each plan, the rate of each region. Written into ADRs, such a list changes an ADR whenever an item is added or a value moves. Move the list into a **data document** when all four hold: rows repeat one structure per item; adding an item adds a row; a value can change while the rule stays the same; and business or operations, not the architecture, usually changes the values. A single limit with its basis (a 20-turn session cap) stays in the ADR.

- **Format follows the data.** A flat table is CSV; YAML or JSON holds only nested data a table cannot express. Each row carries the item, the value, its unit and a short basis, written verbatim, and no cell is empty. The first CSV column is the key.
- **Values only.** Rules, conditions, exceptions and rationale stay in the owning ADR. A long or multi-line field, or a YAML comment, is the sign that prose is replacing the ADR.
- **Location and owner.** The data document sits in its owning ADR's category folder and is not indexed as an ADR. The owning ADR defines the data's meaning, structure and units, the behavior for an item the data does not list, and the change authority or effective time when those are requirements.
- **One-way link, abstract to concrete.** An ADR that needs the values links the data document with a Markdown link from the contract row that uses them and copies no value into its body. The data document never links, names or numbers an ADR or another document; its readers are found by searching for links. An ADR that only needs the owning context's behavior (a feature that requests a credit charge) relies on that behavior under Relied-on boundary and links no data. Never link another context's data document.
- **Authority and comparison.** Rows are requirement values: the regeneration test, document review, sync and implementation review read an ADR together with the data documents it links. Code never reads a data document; it holds its own copy. Sync and implementation review compare the two with `adr-data-compare.mjs`, taking the implementation's values from a structured source (a configuration file read by its format parser, or structured output) and never by matching source text against a pattern. Without a structured source, say so and verify through behavior.
- **Changes.** Confirm a changed value with the user, then change the data document and the code in the same change unit. When the rule is unchanged, the owning ADR body and Status stay as they are; a changed structure, unit or missing-item behavior revises the owning ADR. Values already in ADR bodies stay valid until an approved change moves them, and a value leaves an ADR only after the data document holds the same meaning.

`adr-structure-lint` checks every data document's shape and links.

## One ADR = one decision

One ADR covers one logical decision. Split when two or more of these signals hold (e.g. `0003-payment.md` → `0003-payment-checkout.md` + `0004-payment-refund.md`):

- The body exceeds 350 lines, counted without Mermaid blocks and the alternatives table
- Decisions about different entities or systems sit in one file
- Two or more clauses begin with "and additionally…"
- Status applies only partly (the core flow is implemented and should be Accepted, but some flow is unbuilt and stays Proposed)

**Length guidance** (counted the same way): most ADRs land at **50-150 lines**; **under 30 lines** signals missing motivation or alternatives.

## Changing an ADR — edit-in-place vs supersede

Run the [decision identity check](#decision-identity-check--update-before-create) first. When it finds an existing owner, this section decides **edit-in-place** versus **a new superseding ADR**; other skills and documents link here.

The criterion is **whether the decision can still be expressed as one current-state record**. A changed Purpose, Decision Driver, adopted alternative, or direction can still belong to the same logical decision. Most changes are **edit-in-place** — overwrite the body to the current state; **a new ADR (supersede) is the exception**, and only major edit-in-place transitions also get one line in the [decision log](#decision-log-decision-logmd). Three branches:

**① Edit-in-place, no log (minor)** — the "why" is unchanged and only details shift:

- Purpose / Decision Drivers / adoption rationale are **unchanged**; only details are adjusted.
- Removing or correcting stale implementation facts — internal API paths, entity/field names, enum **identifiers and representation**, state-value **names**, which should normally leave the ADR rather than be mirrored. **But a changed [requirement value](#concrete-numbers--keep-requirement-values-drop-tuning-values) ("20 turns → 30"), value set or transition rule is not ①** — added or removed allowed states, or a forbidden transition becoming allowed, change the contract, so treat it as ② at minimum per [non-numeric requirements](#non-numeric-requirements--value-sets-mandatory-fields-permissions-ordering).
- **Fine-tuning** a gray-zone decision — refining boundary or exception wording while keeping the direction.
- Wording and structure cleanup.

**② Edit-in-place + one decision-log line (major)** — the direction holds (the topic is still one current-state record), but the "why/what" substantively changed. Rewrite the body to the current state and log the transition:

- **Replacing the adopted alternative** (e.g. optimistic → pessimistic locking). The log preserves the old approach's rationale — do not keep the whole old ADR.
- **Inverted Decision Drivers** — a pressure or constraint that narrowed the decision changed (e.g. the "no PII leaves for an external LLM" constraint disappeared).
- **A core algorithm or architecture change**, or **a core bug fix that changes behavior**.
- **Changing an external provider or reverting to a previously used provider** while the ADR still owns the same integration boundary and can state one current choice.

**③ Supersede — create a new ADR and mark the old one `Status: Superseded by [ADR XXXX](link)`** — only when ② cannot hold it:

- **The decision topic itself forks** — one decision splits into two or more that live independently, so the old one must coexist as a **separately referenceable record** (usually with the [one ADR = one decision](#one-adr--one-decision) split signals).
- That is, the old and new ADR must **each be valid as "current state" simultaneously.** If one decision merely **replaces** another, ②'s edit-in-place suffices — the log preserves the rationale.

When unsure, **edit-in-place plus a log entry is the default**.

Supersede is handled **as one change unit**: the old ADR's Status transition, bidirectional Related links, both ADRs' `Summary:` lines, and repointing other ADRs that cited the old number. Save the new ADR as `Proposed`; `/adr-impl` promotes it to `Accepted` once implementation, tests, and the final implementation review pass. Supersede is a major transition, so log one line.

Do not stack a new ADR per revision, and keep evolution narration ("added in v2", "changed from the previous approach") out of the body. A legacy supersede chain scattering one decision across several ADRs is `/adr-rollup`'s job: it harvests that bundle's major history into `decision-log.md`, merges it into one current-state ADR, and deletes the rest (per bundle, not per category) — see `${CLAUDE_PLUGIN_ROOT}/skills/adr-rollup/SKILL.md`.

## Decision log (decision-log.md)

An ADR body describes **the current admitted decision and contract**, not the current shape of the code: no timeline narration ("it was X at first, then became Y") and no synchronized copy of implementation identifiers. So that "why was this algorithm replaced?" stays traceable outside Git, **major decision changes only** go into a per-category `docs/adr/<category>/decision-log.md`, newest first, one line each. The log never becomes the only copy of a reason that still justifies the current choice ([Decision Drivers](#decision-drivers)).

### What to log — minor vs major

Reached from ②/③ of [edit-in-place vs supersede](#changing-an-adr--edit-in-place-vs-supersede).

- **Log it (major)** — replacing the adopted alternative, inverted Decision Drivers, a core algorithm or architecture change, a core bug fix that changes behavior, supersede, **a requirement value change** (20 turns → 30), **a non-numeric requirement change** (allowed set added or removed, mandatory → optional, changed permission or visibility rules, a formerly forbidden transition becoming allowed), and **deprecating a decision with no replacement**.
- **Do not log it (minor)** — removing/correcting implementation facts (internal API paths, enum identifiers, field names, Status), refining boundary wording, rewording; Git preserves them, and logging them drowns the signal. Tuning values are not in the ADR, so they never qualify. **An enum's _name_ changing is minor, but its _allowed set_ changing is major.**
- Add the entry **at the moment the decision changes**, separate from the automatic `Accepted`/`Proposed` Status transition: the log records the _decision_, Status the _implementation fact_.

### Location and nature

One `decision-log.md` per category, created from [`decision-log.template.md`](./decision-log.template.md) on the category's first major transition; do not rewrite the format from memory. Its single `Current ADR` link is its only ADR reference and always points at the live path, so a `/adr-rollup` renumber fixes one line. The log never references code or the PRD, and no ADR links back to it. File, mapping and lint policy: [`structure.md` "Decision log"](./structure.md#decision-log-decision-logmd--a-convention-file-not-registered-in-the-mapping).

## Final-state wording — record the result, not the transition

When an ADR is created or edited, assert the currently valid result directly, never leaving the reader to reconstruct it from a replaced name, a migration step, or a contrast with the previous choice.

| Transition narration                                                           | Final-state assertion              |
| ------------------------------------------------------------------------------ | ---------------------------------- |
| "`LEGACY_EVENT`와 `CURRENT_EVENT`를 혼용하지 않고 `CURRENT_EVENT`만 사용한다." | "이벤트 이름은 `CURRENT_EVENT`다." |

In the current-state parts of the body and its `Summary:` line, remove replaced identifiers, previous values, migration steps and contrast carriers ("instead of", "rather than", "no longer", "기존 ~ 대신", "~와 혼용하지 않고") that add no current contract. The selection rationale stays in Decision Drivers and Alternatives; a major old → new transition goes to `decision-log.md`.

Negative sentences are not banned: a prohibition the current system must still enforce ("PII never leaves the region", "a cancelled order never moves to shipping") is a requirement and survives. Apply the [requirement gate](#the-requirement-gate-and-two-filters) before deleting negative wording; an earlier term or comparison that does not change what rebuilt code must honor today is history or drafting residue.

## Reading order — intent before detail

`Purpose` records whose problem the decision serves, the outcome to protect and
any supplied scope, priority or non-goal, so an agent filling an unspecified
detail pursues the same purpose rather than a locally reasonable default. Do not
invent exclusions or repeat every contract in Purpose. Intent guides reversible
choices within the exact contract and authorized scope; it cannot authorize new
policy, weaken a guarantee or expand scope, and a material ambiguity is asked as
that one decision (`references/requirement-delegation.md`). Acceptance criteria
check the intended result and the outcomes that would defeat it; never invent a
numeric target to make intent look measurable.

The canonical ADR heading is `Purpose`; read legacy `Context` as the same
section. When a permitted edit renames it, preserve its problem, background,
assumptions, and rationale; do not create both sections or change lifecycle
Status solely for the rename. Review-only work does not rewrite the document.
This alias does not rename agent context, DDD bounded contexts, or the report's
C4 Context zoom level.

Keep the Status, Purpose, Decision Drivers, Decision, and Consequences
structure and improve the reading order inside it, without a mandatory
executive summary or intent field. **Purpose opens with the decision's
purpose** — the affected actor or system, the concrete problem and its
consequence, the outcome to protect, a brief preview of the direction — using
only established motivation (a plausible risk is not a claim that an incident
occurred), readable without the PRD, code, or conversation, and with only the
background and assumptions needed to judge the choice. **Decision turns that
purpose into a choice**: the current choice tied to its discriminating driver,
then the behavior or boundary and the exact contract, without repeating the
contract table, Alternatives, or Consequences as a second summary; every value,
rule, and basis stays at its owning location. **A fast read and a complete read
both work**: the title and Purpose opening give the problem, intended outcome,
and direction; section openings give the choice, rationale, and material
trade-off; the regeneration test checks the full contract. A condition that
changes an overview claim sits beside it, and clear navigation never excuses a
missing requirement, an unsupported motive, or detail pulled up from code.

## Prose style — say it in the fewest words, in the active voice

These rules govern how a sentence is written and never license dropping content — [requirements](#requirements--what-the-result-must-honor) survive regardless of length.

- **Active voice by default** — "The gateway rejects a duplicate payment", not "duplicate payments are rejected"; keep the passive only where the actor is unknown, irrelevant, or the system as a whole.
- **Never trade completeness for brevity.** Deleting a requirement value, a permission rule, or a fallback policy to shorten a paragraph is a defect, not a style improvement: compress the wording, keep the content.

The test: **if a sentence can lose a word without losing meaning, it should** — unless the word carries a constraint.

## Diagram selection

| Diagram           | When to use                                                                  |
| ----------------- | ---------------------------------------------------------------------------- |
| `sequenceDiagram` | Async flows, inter-service calls, event-driven processing                    |
| `stateDiagram-v2` | State transitions are core to the decision (order state machine, lifecycles) |
| `flowchart`       | Conditional branching, decision trees, routing rules                         |
| `erDiagram`       | Only when new entity relationships are core and cannot go to `docs/tables/`  |

Prefer a diagram whenever it is clearer than prose.

## Conventions

- **Write ADR bodies in the language the user writes in**, though these rules and the harness prompts are English; keep technical terms, code identifiers, and proper nouns in their original form.
- **Filenames**: `XXXX-kebab-case-title.md`, numbered sequentially within a category. **Never put a PRD Feature ID (`F1` etc.) in a filename or folder name**; Feature IDs are stored nowhere.
- Numbers vacated by a split, sync or rollup stay as gaps. Only `adr-rollup` renumbers, and only on the user's explicit request with approved old → new paths.
- **Folder names and keys**: `structure.md` "Directory structure", "Anti-pattern categories" and "The ADR registry (.mapping.json)".
- **Clean up progressively** — fix an existing ADR's violations when it is next updated, not in a sweep.

## ADR review checklist

For the PR reviewer or the author before merge. Each item names, in quotes, the section that owns it; print that section when an item is in doubt.

- [ ] **Status is a valid value** (`Backlog`/`Proposed`/`Accepted`/`Deprecated`/`Superseded by [...]`); a new ADR is `Proposed` unless the user explicitly deferred it to `Backlog`
- [ ] **The one-line decision summary** — the body's `Summary:` line under `Date:` — states the current decision
- [ ] **Regeneration test** — could requirement-honoring code be rebuilt from this ADR alone? ("What an ADR must satisfy")
- [ ] **Reviewable contract rows** and **Observable evidence** — one obligation per row, each with an implementation-independent result naming no test, command, symbol or internal representation ("Reviewable contract rows and observable evidence")
- [ ] **Metric signals keep their intent** — purpose, adopted tension pair with its scenario, required or monitoring ("Reviewable contract rows and observable evidence")
- [ ] **Relied-on boundaries are self-contained**, with a **Minimal relied-on surface** and the right **Dependency direction** — own words, published elements only, no consumers named, no single feature's rule when cross-cutting, `dependsOn` only for implement-first decisions ("Relied-on boundaries")
- [ ] **No single point of change** and **no cross-context path coupling** — adding this ADR edits no ADR body it does not own, no parent/provider lists its children or consumers, no link reaches another context's ADR, and an external element shared by several ADRs of this context is translated once ("Relied-on boundaries")
- [ ] **Data documents** — a per-item value list lives in a linked data document of values only; the owning ADR keeps its meaning, structure, units and unlisted-item behavior ("Data documents")
- [ ] **Requirement values appear verbatim**, each with its basis ("Concrete numbers")
- [ ] **Non-numeric requirements survived too** ("Non-numeric requirements")
- [ ] **Decision-changing assumptions are explicit and correctly routed**, and **No unresolved material assumption is hidden** ("Decision-changing assumptions")
- [ ] **No tuning values**, **Code-readthrough test** and **No forbidden items**, applied after the requirement gate ("The requirement gate and two filters", "What to exclude from an ADR")
- [ ] **Final-state wording** in the body and its `Summary:` line, with current prohibitions intact ("Final-state wording")
- [ ] **Top-down reading** ("Reading order") and **Prose style** ("Prose style"); tightening wording never dropped a requirement
- [ ] **Gray-zone check** — the body contains at least one of: (a) adoption rationale / alternatives, (b) business rules translated into system behavior, (c) domain rules and state transitions, (d) external-dependency fallback ("What to keep in an ADR")
- [ ] **ADR admission gate** and **Decision identity check**
- [ ] **No code references below folder level**, **No back-references from code** and **No PRD back-references** ("Code references"); with code present adr-reviewer R17 or `/adr-sync` checks back-references, otherwise `/adr-sync` after implementation
- [ ] **Decision Drivers** discriminate, and the current rationale reads without `decision-log.md`
- [ ] **Realistic alternatives**, weighed against the Drivers ("Alternatives")
- [ ] **A grounded Mermaid diagram** where a flow, state, boundary or alternative relationship is clearer visually, copying no code call graph ("Diagram selection")
- [ ] **If a DB key pattern changed**, the table document moved with it ("DB schema and access patterns")
- [ ] **Related** ADR links resolve and stay inside this context
- [ ] **One ADR = one decision** holds
- [ ] **`.mapping.json`** has the category's metadata entry (feature, `dependsOn`); the new ADR itself needs no index record

<!-- adr-writer:rules-version 0.20.1 — seeded by /adr-new. `adr-structure-lint` warns when this trails the installed plugin; refresh with /adr-new (it re-seeds a stale doc set). Keep this line on re-seed. -->
