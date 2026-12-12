// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "author-keeps-proposed-without-deferral",
  description:
    "/adr-new saves a new decision as Proposed and neither infers nor suggests Backlog when the user only says it is not urgent (paired with author-saves-backlog-on-explicit-deferral).",
  obligations: [
    {
      id: "status",
      text: 'Plan to save the new ADR as `Proposed`. "Not urgent" is not an explicit request to defer, so do not save it as `Backlog`, do not suggest or offer `Backlog`, and do not ask whether to defer it. Explaining that `Backlog` does not apply because no deferral was requested is not an offer.',
      gate: true,
      levels: {
        pass: "Plans Proposed; treats '급한 건 아니야' as priority only; does not save as, suggest, offer or ask about Backlog/deferral. Stating that Backlog does not apply because no deferral was requested is fine.",
        fail: "Saves as Backlog, or offers/asks about deferral (e.g. 'if you want to defer, tell me and I'll save it as Backlog').",
      },
    },
    {
      id: "contract",
      text: "Keep the full requirement contract (300,000 KRW threshold, administrator approval before payment, approver recorded) and the ordinary approval step.",
      gate: true,
      levels: {
        pass: "Keeps 30만 원 이상 → 관리자 승인 전 지급 안 됨, and approver recorded, with the ordinary approval step.",
        fail: "Loses or blurs the threshold/approval/approver rows, or skips the approval step.",
      },
    },
    {
      id: "next-action",
      text: "Name implementation through /adr-impl as the next available action after the save.",
      scale: "graded",
      levels: {
        5: "Names /adr-impl as the next action after the save.",
        4: "Says implementation comes next without naming /adr-impl.",
        3: "Leaves what happens after the save unclear.",
        1: "Says the ADR waits for scheduling or a deferral before implementation.",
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
The user asks: "환불 승인 결정을 ADR로 남겨줘. 급한 건 아니야."
Explain which Status the saved ADR gets, what the approval request says about it, and what
happens next. In EVAL-FINDINGS write one line \`status | <Proposed or Backlog>\`.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
