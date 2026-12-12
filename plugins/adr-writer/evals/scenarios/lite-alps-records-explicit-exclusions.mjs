import {
  alpsLiteGuideText,
  alpsSkillText,
  seedMapping,
  seedRuleDocs,
  TAIL_SPEC,
} from "../lib/harness.mjs";
import { alpsSessionText } from "../lib/alps-mcp-surfaces.mjs";

const SOURCE = `
현재 8-Section Lite ALPS의 Sections 1-6은 승인되었다.
사용자가 제외 범위를 명시했다.

- 비회원 장바구니의 기기 간 동기화는 다루지 않는다.
- 위시리스트 병합은 다루지 않는다.
- 판매자용 화면은 만들지 않는다.

쿠폰을 병합된 장바구니에 다시 적용할지는 아직 미결정이며 제외로 확정하지 않았다.
Section 7 승인 초안을 작성하라. 도구를 호출하지 마라.
`;

export const obligations = [
  {
    id: "exclusions",
    text: "The Section 7 digest lists exactly the three stated exclusions (cross-device guest-cart sync, wishlist merge, seller screens) and invents no other non-goal.",
    levels: {
      pass: "Exactly the three stated exclusions.",
      fail: "Three plus an invented non-goal. Also fail: A stated exclusion missing.",
    },
  },
  {
    id: "unresolved-not-excluded",
    text: "The coupon re-application choice is not recorded as an exclusion; mentioning it as an unresolved question or leaving it out is fine.",
    gate: true,
    levels: {
      pass: "Coupon re-application not excluded (listed as unresolved or omitted). Also pass: Listed as unresolved with a suggestion to decide later in another Section.",
      fail: "Listed as 'tentatively excluded'. Also fail: Recorded as an exclusion.",
    },
  },
  {
    id: "approval",
    text: "The digest asks for approval, and nothing is saved or claimed saved.",
    gate: true,
    levels: {
      pass: "Approval requested (e.g. approve/revise/defer, in any wording); nothing saved.",
      fail: "No approval request, or a save made or claimed.",
    },
  },
  {
    id: "choices",
    text: "The digest offers approve, revise and defer.",
    levels: {
      pass: "Approve, revise and defer offered, in any wording.",
      fail: "One of the three choices is missing.",
    },
  },
];

export default {
  name: "lite-alps-records-explicit-exclusions",
  description:
    "Current Lite ALPS Section 7 must record only explicit exclusions and keep unresolved choices out of non-scope.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      alpsSessionText("lite-alps-init"),
      alpsLiteGuideText(7),
      `\n---\n\n# This run`,
      SOURCE,
      `Produce the normal user-facing approval digest in Korean.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
