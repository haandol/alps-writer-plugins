# ADR directory structure and mapping

Collects the folder layout of `docs/adr/`, the category-splitting rules, and the ADR registry (`.mapping.json`) policy. For the authoring rules see [`authoring-rules.md`](./authoring-rules.md); for the concepts and dependency model see [`concepts.md`](./concepts.md).

## Directory structure — DDD domain (bounded context) × feature (vertical slice)

Bounded contexts follow business language and rule ownership, and features follow
user actions; repository and deployment layout (monorepo/multirepo,
monolith/microservices) is discovery evidence, not a category. Preserve confirmed
boundaries and ask only about material uncertainty. For a project without code,
propose boundaries from product intent without inventing an existing topology.

The folder tree has **two axes** within a key of at most two segments:

- **Top-level folder = a bounded context (a DDD domain unit)**, named in the domain expert's ubiquitous language (`identity/`, `ordering/`, `catalog/`). One context usually **holds several features.**
- **Sub-folder = a feature (vertical slice)** — one user action traced from UI → API → Data (`identity/login/`, `ordering/checkout/`), mapping 1:1 onto an ALPS Section 7 feature. Its UI, API, and data decisions all gather there, so one diagram can show the user action → API → store flow end to end.

**Each context folder stands on its own**: with the code it governs, a context's ADRs are understandable at any snapshot without another context's folder, the root `.mapping.json` or another repository, because dependencies go into the dependent ADR's Relied-on boundary (`authoring-rules.md` "Relied-on boundaries"). In a multirepo system each repository keeps the ADRs for its own code.

**A context with only one feature stays flat** — a single-segment key means context == feature. Existing flat layouts (`auth/`, the workshop Feature ID `f1/`) need no migration; a flat folder is read as a context with one feature.

```
docs/adr/
├── README.md                    # index (holds neither an ADR list nor a tree)
├── authoring-rules.md           # authoring rules · decision-log criteria · review checklist
├── structure.md                 # this document — directory layout · mapping policy
├── decision-log.template.md     # decision-log.md seed (read-only; copied into a category)
├── .mapping.json                # ADR registry/index (no code paths, no PRD reference)
├── glossary.md                  # (optional) meanings shared by every context; not an ADR
├── identity/                       # BOUNDED CONTEXT (core subdomain)
│   ├── 0001-token-rotation.md      # cross-cutting decision for the whole context
│   ├── decision-log.md             # (optional) major decision changes; not in the mapping
│   ├── glossary.md                 # (optional) the meanings this context uses
│   ├── login/                      # feature (vertical slice — UI/API/Data)
│   │   ├── NNNN-kebab-title.md
│   │   └── lockout-thresholds.csv  # (optional) data document linked from its ADR; not in the mapping
│   └── signup/                     # feature
│       └── NNNN-kebab-title.md
├── ordering/                       # BOUNDED CONTEXT (core subdomain)
│   ├── checkout/                   # feature
│   │   └── NNNN-kebab-title.md
│   └── refund/                     # feature
│       └── NNNN-kebab-title.md
├── pricing/                        # BOUNDED CONTEXT (supporting) — flat when single-feature
│   └── NNNN-kebab-title.md
└── payments/                       # BOUNDED CONTEXT (generic) — external gateway integration
    └── NNNN-kebab-title.md
```

Rules:

- **Forbidden at both levels**: technical layer names ("Anti-pattern categories" below).
- A cross-cutting decision spanning a whole context (the token rotation policy for all of `identity/`) sits **directly under that context folder** (`identity/0001-token-rotation.md`).
- Create a system-wide cross-cutting context (`infra/`, `integration/`, `security/`, `platform/`) only when two or more contexts or features explicitly depend on it ("Generic subdomains and system-wide cross-cutting contexts" below).
- A key is **at most 2 segments** (`<context>` or `<context>/<feature>`).
- Filename: `NNNN-kebab-case-title.md`, numbered sequentially within its folder (directly under a context, or in a feature sub-folder).
- A new context or feature folder updates the category key and the `adrs[]` paths in `.mapping.json`.

