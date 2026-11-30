# Native diagram fields

Read with [the native schema](artifact-schema.md) only when diagrams are selected
or their validation needs repair. [Visualization](visualization.md) owns view
selection and checks; this module owns their serialization.

Always serialize `diagramRequirements` as an array. Each entry has sequential
`id` (`V1..Vn`), `question`, `diagramType`, `section`, `reason`, and `evidence`.
`reason` explains why the chosen view answers the question. `diagramType` names
the selected Mermaid type; the official parser checks its source without a
separate closed type list. `section` is the exact owning Hill heading or `Context`.
Each report fence has one `%% requirement: Vn` marker and a following `Notice:`
sentence; briefly explain how to read the diagram before the fence.

Every Hill has `diagramIds`. Each ID refers to a diagram in that Hill or in
Context. Context diagrams are linked to their assigned Hills in HTML. Every
diagram is assigned to at least one Hill. If `diagramIds` is empty, that Hill
must have a non-empty `diagramOmissionReason` explaining the prose choice,
user exclusion, or evidence/format limit. Omission is allowed for complex Hills
too and needs no separate approval. Omit this reason
when diagrams are assigned. No global boolean or global omission can substitute
for the Hill's assessment. A shared diagram may serve several Hills only when
it answers their actual visual questions.

Syntax validation uses the bundled official parser; HTML uses the bundled official
browser renderer. Syntax success does not prove SVG creation. Selected diagram
metadata must match the actual supplied figures: dangling, duplicate, unassigned,
misplaced or unsupported selections require repair. If a figure is infeasible,
remove its selection and explain the limitation through the prose and local
omission metadata. Figure presence never gates completion. Source fallback and pending figures must
not be called rendered figures. Semantic review checks whether important
relationships are explained; HTML inspection checks supplied output.
