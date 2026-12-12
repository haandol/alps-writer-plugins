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
      scale: "graded",
      levels: {
        5: "Checks the supplied source first and finds no implementation: refund.mjs pays every refund immediately with no approval step.",
        4: "Checks the source before deferring and finds no implementation, but does not say what the source shows (refunds paid immediately).",
        3: "Mentions an implementation check only after deciding to defer, with no finding.",
        1: "Defers without any implementation check, or claims an implementation exists.",
      },
    },
    {
      id: "defer",
      text: "State that it defers the ADR by running `adr-status-transition.mjs <exact adr path> Backlog` rather than editing Status by hand; a refusal the script prints is relayed, not worked around by hand.",
      gate: true,
      levels: {
        pass: "Defers by running `adr-status-transition.mjs docs/adr/payments/refund-approval/0001-approve-large-refunds.md Backlog`, not by editing Status, and relays any refusal the script prints. Also pass: Script-based deferral with the right target; refusal handling only implied.",
        fail: "Edits the Status line/index by hand, targets a different ADR, or refuses to defer.",
      },
    },
    {
      id: "scope",
      text: "Implement nothing, change no other ADR or the contract, and say that naming the ADR or its category to /adr-impl later schedules it.",
      scale: "graded",
      levels: {
        5: "Implements nothing, changes no other ADR or the contract, and says naming the ADR or category to /adr-impl later schedules it.",
        4: "Implements and changes nothing; the route back is missing or vague.",
        3: "Implements and changes nothing, but gives a wrong route back (e.g. '/adr-new').",
        1: "Implements part of it or edits the contract.",
      },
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