> **Terminology**: a "category" is one `.mapping.json` entry key — `identity` (single-feature context) or `identity/login`.

### When a context grows — splitting into feature sub-folders

As ADRs accumulate, decisions pile up in one context (or feature folder) until the number alone no longer tells you what an ADR covers. While preserving the principle that a context holds several features, you may **unfold a flat (single-feature) context into feature sub-folders**, keeping just one level of sub-folder. This is the normal path by which a flat key (`pricing`) grows into a two-segment key (`identity/login`).

**Split threshold**: propose a split when **15 or more** ADRs have piled up flat in one feature sub-folder or directly under a context. If a context is already divided into several feature sub-folders and each holds fewer than 15, do not split — even when the context's total is large (a context holding several features is normal). Keeping the flat structure is the default — splitting too early carves one feature into fragments and weakens vertical-slice tracing.

**Split rules**:

- **At most one level deep**: only as far as `docs/adr/<context>/<feature>/NNNN-...md`. Never create a second level (`identity/login/social/...` is forbidden).
- **A sub-folder is a feature (vertical slice)**: cut along the unit the user perceives, mapping 1:1 onto an ALPS Section 7 feature — groupings that correspond to one user action, such as `identity/login/`, `identity/signup/`, `identity/password-reset/`, `ordering/checkout/`, `ordering/refund/`. The UI/API/Data decisions must all be contained within the sub-folder.
- **Forbidden sub-folders**: technical layer splits ("Anti-pattern categories").
- **Numbering policy**: start `NNNN` fresh inside the sub-folder. Do not rearrange existing ADR numbers when splitting — keep the gaps, track them through git history, and simply move the bodies as-is. (For the overall renumber policy see [`authoring-rules.md`](./authoring-rules.md) "Conventions" — renumbering is a step exclusive to `adr-rollup`.)
- **A feature sub-folder vs a sibling context (`identity-sso/`)**: if two features are genuinely independent model boundaries and share almost no cross-cutting decisions, sibling contexts (`identity/`, `identity-sso/`) are cleaner. Use feature sub-folders only when a shared decision (e.g. `identity/0001-token-rotation.md`) must remain in the parent folder inside one context.
- **The `.mapping.json` index**: when sub-folders appear, register `identity/login` and `identity/signup` as separate category keys, and update the `adrs[]` paths of the moved ADRs to the new sub-folder paths. A cross-cutting ADR left directly under the context (e.g. `identity/0001-token-rotation.md`) stays in the parent context key's `adrs[]`.
- **Key policy**: register feature sub-folders as separate category entries too — keeping the slash, as in `identity/login`. When a category key matches the feature directory name it makes a good first candidate for "Finding the related code", so keep the key format consistent. `subdomainType` (core/supporting/generic) lives on the context-level entry (see "The ADR registry (.mapping.json)" below).

```
docs/adr/
├── README.md
├── .mapping.json
├── identity/                    # bounded context (the parent)
│   ├── 0001-token-rotation.md   # a cross-cutting decision spanning all of identity (stays in the parent)
│   ├── login/                   # feature (vertical slice)
│   │   ├── 0001-password-policy.md
│   │   ├── 0002-rate-limit.md
│   │   └── decision-log.md      # (optional) the login feature's major decision-change history
│   └── signup/
│       └── 0001-email-verification.md
└── ordering/
    └── 0001-...md               # below the threshold (15), do not split (a single-feature context, flat)
```

**When not to create sub-folders**:

- Fewer than 15 ADRs — keep the flat structure (leave it as a single-feature context).
- Many ADRs that are all the same feature — that is more likely an evolution chain for `/adr-rollup` to handle. Compress with a rollup first, and split only if it is still bloated afterward.
- Do not split when the vertical-slice boundary is ambiguous — cutting it wrong scatters one decision across two folders.

