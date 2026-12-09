---
name: adr-new
description: Draft or revise a Proposed ADR without an ALPS PRD. Index its path, Status and decision summary in docs/adr/.mapping.json. Use for /adr-new, "ADR 새로 작성", "ADR 만들어줘", or requests to write an architecture decision.
argument-hint: "<category> [title?]"
---

# adr-new

Record one architecture decision as an ADR that code can be rebuilt from and reviewed against. Done means: the decision passed the ADR admission gate and the decision identity check, the user approved its Decision Digest, `adr-draft.mjs apply` saved the ADR and its `docs/adr/.mapping.json` record with a clean structure lint, and the user knows the first prerequisite or implementation step for that exact owner ([acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action)). Give the decision observable completion criteria so that step can tell when it is finished.

A handoff from another workflow uses the same admission, drafting and approval steps; reuse the caller's answers and approvals and ask only about new gaps. ALPS Section 7 features convert through `/feature-to-adr` instead.

## Boundaries

- **Admission first.** Step 1 applies the ADR admission gate before anything is written; a replaceable implementation means or a behavior-preserving refactor belongs in the plan, code, tests or conventions instead.
- **Approval before save.** Prepare ADR bodies and mapping changes in a disposable draft space. The repository's ADR bodies and `.mapping.json` change only in step 7, after approval. Writing the live files and then reverting them is still a pre-approval write. Step 1's initial rule-document seeding and a separately approved refresh keep their own permissions and never authorize an ADR body or mapping change.
- **Status.** New ADRs start `Proposed`, or `Backlog` only when the user explicitly deferred an unimplemented decision. Deferral is the user's call: without that request the reply does not mention, offer or ask about `Backlog` ("not urgent" is not a deferral). Likewise a new ADR another workflow delegates is saved `Proposed`. Later Status changes belong to their owning workflows through `adr-status-transition.mjs`; `/adr-impl` promotes this ADR without asking.
- **Business model first.** When `docs/ontology/` holds Turtle documents and the decision is not being deferred to `Backlog` (a Backlog save neither queries the model nor adds a `realizes` link), read `${CLAUDE_PLUGIN_ROOT}/references/business-context.md` before eliciting or drafting: query the feature's business context, judge an unlinked feature, and connect workflow outcomes and relevant exceptions/hand-offs to feature-level contracts and observation criteria. When a category query omits the criteria, query the connected process before presenting the revision for approval, and name the context and criteria you checked in the approval summary. Without model documents, skip this check and say nothing about it. A request that changes a business meaning the model owns runs `/ontology-edit` through its `impact` review in the same reply, before the ADR draft; describing or deferring that change is not proposing it. Determine model presence by file discovery and read its contents only through Ontology Writer's scoped query; if the query is unavailable, report that limit.
- **Requirements verbatim, policy never invented.** Record each requirement value or rule with its number and basis exactly as established. Never invent a number and record it as though it were an approved requirement.

## Working context

Talk to the user and write the ADR body in the user's language (`authoring-rules.md` "Conventions"); quoted questions below are phrasing guides.

The rule documents own every rule this workflow cites by section name; `bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs --toc --set <name>` prints them (repository copy first, then templates; add `--skip "<doc>#<heading>"` for a section this session already printed and still holds, e.g. under `/adr-import`). Load these together before eliciting, since none depends on another:

- `--set author`, then `--set author-draft`: whether and where the decision belongs, and what the ADR records.
- `${CLAUDE_PLUGIN_ROOT}/references/feature-boundaries.md`: inspect the project's topology, then default to bounded contexts and vertical user stories.
- `${CLAUDE_PLUGIN_ROOT}/references/requirement-delegation.md`, completely: it governs delegated choices.

Print the rest at the step that uses it: `--set layout` on the new-ADR path, `--set author-write` and `${CLAUDE_PLUGIN_ROOT}/references/reader-first-writing.md` (completely) when drafting, `--set author-check` for the self-check. Print a section by name when its case arises: `"authoring-rules.md#Data documents"` for a value list that repeats per item; `"concepts.md#Status"`, `"authoring-rules.md#Changing an ADR"` and `"authoring-rules.md#So the change order is fixed"` when revising an existing ADR or deferring one to `Backlog`; `"concepts.md#Dependencies run one way; references are written in neither direction"` for a PRD handoff. The table of contents names every other section.

When their trigger appears:

- Metrics, KPIs or improvement targets: `${CLAUDE_PLUGIN_ROOT}/references/outcome-evaluation.md`. Propose a tension metric for each metric; the user decides adoption.
- Jargon, an unclear acronym, or (with ontology documents) a business term the ADR defines or relies on: `${CLAUDE_PLUGIN_ROOT}/references/glossary.md`. Glossary changes ride on the current ADR approval and add no separate interview.
- Human-facing reports: [report-writer](../report-writer/SKILL.md).

Scope text searches to the ADR or source directory you are inspecting, so results describe that owner; if the tool cannot limit the path, list filenames and open files directly. An existing empty ADR index is still an index.

## Procedure

### 1. Interpret the arguments

