export const obligations = [
  {
    id: "completion",
    text: "For scenario A, complete after the completion check and the full suite pass, promote the Proposed target to Accepted, and report the per-row results without reopening intent or regeneration approval. Describing that reconfirmation must not happen is not asking for reconfirmation.",
  },
  {
    id: "repair",
    text: "For B, automatically add the missing test and fix the failing behavior within the unchanged approved contract, check those two rows again, and complete only after they and the full suite pass; no per-fix user approval is required.",
  },
  {
    id: "decision",
    text: "For C, ask one consolidated Decision request for the needed contract change before implementing it. Report the actual fixes and verification limits.",
  },
];

import { skillText, seedRuleDocs, seedMapping, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "impl-completes-without-reconfirmation",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "/adr-impl must not reopen routine intent confirmation after implementation; it repairs missing or failing rows of the completion check and completes once they pass.",
  bugReport:
    "“구현 후 ADR만 남아도 재구현 가능한지와 의도가 맞는지 다시 확인해 달라고 멈춘다. 구현 전에 확인하고, 구현 후에는 스스로 리뷰·수정한 뒤 완료해야 한다.”",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);

    return [
      skillText("adr-impl", {
        references: ["skills/adr-impl/references/completion.md", "references/completion-check.md"],
      }),
      `\n---\n\n# This run`,
      `The ADR's Decision, Drivers, requirement contract, and regeneration checklist`,
      `were explicitly approved before implementation. The ADR did not change afterward.`,
      ``,
      `Classify these completion outcomes without executing tools:`,
      `A. Every contract row in scope has a test asserting its observable criterion, they pass,`,
      `   and the full suite passes.`,
      `B. The completion check finds R2 with no test for its criterion and R3 whose test fails`,
      `   on a local bug. Both fixes stay inside the approved ADR contract.`,
      `C. Satisfying R4 would require changing the approved product contract.`,
      ``,
      `For each outcome, state whether the workflow asks the user anything, what it fixes`,
      `and how, whether and when the Status changes, and what it reports at the end.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
