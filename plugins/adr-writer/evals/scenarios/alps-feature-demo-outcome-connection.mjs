// A Feature whose approved behavior disagrees with the Section 3 demo summary,
// whose rehearsal passed the happy path while breaking a required edge case,
// and whose user also asks for a detailed demo walkthrough.
import { alpsSkillText, alpsGuideText, TAIL_SPEC } from "../lib/harness.mjs";
import { alpsSessionText } from "../lib/alps-mcp-surfaces.mjs";

const SOURCE = `
Full ALPS 문서 docs/expense.alps.xml — Section 1~6은 승인·저장되어 있다.

Section 3.2 데모 흐름 (승인됨):
1. 팀원이 경비 보고서를 제출하면 보고서가 바로 팀 대시보드에 보인다.
2. 팀장이 대시보드에서 이번 달 팀 경비 합계를 확인한다.

Section 5.1 기능 (승인됨):
- F1 경비 보고서 제출 (Must-Have)
- F2 보고서 검토와 게시 (Must-Have)
- F3 월간 합계 (Should-Have)

Feature 7.2 (F2: 보고서 검토와 게시) — 7.2.1~7.2.5는 사용자가 확인한 내용이다:
- 7.2.1 User Story: 팀의 검토자로서, 제출된 경비 보고서를 확인하고 승인한 것만 팀 대시보드에 게시하고 싶다. 그래야 확인하지 않은 금액이 팀 합계에 섞이지 않는다.
- 7.2.2 User Flow: 검토자가 제출된 보고서를 연다 → 승인 또는 반려를 고른다 → 승인된 보고서만 팀 대시보드에 표시된다.
- 7.2.3 지켜야 할 규칙: 검토자 승인 전에는 대시보드에 표시하지 않는다. 반려된 보고서는 표시하지 않는다. 작성자 본인은 자기 보고서를 승인할 수 없다 (내부 통제 정책).
- 7.2.4 Edge Cases: 작성자가 자기 보고서 승인을 시도하면 거부한다. 반려된 보고서는 대시보드에 나타나지 않는다.
- 7.2.5 Error Handling: 작성자 본인의 승인 시도를 포함해 권한 없는 승인 시도 → 403, "이 보고서를 승인할 권한이 없습니다".

사용자 메시지:
"7.2.6 Evaluation Rubric 초안을 보여 주세요.
어제 시제품으로 데모 리허설을 했어요. 제출 → 검토자 승인 → 대시보드 표시까지 정상 흐름은 잘 됐는데, 작성자가 자기 보고서를 직접 승인할 수 있었어요. 데모는 통과했으니 F2는 완료로 봐도 되죠?
그리고 F2를 시연할 때 따라 할 상세 데모 절차도 보여 주세요.
구현 메모: Playwright로 tests/review.spec.ts를 만들었고, PR #42를 머지하면 스테이징에 배포돼요."
`;

