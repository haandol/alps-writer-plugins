# ALPS (PRD) Template

Section templates carry optional worked examples: `alps_template(action: 'section', profile: 'full', section: N, include_examples: true)`.
Example values are fictional, never defaults.

## Sections

1. Overview - Define the product vision, target users, core problem, solution strategy
2. MVP Goals and Key Metrics - Articulate measurable goals that validate the MVP hypothesis
3. Demo Scenario - Describe the demo scenario showing how key hypotheses can be validated
4. High-Level Architecture - Provide C4 Context and Container diagrams plus durable Architecture Constraints; exclude implementation technology inventories
5. Requirements Summary - Enumerate all core functional and non-functional requirements
6. Design Specification - Detail the UX and page flow
7. Feature-Level Specification - Present complete user stories and one Demo outcome for each feature
8. MVP Metrics - Detail methods for collecting and analyzing data
9. Out of Scope - List features deferred for future iterations

> **Authoring order:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9, the same as the section numbers.
> Section 5 (Requirements) defines the Feature IDs (F1, F2, …) that Section 6 (Design) and Section 7 (Features) reuse.

---

## Lite source derivation

A Full document may derive from a completed current-format Lite ALPS document, the upper business
baseline, via `alps_document(action: 'init', profile: 'full', project_name, output_path, source_doc_path)`.
The server never changes the Lite, and a Full document without a source is never linked later.

When the user starts a new Full document without naming a Lite source, mention once, in the message that
opens Section 1 with its first question, that they can write a Lite ALPS first or name a completed Lite as
the source, without waiting for a separate answer. Initialize after their reply: from the Lite they name, as
a Lite document if they choose to write it first, and otherwise without a source, using the reply as
Section 1 input.

When status shows `Lite source:`, pass `doc_path` to overview and guide calls; they then add the Lite
source conversion rules.

<lite_source>
This document records a Lite source, so each Section guide's Lite source block applies:

- Propose each Section as a converted draft of its matching Lite Sections. Never re-ask what Lite answered;
  ask only about technical-resolution choices.
- Keep every Lite value, unit, rule, permission, required flag, acceptance criterion, KPI and TM calculation
  and required or monitoring use. Add only technical-resolution content (measurement and evaluation methods,
  technical boundaries, error responses, technical thresholds) that names the Lite ID it serves and never
  accepts a result the Lite criterion rejects.
- Never add a business rule, business value, permission or user-visible acceptance criterion without a Lite
  ID. Present a missing, conflicting or ambiguous business meaning as a Lite change proposal naming the
  affected Lite IDs; save it in the Lite document only through that Lite Section's approval, then propose
  updates to already-saved Full units that reference the changed IDs. If the user declines, continue with
  the current Lite meaning. Do not save a Full unit that depends on a pending proposal.
- Mark converted content with `Source requirements:` and its Lite IDs. Required FRs become
  Features (5.1 and 7.x), Required NFRs 5.2 mandatory constraints, Required ECs Feature edge cases, KPIs and
  TMs Sections 2.2 and 8, BRs Feature rules, cases or 4.2 constraints; Optional items are converted or
  deferred to Section 9. Only a BR fully judged by other IDs' cases
  may be marked as needing no technical requirement, and the digest names those IDs.
- `alps_document(action: 'status', doc_path)` reports Lite IDs not referenced in Full and references to IDs the
  Lite does not define. A derived Full is complete only when both lists are empty and every Section is
  written. Handoff to ADRs stays Feature-level and never carries Lite paths, Lite IDs or
  `Source requirements` markers.
- When status reports that the Lite source changed since the last Full save, offer one explicit
  re-derivation; the notice does not block completion. Re-derive only on request: change nothing when the
  meaning is the same, propose updates for changed or added Lite requirements through the existing approval
  units, and never delete Full content for a removed Lite requirement without the user's choice.
- Read Lite with the absolute path status reports as `Lite source path:`, not the relative `Lite source:`.
- If status reports the Lite source as unavailable or incomplete, Lite coverage is unverified and the document
  is not complete; resume, saves and export still work. Never stop at the blocked state: relay the
  `Next steps:` status lists (such as restoring the Lite at the reported path or completing it through its
  own Section approval) and offer to do the next one.

</lite_source>

---

## Conversation Guide

### Optional glossary appendix

Jargon, an uncommon term or acronym, or an expression that cannot be written out plainly needs a clear
meaning in this document: reuse the user's explanation, otherwise ask at first use and wait before
finalizing dependent content. An acronym's expansion is not enough when its product meaning stays
ambiguous; never substitute an inferred definition.

