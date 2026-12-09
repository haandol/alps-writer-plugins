# ADR draft and index

Step numbers refer to the [parent workflow](../SKILL.md). Read this module only
when that workflow selects it.

These steps produce a candidate ADR body and mapping record in a disposable
draft tree that step 6 verifies and step 7 applies. Nothing under the
repository's `docs/adr/` changes here.

### 3. Draft the ADR

From the repository root run `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-draft.mjs init --category <key> --slug <kebab-title> [--related <path>]... --json`.
It allocates a unique ignored run directory under `.adr-review/`, copies the existing
`docs/adr/` tree (mapping, rule documents and prerequisite ADRs) and each `--related`
document needed to resolve Related links into `<run>/draft` as independent copies,
records the baseline the save is checked against, and prints the next ADR number and
path. Keep new or changed ADR bodies and supporting candidates in that tree at their
intended final paths. It is disposable validation input, not a second authority or
approval registry. When the host supplies its own draft workspace or the command
cannot run, prepare the same tree by hand per
[review artifact storage](../../report-writer/references/review-artifacts.md), with
independent copies rather than links.

Follow the rules printed with the `rule-sections.mjs` author sets — the repository's `concepts.md`, `authoring-rules.md`, `structure.md` and `README.md` "ADR template" sections, or the templates where it says so; they apply inside diagrams too, and `reader-first-writing.md` shapes the prose. The points below are where drafts most often go wrong.

**Layout and Status**

- Place the candidate in `<draft-root>/docs/adr/<category>/` (create it in the draft tree if absent; flat-structure projects use `<draft-root>/docs/adr/`). Use the number `init` printed — the highest in the category plus one, gaps kept, `0001` for a new category — in the canonical filename `NNNN-kebab-title.md`. Keep ALPS Feature IDs out of the filename (no `0001-f1-...`): they are stored nowhere, and `/adr-impl` matches targets by category key.
- Fill `Date:` at the top with the authoring date (`YYYY-MM-DD`). It is separate from a Status transition date (`Accepted (YYYY-MM-DD)`); a `Proposed` or `Backlog` Status line carries no date.
- Status starts as `Proposed`. `/adr-impl` switches it to `Accepted` after implementation, tests and the final implementation review pass (`concepts.md` "Automatic transition rules"), so promotion is not a question for the user.
- **Start as `Backlog` only when the user explicitly asked** to record the decision without making it a development target yet (`concepts.md` "Backlog — recorded but not scheduled"). Never suggest or infer it. The draft still passes the admission gate, the decision identity check and every authoring rule, and answers a question no non-retired ADR owns (a deferred change to an existing ADR's decision is not a Backlog ADR). Before drafting, search the source directories for an implementation of its contract: if any part is already implemented, do not save it as `Backlog` — say why, and offer to record it as `Proposed` for the completion review, or to defer it once that code is removed. Skip the business-context query and `realizes` links for it: the business model never reads a Backlog ADR, and scheduling runs that check. A new ADR another workflow delegates (`/feature-to-adr`, `/adr-import`, ontology change propagation) is saved `Proposed`; when the user asked to defer it, say after the save that it was saved `Proposed` and that they can request the deferral now.
- Body structure follows README's `## ADR template`. `adr-structure-lint` requires Status, Purpose, Decision and Consequences and warns when Drivers or alternatives are absent.

**Content**

- Write the requirement values and rules from step 2 verbatim, with number and basis, into the `Decision`'s `### Requirement contract`, in the groups the template names; every value that passed the requirement gate stays, one independently reviewable obligation per row with its observable evidence. A value list that repeats per item goes to a data document in the draft tree's category folder (`authoring-rules.md` "Data documents").
- Run the regeneration test once on the finished draft. If a contract or observable result is missing, ask the user now; step 6's R19 checks the same thing.
- Describe the Decision as a vertical slice, user action → API → data change, in one paragraph or a diagram; one feature's UI/API/Data decisions belong together rather than in per-layer ADRs.

### 4. Prepare the mapping candidate

Edit only `<draft-root>/docs/adr/.mapping.json`, starting from the existing mapping or the empty skeleton. Its final destination is `docs/adr/.mapping.json` (schema: `${CLAUDE_PLUGIN_ROOT}/templates/adr/mapping.schema.json`), **the single ADR index**: each ADR appears once with its path, Status and one-line summary. It stores no ADR↔code paths (code is found by reading the ADR) and no PRD reference (adr-writer is standalone). Preserve unrelated records.

```json
{
  "categories": {
    "<category>": {
      "feature": "<the ADR title, or one line representing the category>",
      "subdomainType": "<core|supporting|generic — only when step 2 item 6 was asked and answered>",
      "adrs": [
        {
          "path": "docs/adr/<category>/NNNN-...md",
          "status": "Proposed",
          "summary": "<one-line Key Decision summary>"
        }
      ],
      "dependsOn": ["<prerequisite category key>"],
      "tableDocs": ["<if there was a DB change and you updated docs/tables/, schema.prisma, etc.>"]
    }
  }
}
```

- An `adrs` item is an object `{ "path", "status", "summary" }`: the final repo-relative path (not the draft root's), the candidate body's `## Status`, and a one-line Decision. Append to an existing category's `adrs` array.
- **`dependsOn`** records the prerequisite category keys from step 2 item 5 for `/adr-impl`'s prerequisite gate. Reference only existing keys and keep the graph acyclic with no self-edge (`mapping.schema.json`); cross-context edges are normal. Record "none" as `[]` ("checked, no dependencies"); an omitted field makes `/adr-impl` warn that dependencies are undeclared.
- **`subdomainType`** is optional, recorded on the context-level entry only when step 2 item 6 was answered.
- `feature` is a human-readable label, not a PRD back-reference. Reuse dependencies supplied by `/feature-to-adr`.

### 5. Check the candidate index

The candidate `adrs[]` record is the whole proposed index change; the README holds no ADR list and stays untouched. Confirm the `summary` compresses the Decision and the `status` matches the candidate body.
