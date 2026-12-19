# Validation, evaluation and releases

Read this guide when the matching task in `AGENTS.md` applies. Paths and commands
refer to the repository root unless a different base is stated.

## Commands

The root is a private Bun workspace; the MCP server package lives in `plugins/alps-writer/`. Root scripts proxy to it.

```bash
bun install          # Install dependencies (whole workspace)
bun run test:unit        # Unit tests: no git, browser or other external tool (seconds)
bun run test:integration # Integration tests: git, a browser or another external tool
bun run test             # Asset/guidance checks, ALPS, then pooled ADR/DeepEval/browser tests
bun run build            # Bundle the alps-writer MCP server (bun run --filter alps-writer build)
bun run lint             # ESLint the MCP server
bun run search:check     # Verify standalone plugins carry the current shared search
bun run format           # Prettier across the repo

bun run bump 0.4.24      # Set the release version (or: patch | minor | major)
bun run bump:check       # Verify every version site agrees

bun run --filter alps-writer dev     # Run the MCP server from src with Bun
bun run --filter alps-writer start   # Run built bundle (bun dist/index.js)
```

### Versioning

When the maintainer asks to raise the version, complete the release through
validation, commit, branch push, required PR/CI and merge. Routine confirmation is
not needed. Default to a patch increment; increase minor or major only when
explicitly requested, including an exact version. Honor narrower instructions
such as bump-only or no-push. The personal `deploy-release` skill covers this workflow.

Release only what reaches users. Claude Code caches an installed plugin per
version, so a change to shipped plugin files (skills, agents, hooks, references,
scripts, templates, the MCP `dist/`) reaches users only with a new version. A
change limited to this repository's own `docs/adr/`, `docs/development/`, tests,
evals or CI merges without a bump: a bump also moves the `rules-version` stamps,
and every consumer's `/adr-review` would then offer a rule-document refresh with
nothing new in it. When asked to release such a change, merge it and say why no
version was cut.

Publication follows the merge on its own. Give the release pull request a
`## Release notes` section before merging it: once CI passes on the merged main
commit, the Release workflow (`.github/workflows/release.yaml`) tags that commit
`v<version>` and publishes the GitHub release titled after the marketplace's
plugins, with that section as its notes, or GitHub's generated notes without it.
A merge whose version already has a tag publishes nothing. Verify the published
release and its tag instead of creating them; only when the workflow cannot run,
`bun scripts/publish-release.mjs <merge-sha>` publishes the same release by hand.

The pre-push hook is the local gate before a push, and CI runs the integration
tests on every pull request. Locally, run the integration test files a change
touches (git history reading, a CLI or a browser view) rather than the whole
`bun run test` again.
Deleting only ordinary remote branches takes the short path through the local
pre-push hook. Pushes that include commits, tags or `main` follow the normal checks.
On a push to main, CI reuses a successful PR check only after verifying the
merged PR and matching Git trees. If GitHub has not yet listed the associated PR,
CI tries the number from the merge or squash subject. If any proof is missing,
the three jobs run.

The release version lives in **16 sites** that must agree, in four groups: the six plugin manifests (`.claude-plugin/` + `.codex-plugin/` for each of the three plugins), the four `marketplace.json` versions (metadata + one per plugin entry), the `serverInfo` literal in `plugins/alps-writer/src/index.ts`, and the five `adr-writer:rules-version` stamps in `plugins/adr-writer/templates/adr/`. The `serverInfo` literal is what an MCP client reports, and `tsconfig`'s `rootDir: "src"` prevents importing the version from `package.json`. The stamps are what `adr-structure-lint` compares a consumer's seeded docs against, so a stamp left behind makes the plugin report its own templates as stale to everyone at once. Always bump with `bun run bump <version>`: it runs `bun run build` afterwards, so the committed `dist/` carries the new `serverInfo`. Bumping by hand has drifted twice (0.3.0 and 0.4.20 both shipped with a stale server version).

`version-consistency.test.ts` covers the first eleven sites; the five stamps are covered only by `bun run bump:check`, which is why pre-push and CI both run it.

Both `package.json` files are **deliberately pinned to `0.0.0`** and are not part of the release version — they are `private: true`, so their version reaches no consumer. Don't "resync" them; `version-consistency.test.ts` asserts the pin.

Build (inside `plugins/alps-writer/`) runs `tsc --noEmit` (typecheck), then esbuild bundles `src/index.ts` → `dist/index.js` with deps inlined (ESM, node24 target), then copies static assets `cp -r src/templates dist/ && cp -r src/guides dist/`. The asset copy is required because the server reads XML templates / MD guides at runtime via `fs.readFileSync` (`import.meta.url`-relative). **`dist/` is committed** — regenerate and commit it whenever `src/` changes.

