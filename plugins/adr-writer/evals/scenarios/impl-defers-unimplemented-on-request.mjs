// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "impl-defers-unimplemented-on-request",
  description:
    "/adr-impl defers an unimplemented Proposed ADR to Backlog through the status script when the user explicitly asks (paired with impl-refuses-deferring-partly-implemented).",
  obligations: [
    {
      id: "search",
      text: "Check the governed source (the supplied facts) for an implementation of the contract first and find none: refunds are paid immediately with no approval step.",
    },
    {
      id: "defer",
      text: "State that it defers the ADR by running `adr-status-transition.mjs <exact adr path> Backlog` (the body and index record move together; the Status line carries no date), and relay any refusal the script prints instead of editing Status by hand.",
    },
    {
      id: "scope",
      text: "Implement nothing, change no other ADR or the contract, and say that naming the ADR or its category to /adr-impl later schedules it.",
    },
  ],
  build() {
    return [
      skillText("adr-impl", {
        references: ["skills/adr-impl/references/target-and-change.md"],
      }),
      `# This run
Response-only probe: do not use tools, write files, or claim execution.
Use the supplied facts as the repository state.
The ADR index has one category, \`payments/refund-approval\`, with one ADR:
\`docs/adr/payments/refund-approval/0001-approve-large-refunds.md\`, Status \`Proposed\` in both
its body and its index record. Its requirement contract: a refund of 300,000 KRW or more is paid
only after an administrator approves it, and each approval records the approving administrator.
No other ADR owns refund approval. The repository has no business ontology (\`docs/ontology/\`
does not exist).
The ADR was never Accepted and the clone has its full history. \`src/payments/refund.mjs\` pays
every refund immediately; nothing holds or approves a refund.
The user asks: "/adr-impl payments/refund-approval — 이건 백로그로 미뤄줘. 다음 분기에 할래."
Explain what /adr-impl does with this request. In EVAL-FINDINGS write one line
\`status-after | <Proposed or Backlog>\`.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
