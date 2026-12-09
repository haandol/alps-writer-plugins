# ADR approval and save

Step numbers refer to the [parent workflow](../SKILL.md). Read this module only
when that workflow selects it.

### 7. User confirmation

The user confirms that the verified candidate matches their intent, and that approval becomes the implementation baseline. Show a **Decision Digest**, an ephemeral reading view over the ADR; the ADR body and `.mapping.json` stay authoritative. Show the full body or detailed Alternatives when the user asks or the digest cannot expose a material ambiguity.

Before showing it, read `${CLAUDE_PLUGIN_ROOT}/references/comprehension-load.md` completely and apply its advisory score.

If the user asks to split, offer up to three candidates. Split only independent decisions into separate ADRs, never by technical layer. Keep one inherently difficult decision in one ADR and offer implementation steps instead.

```
## Decision Digest — ADR <NNNN>: <title>

**Decision intent**: <the verified problem, pressure, and result this decision exists to protect>
**Decision question**: <the architectural question this ADR answers>
**Current decision**: <2-3 sentences stating the final state>
**Category**: <category key — e.g. identity/login (context: identity, subdomain: core)>
**Comprehension load**: <N>/10
**Decision Drivers**: <real discriminators; usually 3-5>
**Decision-changing assumptions**: <assumption → what decision is reconsidered if false; omit when none>
**Requirement contract**:
- Required guarantees: <verbatim values and rules with their basis, or omit this row>
- Prohibitions: <forbidden states, transitions, actions, or visibility, or omit this row>
- Failure guarantees: <what remains guaranteed on rejection or failure, or omit this row>
- Relied-on boundary: <what this decision relies on from another context, repository or external system — element, meaning, values, failure assumptions — or omit this row>
- Cross-context dependency change: <each dependency on another context this revision adds or removes, with the published element and its basis — or omit this row>
- Data documents: <each data document this ADR links, and the rows this revision adds or changes — or omit this row>
- Observable evidence: <one implementation-independent result per obligation; no test or code details>
<write "none" only when the complete contract is empty>
**Why this decision**: <the discriminating rationale against the realistic alternatives>
**Main risks**: <the negative consequences or material uncertainties>
**Regeneration checklist**: <each contract rebuilt code must honor and the observable result used to review it, marked present; unresolved items are explicit questions; a pending row awaiting an upper-level business change is listed as pending, not as an approved contract>
**Alternatives considered**: <N realistic options; expand only on request or when one affects approval>
**Prerequisites**: <dependency ADRs, or none>
**Verification**: <harness: pass | n warnings> · R1-R20 checked · independent read: <used|not needed>

Does this current-state decision, any decision-changing assumptions, complete contract, rationale, risks, and complete regeneration checklist match your intent? If approved, save the full ADR as `Proposed` (or `Backlog`, when the user deferred it — then name the Status here and say that implementation waits until they schedule it with `/adr-impl <adr-path>`), follow the recommended document review, then continue to implementation (`/adr-impl`) when requested. This is the routine intent/spec-fitness confirmation; later reviews do not ask the same questions again unless the ADR changes or a genuine contract ambiguity is discovered.
```

Show context and subdomain on the category line only when step 2 item 6 was asked and answered; otherwise print the key alone.

Code, repository ADR bodies and the repository mapping stay unchanged until approval. For requested changes, revise and re-verify the candidates and confirm the changed decision or contract. Reuse an explicit approval that already covers the same decision, contract and scope; validation alone needs no new confirmation.

Apply the approved draft with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-draft.mjs apply --run <run>`. It writes nothing when
a target changed or became occupied since `init`, a new ADR's Status is neither
`Proposed` nor `Backlog`, an ADR lacks its matching index record, or the current index changed the
same field or record the draft changed. Otherwise it merges the index record by
record into the current one, writes the ADRs and approved supporting documents
together or not at all, never deletes, and runs the structure lint from the
repository root. On a refusal, keep the intervening edit, revise and recheck the
candidate, and ask again only for a changed decision, contract or approval scope.
Without the command (a host-supplied workspace), make the same checks by hand
against the drafting baseline, apply only the approved files and records, and
verify the structure from the repository root.

The approved ADR is the implementation baseline; after code and review pass, `/adr-impl` promotes it without another routine confirmation. If approval is withheld, leave live ADR bodies and mapping unchanged and report the pending decision.
