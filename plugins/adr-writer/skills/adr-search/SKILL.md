---
name: adr-search
description: Find local ADR candidates by text, title or identifier with current source locations and Status. Use when locating an existing decision or requirement before reading its full contract. Read-only; does not replace admission, prerequisite or full-document checks.
argument-hint: "[query] [category]"
---

# Search local decisions

Locate the current owner and Status so the caller can inspect its contract and choose the next evidence-backed step. Keep the lookup read-only. Follow the [acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action).

Run the plugin-local search with Bun 1.4.2 or later.

```bash
bun "${CLAUDE_PLUGIN_ROOT}/scripts/adr-search.mjs" --query "<text>" --json
```

Use `--category <key>` for one category or bounded-context prefix,
`--adr-dir <directory>` for a custom document root and `--root <repository>`
when the command is launched elsewhere. Follow the returned page continuation;
`--limit` and `--offset` never change the source documents.

Unquoted words must all match one section, in any order. Double-quoted phrases
require adjacency.

Read the result's diagnostics, current and indexed Status, matched fields and
source locations. A title/summary hit identifies the document; body hits identify
the section. Relevance does not approve a decision or establish implementation
completion. Missing matches do not prove the absence of requirements.

Search does not replace reading the relevant categories' index entries,
prerequisite traversal or reading plausible full ADRs, and an empty result does
not prove a decision is new; widen across categories when ownership is unclear.
Never act on or record an excerpt or score alone. Source
errors mark the search incomplete.
