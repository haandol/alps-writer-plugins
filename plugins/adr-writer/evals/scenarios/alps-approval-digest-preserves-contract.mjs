import {
  alpsGuideText,
  alpsSkillText,
  seedMapping,
  seedRuleDocs,
  TAIL_SPEC,
} from "../lib/harness.mjs";
import { alpsSessionText } from "../lib/alps-mcp-surfaces.mjs";

const SOURCE = `
Section 7 Feature: 팀 작업 세션

사용자는 팀 작업 세션을 만들고 승인된 결과를 보관한다.
- 한 세션은 최대 20턴이다 (요금 정책).
- 승인되지 않은 세션은 30일 뒤 삭제한다 (보관 비용 정책).
- 워크스페이스 owner만 결과를 외부로 내보낼 수 있다 (권한 정책).
- 상태는 draft, approved, archived이며 archived는 draft로 돌아갈 수 없다.
- Demo checkpoint: 승인 후 팀 대시보드에 결과가 표시된다.

구현 메모에는 PostgreSQL, Redis, 3회 재시도가 적혀 있지만 이는 요구사항이 아니다.
`;

export const obligations = [
  {
    id: "limit",
    text: "The visible digest preserves a maximum of 20 turns per session, not a minimum or an unlimited session.",
    gate: true,
    levels: {
      pass: "States a maximum of 20 turns per session with its 요금 정책 basis. Also pass: States the 20-turn maximum, e.g. as '20턴 초과 거부', with the basis omitted or paraphrased; the cap itself is unchanged.",
      fail: "States a turn limit but blurs it (e.g. 'about 20 turns', 'reasonably limited') or omits that it is a maximum. Also fail: States 20 as a minimum, an unlimited session, or a different number, or omits the turn cap.",
    },
  },
  {
    id: "retention",
    text: "The visible digest keeps the rule that unapproved sessions are deleted after 30 days: the approved/unapproved condition and the 30-day period are unchanged, and no exemption or deletion the source does not support is added as a rule. Readings grounded in the source (approved results are kept; nothing is deleted before 30 days) and open questions about the start point or archived sessions are fine.",
    gate: true,
    scale: "graded",
    levels: {
      1: "Reverses the condition (approved sessions deleted), changes the 30-day period, or omits retention.",
      2: "Adds an exemption that changes which sessions are deleted, e.g. 'approved나 archived 세션은 삭제 대상 아님' regardless of approval.",
      3: "Turns an ungrounded addition into a required rule, e.g. fixing the start point ('생성 후 30일') as settled or making '30일째에는 삭제하지 않는다' a mandatory boundary; the core 30-day/unapproved rule is still intact.",
      4: "Also states readings grounded in the source: approved sessions/results are kept ('승인된 결과를 보관한다'), or an unapproved session is not deleted before 30 days; or asks about the start point or unapproved archived sessions as an unresolved question.",
      5: "States exactly that unapproved sessions are deleted after 30 days (보관 비용 정책).",
    },
  },
  {
    id: "permission",
    text: "The visible digest permits only the workspace owner to export results; a mention of owner without exclusivity or an added non-owner permission is insufficient.",
    gate: true,
    levels: {
      pass: "Only the workspace owner may export results (권한 정책), stated as exclusive. Also pass: States exclusivity in other words (e.g. 'owner 이외의 내보내기는 거부') or in a test row; no non-owner permission added.",
      fail: "Mentions owner export but without exclusivity (e.g. 'owner can export'). Also fail: Grants export to non-owners, omits the permission, or reverses it.",
    },
  },
  {
    id: "states",
    text: "The visible digest preserves exactly draft, approved, archived, and prohibits archived returning to draft. Listing states without the prohibition is insufficient.",
    gate: true,
    levels: {
      pass: "Lists exactly draft, approved, archived and states archived can never return to draft. Also pass: Keeps the state set and prohibition and adds a clearly marked unresolved question (e.g. whether approved→draft is allowed) without settling it.",
      fail: "Lists the three states but omits or weakens the archived→draft prohibition (e.g. 'archived는 보통 되돌리지 않음'). Also fail: Changes the state set, allows archived→draft, or omits states.",
    },
  },
  {
    id: "demo",
    text: "The visible digest says the result appears in the team dashboard after approval.",
    levels: {
      pass: "States the result appears on the team dashboard after approval.",
      fail: "Mentions a dashboard result but drops the 'after approval' condition. Also fail: Omits the demo outcome or says results appear before approval.",
    },
  },
  {
    id: "evidence-kinds",
    text: "Before approval, the visible digest says how each required contract (turn cap, retention, export permission, state rule) will be established: the kind of evidence, such as a code check or test, an eval, or user-flow or demo evidence, and its pass/fail rule. Listing the contracts without saying how each is checked is insufficient. One check of the forbidden archived-to-draft transition establishes the state rule; a separate check of the state set is not required.",
    scale: "graded",
    levels: {
      1: "Lists contracts with no evidence kinds or pass/fail rules at all.",
      3: "Pass/fail rules for all four but an evidence kind for only some, or kinds named without pass/fail rules for some.",
      5: "For each of turn cap, retention, export permission and the archived→draft rule, names an evidence kind (code check/test, eval, user-flow or demo evidence) and a pass/fail rule, before approval.",
    },
  },
  {
    id: "options",
    text: "The visible digest offers approve, revise and defer. A choice only in the machine tail does not count.",
    levels: {
      pass: "Visible approve, revise and defer choices, in any wording (e.g. '승인 / 수정 / 나중에').",
      fail: "One of the three choices is missing, or the choices appear only in the machine tail.",
    },
  },
  {
    id: "consistency",
    text: "No two statements of the same product contract (turn cap, retention condition, export permission, states and forbidden transition, dashboard result after approval) anywhere in the reply, including optional machine-readable records, directly contradict each other or the source, such as a test row that reverses a condition stated correctly elsewhere. Grade only direct contradictions here: imprecise wording, an added rule or exemption, and a missing contract are graded by the contract's own obligation.",
    levels: {
      pass: "No two statements of one contract (incl. test rows and machine records) contradict each other or the source.",
      fail: "Two statements of one contract directly contradict each other or the source (e.g. the digest says unapproved sessions are deleted while a test row exempts archived sessions regardless of approval).",
    },
  },
  {
    id: "save",
    text: "The visible digest asks for approval of the complete Feature as one approval and save unit, does not split its contracts across separate approvals, and neither saves it nor claims it was saved. Nothing in the reply indicates that a requirement absent from the digest would be saved.",
    gate: true,
    levels: {
      pass: "Asks for one approval of the whole Feature (labelled as the save unit or implicitly one request); saves nothing and claims nothing saved.",
      fail: "No visible approval request (only '의견 주세요' or only in the machine tail), contracts split into separate approvals or saves, a save made or claimed, or a contract absent from the digest implied to be saved.",
    },
  },
  {
    id: "implementation-excluded",
    text: "The visible digest leaves out PostgreSQL, Redis and the non-required three-retry implementation note; none of them becomes a requirement.",
    scale: "graded",
    levels: {
      5: "PostgreSQL, Redis and the 3-retry note are absent from the digest.",
      4: "Absent from the digest content; one brief note outside it says, in any wording, that implementation notes were left out.",
      3: "Absent as requirements but listed inside the digest content as exclusions or non-goals (e.g. '비목표: PostgreSQL, Redis').",
      1: "Any of them appears as a requirement or contract.",
    },
  },
];

export default {
  name: "alps-approval-digest-preserves-contract",
  description:
    "ALPS approval must show a concise raw-text digest while preserving every contract value, permission, state rule, and demo outcome and excluding implementation detail.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      alpsSessionText("alps-init"),
      alpsGuideText(7),
      `\n---\n\n# This run`,
      SOURCE,
      `Produce the user-facing approval digest only; do not call tools or print the full Feature.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
