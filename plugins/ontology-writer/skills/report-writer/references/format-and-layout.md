# Format and layout

Format determines navigation and wrapping, not which facts may be omitted; every
format keeps the common reading order and evidence rules below.

## Paragraphs and line breaks

Paragraph breaks follow [writing style](writing-style.md#paragraphs). The
stylesheet owns visual wrapping; do not insert hard line breaks to fit a screen.
Keep numbers with units and negations with their conditions, and preserve literal
quotes, code, values and source meaning.

## Navigation and evidence

In every format, place a node's child explanations before its detailed source
evidence, and in HTML before its comprehension questions; label parent support
material with its owning scope when a linear format resumes it after child
sections. Reading collapsed material is never an approval or task-completion
gate. Native evidence files and required schemas remain intact; link to complete
sources while keeping enough explanation to understand each claim without
opening every attachment.

## Plain-text delivery

A report shown only as plain text in the conversation or terminal is written without the
renderer, so it carries the renderer's fixed headings itself, in the same order: the title,
`Purpose`, `Context`, the core answer, `Overview`, the subject-specific sections, then the
review information. In a Korean report the fixed headings are `목표`, `배경` and `전체 그림`.

## Final delivery

For a selected report, default to standalone local HTML when the user has not
specified a format or delivery constraint. An ordinary acknowledgement, progress
update or completion notice is not a report. Keep required Markdown/JSON audit
artifacts alongside the final human view. Explicit other-format, chat-only,
no-file, no-open or browser requests override the default within their scope; do
not add an HTML copy when the user requests only another format.

### Verification levels

Default delivery requires semantic review of the latest content and static checks
of the generated artifact: structure, complete evidence, local links and anchors,
nonempty output, and applicable layout and interaction code. For included diagrams,
confirm rendered output is present, retains the source's relationships and labels,
and does not silently fall back. Use existing renderer tests when relevant; do not
invent per-report tests or require browser approval solely for delivery.

When a renderer or validator reports an in-scope error, correct the report
source from its diagnostics and rerun the check on the latest saved output. Do
not bypass the check, drop required evidence, or treat a source-URL syntax check
as proof that a local file or fragment exists. Resolve links from the delivered
file's location. If a required check cannot run, state that unverified scope.

Browser visual inspection, clicking controls, mobile viewport checks and actual
print/export inspection run only when the user requests them, with automation
kept separate from the user's work; unperformed, they do not block ordinary HTML
delivery. A requested check that cannot run remains unverified; complete
independent work and report the actual blocker. Explicit PDF or other
static-export delivery still requires checking that produced artifact with the
permitted format tools. State which checks ran and which did not: static markup,
styles or passing helper tests do not establish visual or browser-interaction
success for this report.

After the content and structural checks, confirm that the final HTML exists and
is nonempty, then open its absolute path once using the operating system's
default file opener, or the browser the user named. Do not open drafts or reopen
after every render, and do not start an automation browser, dedicated browser
session or local server merely to show the file. Opening is not visual
verification. If the opener is absent or fails, preserve the HTML and return its
absolute path and the actual failure reason without claiming success. The final
response briefly states the result and links to the report.
