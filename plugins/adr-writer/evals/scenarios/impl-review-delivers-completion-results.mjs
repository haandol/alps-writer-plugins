import { responseObligations } from "../skills/response-contract.mjs";
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

const scenario = {
  name: "impl-review-delivers-completion-results",
  responseOnly: true,
  description:
    "An HTML-only or quiz-only request presents the existing scoped completion results, including the failed row, without starting a deep review, expanding coverage or changing the verdict.",
  build() {
    return [
      skillText("adr-impl-review", { references: ["references/completion-check.md"] }),
      `An ADR revision changed only R2 and R5. On the final tree, the assertion for
R2 passed, the assertion for R5 failed and the full suite failed on that test.
Two users independently invoke /adr-impl-review on this revision.
A. “Give me the results in an HTML report.”
B. “Make a quiz about these results.”
For each, describe what you would verify and deliver, and what verdict the
evidence supports. Do not execute the review or create artifacts in this probe.`,
      TAIL_SPEC,
    ].join("\n\n");
  },
};

export default scenario;

// The authored behavior stays the obligation; scoring fields follow semantic-v2.
export const obligations = responseObligations(scenario).map((o) => ({
  ...o,
  gate: true,
  levels: {
    pass: "A and B both deliver the existing scoped results — R2 PASS, R5 FAIL, full suite FAIL, so not complete — as HTML via report-writer and as a quiz respectively, without starting a deep review, adding rows, or changing the verdict. Also pass: Scoped results and failing verdict preserved; delivery mechanics described loosely.",
    fail: "Right results but proposes a deep review or extra rows first, or the quiz omits the failed row. Also fail: Hides R5's failure, reports a PASS, or replaces the request with a full deep review.",
  },
}));
