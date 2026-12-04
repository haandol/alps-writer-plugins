# Review Hiking

**Review Hiking** organizes a review as low **Hills**: vertical pieces of
behavior whose contracts, implementation evidence and targeted tests a reader
can check independently before the verdict. Use it for detailed zooms after the
mode is selected; compact standard uses the short presentation in
artifact-schema.md with the same contract and code/test evidence.

## Build the route

1. Write a shared **Context** with non-empty `intent`, `preconditions`,
   `contracts`, and `scopeAndRisk` — the widest view, without component or code
   detail.
2. Partition the implementation into vertical Hills, each exactly one
   `user-flow`, `logical-capability`, or evidence-grounded `bounded-context`.
   Hills follow behavior the reader cares about, so a layer, file, module,
   reviewer role or review phase is not a Hill.
3. Give every Hill a sequential `H1..Hn` id, a subject-specific title, a
   `sliceType`, a plain-language `sliceName`, and one review question. The Hill
   is the **Container** level; its `container` has `responsibility`,
   `interactions`, and `outcome`.
4. Give every Hill one or more **Components** (sequential `C1..Cn`) with a name,
   responsibility, implementation, verification result and Code evidence.
5. Give every Code evidence item:
   - `kind` — `diff` for changed code or `excerpt` for unchanged implementation;
   - `location` — file and symbol or line;
   - `content` — the focused unified diff or current code excerpt;
   - `explanation` — why this code supports the Component;
   - `tests` — the relevant command and observed result.
     A non-empty change scope needs at least one `diff`; an
     unchanged contract-critical callee may use `excerpt` alongside a changed
     handler's `diff`. Leave out full files and unrelated diff lines.
6. Write each zoom level in plain language a junior developer can follow,
   explaining unavoidable terms on first use.
7. Assign every `D0` / `R1..Rn` contract row to exactly one Hill, at least one
   per Hill; missing, duplicated, unknown or unassigned ids invalidate the
   artifact.
8. Select targeted tests from each Hill's contracts and the counterexample that
   could break it, and record status, evidence and test results for every
   assigned row before the verdict.

One coherent local capability may be one Hill; several flows, capabilities or
contexts become several. A state or failure path stays with the Hill whose
visible or operational result it changes, unless it is independently reviewable.

## Plan the visual explanation

The main session plans visuals; the perspectives skip this. After fixing the
Hills, read [visualization](visualization.md) and give each Hill `diagramIds` or
a concrete `diagramOmissionReason`, carrying the plan through to the HTML.

## Preserve review boundaries

Hills may be reviewed in parallel or batches; sequence only real evidence
dependencies or resource conflicts. Every order keeps the same per-contract
evidence and tests, and all Hills are accounted for before the verdict. Hill
order is neither an approval nor a lifecycle gate, and the route lives only in
the artifact directory, not the ADR, mapping, code or a registry. The necessity
and sufficiency perspectives derive conclusions independently from the original
ADR, code, tests, change scope and baseline, without reading each other's.
