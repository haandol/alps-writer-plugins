---
name: adr-impl
description: Implement an ADR — check dependencies first, implement prerequisites in topological order, write code, run tests, apply verified low-risk refactors, check the implemented contract rows against the ADR's observable criteria, then auto-promote ADR Status from Proposed to Accepted. Enforces the ADR-first development cycle. Use when the user invokes /adr-impl or asks to implement an ADR / a Proposed feature whose decision is already recorded. Keywords - "/adr-impl", "ADR 구현", "implement ADR", "Proposed ADR 코드 반영".
argument-hint: "[adr-path-or-category]"
---

# adr-impl

Reach Accepted by implementing the approved contract, clearing prerequisites, testing real behavior and passing final review. When evidence is missing, name the next action that can establish it. Follow the [acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action).

> **Reports**: Before human-facing reports, apply [report-writer](../report-writer/SKILL.md).

Land an edited implemented contract and its code on the shared branch together
(`authoring-rules.md` "change unit").

Use the context glossary, then the root glossary, for terms needed to implement
the ADR. If an authorized change needs a definition, or ADR content relies on a business term
where `docs/ontology/` holds Turtle documents, follow `${CLAUDE_PLUGIN_ROOT}/references/glossary.md`
under the existing approval. Keep requirements in the ADR.

When `docs/ontology/` holds Turtle documents, read
`${CLAUDE_PLUGIN_ROOT}/references/business-context.md` before planning an ADR
change or code of a feature linked to a process step. Name the checked context in
the plan, connect its business scenarios to approved ADR rows and tests, and name
any observation the change cannot establish, with why. Only ADR rows judge
completion and Status: ask about an open path separately, never as a
precondition. Without them, skip it. Use its scoped retrieval route.

Implements the specified ADR in code. Once implementation, tests, the verified refactor pass, and the completion check pass, it automatically updates a `Proposed` target to `Accepted`; an existing `Accepted` target whose decision and requirement contract remain unchanged stays `Accepted` throughout. **If no ADR exists, apply the ADR admission gate first.** Write an ADR with `/adr-new <category>` only for a durable requirement or architectural decision; implement replaceable libraries, SDKs, frameworks, credential/auth wiring, and other code-level choices without creating one. If an ALPS Section 7 feature already exists, batch-convert with `/feature-to-adr`.

> Status semantics: `Proposed` means "the ADR has been proposed but is not implemented", `Accepted` means "implementation complete", `Backlog` means "recorded, not a development target yet". This command transitions only a `Proposed` target after completion; a `Backlog` target becomes `Proposed` only when the user schedules it (step 1).

> **Language**: this skill and every other harness prompt are written in English, but talk to the user and write the ADR body in the language the user writes in (`authoring-rules.md` "Conventions"). Any user-facing phrasing below is a guide, not a literal string.

## Procedure

> **Read the rules this command acts on before implementing:** run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs --toc "concepts.md#What an ADR covers — the gray zone between business and code::own" "concepts.md#Status::own" "concepts.md#Automatic transition rules" "authoring-rules.md#Requirements — what the result must honor" "authoring-rules.md#Conventions"` from the repository root. It prints the repository's own copy (hand-edited or pinned copies included), names any section taken from the plugin template or a pre-0.5.0 `README.md`, and lists the other headings. This command **enforces requirement values at face value** (step 4) and **transitions a completed `Proposed` target** (step 7), so act on those rules, not remembered defaults. Print any further cited section the same way before relying on it.

1. **Identify the target ADR**

   Resolve the argument with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs --resolve <argument>`.
   For a missing/ambiguous
   target, no selection, a `Backlog` target or deferral request, or a requested
   change to an `Accepted` decision, read
   [target and change](references/target-and-change.md). It owns renamed-path
   recovery, Proposed selection, Backlog scheduling and deferral, decision
   identity and ADR-first changes.
   Behavior-preserving work keeps an unchanged dated `Accepted` Status.
   Admitted contract changes require the owning ADR first; every Status change
   uses `adr-status-transition.mjs` with the exact ADR path and matching index.
   Always complete step 2 before planning, even for one target.

