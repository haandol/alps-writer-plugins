# Architecture Decision Records (ADR)

This directory documents the project's major architectural decisions. An ADR is the rationale behind the code implementation, and new decisions are written directly with `/adr-new <category>`. In a project that also has an ALPS (PRD), each Section 7 feature can be converted into an ADR in one pass with the `/feature-to-adr` helper.

This document is the directory's index — what an ADR is, the template to write one from, and where the ADR list lives. The principle, the rules, and the layout live in sub-documents.

When uncommon terminology needs explanation, a context's own `<context>/glossary.md`
stores the meanings that context uses, and `glossary.md` at this root stores the
terms that mean the same everywhere. It is created only when needed, is not an ADR or mapping
entry, and does not replace the requirements in ADR bodies. Read it selectively;
normal authoring requires no upfront terminology exercise.

> **Read [`concepts.md`](./concepts.md) before writing or reviewing an ADR.** It holds the one principle every rule here follows from — PRD, ADR, and code are the same system at three resolutions, and each level earns its place by what it refuses to show — plus the ADR admission gate, gray zone, regeneration test, requirement gate, dependency model, and how Status moves. The rules below are that principle applied case by case, so they read as arbitrary without it.

- [`concepts.md`](./concepts.md) — how ADRs work here: the abstraction ladder, ADR admission gate, gray zone, regeneration test, requirement gate, one-way dependency model, Status and its automatic transitions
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

The parenthesized prompts name what each section holds; the rule that governs it lives in [`authoring-rules.md`](./authoring-rules.md) under the section named in quotes.

```markdown
# ADR XXXX: title

Date: YYYY-MM-DD

## Status

Backlog | Proposed | Accepted (YYYY-MM-DD) | Deprecated (YYYY-MM-DD) | Superseded by [ADR XXXX](link)

<!-- The Accepted/Deprecated parentheses hold the transition date only — no trailing references or explanations. -->

## Purpose

(Whose problem this decision serves, the concrete condition and why it matters, the outcome to protect and a brief preview of the direction — "Reading order — intent before detail". The PRD's motivation is absorbed here, never linked. An assumption the adopted alternative depends on is one line here or under its Driver: `Assumption: <fact> — reconsider <decision> if false` — "Decision-changing assumptions".)

## Decision Drivers

- (Every currently governing fact or constraint that discriminates between the options, kept understandable without `decision-log.md` — "Decision Drivers". Example: "PII must not leave the system".)

## Decision

(The current architectural choice first, tied to the driver that explains it, then the behavior or boundary and its exact contract — final state, not a transition.)

### Requirement contract

(What the result must honor, so it can be rebuilt from this alone once the code is gone — "Requirements — what the result must honor". Example: "a chat session is capped at 20 turns — pricing policy".)

Group populated rows under **Required guarantees**, **Prohibitions**, **Failure guarantees**, **Relied-on boundary** and **Observable evidence**, one independently reviewable obligation per row, and omit an empty group. Grouping changes presentation only: every exact value, allowed state, permission, ordering rule, uniqueness rule and basis stays ("Reviewable contract rows and observable evidence", "Relied-on boundaries").

### Sequence diagram

(Optional: a grounded Mermaid diagram where a flow, state, boundary or alternative relationship is clearer visually — "Diagram selection".)

### Alternatives

(Realistic alternatives weighed against the Decision Drivers, or the constraint that left one valid path — "Alternatives — realistic comparison, not a quota".)

## Consequences

### Positive / Negative / Risks

(Benefits, costs and material risks of the chosen direction, with any condition that changes a claim beside it; omit empty subsections.)

## Implementation Notes

(Optional: architecture-level considerations only. No code snippets, file paths, per-field schemas or tuning values.)

## Related

- Related ADRs: [...] (ADR ↔ ADR links are navigation; what this ADR relies on stays in its Relied-on boundary)
- Schema/table documents: [...] (when there is a DB change)

> No PRD link: adr-writer is standalone, and the mapping stores no PRD reference either.
```

> The template's section headings are illustrative. Write ADR bodies in the language the user writes in (`authoring-rules.md` "Conventions") — the harness accepts either an English "Alternatives" heading or its localized equivalent. Existing ADRs headed `Context` instead of `Purpose` stay readable and pass structure checks.

## Where the ADR index lives

The ADR list is held solely by [`docs/adr/.mapping.json`](./structure.md#the-adr-registry-mappingjson) rather than this README — each category's `adrs[]` record carries a path, Status, and one-line summary, and admitted work reads that index on demand before code changes. So the README keeps no separate ADR list and remains a **conceptual index** only. When you add an ADR or its body decision changes, update that one-line summary in the corresponding `adrs[]` record in `.mapping.json`.

## References

- [ADR GitHub](https://adr.github.io/) — a collection of general ADR material
- [Joel Parker Henderson — ADR templates](https://github.com/joelparkerhenderson/architecture-decision-record) — a comparison of various templates
- [Michael Nygard — Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) — the original ADR article
- [adr-writer plugin](https://github.com/haandol/alps-writer-plugins) — this plugin itself

<!-- adr-writer:rules-version 0.19.6 — seeded by /adr-new. `adr-structure-lint` warns when this trails the installed plugin; refresh with /adr-new (it re-seeds a stale doc set). Keep this line on re-seed. -->
