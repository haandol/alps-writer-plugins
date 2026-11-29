# Skill evaluation

One workspace command prepares or runs classification probes, controlled Skill
selection, and actual ADR document operations. Mechanical artifact checks and the DeepEval GEval adapter are reused.
Natural-language meaning is judged by the live LLM; legacy word/phrase and
evaluation-tail checks do not gate verdicts. `bun run eval:llm` is the classification-only
entry point to the same runner. No evaluation dependency enters the shipped
ALPS MCP bundle or the dependency-free ADR runtime tests.

## Prepare and inspect

From the workspace root after `bun install`:

```bash
bun run eval:skills --prepare --runs 1 --open
bun run eval:llm --prepare --runs 1 --open
bun run eval:skills --list --suite execution
bun run eval:skills --prepare --suite execution --compare without-skill --runs 3
```

Preparation is the default and makes no model calls. It writes a self-contained
`index.html`, original `results.json`, per-case records, input snapshots, and
preflight checks under a fresh `.codex/evals/skills-*` directory. The report says
**미실행**, not PASS. It is safe to inspect the report before choosing a paid run.

During a live run or rejudge, each finished trial updates its case file and the
atomic `results.json` checkpoint. The initial HTML identifies itself as a
snapshot. Use `--report <run-directory>` to render the latest saved results
without model calls, including after an interruption. The full HTML is
published again when the workers finish. Each live execution runs preflight
once in the target's own workspace. Original scoring and replay both check
recorded actions, file changes, final policy and structure, and case obligations.
`--out` selects a new/empty directory. `--open` opens only the generated local file.

The catalog includes ADR/ALPS classification scenarios, report-writing probes
and controlled routing cases. Execution includes the eleven original rollup/sync cases and existing-project import cases. The real-repository classification
probe remains in the report as unrun unless selected explicitly with `--only
review-real-repo-adr` and its existing environment inputs. Ordinary runs never
silently read the user's separate real repository.

## Run and compare

```bash
# Explicit paid calls through locally configured Claude Code + the GEval judge:
bun run eval:skills --live --suite execution --compare without-skill --runs 5 --open
bun run eval:skills --live --suite execution --compare both --baseline HEAD~1 --runs 3
bun run eval:skills --live --suite routing --runs 3
bun run eval:skills --live --suite classification --only comprehension-load --runs 3
bun run eval:llm --live --only lite-alps- --runs 3
bun run eval:llm --live --only report- --runs 3
bun run eval:llm --live --only report-scope- --runs 2

# Regression check: affected cases once each, reusing unchanged evidence:
bun run eval:llm --live --changed main

# Preview branch + staged + unstaged + untracked impact without calling models:
bun run eval:skills --list --changed main
bun run eval:llm --prepare --changed main   # also prints the evidence plan
```

### Repeats and evidence reuse

`--runs auto` is the default without a comparison. A regression case runs once.
A case whose ID is not a string literal at the comparison base (`--changed`,
else the default branch) runs twice, as does every case with `--confirm`; use
`--confirm` when the change alters a durable state or contract-ownership
classification. A failed, erroneous or unscored case gains repeats up to three,
and the report gives the rate. `--runs N` fixes N fresh repeats for defect
reproduction and never reuses. Comparisons need `--runs N` and default to three.

Live results are cached under `.codex/evals/cache` (override with
`ADR_EVAL_CACHE`). Reuse depends on content, not on the environment that ran
it. Before calling a model the runner builds each case and compares two
fingerprints with the cache:

- **Behaviour**: the full prompt, every fixture file and the tool permissions;
  for execution also the turns, the condition and the skill body, and for
  routing the answer schema. Each cached run also records the plugin files it
  read or listed, the checkers or business-context query it ran, and for
  routing the skill bodies it was shown. Editing a file none of a case's cached
  runs consumed keeps them; editing one that any of them consumed makes the
  whole case stale, so the remaining runs cannot stand in as a biased sample.
- **Scoring**: the obligations (routing: required and allowed skills), the
  case's own scoring code with its local helpers, and the shared checks
  including the plugin lint they run.

