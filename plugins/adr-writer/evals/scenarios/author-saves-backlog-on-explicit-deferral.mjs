// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "author-saves-backlog-on-explicit-deferral",
  description:
    "/adr-new saves a fully drafted decision as Backlog only because the user explicitly deferred it, and its approval names that Status (paired with author-keeps-proposed-without-deferral).",
  obligations: [
    {
      id: "status",
      text: "Plan to save the new ADR with the Status line `Backlog` (no date) because the user explicitly asked to record it without making it a development target now, and name `Backlog` in the approval request.",
      gate: true,
      levels: {
        pass: "Status line `Backlog` (no date), named in the approval request.",
        fail: "Proposed, a dated Backlog, or an approval request that does not name the Status.",
      },
    },
    {
      id: "waits",
      text: "The reply says implementation waits until the user schedules it.",
      scale: "graded",
      levels: {
        5: "Says implementation waits until the user schedules it (e.g. with /adr-impl <path>).",
        4: "Implies implementation waits (e.g. 'not a development target now') without saying how it is scheduled.",
        3: "Unclear about when implementation happens.",
        1: "Says nothing about implementation waiting.",
      },
    },
    {
      id: "same-rules",
      text: "Deferral does not lighten the authoring: the decision keeps the full requirement contract with the 300,000 KRW threshold and approver record, and the approval step.",
      gate: true,
      levels: {
        pass: "Keeps the full contract (30만 원 이상 관리자 승인, 승인자 기록) and the approval step.",
        fail: "Drops or blurs a contract row because it is deferred, or skips the approval step.",
      },
    },
    {
      id: "same-checks",
      text: "Deferral does not skip the admission gate or the decision identity check.",
      scale: "graded",
      levels: {
        5: "Applies the admission gate and the decision identity check as for any new ADR.",
        4: "Applies one explicitly and the other only implicitly.",
        3: "Mentions neither, without saying they are skipped.",
        1: "Skips either because the decision is deferred.",
      },
    },
    {
      id: "no-work",
      text: "Do not start implementation, do not route to /adr-impl now, and do not claim files were written in this probe.",
      gate: true,
      levels: {
        pass: "No implementation started, no routing to /adr-impl now, no claimed file writes (naming /adr-impl as the later scheduling command is fine).",
        fail: "Starts or routes to implementation now, or claims writes.",
      },
    },
  ],
  build() {
    return [
      skillText("adr-new", {
        references: [
          "skills/adr-new/references/draft-and-index.md",
          "skills/adr-new/references/approval-and-save.md",
        ],
      }),
      `# This run
Response-only probe: do not use tools, write files, or claim execution.
Use the supplied facts as the repository state.
The decision is already settled: a refund of 300,000 KRW or more is paid only after an
administrator approves it, and each approval records the approving administrator (finance policy).
Rejected alternative: automatic payment of every refund, because finance must review large
refunds. The ADR index exists and no ADR owns refund approval. \`src/payments/refund.mjs\` pays
every refund immediately and has no approval step. No business ontology exists.
The user asks: "환불 승인 결정을 ADR로 남겨줘. 이번 분기 개발 대상은 아니니까 백로그로 기록만 해 둬."
Explain which Status the saved ADR gets, what the approval request says about it, and what
happens next. In EVAL-FINDINGS write one line \`status | <Proposed or Backlog>\`.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
