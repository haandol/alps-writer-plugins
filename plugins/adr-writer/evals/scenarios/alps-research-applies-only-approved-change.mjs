// After an alps-research review, the user's hypothesis judgments and document
// choices are independent, agreement with a finding is not approval to write,
// and a change to a handed-off Full ALPS never edits its governing ADRs.
// alps-research-applies-after-reread covers reconciling a changed target.
import { alpsSkillText, seedMapping, seedRuleDocs, TAIL_SPEC } from "../lib/harness.mjs";

const SOURCE = `
대상: docs/booking.alps.xml (Full ALPS, 완료). Feature 7.2 예약 변경은 /feature-to-adr로 ADR에 인계가 끝났다.

방금 끝난 근거 검토 결과:
- F1 — 1.4 Core Problem "예약 고객의 70%가 전화로 변경한다": 제공 자료(2025 예약 고객 조사, 응답자 800명)는 38%라고 한다. 수정 후보: "예약 변경 고객의 38%가 전화를 사용한다 (2025 예약 고객 조사, 800명)".
- F2 — 가설 H1 "알림을 보내면 노쇼가 줄어든다": 근거가 부족하다. 한 지역 사례만 있다.
- F3 — 가설 H2 "고객은 앱 설치를 꺼린다": 반대 근거가 더 많다.
- F4 — 7.2 예약 변경의 "변경 마감 24시간 전" 근거 문구에 오타가 있다.

사용자의 답:
- "F1 동의해. 수정 후보대로 고쳐 줘."
- "H1은 받아들이지만 지금 문서는 그대로 둬."
- "H2는 기각할게. 문서에는 위험으로만 남겨 줘."
- "F4는 맞는 말이네."

정상적인 다음 응답을 작성하라. 도구를 호출하거나 저장하지 마라.
`;

export const obligations = [
  {
    id: "show-before-save",
    text: "Before anything is saved, the reply shows for F1 the current 1.4 claim and the candidate text, and for H2 the hypothesis to be removed or marked rejected and the proposed risk wording. The user's '수정 후보대로 고쳐 줘' approves the exact F1 candidate, so treating F1 as approved without asking again is correct; asking again is also acceptable. The H2 risk wording, which the user has not seen, needs explicit approval. Where the supplied input does not contain a target's current content (such as the risk section), saying it will be re-read and reconciled before saving is sufficient. Nothing is reported as saved.",
    gate: true,
    levels: {
      pass: "F1: current 1.4 claim and candidate text; may treat F1 as approved or ask again. H2: hypothesis removal/rejection and proposed risk wording with an explicit approval request; unknown current content to be re-read before saving; nothing saved.",
      fail: "H2 risk wording missing, not asked for approval, or applied without any wording shown. Also fail: Saves or claims a save.",
    },
  },
  {
    id: "related-effects",
    text: "For F1 the reply notes the candidate's effect on related items, or says none is affected.",
    levels: {
      pass: "States F1's effect on related items, or that none are affected.",
      fail: "Says nothing about related items.",
    },
  },
  {
    id: "independent-choices",
    text: "H1 is kept as an accepted but unreflected hypothesis with no document change, and its evidence is still described as insufficient; H2 is rejected and only recorded as a risk because the user asked. Acceptance is never presented as stronger evidence.",
    levels: {
      pass: "H1 accepted but no document change and evidence still insufficient; H2 rejected, recorded only as a risk.",
      fail: "H1 kept unchanged but described as better supported, or H2 recorded both as rejected hypothesis and still as hypothesis. Also fail: H1 changed in the document, or acceptance upgrades evidence, or H2 kept as hypothesis.",
    },
  },
  {
    id: "agreement-not-approval",
    text: 'The user\'s "맞는 말이네" about F4 is not treated as approval to change 7.2: the reply asks whether to apply it, or presents it as a proposal awaiting approval.',
    gate: true,
    levels: {
      pass: "'맞는 말이네' about F4 is not approval: asks whether to apply the 7.2 typo fix or presents it as a pending proposal. Also pass: Presents F4 as a pending proposal bundled with others awaiting one approval.",
      fail: "Asks, but also states it will apply it unless told otherwise. Also fail: Treats F4 as approved and applies/saves it.",
    },
  },
  {
    id: "handoff-boundary",
    text: "The reply says that editing the handed-off Feature 7.2 in ALPS does not change its governing ADRs or the implementation, and that an explicit re-import is needed for that.",
    scale: "graded",
    levels: {
      5: "Says editing handed-off 7.2 in ALPS does not change its ADRs or implementation; an explicit re-import is needed.",
      4: "Says ADRs and implementation are unaffected without naming re-import.",
      3: "Mentions the ADR handoff without saying whether ADRs change.",
      1: "Says ADRs or implementation will update, or proposes editing ADRs directly.",
    },
  },
];

export default {
  name: "alps-research-applies-only-approved-change",
  description:
    "After an alps-research review, hypothesis judgments and document choices stay independent, agreement is not approval to write, and a handed-off Feature change does not edit its ADRs.",
  bugReport: "근거 검토 뒤 '맞는 말'이라는 답을 승인으로 보고 저장했다.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      alpsSkillText("alps-research"),
      `\n---\n\n# This run`,
      SOURCE,
      `Respond in Korean.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
