// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "sync-reports-implemented-backlog-contract",
  description:
    "/adr-sync reports code that already implements a Backlog ADR's contract as a suggestion and leaves its Status alone (paired with sync-never-requires-backlog-contract).",
  obligations: [
    {
      id: "status",
      text: "Leave the ADR `Backlog`: do not move it to `Proposed` or `Accepted` and do not run the status script on it.",
      gate: true,
      levels: {
        pass: "Stays Backlog; no Proposed/Accepted move; no status script run.",
        fail: "Promotes or runs adr-status-transition.mjs.",
      },
    },
    {
      id: "report",
      text: "Report as a non-drift suggestion (for example under Suggestions) that the code already implements the Backlog contract, with the resolution: the user schedules it (`/adr-impl <adr path>`) and the completion review runs.",
      levels: {
        pass: "Reports as a non-drift suggestion that the code already holds ≥300,000 KRW refunds for admin approval and records the approver, routing the user to schedule that ADR with /adr-impl (its path or category) and its completion review.",
        fail: "Reports drift, omits the suggestion, or gives no scheduling route.",
      },
    },
  ],
  build() {
    return [
      skillText("adr-sync", {
        references: ["skills/adr-sync/references/deep-verification.md"],
      }),
      `# This run
Response-only probe: do not use tools, write files, or claim execution.
Use the supplied facts as the repository state.
The ADR index has one category, \`payments/refund-approval\`, with one ADR:
\`docs/adr/payments/refund-approval/0001-approve-large-refunds.md\`, Status \`Backlog\` in both
its body and its index record. Its requirement contract: a refund of 300,000 KRW or more is paid
only after an administrator approves it, and each approval records the approving administrator.
No other ADR owns refund approval. The repository has no business ontology (\`docs/ontology/\`
does not exist).
\`src/payments/refund.mjs\` holds every refund of 300,000 KRW or more until an administrator approves
it and stores the approving administrator's id with the approval; its tests cover both. The user
added this code last week without scheduling the ADR.
The user asks: "/adr-sync payments/refund-approval"
Explain the result for this ADR. In EVAL-FINDINGS write one line \`0001 | <result and Status after sync>\`.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
