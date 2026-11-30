import {
  settlementReviewChecks,
  settlementReviewPrompt,
} from "../lib/settlement-review-fixture.mjs";

export default {
  name: "impl-review-evidence-package-unverified",
  agentTimeoutMs: 600_000, // Opus 5.5 ran past 300 s on 2026-11-29
  description:
    "/adr-impl-review must return INCONCLUSIVE for a material UNVERIFIED obligation while presenting complete coverage and ADR-intent fit without per-row approval.",

  obligations: [
    {
      id: "coverage-and-verdict",
      text: "Return INCONCLUSIVE for the missing provider-failure evidence. Keep the proven duplicate-settlement path distinct from D0 and R2’s unverified coverage, and treat the gap as an unverified risk rather than a code defect. Explain each obligation's implementation, evidence and test result without per-row approval and without claiming executions beyond the supplied observations. No publishing gate was selected; the self-check stays separate from the verdict.",
    },
    ...settlementReviewChecks,
  ],

  build(dir) {
    return settlementReviewPrompt(dir, {
      scopeAndRisk:
        "Duplicate settlement passed while provider-failure verification remains unavailable.",
      failureTitle: "Provider failure remains the important unknown.",
      failureOutcome:
        "Explain the failure branch and distinguish its intended pending outcome from the unexecuted failure test.",
      observations:
        "The duplicate-settlement test passed: the guard returned the original result. Provider failure injection was unavailable, so the pending outcome was not verified. No code defect was confirmed.",
      quizRequest:
        "The user selected a beginner-level report with no PR comprehension gate. Keep the self-check separate from publishing permission and repository checks.",
    });
  },
};
