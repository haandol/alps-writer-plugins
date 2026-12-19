# Approved ontology change unit

Read this module completely after validating and classifying the draft or
direct edit, before preparing downstream revisions and the approval summary.
No caller bypasses this approval or the cascade.

## Prepare the downstream changes

When the impact report lists affected ADRs, confirm that adr-writer's `/adr-new`
and `/adr-impl` are available. If adr-writer is not installed, stop before the
approval summary: say that this change needs adr-writer, name the affected ADRs
and write nothing. A change that affects no ADR continues without it.

- **Affected ADRs.** Read the ADRs of the directly affected features and of the
  features realizing steps of processes that become `Proposed`. Draft each
  needed edit-in-place change in the same disposable space using adr-writer's
  `/adr-new` draft rules: compliance contracts at feature resolution, changed contracts,
  pending rows where a meaning awaits another approval. Never weaken or delete a
  contract or feature automatically; a deletion candidate keeps its current
  contract until the user confirms it. `affectedAdrs` lists the ADR files of the
  affected features, and the base hash binds them; `affectedAdrReasons` gives each
  file's reasons (`direct`, `proposed-process`, `relinked`). Leave an affected ADR
  unrevised only when its current contract already holds the changed business
  meaning, and record that reason; it keeps its content and Status. `affectedAdrs` never lists a `Backlog` ADR; a
  feature whose non-retired ADRs are all `Backlog` has no current decision:
  report it, revise or create no ADR for the question its Backlog ADR owns, and
  leave it to the user's scheduling.
- **Unrealized system steps.** For every system step without a realizing feature,
  new ones included, apply the ADR admission gate and the decision identity check
  and present an existing-ADR update or a new ADR candidate, or the reason there
  is none. When a `Backlog` ADR owns the step's question, that is the reason:
  name it and leave it to the user's scheduling.
- **New realizing ADR.** Prepare the exact Proposed ADR body in a disposable
  `<run>/adr-drafts/` directory with the same category and filename as its
  destination under the ADR root (the file registers the ADR), and put its
  category's step links in the proposed index. Pass both `--mapping <draft mapping> --adr-drafts <run>/adr-drafts`
  to `impact` (which binds their text and reports `newAdrs`) and `apply`, which
  publishes the model, links and new ADRs in one change unit and refuses to
  replace an existing ADR. A new ADR is saved `Proposed` even when the user asks
  to defer it; after the save, tell them they can request the deferral now.
- **Index links.** Prepare the `.mapping.json` change: every `linkChanges`
  entry — a link to a removed step or to a step of a retiring process — removed
  or moved, links of new realizing features added.
- **Glossary.** When the model would define — or, after a direct edit of either
  document, already defines — a business concept or context term the glossary
  also defines, propose removing that entry as part of the same decision. The
  summary's `glossaryCleanup` covers only the layouts the glossary reader
  recognizes in the root glossary, so also read `docs/adr/glossary.md` yourself
  for the concepts and contexts the change saves or the model owns, and edit a
  context's own `docs/adr/<context>/glossary.md` in the same change unit. For a
  heading that only organizes other terms, or a facet line or table row of
  another term's entry, propose rewording that label instead of removing it. If
  the meanings differ, ask which meaning stays; without the user's choice,
  neither delete the entry nor save the concept. If the user declines the
  cleanup, do not save that concept or the relations using it, and report the
  remaining scope. A `glossaryCleanup` item marked `possible` is the term's name in a
  table column that may hold other content: ask in the same decision whether that
  cell defines the term; if it does, clean it up as an entry, otherwise leave it
  without stopping the save.
- **Change log.** For each major change the impact report lists as a candidate —
  and you confirm changes meaning — write one line with its reason.

## One approval summary

