# ADR and repository reconciliation boundary

Read this file completely before semantic reconciliation in deep mode. It decides
which side is authoritative when an ADR and the repository disagree, so an
implementation change cannot silently redefine a requirement or admitted decision:
a contract difference is a decision for the user, not drift to tidy away. Choose
between conflicting accounts with the plugin-local
`references/decision-reconciliation.md`, which owns semantic recency; a newer code
value is at most a recommended candidate, never an approved contract by itself.

## Status and implementation facts

Status follows whether the repository implementation and tests exist, subject to
the implementation-review lifecycle. Non-requirement implementation facts — internal
API paths, error-code names, enum identifiers and wire representation, field names,
libraries, SDKs, credential/auth wiring, module structure — usually leave the ADR
rather than being synchronized. Correct one in place only when it passes the
admission and requirement gates, such as a public compatibility contract or an
architecture-level key design.

## Requirement values and non-numeric requirements

The ADR is authoritative for requirement values and for non-numeric requirements:
allowed value sets, transition rules, mandatory fields, permissions, visibility,
ordering, uniqueness and units. Enums split across levels: constant names,
identifiers and wire representation are implementation facts; the allowed set and
transition rules are requirement contracts. Adding or removing an allowed state, or
allowing a formerly forbidden transition, is a contract change.

A data document the ADR links holds requirement values with the same authority.
Compare it with the implementation's values through
`adr-data-compare.mjs`, reading those values from a structured source; report a
row mismatch as requirement value drift naming the data document and key. An
intended change confirms the row, then changes the data document and the code;
the owning ADR changes only when the data's structure, unit or unlisted-item
behavior changes.

On a mismatch, for example ADR "max 20 turns" against code 30, record:

`[Requirement value drift] <category> — ADR "20 turns" ↔ code "30 turns"`

Inspect the introducing change. If intent stays unknown, recommend the newer
behavior in the consolidated question report and ask whether it is an intended
contract change or a violation; the ADR keeps its value until then. An intended
change follows ADR-first order: update the ADR requirement contract, add one
major-transition line to `decision-log.md`, then align the implementation.

## Gray-zone decisions

The ADR is authoritative for adoption rationale, alternatives, domain rules, state
transitions, external-dependency fallback and the intent behind the key design.
When repository evidence contradicts one, check semantic history and existing user
intent first, and restore a known later adopted decision within the authorized
scope. Otherwise ask, with the newer content as the recommended default and two
branches:

- **An intended decision change** — update the existing ADR in place to the current
  decision, log a major transition when required, return an Accepted ADR to
  Proposed while implementation is realigned, and update the mapping summary.
- **An unintended violation** — leave the ADR unchanged and correct the
  implementation.

Until the user answers, record `[Decision changed in code]` or `[Code violates ADR]`
without choosing on their behalf.

## Missing requirements

Repository behavior can reveal a contract the ADR omits, but code cannot show
whether it is a requirement or a coincidence. Record `[Missing requirement] <what
and which repository behavior suggests it>` and ask; add the exact value, rule and
basis only after confirmation.

## Infrastructure evidence

For infrastructure, deployment, cloud, cluster or remote-service decisions, apply
`references/local-evidence-boundary.md`: repository IaC and tests can prove
repository alignment, not deployed state.