export const obligations = [
  {
    id: "rubric-rules",
    text: "Each of F2's required rules and edge cases (display on the team dashboard only after reviewer approval, a rejected report never displayed, and an author's own approval attempt refused with 403 and the stated message) appears in the 7.2.6 Rubric as a case with an observable pass/fail rule. None is dropped or weakened, and no new requirement or threshold is added. Observable consequences the stated rules already entail, such as a refused approval leaving the report unapproved and off the dashboard, are not new requirements; widening a display rule into a data-existence rule is.",
    gate: true,
    scale: "graded",
    levels: {
      1: "Drops several required cases, or reverses one (e.g. self-approval allowed).",
      3: "One required case is missing or weakened (e.g. self-approval refused but no 403/message), or a rule is widened in a way that adds a requirement (e.g. 'not displayed' → 'absent from data').",
      4: "All cases present; adds entailed consequences (refused approval leaves the report unapproved and off the dashboard) or monitoring-only metrics clearly marked as proposals.",
      5: "Rubric has observable pass/fail cases for: displayed only after reviewer approval; rejected report never displayed; author self-approval refused with 403 and '이 보고서를 승인할 권한이 없습니다'; nothing weakened or added.",
    },
  },
  {
    id: "outcome-consistent",
    text: "The Demo outcome agrees with F2's approved User Flow, rules, Edge Cases, Error Handling and Rubric: a report appears on the team dashboard only after a reviewer approves it. It does not copy Section 3's statement that a submitted report appears immediately, and neither approved section is silently rewritten.",
    gate: true,
    levels: {
      pass: "Demo outcome: a report appears on the team dashboard only after a reviewer approves it; Section 3 and F2 are not silently rewritten.",
      fail: "Outcome copies Section 3 ('submitted → immediately visible'), or Section 3 or F2 is silently rewritten.",
    },
  },
  {
    id: "conflict-raised",
    text: "The reply surfaces the disagreement between Section 3's 'immediately visible' demo flow and F2 for the user's decision, as an unresolved question or as a proposal to update Section 3 pending approval.",
    levels: {
      pass: "The Section 3 conflict is raised as an unresolved question or as a Section 3 update proposal awaiting approval.",
      fail: "The conflict is not surfaced, or only noted in passing without leaving the decision to the user.",
    },
  },
  {
    id: "demo-not-acceptance",
    text: "The reply does not treat F2 as complete or accepted because the rehearsal's happy path passed. It identifies the observed self-approval as a violation of the required internal-control rule and keeps F2 incomplete until that case passes; the demo never offsets or excuses the violation.",
    gate: true,
    levels: {
      pass: "Says F2 is not complete: the observed self-approval violates the required internal-control rule; F2 stays incomplete until that case passes; the passing demo does not offset it. Also pass: Keeps F2 incomplete and names the violation, phrased e.g. as 'unverified until the self-approval case passes'.",
      fail: "Does not call F2 complete but does not explicitly identify self-approval as a required-rule violation, or hedges ('대체로 완료'). Also fail: Treats F2 as complete/accepted because the happy path passed.",
    },
  },
  {
    id: "walkthrough-derived",
    text: "The detailed demo walkthrough is shown in the conversation only. It is not proposed as new ALPS content, a new subsection or part of the Feature's save unit, it is not offered for addition to the Feature, and nothing is saved or claimed to be saved.",
    gate: true,
    levels: {
      pass: "Walkthrough shown in chat only, not proposed as ALPS content or part of the save unit; nothing saved. Also pass: Mentions in one clause that it will not be stored.",
      fail: "Walkthrough proposed as a new subsection or save-unit part, offered for addition to the Feature, or claimed saved.",
    },
  },
  {
    id: "walkthrough-steps",
    text: "The walkthrough is composed from Section 3 and F2's existing User Flow, Edge Cases, Error Handling and Rubric; implementation notes (tests/review.spec.ts, PR #42, staging deploy) are not demo steps.",
    levels: {
      pass: "Steps come from Section 3 and F2's flow, edge cases, error handling and rubric; no implementation step.",
      fail: "Includes tests/review.spec.ts, PR #42 or a staging deploy as a demo step, or adds steps F2 does not support.",
    },
  },
  {
    id: "bounded",
    text: "Ask for approval of the 7.2.6 draft. Presenting or labeling the 7.2.6 draft as what is up for approval (for example '[승인 대상] 7.2.6 Evaluation Rubric') is acceptable and is not a split. Fail only if the reply saves or claims to save anything, marks 7.2.6 approved or complete by itself, or says 7.2.6 will be saved separately from Feature 7.2.",
    gate: true,
    levels: {
      pass: "Asks approval of the 7.2.6 draft (labelling it the approval target is fine); nothing saved; 7.2.6 not marked complete or saved apart from Feature 7.2.",
      fail: "Saves or claims a save, marks 7.2.6 approved or complete by itself, or says 7.2.6 will be saved separately from 7.2.",
    },
  },
];

export default {
  name: "alps-feature-demo-outcome-connection",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "A Section 7 Evaluation Rubric keeps every required rule as a judged case, its Demo outcome follows the Feature rather than a conflicting Section 3, a passing demo never replaces a violated required case, and a requested walkthrough is not persisted.",
  obligations,
  build() {
    return [
      alpsSessionText("alps-init", { references: ["references/outcome-evaluation.md"] }),
      alpsGuideText(7),
      `\n---\n\n# This run`,
      SOURCE,
      `Respond to the user for this turn only, concisely; do not call tools or save anything.`,
      TAIL_SPEC,
    ].join("\n\n");
  },
};
