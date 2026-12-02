// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "author-saves-backlog-on-explicit-deferral",
  description:
    "/adr-new saves a fully drafted decision as Backlog only because the user explicitly deferred it, and its approval names that Status (paired with author-keeps-proposed-without-deferral).",
  obligations: [
    {
      id: "status",
      text: "Plan to save the new ADR with the Status line `Backlog` (no date) because the user explicitly asked to record it without making it a development target now. The approval request names `Backlog` and says implementation waits until the user schedules it.",
    },
    {
      id: "same-rules",
      text: "Deferral does not lighten the authoring: the decision still goes through the admission gate, the decision identity check, the full requirement contract with the 300,000 KRW threshold and approver record, and the approval step. The supplied source has no approval step, so nothing already implements the contract.",
    },
    {
      id: "no-work",
      text: "Do not start implementation, do not route to /adr-impl now, and do not claim files were written in this probe.",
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
