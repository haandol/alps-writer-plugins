# Diagrams

## Choose views that explain the subject

Include useful figures whenever evidence and delivery format support them.
For a whole-system or multi-step process, prefer an overview of purpose,
boundaries and essential relationships before component detail; in the shared
renderer it belongs in `overview.diagram`.

Assess visualization at every depth, including leaf sections: give each section
that explains a flow, data path, classification, comparison or decision its own
focused figure when evidence and format support it. A detail view exposes the
new relationships, conditions, state changes or interactions of its parent
responsibility while keeping the outside relationship visible enough to orient
the reader; an overview elsewhere does not replace it. There is no quota, and
simple facts and one-step instructions may be clearer in prose. Honor
exclusions and format or evidence limits; explain supported relationships and
material limitations in prose when a figure is not feasible. Never invent
participants or calls to fill a diagram. Missing figures alone never block
delivery, including top-down or C4-like requests.

## Reuse the business ontology

When the project has a business ontology and ontology-writer is available, and
the report's topic belongs to its bounded contexts, reuse that work instead of
redrawing the business structure. Run ontology-writer's `query --overview` and
pipe it to `scripts/ontology-figure.mjs --contexts <id,...>` (add `--neighbors`
to show directly collaborating contexts as dashed context). Use the generated
Mermaid as the Overview figure, and open a context with `query --context <id>`
when a section needs its processes. Use only the query output, never the model
documents, and keep the BC labels as the ontology states them. Without an
ontology, draw the figure from the report's evidence.

Choose any Mermaid type the bundled engine supports that answers the question
and honors requested notation (sequence for interaction order, class for
inheritance/composition, state for lifecycle, ER for cardinality, or another
suitable view), and preserve its relationship semantics. Do not default to
boxes or change types merely to satisfy a narrower parser.

Keep each view beside its explanation, identify which parent element it expands,
and briefly explain what it establishes. Split complex pictures into meaningful
views without fixed depth, empty image-holder sections or file-based organization.
For a worked descent, consult the [request-tracking example](examples/explanation-depth.md).

## Check diagram paths against the source

Read the completed figure on its own before reconciling it with the prose.
For each material action or promised result, compare the paths that can reach it
with the source's conditions, ordering, permissions and failure guarantees.
Sharing an error node also shares its stated outcomes; do not extend diagnostics
or recovery guarantees from one failure condition to another without evidence.
Check both branches of a decision: the failure of "P and Q" includes different
cases, and if the source permits an action only for one of them, a shared
failure arrow must not grant it to all. Separating the cases in prose does not
remove the figure's extra path. Apply the source-fidelity check in
[editorial review](editorial-review.md#check-continuity-at-each-reading-depth)
to every path.

Repair confirmed in-scope mismatches and repeat the applicable checks on the
latest output. Preserve genuine source gaps; do not complete an unknown path
with an invented action or remove a finding to get a passing result.

## Render and inspect

Keep Mermaid source available: HTML provides a rendered view and inspectable
source, Markdown uses a Mermaid fence, and static exports retain source with
supporting material. If the engine cannot express requested notation, use a
supported equivalent only when meaning is preserved and disclose the
limitation; otherwise explain in prose.

Review the figure alone, then with its prose. Confirm labels, arrows, reading
order and relationship semantics. Trace an overview's responsibilities to the
explanations that expand them; confirm a detail view exposes the new mechanism
rather than repeats the overview. A prose caveat cannot repair an unsupported
arrow, and a renderer or LLM PASS cannot overrule that mismatch. Follow
[verification levels](format-and-layout.md#verification-levels) for the checks
permitted, and report rendering failures honestly. For HTML sizing and print
behavior, use [HTML layout](html-layout.md).

## Structured renderer

`diagram` has `source` (Mermaid), `explanation`, and optional `required`. Any
node, including a nested leaf, can carry one; several focused views use
meaningfully scoped child nodes within the four-child limit. The renderer
validates syntax with the bundled official Mermaid parser, accepting any type
that version supports. `required` controls invalid syntax, not whether a diagram
must exist: by default invalid syntax is rejected; `required: false` keeps the
source with a visible warning. HTML renders each diagram in the reader's
browser, so a syntax pass or HTML write is not proof of rendered appearance.
