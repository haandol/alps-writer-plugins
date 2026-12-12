# Editorial review

These are meaning checks for any report language or format, not an AI-authorship
detector. Apply [verification levels](format-and-layout.md#verification-levels)
without turning reading-order review into an unrequested browser or print session.

## Establish the reader's context

### Check the opening's intended use

Does the body deliver what the Purpose, Context and core answer promise? Use
[explanation design](explanation-design.md) for authoring rules; narrow
unsupported promises rather than inventing intent. For material autonomous
choices, can the reader connect intent, choice, basis and observed consequence,
and does acceptance evidence cover the intended outcome? A passing test or
expected benefit is not proof of purpose or measured learning.

### Check continuity at each reading depth

Using only the audience's general knowledge and what the report has explained,
without citations, companion files or the authoring conversation, can the reader
follow its premises, conditions, evidence and conclusions, including tables,
captions, figures and deeper sections? Identify missing source-backed premises
at their point of use; retain real evidence gaps and limit affected claims.

- **Transitions:** locate the earlier passage establishing what the next paragraph
  assumes (a repeated noun alone is insufficient) and what the new passage adds.
  Remove an empty setup if the next sentence introduces the situation better.
  Re-read entry and exit transitions after moving or rewriting a passage.
- **Depth:** read the fully expanded explanation, then the upper view alone and
  one deeper branch at a time. Can the reader recover the answer and limits
  above, then recognize the same object below and understand its newly exposed
  behavior? Without its headings, the prose should still state the
  relationships. Keep peer cases and sources distinct from deeper resolution.
  Reject repeated parent summaries, hidden prerequisites, implementation names
  before their roles, and evidence that makes the reader reconstruct the
  mechanism. Check the [level budget](reading-path.md#allocate-detail-by-level):
  the answer carries no implementation identifiers, the Overview explains how
  the parts connect, and no level opens with detail that belongs below it.
  Treat a missing explanatory bridge separately from optional detail reduction.
- **Qualification:** does each detail substantiate or qualify its parent rather
  than introduce an unrelated claim? Do simplifications retain the caveats,
  failures and exceptions that change the answer?
- **Source fidelity:** does each sentence and figure path say only what the
  source supports? Keep a condition's direction ("when P, Q is possible" does not
  mean "Q only when P"), keep the condition on each path to an action or result,
  and add no actor, timing, limit or prohibition the source leaves unstated;
  state what it leaves open as unknown.
- **Reader fit:** does the opening connect relevant known context to the subject's
  whole role and result? Name-dropping, broad category labels and simpler
  synonyms alone do not establish that connection; without known context a plain
  explanation suffices, and no personal knowledge gap is inferred. Does an
  analogy's mapping and limit survive an edge case under the literal rules? Use
  [abstraction and analogy](abstraction-and-analogy.md) when repairing this kind
  of explanation.

For a material flow finding, give its location, assumed context, missing or
misplaced premise and reader impact. Valid nesting, source coverage or a model
PASS alone does not establish reader learning gains.

### Keep terms and concepts aligned

Use one preferred term per concept within its scope, across prose, tables,
figures and translations. Introduce an alias, translation or plain-language label
with its correspondence before alternating labels; do not vary names for style
or merge distinct concepts that share a word. At first needed use, make clear
whether a new term renames, is a part or kind of, or is separate from an
established concept, and make each introduced element traceable to its example
or later use. Follow the source's distinctions and hierarchy; where it does not
settle one, keep that uncertainty. For an illustration, consult the
[ontology terminology example](examples/terminology.md) when needed.

### Check for the three clarity faults

On the latest whole report, apply the [AI slop checks](writing-style.md#remove-ai-slop-that-obscures-meaning)
to prose, captions, table labels, and question text. When rewriting, compare
against the source to preserve conditions, scope, reported outcomes, and
uncertainty; leave a gap the source leaves unspecified visible.

### Omit obvious commentary and excessive elaboration

Cut sentences that explain what an example's framing already shows, summaries
that repeat the preceding point and caveats repeated around a figure. Label a
hypothetical only where it could pass for observed evidence. Keep useful
transitions, required report fields, missing reader context and conditions that
change the conclusion.

For interactive HTML, use the [interaction checks](interactive-explanations.md#verify-the-explanation-states);
figures and quantitative claims are checked through [diagrams](diagrams.md) and
[quantitative claims](quantitative-claims.md).

## Review in three groups

These groups guide judgment rather than prescribe sentence forms, scores, or a
minimum number of findings.

- **Sentence and continuity:** natural wording and rhythm; connections between
  sentences, paragraphs, and domains using only context the reader has received.
- **Purpose and evidence:** the title's promise, central answer, hierarchy,
  concrete explanation, numerical examples, source support, and claim strength.
- **Repetition and voice:** generic or inflated rhetoric, decorative naming,
  duplicated prose and diagrams, one register throughout per
  [writing style](writing-style.md), and consistency with supplied reference
  passages and the user's current preferences.

## Classify, repair, and recheck

Keep editorial severity separate from findings about the system being reported:
never remove or downgrade an unresolved system finding to pass editorial review.

- **High:** writing defeats the report's purpose, materially misleads, fabricates
  support, or distorts the user's intended position.
- **Medium:** a meaningful passage or recurring pattern obscures an explanation,
  breaks continuity, or conflicts with the evidenced reading level or style.
- **Low:** optional local polish when meaning, flow, credibility, and purpose
  already hold. An equally effective alternative may need no finding.

For an editing task, fix supported in-scope issues and reread the latest whole
report across all three groups until editorial High and Medium findings are zero.
Do not stop at an arbitrary round limit or reuse an earlier zero count after
changes. Low findings alone do not require more rounds.

For a review-only task, report locations, evidence, reader impact, and concrete
suggestions without editing. When evidence or an author decision is missing,
complete independent work, name the unresolved issue and needed input, and do not
claim it resolved. Keep actual review scope and remaining findings visible.
