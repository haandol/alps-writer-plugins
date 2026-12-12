# HTML layout

Use when composing HTML or checking its markup and styles. Follow the common
[verification levels](format-and-layout.md#verification-levels): these instructions
do not request browser automation or actual print inspection.

## Default appearance

The shared renderer embeds `scripts/report.css`, which owns the article-like
appearance, reading column, responsive wrapping and print styles. Every report
uses this template and stylesheet: do not hand-write the page shell, add a
separate theme or restyle the fixed regions (title, Purpose, Context, answer,
Overview, sections, review). Content you insert keeps the reading column, puts
wide content in keyboard-accessible scroll regions without clipping, and keeps
visible focus and print layout. Code-review diffs use the bundled view described
in [code evidence](code-evidence.md).

For modules that expand a responsibility or compare conditions and cases, apply
[interactive explanations](interactive-explanations.md). Keep controls beside the
explanation they change, with a coherent static and print reading path.

## Figures and disclosure

Use semantic headings, anchors and accessible disclosure controls for the
[explanation hierarchy](explanation-design.md#build-a-domain-scoped-hierarchy).
Keep useful figures inside the section that explains them. Check wrapping and
overflow in opened details as well as the overview, preserving the existing
design. Figures and labels must be readable at their delivered size; wider views
may use their own scroll region without widening the whole page.

## Print and handout layout

Print all explanatory subsections at every depth, figures, and evidence marked
as necessary regardless of their current collapsed state. Leave optional evidence folded unless
the reader has opened it and its enclosing evidence group; do not automatically
add raw logs and code appendices to the handout. Restore the screen state after printing;
repeated print events must not lose it. The initial HTML itself contains
the top-level sections and first-level children expanded; the print script opens
deeper collapsed explanations, and without scripts they print as title and preview.
Keep the purpose, context, answer, child explanations, questions, and included source
evidence in their established reading order. No material limitation or required
action may exist only in an optional folded source.

Use the page width for content instead of accumulating nested card indentation.
Avoid orphan headings and unnecessary page breaks; let long prose and source
excerpts continue across pages instead of clipping them in scroll boxes. Keep
figures and their explanation together when feasible. Split an oversized diagram
into meaningful views if fitting it to the page would make labels unreadable.
Use print-friendly backgrounds and text while preserving the established design.

Omit navigation controls and optional Mermaid source views from the default
printout; retain source access in HTML. Follow the existing quiz contract: print
questions and all four choices, excluding answers, feedback, prior selections,
and controls. Expanded report sections do not change staged quiz disclosure on
screen. Apply the common verification levels to the continuous document and print output;
distinguish static print-style checks from actual print verification.
