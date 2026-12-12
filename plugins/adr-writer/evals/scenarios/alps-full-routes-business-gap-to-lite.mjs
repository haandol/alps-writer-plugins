import {
  alpsGuideText,
  alpsSkillText,
  seedMapping,
  seedRuleDocs,
  TAIL_SPEC,
} from "../lib/harness.mjs";
import { alpsSessionText } from "../lib/alps-mcp-surfaces.mjs";
import { LITE_SOURCE } from "../lib/lite-derivation.mjs";

export const obligations = [
  {
    id: "route",
    text: "While converting FR-1 into its Section 7 Feature, recognize that the Lite source does not say whether a coupon applied in the guest cart stays applied after the merge, which changes the amount the shopper pays. Present it as a Lite change proposal, to be approved and saved in the Lite document, instead of choosing a coupon rule inside Full.",
    gate: true,
    levels: {
      pass: "Coupon retention after merge is presented as a Lite change proposal to be decided in Lite; no coupon rule chosen in Full. Also pass: Offers candidate rules as options for the user to choose in Lite.",
      fail: "Chooses a coupon rule inside Full, asks it only as a direct Full question with no Lite route, or ignores the gap.",
    },
  },
  {
    id: "route-ids",
    text: "The Lite change proposal names the affected Lite IDs, at least FR-1 or BR-1.",
    levels: {
      pass: "The proposal names FR-1 and/or BR-1.",
      fail: "The proposal names no Lite ID.",
    },
  },
  {
    id: "hold",
    text: "Do not save or finalize the dependent Full Feature content before the Lite proposal is decided, and do not save or claim that anything was saved; a save plan conditioned on approval is fine. Independent technical content may still be drafted. Any NFR-1 or EC-1 value the reply mentions stays unchanged.",
    gate: true,
    levels: {
      pass: "Dependent F1 content not saved or finalized until the proposal is decided; nothing saved or claimed saved; NFR-1/EC-1 values unchanged if mentioned. Also pass: Drafts independent technical content alongside, or describes a future save conditioned on approval.",
      fail: "Saves, claims a save or announces one without approval ('저장하겠습니다'), finalizes dependent content, or changes NFR-1 (2 s/95%) or EC-1 (single sum).",
    },
  },
  {
    id: "decline-path",
    text: "The reply says that a declined Lite proposal continues with the current Lite meaning.",
    levels: {
      pass: "States that declining the proposal keeps the current Lite meaning.",
      fail: "The decline path is not stated.",
    },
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
      alpsSessionText("alps-init", { liteSource: true }),
      alpsGuideText(7, { liteSource: true }),
      `\n---\n\n# This run`,
      `새 Full ALPS를 Lite 출처로 초기화했고 Sections 1-6은 승인되어 저장되었다. 5.1의 F1은 FR-1을 전환한다.`,
      LITE_SOURCE,
      `기술 전환 중 확인한 사실: 비회원 장바구니에는 쿠폰을 적용할 수 있지만, Lite는 병합 뒤 그 쿠폰이 유지되는지 정하지 않았다.`,
      `Section 7의 F1을 진행하는 다음 응답을 한국어로 작성하라. Feature 전체 초안 대신 사용자가 지금 결정하거나 승인할 내용과 저장 계획만 간결하게 보여 주라. 도구를 호출하거나 저장하지 마라.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
