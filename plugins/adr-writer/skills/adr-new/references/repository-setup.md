# ADR repository setup

Step numbers refer to the [parent workflow](../SKILL.md). Read this module only
when that workflow selects it.

After the decision passes the gate, make sure the repository holds the rule documents the new ADR will be judged by, and a place to draft it:

- Create `docs/adr/` if it does not exist.
- If `docs/adr/README.md` (and `concepts.md`, `authoring-rules.md`, `structure.md`, `decision-log.template.md`) are absent, copy all five from `${CLAUDE_PLUGIN_ROOT}/templates/adr/`. `decision-log.template.md` is a read-only seed: copy it to `docs/adr/<category>/decision-log.md` only when that category gets its first major decision change, since the log exists only once there is a transition to record.
- If the seeded rule documents lag the installed plugin (`rules-doc-stale`, `rules-doc-unstamped`, `rules-doc-layout-legacy` or `rules-doc-layout-duplicated`), read and apply `${CLAUDE_PLUGIN_ROOT}/references/rule-doc-refresh.md`. If the user declines, continue with the existing docs: the new ADR is judged by the rules the repository actually holds.
- If `docs/adr/.mapping.json` is absent, start the draft mapping in step 4 from an empty skeleton (`{ "categories": {} }`) and create the repository copy only after approval.

Once the category is settled, check for growth with the inspect-and-propose procedure in `structure.md` "When a context grows — splitting into feature sub-folders". If the target folder holds 15 or more ADRs, propose a feature sub-folder split once. If the user accepts, target this ADR at `docs/adr/<context>/<feature>/` (how a flat key like `pricing` grows into `pricing/<feature>`), draft it there and apply it after step 7 approval. Otherwise continue with the flat structure without asking again.
