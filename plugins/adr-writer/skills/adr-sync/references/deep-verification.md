# ADR deep verification

Deep mode compares each target ADR, claim by claim, with the repository
implementation it governs (source, tests, IaC, local configuration), fixes drift,
resolves contradictions between related ADRs and synchronizes the `.mapping.json`
path, status and summary. It also leaves each ADR self-contained: one file conveys
the durable decision and complete requirement contract, without code-level facts
or evolution history. Major transitions move to the category's `decision-log.md`
and minor ones stay in Git; merging an evolution chain across several ADRs is
`adr-rollup`'s job. Pass names refer to the [parent workflow](../SKILL.md).

## Deep-mode source rules

Use the repository's rule documents when present, otherwise the matching
`${CLAUDE_PLUGIN_ROOT}/templates/adr/` files, reusing sections already loaded.

Print the rules deep verification judges by: `bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs --toc "concepts.md#The abstraction ladder::own" "concepts.md#Named applications of the same test" "concepts.md#What an ADR covers — the gray zone between business and code" "concepts.md#Dependencies run one way; references are written in neither direction" "concepts.md#Status" "authoring-rules.md#The requirement gate and two filters" "authoring-rules.md#Requirements — what the result must honor" "authoring-rules.md#ADR review checklist"`.
It reads the repository's copy first, names a section taken from the template or a
pre-split `README.md`, and lists the other headings. Print each further section a
step cites (for example `structure.md` "Finding the related code" or
`authoring-rules.md` "Changing an ADR — edit-in-place vs supersede") the same way.
In a repo seeded before the README/concepts split, the concepts material sits
inside `README.md`.

Read [repository hygiene](repository-hygiene.md) and the
[reconciliation boundary](reconciliation-boundary.md) completely before semantic
reconciliation, and run the hygiene checks after the per-ADR steps. When accounts
conflict, apply `${CLAUDE_PLUGIN_ROOT}/references/decision-reconciliation.md` to the
original passages and local change history.

## Structural harness first

Let the deterministic harness settle the mechanical rules so judgment goes to
meaning:

```bash
bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-structure-lint.mjs [category]   # all categories when the argument is omitted
```

It checks Status and date format, required sections, filenames and stale `fN-`
prefixes, path depth and anti-pattern categories, Driver and alternative counts
(R13/R14), Related links (R10), `dependsOn` (R16), mapping ↔ disk ↔ body agreement
(R8 / status-index-mismatch), the `value-as-constant` warning (R18), and back-references via
`adr-invariants.sh` (R15/R17). Fix each `error` in the matching step and record it
under **Fixed**. The harness never flags a bare number, because prompting deletion
of a requirement value is too costly; deciding which values stay is the work of
the steps below.

## Per-ADR verification

1. **Read the whole ADR and apply the ADR admission gate to its core subject.** If
   it is fundamentally about a replaceable library, SDK, framework, middleware,
   module layout, credential provider chain, signer or authentication adapter, and
   no requirement or architecture/security boundary depends on that exact choice,
   record `[Retire low-level ADR]` and propose moving useful guidance to code or
   project docs. Code changes to that means are not ADR drift.

2. **Compare the verifiable claims** within the scope from "Finding the related
   code".
   - **Status** follows repository source, IaC, configuration and tests; deployment
     and live runtime state are not prerequisites. An `Accepted` ADR whose
     implementation or tests are absent returns to `Proposed`. Code and tests do
     not promote `Proposed`, because `Accepted` also needs a passing
     `/adr-impl-review` whose evidence the ADR and mapping do not store; record that
     case under **Suggestions**, routed to `/adr-impl <category>`.
     A `Backlog` ADR is not a current contract: never require its contract of the
     code or report its absence as drift. When code already implements a Backlog
     contract, leave the Status as is and report it under **Suggestions** with the
     resolution — the user schedules it (`/adr-impl <adr-path>`) and the
     completion review runs. This workflow never moves an ADR into or out of
     `Backlog`. Status semantics are in `concepts.md` "Automatic transition rules".
     Correct Status with the deterministic script and the exact target path:

     ```bash
     bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-status-transition.mjs <target-adr-path> Proposed
     ```

     It updates the matching `adrs[]` record and body together and refuses an
     absent, duplicated or inconsistent path, which a hand or regex edit cannot
     guarantee. Add `--summary "<current one-line decision summary>"` only when the
     decision itself changed. Record the correction under **Fixed**.

   - **Other claims**: endpoints, error codes, enum and type values, entity fields,
     index key patterns, infrastructure topology and policy (from IaC, manifests and
     policy tests), user-facing labels, companion-document pointers such as
     `docs/tables/auth.md`, and Related ADR links with their Status.

3. **Separate the contract from implementation bloat.** Apply the requirement gate
   first (`authoring-rules.md` "The requirement gate and two filters"): keep any
   fact without which code rebuilt from the ADR alone could violate a requirement,
   even when the code makes it look obvious — requirement values, non-numeric
   requirements (`authoring-rules.md` "Non-numeric requirements"), required
   validation and behavior guaranteed on failure. Stripping these leaves a tidy but
   empty ADR. Then remove what fails the gate and is obvious from the code
   (`concepts.md` "What an ADR covers — the gray zone between business and code")
   and what `authoring-rules.md` "What to exclude from an ADR" lists, read with its
   requirement-exception column; implementation tuning values such as pool sizes,
   backoff and cache TTL go.
   - **Omissions** run the other way. When code holds what looks like a requirement
     the ADR lacks, record `[Missing requirement] <what>` in `Suggestions` and ask
     whether it is a requirement or a tuning value; code cannot tell a contract
     from a coincidence, so add the value and basis only after confirmation.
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

5. **Check Decision Drivers and alternatives** (`authoring-rules.md` "Decision
   Drivers" / "Alternatives — realistic comparison, not a quota"). Purpose, every
   applicable Driver and the adoption rationale should explain the choice in the
   body; restore supported current reasons left only in `decision-log.md`, keeping
   still-valid earlier reasons apart from obsolete ones. For generic drivers
   ("maintainability"), name the missing discriminating facts in `Suggestions`; a
   low count alone is fine. Keep realistic alternatives the sources support, even
   for `Accepted` decisions; one credible rejected option, or why policy or an
   external boundary left no other path, is enough. Report missing reasons and
   strawmen instead of inventing options or motives; retirement follows step 1.

6. **Reconcile by ownership** under the
   [reconciliation boundary](reconciliation-boundary.md). Non-requirement
   implementation facts generally leave the ADR, and only an admitted public
   contract or architecture-level fact is corrected in place. A gray-zone or
   requirement contradiction goes through semantic history, where newer code is a
   recommended candidate rather than proof, with unknown intent sent to the
   question report. Keep the mapping summary a final-state assertion matching the
   cleaned body.

Sync adds no implementation detail to an ADR; facts readable from code that are not
requirements belong in code and its docstrings. A confirmed `[Missing requirement]`
is the one addition.
