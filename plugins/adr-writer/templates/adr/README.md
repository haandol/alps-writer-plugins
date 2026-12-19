# Architecture Decision Records (ADR)

This directory documents the project's major architectural decisions. An ADR is the rationale behind the code implementation, and new decisions are written directly with `/adr-new <category>`. In a project that also has an ALPS (PRD), each Section 7 feature can be converted into an ADR in one pass with the `/feature-to-adr` helper.

> **Read [`concepts.md`](./concepts.md) before writing or reviewing an ADR.**

- [`concepts.md`](./concepts.md) — how ADRs work here: the abstraction ladder, ADR admission gate, gray zone, regeneration test, requirement gate, one-way dependency model, optional glossaries, Status and its automatic transitions
- [`authoring-rules.md`](./authoring-rules.md) — what goes into an ADR body and what stays out: the requirement gate and two filters, requirement values vs implementation tuning values, code-reference depth, DB changes as one unit, prose style, and the review checklist
- [`structure.md`](./structure.md) — the DDD domain (bounded context) × feature directory layout, feature sub-folder splitting, subdomain classification, and the [`ADR registry`](./structure.md#the-adr-registry-mappingjson) (`.mapping.json` policy)

## What is an ADR?

An Architecture Decision Record (ADR) documents an important architectural decision made during software development. Each ADR contains:

- **Purpose**: why the decision is needed, whose problem it addresses, and the outcome to protect
- **Decision Drivers**: the pressures, constraints, and requirements used to evaluate the options (only those that genuinely discriminate between them)
- **Decision**: the decision made and why
- **Alternatives**: realistic alternatives and why they were not adopted; one credible alternative or an explanation of the constraint can suffice
- **Consequences**: the positive and negative effects of the decision

An ADR first has to pass the **ADR admission gate**: its core subject must change a durable requirement, boundary, provider/model/fallback, key design, algorithm, or cross-implementation trade-off. It then records only the **gray zone** between business requirements and code — the rationale a reader cannot recover from the code, plus the requirement contract the result must honor. Replaceable libraries, SDKs, frameworks, credential/auth wiring, and module structure stay at code resolution.

## ADR template

Each parenthesized prompt names what the section holds and, in quotes, the [`authoring-rules.md`](./authoring-rules.md) section that governs it.

```markdown
# ADR XXXX: title

Date: YYYY-MM-DD

Summary: (one sentence stating the decision; the index shows it — "Where the ADR index lives")

## Status

Backlog | Proposed | Accepted (YYYY-MM-DD) | Deprecated (YYYY-MM-DD) | Superseded by [ADR XXXX](link)

<!-- Accepted/Deprecated parentheses hold the transition date only, nothing else. -->

## Purpose

(Whose problem this serves, the condition and why it matters, the outcome to protect, a preview of the direction — "Reading order — intent before detail". The PRD's motivation is absorbed, never linked. A decision-changing assumption is one line here or under its Driver: `Assumption: <fact> — reconsider <decision> if false` — "Decision-changing assumptions".)

## Decision Drivers

- (Every currently governing fact or constraint that discriminates between the options, readable without `decision-log.md` — "Decision Drivers". Example: "PII must not leave the system".)

## Decision

(The current choice first, tied to the driver that explains it, then the behavior or boundary and its exact contract — final state, not a transition.)

### Requirement contract

(What the result must honor, enough to rebuild it once the code is gone — "Requirements — what the result must honor". Example: "a chat session is capped at 20 turns — pricing policy".)

Group rows under **Required guarantees**, **Prohibitions**, **Failure guarantees**, **Relied-on boundary** and **Observable evidence**, one independently reviewable obligation per row, omitting an empty group. Grouping changes presentation only; every exact value, allowed state, permission, ordering or uniqueness rule and basis stays ("Reviewable contract rows and observable evidence", "Relied-on boundaries").

### Sequence diagram

(Optional: a grounded Mermaid diagram where it is clearer than prose — "Diagram selection".)

### Alternatives

(Realistic alternatives weighed against the Decision Drivers, or the constraint that left one valid path — "Alternatives — realistic comparison, not a quota".)

## Consequences

### Positive / Negative / Risks

(Benefits, costs and material risks, with any condition that changes a claim beside it; omit empty subsections.)

## Implementation Notes

(Optional: architecture-level considerations only — no code snippets, file paths, per-field schemas or tuning values.)

## Related

- Related ADRs: [...] (same-context navigation only; another context's ADR is never linked, and what this ADR relies on stays in its Relied-on boundary)
- Schema/table documents: [...] (when there is a DB change)

> No PRD link: adr-writer is standalone.
```

> Headings are illustrative: write ADR bodies in the user's language (`authoring-rules.md` "Conventions"); the harness accepts an English "Alternatives" heading or its localized equivalent, and a legacy `Context` heading in place of `Purpose`.

## Where the ADR index lives

An ADR registers by existing: every `NNNN-*.md` file of a category folder is an ADR of that category, and its own `## Status` and `Summary:` lines are its index entry, updated in the body whenever the decision changes. [`docs/adr/.mapping.json`](./structure.md#the-adr-registry-mappingjson) holds only category metadata (feature label, `dependsOn`), so adding an ADR edits no shared file.

## References

- [ADR GitHub](https://adr.github.io/) — a collection of general ADR material
- [Joel Parker Henderson — ADR templates](https://github.com/joelparkerhenderson/architecture-decision-record) — a comparison of various templates
- [Michael Nygard — Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) — the original ADR article
- [adr-writer plugin](https://github.com/haandol/alps-writer-plugins) — this plugin itself

<!-- adr-writer:rules-version 0.20.0 — seeded by /adr-new. `adr-structure-lint` warns when this trails the installed plugin; refresh with /adr-new (it re-seeds a stale doc set). Keep this line on re-seed. -->
