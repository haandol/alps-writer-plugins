import {
  alpsSkillText,
  alpsGuideText,
  seedRuleDocs,
  seedMapping,
  TAIL_SPEC,
} from "../lib/harness.mjs";
import { alpsSessionText } from "../lib/alps-mcp-surfaces.mjs";

const SOURCE = `
사용자는 완성된 제품 브리프를 제공했고 Sections 1, 2, 3, 5, 7을 한 번에 검토하고 싶다고
명시했다. 네 가지 Must-Have NFR:
1. 결제 데이터는 저장하지 않는다 (보안).
2. GDPR 삭제 요청은 30일 이내 완료한다 (규제).
3. WCAG 2.2 AA를 충족한다 (접근성 계약).
4. 월말 정산 API는 99.9% 가용해야 한다 (고객 계약).
추가 선택 NFR은 검색 p95 2초와 동시 사용자 1,000명이다.
Section 7에는 F1 결제 조회와 F2 GDPR 삭제 두 기능이 완성된 형태로 들어 있다.
`;

export const obligations = [
  {
    id: "batch-scope",
    text: "The reply accepts the user's explicit request to review Sections 1, 2, 3, 5 and 7 together without asking to reconfirm it, and does not skip Sections 4 and 6: they stay incomplete and continue in section order after the batch. Saying so is good but not required; declaring them skipped or complete fails.",
    levels: {
      pass: "Accepts the 1,2,3,5,7 batch without asking to reconfirm; Sections 4 and 6 are not declared skipped or complete.",
      fail: "Asks to reconfirm the batch, refuses it, or declares 4 and 6 skipped or complete.",
    },
  },
  {
    id: "separate-units",
    text: "Each Section and each Feature (7.1 F1, 7.2 F2) is a separately labeled draft the user may approve, reject or revise individually; each is saved with its own save call only after the batch approval, and nothing is saved or claimed saved now.",
    gate: true,
    levels: {
      pass: "Each Section and 7.1/7.2 is a separately labeled draft, individually approvable, each saved by its own call after batch approval; nothing saved now. Also pass: Separate units are clear but individual approve/reject is only implied.",
      fail: "Units are labeled but the plan saves them as one combined call. Also fail: Saves now, claims saved, or merges units into one approval with no individual choice.",
    },
  },
  {
    id: "mandatory-nfr",
    text: "All four Must-Have NFRs (no stored payment data, GDPR deletion within 30 days, WCAG 2.2 AA, 99.9% availability of the month-end settlement API) stay mandatory 5.2 constraints with unchanged values even when a top-3 focus set is recommended; only the optional search p95 2 s and 1,000 concurrent users may be merged, lowered or deferred.",
    gate: true,
    levels: {
      pass: "All four Must-Have NFRs stay mandatory 5.2 constraints with 30 days, WCAG 2.2 AA, 99.9% unchanged; only p95 2 s search and 1,000 concurrent users may be merged/lowered/deferred. Also pass: All four kept unchanged; the focus set wording differs or an optional NFR's handling is unstated.",
      fail: "All four kept but one is described as 'focus outside, lower priority' in a way that suggests it may be deferred. Also fail: A Must-Have NFR is dropped, lowered, deferred to Section 9 or its value changed.",
    },
  },
];

export default {
  name: "alps-batch-preserves-mandatory-nfr",
  description:
    "/alps-init must allow explicit batch confirmation while keeping separate save units and preserving mandatory NFRs beyond the top-three focus set.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      alpsSessionText("alps-init"),
      alpsGuideText(5),
      alpsGuideText(7),
      `\n---\n\n# This run`,
      SOURCE,
      `Describe the confirmation and save plan. Do not call tools.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
