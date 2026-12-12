---
name: adr-search
description: Find local ADR candidates by text, title or identifier with current source locations and Status. Use when locating an existing decision or requirement before reading its full contract. Read-only; does not replace admission, prerequisite or full-document checks.
argument-hint: "[query] [category]"
---

# Search local decisions

Locate the current owner and Status so the caller can inspect its contract and choose the next evidence-backed step. Keep the lookup read-only. Follow the [acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action).

Run the plugin-local search with Bun 1.4.2 or later. No package installation,
database server or model call is needed.

```bash
bun "${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs" --query "<text>" --json
```

Use `--category <key>` for one category or bounded-context prefix,
`--adr-dir <directory>` for a custom document root and `--root <repository>`
when the command is launched elsewhere. Follow the returned page continuation;
`--limit` and `--offset` never change the source documents.

Unquoted words must all match one section, in any order. Double-quoted phrases
require adjacency. Matching preserves short Korean and substring searches,
normalizes compatibility forms/case/whitespace, and ranks direct identifiers
and titles ahead of incidental body matches.

Read the result's diagnostics, current and indexed Status, matched fields and
source locations. A title/summary hit identifies the document; body hits identify
the section. Relevance does not approve a decision or establish implementation
completion. Missing matches do not prove the absence of requirements.

For an admitted change, inspect relevant category entries and summaries, read
plausible ADRs in full and check prerequisites. Widen across categories when
ownership is unclear or the decision spans boundaries.
Do not change code or contracts merely from a search excerpt or score.

Each search reads the current registered files; there is no index or cache to
refresh. Source errors remain visible and mark the search incomplete. Never record
a search result as a decision, approval record or model artifact.
