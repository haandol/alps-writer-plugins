# Requested number cleanup

Renumbering closes number gaps at the cost of moved paths, so it happens only at
the user's request and only for the paths they approve. **Existing numbers and
gaps are kept by default.** A `numbering-gap` warning is advisory, and a user who
already chose to keep gaps is not asked again.

For a number-cleanup request:

- **The request names exact old → new paths**: that request approves those
  paths, so move only them without asking again. Show the external-link impact
  and the old → new table in the same response before moving, and keep the table
  in the completion report.
- **The request names no paths**: present every old → new path and its
  external-link impact first, then move only the paths the user approves.

**Default when the user does not respond or the answer is unclear: leave the gap.**
Generic rollup approval that omits these paths does not authorize renumbering,
named paths authorize no other move, and silence approves no other destructive
action.

Keep relative order within the approved leaf category, include independent ADRs
affected by a rename in the explicit scope, and leave categories outside this
rollup untouched. Use a safe move mechanism such as `git mv` for tracked files,
and update each title number, index entry, Related link and decision-log
current-ADR link together. Detect occupied destinations and source changes
before applying, and plan collision-free moves (temporary names within the
approved scope if needed) rather than overwriting a file to get consecutive
numbers. Include every old → new path in step 10.

## External impact

Step 8 corrects references inside the repository, but URLs in PRs, issues, wikis
and bookmarks that pointed at an old path (`docs/adr/<cat>/0004-...md`) return
404 afterwards — GitHub gives no redirect for a rename. That is why the
"old path → new path" table appears before any move and again in the step 10
completion report. A rename can also affect line attribution; choose history
tools that recover the original decision changes (`git log --follow` and
`git show` are examples).
