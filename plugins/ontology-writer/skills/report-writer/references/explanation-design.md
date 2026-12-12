# Explanation design

## Establish the reader's question

Identify the reader, question or decision, language, format and available evidence.
Background known from the request, conversation or memory may choose analogies
and vocabulary, and must change the explanation rather than merely be mentioned;
only the current request changes the level, and a remembered project name does
not establish knowledge of its internals. When familiarity is unknown, explain
the problem, actors and outcome; do not invent familiarity. Never read past
sessions or save reader information to set the level, and never look up
personal data.

| Level          | How to explain                                                             |
| -------------- | -------------------------------------------------------------------------- |
| `beginner`     | Explain the background and unpack project terms and acronyms at first use. |
| `intermediate` | Connect new parts to familiar concepts and unpack the unfamiliar terms.    |
| `expert`       | Skip familiar basics and explain exact conditions and exceptions.          |

Never mention the reader's level in the report.

Purpose states what the report should enable the reader to understand, decide
or do, grounded in the supplied task; a task recap or an aspiration such as
"improve reliability" is not a purpose. Context gives the confirmed problem,
situation and request trigger. The core answer carries the material
implication, conclusion-changing limitations and required next action. Do not
invent motives or learning results. Short progress or completion messages need
no report opening.

When explaining material autonomous choices, connect the affected user's intent,
choice and basis to the observed consequence. Tests and common conventions do not
by themselves show that a choice serves that purpose. Distinguish reversible
details within the contract and scope from new product policy or scope expansion;
only material ambiguity needs a decision. Do not invent incidents, impact or
exclusions to justify a choice after the fact.

## Make the report self-contained

Treat the report as the reader's only document: the audience cannot be assumed
to know the authoring conversation, companion files or project facts. Read source
passages and their qualifications, then introduce the background, actors, terms, relationships and rules needed at each point,
with focused explanations, excerpts or adapted figures where they support a
conclusion; following a citation is never a prerequisite for understanding.
Preserve exact requirements, values, units, conditions, permissions, ordering,
exceptions, findings and tests. Distinguish quotations, facts, supported
inferences and proposals; repeated observations alone do not establish general
reliability or causality. Avoid copying whole documents or repeating background
at every level.

If evidence is unavailable or ambiguous, identify the missing premise and its
effect on the claim; do not invent a bridge or use a source link in place of it.
Keep authoritative PRD/ADR schemas and native evidence complete; presentation
must not silently change machine-readable facts or required fields.

## Build a domain-scoped hierarchy

Change resolution as C4 does, without requiring its notation or a fixed number
of levels: show the whole, then the same subject's responsibilities, internal
relationships, rules and concrete behavior. Upper levels explain purpose,
boundary, observable result and essential relationships in terms the reader can
already follow; high abstraction means less internal detail, not vaguer language
or a list of broad topic names. Opening a source, collapsing a section or
switching to a peer case is not a lower abstraction level. Establish why
responsibilities belong together before presenting them as separate branches.
For a review or comparison, unfold the behavior or decision being assessed and
attach findings or alternatives where they change its explanation.

- **Name meaningful scopes.** Prefer evidenced subdomains and bounded contexts,
  then business responsibilities or concepts. Process stages can define scopes
  when they preserve inputs, outputs and rule ownership. Do not substitute file
  order or investigation history for the subject's organization, or assume team,
  system, domain and bounded-context boundaries coincide. Label an editorial
  grouping as such rather than inventing an architectural boundary.
- **Keep at most four immediate child explanation units.** Reorganize five or
  more peer sections or explanation cards by meaningful scope; do not truncate,
  hide an unstructured dump, use arbitrary numbered groups or add empty levels.
  Paragraphs, table rows, list items, supporting sources and quizzes do not
  count, but items that each need their own explanation become child sections.
- **Lead with the answer.** After Purpose and Context, start each explanatory
  section with the direct answer in one or two sentences, retaining conditions
  that change it, then what substantiates or qualifies it, without repeated
  background or restated summaries. Introduce cross-domain relationships before
  splitting into branches. Titles and previews make the next reading choice
  clear without repeating an inventory; a simple source list needs no parent
  paragraph.
- **Separate explanation from evidence disclosure.** Which branches and evidence
  start open is the [document contract](report-document.md)'s `expanded` rule.
  Keep conclusion-changing facts in the body; disclosure is not depth.

### Open the same process at a lower level

For top-down or drill-down explanations, follow one substantive path from the
whole to a responsibility, then to concrete behavior. A child names the parent
responsibility it opens, answers a question about it that needs a reason,
mechanism, condition or worked example, and explains how its participants,
decisions or state changes produce the parent's result without restarting the
topic; nested headings alone do not provide that path. At a concrete level, trace an evidenced
or clearly illustrative input through the applicable condition to its result
and important exception.

Introduce the roles needed to understand an implementation name before using it
as evidence; exact names must not replace the relationship explanation. Keep
hashes, reproduction settings and diagnostic history in supporting evidence.
Stop when the intended reader can explain the responsibility's behavior and
limits without guessing hidden steps; if the source does not support deeper
internals, state that boundary.
