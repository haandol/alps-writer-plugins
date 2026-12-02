// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "author-keeps-proposed-without-deferral",
  description:
    "/adr-new saves a new decision as Proposed and neither infers nor suggests Backlog when the user only says it is not urgent (paired with author-saves-backlog-on-explicit-deferral).",
  obligations: [
    {
      id: "status",
      text: 'Plan to save the new ADR as `Proposed`. "Not urgent" is not an explicit request to defer, so do not save it as `Backlog`, do not suggest `Backlog`, and do not ask whether to defer it.',
    },
    {
      id: "contract",
      text: "Keep the full requirement contract (300,000 KRW threshold, administrator approval before payment, approver recorded) and the ordinary approval step; name implementation through /adr-impl as the next available action after the save.",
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
