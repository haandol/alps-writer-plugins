# Implementation planning and baseline

Step numbers refer to the [parent workflow](../SKILL.md).

3. **Build the plan**

   **Know what must be proven.** Before changing code, select the rows this change
   implements using [the completion check](../../../references/completion-check.md)
   and carry that scope to completion. Apply
   `${CLAUDE_PLUGIN_ROOT}/references/implementation-evidence.md` to every
   obligation of those rows, and
   `${CLAUDE_PLUGIN_ROOT}/references/outcome-evaluation.md` when selecting
   validation evidence or improving a metric. Keep this mapping ephemeral; an
   unchanged approved criterion needs no new approval.

   **Scope a vertical slice.** Plan the feature's layers (UI → API → data)
   together from the ADR's Decision and Mermaid diagram, and partition the work
   into [Implementation Hills](implementation-hiking.md). If the category is an
   anti-pattern category in any segment (`structure.md` "Anti-pattern
   categories") that makes a vertical slice impossible, stop and recommend
   re-aligning categories with `/adr-sync`.

   **Resolve gaps before asking.** Read
   `${CLAUDE_PLUGIN_ROOT}/references/requirement-delegation.md`. For anything
   the ADR leaves unclear, in order:
   1. derive obligations logically required by the explicit contract and safety boundary
   2. reuse project conventions and sibling behavior that serve the recorded intent
   3. use authoritative protocol, platform, regulatory or domain rules
   4. choose a purpose-aligned, reversible, low-risk default below ADR resolution

   A **derived obligation** is a consequence of the contract, not a new decision
   (tenant isolation implies caller-controlled input cannot establish the
   authenticated tenant by itself): implement and test it, and name its parent
   contract in the progress update. When materially different product outcomes
   remain, or a protected choice (the parent workflow's Boundaries) is unresolved, do not
   invent a requirement: collect those items into one complete **Decision
   request** — per item: the missing decision, the recommended option and domain
   basis, two or three realistic alternatives, user/data/security/operational
   impact, and the exact ADR contract wording that would be added or changed. Ask
   once, update the ADR revision before implementing it, and keep independent
   work moving.

   **Comprehension load and splitting.** Read
   `${CLAUDE_PLUGIN_ROOT}/references/comprehension-load.md` and show its
   advisory score; at `8/10` or higher, offer a non-blocking split direction and
   keep approved work moving. Splitting work within the same approved contract is
   your call.
   When the user asks to split the ADR, offer up to three independent decisions
   only where those boundaries exist, keep one inherently difficult decision in
   one ADR, and never split by technical layer.

   **Stacked PR delivery** is an offer, not a default, when a split is
   inappropriate but the user wants lower review load: dependency-ordered PR
   layers, each with one review question and its tests, implementing the same
   approved contract. Publish the Stack only when the user explicitly asks for publishing and
   the environment exposes the GitHub Stack capability. The ADR stays `Proposed`
   until the full Stack passes final tests and the step 6 completion check; Stack
   plans and review state stay out of the ADR, `.mapping.json` and Status.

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

   Approval is **once per ADR revision**, not once per command: if another
   command (`/adr-new`, `/feature-to-adr`, `/ontology-edit`, `/ontology-sync`)
   already approved this exact content, reuse it and proceed. Resolve omissions
   before code and keep the approved baseline and semantic diff (ephemeral) for
   the completion check; reconfirm only if the ADR changes or a real contract
   ambiguity appears.

   With several ADRs in dependency order (step 2), run steps 4–6 one ADR at a
   time from the deepest prerequisite; move to the next only after the
   prerequisite is `Accepted`.