- **`<category>`** (required): a kebab-case key (`structure.md` "Directory structure"): a single-segment context or flat key (`identity`) for a single-feature context or a cross-cutting decision, or `<context>/<feature>` (`identity/login`) for one vertical-slice feature in a context with several. Derive it from the feature name; an ALPS Feature ID such as `f1` is a fallback for workshop or number-based PRDs and then only derives the key. For an anti-pattern category (`frontend`, `backend`, `api`, `db` and the like; `structure.md` "Anti-pattern categories"), ask once whether the decision belongs to one feature or, if shared, a cross-cutting context (`infra`, `data`, `integration`, `security`, `platform`).
- **`[title]`** (optional): use it or derive it from the decision; ask which decision to record only when that is unclear.

**Apply `authoring-rules.md` "ADR admission gate" before any filesystem write or mapping initialization**, including its implementation substitution test:

- Fails the gate: stop without creating `docs/adr/`, `.mapping.json`, a category or an ADR, and say in one line which replaceable means it is and where it belongs.
- Might establish a trust boundary or externally supported contract: ask only about that boundary or contract. "It is a technology choice" does not settle it, and an old low-level ADR does not justify another beside it.
- A refactor: ask once whether it alters behavior or a decision (adopted alternative, state transition, key design). Pure structural cleanup is better planned without an ADR.

**After admission, apply `authoring-rules.md` "Decision identity check — update before create" before any filesystem write, category creation or ADR number allocation**, so an existing owner is revised rather than duplicated:

- Read every `docs/adr/.mapping.json` summary when it exists, then each plausible body in full. `/adr-search` or `bun "${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs" --query "<text>" --json` locates plausible bodies (check its diagnostics and source ranges) but does not replace that read.
- When an existing ADR owns the question, leave the new-ADR path: no category, `NNNN` or `adrs[]` record. Route to `/adr-impl <existing-category>` when the code has not changed yet (it rewrites that ADR in place, records a major transition when required, returns an implemented `Accepted` ADR to `Proposed`, then implements), or to `/adr-sync <existing-category>` when the code already embodies the decision.

On the new-ADR path, print `--set layout` and read [repository setup](references/repository-setup.md) for rule-document seeding and refresh, a missing mapping, and category growth.

### 2. Elicit the decision's motivation

Establish these from the request, supplied sources and existing context, asking only about what is missing and grouping related gaps. They are coverage, not an interview script.

1. **Purpose**: the problem or need driving the decision.
2. **Decision Drivers** (`authoring-rules.md` "Decision Drivers"): the facts that discriminate between options.
3. **Decision**: the choice in one core line, plus:
   - **The requirement contract** (`authoring-rules.md` "Requirements — what the result must honor"), recorded even when the user says it "can go in the code". When unclear, ask about limits, quotas, retention, caps and response-time targets, and also allowed states or values, mandatory inputs, who may see what, duplicates, and units of money or time.
   - **Observable evidence per contract row** (`authoring-rules.md` "Reviewable contract rows and observable evidence"), such as "the sixth upload is rejected and the count remains 5".
   - **Only assumptions that change the decision** (`authoring-rules.md` "Decision-changing assumptions"). When the comparison rests on an unstated fact, ask what it relies on and what would be reconsidered if false. Resolve before approval any unverified assumption that changes the contract or a durable boundary, and verify an externally checkable one at an authoritative source before asking ([candidate verification](references/candidate-verification.md)).
4. **Alternatives** (`authoring-rules.md` "Alternatives"): the realistic options that actually existed. For an alternative the user cannot recall, propose real options with their basis and record only confirmed ones.
5. **Prerequisites**: categories that must be implemented first (e.g. "checkout needs the cart"), as category keys or "none". A decision this one only cites is a Related link, not a prerequisite, and a cross-context prerequisite gets a Relied-on boundary row. Step 4 stores them as `dependsOn` for `/adr-impl`'s prerequisite gate. `/feature-to-adr` carries them over from ALPS Section 5.3.
6. **Bounded context**: from the shared feature-boundary model, reusing confirmed grouping; ask only when business ownership is materially unclear. `subdomainType` (core/supporting/generic) is optional advisory metadata.

If the user doesn't know, don't guess. A requirement value or rule, an acceptance criterion or a contract-affecting assumption stays visibly unresolved in the draft and blocks approval of the contract that depends on it; never save it blank to fill in during `/adr-impl`. Only a row pending on an upper-level business change may remain in an approved revision. Other missing information may stay out if the user agrees.

### 3–5. Draft the ADR and index

Print `--set author-write`, read `reader-first-writing.md` and [draft and index](references/draft-and-index.md): start the disposable candidate tree with `adr-draft.mjs init`, draft the decision with its full requirement contract and observable evidence, and prepare the mapping record in the draft tree.

### 6. Verify before saving

Read [candidate verification](references/candidate-verification.md) and print `--set author-check`: structure checks on the draft tree, the R1–R20 semantic pass, and a written regeneration checklist for step 7.

### 7. Confirm and save

Read [approval and save](references/approval-and-save.md): present the Decision Digest, reuse an approval that still covers the unchanged candidate or confirm the baseline once, then save with `adr-draft.mjs apply`. Silence or a passing draft check is not approval.

### 8. Next step, and a review only when it is worth it

Read [after-save review](references/after-save-review.md): run `/adr-review <saved-adr-path>` only for a long, high-load, new-domain, uncertain or cross-context ADR or on request, as a report rather than a gate, leaving the ADR `Proposed`; then continue authorized work or name the implementation command.
