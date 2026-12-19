# ADR draft and index

Step numbers refer to the [parent workflow](../SKILL.md).

These steps produce a candidate ADR body (and, for a new category, its
metadata entry) in a disposable draft tree that step 6 verifies and step 7 applies. Nothing under the
repository's `docs/adr/` changes here.

### 3. Draft the ADR

From the repository root run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-draft.mjs init --category <key> --slug <kebab-title> [--related <path>]... --json`.
It copies `docs/adr/` and each `--related` document into an ignored `<run>/draft`,
records the save baseline and prints the next ADR path. Keep new or changed ADR
bodies and supporting candidates in that tree at their intended final paths. When the host supplies its own draft workspace or the command
cannot run, prepare the same tree by hand per
[review artifact storage](../../report-writer/references/review-artifacts.md), with
independent copies rather than links.

Follow the rules printed with the `rule-sections.mjs` author sets, inside diagrams too; `reader-first-writing.md` shapes the prose. The points below are where drafts most often go wrong.

**Layout and Status**

- Place the candidate at the path `init` printed (`<draft-root>/docs/adr/<category>/NNNN-kebab-title.md`; create the folder in the draft tree if absent).
- Fill `Date:` at the top with the authoring date (`YYYY-MM-DD`), and below it a `Summary:` line: one sentence stating the decision. The ADR registers by its file, so this line and `## Status` are its whole index entry.
- **`Backlog`** (only on the user's explicit deferral; `concepts.md` "Backlog — recorded but not scheduled"): the draft still passes the admission gate, the decision identity check and every authoring rule, and answers a question no non-retired ADR owns (a deferred change to an existing ADR's decision is not a Backlog ADR). Before drafting, search the source directories for an implementation of its contract: if any part is already implemented, do not save it as `Backlog` — say why, and offer to record it as `Proposed` for the completion review, or to defer it once that code is removed. A new ADR another workflow delegates (`/feature-to-adr`, `/adr-import`, ontology change propagation) is saved `Proposed`; when the user asked to defer it, say after the save that it was saved `Proposed` and that they can request the deferral now.
- Body structure follows README's `## ADR template`.

**Content**

- Write the requirement values and rules from step 2 verbatim, with number and basis, into the `Decision`'s `### Requirement contract`, in the groups the template names; every value that passed the requirement gate stays, one independently reviewable obligation per row with its observable evidence. A value list that repeats per item goes to a data document in the draft tree's category folder (`authoring-rules.md` "Data documents").
- Describe the Decision as a vertical slice, user action → API → data change, in one paragraph or a diagram; one feature's UI/API/Data decisions belong together rather than in per-layer ADRs.

### 4. Prepare the category metadata

An ADR registers by existing in its category folder, so a new ADR in an existing category edits no index file. Edit `<draft-root>/docs/adr/.mapping.json` (schema: `${CLAUDE_PLUGIN_ROOT}/templates/adr/mapping.schema.json`) only when the category is new or its metadata changes, starting from the existing mapping or the empty skeleton; preserve unrelated entries. It stores no ADR list, no ADR↔code paths and no PRD reference.

```json
{
  "categories": {
    "<category>": {
      "feature": "<the ADR title, or one line representing the category>",
      "subdomainType": "<core|supporting|generic — only when step 2 item 6 was asked and answered>",
      "dependsOn": ["<prerequisite category key>"],
      "tableDocs": ["<if there was a DB change and you updated docs/tables/, schema.prisma, etc.>"]
    }
  }
}
```

- **`dependsOn`** records the prerequisite category keys from step 2 item 5 for `/adr-impl`'s prerequisite gate. Record "none" as `[]` ("checked, no dependencies"); an omitted field makes `/adr-impl` warn that dependencies are undeclared. Reuse dependencies supplied by `/feature-to-adr`.
- A legacy index that still lists `adrs` keeps working; do not add records to it. `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-index.mjs migrate` converts it when the user asks.

### 5. Check the candidate index

The candidate's `Summary:` line and Status are its whole index entry, plus a metadata entry when the category is new; the README holds no ADR list and stays untouched. Confirm the `Summary:` line compresses the Decision.
