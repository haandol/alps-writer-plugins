# Writing style

The user's explicit tone request, or a supplied reference passage, overrides
these defaults for that report.

## Register

- **Korean:** write every sentence in the plain declarative `~다` form
  (`확인했다`, `필요하다`, `아니다`). Do not mix in `~합니다`, `~해요`, noun-ending
  fragments (`~함`, `~임`, `~필요`) or question-and-answer banter. Headings and
  short labels may be noun phrases.
- **English:** plain, direct declarative sentences in the active voice.
- Keep one register from title to footer, including previews, figure
  explanations and quiz text.

## Remove AI slop that obscures meaning

Write one claim per sentence, and state conditions and negations next to the
claim they qualify. Look for three clarity faults described by
[Zonder Labs](https://zonderlabs.com/slop):

- **Hidden actors and actions.** Make the actor the subject and the action the
  verb, unless passive voice serves the emphasis or the actor is unknown.
- **Vague wording.** Resolve an ambiguous “this” or “it” by naming its referent.
  Unpack stacked nouns into the actual action or relationship. Keep the
  project's established terms and precise technical terms where they carry meaning.
- **Empty statements and misplaced emphasis.** Put the result, decision, or
  condition the reader came for first. Cut announcements, inflated judgments,
  and recaps that add no facts or orientation. Keep any premise, transition,
  exception, or evidence limit the reader needs to interpret the claim.

## Paragraphs

- Each paragraph has one point and states it in its first sentence; the rest
  supplies the reason, condition, example or exception.
- Open a paragraph so its link to the previous one is visible: a consequence,
  a contrast, the next step, or a narrower case. Do not restart the topic.
- Break the paragraph when the actor, topic, example or condition changes. Do
  not place every sentence on its own line, and keep cause and result together.

## Choose the form, and visualize where it helps

Ask what the reader must see at once, then pick the form that shows it with the
least effort to read. Use visual forms as far as they help understanding; a
section may combine several.

| The content is…                                                  | Prefer                              |
| ---------------------------------------------------------------- | ----------------------------------- |
| A flow, sequence, dependency, lifecycle or set of relationships  | A diagram ([diagrams](diagrams.md)) |
| A comparison, mapping, before/after change or items × attributes | A table                             |
| Parallel items the reader scans, or steps to follow in order     | A list (ordered for steps)          |
| A causal chain, a condition with its exception, or a judgment    | Prose                               |
| Exact syntax, configuration or a short literal excerpt           | A code block                        |

- Introduce every diagram or table with the point it supports and, after it,
  say what to notice. A visual must not be the only place a conclusion lives.
- Give a table the columns the reader compares by, one row per item, and short
  cells; put explanation that needs sentences outside the table. Do not draw
  the same content twice or turn one fact into a figure or one-row table.
- Keep each visual at its region's level: an Overview figure shows parts and
  relationships, while a child section's table may hold exact values.

## Emphasis and terms

- Do not use bold for whole sentences, emoji, exclamation marks, hype
  ("powerful", "seamless", "획기적") or decorative labels. Mark uncertainty
  with the actual limit, not hedging adverbs.
- Explain an unfamiliar term, acronym or identifier at its first necessary use
  through what it does, then use the same term throughout.
- Keep code identifiers, values and quotations exact, in code formatting where
  the format supports it; translate the surrounding explanation, not the name.