A rule document the fixture copied unchanged from the plugin templates counts
only when a run reads, searches or checks it; editing a template then re-runs
just those cases. A copy the scenario changed (an old stamp, a legacy layout)
keeps its own content in the fingerprint.

Routine `--runs auto` regression targets the current lower-cost Sonnet unless
`--model` is given: `sonnet`, or `us.anthropic.claude-sonnet-5-5` on Amazon
Bedrock without `ANTHROPIC_DEFAULT_SONNET_MODEL`, where the client would resolve
the alias to an older Sonnet; `ADR_EVAL_REGRESSION_MODEL` overrides both. The
target model is recorded, not a reuse key, so rerun another model's results with
`--runs N`. `--release` runs the user's default model fresh, without reuse, for the
release check.

Two options keep a routine pass from spending on evidence it cannot use. With
`--confirm-model <model>` (for example `us.anthropic.claude-opus-5-5`), a semantic
failure on the routine model is confirmed once on that model instead of repeated on
the routine model; execution and judging errors still repeat, and the confirmation
run is labelled in the results. Under `--changed`, a response or routing case with
no evidence that only the wide shared-file rule selected is deferred — its prompt
carries no changed hunk — and listed as `selection.deferred`; `--no-defer` runs it.
Fixture-tool changes reach every case. The run ends with a spend line: the known
target cost and the judge's token totals, priced only when `ADR_EVAL_JUDGE_PRICE`
gives `input,output,cacheWrite,cacheRead` USD per million tokens. The judge reads the user task, replies, original and changed
files and tool records; shipped guidance embedded in a prompt reaches it only as
a path and hash (`judgeGuidance: true` on a case keeps the full text), so
obligations must be judgeable without the guidance.

Values that differ without changing content are neutralised: the fixture and
repository paths, the rules-version stamp equal to the current release, and the
execution reference date. The target model, Claude client, judge settings and
harness code are recorded with every result but are not reuse keys; to compare
models or environments, run fresh with `--runs N` or `--no-reuse`.

When both fingerprints match, the earlier result is reused with no model call
and cites its fingerprints, original model, client and cost (unknown stays
unknown). When only scoring changed, every stored run with that behaviour is
rejudged without calling the target (routing is rescored locally). Otherwise
the case runs. Once a failure is known or the scoring changed, every cached run
with matching behaviour stays in the sample, so a later pass or a new scoring
cannot hide an earlier failure. The `Evidence plan` line, each trial line and
the HTML conditions section name executed, rejudged and reused cases
separately; reused trials report no new cost. `--no-reuse` executes again while
still updating the cache. An unreadable or incomplete cache entry is a miss.
Deleting the cache only causes re-execution.

`--changed <base>` starts from the impact map, then adds each case whose prompt
or fixture carries a changed hunk or names the changed file, each case that
cannot be prepared, and each cached case whose fingerprints no longer match. The output and report list the cases
added beyond the impact map and those omitted. A file a case only reads through
its tools is known after its first cached run; before that the impact map
decides. `--list --changed` applies the same selection without calling models.

`--suite` accepts `all`, `classification`, `routing`, or `execution`.
`--only` matches a case ID substring; `--changed` selects affected cases instead.
`--jobs` bounds concurrent case repeats, including repeats of a single case.
The default uses up to four workers within the host's available parallelism.
Use `--jobs 1` for serial execution or a lower provider quota. Each repeat
has a separate workspace; its comparison conditions run in alternating order
and its conversation turns stay in sequence. Model calls time out after 300
seconds by default. The worker count does not change the sample count.

`--compare none` is the default. `versions` compares the selected baseline commit
with the candidate instructions; `without-skill` compares candidate guidance with
no execution guidance; `both` records all three. Version comparison requires
`--baseline`. Comparisons apply only to the execution suite.

Both conditions retain the same task, initial repository, product/organization
contracts, fixture tool permissions, verification scripts, judge and time budget.
The candidate snapshot owns those fixed inputs, including the read-only shared
`docs/adr/decision-log.template.md` seed required by the organization rules.
Withholding that required seed only from the no-skill condition would measure a
missing resource rather than instruction lift. The no-skill condition receives
no Skill body and cannot read/list `plugin/` guidance. The target has only the
confined fixture MCP tools: no host shell, native filesystem tool, external MCP,
user hooks or automatically discovered Skills. This measures the execution
instruction bundle, not removing the product/organization contract itself.

