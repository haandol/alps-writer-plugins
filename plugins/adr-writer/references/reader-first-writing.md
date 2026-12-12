# Reader-first writing

Use this guide for ADR bodies, decision digests, and human-facing review reports.
It changes presentation, never the underlying contract or evidence.
For human-facing reports, first apply `${CLAUDE_PLUGIN_ROOT}/skills/report-writer/SKILL.md`;
its domain hierarchy and editorial checks own final delivery. ADR source documents
retain their required schema.

## Start from the reader's question

Write for the reader's decision, and keep each statement's evidence level
(observed fact, supported inference, proposal) visible. Connect the concrete problem and intended outcome to the answer before supporting
detail. Keep an urgent finding visible immediately; supply only the context the
reader needs to interpret it. Put prerequisites where they first matter.

For ADR bodies, `authoring-rules.md` "Reading order — intent before detail" and
"Prose style" own the section order and sentence rules (from the repository's
ADR rules, falling back to the plugin templates); keep the required schema. The
Decision Digest follows the same intent-to-choice order before classification
or scoring. For reports, explain how a material autonomous choice serves the
user's intent and what evidence supports the result; a familiar framework or
tidy heading order is not evidence that this judgment context exists.

## Prefer a causal path to a catalog

When the evidence establishes a user, operator, or system flow, explain:

`starting condition or trigger -> action -> system response -> observable result`

Order the report by importance to the reader. Chronological execution, file
order, and implementation order are optional tools, not the default structure.

If no coherent story exists, lead with the most consequential behavior or
decision, explain why it matters, then supply the mechanism and supporting
detail. Use a list only when independent items are genuinely easier to scan than
a causal explanation.

Never invent an anecdote, project outcome, measurement, causal relationship, or
user reaction. A story must come from the user, ADR, code, tests, configuration,
or another supplied source.

## Implementation-review explanation

Only for an implementation review, read
`${CLAUDE_PLUGIN_ROOT}/skills/adr-impl-review/references/review-hiking.md` for
Context, vertical Hills, Component/Code evidence and placement. ADR authoring
and document-only review do not load that implementation module.

## Remove mechanical writing patterns

Treat these as rewrite signals, not automatic forbidden words:

- repeated contrast templates such as `not A but B`, `A is not X; it is Y`, or
  `more than X`;
- ornamental title-cased English labels used once to make an ordinary idea sound
  like a framework;
- forced `first / second / third` symmetry when a concrete causal flow explains
  the point more naturally;
- generic bridge phrases such as `the key is`, `what matters is`, `from this
perspective`, `ultimately`, or `the direction is clear`;
- a table, diagram, blockquote, heading, or bold sentence that repeats adjacent
  prose without adding a relationship or decision;
- conclusions that sound more certain than the evidence;
- scene-setting, meta-commentary, praise, and repeated summaries that do not
  change the reader's understanding or next action.

Keep established technical terms when they improve precision. Prefer ordinary
language over a new label that appears only once.

## Preserve useful texture

Keep concrete actors, conditions, values, failures, trade-offs and any specific
unverified premise. Do not shorten by removing requirement values, permissions,
states, failure guarantees, evidence, or risk.
