# Refresh the seeded rule documents

Use this module when the deterministic harness reports that the repository's
seeded rule documents (`README.md`, `concepts.md`, `authoring-rules.md`,
`structure.md` under `docs/adr/`) lag the installed plugin. `/adr-review` runs it
before a sweep and `/adr-new` before writing a new ADR. The goal is a repository
whose rules match the plugin without losing the project's own edits. It touches
only those documents — never an ADR body, `.mapping.json`, a `decision-log.md`, a
glossary or code — and only after the user approves.

## Why it is a question, not a silent copy

The seeded documents are copied once, with the repository's first ADR, and every
reviewer treats the repository's copy as the source of truth. Without a refresh,
rules added upstream quietly stop existing for that repository: the axis does not
fail, it goes unjudged. A project may also have **hand-edited** its rules on
purpose (a translation, a tightened rule, a house convention), and an overwrite
would lose that silently. So show what differs, carry intentional edits forward,
and ask once.

## Procedure

- **Layout — `README.md` is the index, `concepts.md` is the working model.** 0.5.0 moved the abstraction ladder, the gray zone, the dependency model, and Status transitions from `README.md` into `concepts.md`, leaving `README.md` with what an ADR is, the template, and where the index lives. If a current check is not already at hand, run `bun "${CLAUDE_PLUGIN_ROOT}/scripts/adr-structure-lint.mjs" --adr-dir docs/adr --documents-only` from the repository root (it checks the existing baseline, not a future draft), then act on the layout warning:
  - **`rules-doc-layout-legacy`** (`README.md` with no `concepts.md`) — offer to seed `concepts.md` from `${CLAUDE_PLUGIN_ROOT}/templates/adr/` and cut the moved sections from `README.md`, diffing first so hand-edits in those sections move into the new `concepts.md`. If declined, continue: every skill and agent falls back to reading those sections from `README.md`.
  - **`rules-doc-layout-duplicated`** (both exist, but `README.md` still holds sections `concepts.md` owns) — worse than unmigrated, because two copies can drift and no reader can tell which is stale. Confirm `concepts.md` carries any edits made in the `README.md` copy, then offer to delete those sections from `README.md`.
  - Both are warnings: a lagging layout does not make an ADR wrong.
- **Version lag — offer to refresh.** Each seeded doc carries an `<!-- adr-writer:rules-version X.Y.Z -->` stamp; the harness reports `rules-doc-stale` (or `rules-doc-unstamped` for a copy predating the stamp). Run `bun "${CLAUDE_PLUGIN_ROOT}/scripts/rules-doc-diff.mjs" --adr-dir docs/adr` (add `--doc <name>` per lagging doc): it prints only the differing lines per section, the template-only sections (rules the copy lacks) and the repository-only sections (house rules, or rules the template dropped). Tell the user which docs lag, from which version to which, which rules the lag costs, and what a refresh would drop, then ask before overwriting. Carry intentional hand edits into the new copy and keep the template's stamp line. If declined, continue with the existing docs and say the lagging rules stay unjudged.

After an approved refresh, rerun the harness so later steps read the refreshed
rules. A refresh changes no ADR: an existing ADR the new rules now flag is a
review finding, fixed only through an approved ADR change.
