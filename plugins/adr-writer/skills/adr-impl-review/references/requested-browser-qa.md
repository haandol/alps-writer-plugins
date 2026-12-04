# Requested browser and output QA

Load when the user explicitly requests browser, interaction, viewport or
print/export inspection, and follow [the common delivery owner](../../report-writer/references/format-and-layout.md)
for isolation, failure reporting and opening. Do not start automation merely to deliver one local HTML file.

Confirm in the requested output that figures are actually visible with readable
labels (sequence lifelines/messages, component nodes/boundaries/connections) and
keep their notation's semantics; check wide and narrow views for layout QA, and
required disclosure plus any [quiz artifact](quiz-artifact.md) controls and
hidden answers for interaction or print QA.

Report what actually ran: a source fallback or pending figure is not rendered
SVG, and static checks are not browser success. If a check cannot run, finish
the rest and name the blocker and unverified scope, without paid calls or
publication.
