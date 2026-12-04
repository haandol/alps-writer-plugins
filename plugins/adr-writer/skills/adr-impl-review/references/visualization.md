# Visual questions in an implementation review

Diagrams let the reader reconstruct structure and interaction that prose makes
hard to hold. Plan them with the Hills and test cases, check their meaning
before delivering the HTML, and treat them as help, never a delivery gate.

## Account for each Hill

For each Hill, ask what the reader must reconstruct: behavior, participants and
responsibilities, request/response order, data movement, failure/recovery path,
or changed responsibility. Include useful figures when evidence and format allow,
record them in `diagramRequirements`, and link them through each Hill's
`diagramIds`. When figures are excluded, infeasible or no clearer than prose,
give the Hill an empty array and a concrete `diagramOmissionReason`; no approval
is needed. Add or split diagrams while an important question is unanswered,
without a fixed count.

## Choose the view that answers the question

Choose by the reader's question and any requested notation; every type the
bundled official Mermaid engine supports is available. Sequence views show
interaction order, class views composition, state views transitions, ER views
cardinality — examples, not a ranking, and flowchart is not a default. Keep the
notation's semantics (class relationships, lifecycle endpoints, cardinality).
When several Hills share responsibilities or boundaries, put an overall
component view in `Context` and assign it to them; it does not answer their
detailed flow questions, and an outline or file tree is not a component diagram.

## Keep the reader oriented

Place each diagram next to its explanation: before it, say how to read its
boxes/actors, arrows and boundary; after it, add one `Notice:` sentence on what
to verify. Prose explains causes and interpretation rather than every arrow.
Keep participant names and representative input stable across related views,
and label before/after changes with more than color. Every node and edge comes
from inspected code, contracts or executed evidence, so figures show only
confirmed callers, stores, dependencies and executions. Use Mermaid, with the
`%% requirement: Vn` marker in each report fence, rather than ASCII or
box-drawing art.

## Check coverage, meaning, and rendering

1. Check each Hill's questions against its diagrams or omission; an overall map
   cannot hide a missing detailed flow.
2. Check view, participants, labels, boundaries, branches and before/after
   consistency against the evidence; the validator checks structure, not truth.
3. Materialize and validate: IDs, ownership, references, type, `Notice:` and the
   bundled Mermaid grammar — syntax, not appearance.
4. Generate the HTML and check its markup, styles and evidence references under
   [the common delivery owner](../../report-writer/references/format-and-layout.md).
   Only when browser, interaction, viewport or print QA is explicitly requested,
   load [requested browser QA](requested-browser-qa.md). Opening is not visual
   verification, and skipped optional browser checks do not block delivery.
5. The HTML reports success only after SVG creation; a failure keeps the source
   and a visible error. A source fallback or pending figure is not a rendered
   figure. Keep valid syntax rather than fitting a local subset, and explain a
   notation the engine or format cannot render.

The parser and engine are bundled, so diagrams need no installation or network,
and authored scripts and callbacks are inert.
