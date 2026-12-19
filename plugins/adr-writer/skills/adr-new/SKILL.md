---
name: adr-new
description: Draft or revise a Proposed ADR without an ALPS PRD. The ADR registers by its file, with its own Status and Summary lines; docs/adr/.mapping.json keeps category metadata. Use for /adr-new, "ADR 새로 작성", "ADR 만들어줘", or requests to write an architecture decision.
argument-hint: "<category> [title?]"
---

# adr-new

Record one architecture decision as an ADR that code can be rebuilt from and reviewed against. Done means: the decision passed the ADR admission gate and the decision identity check, the user approved its Decision Digest, `adr-draft.mjs apply` saved the ADR (and any new category's `docs/adr/.mapping.json` metadata) with a clean structure lint, and the user knows the first prerequisite or implementation step for that exact owner ([acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action)).

A handoff from another workflow uses the same steps; reuse the caller's answers and approvals and ask only about new gaps. ALPS Section 7 features convert through `/feature-to-adr` instead.

## Boundaries

- **Admission first.** Step 1 applies the ADR admission gate before anything is written.
- **Approval before save.** Prepare ADR bodies and mapping changes in a disposable draft space; the repository's ADR bodies and `.mapping.json` change only in step 7, after approval. Writing the live files and then reverting them is still a pre-approval write. Step 1's initial rule-document seeding and a separately approved refresh keep their own permissions and never authorize an ADR body or mapping change.
- **Status.** New ADRs start `Proposed`; `Backlog` only when the user explicitly deferred an unimplemented decision. Without that request the reply does not mention, offer or ask about `Backlog`, not even as an option for later. Later Status changes belong to their owning workflows through `adr-status-transition.mjs`; `/adr-impl` promotes this ADR without asking.
- **Business model first.** When `docs/ontology/` holds Turtle documents and the ADR is not being saved as `Backlog`, read `${CLAUDE_PLUGIN_ROOT}/references/business-context.md` before eliciting or drafting, and name the context and criteria you checked in the approval summary. A request that changes a business meaning the model owns goes through `/ontology-edit`'s `impact` review and approval before the ADR draft.
- **Requirements verbatim, policy never invented.** Record each requirement value or rule with its number and basis exactly as established; never record an invented number as an approved requirement.

## Working context

Talk to the user and write the ADR body in the user's language (`authoring-rules.md` "Conventions").

`bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs --toc --set <name>` prints the rule sections this workflow cites by name (add `--skip "<doc>#<heading>"` for a section this session already printed and still holds, e.g. under `/adr-import`). Load before eliciting:

- `--set author`, then `--set author-draft`: whether and where the decision belongs, and what the ADR records.
- `${CLAUDE_PLUGIN_ROOT}/references/feature-boundaries.md`: how the decision's context and feature are bounded.
- `${CLAUDE_PLUGIN_ROOT}/references/requirement-delegation.md`, completely: it governs delegated choices.

Print the rest at the step that uses it: `--set layout` on the new-ADR path, `--set author-write` and `${CLAUDE_PLUGIN_ROOT}/references/reader-first-writing.md` (completely) when drafting, `--set author-check` for the self-check. Print a section by name when its case arises: `"authoring-rules.md#Data documents"` for a value list that repeats per item; `"concepts.md#Status"`, `"authoring-rules.md#Changing an ADR"` and `"authoring-rules.md#So the change order is fixed"` when revising an existing ADR or deferring one to `Backlog`; `"concepts.md#Dependencies run one way; references are written in neither direction"` for a PRD handoff. The table of contents names every other section.

When their trigger appears:

- Metrics, KPIs or improvement targets: `${CLAUDE_PLUGIN_ROOT}/references/outcome-evaluation.md`.
- Jargon, an unclear acronym, or (with ontology documents) a business term the ADR defines or relies on: `${CLAUDE_PLUGIN_ROOT}/references/glossary.md`. Glossary changes ride on the current ADR approval and add no separate interview.
- Human-facing reports: [report-writer](../report-writer/SKILL.md).

## Procedure

### 1. Interpret the arguments

- **`<category>`** (required): a kebab-case key (`structure.md` "Directory structure"), `identity` or `identity/login`, derived from the feature name; an ALPS Feature ID such as `f1` only derives the key for number-based PRDs. For an anti-pattern category (`frontend`, `db` and the like; `structure.md` "Anti-pattern categories"), ask once whether the decision belongs to one feature or, if shared, a cross-cutting context (`infra`, `security`, `platform`).
- **`[title]`** (optional): use it or derive it from the decision; ask only when the decision is unclear.

**Apply `authoring-rules.md` "ADR admission gate" before any filesystem write or mapping initialization**, including its implementation substitution test:

- Fails the gate: stop without creating `docs/adr/`, `.mapping.json`, a category or an ADR, and say in one line which replaceable means it is and where it belongs.
- Might establish a trust boundary or externally supported contract: ask only about that boundary or contract.
- A refactor: ask once whether it alters behavior or a decision (adopted alternative, state transition, key design).

**After admission, apply `authoring-rules.md` "Decision identity check — update before create" before any filesystem write, category creation or ADR number allocation**:

- When ADRs exist, start with the categories that can own the decision: `bun "${CLAUDE_PLUGIN_ROOT}/scripts/adr-index.mjs" list --category <key>` prints their ADRs with Status and summary. `/adr-search` or `bun "${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs" --query "<text>" --json` finds plausible owners elsewhere; inspect its diagnostics, and do not take an empty result as proof the decision is new. Widen across categories, up to the whole index (`list` without `--category`), while the owner is unclear or the change spans boundaries. Read each plausible body in full.
- When an existing ADR owns the question, leave the new-ADR path: no category, `NNNN` or new file. Route to `/adr-impl <existing-category>` when the code has not changed yet, or to `/adr-sync <existing-category>` when the code already embodies the decision.

On the new-ADR path, print `--set layout` and read [repository setup](references/repository-setup.md) for rule-document seeding and refresh, a missing mapping, and category growth.

### 2. Elicit the decision's motivation

Establish these from the request, supplied sources and existing context, asking only about what is missing and grouping related gaps. Where those facts or the stated intent support an answer to a gap, including a boundary the stated rule already implies, draft it as your proposal and ask to confirm it, so approving the draft settles it.

1. **Purpose**: the problem or need driving the decision.
2. **Decision Drivers** (`authoring-rules.md` "Decision Drivers"): the facts that discriminate between options.
3. **Decision**: the choice in one core line, plus:
   - **The requirement contract** (`authoring-rules.md` "Requirements — what the result must honor"), recorded even when the user says it "can go in the code".
   - **Observable evidence per contract row** (`authoring-rules.md` "Reviewable contract rows and observable evidence").
   - **Only assumptions that change the decision** (`authoring-rules.md` "Decision-changing assumptions"); [candidate verification](references/candidate-verification.md) settles them before approval.
4. **Alternatives** (`authoring-rules.md` "Alternatives"): the realistic options that actually existed.
5. **Prerequisites**: categories that must be implemented first, as category keys or "none". A same-context decision this one only cites is a Related link, not a prerequisite. Another context is never linked: a cross-context prerequisite gets a Relied-on boundary row naming its published element, and a cross-context citation is dropped. Saving this ADR edits no ADR body it does not own (`authoring-rules.md` "No single point of change").
6. **Bounded context**: from the feature-boundary model, reusing confirmed grouping; ask only when business ownership is materially unclear. When every cross-context dependency points at one other context, propose that context instead. `subdomainType` (core/supporting/generic) is optional.

If the user doesn't know, don't guess. A requirement value or rule, an acceptance criterion or a contract-affecting assumption stays visibly unresolved in the draft and blocks approval of the contract that depends on it; never save it blank to fill in during `/adr-impl`. Only a row pending on an upper-level business change may remain in an approved revision. Other missing information may stay out if the user agrees.

### 3–5. Draft the ADR and index

Print `--set author-write`, read `reader-first-writing.md` and [draft and index](references/draft-and-index.md), and draft the ADR (and a metadata entry for a new category) in the disposable tree `adr-draft.mjs init` creates.

### 6. Verify before saving

Read [candidate verification](references/candidate-verification.md) and print `--set author-check`.

### 7. Confirm and save

Read [approval and save](references/approval-and-save.md), present the Decision Digest, and save with `adr-draft.mjs apply` once approved. Silence or a passing draft check is not approval.

### 8. Next step, and a review only when it is worth it

Read [after-save review](references/after-save-review.md) for whether an independent `/adr-review <saved-adr-path>` is worth running, then continue authorized work or name the next step.
