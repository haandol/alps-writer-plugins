# Rollup approval and apply

Step numbers refer to the [parent workflow](../SKILL.md).

### 10. User confirmation before any destructive change

Present this plan with the remaining intent/conflict questions in the same
`decision-questions.md` batch. It lists every file the changeset would
overwrite, delete, move or repoint; a file missing from the plan is outside the
approval, and a general rollup request approves no unshown path. Reuse explicit
approval already covering these exact contracts and paths, and apply only the
approved categories and paths. Only a reply that approves the shown plan or its
decision ID authorizes it. A reply that likes the plan but leaves the decision to
you, hedges, or answers something else authorizes nothing: write nothing,
restate the exact paths and ask once for explicit approval.

```
## ADR Roll-up plan — nothing has been changed yet

### <category>

- Survivor: NNNN-<name>.md (← absorbs the <same logical decision> chain: 0001, 0002, 0003)
- Core decision: <1-2 sentences, based on the adopted contract and its sources>
- Code alignment: <contracts checked, drift held for resolution, and implementation details removed>
- Removed content: <replaced or retired contracts with evidence, and residual ownership checks>
- Overwrite: <every file to rewrite — the survivor, docs/adr/.mapping.json, the category decision-log.md, and each in-category file whose citation is repointed>
- Delete: <every absorbed ADR file to remove> (omit if nothing is deleted)
- Move old → new: <each renamed path — e.g. 0004→0002, 0005→0003> (omit when numbers are kept)
- Repoint (external-to-category): <each file outside the category whose links change, with its old → new target> (omit if none)
- External link impact: <old paths that stop resolving outside the repository> (omit when no path moves)
- Decision-log entries: <how many major transitions will be harvested, with a summary> (omit if nothing is harvested)

### ADRs in the same category left unconsolidated

- 0002-<independent decision A>.md, 0003-<independent decision B>.md, ...
  (independent decisions and their paths remain unchanged unless their exact renames were requested and approved)

### Code re-alignment needed (a gray-zone decision contradicts the code)

- [Code re-alignment needed] <category> — the consolidated ADR's <decision> diverges from the code. Needs a user ruling: "an intended decision change (update the ADR first)" or "a code violation (correct the code)". (Omit this section if there are none)

### Next step (consolidated ADRs that stay Proposed)

- Part of the consolidated ADR lacks code or a verified completion review, so it stays `Proposed` → `/adr-impl <category>` promotes it once the tests and final implementation review pass. (Omit this section if every included decision preserves an existing Accepted state)

### No chain (categories left alone)

- billing, notifications, ...
```

Immediately before applying, compare the sources and destinations of every
planned file with the preparation baseline; hashes or copies in the ignored
per-run directory are disposable checks, not an approval registry. If a source
changed or a destination became occupied, stop that change and refresh the
candidate in the same reply: keep the new contents (a contract added meanwhile
stays in the survivor; do not ask whether to keep it) and ask once for approval
of the refreshed exact changeset. Approval holds only for an unchanged contract
and exact changeset. A shared
mapping or log change can touch several groups, so reconcile from the current
file and leave unrelated entries and other work in place.

Apply with the recorded pre-write citation targets: persist the validated major
history before overwriting or deleting its original source, including the
survivor, then apply the survivor, removals, renames, mapping and link updates in
a safe order. If a step fails, keep the remaining sources, report the exact
partial state, and repair within the approved scope after inspecting what
actually applied, never by blindly replaying deletions, renames or log additions. Finish with structure/link validation and a check for obsolete full
filenames; pre-write number-token matches do not prove stale references after
renumbering, and a failed locator or validator is unverified work, not a clean
result.

Report against the plan's lists: what was applied, what failed with its actual
partial state, and what was held or still awaits approval.
