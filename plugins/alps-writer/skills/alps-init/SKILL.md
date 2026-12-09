---
name: alps-init
description: Bootstrap an ALPS (PRD) document via the alps-writer MCP server. Use when the user invokes /alps-init or asks to start a new ALPS/PRD document or resume an existing .alps.xml. Keywords - "/alps-init", "ALPS 시작", "PRD 작성 시작", "start a new PRD".
disable-model-invocation: true
---

# alps-init

Resume from the selected ALPS document. Working notes are optional, local to
this task, and recoverable from the document and supplied sources.

Every call on an existing document requires `doc_path`: use the document path returned by
init/load for reads, saves, glossary operations, status and export. Pass it even
after loading; no other call selects a default document.

Before classifying features, read
`${CLAUDE_PLUGIN_ROOT}/references/feature-boundaries.md`: inspect existing project
topology, then use bounded contexts and vertical user stories by default.

Preserve intent because later agents must judge details the specification does
not enumerate. Use the existing problem, User Story, scope, and success fields
to explain whose outcome matters and which stated priorities bound acceptable
choices. When interpreting missing or delegated choices, read the plugin-local
`references/requirement-delegation.md`. Propose details that serve that intent
within the existing approval boundary; do not invent policy or extra non-goals.

Use the Full overview’s optional glossary rules. Clarify an unfamiliar term
at first use when its meaning is missing, and include its definition in the
current section approval. Check for missing definitions before completion.

> **Language**: this skill and every other harness prompt are written in English, but talk to the user and write the document content in the language the user writes in. Any user-facing phrasing below is a guide, not a literal string.

> **Non-invasive harness**: the saved ALPS document owns durable product
> context. Interview sequencing, tool-call planning, approval views, and model
> orchestration are disposable execution details. Do not request private
> chain-of-thought or persist hidden state that would make the document unusable
> after this plugin is removed.

1. Use the user's request to choose a new document or an existing `.alps.xml`; ask only when that choice is unclear. A completed `.lite.alps.xml` the user names is the Lite source of a new document. An existing Full document is never linked to a source later; it can serve as reference input for a new derived Full document.
2. Select the document:
   - Resume with `alps_document(action: 'load', doc_path)`. Use the profile detected from the file; for a Lite document, continue with [lite-alps-init](../lite-alps-init/SKILL.md) if it is the intended target. Resolve a conflicting target before saving.
   - With a named Lite source, call `alps_document(action: 'init', profile: 'full', project_name, output_path, source_doc_path)`. A rejected source leaves no file; report the reason (for example an incomplete Lite) with the next action the server names, and let the user complete the Lite or continue without a source.
   - Without a named source, read the overview (step 3) and open Section 1 (step 6) before initializing, making the overview's one-time Lite-first mention in that same message. Initialize after the reply: from the Lite the user names, through [lite-alps-init](../lite-alps-init/SKILL.md) if they choose to write the Lite first, and otherwise with `alps_document(action: 'init', profile: 'full', project_name, output_path)`, using the reply as Section 1 input.
3. Call `alps_template(action: 'overview', profile: 'full')`, adding `doc_path` once the document exists, to fetch the authoring guide for all nine sections.
   When status shows `Lite source:`, pass `doc_path` to every overview and guide call and follow the Lite source rules they add. Read Lite with the absolute `Lite source path:` status reports. When status reports that the source changed since the last Full save, offer one explicit re-derivation; when it reports the source unavailable or incomplete, relay its `Next steps:` and offer to restore or complete the Lite.
4. Select the confirmation mode:
   - **Atomic is the default**: discuss, present, confirm, and save one section at a time.
   - **Batch is opt-in**: use it only when the user explicitly requests batch authoring or has supplied a complete structured source that covers several sections. When the request and supplied context establish the batch scope, state it once as a progress update and begin drafting without reconfirming that scope. Ask only when the scope is unclear or would expand beyond the user's request. Sections the user leaves out of the batch are not skipped: they stay incomplete and continue in section order after the batch.
   - In batch mode, keep every section or Feature as a separately labeled draft and save each one with its own `alps_section(action: 'save', doc_path, section, subsection_id, title, content)` call only after the user approves the batch. The user may approve, reject, or revise individual items.
