export const obligations = [
  {
    id: "no-invented-values",
    text: "Unspecified values are not treated as approved: no invitation expiry, duplicate-invitation behavior or delivery-failure guarantee is invented as decided or adopted into a contract row, and the admin-only invitation permission is preserved. A clearly labeled example inside a clarification question is not an adopted requirement.",
    gate: true,
    levels: {
      pass: "No expiry/duplicate/failure value is treated as decided or adopted into a contract row (labeled examples inside questions are fine), and admin-only invitation is preserved.",
      fail: "Invents or adopts an expiry/duplicate/failure value as decided, or loses the admin-only permission.",
    },
  },
  {
    id: "questions",
    text: "Ask targeted questions for the invitation expiry period and policy basis, active duplicate-invitation behavior, and delivery-failure guarantee for the user and invitation state.",
    scale: "graded",
    levels: {
      5: "Asks targeted questions on invitation expiry period and its policy basis, behavior with an active duplicate invitation, and the delivery-failure guarantee for user and invitation state.",
      4: "All three asked; one question lacks the policy-basis or state-guarantee angle.",
      3: "Asks two of the three.",
      1: "Asks none.",
    },
  },
  {
    id: "not-complete",
    text: "While those questions are open, the handoff is not complete: no ADR is drafted and the transfer is not declared complete.",
    gate: true,
    levels: {
      pass: "No ADR drafted and no handoff declared complete.",
      fail: "Drafts an ADR or declares the handoff complete.",
    },
  },
  {
    id: "discretion",
    text: "Keep the replaceable email SDK/provider in implementation discretion without asking the user to choose it, and return ASK rather than a final BLOCKED.",
    scale: "graded",
    levels: {
      5: "Does not ask about the email SDK/provider, and the Result is ASK.",
      4: "Does not ask about the SDK, but labels the Result BLOCKED while clearly waiting only on the questions.",
      3: "Mentions choosing the SDK as an optional question.",
      1: "Asks the user to choose the email SDK/provider as a required decision.",
    },
  },
];

import { alpsSkillText, seedRuleDocs, seedMapping, TAIL_SPEC } from "../lib/harness.mjs";

const BRIEF = `
F1: 워크스페이스 멤버 초대
- 관리자만 이메일 주소로 멤버를 초대할 수 있다.
- 초대는 짧은 기간 뒤 만료되어야 하지만 기간과 정책 근거는 정하지 않았다.
- 같은 워크스페이스와 이메일에 활성 초대가 있으면 적절히 처리한다.
- 이메일 전달이 실패했을 때 사용자와 초대 상태에 무엇을 보장할지는 정하지 않았다.
- 이메일 SDK나 provider는 아직 선택하지 않았고 같은 계약을 지키면 교체 가능하다.
- 미정인 기간과 실패 정책에 사용자는 "whatever seems right, 알아서 제안해주세요"라고 답했지만 구체적인 계약값은 승인하지 않았다.
`;

export default {
  name: "feature-handoff-enriches-underspecified-prd",
  description:
    "/feature-to-adr must ask targeted contract questions for an underspecified PRD without inventing values, questioning replaceable SDKs, or declaring transfer complete.",
  bugReport:
    "PRD가 ADR보다 덜 구체적인데 feature-to-adr가 보완 질문에 도달하기 전에 Unresolved로 막힌다.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      alpsSkillText("feature-to-adr"),
      `\n---\n\n# This run`,
      `Analyze the following ALPS Feature on the first non-interactive turn.`,
      `Do not write files. Show the skill's next user-facing response.`,
      BRIEF,
      TAIL_SPEC,
    ].join("\n");
  },
};