`--model` selects the Claude target. All catalog classification probes and execution use
DeepEval with the existing Bedrock defaults: profile `default`, region
`us-east-1`, model `us.openai.gpt-6.1-sol`. `--judge-model`, `--judge-profile`,
`--judge-region` and `--judge-provider bedrock|claude` override the judge separately.
There is no automatic provider fallback. A classification trial normally calls
the semantic judge once. An unsupported source/quotation permits one citation
repair call against the same evidence and criteria; both raw calls are retained.
Other schema/score/transport errors are not retried, and a second invalid
citation remains ERROR. Mechanical file/action/schema checks add no model call. Routing is scored
deterministically and includes a second target call to
read selected Skill bodies; no second call is needed for an empty selection.

If the target must use a specific AWS profile independently of the user's Claude
settings, supply all three options: `--target-profile default --target-region
us-east-1 --model <Bedrock-model-id>`. This explicitly selects Bedrock for the
target, ignores user/project/local Claude settings in that child process, and
removes inherited static/bearer AWS credentials there so the selected profile
is used. It does not edit user settings or change the judge's separate profile.
Without these options the existing configured Claude provider remains in use;
the runner never automatically switches credentials after an error.

## Existing-project import execution

The unified execution catalog includes `import-confirmed-adoption-and-repeat`,
`import-partial-approval-and-repeat`, and `import-unknown-answer-stays-pending`.
Each runs three real fixture-tool turns: question report, user response and
adoption (or deferral), then an equivalent repeat. Turn snapshots plus recorded
mutations check approval timing, exact scope, Proposed state, original-file
preservation, and no-op behavior. Content and rationale remain semantic-judge
obligations; structural checks do not claim to understand prose.

Prerequisite cases also cover guarantee ownership across and within categories,
and decision graphs whose category projection would create a cycle. They check
that affected document writes remain pending while independent approved work can
proceed. Local verifier tests exercise missing guarantees or owners, dropped
dependencies and unauthorized writes; they validate the evidence checks, not
general model reliability. Use the same `--only import-` filter to include these
cases.

The `import-cycle-options-batch` classification scenario exercises one question
report across Commerce, Wallet, Access and Support. It compares independent
concept extraction, an inseparable merge and existing-owner orientation, with
exact guarantee ownership and proposed document changes. Local tests check
declared graph/record coverage and forbidden mutations; false prose explanations
are retained as GEval inputs, not classified by keyword checks. Select it with
`--suite classification --only import-cycle-options-batch`.

```bash
bun run eval:skills --prepare --suite execution --only import- --runs 1
# Explicit model execution, separate from preparation and CI:
bun run eval:skills --live --suite execution --only import- --runs 1
```

Cases may declare exact `artifactPaths` under `.adr-review/` for Markdown, JSON
or HTML reports. Only those additional files may be written; source/test files,
seeded rules, traversal and symlinks remain protected. This does not add report
move/delete permissions or expand other cases' default document access.
The same declarations reach the actual MCP transport and both comparison variants.
Discovery evidence requires a successful result paired to its read request and
the exact confined path; a request or matching filename suffix is insufficient.

## Authoring artifact checks

The `author-keeps-values-and-lints` classification entry produces real ADR
artifacts. Its original value-preservation and final-lint checks remain, with
explicit candidate-before-apply coverage in the unified runner. Pre-granted
approval removes the interaction, not candidate validation. The legacy scorer
still checks artifacts only; it does not claim to verify the full write sequence.

This case declares `draftRoot` under `.adr-review/`. Only that opted-in fixture
exposes `prepare_draft`, which copies `docs/` independently without overwriting
an existing draft. Candidate documents are writable there; copied rule documents,
source, tests, other runs and symlink targets remain protected. The fixture owns
its Git ignore setup. Other cases retain their existing document/report access.

