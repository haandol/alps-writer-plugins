# Rollup references and history

Step numbers refer to the [parent workflow](../SKILL.md). This module prepares
the removals, index and citation updates, and source-grounded decision-log
entries for one candidate; step 10 applies them.

### 6. Plan removal of the rest of the chain

List the higher-numbered chain members to remove rather than leaving Deprecated
stubs, and keep them untouched during preparation; the approved apply writes the
step 9 log before deleting any of them. Deletion is per group — an ADR for a
different logical decision stays, even in the same category — and the resulting
number gaps stay unless step 7 was requested.

### 7. Optional number cleanup (on user request)

Numbers and gaps are kept by default; warnings do not request renumbering. For an explicit number-cleanup request, read
`${CLAUDE_PLUGIN_ROOT}/skills/adr-rollup/references/renumbering.md` before
preparing moves; it owns which paths a request approves.

### 8. Prepare mapping and cross-reference updates

Align every reference in one pass against the **final numbers** after step 7. The
ADR index is derived from the files, so deleting and renumbering ADRs edits no
index record:

- Update the survivor's `Summary:` line and Status to the current decision. A legacy `.mapping.json` that still lists `adrs` drops the deleted records and repoints renumbered paths in the same change (or is migrated first with `adr-index.mjs migrate`).
- Repoint Related and body links that reference a deleted or renumbered ADR: a removed chain member points to its survivor; a renamed independent decision points to its own new path.
- Locate the affected citations in the original repository before repointing,
  including same-folder relative links (`./NNNN-title.md`) from independent ADRs
  and the decision log, and list each citing file as an overwrite in the step 10
  plan. The bundled locator resolves relative links against the citing file:

  ```bash
  ${CLAUDE_PLUGIN_ROOT}/scripts/adr-invariants.sh --rollup-only \
    --removed "<cat>/<deleted-NNNN> ..." \
    --renumbered "<cat>/<old-NNNN>:<cat>/<new-NNNN> ..."
  ```

  Keep its pre-write results and refresh them if the originals change. Its
  number-token matches are not final validation. The required outcome is zero broken ADR
  body, Related or decision-log links (`adr-structure-lint`) and no remaining
  deleted/old full-filename citations.

### 9. Prepare and verify the major history → decision-log.md

Prepare the category's `decision-log.md` candidate from the original chain
passages retained in step 3 and verify it against them now. During apply, the validated log is written before chain members are
deleted, and its links are checked again once final paths exist.

**Ground history in original evidence.** Support each `What`, `Why` and `What is now void` claim with the original chain ADRs, an existing decision log, or verified Git history. An unchanged rule is preserved, not newly adopted or invalidated, and a rejected or hypothetical alternative — including one raised during consolidation — is not a previously adopted policy. Paraphrase recorded reasons without adding causes or assumptions; where evidence is missing, keep the supported transition, report the gap and omit the unsupported optional field. Check the final log against the original sources, not the rewritten ADR.

Record only major transitions (`authoring-rules.md` "What to log — minor vs major"), including the old direction a `Superseded` member replaced, in the `decision-log.template.md` format: one entry per transition, dated when it actually happened if known (the old ADR's `Date:`, its Status transition date, the git log), otherwise today.

Each entry links the survivor's **final path** through its single `current ADR`
link; old ADR numbers stay out of the prose. Without a log, copy
`docs/adr/decision-log.template.md` (or
`${CLAUDE_PLUGIN_ROOT}/templates/adr/decision-log.template.md`) to the category
folder as `decision-log.md`; otherwise add the entry at the top (newest first).