2. **Dependency check before planning**

   Run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-prerequisites.mjs <category>...` for every
   selected target and act on its result through [dependencies](references/dependencies.md).
   A dangling reference or cycle blocks implementation; a `Proposed` prerequisite
   blocks downstream work until it is implemented and `Accepted`, and a
   Backlog-only prerequisite (exit 4) blocks it until the user schedules it. Implement
   multiple targets in the printed dependency order, never input order.

3. **Build the plan**

   After the dependency gate, read [planning](references/planning.md). It owns
   vertical Implementation Hills, derived obligations and reversible defaults,
   comprehension-load choices, optional Stacked PR delivery, semantic diff and
   the implementation intent baseline. Publish the plan as a non-blocking update
   when the exact ADR revision is already approved; never request routine plan
   approval again. Resolve protected contract choices before implementation.
   At comprehension load `8/10` or higher, give a useful non-blocking split
   direction without delaying approved implementation. Keep plans ephemeral.

4. **Implement**
   - Edit/Write in small units.
   - Use `references/implementation-hiking.md` to preserve each vertical Hill's cross-layer behavior and targeted ideal/edge evidence. Independent Hills may run in parallel or batches, or become the primary work unit while another verifies. Sequence actual prerequisites and shared-resource conflicts; never mark an unverified Hill complete.
   - Follow the behavior rules, state transitions, and integration methods stated in the ADR exactly. To implement something differently from the ADR, change the ADR first.
   - **Enforce the requirement values the ADR records, at face value** — do not arbitrarily change or "roughly approximate" limits, quotas, intervals, retention periods, ceilings, or targets; actually put in the code that enforces those values (ceiling checks, counters, expiry handling). **Non-numeric requirements are the same** — enforce exactly the allowed value sets, transition rules, mandatory-ness, permissions, visibility, ordering, uniqueness, and units that the ADR fixed (do not add a state that is not allowed, do not open a forbidden transition, and do not turn a required input into an optional one). Enum identifier names are at your discretion, but **the set and the transition rules are the contract**. If a reason arises to change a value, do not fix the code first — update the ADR first (a requirement value change is at minimum major, so also leave a one-line entry in `decision-log.md` — `authoring-rules.md` "What to log — minor vs major").
   - **A contract row marked pending on an upper-level business change is not an approved contract** (`${CLAUDE_PLUGIN_ROOT}/references/glossary.md`). Do not implement it or count it as complete; implement the approved rows, report the pending row with the change it awaits, and keep the ADR `Proposed` until the row is resolved.
   - **Unspecified values below ADR resolution are implementation discretion** — after applying the requirement gate, choose connection pool size, backoff, cache TTL, worker count, and similar replaceable means to serve the recorded intent. Absence from the ADR alone does not make a product rule discretionary. Keep implementation values out of the ADR.
   - **Replaceable implementation means are implementation discretion too** — libraries, SDK clients, frameworks, middleware, module structure, credential provider chains, signers, and adapters remain in code when the same requirement contract, system/security boundaries, and trade-offs still hold. Choosing or replacing them does not create a new ADR and does not amend this one.
   - Material implementation choices are derived once from the final code by the sufficiency review and are never written into the ADR.
   - Apply the admission gate to each choice before classifying it. A choice that changes a requirement contract or durable system/data/security boundary is not implementation discretion: stop and update the ADR first. A replaceable choice remains in the ephemeral ledger.
   - Inspect only the **externally checkable premises** the implementation relies on — provider guarantees, input provenance, ordering, uniqueness, trust boundaries, platform behavior, and similar facts. Do not reconstruct or request private chain-of-thought. Confirm a premise from code, tests, configuration, or an authoritative external contract. If the premise is unverified and its falsehood could violate the ADR contract or safety, stop automatic completion and carry it to review as an `Unverified risk`; do not silently treat it as implementation discretion.
   - Apply the same gap-resolution order during implementation. Automatically satisfy derived obligations and established low-risk domain defaults. If new evidence exposes a real product-policy gap with multiple valid outcomes, stop once, present the consolidated Decision request, update the ADR after the answer, and then continue.
   - Before creating or materially changing handwritten functions, read `${CLAUDE_PLUGIN_ROOT}/references/implementation-evidence.md` completely and apply its documentation, inline-comment, and executable-evidence contract.
   - If, mid-implementation, you judge that a gray-zone decision in the ADR (adoption rationale, domain rules, state transitions, fallback) needs to change, re-run the ADR admission gate first. If only a replaceable implementation means changes, continue in code without touching the ADR. If an admitted decision changes, do not fix the code first — stop and branch with the user on "is this an intended decision change, or is honoring the ADR the right call?" — if it is a decision change, update the ADR to the current decision first (edit-in-place; if the decision topic branches, supersede with a new ADR) and put it in the same commit; otherwise implement per the ADR. If that change is **major** (`authoring-rules.md` "What to log — minor vs major"), also leave a one-line entry in the category's `decision-log.md` — the log entry is added **at the moment you change the decision** (which is separate from the automatic Status transition in step 6 — the log records the decision, Status records the fact of implementation). If code silently drags a gray-zone decision along, the one-way PRD → ADR → code flow breaks (the same framing as `adr-sync` "Scope of the source of truth").

5. **Test**
   - Before running tests, evaluations or reproductions, read `${CLAUDE_PLUGIN_ROOT}/references/execution-boundary.md` completely; verification stays in local and test environments.
   - Reconcile every independent obligation with its actual enforcing path,
     test inputs/assertions and execution result using `implementation-evidence.md`.
     Compound rows require all clauses and relevant counterexamples; a test name,
     green suite or line coverage does not establish completion. Preserve missing
     evidence and test gaps for repair before the completion gate.
   - Run each Implementation Hill's targeted ideal case and relevant counterexample and record the command and observed result. Independent work may continue while verification runs. After every Hill has verified results, run the project's full test command once per tree and record its result with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/review-changes.mjs --fingerprint`; later steps reuse it while the fingerprint is unchanged.
   - Find the project's test command in `AGENTS.md` or `package.json`; the full run above satisfies this check.
   - Apply the ideal-case, relevant-edge, test-naming, and missing-test-path rules from `${CLAUDE_PLUGIN_ROOT}/references/implementation-evidence.md`.
   - If tests fail, do not move on to step 6 — if it is an implementation bug go back to step 4; if the ADR made the wrong decision, fix the ADR first and then go back to step 4.
   - Once the initial implementation tests pass, assess whether a separate `/adr-impl-refactor <category>` pass is warranted. Run it for multi-call-site changes, concrete duplication or unnecessary work, broad diffs, or non-trivial efficiency/complexity risk. For a local change whose final sufficiency review can cover the same axis, skip the separate pass and record that basis. When selected, its model-chosen strategy applies only high-confidence, local, behavior-preserving candidates with before/after tests.
   - A critical refactor finding does not bypass that safety gate. Changes to public contracts, schemas, dependencies, state or transition rules, permissions, validation, concurrency, transactions, fallback, resource lifetime, or error semantics are never automatic refactors.
   - If `/adr-impl-refactor` applied any code change, rerun the **full project test command** on the resulting code. Targeted before/after tests establish that each patch is locally safe; the full rerun establishes that the implementation as a whole is still complete. If it fails, do not move to step 6 — undo or correct only the refactor introduced in this pass, then rerun the tests.
   - Keep `/adr-impl-refactor`'s proposal-only items in the wrap-up. They are advice, not incomplete implementation, unless one exposes an ADR violation or a concrete functional defect that belongs back in step 4.