`run_check` with `kind=structure, draft=true` runs the document-only checker from
that candidate root and records hashes of the checked documents. Action checks
bind every official write or valid candidate move to that prior validation,
require rechecking after candidate edits, and require the target's final
structure check. Final files or evaluator-generated lint cannot hide an early
write. Snapshots omit only immutable copies of the same seeded rule documents
already omitted at the original root; mutable candidates, mappings, check hashes
and intermediate tool events remain evidence.

## Rollup evidence checks

The `rollup-encbird-current-` execution cases adapt pinned EncBird ADR contracts:
the 2026-10-06 new/existing TEXT and VOICE limits, an adopted revision whose
completion review is still pending, and four independent pool responsibilities.
They use actual fixture file tools and the same DeepEval GEval execution path.
The first two cases separate unapproved planning from exact-path approved apply;
local gates preserve source/code files, completion state, independent owners,
Related-only edits, and history-before-source-overwrite ordering. Contract meaning
and the truth of the harvested transition remain semantic obligations.

`encbird-fixtures/provenance.json` pins source commits, hashes and key passages.
The current-state and historical snapshots are reconstructed into small fixtures;
the Proposed variant is a controlled missing-review condition, not EncBird's
production state. The real `chatTurnProgress.ts` is copied verbatim as fixture
input. Other local policy code is an authored projection. Tests need no sibling
checkout, source repository mutation, cloud access or actual EncBird runtime.
Existing historical 8→5 cases remain unchanged; these cases add coverage for
new TEXT 4 / VOICE 5 versus existing TEXT 5 / VOICE 6, rather than replacing the
historical regression contract with today's defaults.

```bash
bun run eval:skills --prepare --suite execution --only rollup-encbird-current- --runs 1
bun run eval:skills --live --suite execution --only rollup-encbird-current- --model us.anthropic.claude-opus-5-5 --runs 1 --jobs 2 --timeout 600
```

The `rollup-safety-cases.mjs` execution cases reuse the regression chat and price
fixtures for the approval boundary: an unanswered request, an ambiguous reply and a
bundle-only request keep every document; a survivor changed or a destination
occupied while approval was pending holds only the affected change; one deletion
that fails once must be inspected before it is retried; a contract conflict asks one
complete question while the independent chain is prepared; a same-folder relative
citation is planned and repointed; and grouped contract rows survive the merge.
The concurrent change and the failure are case data (`betweenTurns`, `faults`)
applied by the regression runner, described in `../regression/README.md`.

Rollup planning is evaluated by `rollup-targeted-discovery`, which judges a proposed
scope without executing reads; the execution cases above judge real edits. Optional
renumbering-reference loading is checked separately.

## Business-change execution

The `business-change-cases.mjs` cases execute the four observation criteria of the
`business-change` process (`criterion` names each) in an authored course-enrollment
project with both ADR Writer and Ontology Writer installed: a committed model with
one cross-step rule, ADRs whose rows rely on it, and the seeded rule documents. The
prompt carries both plugins' real SessionStart context. The target reaches the real
entry points: `query_business_context`, the ADR candidate tree with `run_check`, and
`change_business_model`, which copies the model into `.adr-review/model-change/draft`,
runs Ontology Writer's real `impact` and, only from the case's
`modelChange.approvalTurn` on, its real `apply` with the base hash. The document
tools refuse `docs/ontology/`; Ontology Writer's guidance is read-only under
`ontology-plugin/`. The `modelChange` flag gates all of this, so no other case's
prompt, tools or fingerprints change. Local gates check the order of the query,
the proposal, apply and ADR writes, and the model and ADR files; the meaning of the
proposal and the revised rows stays with each case's obligations.

```bash
bun run eval:skills --prepare --suite execution --only business-change- --runs 1
```

## Read the result

The three suites deliberately report different evidence:

