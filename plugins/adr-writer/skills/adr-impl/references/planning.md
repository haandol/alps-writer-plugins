# Implementation planning and baseline

Step numbers refer to the [parent workflow](../SKILL.md). The plan turns the
approved ADR into vertical work units with known evidence, resolves what the
ADR leaves open without inventing policy, and — only when this cycle changes the
ADR — obtains the one baseline approval for that revision.

3. **Build the plan**

   **Know what must be proven.** Before changing code, select the rows this change
   implements using [the completion check](../../../references/completion-check.md).
   Carry that scope through planning, implementation, tests and completion.
   Apply `${CLAUDE_PLUGIN_ROOT}/references/implementation-evidence.md` to every
   obligation of those rows, including each clause and its relevant edge cases. Apply
   `${CLAUDE_PLUGIN_ROOT}/references/outcome-evaluation.md` when selecting
   validation evidence or improving a metric, through tests and the completion
   check. Keep this mapping ephemeral; an unchanged approved criterion needs no
   new approval.

   **Scope a vertical slice.** One ADR covers one feature's whole slice (UI →
   API → data), so plan the layers together from its Decision and Mermaid
   diagram, and partition the work into Implementation Hills by user flow,
   logical capability or evidence-grounded bounded context
   ([Implementation Hiking](implementation-hiking.md)). If the category is an
   anti-pattern category (`frontend/`, `backend/`, `api/`, `identity/api`, etc.,
   in any segment — `structure.md` "Anti-pattern categories") that makes a
   vertical slice impossible, stop and recommend re-aligning categories with
   `/adr-sync`. Find the existing code by searching for the Decision's keywords
   (the mapping holds no code paths — `structure.md` "Finding the related code")
   and note whether the feature's UI/API/Data code sits together.

   **Resolve gaps before asking.** Read
   `${CLAUDE_PLUGIN_ROOT}/references/requirement-delegation.md`: the ADR's
   Purpose, scope, priorities and explicit contract bound autonomous judgment,
   because a locally reasonable default can still pursue a different outcome.
   For anything the ADR leaves unclear, in order:
   1. derive obligations logically required by the explicit contract and safety boundary
   2. reuse project conventions and sibling behavior that serve the recorded intent
   3. use authoritative protocol, platform, regulatory or domain rules
   4. choose a purpose-aligned, reversible, low-risk default below ADR resolution

   A **derived obligation** is a consequence of the contract, not a new decision
   (tenant isolation implies caller-controlled input cannot establish the
   authenticated tenant by itself): implement and test it, and name its parent
   contract in the progress update. Several suitable implementation options do
   not need approval; record a material choice's intent, basis and observable
   consequence as implementation evidence. Intent does not license protected
   product policy (the parent workflow's Boundaries list it). When materially
   different product outcomes remain, or a protected choice is unresolved, do not
   invent a requirement: collect those items into one complete **Decision
   request** — per item: the missing decision, the recommended option and domain
   basis, two or three realistic alternatives, user/data/security/operational
   impact, and the exact ADR contract wording that would be added or changed. Ask
   once, update the ADR revision before implementing it, and keep independent
   work moving.

   **Comprehension load and splitting.** Read
   `${CLAUDE_PLUGIN_ROOT}/references/comprehension-load.md` and show its
   advisory score. At `8/10` or higher, offer a useful non-blocking split
   direction and keep approved work moving; a score never requires an answer or
   changes Status. Splitting work within the same approved contract is your call.
   When the user asks to split the ADR, offer up to three independent decisions
   only where those boundaries exist, keep one inherently difficult decision in
   one ADR, and never split by technical layer.

   **Stacked PR delivery** is an offer, not a default, for when a split is
   inappropriate but the user wants lower review load: dependency-ordered PR
   layers, each with one review question and its tests, together implementing
   the same approved contract and verified layer by layer. Create or publish
   the Stack only when the user explicitly asks for publishing and the
   environment exposes the GitHub Stack capability (detected at run time).
   The ADR stays `Proposed` until the full Stack passes final tests and the
   step 6 completion check; Stack plans and review state are ephemeral and stay
   out of the ADR, `.mapping.json` and Status.

   **Publish the plan** as a non-blocking progress update: scope, Hills, tests,
   `Comprehension load: <N>/10`, derived obligations, purpose-aligned defaults
   and material premises. Pause dependent work for user judgment only on a new
   or changed contract, contradictory premises, an unverified material
   contract/safety premise, a destructive or broad change outside scope, or a
   requested split review.

   **Baseline approval for a changed ADR.** When this cycle created an ADR or
   changed its decision or requirement contract, ask once before code whether
   the current-state baseline matches the user's intent and is complete enough
   to rebuild requirement-honoring code. Lead with a **semantic diff** grouped
   by `Decision`, `Requirement contract`, `Decision Drivers` and `Consequences`
   (a changed intent in `Purpose` counts too), with exact requirement values.
   Mark inspected unaffected groups `Unchanged` and anything the evidence does
   not establish `Unverified` — never present `Unverified` as `Unchanged`. Show
   the full ADR only on request or when the diff hides a material ambiguity.
   Include the **implementation intent baseline**:
   - the current Decision and Decision Drivers
   - every numeric and non-numeric requirement-contract row with its basis
   - the implementation-independent observable evidence for each row
   - the regeneration checklist from `/adr-new` or the edit-in-place rewrite
   - explicit out-of-scope items and any recorded risk tolerance

   Approval is **once per ADR revision**, not once per command: if `/adr-new`,
   `/feature-to-adr`, `/ontology-edit` or `/ontology-sync` already approved this
   exact content, reuse it and proceed. Resolve omissions before code and keep
   the approved baseline and semantic diff (ephemeral, never a second
   authoritative artifact) for the completion check; reconfirm only if the ADR
   changes or a real contract ambiguity appears.

   With several ADRs in dependency order (step 2), run steps 4–6 one ADR at a
   time from the deepest prerequisite; move to the next only after the
   prerequisite is `Accepted`.
