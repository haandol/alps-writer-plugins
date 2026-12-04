# Conditional repair guide

A `## Repair guide` tells the implementer how to resolve each verified finding.
Add it for `FIX_REQUIRED` or `BLOCK`, or when the user asks for detailed repair
guidance. It is report content, not permission to fix;
[remediation routing](remediation-routing.md) belongs to the caller.

For `FIX_REQUIRED` and `BLOCK`, keep the
[native finding anchors and repair labels](artifact-schema.md#narrative-source-and-generated-sections):
`### F1. <finding summary>`-style headings, at least one per JSON finding, and
the literal `## Repair guide`, `Files and symbols to change:`,
`Scope not to touch:`, `Completion criteria:`, and `Needs confirmation:`. A
requested guide under `PASS` or `INCONCLUSIVE` is not validated this way.

For each actionable finding, cover:

1. What the problem is and which user or operational symptom it manifests as
2. The difference between the ADR decision and the actual code
3. The order of files and symbols to read
4. The reproduction command and the current result
5. The fix steps and the scope not to touch
6. The expected behavior after the fix
7. The tests that must pass and the completion criteria
8. The confidence level and what has not been confirmed yet

Keep steps concrete and proportional — "handle appropriately" leaves the
implementer guessing — and add a glossary, tour, checklist or diagram only when
it helps resolve a verified finding. For findings about documentation, tests or
long inline comments, read `${CLAUDE_PLUGIN_ROOT}/references/implementation-evidence.md`
completely and derive the guidance from it.
