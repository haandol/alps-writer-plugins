---
name: adr-import
description: Adopt ADRs in an existing codebase through evidence-based event mapping, context boundaries, decision candidates and prerequisite analysis, then collect intent and contract confirmation in one report. Use adr-sync to reconcile an already documented decision.
argument-hint: "[project-path-or-feature-scope]"
---

# adr-import

Bring an existing project into the ADR workflow without a product planning
document. The user gets one report showing what the repository does — workflows,
business boundaries, decision candidates and prerequisites — with every intent
and contract question code cannot answer; the confirmed decisions are then
recorded through the normal authoring path. Import documents the application
without implementing, refactoring, deploying or operating it, and it does not
establish completion: for an imported Proposed decision, name the next
implementation prerequisite or verification step
([acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action)).

Done means every discovered feature is accounted for, confirmed decisions are
saved with their exact contracts, and the rest remain visible drafts with their
open question. Write in the user's language, keeping evidence, inferences and
confirmed requirements distinguishable.

## Discover the project and scope

With no argument, cover the whole current repository, every package included. A
project path selects that local project; a feature scope narrows document
candidates but still allows the neighboring behavior its contract depends on.
Ask for a target only when the request and workspace leave it open.

Read `${CLAUDE_PLUGIN_ROOT}/references/feature-boundaries.md` before grouping; it
owns repository/deployment shape, bounded contexts and vertical features. Prefer
authored source over generated bundles, and follow behavior across layers rather
than taking directories or imports as the feature list. Evidence stays local:
report inaccessible repositories and unclear deployment claims instead of
cloning, contacting live systems or looking for credentials, and run only local
checks known not to reach external services.

Before allocating names or numbers, read the full `docs/adr/.mapping.json` when
present, the relevant ADR bodies, and existing numbered documents when the index
is absent or incomplete (an empty index differs from a missing one). A corrupt
index is a repair question for the report, not permission to replace it. Load
the authoring rules with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs --toc --set author`,
then `--set author-draft` and `--set author-write` in the same step (it falls
back to the plugin templates). Where `docs/ontology/` holds Turtle documents,
apply `${CLAUDE_PLUGIN_ROOT}/references/glossary.md` to the business terms
adopted ADRs rely on and read `${CLAUDE_PLUGIN_ROOT}/references/business-context.md`
before confirming each adopted ADR's contract; use Ontology Writer's query for
model facts.

## Discovery

[Discovery](references/discovery.md) establishes workflow evidence, boundaries,
decision candidates and prerequisites; deepen only paths that affect a candidate.
Conflicting sources go through
[decision reconciliation](../../references/decision-reconciliation.md), and a
prerequisite cycle or distorting grouping through
[cycle resolution](../../references/import-cycle-resolution.md).

## Ask once through the report

Read `${CLAUDE_PLUGIN_ROOT}/references/decision-questions.md` and apply the local
`../report-writer/SKILL.md`. Finish independent investigation and reviewable
drafts first, then put every remaining question — intent, contract confirmation,
ownership, cycles — in one report grouped by domain and feature, so the user
answers once rather than per ADR, cycle or context. Known answers are not asked
again.

For each candidate, show the observed flow, business boundary, complete proposed
contract and known rationale. Give each question a visible report-local ID and
write it out in full: the missing intent or conflict, the recommended option and
its basis, realistic alternatives, the impact, and the exact ADR wording to be
saved — not just those headings. Exact contract changes and any document
moves/removals belong to that approval scope.

Make the workflow map, context map, decision candidates and prerequisite graph
reachable in the report by business scope (Mermaid sequences for request/result
timing, flowcharts for boundaries and dependencies, source and rendered views in
HTML), with confirmed facts, inferences and unknowns visibly distinct. The maps
inform answers; they are not contract approval.

Draft in an ignored per-run directory with `/adr-new`'s authoring rules and
R18a/R19 checks: the current decision and rationale, exact required values and
rules, and implementation-independent observable evidence, with code paths,
signatures and module layouts left in working evidence and no guessed history
filling required sections. Put every obligation and its evidence under the
canonical `### Requirement contract` heading under Decision (`####` groups as
needed), where downstream coverage enumerates the contract. Validate a complete
candidate tree, proposed index included, by running the structure checker with
that tree as the working directory.

Reuse explicit approval already covering the same content and scope; a reply
that gives a reason but defers contract approval is not permission to save. Open
the report with the default OS opener; browser automation is opt-in.

## Apply confirmed answers and finish

Tie each reply to its exact decisions and scope per the shared question workflow;
unclear or missing answers stay pending while independent authorized work
continues without a routine permission prompt.

A new owner goes through the plugin-local `../adr-new/SKILL.md` with the
confirmed intent, contract, alternatives, evidence and approval scope, without
restarting its interview. An existing owner keeps its path and number and gets
only the confirmed semantic difference; unchanged meaning leaves its body, Date,
Status, summary and index entry as they are, so an equivalent re-import is a
no-op. Before saving, remove obsolete approval-pending wording and keep unknown
history unknown; Proposed describes the completion lifecycle, not a missing
approval.

**Status boundaries.** Every **new ADR starts Proposed**, even when code and tests
exist. When a changed existing decision returns to Proposed, change Status only
through `adr-status-transition.mjs` with the exact ADR path; unchanged Accepted
decisions stay Accepted. Import never auto-promotes to Accepted or invokes
implementation to get there — the completion cycle owns implementation, tests and
final review. Import never creates a `Backlog` ADR or moves one into or out of `Backlog`:
imported decisions describe existing code, and an existing Backlog owner keeps
its Status. When the user asks to defer an imported decision, explain after the
save that a decision its code already implements stays a development target, and
that deprecating or superseding it is the route if the decision is dropped.

Keep the index schema: category (at most two segments), feature name, ADR
path/status/summary and real prerequisite categories. `dependsOn` means a
behavior or contract prerequisite, not an import or processing order. Before
saving, confirm references exist and the graph, pending decisions included, has
no cycle or self-edge; while categories form a cycle, none of their decisions is
saved. The index gains no code paths, inventories, approval records or upstream
references, and unrelated entries and established glossary meanings stay.

Each confirmed prerequisite guarantee and its owner go into the dependent ADR's
Relied-on boundary, within-category ones included; a Related link does not
explain the guarantee. Recheck sources and destinations before each approved
apply rather than overwriting newer work, and log only verified major semantic
transitions — discovery is not a history of why the application was built.

Finish with structure/link/index checks and a reread against the confirmed
contracts. Report created, updated, unchanged and deferred features, the checks
actually run and the uninspected scope; on partial failure, name the applied
state and repair within approval. The import is complete once no required
contract, question or validation remains open.
