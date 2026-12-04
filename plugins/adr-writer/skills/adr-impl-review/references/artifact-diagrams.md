# Native diagram fields

How selected diagrams are serialized, read with [the native schema](artifact-schema.md)
when diagrams are selected or need repair; [visualization](visualization.md)
owns view selection and checks.

`diagramRequirements` is always an array. Each entry has sequential `id`
(`V1..Vn`), `question`, `diagramType`, `section`, `reason`, and `evidence`:
`reason` says why the view answers the question, `diagramType` names the
Mermaid type the official parser checks, and `section` is the exact owning Hill
heading or `Context`. Each report fence has one `%% requirement: Vn` marker, a
short how-to-read note before it and a `Notice:` sentence after it.

Every Hill has `diagramIds` referring to diagrams in that Hill or in Context, and
every diagram is assigned to at least one Hill. An empty `diagramIds` needs that
Hill's own non-empty `diagramOmissionReason` (prose choice, user exclusion, or
evidence/format limit), omitted when diagrams are assigned; no global flag
substitutes for it. A shared diagram serves several Hills only when it answers
their actual questions.

Selected metadata matches the supplied figures: dangling, duplicate,
unassigned, misplaced or unsupported selections need repair, and an infeasible
figure is removed with its limitation explained in prose and omission metadata.
Parser success does not prove SVG creation, figures never gate completion, and
source fallback or pending figures are not rendered figures.
