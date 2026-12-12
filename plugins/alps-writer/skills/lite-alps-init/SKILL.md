---
name: lite-alps-init
description: Bootstrap or resume an eight-section Lite ALPS business-requirements document — evaluable business, functional, non-functional and edge-case requirements with KPIs and tension metrics, no technical requirements — using the same conversational authoring flow as Full ALPS.
argument-hint: "[project-name-or-lite-alps-path]"
---

# lite-alps-init

Before grouping requirements, read
`${CLAUDE_PLUGIN_ROOT}/references/feature-boundaries.md`: inspect existing project
topology, then use bounded contexts and vertical user stories by default.

Intent bounds the details AI proposes: keep whose problem is being solved, the
intended outcome, and supplied priorities or scope in the existing Business
Context and optional exclusions, without adding an intent section or inventing
exclusions. Read the plugin-local `references/requirement-delegation.md` for
missing or delegated choices.

Apply the Lite overview’s glossary rules, including the missing-definition check
before completion.

> **Language**: talk to the user and write the document in the language the user uses.

Lite shares Full ALPS's approval and saving boundary: follow the overview's conversation steps,
present a plain-text approval digest, and save only after explicit approval.

Lite never reads or updates a Full document. Never present Lite completion as Full completion,
implementation readiness, or ADR handoff.

1. Use the user's request to choose a new Lite ALPS document or resume an existing
   `.lite.alps.xml`; ask only when that choice is unclear.
2. Call `alps_document(action: 'init', profile: 'lite', project_name, output_path)` or
   `alps_document(action: 'load', doc_path)`.
   On resume, use the profile detected from the file. For a Full document,
   continue with [alps-init](../alps-init/SKILL.md) if it is the intended target.
   Resolve a conflicting target before saving. A Lite document in another section format is
   rejected unchanged; offer to author a new Lite document using it as reference input.
3. Call `alps_template(action: 'overview', profile: 'lite')`.
4. Select atomic or batch confirmation and handle supplied sources under the overview's rules.
5. Use the authoring order **1 → 2 → 3 → 4 → 5 → 6 → 7 → 8**:
   Business Context, Business Requirements, Functional Requirements,
   Non-Functional Requirements, Edge Cases, Success Criteria, Out of Scope, and Demo Scenario.
   - Every Section except Section 7 is required.
   - Section 7 is optional and remains unwritten when the user has no explicit exclusions and the
     approved boundary is not materially ambiguous.
   - After loading, call `alps_document(action: 'status', doc_path)`, summarize completed required
     Sections once, and resume at the first incomplete required Section.
6. For each Section, call `alps_template(action: 'guide', profile: 'lite', section: N)` and
   `alps_template(action: 'section', profile: 'lite', section: N)`, then follow the overview's
   conversation steps and that guide. Each identifier is defined once in its owning subsection:
   `BR-n` 2.1, `FR-n` 3.1, `NFR-n` 4.1, `EC-n` 5.1, `KPI-n` and adopted `TM-n` 6.1.
7. When defining Section 6 results, read `${CLAUDE_PLUGIN_ROOT}/references/outcome-evaluation.md`
   and keep its application at Lite resolution; the Section 6 guide owns the KPI and
   tension-metric rules.
8. When a digest lists an unverified basis under the overview's rule and the user asks to research
   that item, use [alps-research](../alps-research/SKILL.md).
9. When the requested document work is complete, call `alps_export(doc_path)`.
10. Lite is complete when `alps_document(action: 'status', doc_path)` reports `Completion: ✅ Complete`.
    While it reports incomplete, relay the `Next steps:` it lists and offer to do the next one. Once
    complete, close with one message: the overview's optional deep-research review invitation
    (following [alps-research](../alps-research/SKILL.md) if requested) and a single mention that
    this Lite can be the source of a derived Full ALPS (`/alps-init` with this Lite as source) when
    implementation preparation is needed. Apply any resulting edits through the Section approval
    boundary.