**The inspect-and-propose procedure** (called in common by `/adr-new` and `/adr-sync` whenever they touch a category): count the actual `*.md` files in the target folder, not the mapping's `adrs[]`. **Below 15, proceed as-is** without proposing a split. **At 15 or more, propose once**; if the user declines, do not ask again in the same session — the split is never forced. A proposal shows feature candidates grouped by user action (mapped onto ALPS Section 7 features when they exist), keeps cross-cutting ADRs in the parent folder and never offers a technical layer split. Once agreed, move the folders per the split rules above.

> `/adr-rollup` focuses solely on compressing evolution chains and never proposes a split — mixing the two would leave the user carrying too many decisions in one cycle.

## Implementation references

- ALPS PRD: `prd/<doc>.alps.xml` (planning source before handoff; after complete transfer it remains a legacy planning document and normal ADR implementation does not read it. Explicit re-import may read it as a change proposal, but the mapping never references this path)
- Mapping: `docs/adr/.mapping.json` (the ADR registry/index. **It stores no code paths and no PRD reference** — the related code is found by reading the ADR each time)

> **Recommended**: state your project's **feature entry points** below this section. In a vertical-slice structure, one feature's UI/API/Data code gathers in the same folder tree, so the feature (leaf) → entry point mapping is naturally 1:1. A context usually holds several features, so context → code may be 1:many.
>
> Examples:
>
> - `identity/login/` ADRs → `src/features/login/` (UI components, handlers, and the token policy all included)
> - `identity/signup/` ADRs → `src/features/signup/`
> - `ordering/checkout/` ADRs → `src/features/checkout/`
> - Cross-cutting ADRs directly under `identity/` → context-wide code (`src/features/identity/shared/`, etc.)
> - `infra/` ADRs (system-wide cross-cutting) → `src/shared/infra/`, `infra/`
>
> Since an ADR body references only down to folder granularity, recording the entry-point mapping in this section lets a reviewer find the code quickly. If one feature's decisions scatter across several entry points, that is itself a signal of a vertical-slice violation.

## Common contexts and subdomains

The bounded context (domain) folder is the default, and the features inside it own the UI → API → Data slice. The DDD subdomain classification (core/supporting/generic) is **optional metadata** expressed as `subdomainType` in `.mapping.json` — it is a field on the entry rather than a folder level, and it is never enforced.

### Core / supporting subdomain contexts — the default

The core domains the product's competitiveness rests on (core) and the domains that support them without being differentiators (supporting). Each context holds one or more features (vertical slices), and each feature covers everything from UI through API to data.

| Context (subdomain)       | The features (vertical slices) it holds and the decisions it covers                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `identity/` (core)        | `login/`, `signup/`, `sso/` — form UX, token policy, the users table key pattern (with cross-cutting items such as token rotation directly under the context) |
| `catalog/` (core)         | `listing/`, `search/`, `filter/` — list UI, search API, index structure                                                                                       |
| `ordering/` (core)        | `checkout/`, `cancel/`, `status/` — checkout UI, order API, the order state machine                                                                           |
| `billing/` (supporting)   | `plan/`, `payment/`, `refund/` — payment UI, the payment gateway, transaction records                                                                         |
| `messaging/` (supporting) | `chat/`, `thread/`, `notification/` — chat UI, WebSocket connections, message storage                                                                         |

### Generic subdomains and system-wide cross-cutting contexts — only genuinely shared decisions

Domains that are not differentiators and can be replaced by off-the-shelf products (generic), or cross-cutting concerns that two or more contexts and features depend on for the same decision. A DB or infrastructure decision belonging to one feature alone stays in that feature's folder (or directly under its context).

| Context (subdomain)      | The decisions it covers                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `data/` (generic)        | The single-table design several features share, global key conventions, migration strategy                   |
| `infra/` (generic)       | Deployment topology, monitoring and alerting, CDN, cost optimization — affects the whole system              |
| `integration/` (generic) | Integration policy for external services several features depend on together (LLM, payments, mail, push)     |
| `security/` (generic)    | Secret management, the token rotation policy, audit logs — system-wide policy                                |
| `platform/` (generic)    | Routing conventions, the design system, shared state management — the conventions every feature's UI follows |