Present one summary in the conversation, not as a report, unless the user asks
for one. Show: the model's semantic diff in business language; the
affected features found through the index; the index-link changes; the processes
that become `Proposed`; for each affected ADR whether it is revised and why, and
for each revised ADR the semantic diff of the sections it changes and its
regeneration checklist (group the unrevised ones by reason, one line each); new
realizing candidates; the glossary cleanup decision; change-log lines; and any
Turtle comments the rewrite drops. Approving it approves exactly the shown
ontology change and ADR revisions; do not ask again for the same revision in
`/adr-impl`. Elements, relations, values, conditions and open scope that the
request or another path already confirmed are given, not asked again; when the
model a confirmation relied on changed, re-present only the changed range. Ask
only about what remains unresolved.

Before the single closing approval question, say in a line or two what approval
starts: a save bound to this comparison's base hash, which reruns the comparison
if anything changed since; each revised ADR saved in place as `Proposed` and
implemented through `/adr-impl` in prerequisite order; then `/ontology-align`.
The process stays `Proposed` until its real criteria pass.

## Apply the approved change unit

```bash
bun ${CLAUDE_PLUGIN_ROOT}/scripts/ontology.mjs apply --draft <draft> \
  --base-hash <hash from impact> [--same-meaning <id>=<property>]... \
  [--mapping <draft mapping>] [--adr-drafts <new ADR drafts>] [--glossary <draft glossary>] \
  [--log "<id>: <change> — <reason>"]... [--allow-comment-removal]
```

A direct-edit sync uses its prepared
`apply --base <ref> [--also-base <commit>]... [--process <id>] --base-hash <hash>` command instead;
that mode never rewrites the model. Keep the selected comparison mode and scope.

Run `impact` for the summary with the drafted `--mapping` and `--glossary`, and
pass `apply` the base hash of that run with exactly its `--mapping`,
`--glossary` and `--same-meaning`; the hash binds those drafts and the ADRs of
every feature whose links they change. `apply` checks the whole unit before the
first write, sets every process whose composition changed to `Proposed`, and if
a write fails restores every file it touched; if another writer edited a
published file, the failure names the file it preserved — inspect it before
retrying.

When the pre-publication recheck refuses because the bound state changed after the summary — the model,
index, glossary, change log, draft, an affected ADR or the confirmations —
nothing was written: compare each affected ADR with the version the draft
started from, keep the user's newer edit, rerun `impact`, and re-present only
the changed range. For any other refusal, fix what it reports, rerun `impact`
and re-present anything the fix changes. Then save the approved ADR revisions
in place; each revised ADR is `Proposed` through
`bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-status-transition.mjs`, given the selected
current index with `--index FILE`, or `--adr-dir DIR` for a conventional
`.mapping.json` (default `ALPS_ADR_MAPPING`), not the `--mapping` draft input.
A renewed `Accepted` date becomes the comparison baseline once the saved unit is
committed; ask the user to commit it before the next ontology sync. `apply`
refuses while the working tree holds a lifecycle edit made by hand or a
retirement it did not approve: commit an earlier approved unit first, or run
`/ontology-sync` to report the edit. It also refuses while HEAD's model cannot be
read; make it readable as the refusal says first.

## Cascade and report

Carry the complete set of processes from the approved change summary into
the implementation handoff as temporary task context, and account for each
one, including a sibling whose own feature finished earlier, with its actual
outcome or concrete outstanding blocker. A deferred cross-process hand-off in
one review does not discharge the other process's own alignment review.

- Run adr-writer's `/adr-impl` for the revised ADRs in prerequisite order. No revised ADR is
  reported complete before its prerequisites. An unrevised affected ADR keeps its
  Status and is not re-implemented.
- When the last revised ADR becomes `Accepted` — or right after `apply` when no
  ADR was revised — run `/ontology-align` for each process that became
  `Proposed`.
- When implementation or the alignment review fails part way, the process stays
  `Proposed`; report the completed and the remaining features separately, never
  as a full success.
- If the user rejects the summary, write nothing.

Never store approval state, comparison baselines or review results as a record;
they come again from the repository history and the current documents.
