# Implementation Hiking

Use this once the ADR's implementation scope is known, before editing code.
Implementation is one or more low vertical **Hills**, temporary work boundaries
(see "Keep the route disposable").

## Build the implementation route

1. Partition the behavior this change implements into the smallest coherent vertical units:
   `user-flow`, `logical-capability`, or an evidence-grounded `bounded-context`.
   Technical layers, files, modules and planning/coding/testing phases are not
   Hill boundaries.
2. For each Hill, state:
   - **Preconditions and surrounding context** — starting state, prerequisites,
     neighboring systems, durable boundaries, and the data, dependencies and
     access each required observation needs;
   - **Core design and contracts** — the ADR decision, requirement rows, derived
     obligations, invariants and failure guarantees this Hill owns, plus the
     recorded intent that bounds unspecified choices;
   - **Implementation** — every UI, API, data and external-system change the
     vertical result needs;
   - **Verification** — the targeted ideal case, relevant counterexample,
     command and actual entry-point result, accounted for under
     `${CLAUDE_PLUGIN_ROOT}/references/implementation-evidence.md`; a green test
     that omits a required assertion leaves the Hill incomplete.
3. Order, parallelize or batch Hills by real dependencies and shared-resource
   conflicts. An unexecuted or failing core path keeps its Hill unverified; it
   does not block unrelated authorized work.
4. When every Hill has implementation evidence and passing targeted tests, run
   the full project verification and the completion check.

One coherent capability may be one Hill; use several when a reader would
otherwise hold several flows, capabilities or contexts at once. Keep a failure
or state branch inside the Hill whose result it changes unless it is itself an
independently testable capability.

## Keep the route disposable

A Hill is not an approval or lifecycle state. Hill names, order, progress and
summaries are ephemeral: keep them out of the ADR, `.mapping.json`, code,
comments, Status and any tracker. The lasting evidence is the ADR contract,
code, tests and the completion check.
