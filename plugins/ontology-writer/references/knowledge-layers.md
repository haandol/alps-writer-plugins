# Construct ontology knowledge in layers

Layer the knowledge while authoring the ontology. The small upper layer contains
bounded contexts only: each BC's responsibility, its core business logic at BC
resolution, and its collaborations with other BCs. Author these facts from the
evidence and the user's decisions; do not manufacture them at query time.

The lower layer holds the business knowledge inside those BCs: processes, steps,
actors, events, policies, concepts, cross-step rules and observation criteria,
connected to their BC by `inContext`; a process can cross BCs. Do not turn ADR
folders into business containers or redefine a BC from its current
implementation inventory.

## Author the upper knowledge

- Keep the BC's responsibility in `definition`. Put its principal business
  inputs, decisions and outcomes in `coreLogic`, as one concise business
  explanation. Preserve the reasons and conditions that distinguish its work;
  do not copy every internal step, policy, number or implementation detail.
- Record `collaboratesWith` once between distinct BCs when the business
  connects them; it is read from both ends and asserts no direction, cause or
  implementation prerequisite. Internal events, policies, sequence and rules
  explain the particular connection.
- Then open each relevant BC into its internal workflow knowledge, keeping the
  whole-scope EventStorming map as discovery evidence.
- For a broad build, follow one workflow from its start to an observable
  outcome across the participating BCs. Carry its context and hand-off IDs,
  unresolved questions and source locations in the disposable candidates.
  Revisit the affected boundary if an exception changes who owns a rule.
  After an approved save, start the next workflow from the saved model;
  reopen working evidence only for the facts still in question. Report the
  covered workflow and remaining scope through the existing review and approval.
- Unknown upper knowledge remains a candidate or a question; never promote a
  generated summary or an inferred collaboration to a fact.

The layers are logical, in one Turtle graph; file layout does not own the
hierarchy.

## Validate construction

Use `validate --require-layers` for a model being constructed or presented as
layer-complete, adding `--layer-context <id>` for each BC of a scoped extension;
the same flags work with `impact` and `apply`. Structural success cannot
establish that the core logic captures the business, so review its meaning and
resolution too. Without construction flags, legacy gaps are warnings; new BCs
must satisfy the layer checks on save. Do not fill legacy knowledge
automatically or claim that a partially layered model is complete.

## Retrieve at the needed resolution

During development, ask which business responsibility or constraint the change
needs to understand, then start at the smallest known scope; do not visit every
layer or query kind merely to follow a sequence.

| What is already known                      | Starting query                                                                                                                                 | Expand when needed                                                                                   |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| The business boundary is unknown           | `query --overview`; business wording can narrow candidates with `--search`                                                                     | Select a BC by its authored responsibility and explicit identity                                     |
| The relevant BC is known                   | `query --context <id> --search <wording>`                                                                                                      | Follow matching process/step ids and relevant boundary links                                         |
| A process, step, concept or event is known | `query --process <id>`, `--step <id>`, `--concept <id>` or `--event <id>`                                                                      | Open another process or BC only for a relevant hand-off, rule, shared concept or unresolved question |
| The feature/ADR category is known          | Inspect its declared `realizes` links; query the affected step when known, or use `query --category <key>` for feature-wide or uncertain scope | Keep every changed step's business context covered; handle missing, empty or broken links explicitly |

Run them as `bun ${CLAUDE_PLUGIN_ROOT}/scripts/ontology.mjs query …`. Do not
infer a BC from the category folder or a similar name.

`--search`, `--limit` and `--offset` apply to overview/context navigation, not
detailed queries. Follow returned `next` parameters only while further results
are needed, retaining the search, model and current index selection (`--index FILE`
or a custom `--adr-dir`). Check the result's scope, remaining counts and
diagnostics before relying on it. If detail is too broad, choose a justified
smaller target instead of cutting off its output. Navigation pages are not
complete contract evidence: inspect relevant detail and realizing ADRs,
including cross-BC effects the change depends on.

Whole-model text search (`query --overview --search <text>`) returns BC candidates
only, even when the match is in an internal event or rule; open the returned BC
search to inspect it. Empty search results are not evidence of absent business
rules.

Stop ontology exploration when the business question driving the change,
relevant responsibilities and dependencies, and the owning ADRs are identified.
Report unresolved scope rather than treating it as absent. Read the owning ADRs'
full contracts and find the implementation from them. Selective
ontology retrieval does not replace required ADR admission reads, prerequisite
checks or implementation/review coverage.

Reuse already checked context within the same active change while its source
assumptions hold; refresh affected queries when relevant model facts,
realization links, ADR contracts or Status, or the requested business scope
change. Query results and working selections remain ephemeral, not a persisted
summary or approval registry.