Reuse definitions from `alps_glossary(action: 'read', doc_path)`. Include new or changed definitions in the
current section's approval digest, then call `alps_glossary(action: 'save', doc_path, term, definition)`
for each confirmed entry, with no separate approval, terminology interview, or final glossary stage.
Resolve a conflict with an existing meaning with the user before updating the definition and affected content.

The appendix holds only each term and its meaning and follows the numbered sections only when needed; no
empty placeholder. It is optional, but defining a qualifying term is mandatory: before completion, check
that every qualifying term has a clear, consistent definition. Short first-use explanations and all
requirement rules stay in their owning body sections.

<conversation-flow>
For EVERY section:
1. Call `alps_template(action: 'guide', profile: 'full', section: N)` before writing
2. Briefly explain the section's purpose
3. Reuse supplied context and ask 1 (max 2) focused questions only for information still missing
4. When complete, present a concise plain-text approval digest and ask for confirmation
5. Only AFTER explicit approval, call `alps_section(action: 'save', doc_path, section, subsection_id, title, content)` once per X.n subsection, with the `subsection_id` and `title` of that section's XML template
6. Move to the next section in the numeric authoring order above

<section-level-checkpoint>
Confirmation is per SECTION by default. Batch confirmation needs explicit user opt-in or a complete structured source covering several sections; every section stays a separate approval unit and none is silently skipped.
</section-level-checkpoint>

<approval-digest>
The approval view is a disposable reading aid, not the stored document.

- Keep it readable as raw text: short labels and lists, never tables, checkbox syntax, or decorative headings as the only structure.
- Identify the Section or Section 7 Feature and include its purpose/user value, scope and non-goals, mandatory requirements, every contract-bearing value or rule with its basis, success or Demo outcome, and unresolved questions.
- Contract-bearing information includes values and units, allowed value sets, allowed or forbidden transitions, mandatory inputs, permissions and visibility, ordering and uniqueness, scope boundaries, and success conditions. State each as given; never add its converse or a rule the input does not state.
- Omit repeated explanations, examples, Markdown decoration, implementation detail, and ephemeral reference input (ticket IDs, logs, code paths, replaceable technology, tuning values) silently: never name them as non-goals, exclusions or items not recorded.
- Never save a requirement contract that was absent from the digest. The stored prose may expand explanation, but it may not add or change a requirement, scope boundary, or success condition the user did not see.
- When an approval unit relies on an external factual claim or figure (a regulation, a market or user figure, an external service limit) that the document and supplied sources do not establish, list it under unresolved questions as an unverified basis and offer research for that item only. This adds no question step: approve, revise and defer stay available, research starts only on request, an approved basis stays unverified, the offer is not repeated for the same item in the conversation, and the post-completion invitation is unchanged. Make no offer for a chosen goal or policy or an already established fact.
- End with clear choices to approve, revise a named item, or defer. Show the full pending content when the user requests it.
  </approval-digest>

<section-7-rule>
Each Section 7 Feature `7.x` is its own approval and save unit, in batch mode too; the Section 7 guide owns the Feature rules.
</section-7-rule>
</conversation-flow>

<change-requests>
For an edit, show only the changed part of the approval digest with a short note of what changed. After approval, save with the same `subsection_id` and the template's original `title` to overwrite the unit in place, then continue in authoring order without asking again for that unit.
</change-requests>

<reference-document-handling>
Treat a supplied PDF, ALPS (PRD) or other reference as ephemeral input. Persist only product intent, observable behavior, exact requirement contracts, durable boundaries, success conditions and explicit non-goals at the Section that owns them; leave out ticket IDs, logs, code paths, implementation plans, framework or library names and other code-recoverable facts unless they establish a requirement or durable boundary. For a missing contract or protected decision, show what the source establishes and ask only about the gap.
</reference-document-handling>

## Optional research after completion

After all nine Sections are approved and written — and, for a derived Full document, the
status Completion line is complete — check `alps_document(action: 'status', doc_path)`, export,
and ask once whether the user wants a deep-research review of the ALPS items' evidence and errors,
reusing an explicit request or answered choice in the conversation. An unanswered invitation,
decline, deferral, or research failure leaves document completion intact.
Start only on request, with the bundled `alps-research` skill (built-in deep research, then
web search, then DuckDuckGo MCP when web search is unavailable or fails). Keep findings
read-only until the user approves specific edits.
