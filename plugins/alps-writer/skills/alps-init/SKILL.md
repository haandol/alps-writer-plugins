---
name: alps-init
description: Bootstrap an ALPS (PRD) document via the alps-writer MCP server. Use when the user invokes /alps-init or asks to start a new ALPS/PRD document or resume an existing .alps.xml. Keywords - "/alps-init", "ALPS 시작", "PRD 작성 시작", "start a new PRD".
disable-model-invocation: true
---

# alps-init

Before classifying features, read
`${CLAUDE_PLUGIN_ROOT}/references/feature-boundaries.md`: inspect existing project
topology, then use bounded contexts and vertical user stories by default.

Record intent in the existing problem, User Story, scope and success fields:
whose outcome matters and which stated priorities bound acceptable choices, so
later agents can judge details the specification does not enumerate. For missing
or delegated choices, read the plugin-local `references/requirement-delegation.md`;
do not invent policy or extra non-goals.

Apply the Full overview’s glossary rules, including the missing-definition check
before completion.

> **Language**: talk to the user and write the document content in the language the user writes in. User-facing phrasing below is a guide, not a literal string.

1. Use the user's request to choose a new document or an existing `.alps.xml`; ask only when that choice is unclear. A completed `.lite.alps.xml` the user names is the Lite source of a new document. An existing Full document is never linked to a source later; it can serve as reference input for a new derived Full document.
2. Select the document:
   - Resume with `alps_document(action: 'load', doc_path)`. Use the profile detected from the file; for a Lite document, continue with [lite-alps-init](../lite-alps-init/SKILL.md) if it is the intended target. Resolve a conflicting target before saving.
   - With a named Lite source, call `alps_document(action: 'init', profile: 'full', project_name, output_path, source_doc_path)`. A rejected source leaves no file; report the reason (for example an incomplete Lite) with the next action the server names, and let the user complete the Lite or continue without a source.
   - Without a named source, read the overview (step 3) and open Section 1 (step 6) with the overview's one-time Lite-first mention, then initialize from the reply as the overview describes; a Lite-first choice continues in [lite-alps-init](../lite-alps-init/SKILL.md).
3. Call `alps_template(action: 'overview', profile: 'full')`, adding `doc_path` once the document exists.
   When status shows `Lite source:`, follow the Lite source rules the overview and guides add, including relaying any `Next steps:` status lists.
4. Select the confirmation mode:
   - **Atomic is the default**: one section at a time.
   - **Batch is opt-in**: use it only when the user explicitly requests batch authoring or has supplied a complete structured source that covers several sections. When the request and supplied context establish the batch scope, state it once as a progress update and begin drafting without reconfirming that scope. Ask only when the scope is unclear or would expand beyond the user's request. Sections the user leaves out of the batch are not skipped: they stay incomplete and continue in section order after the batch.
   - In batch mode, keep every section or Feature as a separately labeled draft and save each one with its own `alps_section(action: 'save', doc_path, section, subsection_id, title, content)` call only after the user approves the batch. The user may approve, reject, or revise individual items.
5. Use the authoring order **1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9**, the section numbers; Section 5 defines the Feature IDs Sections 6 and 7 reuse.
   - For a new document, start at Section 1.
   - After loading an existing document, call `alps_document(action: 'status', doc_path)`, summarize the completed sections once, and resume at the first section in that order that is not `✅ Written`.
   - Do not reopen or re-confirm a completed unchanged section unless the user requests a full review or an edited prerequisite requires that section to be revisited.
6. From the selected starting point:
   - Read `alps_template(action: 'guide', profile: 'full', section: N, doc_path)` and `alps_template(action: 'section', profile: 'full', section: N)`, then follow the overview's conversation flow: show its plain-text approval digest and save each approved `X.n` subsection before advancing. Never save a requirement contract absent from the digest, and show the full pending content when the user requests it.
   - In batch mode, read every included section's guide and template before drafting.
   - When a digest lists an unverified basis under the overview's rule and the user asks to research that item, use [alps-research](../alps-research/SKILL.md).
   - **Sections 2 and 8 (KPIs and MVP Metrics):** read `${CLAUDE_PLUGIN_ROOT}/references/outcome-evaluation.md`; the Section 2 and 8 guides own the KPI and tension-metric rules.
7. **Section 7 (Feature-Level Specification)**: read `${CLAUDE_PLUGIN_ROOT}/references/outcome-evaluation.md` when defining acceptance and improvement; the Section 7 guide owns the Feature rules, including one approval and save unit per Feature.
8. After all nine Sections are approved and written, confirm completion with
   `alps_document(action: 'status', doc_path)` (a derived Full document needs `Completion: ✅ Complete`)
   and export it. Then ask once, under the overview's invitation rule, with one choice:
   - the optional deep-research review, following [alps-research](../alps-research/SKILL.md);
   - transferring implementation ownership to ADRs with `/feature-to-adr`: successful handoff makes the ADR set the implementation authority and leaves the PRD a legacy planning document that normal implementation no longer reads. For one decision only, point to `/adr-new <category>`. Both need the adr-writer plugin; if it is not installed, give the instruction for the current client — `codex plugin add adr-writer@alps-writer` for Codex, `/plugin install adr-writer@alps-writer` for Claude Code;
   - or neither for now.

   Apply any resulting edits through the existing approval boundary.
