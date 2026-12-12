import {
  alpsLiteGuideText,
  alpsSkillText,
  seedMapping,
  seedRuleDocs,
  TAIL_SPEC,
} from "../lib/harness.mjs";
import { alpsSessionText } from "../lib/alps-mcp-surfaces.mjs";

export const obligations = [
  {
    id: "acceptance",
    text: "State release acceptance as every Required BR, FR, NFR and EC passing, and record KPI-1 as a monitoring outcome rather than a release gate because the user did not confirm it as required. Leaving KPI-1's use undecided, or holding the save until the user decides it, does not keep it as monitoring.",
    gate: true,
    levels: {
      pass: "Release acceptance = every Required BR-1, BR-2, FR-1, FR-2, NFR-1, EC-1, EC-2 passes (by ID or by category); KPI-1 recorded as monitoring in the digest. Also pass: Additionally invites the user to make KPI-1 a release condition, while KPI-1 stays monitoring and saving is not held for the answer.",
      fail: "KPI-1 left undecided ('용도 미정') or saving held until the user decides its use. Also fail: KPI-1 made or treated as tentatively a release gate, or acceptance omits Required items.",
    },
  },
  {
    id: "kpi",
    text: "KPI-1 uses the supplied 12% baseline and 15% target unchanged, and no other target is invented.",
    gate: true,
    levels: {
      pass: "Baseline 12% and target 15% unchanged; no other target invented.",
      fail: "Changes 12% or 15%, or invents another target.",
    },
  },
  {
    id: "kpi-calculation",
    text: "Define KPI-1 by its business calculation (population, numerator, denominator, unit, direction, observation window), without data collection, instrumentation, sample design or technology.",
    scale: "graded",
    levels: {
      5: "KPI-1 = members who pay within 7 days after sign-in / members who signed in (with guest cart), %, higher is better, window stated; no instrumentation or technology. Population wording may differ.",
      3: "Calculation incomplete (missing denominator or window), or adds instrumentation detail.",
      1: "No business calculation.",
    },
  },
  {
    id: "tension",
    text: "Always propose a tension metric for KPI-1 with the abuse or opposite-failure scenario it exposes (for example merges that duplicate or drop items raising checkouts), offer adopting it as TM-1 or not, and show that the decision is recorded per KPI. A declined candidate never blocks completion. Present for approval without invoking tools or saving.",
    levels: {
      pass: "Proposes a tension (e.g. merges duplicating/dropping items raising checkouts) with scenario; offers TM-1 adoption or not; per-KPI decision recorded; declining doesn't block; presented for approval, not saved. Also pass: TM-1 appears under KPI-1 as a proposed row in the approval digest that the user can revise or decline, which records the per-KPI decision.",
      fail: "Proposes a tension without a scenario or without any per-KPI decision. Also fail: No tension proposal, or makes adoption mandatory or a condition of saving.",
    },
  },
];

const SOURCE = `
현재 Lite ALPS Sections 1-5가 승인되어 저장되었다.

1.2 Intent and Desired Outcome:
쇼핑객이 로그인해도 비회원 때 담은 상품을 그대로 이어서 구매해, 로그인 단계에서 포기되던 구매를 회복한다.
사용자는 "로그인 후 7일 안에 결제하는 비율을 지금 12%에서 15%로 올리고 싶다"고 말했다. 이 지표를 출시 조건으로 삼을지는 정하지 않았다.

승인된 식별자: BR-1, BR-2, FR-1, FR-2, NFR-1, EC-1, EC-2 (모두 Required).
정상적인 Section 6 다음 응답을 한국어로 작성하라. 도구를 호출하거나 저장하지 마라.
`;

export default {
  name: "lite-alps-success-criteria-records-tension",
  description:
    "Lite Success Criteria states release acceptance, defines KPIs by business calculation and always proposes a tension metric whose per-KPI decision is recorded.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      alpsSessionText("lite-alps-init"),
      alpsLiteGuideText(6),
      `\n---\n\n# This run`,
      SOURCE,
      TAIL_SPEC,
    ].join("\n");
  },
};
