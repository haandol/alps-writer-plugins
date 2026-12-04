# Rollup candidate contract

Step numbers refer to the [parent workflow](../SKILL.md). This module produces,
outside the repository, a survivor draft carrying the chain's complete current
contract and rationale, plus a verified account of how the code matches it.

### 3. Establish the adopted contract and inspect repository evidence

For each group:

1. Account for **every original ADR body** in the chain, so no decision,
   alternative or diagram is missed.
2. Establish which changes were adopted and what they replaced from the chain,
   the existing decision log, verified history and user decisions. A higher date
   or number, a stricter value, or code already implementing it does not by
   itself make a contract current.
3. Use Decision keywords to locate the source, tests, IaC or local configuration
   that verify the selected contracts, following connected behavior a contract
   requires. Code reveals enforcement and drift, not which requirement or
   rationale is authoritative. Verification is repository-local; live state is
   reported as unverified.

Keep **adoption** separate from **completion**: `Proposed` can describe an
adopted but unfinished target or an unadopted proposal. An adopted target
belongs in the candidate, with Status set by rule 0; an unapproved or uncertain
proposal stays out of the current contract and becomes a step 5 question. A row
pending on an upper-level business change carries over as pending with the
change it awaits — a rollup neither resolves nor drops it. Revive gray-zone
decisions and requirements from original evidence; the requirement gate runs
before the code-readthrough test, so ordinary implementation facts do not move
upward merely because code can verify them.

### 4. Prepare the consolidated ADR (current state only)

**The survivor is the chain's lowest-numbered ADR** — a storage choice, not a
rule for which contract is authoritative. For an established full replacement
from `0001` to `0003`, `0001` receives the adopted current contract and `0003` is
planned for removal after residual-ownership and history checks. Draft outside
the repository and record the intended overwrite path; numbers and gaps stay
unless the user requests renumbering (step 7).

Before drafting, print the authoring rules with `rule-sections.mjs --toc --set author`,
`--set author-draft` and `--set author-write` in one step
(add `--skip "<doc>#<heading>"` for each section this session already printed and
still holds). Draft in the printed `README.md` "ADR template", with these
rollup overrides:

- `Date:` is today; Status follows rule 0.
- Purpose and Decision state the current state only; evolution narration goes to
  `decision-log.md` (steps 6–9).
- The Requirement contract carries every still-applicable row under rule 4-a,
  grouped as the template groups them; omit empty groups.
- Related lists currently valid ADRs and documents, including other
  logical-decision ADRs in the same category.

**Rules**:

0. **Status preserves verified completion rather than re-inferring it**: keep the consolidation target `Accepted` only when every decision included in it came from already-`Accepted` ADRs and still exists in the current code and tests (a historical Superseded marker alone does not erase verified completion). If any included decision was `Proposed`, lacks implementation, or needs a new completion judgment, the consolidated ADR stays `Proposed` and `/adr-impl` runs the tests and final implementation review before promotion; the user is not asked to hand-set Status.
1. **Seamless merge**: describe the current decision directly — no `(Roll-up)` mark in a filename, title or README link, and no Evolution History section in the body. The transitions' rationale goes to `decision-log.md` in step 9.
2. **Describe the final state directly**: "consists of ~" rather than "added ~"; "the event name is `CURRENT_EVENT`" rather than "use only `CURRENT_EVENT`, not `LEGACY_EVENT`." Drop replaced identifiers, previous values and migration steps that add no current contract. A rule still governing an existing population or operation stays current beside a later rule for new ones, each with its conditions.
3. **Preserve actual Drivers and realistic alternatives**: follow the printed `authoring-rules.md` sections. The survivor keeps the current Purpose, all still-valid drivers and the current adoption rationale, including reasons established before the latest revision, so the choice is explained in the ADR and not only in the log. Revive the real alternatives from the chain; one credible rejected alternative, or evidence that constraints leave no other path, is enough, and missing rationale is a finding, not permission to invent one.
4. **Keep the important decisions**: state transitions, behavioral rules, entity relationships, integration mechanisms, business logic.
   4-a. **Carry the requirement contract over without loss**: preserve every current **requirement value** (limits, quotas, cycles, retention, caps, targets), **non-numeric requirement** (allowed value sets, transition rules, mandatory fields, ordering, uniqueness, units — `authoring-rules.md` "Non-numeric requirements"), permission rule, and required validation condition from the chain, each with its population, operation, time window and unit, plus the defaults, exceptions and conversion rules that determine the observable outcome. Carry over every still-current observable evidence row and relied-on boundary. An adopted replacement changes only the obligation and scope it replaces; unresolved conflicts or residual ownership stay out of destructive changesets. Check the draft with the [regeneration test](../../../templates/adr/authoring-rules.md): with the code deleted, can requirement-honoring code be rebuilt for **every still-applicable scope**, including ones the latest change did not replace?
5. **Preserve Mermaid diagrams**: consolidate or amend the currently valid ones.
6. **Exclude implementation detail**: apply the "What to exclude from an ADR" table in `authoring-rules.md` (with its "exception when it is a requirement" column) and the "code-readthrough test" in `concepts.md`, removing items obvious from code that are **also not requirements**; items that passed the requirement gate stay (4-a). Apply the ADR admission gate to the core subject too: a chain that only records a replaceable library, SDK, framework, credential/auth adapter or module structure is reported as a retirement candidate.
7. **Keep the error-handling strategy**: architecture-level handling such as graceful degradation and fallback stays.

Before overwriting or deleting chain members, retain the original source passages needed for the step 9 harvest — the rewritten survivor is not evidence of the earlier policy.

### 5. Code alignment verification (performed by this skill directly)

Finish alignment here with the parent's evidence reuse rather than a separate
`adr-sync` call.

1. Extract the verifiable claims (Status, entities, fields, state and enum values, API method+path, error codes, integration mechanisms, error handling, features explicitly used or unused) and match each to valid evidence, gathering more only for changed, uncovered or mismatching claims.
2. **On a mismatch, preserve ownership**:
   - **Known adopted target awaiting implementation** — keep it `Proposed` and
     report the remaining work; the contract is already decided.
   - **Unresolved requirement or gray-zone conflict** — numeric limits, allowed
     sets, transitions, permissions, required fields, ordering, units, public
     compatibility, key design, fallback and adoption rationale remain the ADR's
     authority and are not corrected toward code. Record `[Code re-alignment needed]`
     and collect a ruling: intended change (ADR first) or implementation
     violation. When code is newer, recommend its behavior as the candidate.
   - **Non-requirement implementation fact** — remove stale internal identifiers,
     libraries, SDKs, auth wiring and module layouts rather than synchronizing
     them; code presence alone does not promote a target (rule 0).
3. **Verification scope**: architecture-level decisions plus the requirement
   contract, including **non-numeric requirements**; tuning values and file paths
   that fail the requirement gate stay at code level. For authority details use
   `adr-sync`'s `references/reconciliation-boundary.md`.

**One report with one identified request per unresolved choice.** Each request
writes out both original claims and their sources, the applicable conditions,
the recommended resolution and why, the realistic alternative, the exact
contract change and its history impact — not just those headings. Only the
affected decision is held. Generic approval of file consolidation does not
settle a contract conflict; equivalent wording and non-requirement cleanup need
no new decision.
