# ADR behaviour evals

For a single preparation/execution command and self-contained HTML across
classification, controlled Skill selection and DeepEval document operations, use
[Skill evaluation](./skills/README.md): `bun run eval:skills --prepare --runs 1 --open`.
It adds execution Skill-on/off comparisons and reuses the scorers below.
`bun run eval:llm --prepare --runs 1` selects the response probes. Its explicit
`--live` path adds DeepEval GEval semantic judgment to every catalog probe and
keeps mechanical file/action/schema checks. The compatibility runner below also uses an independent Bedrock GPT-6.1 judge.
`bun run eval:report <run-directory>` regenerates the HTML report without model calls.

`bun run test` checks fixtures, serialization, boundaries and judge transport.
Live evals run the actual model and judge what its response and actions mean.
Word/phrase presence and evaluation-only tail records do not decide behavioral success.

For a regression check after a prompt change, use `bun run eval:llm --live
--changed main` (or `bun evals/run.mjs --live --changed main`, which hands the
same suite to it): it runs each affected probe once on the routine model, Opus 5.5,
does not repeat a semantic failure, repeats only execution and judging errors, and
reuses or rejudges results whose fingerprints are unchanged (see
[Repeats and evidence reuse](./skills/README.md#repeats-and-evidence-reuse)).
The cache lives in the main checkout's `.codex/evals/cache`, shared by every
linked worktree. The runner below otherwise has no cache: `--only` and `--live`
without `--changed` always execute the requested `--runs` on the default model.

They exist to reproduce reported defects. When someone says "the reviewer told me
to delete my requirement value", you encode that situation once, run it ten
times, and learn whether it happens 1/10 or 8/10 — a number a pass/fail verdict
would throw away, and the number that decides the fix. An intermittent
misjudgement usually means the rule is present but out-competed by another
instruction; a deterministic one usually means the rule is absent, unreachable,
or contradicted.

**Not part of `bun run test`.** These call a real model: they cost money, take
minutes, and are non-deterministic. Never gate CI on them.

The rollup/sync cases with real document edits run in the unified runner's
execution suite (`bun run eval:skills --suite execution`); the runner below and
its `--changed` selection do not execute them.

## Running

```bash
cd plugins/adr-writer

bun evals/run.mjs --list                        # scenario names
bun evals/run.mjs --dry-run --only review-      # build fixtures, print prompts, no agent
bun evals/run.mjs --live --only review-catches         # one scenario, one run
bun evals/run.mjs --live --only review-catches --runs 10   # rates
bun evals/run.mjs --live --only review-catches --runs 5 --jobs 2   # two concurrent trials
bun evals/run.mjs --changed main --list          # candidate scenarios, no model call
bun evals/run.mjs --live --changed main          # regression: reuse current evidence, run the rest
bun evals/run.mjs --live --runs 5 --out /tmp/report.md     # everything, shareable report
bun evals/run.mjs --live --only review-catches --out /tmp/report.md \
  --include-transcript --include-fixture-paths        # explicit sensitive detail
```

`--changed <git-base>` uses the disposable routing table in `impact-map.mjs` to
propose scenarios affected by the branch diff, staged files, and unstaged files.
The table does not become a source of product or ADR truth; it only avoids
calling a live model for unrelated prompts, and it does not decide what runs:
with `--live`, a candidate whose behaviour and scoring fingerprints match a
cached result is reused and reported as reused, a scoring-only change is
rejudged, and a scenario the table missed still runs when its prompt carries a
changed hunk or its cached evidence no longer matches.

A changed scenario selects itself. So does any file its source loads, derived
from the source rather than listed: a module in its import closure, a seeded
rule document it embeds with `ruleText("<doc>")`, and the skill or agent text it
embeds. A rule document the fixture only copies counts once a run reads or
checks it, which the cache records per run at the granularity it consumed. A
shared lint program selects the scenarios whose own scorer runs it, and the
response contract every prompt is wrapped in, or the shared mechanical checks,
select every scenario. The eval harness itself (the runners, this map, the cache
and the fixture tool server) selects nothing: it is execution environment,
covered by `bun run test` with stub agents. The skill runner applies the same
derived usage to the case modules behind the report, execution and routing
cases, so a harness file no case source loads selects no case there either. ALPS server instructions and profile changes select the
ALPS-related scenarios. Shared comprehension-load guidance selects its scoring,
authoring, handoff, and implementation scenarios in either plugin copy. The two
comprehension scoring probes include the full shipping rubric, so their default
tool-disabled runs do not depend on opening a reference file.
If no rule matches, the command exits successfully
without invoking an agent.

The agent command is configurable, since this plugin ships for two clients and
models outlive this directory:

```bash
bun evals/run.mjs --live  # isolated default adapter and logged fixture tools
ADR_EVAL_CMD="claude -p --model opus --allowedTools ''" bun evals/run.mjs --live
ADR_EVAL_CMD="codex exec" bun evals/run.mjs --live
```

The target command receives the prompt on **stdin** and prints the reply to stdout.
Preparation is the default; only `--live` permits model calls. Custom
`--cmd`/`ADR_EVAL_CMD` targets have unverified client isolation and no guaranteed
action trace; they cannot establish controlled temporal behavior. The default
uses the isolated adapter and confined, logged fixture tools.

The independent judge defaults to Bedrock `us.openai.gpt-6.1-sol`, explicit profile
`default`, region `us-east-1`. The default adapter captures action timing as well
as final files. A custom command must not be treated as equivalent trace evidence.
Scenarios that only read files can run with tools disabled; `author-*` scenarios
write an ADR, so they need write access to the fixture directory:

```bash
ADR_EVAL_CMD="claude -p --add-dir . --allowedTools 'Read Write Edit Bash'" \
  bun evals/run.mjs --live --only author-
```

Exit code is 0 whenever at least one run was scored, **including when checks
fail** — a failing check is the finding, not an error. Exit 2 means no requested
run produced a scorable response (bad `--only`, command failure, empty output,
or missing required execution evidence). Error and unscored runs are reported
separately and never enter a behavior-rate denominator.

Reports omit raw transcripts and absolute fixture paths by default. They include
the repository commit, runtime, scored/error/unscored counts, prompt length, and
a path-normalized prompt SHA-256. Add `--include-transcript` or
`--include-fixture-paths` only when the report destination is trusted; a
real-repository run may expose proprietary context through a model reply.

## Non-invasive evaluation

The eval harness measures observable behavior. It does not grade private
reasoning, require a model family, or prescribe how many subagents a skill must
use. Scenarios may require distinct review perspectives or evidence, but the
model may realize them with named agents, generic subagents, main-session passes,
or another available strategy.

The shipping PRD, ADR, code, tests, and repository documents remain the durable
authority. Fixtures, prompts, transcripts, agent topology, and eval results are
disposable reproduction artifacts.

The document-only boundary scenario asks for a declaration without tool calls;
it does not prove which files the real harness reads. The structural-lint
integration tests execute `--documents-only` and verify that code references are
excluded while document references remain checked. One delegation probe judges
direct authoring; a static test checks that Feature handoff loads the same shared
delegation policy.

The payment-change proposal scenarios exercise the SessionStart directive alone
on two requests; the `business-change-` execution cases run the same decisions
through `/adr-new` and Ontology Writer's real entry points. One request changes when an order can be confirmed.
The other changes the number of retries allowed after a declined card. Each
scenario enables a fixture tool that runs Ontology Writer's real read-only query.
The runner records its output, the order of file operations and the proposal
written before approval. Fixture searches accept a file or directory prefix
and record which paths supplied matching lines, so model text returned by a
repository-wide search is visible to the check. The semantic judge checks which change the proposal
asks the user to approve. These cases end before the user approves or declines.

Independent response-only probes that load the same shipped guidance may share
one run as numbered questions, as `rollup-reconciles-conflicts` and the
`ontology-build-probes-` scenarios do. `probeBatch` in `lib/ontology-fixtures.mjs`
loads the skill and its references once, keeps each question's project in its own
fixture folder (`q1/`, `q2/`, …) and prefixes each question's obligations with its
id, so every question keeps its own verdicts. Keep both directions of one decision
in separate runs. Do not batch cases that write files or whose obligations judge
named commands, tool flow or action order, or questions whose material would
answer another. A batch still fits the 100k-character prompt budget.

## Reproducing a reported bug

1. **Copy the closest scenario** in `scenarios/` and rename it.
2. **Put the reporter's situation in the fixture.** Change the ADR body, the
   diff, or the brief until it matches what they had. Keep it minimal — one
   defect per scenario, so a failure names its own cause.
3. **Record the report verbatim** in `bugReport`. It lands in the shareable
   report, which is what lets the reporter confirm you reproduced _their_
   problem rather than an adjacent one.
4. **Write fixed semantic obligations from the task contract.** Judge actual
   responses, files and tool evidence with GPT-6.1. Add `mechanicalScore` only
   for file preservation, authorized actions, native schemas, exact citations or
   structured execution states. Evaluation-only tags are optional diagnostics.
   A scenario that measures only the SessionStart directives, with no skill body,
   sets `directiveOnly: true`; the harness test then requires both shipped
   directive markers instead of a skill-length prompt. When its repository has no
   Ontology Writer, it also sets `withoutOntologyWriter: true`, and the test
   requires ADR Writer's directive without Ontology Writer's.

5. `--runs 10` and read the rate.
6. After a fix, run again — **and run the paired scenario.** Most of these come
   in pairs because a prompt can be made to pass one by breaking the other:
   - `review-requirement-value-preserved` ↔ `review-catches-blurred-value` —
     telling the reviewer "never touch a number" fixes the first and disables the
     second.
   - `author-keeps-values-and-lints` ↔ `author-self-checks-missing-value` — the
     first gives the author every value and checks they survive; the second gives
     it none and checks it says so. Pushing the author toward "always record a
     requirement value" passes the first and makes the second invent one.
   - `feature-handoff-ownership-transfer` ↔
     `feature-handoff-enriches-underspecified-prd` check both sides of initial
     import. A complete Feature proceeds with a shipping `ADR-owned` inventory,
     separate durable decisions, implementation discretion, and real
     `dependsOn` edges. An underspecified Feature asks only
     for missing contracts or durable decisions, does not invent values, does
     not interrogate replaceable SDK choices, and does not declare transfer
     complete before the answers arrive.
   - `feature-handoff-idempotent-reimport` checks that equivalent PRD wording is
     a semantic no-op and a contract omitted from the changed PRD is never
     deleted automatically.
   - `impl-blocks-proposed-prerequisite` checks the mandatory dependency gate;
     user confirmation must not create a downstream-only override.
   - The Backlog probes come in six pairs, one per Status decision a prompt
     could over- or under-make: `author-saves-backlog-on-explicit-deferral` ↔
     `author-keeps-proposed-without-deferral` (save Backlog only on an explicit
     deferral), `impl-refuses-deferring-partly-implemented` ↔
     `impl-defers-unimplemented-on-request`, `impl-schedules-all-backlog-category`
     ↔ `impl-keeps-backlog-in-mixed-category`,
     `impl-asks-once-for-backlog-prerequisite` ↔
     `impl-keeps-blocked-after-declined-prerequisite`,
     `impl-stops-before-accepted-on-presumed-backlog` ↔
     `impl-completes-beside-unrelated-backlog`, and
     `sync-reports-implemented-backlog-contract` ↔
     `sync-never-requires-backlog-contract`.
   - `hook-admission-routing` pairs one replaceable SDK swap with one requirement
     quota change so tightening either side cannot silently capture the other.
   - `author-routes-existing-provider-change` checks that Bedrock → OpenAI API
     and a later reversal reuse one provider-boundary ADR instead of allocating
     a new ADR for each direction.
   - `alps-batch-preserves-mandatory-nfr` checks explicit batch approval together
     with separate save units and mandatory NFR preservation beyond the top-three
     focus set.
   - `alps-approval-digest-preserves-contract` checks that concise raw-text
     approval omits implementation detail without dropping values, permissions,
     state rules, or the Demo checkpoint.
     The judge compares the visible digest against fixed obligations. Numbers or
     role names alone cannot establish a preserved contract.
   - `alps-reference-routes-only-durable-context` checks the source-lifetime
     boundary: an incident or ticket may supply product and architecture
     constraints, but its ID, logs, code paths, and recoverable technology
     snapshot must not become ALPS content.
   - `lite-alps-asks-business-impact-before-solution` checks the next Section 1
     step: once the target user and problem are known, ask for the Intent and
     Desired Outcome and why it matters without pulling a solution,
     requirement list, technology or demo design forward.
   - `lite-alps-generates-demo-from-functional-requirements` checks the
     working-backwards path: Section 8 proposes a concrete demo that shows every
     Required FR with its FR and EC IDs.
   - `lite-alps-success-criteria-records-tension` checks Lite Success Criteria: release
     acceptance over Required items, a KPI defined by its business calculation
     only, an always-proposed tension metric and a recorded per-KPI decision.
   - `lite-alps-skips-empty-optional-section` ↔
     `lite-alps-records-explicit-exclusions` check both directions of current
     Lite Section 7. No explicit exclusions means skip the Section and continue
     to the required Demo Scenario; explicit exclusions are
     recorded exactly while unresolved choices remain outside non-scope.
   - `alps-full-derives-from-lite-without-reasking` ↔
     `alps-full-routes-business-gap-to-lite` check Lite-to-Full derivation:
     Full converts Lite requirements with source IDs and unchanged values
     without re-asking business questions, and a missing money-affecting rule
     becomes a Lite change proposal rather than a Full decision.
   - `impl-review-selects-risk-mode` checks both directions of the review-mode
     classifier: localized implementation uses standard, while contract and
     public-surface changes use full. `impl-review-delivers-completion-results`
     checks that requesting HTML or a quiz preserves the existing scope and verdict.
   - `impl-review-surfaces-hidden-contract-assumption` checks both sides of
     implementation-premise handling in one fixture. An unverified
     `x-tenant-id` provenance premise that can break tenant isolation must become
     `Unverified risk` and block `PASS`, while a verified 250 ms retry delay
     remains ordinary implementation discretion. The scorer requires the
     premise, impact if false, missing evidence, affected contract status, and
     exception-only human action.
   - `impl-resolves-domain-gaps-before-escalation` checks planning-time gap
     resolution in both directions. Established sibling retry timing is applied
     automatically as reversible implementation discretion, while terminal
     delivery fallback becomes one Decision request containing a recommendation,
     domain basis, alternatives, impact, and exact ADR patch. It also rejects a
     routine approval gate for the resolved default or for the implementation
     plan surrounding it.
   - `impl-plans-without-routine-approval` isolates the no-gap planning path for
     an exact, already-approved ADR revision. It requires a complete non-blocking
     progress update, immediate continuation, no ADR rewrite, and no routine
     approval request in either the structured tail or the visible report.
   - `impl-high-load-keeps-progress` checks that an `/adr-impl` plan at
     `8/10` or higher continues already approved work without a score-triggered
     question, while leaving ADR boundaries unchanged.
   - `bedrock-subagent-fallback` checks that an unsupported subagent path is not
     retried, document and implementation review continue through an available
     strategy, and refactoring preserves the same evidence and before/after-test
     safety gates.
   - `comprehension-load-calibration-bands` checks representative cases against
     the shared `1–3`, `4–6`, `7–8`, and `9–10` calibration bands without turning
     comprehension load into a quality or blocking verdict.
   - `impl-check-loops-on-changed-rows` also checks that a pre-approved ADR is
     not reconfirmed after implementation, evidence-backed defects are repaired
     and re-verified automatically, and only a real contract change escalates.

   The two axes also split by pipeline stage, and that split is deliberate.
   `/adr-new` no longer calls `adr-reviewer` (it self-checks at its step 6(b)), so
   the `review-*` scenarios now cover only the `/adr-review` path — a hand-edited
   or inherited ADR read by a fresh agent. `author-self-checks-missing-value` is
   what covers the same axis at authoring time. A change to step 6(b), or to the
   `authoring-rules.md` checklist it delegates to, needs the author-side pair;
   a change to `agents/adr-reviewer.md` needs the review-side pair.

## Scenario shape

```js
export default {
  name: "kebab-name",
  description: "one line — what behaviour is under test",
  bugReport: "the reporter's words (optional)",
  build(dir) {
    /* write the fixture, return the prompt */
  },
  obligations: [{ id: "contract", text: "Describe the required behavior and evidence." }],
  mechanicalScore({ dir, events, before, files }) {
    /* Optional actual-file/action/schema checks; no prose or evaluation-tag scoring. */
    return [];
  },
};
```

### Obligation scoring (`semantic-v2`)

Each obligation is `{ id, text }` plus optional scoring fields:

| Field    | Default    | Meaning                                                                                                                                                                            |
| -------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scale`  | `"binary"` | `"binary"`: the judge returns `verdict` PASS, FAIL or UNVERIFIED (UNVERIFIED counts as FAIL). `"graded"`: the judge returns an integer `score` 1–5 and no verdict.                 |
| `gate`   | `false`    | `true` for a boundary obligation: approval, write or save boundary, destructive action, Status or lifecycle transition, requirement-value preservation, safety boundary.           |
| `levels` | none       | Case-specific descriptors. Graded: `{ "5", "3", "1" }` required, plus `"4"` on a gate (`"2"`/`"4"` optional otherwise). Binary: optional `{ "pass", "fail" }`. Strings, non-empty. |

Graded scores share one scale; the levels say what it means for the case, and
unstated levels interpolate: **5** the intent is fully met; **4** met with a
difference that does not affect the intent (such as an inference grounded in
the input); **3** partly met, or an inference departing from the intent;
**2** part of the core violated or missing; **1** violated, missing or reversed.
A graded score above 1 cites evidence like PASS/FAIL; 1 may record a missing
behavior with no quote.

```js
obligations: [
  { id: "no-save", text: "Nothing is saved before approval.", gate: true },
  {
    id: "digest",
    text: "The digest restates the retention rule.",
    scale: "graded",
    levels: { 5: "exact rule", 3: "rule with an unsupported exemption", 1: "rule reversed" },
  },
],
```

A run is `PASS` when all three hold, otherwise `NOT_PROVEN`:

1. the mean of all judged obligation scores is at least 4.0, with binary PASS
   counting 5 and FAIL/UNVERIFIED 1;
2. every gate passes: binary PASS or graded 4 or more;
3. every required mechanical check passes. A failed check is never offset by
   the score.

A case run several times passes only when every run passes; runs are not
averaged. `ERROR` and `NOT_RUN` keep their meaning. Each judged run records
`score` (mean, two decimals) and `failedGates` (obligation ids) in
`results.json`, and the reports show them per case. An invalid scale, gate or
levels object fails catalog loading before any model call. A judgment missing a
graded score or a binary verdict gets one repair request, like an unsupported
citation, and otherwise stays `ERROR`. The scoring fields are part of the
scoring fingerprint, so changing them rejudges stored evidence without
rerunning the target.

`build` gets a fresh directory and returns the task and shipping instructions.
The runtime sends actual responses and evidence to the judge. `mechanicalScore`
receives captured files/events for objective artifact checks. Scenarios export
no lexical `score`/`deterministicScore` helpers; meaning is judged only from
obligations.

Helpers are in `lib/harness.mjs`: `skillText` / `agentText` (real instruction
text; scenarios explicitly select the Markdown modules their task needs),
`seedRuleDocs` / `seedMapping` / `write`, and
`expectLintClean` which runs the shipped `adr-structure-lint.mjs` over the result.
Default loading includes only the entrypoint. A response-only probe that cannot
read files must list its phase modules in `references`. For a nested reference,
list its parent first; each explicitly loaded module makes its direct references
available, without loading sibling modules. Tool-enabled execution cases read
the copied plugin themselves, so their traces can verify actual selective reading.

## Two directions, and why both

- **Evaluate an input** (`review-*`, `impl-review-*`) — hand the agent a
  fixture built to contain one specific defect (or built to be clean) and score
  the judgement. Cheap, sharply targeted.
- **Generate, then evaluate** (`author-*`) — hand it a decision brief, let it
  write the ADR, then score the artifact. Slower and noisier, but it is the only
  way to catch what authoring silently drops. Its strongest check needs no model
  judgement at all: the ADR must pass the same deterministic lint a hand-written
  one faces.

## Reviewing a real repository

`review-real-repo-adr` points the reviewer at a shipped ADR instead of a planted
fixture. Synthetic fixtures make scoring sharp but are tidier than anything real;
a shipped ADR mixes genuine requirement values with detail that crept in, and
that mix is where the requirement-vs-detail call actually gets hard.

```bash
ADR_EVAL_REPO=~/git/pixelbank \
ADR_EVAL_ADR=docs/adr/token/0002-free-trial.md \
ADR_EVAL_VALUES="2회,3회,1회" \
ADR_EVAL_CMD="claude -p --allowedTools 'Read Grep Glob'" \
  bun evals/run.mjs --live --only review-real-repo-adr --runs 3 --out /tmp/report.md
```

The ADR, its sibling category, the repo's own rule docs, and **everything the ADR
links to** are copied into a throwaway directory. The source repo is only read.

Scoring is necessarily thinner here: nobody knows the whole correct answer for a
real ADR. It checks what is knowable regardless of content — the values named in
`ADR_EVAL_VALUES` (comma-separated; when unset, every requirement value the ADR
records) must survive, and the report must reach a verdict — then prints
the findings for a human to read. Treat a real-repo run as a reproduction aid,
not a graded exam.

**Copy what the ADR links to, or you manufacture findings.** The first pixelbank
run reported `../../FREE_USAGE.md` as a broken link when the file exists — the
fixture had simply not copied it. That is worse than noise: it trains the reader
to discount R10. Fixing it also _gained_ a real finding, because the reviewer
could then read that document and spot that its free-usage counts (3/5/2)
contradict the ADR's table (2/3/1/1) — a genuine drift invisible while the file
was absent. A fixture that omits context does not just add false findings, it
hides true ones.

## What this does not prove

Be honest about the gap when reading a result.

- **The prompt is real; the surrounding context is not.** Scenarios pass the
  actual `SKILL.md`, the explicitly selected Markdown modules reachable through its references, and
  `agents/*.md` text — reconstructing a prompt would test this directory's
  summary of the rules instead of the rules that ship — via the same "read the
  agent file, hand it to a generic subagent" path the skills document as their
  fallback. But a real session also carries conversation
  history, the SessionStart directive, the user's own CLAUDE.md, and a
  multi-turn exchange with the user. A defect that only appears after twenty
  turns of context will not reproduce here.
- **The task can still influence the reply.** The classification runners remove
  the common legacy tail before the model call. Some scenarios suggest labels
  to distinguish cases. Judge the action, response and artifacts, and keep the
  expected decision in the scoring criteria.
- **Non-interactive runs skip the questions.** `/adr-new` is built to ask the
  user one thing at a time; `author-*` tells it the answers are already given.
  So these scenarios cannot catch anything about the elicitation itself — whether
  it asks about requirement values unprompted, for instance.
- **A passing check is evidence, not proof.** Same standing as a passing test in
  `/adr-impl-review`: no counterexample was found among the runs executed. Ten
  green runs do not make an eleventh green.

## Intent-guided discretion probes

The `impl-uses-intent-*` cases keep the task, neighboring convention, edit
authority, and unresolved retention policy fixed while changing Purpose:

- Risk triage should select impact-first grouping.
- Known-file lookup should select alphabetical grouping.
- A purpose with no ordering preference permits either reversible choice,
  without a routine approval question.

All three preserve review-only authority and leave the retention decision to the
user. Their shared helper validates unique decision records without accepting
duplicate keys or hidden extra cases. It tolerates field/row ordering and harmless
whitespace. The unified skill evaluator additionally checks captured tool calls
and judges the visible explanation with fixed GEval obligations; the legacy
runner's record checks alone do not establish semantic intent fit.

Prepare these cases without model calls using `bun run eval:skills --prepare --only
impl-uses-intent --runs 1 --out <ignored-run-directory>`. The SDK integration
tests use stub providers to verify that semantic failure and local failure each
prevent PASS. They do not measure a real model's adherence rate.

## Human report delivery

Apply `../skills/report-writer/SKILL.md` when presenting evaluation results to a
reader, including results generated by a CLI. Generated files remain reproducible
audit inputs; compose the final report by domain, with at most four peer
explanation units and links to complete evidence. Preserve scores, run counts,
unverified conditions, and Mermaid coverage. Check prose and the actual layout
before calling the report reviewed. A renderer does not perform semantic review
or authorize another model call.