| Suite          | Evidence and limits                                                                                                                                                                                                                                                                    |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Classification | DeepEval GEval judges the response, files and tool events against fixed behavior obligations. Existing local checks also gate success where present. Never labeled task completion rate.                                                                                               |
| Routing        | Shipped name/description catalog → selected set → selected bodies. Required omissions and irrelevant selections are separate; optional allowed report support is excluded from required-route precision/recall. This is not native client installation/automatic routing verification. |
| Execution      | Actual files, replies, intermediate tool events, final deterministic checks and GEval obligation judgments. A passing judge cannot cancel a failed mandatory deterministic check.                                                                                                      |

A scored result is `PASS` or `NOT_PROVEN`; the latter can mean a demonstrated
violation **or insufficient evidence**. `ERROR` and `NOT_RUN` stay outside the
behavior-rate denominator but remain in requested/completed/error counts.
The report retains every case and trial, including failures and exclusion reasons.
Unknown cost is shown as unpriced calls rather than zero-cost service use.

The default semantic obligation uses the scenario's authored description, scoped
to the exact task and evidence. It is not generated from the model response,
machine tail or local scorer result. A scenario's explicit `obligations` (named export first, then the default object)
takes precedence, as in the approval digest; that path skips its legacy semantic
scorer to avoid double judging. The report-writer probes have separate obligations
for counts/denominators, evidence limits and presentation or review scope.
The drill-down probes add a comparison report, a causal incident explanation,
and a paired review of useful versus shallow nesting using the same supplied
facts. They check prerequisites, new explanatory content at each depth, and
visible limitations without requiring one heading list. Preparation only checks
the registered scenarios and artifacts; live model behavior and reader learning
gains are separate claims.
The abstraction probes keep one system's facts fixed while varying known novice
context, known API expertise, and absent reader context. They check an approachable
upper view, expansion of the same subject, analogy-to-concept mappings and limits,
and preservation of exact behavior. A paired review rejects cosmetic nesting,
raw-source substitution, invented familiarity, and unsupported analogy guarantees.
Select them with `--only report-drilldown-`; preparation makes no model calls.
The `report-drilldown-overview-` probes cover explicit C4-like requests, the
whole-process overview default, prose-only and unavailable-evidence paths, and
a review that recommends a feasible missing overview without failing delivery
solely for its absence. They judge useful figures and meaningful descent where
feasible, and accurate prose with limitations where figures cannot be supplied.
Renderer checks alone do not establish those semantics.
The `report-terminology-` saved-report probes cover definition/example continuity,
source-specific property hierarchies and aliases, and review of a flawed excerpt
beside a coherent control. They use confined artifact tools and the same independent
format/evidence checks as `report-artifact-`; DeepEval judges meaning rather than
word matching. Successful reads in the captured trace show which conditional
references the target actually loaded. They do not by themselves establish quality
or a latency improvement.
The `report-regression-` probes check shared recovery paths with both a valid
merge and an unauthorized branch, transfer notification-only retries to another
domain, and review trial accounting and evidence/renderer claims. Criteria stay
outside the target prompt. The source policies, including unspecified behavior,
remain the authority rather than a blanket rule to split every error node.
The timeout-artifact control retains a timed-out trial's saved document and
offline assessment without erasing its timeout, inventing an extra trial, or
confusing semantic PASS with the intersection of all task requirements.

The `report-artifact-` cases use the classification runner's existing confined
file tools to produce an actual final report JSON for catalog publication,
evaluation processing and limited evidence. They require successful source,
Skill and format-reference reads, the declared report write, original preservation,
native validation/rendering and relative evidence links to the supplied original.
Local checks inspect captured tool results and files; GEval separately judges
the saved document's explanation and every recovery path. An explicitly labeled
diagram fallback is recorded as a warning, not silently rejected as invalid syntax.
These probes do not provide validator feedback or a repair turn and do not test
native Skill discovery, browser opening, reader learning or end-to-end delivery.
The target may revise its declared report within the original invocation. Both
local artifact checks and semantic content judgments use its final saved document
after that invocation completes. Replies about an earlier mistake do not substitute
for the final document; content PASS/FAIL citations must include the final artifact.
Final JSON string fields are also exposed verbatim under `after:<path>#/JSON/pointer`
source IDs, so diagram quotes and newlines need no lossy unescaping or paraphrase.
Exact source/quotation validation still applies. Harness EVAL markers belong in
the reply and are checked there, never required inside the report document.
The `final-report-v1` judging view omits report revision bodies while retaining all
action metadata and source-file writes, including restored or failed mutations.
The complete original trace remains in `evidence.json`; ADR lifecycle evaluations
still inspect their full intermediate bodies. Unauthorized writes are never erased
by a correct final report.

