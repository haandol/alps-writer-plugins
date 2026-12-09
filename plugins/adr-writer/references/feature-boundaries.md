# Organize documents by business boundaries and vertical features

Use this model to classify features in product planning, direct decision
authoring, handoff, or existing-project import. The goal is documents grouped by
business meaning — bounded contexts holding vertical features — so each context
is understandable on its own. Reuse a still-valid project view from the session
rather than rescanning for each small edit. The caller's document format and
approval boundaries stay intact; these defaults do not authorize refactoring,
service decomposition, or moving or deleting existing ADRs.

## Understand the existing project first

When the product has code, inspect its documentation, manifests, entry points,
deployment configuration, tests and representative flows (unrelated code in the
working directory says nothing about it), keeping two axes independent:

- **Repository organization:** one repository with multiple projects (monorepo),
  a system spread over repositories (multirepo), a single project, or a mixture.
- **Execution/deployment organization:** one main application (monolith),
  independently operated services (microservices), or a hybrid.

Record the evidence and unknown scope in the working report. Repository count
does not determine service count, a workspace manifest cannot establish
deployment independence, and local configuration shows intent, not the live
environment. Name an unavailable referenced repository as a limit instead of
claiming the whole system. For new planning without code, propose boundaries
from the supplied problem, actors and outcomes and mark deployment/repository
facts unknown. Implementation inventories stay ephemeral unless they are durable
requirements.

## Identify bounded contexts

A DDD bounded context is the scope in which business terms and rules have a
consistent meaning and owner. Infer candidates from behavior, vocabulary, rule
ownership, data authority and interactions. A service, team, package, database
or repository is evidence, not a context by itself: a monolith may hold several
contexts, and a context may span services or repositories. Supplied
business-workflow context guides boundaries through its confirmed
responsibilities and rules; existing functional ADRs are lower-level evidence,
not the definition of a business unit, and code need not mirror the folders at
every resolution.

Apply this grouping by default — the user need not request DDD or know its terms.
Reuse established boundaries, explain a candidate's responsibility in plain
language, and ask only about material ambiguity in ownership or meaning, with
grounded choices (import and maintenance batch these questions). Subdomain labels
are optional, and a glossary is not a classification interview.

## Write one feature from trigger to result

Within a context, organize by user story or vertical slice: actor/event →
required behavior and rules → observable result, with the relevant UI, request,
data and external interactions together at the document's resolution. A headless
job, operator action or domain event needs no invented screen or click.

Feature documents follow the feature, not frontend, backend, API, database,
controller, service or other implementation layers — a layer split scatters one
decision across documents. Layered code can be documented as one feature without
moving it; neither one service per context nor one ADR per source folder is
required. An ADR still owns one durable decision, and a feature may need several
in the same scope. A genuinely shared contract has one owner at its actual
shared scope, related to the affected features, rather than duplicates or a
technical-layer category.

## Keep each context understandable on its own

At any snapshot, one context's documents together with the code they govern must
explain each other without another context's documents, the root index or another
repository. When a feature relies on another context, repository or external
system, its owning ADR records what it relies on under **Relied-on boundary**:
the received or called element (event, command, query, API) in business terms,
the meaning and values it relies on, ordering, duplicate and failure assumptions,
and how this context translates the element into its own language. Record only
the relied-on part; the providing side stays the owner of its contract, and a
mismatch is a contradiction resolved against the owner. Keep that part minimal: a
fact stays only when its change would change the dependent decision, it is a
published element rather than the provider's internal state or data, and it is
declared there. Narrow a dependency by relying on a more stable published element,
never by dropping a required value. Requirement values that repeat per item, such
as the credits each feature consumes, live in the owning context's data document,
which only ADRs link. A providing ADR never names its consumers, and a
cross-cutting decision never carries one feature's rule. `dependsOn` orders only a
prerequisite that must be implemented first; a Related link or a
category key never replaces this content.
Apply this when writing or reviewing the dependent ADR; while only grouping
features, name the dependency and any open question in that feature's grouping.

In a multirepo system each repository keeps the ADRs for its own code and records
its dependencies on other repositories the same way. When a providing contract
changes, update the relied-on records that restate it in the same change unit.
These rules hold without a business ontology; one, when present, helps verify
that boundaries match the cross-context flow.

## Preserve each artifact's resolution

Product documents keep the user problem, product responsibility, observable
outcome and durable constraints; grouping goes into their existing sections, and
the caller's section names, order, save units and diagram levels stay.

Decision records keep purpose, rationale, exact contract and observable evidence.
Category keys have at most two segments: `<context>` for a single-feature context
or context-wide decision, `<context>/<feature>` for multiple features, with
domain vocabulary for the context and user-action vocabulary for the feature.
Existing valid flat categories stay, and topology discovery adds no folder
level, code-path mapping or persistent architecture registry.

Preserve established grouping during handoff. If the input lacks a boundary,
propose one from the available meaning and confirm only unresolved material
choices; discovery runs even when nobody asked for grouping. Both plugins stay
independently readable with plugin-local guidance.