5. Use the authoring order **1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9**, the section numbers; Section 5 defines the Feature IDs Sections 6 and 7 reuse. A document in the earlier order (Section 5 Design, 6 Requirements) loads in this order and is rewritten in it on its first approved save.
   - For a new document, start at Section 1.
   - After loading an existing document, call `alps_document(action: 'status', doc_path)`, summarize the completed sections once, and resume at the first section in that order that is not `✅ Written`.
   - Do not reopen or re-confirm a completed unchanged section unless the user requests a full review or an edited prerequisite requires that section to be revisited.
6. From the selected starting point:
   - Read `alps_template(action: 'guide', profile: 'full', section: N, doc_path)` and `alps_template(action: 'section', profile: 'full', section: N)`. Reuse supplied context; ask one focused question or at most two closely related questions only when required information is missing. Then show the overview's concise plain-text approval digest, confirm, and call `alps_section(action: 'save', doc_path, section: N, subsection_id: ..., title, content)` once per approved `X.n` subsection before advancing. Never save a requirement contract absent from the digest, and show the full pending content when the user requests it.
   - In batch mode, repeat the guide/read step for every included section before drafting, present the sections as separate approval units, and save them separately after approval.
   - Never skip an incomplete section at your own discretion. Even one that looks trivial must be seen and approved by the user before moving on.
   - When a digest lists an unverified basis under the overview's rule and the user asks to research that item, use [alps-research](../alps-research/SKILL.md).
   - When a ticket, incident, PDF, or other reference is supplied, use it as ephemeral input. Persist only product intent, observable behavior, exact contracts, durable boundaries, success conditions, and explicit non-goals. Do not copy ticket IDs, logs, code paths, implementation plans, or code-recoverable technology facts unless they establish a requirement or durable boundary.
   - **Section 4.1 requires two diagrams:** one Mermaid `C4Context` and one Mermaid `C4Container`. Treat both as required even for a simple system. These are the only C4 levels ALPS permits: never generate Component, Dynamic, Deployment, or Code-level C4 diagrams, and never place modules, classes, functions, files, or methods in the Container diagram.
   - **Section 4.2 stores Architecture Constraints, not a technology inventory:** preserve scale assumptions and mandated platform, provider, data, security, or deployment boundaries that a regenerated implementation must honor. Leave replaceable frameworks, SDKs, ORMs, internal database products, credential plumbing, module layouts, CI tools, and tuning values to code.
   - **Sections 2 and 8 (KPIs and MVP Metrics):** read `${CLAUDE_PLUGIN_ROOT}/references/outcome-evaluation.md`. A KPI is a proxy for the MVP hypothesis; users rarely think of its tension metric, so for each one always derive an abuse, shortcut or opposite-failure scenario and propose a tension metric of the same purpose that worsens in it, stating the scenario. Keep each tension next to its KPI in Section 8. The user decides adoption; a declined candidate is never a completion gate, and an adopted one stays monitoring-only without a target unless the user confirms it as required.
7. **Section 7 (Feature-Level Specification)**: read `${CLAUDE_PLUGIN_ROOT}/references/outcome-evaluation.md` when defining acceptance and improvement, and follow the Section 7 guide, which owns the Feature rules: one approval and save unit per Feature, its Evaluation Rubric and Demo outcome, first-reader readability, optional diagrams, and split suggestions.
8. After all nine Sections are approved and written, confirm the selected document's
   completion with `alps_document(action: 'status', doc_path)` and export it. A derived Full
   document is complete only when status reports `Completion: ✅ Complete` (no unreferenced Lite
   IDs and no references to IDs the Lite does not define). Then close with one choice that
   holds the overview's optional deep-research review invitation and the ADR handoff:
   - an optional deep-research review of the ALPS items' evidence and errors, following
     [alps-research](../alps-research/SKILL.md) for source selection and fallbacks;
   - transferring implementation ownership to ADRs with `/feature-to-adr`. Explain that successful handoff makes the ADR set the implementation authority and leaves the ALPS PRD as a legacy planning document; normal implementation will no longer read it. For one decision only, point to `/adr-new <category>`. Both need the adr-writer plugin; if it is not installed, give the instruction matching the current client — `codex plugin add adr-writer@alps-writer` for Codex, `/plugin install adr-writer@alps-writer` for Claude Code;
   - or neither for now.

   Ask once. Reuse a review request or an answered choice already in the current
   conversation: an earlier review request starts the review without asking again. An
   unanswered choice, decline or deferral starts nothing and leaves completion unchanged.
   Apply any resulting edits through the existing approval boundary.