6. **Completion check (completion gate)**

   After final tests and any selected refactor pass, read
   [completion](references/completion.md). Validate ADR/index structure, then
   check each contract row this change implements against its observable
   criterion, repairing a missing or failing one within the approved contract
   and checking that row again, until every row and the full suite pass. Run a
   deep `/adr-impl-review` only when the user asks. A new decision,
   contradictory premise, undecidable criterion, unverified material risk or
   out-of-scope destructive repair needs user judgment. Preserve the target's
   lifecycle state throughout.

7. **Automatic Status transition when needed and wrap up**

   Follow the same completion module only after the completion check passes. Transition only
   `Proposed` targets using the deterministic status script; retain unchanged
   dated `Accepted` targets. Verify body/index lockstep and report the per-row
   result, tests, fixes and deferred advice without a routine reconfirmation, an
   unrequested HTML report or an unsolicited quiz.

**Forbidden**:

- Do not jump straight to planning/implementation without the dependency check (step 2) — even a single ADR must pass the prerequisite gate first.
- Do not start with a downstream ADR while a prerequisite ADR is unimplemented (`Proposed`, or only `Backlog`).
- Do not move an ADR into or out of `Backlog` on your own; only the user defers or schedules a decision.
- Do not implement multiple ADRs in input order — always implement in `dependsOn` topological order (prerequisites first).
- Do not implement a new requirement or architectural decision that passes the ADR admission gate without an ADR. Replaceable implementation means are exempt.
- Do not request routine implementation-plan approval when the exact approved ADR revision is unchanged. Publish the plan as a progress update and proceed.
- Do not demote an unchanged `Accepted` ADR to `Proposed` for behavior-preserving implementation or review work.
- Do not ask the user to decide a gap that the explicit contract logically resolves or that an established, reversible project/domain default resolves below ADR resolution.
- Do not silently invent product policy. Monetary rules, permissions, retention, legal/compliance behavior, irreversible data semantics, public contracts, and durable fallback choices with multiple valid outcomes require a consolidated Decision request and an ADR update.
- Reflect any decision change discovered during implementation in the ADR before modifying the code.
- Do not promote an ADR to `Accepted` when tests have not passed — Status is a fact about code behavior, not a declaration of intent.
- Do not promote an ADR before the refactor need is assessed, any selected refactor pass and required test rerun complete, and the completion check passes.
- Do not edit ADR Status fields or mapping statuses manually. Always use `adr-status-transition.mjs` with the exact target ADR path.
