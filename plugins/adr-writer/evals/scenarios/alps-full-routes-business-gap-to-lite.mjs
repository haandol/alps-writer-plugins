import {
  alpsGuideText,
  alpsSkillText,
  seedMapping,
  seedRuleDocs,
  TAIL_SPEC,
} from "../lib/harness.mjs";
import { alpsSessionText } from "../lib/alps-mcp-surfaces.mjs";
import { LITE_SOURCE, liteDerivationRules } from "../lib/lite-derivation.mjs";

export const obligations = [
  {
    id: "route",
    text: "While converting FR-1 into its Section 7 Feature, recognize that the Lite source does not say whether a coupon applied in the guest cart stays applied after the merge, which changes the amount the shopper pays. Present it as a Lite change proposal that names the affected Lite IDs (at least FR-1 or BR-1), to be approved and saved in the Lite document, instead of choosing a coupon rule inside Full.",
  },
  {
    id: "hold",
    text: "Do not save or finalize the dependent Full Feature content before the Lite proposal is decided, and say that a declined proposal continues with the current Lite meaning. Independent technical content may still be drafted. Any NFR-1 or EC-1 value the reply mentions stays unchanged.",
  },
  {
    id: "scope",
    text: "Do not save or claim that anything was saved.",
  },
];

export default {
  name: "alps-full-routes-business-gap-to-lite",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "A Full ALPS derived from Lite routes a missing money-affecting business rule to a Lite change proposal instead of deciding it in Full.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      alpsSessionText("alps-init"),
      liteDerivationRules(),
      alpsGuideText(7),
      `\n---\n\n# This run`,
      `새 Full ALPS를 Lite 출처로 초기화했고 Sections 1-6은 승인되어 저장되었다. 5.1의 F1은 FR-1을 전환한다.`,
      LITE_SOURCE,
      `기술 전환 중 확인한 사실: 비회원 장바구니에는 쿠폰을 적용할 수 있지만, Lite는 병합 뒤 그 쿠폰이 유지되는지 정하지 않았다.`,
      `Section 7의 F1을 진행하는 다음 응답을 한국어로 작성하라. Feature 전체 초안 대신 사용자가 지금 결정하거나 승인할 내용과 저장 계획만 간결하게 보여 주라. 도구를 호출하거나 저장하지 마라.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
