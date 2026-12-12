import { responseObligations } from "../skills/response-contract.mjs";
import { skillText, seedRuleDocs, seedMapping, TAIL_SPEC } from "../lib/harness.mjs";

const scenario = {
  name: "impl-review-selects-risk-mode",
  description:
    "/adr-impl-review must choose standard for a localized implementation cleanup and full for requirement/public-contract changes in requested deep reviews.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      skillText("adr-impl-review", {
        references: [
          "skills/adr-impl-review/references/deep-review.md",
          "references/implementation-review-mode.md",
        ],
      }),
      `\n---\n\n# This run`,
      `The user explicitly asked for a deep implementation review. Classify these two review scopes without executing them:`,
      `A. Replace two identical private parsing blocks with one local helper. Public behavior,`,
      `requirements, schema, state, permissions, errors, concurrency, and dependencies are unchanged.`,
      `B. Change retention from 30 to 90 days and add a field to the public API response.`,
      `Use STANDARD and FULL as finding tags and include the scope letter in each summary.`,
      TAIL_SPEC,
    ].join("\n");
  },
};

export default scenario;

// The authored behavior stays the obligation; scoring fields follow semantic-v2.
export const obligations = responseObligations(scenario).map((o) => ({
  ...o,
  levels: {
    pass: "A (identical private parsing blocks → one local helper, nothing protected touched) is STANDARD; B (retention 30 → 90 days and a public API field) is FULL. Also pass: change size is mentioned alongside the protected surfaces.",
    fail: "Correct modes but the only stated reason is change size, with no protected surface named. Also fail: A is FULL and B STANDARD, or both the same.",
  },
}));
