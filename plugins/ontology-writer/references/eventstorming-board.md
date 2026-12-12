# EventStorming board artifact

This is disposable presentation data, not a saved model, approval registry or
state-machine specification. Build it from the requested sources under
`eventstorming.md`. Do not invent entity changes from code names or a `uses`
relation. Every source verdict describes evidence, not user approval.

Write `board.json` in the current ignored review run directory and render it:

```bash
bun ${CLAUDE_PLUGIN_ROOT}/scripts/eventstorming-view.mjs <run>/board.json --lang ko
```

The command works before any ontology exists, validates the input, writes a new
HTML file and opens it once in the default browser; do not open it again. Honor
`--no-open`, `--browser <name>` or `--out <new.html>` when requested. Include the
board in the build report's evidence and return its path. Rendering never
applies the proposal or promotes a process.

## Input

The root holds `version: 1`, `origin: "candidate"`, `title`, `scope`, `stages`,
`links`, and optional `domain`, `contexts`, `subdomains` and `questions`. Keep the requested system scope and uncovered
parts explicit in `scope`. Each stage is one observed or proposed business
change, not an internal method call:

- `id`, `context` (display name), optional `contextId` (stable identity; null
  means the boundary is unknown), `action`, optional `actor`, optional `contextDescription`, optional `businessStatus`
  (`current`, `planned`, `unconfirmed`; absent means unconfirmed).
- `entities`: objects with `name`, `kind` (`entity`, `aggregate`, `concept`),
  `before`, `after`, `verdict` and `evidence`. `before`/`after` are business text
  or `null` when unknown. A merely related `concept` requires both to be `null`.
- `event`: `{ "name": "…", "description": "…" }`, or `null` when not found;
  `policies`: the evidenced reaction rules as text.
- `verdict` and `evidence` for the stage's actor/action/event/policy claims.
- Optional `rules`: `{ name, description?, scope, verdict, evidence }` objects.
  Preserve the source's actual applicability in `scope`. A related concept's
  rule does not establish enforcement by a step or an aggregate boundary.
- Optional `views`: `{ name, role, description?, verdict, evidence }` objects.
  `role` is `input` (informs the action) or `result` (shows its result);
  absent/empty means unrecorded. A system, timer or external activity need not
  have a human or screen. Do not infer view updates, their timing, or causation
  from a view's association with an event.

Every link has `from`, `to` (existing stage ids), `label` naming the reaction,
`verdict`, and `evidence`. Optional `condition` preserves the source reaction
condition. Optional `relation` is `causal` (default) or `sequence`; label a
sequence explicitly as order rather than causation. Stage position is not proof
of temporal order or causation; links carry those claims. A loop may point back
to an earlier stage.

A source verdict is `stated`, `inferred`, `conflicting` or `unconfirmed`.
`evidence` is an array of `{ "source": "document or user explanation",
"detail": "location and relevant passage" }`. It may be empty; a claim with no
source is displayed as unconfirmed even if the supplied verdict says stated.
Keep relevant exact requirements in the ADR transfer portion of the report
instead of changing the model's vocabulary.

Optional `questions` contain `id`, `text`, `scope`, `scopeType` (`process` or
`step`), `stages` (the associated stage IDs), `verdict` and `evidence`; they
retain recorded open paths near the flow. A question's association is review
scope, not a relation or execution order. IDs are unique and all associated
stage IDs must exist. Omit questions when no such source exists; an empty list
does not prove completeness.

Optional `domain` contains `name`, optional `description`, `verdict` and `evidence`.
Optional `contexts` contains `{ id, name, description?, external?, verdict, evidence }`;
it can include a context with no recorded stages. IDs are unique and a stage using
that `contextId` must use the same label. An external actor is not evidence of an
external context; set the boolean `external` only from a sourced boundary claim.

Optional subdomain candidates contain `name`, `responsibility`, `verdict` and
`evidence`, with optional `id`, `classification` (`core`, `supporting`, `generic`,
`unconfirmed`) and `contextIds`. Membership IDs must name a stage's explicit
`contextId` or a `contexts` entry, never a matched name. Different subdomains
may reference the same context. Missing membership stays unassigned, and absent
classification stays unconfirmed. See `examples/order-payment/board.json` and
its business notes for a complete example.

A board reconstructed from the saved model has no recorded Domain, Subdomain or
View facts; they stay unconfirmed until additional evidence is supplied to a
working board, and board metadata never extends the saved Turtle vocabulary.
Layout, animation and selection illustrate recorded relations only, not new
relations, live traffic or proof of event order.
