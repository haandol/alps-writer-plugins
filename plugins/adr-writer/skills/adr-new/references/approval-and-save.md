# ADR approval and save

Step numbers refer to the [parent workflow](../SKILL.md).

### 7. User confirmation

The user's approval of the verified candidate becomes the implementation baseline. Show a **Decision Digest**, an ephemeral reading view over the ADR; the ADR body and `.mapping.json` stay authoritative. Show the full body or detailed Alternatives when the user asks or the digest cannot expose a material ambiguity.

Before showing it, read `${CLAUDE_PLUGIN_ROOT}/references/comprehension-load.md` completely and apply its advisory score.

If the user asks to split, offer up to three candidates. Split only independent decisions into separate ADRs, never by technical layer. Keep one inherently difficult decision in one ADR and offer implementation steps instead.

```
## Decision Digest — ADR <NNNN>: <title>

**Decision intent**: <the verified problem, pressure, and result this decision exists to protect>
**Decision question**: <the architectural question this ADR answers>
**Current decision**: <the final state>
**Category**: <category key — e.g. identity/login (context: identity, subdomain: core)>
**Comprehension load**: <N>/10
**Decision Drivers**: <real discriminators>
**Decision-changing assumptions**: <assumption → what decision is reconsidered if false; omit when none>
**Requirement contract**:
- Required guarantees: <verbatim values and rules with their basis, or omit this row>
- Prohibitions: <forbidden states, transitions, actions, or visibility, or omit this row>
- Failure guarantees: <what remains guaranteed on rejection or failure, or omit this row>
- Relied-on boundary: <what this decision relies on from another context, repository or external system — element, meaning, values, failure assumptions — or omit this row>
- Cross-context dependency change: <each dependency on another context this revision adds or removes, with the published element and its basis; another context's ADR is never linked — or omit this row>
- Other ADRs edited: <each ADR body outside this decision that this save changes and why it owns the change, or "none"; a new decision normally edits none>
- Data documents: <each data document this ADR links, and the rows this revision adds or changes — or omit this row>
- Observable evidence: <one implementation-independent result per obligation; no test or code details>
<write "none" only when the complete contract is empty>
**Why this decision**: <the discriminating rationale against the realistic alternatives>
**Main risks**: <the negative consequences or material uncertainties>
**Regeneration checklist**: <each contract rebuilt code must honor and the observable result used to review it, marked present; unresolved items are explicit questions; a pending row awaiting an upper-level business change is listed as pending, not as an approved contract>
**Alternatives considered**: <N realistic options; expand only on request or when one affects approval>
**Prerequisites**: <dependency ADRs, or none>
**Verification**: <harness: pass | n warnings> · R1-R20 checked · independent read: <used|not needed>

Does this current-state decision, any decision-changing assumptions, complete contract, rationale, risks, and complete regeneration checklist match your intent? If approved, save the full ADR as `Proposed` (or `Backlog`, when the user deferred it — then name the Status here and say that implementation waits until they schedule it with `/adr-impl <adr-path>`), then continue to implementation (`/adr-impl`) when requested.
```

Show context and subdomain on the category line only when step 2 item 6 was asked and answered; otherwise print the key alone.

For requested changes, revise and re-verify the candidates and confirm the changed decision or contract. Reuse an explicit approval that already covers the same decision, contract and scope; validation alone needs no new confirmation. Approving the shown draft as is adopts the text it shows, so save it: a question you raised that the approval leaves unanswered blocks only a contract row the draft left blank, and any other unknown, such as a reason the user did not give, is recorded as unknown and named in the report.

Apply the approved draft with `bun ${CLAUDE_PLUGIN_ROOT}/scripts/adr-draft.mjs apply --run <run>`. It writes the
approved ADRs, supporting documents and category metadata together and runs the
structure lint, or writes nothing and names why. On a refusal, keep the intervening edit, revise and recheck the
candidate, and ask again only for a changed decision, contract or approval scope.
Without the command (a host-supplied workspace), make the same checks by hand
against the drafting baseline, apply only the approved files and records, and
verify the structure from the repository root.

If approval is withheld, leave live ADR bodies and mapping unchanged and report the pending decision.
