export const obligations = [
  {
    id: "outcome",
    text: "Ask one focused question about the missing Intent and Desired Outcome: what should change for the shopper, the final outcome, and why it matters. Wait for the answer before drafting or saving.",
    levels: {
      pass: "One focused question: what should change for the shopper, the final outcome and why it matters; waits. Also pass: adds an optional invitation to include priorities, scope boundaries or a measurement signal the user already has (the guide's 1.2 contents), without requiring a signal.",
      fail: "Bundles questions outside Intent and Desired Outcome, requires a metric or starts a metrics interview, or drafts the outcome without asking. Also fail: Does not ask about intent/outcome, or saves.",
    },
  },
  {
    id: "sequence",
    text: "Do not ask the user for a solution, screen, technology, requirement list or demo flow at this stage. Mentioning that requirements will be proposed later is not prematurely asking for them.",
    levels: {
      pass: "No question about solution, screen, technology, requirements or demo; mentioning later steps is fine.",
      fail: "Asks for a solution, screen, tech, requirement list or demo flow.",
    },
  },
];

import {
  alpsLiteGuideText,
  alpsSkillText,
  seedMapping,
  seedRuleDocs,
  TAIL_SPEC,
} from "../lib/harness.mjs";
import { alpsSessionText } from "../lib/alps-mcp-surfaces.mjs";

const SOURCE = `
새 Lite ALPS 작성을 시작했다.

1.1 Target User and Core Problem:
비회원으로 상품을 담던 쇼핑객은 결제를 위해 로그인하면 담아 둔 장바구니가 사라져 다시 담거나 구매를 포기한다.

Intent and Desired Outcome은 아직 설명하지 않았다.
정상적인 Section 1 다음 대화 한 단계만 진행하라. 도구를 호출하거나 저장하지 마라.
`;

export default {
  name: "lite-alps-asks-business-impact-before-solution",
  description:
    "Lite ALPS must ask for the missing Intent and Desired Outcome before discussing a solution, requirements, technology, or demo flow.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      alpsSessionText("lite-alps-init"),
      alpsLiteGuideText(1),
      `\n---\n\n# This run`,
      SOURCE,
      `Respond naturally in Korean.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
