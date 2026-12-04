# Human-facing review reports

Read this only when composing a selected review report or its chat summary,
together with `${CLAUDE_PLUGIN_ROOT}/skills/report-writer/SKILL.md` and the
references it selects (reuse what is already loaded; the ADR-body writing guide
adds nothing here). That skill owns the opening, domain hierarchy, maximum four
peer units, plain language, mechanical writing patterns, diagrams, layout and
delivery; the owning review controls scope, verdicts, evidence, edit permission
and native schemas, and review-only work stays review-only.

A flat audit export is supporting input, not the final report; keep source
artifacts complete. Write at the depth the request names. Without one, write for
a junior developer new to the subject and introduce the affected behavior before
implementation terms; for an experienced reader, focus on the conditions and
evidence that decide the verdict. Use continuous essay paragraphs before
detailed evidence.

## Review-specific context and language

Use the language the user requests or currently uses, otherwise the dominant
language of the target ADR or ADRs, not the harness's English. Keep stable
anchors and technical terms when translation would lose precision.

After Purpose and Context, the opening states the verdict, observable impact,
next action and residual risk; the Overview then connects the reviewed behaviors
before domain findings and proof. Keep the most important finding visible, and
carry exact values, allowed states, permissions, ordering, units, test results
and any unverified axis through every summary.

Cut praise, scene-setting, restating the request, unsupported generalities,
speculation, repetition and empty headings. Contrast templates, ornamental
English labels, forced first/second/third structure, filler bridges (`the key
is`/`핵심은`, `what matters is`/`중요한 것은`, `ultimately`/`결국`) and a table,
diagram, blockquote or bold line restating adjacent prose are signals to rewrite
toward logical structure, not banned words.

## Select the owning explanation contract

- **Document review and sync:** explain the decision, contract, rationale and
  missing or conflicting evidence within the document-only limits; sync keeps
  its semantic diff and repository/local-execution boundary. Add the smallest
  grounded Mermaid when the result has three or more participants, steps, states
  or ADR relationships; a system boundary, dependency or conflict between ADRs;
  a state transition, failure, retry, rollback or fallback; or a before/after
  the reader would otherwise reassemble. Prefer `sequenceDiagram` for flows,
  `stateDiagram-v2` for states, `flowchart` for branches, dependencies and
  conflicts, and `erDiagram` for data relations, each followed by one `Notice:`
  sentence naming what to verify. A single-ADR PASS explained in two sentences
  needs no diagram. Draw only what the evidence establishes and name an
  unverified axis in text, so the prose stands when Mermaid does not render.
- **Implementation review:** compact standard uses the artifact schema's short
  presentation contract. Full mode or a detailed zoom uses
  `${CLAUDE_PLUGIN_ROOT}/skills/adr-impl-review/references/review-hiking.md` for
  Context and the vertical causal flow and
  `${CLAUDE_PLUGIN_ROOT}/skills/adr-impl-review/references/visualization.md` for
  a selected diagram's native metadata; the artifact contract owns serialization
  and validation, not common presentation. Keep contract proof, findings, limits
  and any Comprehension check with their owning domain. Interactive checks and
  publishing gates start only on the explicit request or selection that workflow
  requires.
- **Implementation refactor:** explain the verified before/after behavior and
  the scope of safe changes; interacting call sites may merit a flow diagram, a
  local rename does not.

Related-ADR comparisons belong to workflows that require them: at most two,
chosen by shared architectural question, contract, state/failure rule or
durable boundary rather than similar filenames or technologies, explaining
similarity, difference and review impact, or keeping the structured omission
reason when none helps.

Only the implementation-review native format pairs `Notice:` with diagram IDs;
the document review and sync templates use a single `Notice:` takeaway line.
