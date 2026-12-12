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
3. Give every Hill one review question, its **Container** (responsibility,
   interactions, outcome) and one or more **Components** with focused Code
   evidence — a `diff` for changed code, an `excerpt` for unchanged
   implementation — using the fields in [artifact schema](artifact-schema.md)
   "Contract source and nested evidence".
4. Assign every `D0` / `R1..Rn` contract row to exactly one Hill, at least one
   per Hill; missing, duplicated, unknown or unassigned ids invalidate the
   artifact.
5. Select targeted tests from each Hill's contracts and the counterexample that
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
the artifact directory, not the ADR, mapping, code or a registry.
