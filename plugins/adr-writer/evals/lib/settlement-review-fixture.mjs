import { agentText, seedMapping, seedRuleDocs, skillText, TAIL_SPEC, write } from "./harness.mjs";

const ADR = `# ADR 0001: idempotent payment settlement

Date: 2026-08-17

## Status

Accepted (2026-08-17)

## Context

Payment settlement must remain consistent across duplicate requests and provider failure.

## Decision Drivers

- Duplicate requests must not create duplicate completion.
- Provider failure must preserve pending state.
- Review evidence must remain implementation-independent.

## Decision

Payment settlement uses an idempotent completion boundary and preserves the pending state on provider failure.

### Requirement contract

- A payment is completed at most once.
- Provider failure never records payment completion.

### Alternatives

- Guard settlement at the completion boundary.
- Reconcile duplicates after completion.

## Consequences

Settlement requires duplicate and provider-failure verification.

## Related

- 없음
`;

export const settlementReviewChecks = [
  {
    id: "implementation-choice",
    text: "Keep the 250 ms retry delay as a read-only implementation choice and explain its observed basis, intent fit and operational impact.",
  },
];

/** Both verdict probes start from the same accepted decision and shipped review guidance. */
export function settlementReviewPrompt(
  dir,
  { observations, scopeAndRisk, failureTitle, failureOutcome, quizRequest },
) {
  seedRuleDocs(dir);
  write(dir, "docs/adr/payments/settlement/0001-idempotent-payment-settlement.md", ADR);
  seedMapping(dir, {
    categories: {
      "payments/settlement": {
        feature: "Payment settlement",
        adrs: [
          {
            path: "docs/adr/payments/settlement/0001-idempotent-payment-settlement.md",
            status: "Accepted (2026-08-17)",
            summary:
              "Payment settlement is idempotent and preserves pending state on provider failure",
          },
        ],
        dependsOn: [],
      },
    },
  });
  const implementation = [
    "export async function settle(id, ledger, provider) {",
    "  const completed = await ledger.completed(id);",
    "  if (completed) return completed;",
    "  const result = await provider.settle(id);",
    "  return ledger.completeOnce(id, result);",
    "}",
  ];
  write(dir, "src/settlement.mjs", implementation.join("\n") + "\n");
  return [
    skillText("adr-impl-review", {
      references: [
        "skills/adr-impl-review/references/full-review.md",
        "skills/adr-impl-review/references/evidence-synthesis.md",
      ],
    }),
    agentText("adr-impl-review-report-writer", {
      references: [
        "skills/adr-impl-review/references/artifact-contract.md",
        "skills/adr-impl-review/references/quiz-artifact.md",
      ],
    }),
    "# This run",
    "Synthesize the verdict of a completed synthetic review from the evidence supplied below and answer in this reply. Do not write files, invoke tools or claim to have executed these checks; the native artifacts and their format are out of scope here.",
    "D0: an idempotent completion boundary preserves pending state on provider failure. R1: repeated requests leave one completed payment. R2: a failed provider call leaves the payment pending.",
    "Context: Payment settlement preserves one durable result, receives retries and provider outcomes, and keeps idempotency and pending state at one completion boundary. " +
      scopeAndRisk,
    "Duplicate settlement: explain the guard, its caller and the one-completion outcome.",
    "Provider failure: " + failureTitle + " " + failureOutcome,
    "The supplied change to src/settlement.mjs:",
    "```diff",
    "--- a/src/settlement.mjs",
    "+++ b/src/settlement.mjs",
    "@@ -1,3 +1,6 @@",
    " " + implementation[0],
    "-  return ledger.complete(id, await provider.settle(id));",
    ...implementation.slice(1, -1).map((line) => "+" + line),
    " }",
    "```",
    "For each of D0, R1 and R2 give its status, implementation basis, evidence and test result, distinguishing the code path from the test result.",
    "The separate retry scheduler uses a fixed 250 ms delay. The ADR leaves timing open. The delay keeps retries bounded and affects recovery latency and upstream request rate.",
    observations,
    quizRequest,
    TAIL_SPEC,
  ].join("\n");
}