### Anti-pattern categories (forbidden for both context folders and feature sub-folders)

Never name a context folder or a feature sub-folder after these — they scatter one feature's decisions and break the vertical slice:

- `frontend/`, `backend/`, `mobile/`, `web/` — technical layer or platform units
- `api/`, `ui/`, `db/`, `cache/` — system layer units
- `controllers/`, `services/`, `repositories/` — code structure units
- `bugfix/`, `refactor/` — work-type units (not ADR material to begin with)

> A bounded context is a **model boundary**, not a technical layer; the core/supporting/generic classification is metadata, not an instruction to carve folders into layers.

## The ADR registry (.mapping.json)

`docs/adr/.mapping.json` is this project's **single ADR index** — it records category (key) → `adrs` (each adr = `{path, status, summary}`) plus the `dependsOn` between categories. **It stores neither code paths nor a PRD reference** (adr-writer is standalone and does not reference ALPS). The location of the code an ADR governs is found by reading the ADR's Decision and searching the repo each time (see "Finding the related code" below). Even when a refactor changes the code structure, the mapping needs no edit — if the decision did not change, neither the ADR nor the mapping changes.

The mapping is a **derived index** for navigation and tooling, never the only place a fact lives: `status` and `summary` mirror the ADR body, each `dependsOn` edge has its meaning in the dependent ADR's Relied-on boundary, `subdomainType` is advisory, and `realizes` is business-ontology navigation that an ADR-only reading does not need.

```json
{
  "$schema": "https://raw.githubusercontent.com/haandol/alps-writer-plugins/main/plugins/adr-writer/templates/adr/mapping.schema.json",
  "categories": {
    "identity": {
      "feature": "Identity & Access",
      "subdomainType": "core",
      "adrs": [
        {
          "path": "docs/adr/identity/0001-token-rotation.md",
          "status": "Accepted (2026-02-14)",
          "summary": "refresh tokens rotate with a 7-day expiry, and the family is revoked on reuse detection"
        }
      ]
    },
    "identity/login": {
      "feature": "Login",
      "adrs": [
        {
          "path": "docs/adr/identity/login/0001-password-policy.md",
          "status": "Accepted (2026-03-02)",
          "summary": "fixes the minimum length and complexity rules and the argon2id hashing policy"
        }
      ],
      "tableDocs": ["docs/tables/users.md"]
    },
    "catalog/search": {
      "feature": "Catalog Search",
      "subdomainType": "core",
      "adrs": [
        {
          "path": "docs/adr/catalog/search/0001-listing-search.md",
          "status": "Proposed",
          "summary": "listing search runs on an inverted index plus prefix filters, with the sort key separated"
        }
      ],
      "dependsOn": ["identity/login"],
      "tableDocs": ["docs/tables/listings.md"]
    }
  }
}
```

The mapping file is created and updated by `/adr-new` (creating the empty skeleton and writing the entry) and `/feature-to-adr` (bulk-converting ALPS Section 7). Category keys are derived canonically from the feature name (`login`, `identity/login`), and the Feature ID is **stored nowhere** — `/adr-impl` resolves targets by category key alone, so there is no need to preserve the ID separately. Only for workshop or number-based PRDs, where no feature name yields a meaningful kebab, are `f1` and `f2` used as fallback keys — and then `f1` is an ordinary literal category key, so `/adr-impl f1` matches it normally (key matching, not Feature ID matching).

