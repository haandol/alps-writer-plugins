# Lite ALPS Template

Lite ALPS is an eight-section business-requirements document, refined until technical requirements can
be derived without another business question, free of technical requirements, and evaluable throughout.

## Sections

1. Business Context - Capture the Target User and Core Problem, then the Intent and Desired Outcome
2. Business Requirements - Propose identified business rules, policies and constraints (`BR-n`)
3. Functional Requirements - Propose identified user-observable behaviors (`FR-n`) and one business-wording `C4Context` Business Context Diagram
4. Non-Functional Requirements - Propose identified, observable quality expectations (`NFR-n`)
5. Edge Cases - Propose identified boundary, failure and abuse situations (`EC-n`)
6. Success Criteria - State release acceptance and propose KPIs (`KPI-n`) with tension metrics (`TM-n`)
7. Out of Scope - Optionally record explicit exclusions in one list
8. Demo Scenario - Work backward to propose one executable scenario that shows every Required FR

> **Authoring order:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8.
> Section 7 is optional and may remain unwritten. Every other Section is required.

## Requirement identifiers

- Define each identifier once in its owning subsection: `BR-n` in 2.1, `FR-n` in 3.1, `NFR-n` in 4.1,
  `EC-n` in 5.1, `KPI-n` and adopted `TM-n` in 6.1. `n` is a positive integer without leading zeros.
- A definition starts a table row's first cell, a list item, or a heading; every other occurrence is a
  reference. Keep an approved identifier on its requirement after rewording or reordering, and never reuse a
  deleted identifier for another meaning.
- When an approved item changes or is deleted, show every later item and demo step that references it in
  the same approval digest. Lite is complete only when every required Section is written and
  `alps_document(action: 'status', doc_path)` reports no undefined references.

## Evaluable, technology-free requirements

- Every BR, FR, NFR and EC states Required or Optional and an observable pass/fail criterion: the
  situation, the user-visible or business-verifiable result, and its basis (policy, regulation, contract,
  existing business behavior, or the user's decision).
- Keep values, units, population and conditions exact. Never blur them into "appropriate" or "reasonable",
  and never fix a value the user did not supply or approve.
- Do not save a Section while an acceptance-changing value or policy remains unresolved; offer
  approve-after-answer or defer.
- Record a business-mandated external system, data location or access channel as the business boundary it
  fixes, with its basis. Keep a product name only when a contract, regulation or organization policy
  mandates it. Never record replaceable technology.
- Release acceptance requires every Required BR, FR, NFR and EC to pass. KPIs and tension metrics observe
  the outcome after release and gate release only when the user confirms them as required with a basis.

## Conversation Guide

### Optional glossary appendix

Jargon, an uncommon term or acronym, or an expression that cannot be written out plainly needs its
meaning in this document, in proposal-led Sections 2-6 and 8 too: reuse the user's definition, otherwise
ask at first use and wait before finalizing dependent content. An acronym's expansion alone may not
explain its product meaning.

Reuse definitions from `alps_glossary(action: 'read', doc_path)`. Include new or changed definitions in the
current Section's approval digest and save them with `alps_glossary(action: 'save', doc_path, term, definition)`
after that approval, with no separate approval, upfront interview, or final writing stage. Resolve
conflicting meanings with the user before updating affected content; never invent a confirmed definition.

The trailing Glossary Appendix holds only actual definitions (term and meaning); no placeholder. It is
optional, but defining a qualifying term is mandatory: check definition coverage before completion. Short
first-use explanations and requirement rules stay in the body.

For every Section that needs content:

1. Call `alps_template(action: 'guide', profile: 'lite', section: N)` and `alps_template(action: 'section', profile: 'lite', section: N)`.
2. Explain the Section's purpose briefly.
3. Section 1 asks for missing business context. Sections 2-6 and 8 present an AI proposal first and ask one
   focused question, or at most two closely related questions, only for missing context that cannot be
   proposed, an undefined term, or a choice that would change money, permissions, law or regulation,
   privacy or safety, irreversible data meaning, an external promise, or the acceptance boundary.
4. When the Section is complete, present a concise plain-text approval digest.
5. Save only after explicit approval with `alps_section(action: 'save', doc_path, section, subsection_id, title, content)`.

Use atomic confirmation by default. Batch confirmation needs the user's explicit request or a complete
structured source covering several Sections, and keeps every Section a separate approval and save unit.

Treat every supplied ticket, incident, PDF, earlier Lite document, or structured source as ephemeral
input: preserve only its business meaning (problem, intent and outcome, rules, behavior, quality
expectations, edge cases, success criteria, explicit exclusions) at the owning Section, never source IDs,
logs, code paths, implementation plans, or code-recoverable technology facts.

## Approval Digest

The digest is a disposable reading aid, not another document.

- Include the approval unit's purpose, confirmed scope, requirement identifiers with Required or Optional,
  applicable values and rules, pass/fail criteria, affected later items, and unresolved questions.
- Show proposed values as ordinary document content; do not add inference-origin labels.
- Omit repeated explanations, examples, Markdown decoration, and technology or ephemeral source detail
  silently, never as an exclusion list.
- Never save a requirement, scope boundary, success condition, or exclusion absent from the digest.
- When an approval unit relies on an external factual claim or figure (a regulation, a market or user figure, an external service limit) that the document and supplied sources do not establish, list it under unresolved questions as an unverified basis and offer research for that item only. This adds no question step: approve, revise and defer stay available, research starts only on request, an approved basis stays unverified, the offer is not repeated for the same item in the conversation, and the post-completion invitation is unchanged. Make no offer for a chosen goal or policy or an already established fact.
- End with clear approve, revise, and defer choices; show the full pending content when requested.

## Scope Boundary

Lite ALPS records business requirements only. It does not ask for architecture wizards, `C4Container`,
technology stacks, interfaces, storage, deployment, libraries, code structure, Feature IDs,
implementation plans, or ADR handoff.

Lite never reads or updates a Full document, and completing Lite never completes a Full document. A
completed Lite can be the source of a derived Full ALPS
(`alps_document(action: 'init', profile: 'full', project_name, output_path, source_doc_path)`) that keeps
each requirement's business meaning. Lite stays the upper business baseline: business changes are made here
and reach a derived Full only through an explicit re-derivation.

## Optional research after completion

After every required Section is approved and written (an unwritten optional Section 7 does not block
this), check `alps_document(action: 'status', doc_path)`, export, and ask once whether the user wants a
deep-research review of the ALPS items' evidence and errors, reusing an explicit request or answered choice
in the conversation. An unanswered invitation, decline, deferral, or research failure leaves document
completion intact. Start only on request, with the bundled `alps-research` skill (built-in deep research,
then web search, then DuckDuckGo MCP when web search is unavailable or fails). Keep findings read-only
until the user approves specific edits.