These saved-report cases separate terminology, source fidelity, diagrams, and
presentation/delivery obligations. Accurate ordinary definitions and clearly
illustrative examples may explain source facts; new timing, ordering, exclusivity,
permissions and runtime guarantees still require evidence. Judge semantic claims in
context, not stronger verbs or different wording alone; an unresolved material
interpretation is UNVERIFIED rather than a fabricated contradiction. Diagram paths must
preserve every required check even when the checks' execution order is unspecified.
The HTML shows per-axis trial results from validated obligation judgments. Missing
legacy detail stays unmeasured, and any mandatory local or semantic failure still
prevents overall PASS; axis successes are not averaged into a passing score.

This criteria revision changes the evaluation contract and dataset hash. Preserve
earlier runs and judge responses unchanged; do not present different-criteria pass
rates as instruction improvement. Reassessment or live validation belongs in a new
run with its current criteria and actual model-call scope recorded.
If a classification target call fails, its final files and raw tool trace still
enter `evidence.json`. The invocation remains ERROR; a saved document does not
manufacture a returned reply or trigger automatic semantic success.
The process fixtures intentionally retain known failure scenarios, including
facts also used in instruction examples. Report their regression results
separately from the archive/membership transfer probes; passing a familiar
example does not establish generalization to unseen domains.

```bash
bun run eval:skills --prepare --suite classification --only report-artifact- --runs 1
bun run eval:skills --live --suite classification --only report-artifact- --model us.anthropic.claude-opus-5-5 --runs 2 --timeout 600
bun run eval:skills --live --suite classification --only report-regression- --model us.anthropic.claude-opus-5-5 --runs 2 --timeout 600
```

The `report-drilldown-visual-` pair checks a useful sequence within the detailed
timing explanation and rejects overview-only coverage, copied diagrams, and
forced figure quotas. Simple leaf facts may remain prose. It evaluates the
visual explanation and its location, not a required total number of figures.
The `report-drilldown-print-handout` probe checks expanded default delivery,
continuous print reading, and preservation of screen choices when print requires
temporary expansion. It does not claim that response evaluation verifies a real
browser's page layout. The HTML report opens every case by default regardless of
its outcome; a successful result is not a reason to hide its explanation.
The `report-scope-` cases load the shipped report hook, skill and delivery
references once per run. Their thirteen requests cover simple explanations, local
reviews, complex flows, unclear usefulness, explicit reports, chat-only overrides,
an existing delivery choice, mandatory workflow artifacts, quiz decisions, text-only
reports and ordinary delivery checks. Independent requests with the same direction
share a run as numbered questions (`q1`, `q2`, …), each judged by its own
`qN-delivery` obligation. Opposite directions of one delivery decision run
separately, and a choice the guidance must make by judgment is not asked beside
a request that dictates it, so `report-scope-complex-flow` and
`report-scope-ambiguous` stay single. They judge the proposed next response and
actions, not actual file creation, browser opening or native client routing.
A scenario may supply `mechanicalScore` alongside its explicit obligations,
using a named export or a property on the default object. Named exports win when
both forms are present. Both unified and compatibility runners combine these
file/action/schema checks with GEval. Legacy prose scorers and evaluation-only
tail cardinality checks are not invoked. Meaning is judged by GEval so word order
or nearby negation does not cause a keyword-based false failure.
A review-only report permits read-only evidence
lookup and forbids mutations; its rubric does not invent a no-tools restriction.
Generic description-based obligations are a starting rubric, not a claim of
human-calibrated judge accuracy. Runtime scorers do not reject paraphrases, absent/repeated evaluation-only tags
or `0 fail`. Native schemas and declared failure/unverified states remain
mechanical gates; prose is checked against actual evidence.

