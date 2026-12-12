# Evidence-based EventStorming

Use when building a first model or extending it from additional information.
EventStorming captures the actual business workflow before choosing its model
boundaries: the evidenced decisions and their reasons, exceptions, waits,
cancellations, compensation and manual/external hand-offs. Its reviewable
outputs are an event map, boundary candidates and a model proposal.

## From evidence to an event map

Use the requested business/system scope. Current, verified ADRs alone can
supply the map when they cover the workflow. Use the supplied documents and
user explanations, and consult targeted local evidence such as code, tests
or sample records for a material gap; these show observed behavior, not
automatically intended policy. Do not access live systems merely to fill a map.
State unavailable sources and distinguish the covered scope from the whole
requested system.

Build a big-picture map of business events, named as things that happened.
Connect each evidenced path from its starting condition to its business result:
actors and actions, emitted events, reacting policies and subsequent steps,
business information used, and relevant exceptions, rejections and hand-offs.
Keep the cause/result set readable: performer and action, evidenced object
change, then emitted event. Capture sourced screens/read models as input or
result views; missing views stay unrecorded. Show temporal order separately
from causation; do not invent a cause from adjacency. Mark current vs. planned
behavior, source locations and the stated/inferred/conflicting/unconfirmed
verdicts on candidates and relations. Keep unanswered questions and disputed
connections visible on the working map.

## From the map to business boundaries

Derive bounded contexts from consistent language and rule ownership. Identify
subdomains as business problem areas and explain their relationship to those
contexts; neither a service, an existing functional ADR category nor a repository
folder proves either boundary. Core/supporting/generic classification needs
business evidence and may remain unconfirmed. Do not force a one-to-one
subdomain/context relationship or move existing ADR categories without
authorization. Preserve confirmed boundaries; additional evidence proposes only
the material changes it supports. Record explicit context identities and
subdomain memberships with their evidence (source locations, or that none was
found); one context may span several subdomains and is shown once with those
memberships. An external performer alone never establishes an external bounded
context. Domain name, classification and membership stay unconfirmed where
evidence is missing.

Present the whole event map before opening its context-level details. Explain
each proposed boundary with the events, concepts and responsibility it owns,
and show cross-boundary hand-offs; a context list without this map does not
establish that the business process was discovered.

## From the working map to a saved model

Construct ontology knowledge in layers using `knowledge-layers.md`. Discovery
evidence may be processed in selected scopes; do not feed the whole detailed
model to the LLM just to recover the upper BC layer.

Apply `ontology.md`'s closed vocabulary and resolution: confirmed business
actions map to steps and actors, information to business concepts and `uses`,
and unconfirmed paths to the approved open scope. There are no Command,
Hotspot or Subdomain types in the stored vocabulary. Keep boundary analysis,
source locations and classification candidates in the disposable report; do not
invent new mapping fields or a discovery registry. State machines, exact values
and detailed conditions retain their ADR owner under the build workflow's
transfer and approval rules. A saved model cannot recover discarded workshop
history, candidate verdicts or source evidence.

For additional sources, start from all current model documents and compare the
proposal with that baseline. Absence from new material is not deletion or proof
that a path does not exist. Use the existing semantic diff, conflict questions,
sufficiency review and one approval path. Reusing equivalent evidence is a no-op.

## Review the entity changes on a board

Present EventStorming results as a disposable board, not a Mermaid substitute,
following `eventstorming-board.md`. Capture an entity's before/after business
condition only when evidence supports it; a `uses` relation alone does not prove
a mutation, and board observations add no ontology properties.
