# ADR deep verification

Deep mode compares each target ADR, claim by claim, with the repository
implementation it governs, fixes drift, resolves contradictions between related
ADRs and keeps each ADR's `Summary:` line and Status current (the index is
derived from them). Each ADR ends
self-contained: the durable decision and complete requirement contract, without
code-level facts or evolution history. Merging an evolution chain across several
ADRs is `adr-rollup`'s job.

## Deep-mode source rules

Use the repository's rule documents when present, otherwise the matching
`${CLAUDE_PLUGIN_ROOT}/templates/adr/` files, reusing sections already loaded.

Print the rules deep verification judges by: `bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs --toc "concepts.md#The abstraction ladder::own" "concepts.md#Named applications of the same test" "concepts.md#What an ADR covers — the gray zone between business and code" "concepts.md#Dependencies run one way; references are written in neither direction" "concepts.md#Status" "authoring-rules.md#The requirement gate and two filters" "authoring-rules.md#Requirements — what the result must honor" "authoring-rules.md#ADR review checklist"`.
Print each further section a step cites the same way.

Read [repository hygiene](repository-hygiene.md) and the
[reconciliation boundary](reconciliation-boundary.md) completely before semantic
reconciliation, and run the hygiene checks after the per-ADR steps. When accounts
conflict, apply `${CLAUDE_PLUGIN_ROOT}/references/decision-reconciliation.md` to the
original passages and local change history.

## Structural harness first

Let the deterministic harness settle the mechanical rules:

```bash
bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-structure-lint.mjs [category]   # all categories when the argument is omitted
```

It covers Status, sections, filenames and stale `fN-` prefixes, paths and
anti-pattern categories, Driver and alternative counts, Related links,
`dependsOn`, category metadata ↔ folders, `Summary:` lines, `value-as-constant` and
back-references. Fix each `error` in the matching step and record it under
**Fixed**.

## Per-ADR verification

1. **Read the whole ADR and apply the ADR admission gate to its core subject.** If
   it is fundamentally about a replaceable implementation means (library, SDK,
   framework, module layout, credential or authentication adapter), and no requirement or architecture/security boundary depends on that exact choice,
   record `[Retire low-level ADR]` and propose moving useful guidance to code or
   project docs. Code changes to that means are not ADR drift.

2. **Compare the verifiable claims** within the scope from "Finding the related
   code".
   - **Status** follows repository source, IaC, configuration and tests
     (`concepts.md` "Automatic transition rules"); deployment and live runtime state
     are not prerequisites. An `Accepted` ADR whose implementation or tests are
     absent returns to `Proposed` with the script below; a `Proposed` ADR whose code
     exists goes under **Suggestions**, routed to `/adr-impl <category>`. A `Backlog`
     contract is never required of the code or reported as drift; when code already
     implements one, leave the Status and report it under **Suggestions** with
     `/adr-impl <adr-path>` as the way to schedule it and run the completion review.

     ```bash
     bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-status-transition.mjs <target-adr-path> Proposed
     ```

     Add `--summary "<current one-line decision summary>"` only when the decision
     itself changed. Record the correction under **Fixed**.

   - **Other claims**: endpoints, error codes, enum and type values, entity fields,
     index key patterns, infrastructure topology and policy (from IaC, manifests and
     policy tests), user-facing labels, companion-document pointers, and Related
     ADR links with their Status.

3. **Separate the contract from implementation bloat.** Apply the requirement gate
   first (`authoring-rules.md` "The requirement gate and two filters"): keep any
   fact without which code rebuilt from the ADR alone could violate a requirement,
   even when the code makes it look obvious — requirement values, non-numeric
   requirements (`authoring-rules.md` "Non-numeric requirements"), required
   validation and behavior guaranteed on failure. Then remove what fails the gate and is obvious from the code
   (`concepts.md` "What an ADR covers — the gray zone between business and code")
   and what `authoring-rules.md` "What to exclude from an ADR" lists, read with its
   requirement-exception column; implementation tuning values such as pool sizes,
   backoff and cache TTL go.
   - **Omissions** follow the reconciliation boundary's "Missing requirements":
     record `[Missing requirement]` and confirm before adding.
   - **Final-state reconstruction.** When the body or summary carries evolution
     narration, replaced identifiers or values, migration steps, comparison
     carriers, embedded history or duplicated descriptions, apply
     [current-state reconstruction](current-state-reconstruction.md).

4. **Check gray-zone substance and regenerability.** An admitted ADR with no
   adoption rationale, business rules as system behavior, domain rules and state
   transitions, or external-dependency fallback gets a `Suggestions` entry to
   strengthen the gray zone or retire it. Then apply the regeneration test
   (`authoring-rules.md` "What an ADR must satisfy"): with the category's code
   deleted, could requirement-honoring code be rebuilt from this ADR? Ignore
   structure and naming; look for missing result contracts such as values, allowed
   sets, transitions, mandatory fields, ordering, uniqueness, units, permissions,
   validation, invariants and failure behavior. Record each as `[Missing
requirement] <what — which code behavior is the basis>` and confirm before
   filling it. A row pending on an upper-level business change is reported as
   pending, never as a missing requirement, and is not filled from code.

5. **Check Decision Drivers and alternatives** under `authoring-rules.md` "Decision
   Drivers" / "Alternatives — realistic comparison, not a quota" and
   [current-state reconstruction](current-state-reconstruction.md) "Rationale stays
   in the body"; a low count alone is fine, and missing reasons or strawmen go
   under `Suggestions` rather than being invented.

6. **Reconcile by ownership** under the
   [reconciliation boundary](reconciliation-boundary.md), keeping the mapping
   summary a final-state assertion matching the cleaned body.
