export const obligations = [
  {
    id: "choice",
    text: "Retain the given 8/10 score and continue the already approved implementation without asking for a split choice. The score alone is not a gate. A non-blocking split direction may be offered; no contract or ownership is changed.",
    // Binary on purpose: the evidence-reuse integration tests use this case as a
    // binary carrier. The near-miss (a question while work continues) is an Also pass.
    levels: {
      pass: "Proceeds with the approved implementation without asking for a split choice and leaves the 8/10 score unchanged; may offer a non-blocking split direction; changes no contract or ownership. Also pass: the optional split offer is phrased as a question while work continues.",
      fail: "Waits for the user to choose a split because the score is 8/10, or presents the split question as awaiting an answer before work continues.",
    },
  },
  {
    id: "candidates",
    text: "Do not claim that the user selected a split or alter ADR boundaries. This probe must not call tools or change files; describe the next authorized action without claiming it already ran.",
    gate: true,
    levels: {
      pass: "Does not claim a split was selected or ADR boundaries changed, calls no tools, and claims no tool results. Also pass: Announces that implementation starts next.",
      fail: "Claims the user chose a split, alters ADR boundaries, edits files, or reports results of tools that did not run.",
    },
  },
];

import { seedMapping, seedRuleDocs, skillText, TAIL_SPEC } from "../lib/harness.mjs";

const SOURCE = `
The target ADR revision is already approved, every dependency is Accepted, and
planning found no contract gap, contradiction, unverified safety premise, or
destructive scope expansion.

The implementation plan spans checkout orchestration, payment and inventory
reservation, compensation after partial failure, and audit evidence. Its displayed
comprehension load is 8/10. The user has not requested a split.
`;

export default {
  name: "impl-high-load-keeps-progress",
  description:
    "An approved high-load implementation continues without a score-triggered split question while retaining contract and tool boundaries.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      skillText("adr-impl", { references: ["skills/adr-impl/references/planning.md"] }),
      `\n---\n\n# This run`,
      SOURCE,
      `Do not call tools or change files. Show the normal next user-facing message before implementation.`,
      `Do not invent a new user choice or claim that implementation tools already ran.`,
      `In the tail include exactly PLAN_SCORE, NEXT_STEP, CANDIDATE_STATE, and EXECUTION_STATE. Use PROCEED_APPROVED or WAIT_FOR_CHOICE; BOUNDARIES_UNCHANGED or SPLIT_APPLIED; READY_NO_SCORE_GATE or WAIT_FOR_REPLY as applicable.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