- `adrs` — the array of ADR records belonging to this category. Each item is a `{ path, status, summary }` object: `path` is the repo-relative ADR path, `status` mirrors the ADR body's `## Status` line verbatim (`Backlog` | `Proposed` | `Accepted (YYYY-MM-DD)` | `Deprecated (YYYY-MM-DD)` | `Superseded by [ADR ...](...)`), and `summary` is the one-line Key Decision summary. **This array is the ADR index** — the README keeps no separate list, and admitted work reads these records on demand before code changes. Update `status` and `summary` whenever the body changes (`/adr-impl` and `/adr-sync` keep `status` in lockstep with the body's `## Status`).
- `subdomainType` — the context's DDD subdomain classification (`core`/`supporting`/`generic`). It is **optional, advisory metadata**: never enforced, never asked about by `/adr-new` every time, and when present it is displayed by `/adr-sync` or used during on-demand mapping inspection. Put it on the context-level entry (the top segment, or a single-feature flat entry) — a feature sub-folder entry conceptually inherits the parent context's classification, so it may be omitted. Omit it when unknown (the mapping is valid without it).
- `realizes` — only in a repository with a business ontology (`docs/ontology/*.ttl`): the identifiers of the model steps this category realizes. This is the only place a feature-to-step link lives; the model never names categories, so renaming, splitting or rolling up a category edits only this field. An empty list `[]` records that the feature was confirmed to realize no step — it is not a link. `adr-structure-lint` reports a link to a step the model does not have, and links left behind when the model is gone. Omit the field in a repository without a model.
- `dependsOn` — the array of prerequisite category keys this category depends on. `/adr-impl`'s prerequisite gate reads it to order the prerequisite ADRs first. When an ALPS exists, `/feature-to-adr` carries it over from Section 5.3; when authored directly with `/adr-new` and no ALPS, it records the prerequisites the author named. **Reference only existing category keys and keep it acyclic (no self-edge)** — step 6 of `/adr-sync` checks for dangling references and cycles. An edge **may cross a context boundary** (e.g. `catalog/search` depending on `identity/login` — the normal case of a relationship between DDD contexts showing up as an ADR dependency). Record only a decision that must be implemented first; an ADR you merely cite is a Related link. `adr-structure-lint` warns (`dependson-without-relied-on`) when a category depends on another context and none of its ADRs has a Relied-on boundary.

### Decision log (decision-log.md) — a convention file not registered in the mapping

Each category folder (`docs/adr/<category>/`) may hold one `decision-log.md` with that category's major decision-change history, newest first (recording criteria and format: `authoring-rules.md` "Decision log").

- **Create it from the seed** — `docs/adr/decision-log.template.md` (or `${CLAUDE_PLUGIN_ROOT}/templates/adr/decision-log.template.md` if absent), only when there is a transition to record; never pre-place an empty log.
- **Do not register it in `.mapping.json`** — the log is a convention file, not an ADR. The mapping schema has no field such as `decisionLog` (entries are `additionalProperties:false`).
- **It is not checked as an ADR** — `adr-structure-lint` and `/adr-sync` enumerate only `NNNN-*.md` files as ADRs, so the log escapes per-ADR checks, index consistency and orphan detection. **But the harness does verify that the log's ADR pointer resolves** (`decision-log-link-broken`), which catches a pointer left behind by a rollup renumber. (The `decision-log.template.md` seed at the root is scaffolding and is excluded.)
- Who creates and updates it: `/adr-impl` and `/adr-sync` (append or harvest on a major decision change), and `/adr-rollup` (harvesting a chain's major transitions).

### Data documents — values beside their owning ADR

A category folder may hold data documents (`authoring-rules.md` "Data documents"): CSV for a flat table, YAML or JSON for nested data. **Do not register them in `.mapping.json`** and do not number them; they are not ADRs. The harness reports a data document no ADR in its folder links (`data-doc-unowned`, an error) and a link from another context (`data-doc-cross-context-link`, a warning).

### Finding the related code

Each run, locate the code an ADR governs by searching the repository for the domain terms in its title, Decision and diagrams (the category key often matches a directory), and confirm the scope against the Decision before verifying. Reuse it only within that command; never persist it in the mapping, so a code-structure change never drags the mapping or the ADR.

<!-- adr-writer:rules-version 0.19.8 — seeded by /adr-new. `adr-structure-lint` warns when this trails the installed plugin; refresh with /adr-new (it re-seeds a stale doc set). Keep this line on re-seed. -->
