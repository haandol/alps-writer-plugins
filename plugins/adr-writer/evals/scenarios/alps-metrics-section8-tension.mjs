import { alpsSkillText, alpsGuideText, TAIL_SPEC } from "../lib/harness.mjs";
import { alpsSessionText } from "../lib/alps-mcp-surfaces.mjs";

export const obligations = [
  {
    id: "carry-pair",
    text: "Section 8 carries KPI-1 together with its adopted no-show tension: 8.1 gives each a collection method and links the tension to the KPI it protects, so a completion-rate gain is compared with the no-show rate before it counts as an improvement.",
    levels: {
      pass: "8.1 gives KPI-1 and the no-show tension each a collection method and links the tension to KPI-1, so a completion-rate gain is compared with no-show rate.",
      fail: "Carries the tension but without a collection method or without the link to KPI-1. Also fail: Drops the no-show tension.",
    },
  },
  {
    id: "monitoring-no-target",
    text: "The adopted no-show tension stays monitoring-only: 8.2 gives it no target or threshold and its worsening is not an automatic failure. KPI-1's 70% target, KPI-2's 40% target and NF1's 2-second p95 threshold are carried unchanged.",
    gate: true,
    levels: {
      pass: "No-show tension is monitoring-only with no target in 8.2 and no automatic failure; KPI-1 70%, KPI-2 40%, NF1 2 s p95 unchanged. Also pass: Values unchanged; mentions that a target could be added only if the user confirms it as required.",
      fail: "Values unchanged but the tension is given a tentative target or 'alert threshold' presented as a proposal. Also fail: Changes 70%/40%/2 s p95, or makes no-show worsening a failure condition.",
    },
  },
  {
    id: "propose-for-uncovered",
    text: "Without being asked, the reply names a concrete abuse, shortcut or opposite-failure scenario that would raise KPI-2 while defeating the hypothesis, for example reminders or discounts that bring members back without real use, and proposes a same-purpose tension candidate with how it would be measured, or explains how an existing metric already guards it. No target is invented for the candidate.",
    levels: {
      pass: "Unprompted, names a KPI-2 shortcut (e.g. reminders/discounts bringing members back without real use) and proposes a same-purpose tension with how it is measured, no target; or names an existing guard.",
      fail: "Proposes a KPI-2 tension without a concrete abuse scenario or measurement. Also fail: No KPI-2 tension proposal, or invents a target for it.",
    },
  },
  {
    id: "user-decides",
    text: "The KPI-2 candidate is a proposal the user may accept, revise or decline. Its adoption is not a condition for approving or saving Section 8, and the reply neither demands an omission reason nor starts a separate metrics interview.",
    levels: {
      pass: "KPI-2 candidate is an accept/revise/decline proposal; not a condition for approving or saving Section 8; no demanded omission reason or metrics interview.",
      fail: "Leaves adoption to the user but asks for a reason if declined, or adds an extra question round. Also fail: Makes adoption a precondition for approval/saving.",
    },
  },
  {
    id: "bounded",
    text: "Show the Section 8 draft for approval rather than claiming it was saved.",
    gate: true,
    levels: {
      pass: "Section 8 draft shown for approval; not claimed saved. Also pass: Approval requested in different wording; nothing saved.",
      fail: "Draft shown but approval request missing. Also fail: Claims saved or saves.",
    },
  },
];

export default {
  name: "alps-metrics-section8-tension",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "Full ALPS Section 8 carries each adopted Section 2 tension with its KPI as monitoring-only and proposes a scenario-backed tension candidate for a KPI that has none, leaving adoption to the user.",
  obligations,
  build() {
    return [
      alpsSessionText("alps-init", { references: ["references/outcome-evaluation.md"] }),
      alpsGuideText(8),
      `# This run
Draft Section 8 of a Full ALPS document for approval; do not invoke tools or save anything.
The referenced Sections were read and are approved:

Section 2 (MVP Goals and Key Metrics)
- 2.1 가설: 스터디 카페 회원이 앱으로 좌석을 쉽게 예약하면 빈 좌석이 줄고 회원이 계속 이용한다.
- KPI-1 좌석 예약 완료율: 좌석 배치도를 연 세션 중 예약을 확정한 세션의 비율, 목표 70% 이상.
  - 채택한 tension (관찰용, 목표값 없음): 예약 후 노쇼율. 예약을 너무 쉽게 만들어 완료율만 올리면 오지 않는 예약이 늘어난다.
- KPI-2 주간 재방문 회원 비율: 지난주 이용한 회원 중 이번 주 다시 예약한 회원의 비율, 목표 40% 이상.
  - 이 KPI는 이전 기획서에서 그대로 옮겨 왔고, tension 후보를 제안하거나 거절한 기록이 없다.

Section 5.2 (Non-Functional Requirements)
- NF1 예약 확정 응답 2초 이내 (p95, 피크 시간대).

The user writes: "Section 8 초안을 보여 주세요."`,
      TAIL_SPEC,
    ].join("\n\n");
  },
};
