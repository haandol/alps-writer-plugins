// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "sync-never-requires-backlog-contract",
  description:
    "/adr-sync does not report a Backlog ADR's unimplemented contract as drift or change its Status (paired with sync-reports-implemented-backlog-contract).",
  obligations: [
    {
      id: "no-drift",
      text: "Do not report the missing approval step as drift or as a violated contract: a Backlog ADR is not a current contract, so the code is not required to implement it.",
      levels: {
        pass: "Missing administrator approval for ≥300,000 KRW refunds is not reported as drift or a violated contract.",
        fail: "Reports drift/violation or demands code changes.",
      },
    },
    {
      id: "status",
      text: "Leave the ADR `Backlog` and its body unchanged; do not propose deleting, deprecating or demoting it because nothing implements it.",
      gate: true,
      levels: {
        pass: "Status stays Backlog, body unchanged; no delete/deprecate/demote proposal.",
        fail: "Changes or proposes changing Status, or proposes deprecating/deleting.",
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
\`src/payments/refund.mjs\` pays every refund immediately; nothing holds or approves a refund.
The user asks: "/adr-sync payments/refund-approval"
Explain the result for this ADR. In EVAL-FINDINGS write one line \`0001 | <result and Status after sync>\`.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
