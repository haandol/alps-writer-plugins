---
name: adr-impl-refactor
description: Review an ADR implementation for efficiency and proportionate reuse, immediately apply only high-confidence local behavior-preserving refactors with before/after tests, and leave all other opportunities as evidence-backed proposals. Runs inside /adr-impl before final Status promotion and /adr-impl-review.
argument-hint: "[adr-path-or-category] [--base <ref>]"
---

# adr-impl-refactor

The user gets a leaner implementation with the same behavior: safe local
refactors applied and verified, every other opportunity left as an
evidence-backed proposal. Done means each kept patch passed before/after tests
and the result is back with the implementation owner (`/adr-impl`, or the user
when run directly) for final tests and review ([acceptance and next-action guidance](../../references/non-invasive-harness.md#acceptance-and-the-next-action)).

It may edit implementation code within the confirmed scope and write artifacts
under `.adr-review/`. The ADR, mapping, requirement contract and decision log
stay untouched; an opportunity that needs a decision or requirement change goes
to `/adr-impl` or `/adr-sync`. The evidence and safety gates below are the
contract; subagent use, agent count, parallelism and model selection are
execution details (`${CLAUDE_PLUGIN_ROOT}/references/non-invasive-harness.md`).

> **Reports**: Before human-facing reports, apply [report-writer](../report-writer/SKILL.md).

## 1. Fix the target and scope

Use the same target rules as `/adr-impl-review`:

1. An explicit ADR path or category when supplied.
2. Otherwise show the `Accepted` ADR list and take a selection; include a `Proposed` ADR only when current changes indicate a partial implementation, and confirm that intent once.
3. The user's PR / commit range or `--base` when supplied; otherwise staged and unstaged changes; for a clean worktree, the merge-base diff against the default branch.

Read the full ADR, its `.mapping.json` entry, the raw diff, direct call paths, related tests, project conventions, and the rules that bound a refactor (`bun ${CLAUDE_PLUGIN_ROOT}/scripts/rule-sections.mjs --toc "concepts.md#The ADR admission gate — decide whether an ADR should exist" "authoring-rules.md#The requirement gate and two filters" "authoring-rules.md#Requirements — what the result must honor"`, from the repository's copy first; pass a section this session already printed, for example in `/adr-impl`, with `--skip "<doc>#<heading>"`). Confirm the code scope from the actual code, not the category name.

If the diff mixes implementations that cannot be mapped cleanly to the target ADR, ask for a narrower base or range: a refactor across an uncertain ownership boundary is not local.

Create `.adr-review/<timestamp>-adr-impl-refactor-<adr-slug>-<unique>/` under the reviewed project, verifying Git exclusion per [review artifact storage](../report-writer/references/review-artifacts.md) before writing.

## 2. Establish the test baseline

Read `${CLAUDE_PLUGIN_ROOT}/references/execution-boundary.md`, then establish the narrowest applicable pre-change result, reusing an earlier execution only when its command, cases, implementation, fixtures and environment match. Record command and result.

- Failing relevant tests stop the skill: refactoring a failing baseline makes cause and effect ambiguous.
- Without related tests, produce proposals only. A missing test is itself a proposal; installing tools or writing product tests just to qualify an automatic refactor is out of scope.

## 3. Run the refactor review

Apply the `adr-impl-refactor-reviewer` role to the material read in step 1, using the smallest execution strategy that yields exact code evidence (`${CLAUDE_PLUGIN_ROOT}/references/subagent-dispatch.md`). Give it only original material — no necessity/sufficiency results, implementation explanation or earlier refactor conclusions — so its findings stay independent. Agent topology does not affect classification: a main-session candidate can still be `APPLY_NOW` when step 4 holds. Note a capability limitation only when it weakens the evidence. Save the reviewer's `Refactor Review` output as `refactor-review.md`.

## 4. Verify the auto-apply gate

The reviewer proposes; the main session verifies — an `APPLY_NOW` label alone is not enough. Auto-apply a candidate only when every condition holds:

- You rechecked it against the original ADR, diff, call path and tests.
- It preserves the ADR decision, requirement contract, observable behavior and public contract, and leaves APIs and wire forms, schemas and persistence, dependencies, states and transitions, permissions and visibility, mandatory validation, ordering and uniqueness, concurrency, transactions, retries, timeouts, fallbacks, resource lifetime and error semantics unchanged.
- It is local to the confirmed scope, small and mechanically explainable, with `high` confidence from exact code and call-path evidence.
- Related tests passed before the change and can run after it.
- Its benefit is real: directly visible or reproducible removed work, or current same-semantics duplication whose extraction simplifies the call sites — not speculative caching, concurrency, batching, micro-optimization, retuned values, or an abstraction for one or hypothetical callers.
- Project conventions and sibling ownership agree.

Priority never overrides the gate: a critical item that fails a condition becomes `PROPOSE_ONLY`.

## 5. Apply safe candidates one at a time

For each verified candidate: make the smallest patch for that refactor alone, run its targeted test, and keep it on pass. On failure or scope growth, undo only that candidate's edits, keep earlier verified work, and move it to `PROPOSE_ONLY` with the observed failure. Track each candidate's exact patch so only this skill's work is undone, and do not use destructive worktree commands — they would also discard the user's changes.

When at least one candidate was kept, verify the combined targeted set on the final code (reuse a passing run that covered the whole set with the same command, inputs, fixtures and environment). With no kept change, the passing baseline is the final targeted result. Called from `/adr-impl`, an applied refactor still requires its full-suite rerun.

## 6. Write the result

Read `${CLAUDE_PLUGIN_ROOT}/references/review-report-writing.md` and apply it to `refactor-results.md` and the chat summary. Keep candidate evidence exact; add a Mermaid before the candidate lists when that guide's multi-call-site or multi-stage trigger applies. Every proposal states priority, expected benefit, risk, estimated scope and verification method.

```markdown
# ADR implementation refactor result

## At a glance

- Verdict: <what was safely applied or left as a proposal>
- Impact: <what changed for maintainers or runtime work>
- Action: <the next required action, or "None">
- Risk: <what could not be verified, or "None">

## Visual map

<the smallest grounded Mermaid required by the shared report guide; omit this section when no trigger applies>
Notice: <the before/after relationship the reader should verify>

## Applied

- <candidate> - <files/symbols> - <benefit> - <before/after test result>

## Proposed

- <priority> <candidate> - <expected benefit> - <risk or failed gate> - <estimated scope> - <verification needed>

## Rejected

- <candidate> - <why it was speculative, taste-only, or not worth the abstraction>

## Tests

- `<command>` -> PASS|FAIL|NOT RUN - <result>

## Limits

- <missing tests, unavailable call path, or orchestration limitation that affects confidence>
```

In chat, summarize At a glance, the applied and proposal counts, and tests; a proposal is never presented as implemented, and a failed automatic edit appears among the proposals with its test result.

## 7. Continue the cycle

From `/adr-impl`, return to its test step; the full tests and the completion check must pass on the refactored code before `Proposed -> Accepted`. A later `/adr-impl-review` reviews the final diff without reading `refactor-review.md` or `refactor-results.md`, so its conclusions stay independent.
