# Reading path and detail by level

Use the reader's question to choose the core message and the parts that explain
it. An outline is optional working material. Keep it out of the delivered
report and approval state.

## Check the finished reading path

Read only the report title, section titles, previews and each paragraph's first
sentence, in order. Can the reader follow the core message and see what each
section contributes?

- Purpose names what the reader should understand, decide or do. Context gives
  the situation that makes it matter.
- The core answer states the conclusion. The Overview identifies the parts
  (at most four) and explains how they produce that result. When the topic lies
  in modeled bounded contexts, [reuse the business ontology](diagrams.md#reuse-the-business-ontology).
- Each section answers a question about a part or relationship from the
  Overview. Its paragraphs connect the answer to its mechanism, conditions or
  examples. Children explain a rule, behavior or exception supported by the
  evidence.

Revise the passage where a reader would lose the thread. Keep exact conditions
and values with the explanation that needs them.

## Allocate detail by level

The template owns this allocation: each region's position fixes its level.
Within a region, what you write and in which form is your judgment, as long as
it stays at that level. Each level answers its own question and pushes
everything else down. Moving a
detail down is not deleting it: exact values, conditions and evidence stay in
the report at the level that explains them.

| Level                 | Answers                                      | Contains                                                                       | Defers                                              |
| --------------------- | -------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------- |
| Core answer (summary) | What is the conclusion and what do I do?     | Conclusion, why it matters, the limitation that changes it, next action        | Identifiers, file paths, commands, logs, mechanisms |
| Overview              | What is the whole made of?                   | The parts and how they connect to produce the answer; a figure of those parts  | Each part's internals                               |
| Top-level section     | How does this part work and what rules hold? | Lead answer, role, relationships, rules; implementation names after their role | Step-by-step behavior, exhaustive cases             |
| Child section         | What exactly happens in this case?           | Concrete input → condition → result, exceptions, exact values                  | Raw code, logs, reproduction settings               |
| Evidence              | Where can I verify it?                       | Source excerpts, code, logs, diffs, hashes                                     | —                                                   |

Two exceptions keep upper levels honest. A condition, failure or unverified
scope that changes the answer stays visible at every level above it. An exact
value that is itself the conclusion ("the limit is 30 seconds") belongs in the
core answer; how it is enforced does not.

On screen, top-level sections and their first-level children start open; deeper
children start collapsed with their title and preview visible. Put what the
reader needs to understand the answer at the first two levels, and mark a deeper
child `expanded: true` only when the conclusion cannot be understood without it.

## Common failures to catch in the draft

- The core answer names functions, files or fields, or narrates the investigation.
- The Overview lists section titles without saying how the parts connect.
- A top-level section opens with code, raw identifiers or a log excerpt before explaining the part's role.
- A comparison or before/after change is buried in sentences where a table would show it at once, or a flow is described in prose where a diagram would.
- A child repeats its parent's summary instead of adding a case, rule or value.
- Five or more peer sections or explanation cards; regroup them by responsibility instead of truncating. Rows of a table and items of a list are not limited.