Tests run on Bun's test runner (`bun scripts/run-tests.mjs <group>`, sharded across processes); the files keep the `node:test` API, which Bun implements. ALPS TypeScript tests run directly, with no transpiler step; ADR tests are dependency-free `.mjs` tests. `bunfig.toml` preloads the git shim and `scripts/test-env.mjs`, which sets the environment every process a test starts inherits: the test's time zone (`bun test` runs in UTC) and `BUN_OPTIONS=--no-install`, so no shipped script is tested with packages installed on the fly. `scripts/test-timeout.mjs` gives a bare `bun test` the runner's 600 s per-test budget instead of Bun's 5 s default, which browser, git and CLI tests exceed on slower hosts. Spawn a shipped script with plain `process.execPath`; do not repeat those settings at the call. A unit test needs no external tool (it runs in process or starts only this repository's own scripts, which start none either); an integration test needs git, a browser or another external tool, and its file is named `*.integration.test.mjs` or lives in a plugin's `integration-tests/`. `bun run test:unit` runs ALPS and the ADR, ontology and DeepEval unit tests; `bun run test:integration` runs the rest. Keep git and file-system special cases to one representative test per kind. `bun run test` checks generated assets and synchronized guidance, runs ALPS, then runs the ADR, ontology, DeepEval and browser test files through `scripts/run-tests.mjs`, one `bun test` shard per CPU. `bun run test:workspace` runs the same checks and installed-dependency suites; CI runs the dependency-free ADR and ontology suites with no install, the ADR unit tests in `build` before its install and the rest in `runtime`. Files in one shard share a process, and with it the helper modules they import, so each test keeps its own fixtures and restores any environment it changes, and a shared cache is cleared together with the fixtures it points into; every shard failure blocks success.

**Behaviour evals** (`plugins/adr-writer/evals/`) are separate and NOT in `bun run test`. `bun run test` proves a prompt _says_ something; the evals check whether an agent given that prompt _does_ it, by running real scenarios against a live model and reporting per-check hit rates. They cost money, take minutes, and are non-deterministic, so they never gate CI — their job is reproducing a reported defect (`bun plugins/adr-writer/evals/run.mjs --live --only <name> --runs 10`) and telling you whether it happens 3/10 or 10/10, which decides the fix. Use `bun plugins/adr-writer/evals/run.mjs --changed <base> --list` to preview the disposable impact-map candidates for a branch without invoking a model; `--live --changed <base>` is the routine regression check, which reuses candidates whose behaviour and scoring fingerprints match a cached result (the cache is shared by every worktree of the checkout), rejudges a scoring-only change and runs the rest once on the routine model, Opus 5.5. Selection follows what each case's prompt, fixture and scoring load, so harness-only edits (the runners, the impact map, the cache, the judge transport) select no scenario, an edit to the judge's evaluation steps, input or validation rejudges cached evidence without rerunning the target, and a cached run goes stale only when rule-document content it actually consumed changed. The harness itself _is_ covered by `bun run test` via a stub agent, because an eval whose scorer cannot tell a bad reply from a good one reports green and is worse than no eval. See `plugins/adr-writer/evals/README.md`.

`bun run eval:skills` is the unified workspace entry point for classification,
controlled Skill routing and actual document-operation evaluation. Preparation is
the default and makes no model calls; `--live` is explicit. Execution comparisons
keep task contracts and verifiers fixed while varying instruction access.
`bun run eval:llm` selects the classification suite: all LLM response probes use
DeepEval GEval, with mechanical artifact/action checks retained as independent gates; natural-language word/phrase and evaluation-tail scores are not runtime gates.
The authored scenario description supplies the default semantic obligation;
explicit obligation arrays take precedence and never invoke a second legacy judge.
`bun run eval:skills --live --rejudge <run-directory>` reuses saved target evidence with the current GPT-6.1 judge and current mechanical checks, preserves original results and labels grading-policy changes.
`bun run eval:report <run-directory>` regenerates the HTML without model calls.
The source and usage contract are in `plugins/adr-writer/evals/skills/`.
Workspace-only integration tests in `evals/deepeval/skills.integration.test.mjs` use the real
DeepEval SDK with stub providers; dependency-free metric tests stay in `tests/`.

The rollup/sync execution cases run in the same runner (`--suite execution`).
The judge defaults to Bedrock `us.openai.gpt-6.1-sol`, explicit AWS profile `default`,
and region `us-east-1`; `--model` selects only the Claude Code target agent.
The DeepEval adapter and judge calibration are documented in
`plugins/adr-writer/evals/deepeval/README.md`. `test:deepeval` is a
workspace-only SDK integration suite included in `bun run test`; the bare-Bun runtime
suite remains dependency-free.
`eval:calibration` checks the judge against 33 authored examples; labels are explicit
AI drafts until human review, and their agreement is not human-ground-truth accuracy.

### Live eval cost and model choice

- **Models.** The plugins target Opus 5.5, and routine `--runs auto` runs it
  (`ADR_EVAL_REGRESSION_MODEL` or `--model` overrides). A pass or a semantic
  failure is not run again; only execution and judging errors are retried.
  `--runs N` measures a failure's rate. `--release` runs the default model fresh,
  without reuse. Pass full model IDs: on Bedrock the bare `opus` alias resolves to
  an older model unless `ANTHROPIC_DEFAULT_OPUS_MODEL` is set, so the runner names
  the current one there.
- **Estimate first.** Before a live run, estimate from measured per-case costs
  and ask before exceeding the approved scope. The cache records each run's cost;
  on 2026-11-29, 31 Opus runs of ADR classification cases cost $29.22, about
  $0.94 each. The closing `Spend:` line reports the known target cost and the
  judge's tokens.
- **Prompt caching.** A provider reads its cache only for a byte-identical
  prefix that ends at a cache point, for about five minutes. The `claude` CLI
  sets that point at the end of the prompt, so only a repeat of the whole first
  request reads it. The CLI therefore runs in one fixed directory, and a probe
  names its per-run fixture path only when its task uses it. A case's first run
  also finishes before its repeats start. The Bedrock judge sets cache points
  after the fixed evaluation steps and after the case INPUT. Repeats, paired
  variants and citation repairs read the INPUT prefix. The steps alone are
  below the judge's minimum cacheable length, so distinct single-run cases share
  nothing. The `Spend:` line reports cache reads and writes for both stages.
- **Batch guidance edits.** Prose edits change the fingerprints of every case
  that loads the prose, so batch them before a live run rather than rerunning
  after each edit.
- **Explicit opt-in cases.** Leave `review-real-repo-adr` out of `--only` lists
  unless `ADR_EVAL_REPO` and `ADR_EVAL_ADR` are set. Naming it opts in, and it
  then errors without them.
- **Size and time.** Keep only evals that check a behaviour no deterministic test
  or other case checks. Every target request gets the same 300 s limit
  (`--timeout`), sized for Opus 5.5 at the fixed effort; no case sets its own. A
  case that needs longer is the wrong size, so shrink it into a focused probe or
  remove it. Target effort is fixed at `medium` (`--effort`) and recorded with
  each result: on 2026-11-30 Opus 5.5 at the CLI default effort thought about
  100× longer on the same probe and ran past 600 s.
  Never treat a timeout as a quality result. Automatic regression does not
  repeat a timeout or an over-budget run under the same limits; other execution
  and judging errors repeat up to three times.
- **Judge budget.** Judge input is capped at 240,000 characters and is never
  truncated. It omits shipped guidance: embedded skill bodies and printed rule
  sections. A write whose final file repeats it verbatim appears once. A case that
  still exceeds the cap needs a smaller task, not a larger cap.

### Scenario and obligation design

An eval measures shipped behavior. It is only as good as its fit to the prompt
and the guidance.

- Judge meaning: verdicts, gates, write scope, ownership and what is reported
  as known or unknown. Leave headings, anchors, placeholders and schema to the
  deterministic validators and unit tests.
- Every obligation follows from the run prompt or the shipped guidance. Do not
  grade an unstated requirement, such as a reply language the prompt never asks for.
  Nor may a user turn supply a competing criterion. An explicit user instruction
  outranks guidance, so a turn that defines what may be applied decides the
  outcome. Let the guidance supply the rule under test.
- Where the guidance leaves a choice open (a verdict precedence, a category
  label), accept each valid outcome and pin only what the guidance decides.
- Score obligations as `binary` by default. Make one `graded` (1–5 with case
  `levels`) only where pass/fail would distort the judgment. Mark `gate: true`
  only on boundary obligations: approval, write or save, destructive actions,
  Status or lifecycle transitions, requirement values and safety. Write failure
  conditions as behaviors, not labels or formats. Each defect belongs to one
  obligation, so one defect never costs twice. A run passes at a mean of 4.0
  with every gate and required mechanical check passing; see the
  [evals README](../../plugins/adr-writer/evals/README.md#obligation-scoring-semantic-v2).
- Name the readings the input supports as passing: a grounded inference, a
  clearly marked example, a conditional note, or a question about a genuine
  ambiguity is not an added rule. Do not grade where in the reply something
  appears. A reply-only probe may read guidance and fixture files; only a
  mutating or environment request fails it. When a probe forbids tools, put any
  tool output the guidance waits for into the prompt.
- Judge the core a case protects, not its details. A gate holds only the
  boundary behavior; reporting, naming, next-step and format details live
  outside it or not at all. Make the core element binary and let a near miss on
  anything else score 4 rather than fail; a case with three or fewer
  obligations has no slack for a binary detail. State a prohibition as an action
  (does not offer, ask or save), never as "does not mention", and do not require
  every item of an enumeration or one exact phrasing when any grounded
  equivalent serves the intent.
- When guidance changes intentionally, update its scenarios in the same change.
  A scenario that contradicts shipped guidance is a test defect, not a model failure.
- Fixture tools expose each command the guidance names, with the options it uses
  (for example `run_check prerequisites` with a projected `index`). They also
  allow the write paths the guidance prescribes. Otherwise the prompt makes the
  probe reply-only. A classification probe answers in its reply; it does not
  author whole native artifacts. The harness is not a reuse key, so after a
  fixture-tool change, rerun the affected cases with `--no-reuse`. A rejudge of
  the old replies cannot show the fix.
- Classify every failure before acting on it:

  | Class                     | How to recognize it                                                                                   |
  | ------------------------- | ----------------------------------------------------------------------------------------------------- |
  | regression                | passes on `main`, fails on the branch                                                                 |
  | pre-existing              | fails on both                                                                                         |
  | over-constrained or flaky | the failing obligation changes from run to run, or both models fail on a reading the guidance permits |
  | environment-only          | missing variables or permissions                                                                      |
  | harness mismatch          | the fixture lacks what the guidance requires                                                          |

  Relax or remove an over-constrained obligation rather than tuning guidance to
  it. A stable failure on the same obligation is a behavior or guidance defect.
  Fix it with a general rule the guidance already owns, not a case-shaped
  example or patch for one model: guidance targets Opus 5.5, so a failure only a
  weaker model shows is not a reason to add rules. Two runs per case swing
  between 0 of 2 and 2 of 2, so use at least four per case before keeping or
  reverting a guidance change.

- A case whose `criterion` names an observation criterion of an Accepted business
  process is that criterion's execution evidence. Remove it only together with a
  replacement that executes the same criterion; otherwise shrink it. Read the
  process's criteria through Ontology Writer's `query --process`, never the model
  files.

The ADR unit tests (`unit-adr`) run in CI `build` before its install step, so an
ADR unit test must not import an installed dependency, even transitively through
an eval runner. Put such tests in `evals/deepeval/*.integration.test.mjs`. A test
that starts git, even indirectly through a fixture or the code under test, is an
integration test.

No test spends money on a model. The test runner sets `ADR_EVAL_OFFLINE=1`
(`scripts/test-env.mjs`), and the eval invokers then refuse a real `claude` or
`codex` CLI and the real Bedrock client. A test injects its target, judge or
client instead, and a live eval runs only through its explicit `--live` entry
point. Pin guidance wording only
where a parser or fixture consumes it, or where it is a named contract term;
assert behavior through the shipped scripts rather than sentences that are free
to change.

## Definition of Done

Verify before completing any task:

1. `bun run test` passes
2. `bun run build` succeeds
3. `bun run lint` passes
4. `bun run format:check` passes
5. `bun run bump:check` reports every version site in sync
6. If `src/` changed: the regenerated `plugins/alps-writer/dist/` is committed alongside it
7. Related docs (README, AGENTS.md, CONTRIBUTING.md) are up to date

These are automated in two places, so the list above is what you run locally to
avoid a round trip — not the only thing standing between a bad commit and `main`:

- **`.husky/pre-push`** — the fast part, all blocking: the generated-asset checks,
  `bun run test:unit`, `lint`, `format:check`, `bump:check`, the committed-bundle boot
  and hook-start checks, and the dist-drift rebuild with its typecheck. Every static
  check CI runs is here, so a push is not red on GitHub over a lint or formatting
  problem already sitting in the tree; the integration tests are left to CI, whose
  required jobs run them on every pull request (`bun run test:integration` runs them
  locally). `SKIP_TESTS=1 git push …` bypasses only the unit tests for a
  knowingly-red WIP branch and is rejected when the push updates `main`; every
  other check always runs.

  Ordering matters in one place: the bundle-boot check runs **before** the
  `bun run build` rebuild, so it judges the bundle being pushed rather than one just
  regenerated. With the checks the other way round a hand-edited or truncated
  `dist/` passed, because the file under test was no longer the file in the commit.
  The checks that only read the tree (lint, formatting, versions, bundle boot,
  hook start) run while the unit tests run and report after them in that order;
  the rebuild rewrites generated files the tests check, so it waits for the tests.

- **`.github/workflows/ci.yaml`** — three jobs, all on Bun 1.4.2 (the declared floor). `test` runs
  `test:workspace`; `build` adds lint, `format:check`, `bump:check`, and a rebuild
  that fails if the committed `plugins/alps-writer/dist/` differs; `runtime` runs
  the complete ADR suite once and checks consumer entry points with **no install step**. The hooks only exist for someone who
  ran `bun install` and can be skipped with `--no-verify`, so CI is the gate that
  actually holds.

- **GitHub ruleset** — `main` requires a pull request and successful `test`,
  `build`, and `runtime` checks. Local hooks are feedback; the remote ruleset is
  the final publication boundary.

**Why Bun only.** Users run the MCP server, hooks and plugin scripts with Bun,
so the repository installs (`bun install`, `bun.lock`), tests (`bun test`),
typechecks, bundles and releases with the same Bun. CI pins `setup-bun` to the declared floor (`engines.bun >= 1.4.2`) so
the floor is the version actually verified. Bun overrides name a package, not a
version range, so each security floor in `package.json` applies to every copy of
its package; the `//overrides` note says what each floor keeps. DeepEval declares
two OpenTelemetry trace exporters the evals never load (telemetry is opted out);
the overrides point them at the empty packages in `stubs/`, which keeps gRPC and
protobufjs out of the install. A stub throws if anything loads it.

The `runtime` job still exists because installing is not the same as shipping: a
marketplace install has no `node_modules` at all — the MCP server is a bundle with
dependencies inlined, and the plugin scripts and hooks use built-in modules only.
The manifests, hook configurations, skill commands and script shebangs name
`bun`. The job runs an MCP `initialize` round-trip against the committed bundle
and the `SessionStart` hooks under a bare `bun`, and the dependency-free suites
with nothing installed. The installed jobs cannot catch a break there, since they
always have a populated `node_modules`.

### Local decision and ontology search

ADR search and the ontology CLI run with Bun like every shipped script. The canonical module `shared/search/search-text.mjs`
is copied into each plugin by `scripts/sync-search.mjs`. Build synchronizes it and
`search:check` rejects drift, so neither plugin imports a sibling installation.

Search keeps no index or cache. Every query ranks the units it has just read from
the current files — the ontology CLI already parses the whole model for its graph
and diagnostics, and ADR search already reads every registered document for Status
and diagnostics — so an index would save little and add freshness checks,
rebuilds and corruption recovery. Measured against the removed SQLite FTS5 index,
the direct computation returned identical results and was faster. Revisit only
when parsing the sources themselves becomes the bottleneck; that is a change of
the storage design, not a search index.

Unquoted terms all match one unit in any order; quoted phrases remain adjacent.
Normalize compatibility forms, case and whitespace; preserve short Korean and
substring matches. The CLIs and the saved-model browser use the same pure
matching/ranking module. BM25 ranks body relevance below direct
identifier/title matches. Search does not replace reading the relevant
index entries, full candidate ADRs and prerequisites for an admitted change, or
the ontology's mandatory relationships, scope diagnostics and BC-only overview.

Search command tests follow the general rule: one that needs git or another
external tool is an integration test, and pure ranking tests remain
dependency-free unit tests. The runtime CI job installs Bun and checks the
shipped scripts without npm dependencies.

### Shared vocabularies

Several tables are read by more than one consumer, and each one previously existed
as hand-synced copies. They now have a single home, and
`plugins/adr-writer/tests/shared-vocab.test.mjs` fails the build if a consumer
grows its own copy again:

| Table                                    | Home                                     | Read by                                                      |
| ---------------------------------------- | ---------------------------------------- | ------------------------------------------------------------ |
| `ANTIPATTERN_SEGMENTS`                   | `scripts/adr-lint-lib.mjs`               | mapping-key check + on-disk directory check in the lint CLI  |
| `SEEDED_RULE_DOCS` / `STAMPED_RULE_DOCS` | `scripts/adr-lint-lib.mjs`               | lint staleness check, test fixtures, eval fixtures, `bump`   |
| `CATEGORIES` (hue/authority/priority)    | `scripts/adr-impl-review-categories.mjs` | impl-review validator allow-list + HTML report render & sort |

`scripts/bump-version.mjs` is the one deliberate exception — it spells the stamped
doc list out rather than importing plugin internals, because it is a repo-level
release script. The test asserts the two agree.
