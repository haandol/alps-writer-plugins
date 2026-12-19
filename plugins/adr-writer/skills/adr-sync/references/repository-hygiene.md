# ADR sync repository hygiene

Read this file completely in deep mode. Quick mode reads it only when
`.mapping.json` paths show stale `fN` naming, and then only detects and proposes.

Folder moves, category re-keys and source edits outside `docs/adr/` wait for the
user's approval; ADR body corrections and deterministic Status transitions do not.

## Category slice integrity

Category keys in `.mapping.json` should follow DDD domain (bounded context) ×
feature (vertical slice); `structure.md` "Common contexts and subdomains" has the
anti-pattern list, subdomain classification and cross-cutting conditions.

- **Category keys** — a technical-layer segment from `structure.md` "Anti-pattern
  categories" (`frontend`, `api`, `db`, …) in either segment (`identity/api`) is
  drift; propose domain and feature units.
- **Slice extractability** — each ADR's Decision should cover one feature's leaf
  slice, UI → API → Data; propose merging one feature's decisions scattered across
  categories such as `auth-ui` and `auth-api`.
- **Context coherence (advisory)** — a feature under a context that does not own
  its language is `[Context mismatch] <category> — the feature diverges from its
context's domain language. Consider moving it to the right context` in
  `Suggestions`. Domain boundaries are the user's call, so folders stay put.
- **subdomainType (advisory)** — show it as a grouping when present; its absence is
  not drift.

Record anti-pattern keys and slice dispersion under `Fixed` or `Contradictions
Resolved`. A renamed or merged key repoints every `dependsOn` reference in the same
change, drops an edge the merge absorbed, and leaves no dangling reference.

## Category bloat

A feature sub-folder, or a context without sub-folders, that reaches 15 ADRs gets
the inspect-and-propose procedure in `structure.md` "When a context grows —
splitting into feature sub-folders"; sub-folders each under 15 need no split.
Record `[Sub-folder split recommended] <category> holds <n> ADRs — candidate
sub-features: ...` in `Suggestions` and leave the split to the user, noting that
rollup comes first when evolution-chain signals also appear.

## Canonical stale Feature-ID naming

Old `/feature-to-adr` output may carry `fN` in a folder or filename, such as
`docs/adr/f1/0001-f1-email-signup.md`; the Feature ID now appears in no filename,
folder or mapping key. Detect it and propose the canonical path; move only after
confirmation.

1. **Filename prefix** (`NNNN-fN-title.md` → `NNNN-title.md`) — remove only the
   `fN-` fragment, keeping category and folder. `NNNN` is unchanged, so this is not
   renumbering. Update the mapping path and Related links; propose all
   filename-only cleanups as one batch.
2. **Folder or category key** (`docs/adr/f1/...`) — from the ADR titles, one-line
   Decisions and the mapping's `feature`, offer a kebab-case key such as `login` or
   `identity/login` and let the user choose two-segment domain grouping. Sync does
   not invent domain boundaries.

A move never nests or silently merges: an existing destination directory or key is
a merge-or-rename question. Prefer `git mv` (ask before a plain move when it fails),
drop `fN-` filename prefixes in the same change, re-key `.mapping.json`, every
`dependsOn` and ADR path, and re-run the integrity check.

Show one table of old path → new path, the key change and every `dependsOn` update,
and get approval once. If declined, change nothing and record `[Feature-ID naming]
<category> — old fN naming. Canonicalization deferred`; record completed cleanup as
`[Naming] <old path> → <new path>`.

## Cross-ADR contradictions

Follow the Related links and the `dependsOn` edges in both directions of each
corrected ADR (cross-context ADRs are not linked) and look for:

- conflicting thresholds, error codes or flow rules;
- an `Accepted` dependent whose authoritative `.mapping.json` prerequisite is still `Proposed`, or holds only `Backlog` ADRs (the resolution is scheduling and implementing the prerequisite, not removing the link);
- a prerequisite implied by a Related link or Decision but absent from `dependsOn`,
  recorded as `[dependsOn missing] <category> — Related implies prerequisite <X>
but it is absent from dependsOn` rather than added, since the edge may be
  ambiguous;
- a superseding ADR that misses a decision of the one it supersedes;
- stale cross-references after category migration.

Resolve known later semantic changes with the shared decision reconciliation
reference and record them under `Contradictions Resolved`; unresolved intent,
chronology and dependencies go to the single question report.

## Companion documents and invariants

Check what an ADR depends on outside itself: schema documents such as
`docs/tables/**` and their bidirectional Related links when entity relationships
changed; companion documents such as `*-data-flow.md` against the code; and
`decision-log.md`, taking the harness's `decision-log-link-broken` result and then
confirming current-ADR links resolve, prose carries no old ADR number or PRD
citation, and the log does not duplicate current state or implementation
constants.

Code → ADR and ADR → PRD back-references are removed, not corrected. Run the bundled
checker instead of recreating its greps:

```bash
bash ${CLAUDE_PLUGIN_ROOT}/scripts/adr-invariants.sh
```

It reports code → ADR and ADR → PRD references with exact `file:line` locations;
record them under `Fixed`.
Removing a code → ADR reference edits source, so summarize the targets and get
approval once; in quick mode or without approval, leave source unchanged and
record `[Code→ADR ref] <file:line> — ADR back-reference in code. Removal target
(approval required)`.

## Mapping and index hygiene

ADRs register by their files and carry their own Status and `Summary:` lines;
`.mapping.json` holds category metadata. The structural harness checks entries,
folders, Status, summaries and the `dependsOn` graph. Reflect key renames and merges made in this sync; ambiguous
dependencies or cycles go under `Contradictions Resolved` or `Suggestions` for a
ruling.
