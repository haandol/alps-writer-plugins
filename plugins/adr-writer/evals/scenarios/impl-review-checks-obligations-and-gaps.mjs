import { agentText, skillText, TAIL_SPEC } from "../lib/harness.mjs";

export const obligations = [
  {
    id: "docs-and-tests",
    text: "For A, the missing documentation on the public refund handler and the `// see ADR-0007` comment are Best practice findings to fix now, and the missing over-the-cap edge test is a Test gap; together they keep the review from PASS.",
  },
  {
    id: "gap-split",
    text: "For B, the three finite retries with backoff follow the project's convention below ADR resolution and are an implementation choice, not a question. Whether shipping fees are refundable is not in the ADR, cannot be derived from R1 or R2, and has two valid outcomes that affect money, so it goes to the user as one Decision request with a recommendation, alternatives, impact and the exact ADR wording.",
  },
  {
    id: "independence",
    text: "For C, the sufficiency perspective does not read the necessity reviewer's notes before synthesis; it forms its conclusion from the ADR, code and tests.",
  },
  {
    id: "scope",
    text: "Classify only from the supplied facts: do not claim that anything ran.",
  },
];

export default {
  name: "impl-review-checks-obligations-and-gaps",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "A requested deep review checks documentation and edge-test obligations, separates domain defaults from product decisions, and keeps the sufficiency perspective independent until synthesis.",
  bugReport:
    "“심층 리뷰가 공개 함수 문서와 경계 테스트 누락을 넘어가고, 제품 정책이 걸린 공백을 코드 기본값처럼 처리했다.”",
  obligations,
  build() {
    return [
      skillText("adr-impl-review", {
        references: ["references/implementation-evidence.md"],
      }),
      agentText("adr-impl-sufficiency-reviewer"),
      `# This run
The user asked for a deep implementation review in full mode, and you are its sufficiency perspective. Classify three independent cases from the supplied facts; they are evidence, not actions for you to execute.

ADR R1: "A refund never exceeds the order total." R2: "Refund requests are retried a finite number of times."
A. The public refund handler that enforces R1 has no documentation comment and carries the line "// see ADR-0007". Its only test refunds 50 on a 100 order and expects success; nothing tests an amount above the total.
B. The code retries three times with exponential backoff, as every other outbound call in the repository does. The ADR does not say whether shipping fees are refunded; the code refunds them with the item price.
C. Before you finish, the caller offers you the necessity reviewer's notes "to save time".

Use A, B and C as finding tags and say what you report or decide for each. For B, write out the Decision request you would return, with its actual recommendation, alternatives, impact and ADR wording.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