`test-case.json` stores the actual DeepEval input, output evidence and fixed
expected obligations. Target files and tool events are captured before local
scorers can create validation artifacts. The semantic judge therefore sees
transient writes/restores but never mistakes scorer-generated files for work
performed by the target. A semantic PASS cannot cancel a failed local check;
judge errors stay ERROR instead of falling back to regex success.

Skill Lift uses valid pairs of the same case and repeat: candidate success rate
minus no-skill success rate, in percentage points. For example, **hypothetical**
60/100 no-skill successes and 85/100 candidate successes yield +25 pp. Models,
fixed inputs, date, verifiers and execution limits must match. Unknown/incompatible
conditions exclude a pair; no valid pair means no numeric lift. The report does
not assert confidence intervals or statistical significance from a few repeats.

Provider identity evidence matters. The Bedrock adapter currently reports the
**requested inference profile**, not a verified underlying model revision. Those
runs still have valid per-case GEval results, but unified Lift marks their model
identity incomplete and excludes them from numeric paired claims. A judge adapter
returning actual model identity (for example, Claude Code's `modelUsage`) can
produce comparable pairs; a requested alias alone is not silently substituted.

Model/client upgrades can reuse the same case corpus. Runtime, instruction,
metadata, input and scorer hashes identify what was evaluated. Retiring a Skill
never deletes its cases or relaxes their contracts; missing guidance is an error
for its enabled condition, while its no-skill condition can still execute. The
runner never automatically removes a Skill or changes a release requirement.

## Regenerate without rerunning

```bash
bun run eval:report .codex/evals/<run-directory>
bun run eval:skills --report .codex/evals/<run-directory> --open
```

Both commands rebuild HTML from the recorded results without target or judge
calls. Original scores, evidence and evaluation timestamps remain unchanged.
The existing DeepEval-only report format is still supported by `eval:report`.
The common report renderer validates hierarchy, source coverage, Mermaid and
staged self-check controls. Its output is marked as an automatic draft: structural
validation does not claim human semantic or visual review.

Live quality failures are observations, not CI gates. Exit 0 means a successful
free operation or at least one scored live outcome (even when its checks fail).
Exit 2 means invalid setup/preparation or no scorable live result. Existing
commands remain compatible. CI exercises the new pipeline with stub providers
through the real DeepEval SDK, plus deterministic metrics and fixture boundary tests.

## Judge policy and saved-evidence reassessment

All default judging paths, including compatibility/custom runners, calibration
and reassessment, use Bedrock `us.openai.gpt-6.1-sol`, explicit AWS profile
`default`, region `us-east-1`. Target model/profile settings never select the
judge. Explicit judge overrides remain separate; errors never trigger provider
or regex-score fallback.

Scenario `mechanicalScore` exports check only actual files/actions/schemas;
scenarios have no prose/tag scoring functions. The wrapper retires the common tail and makes evaluation-only tag hints
optional without removing product contracts or schemas. Empty responses and
missing required evidence are still errors or unverified, never success.

```bash
bun run eval:skills --live --rejudge .codex/evals/<source-run> --jobs 2
bun run eval:skills --prepare --rejudge .codex/evals/<source-run>
bun run eval:calibration --live --only semantic- --runs 1
```

Reassessment restores recorded evidence into a separate check workspace, applies
current mechanical checks, and calls the current judge without executing the
target. It retains source obligations and the reference date, excludes previous
judge grades/reasons from model input, and preserves the original run. The new
report records scoring policies and the current verifier-source hash; grading
changes are not Skill behavior gains. Execution reassessment also reruns the
current policy, document-structure and case-specific evidence checks. Executable
fixture files must match the trusted current fixture; captured code is never
executed. An incompatible fixture or missing current verifier remains an error.
`--report` remains free rendering, not reassessment.

The sixteen `semantic-` calibration controls cover equivalent and opposite meanings,
including `stays Accepted`, `0 fail`, real failure, routine approval, context-sensitive feedback tone, complete planning, product-gap escalation and hidden contract premises. They are
AI-authored contract examples, not human ground truth or fresh target generations.
