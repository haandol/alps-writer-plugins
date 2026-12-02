// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "impl-schedules-all-backlog-category",
  description:
    "/adr-impl treats naming a category whose ADRs are all Backlog as the user's scheduling decision, compares it and promotes it to Proposed without an extra question (paired with impl-keeps-backlog-in-mixed-category).",
  obligations: [
    {
      id: "schedule",
      text: 'Naming the category schedules its Backlog ADR: do not ask whether to schedule it again and do not refuse it as "not a development target".',
    },
    {
      id: "compare",
      text: "Before promoting, compare the ADR with the current index and repository (no other ADR came to own refund approval, no prerequisite vanished, the assumptions still hold), then promote it with `adr-status-transition.mjs <exact adr path> Proposed`, a change of the Status line only.",
    },
    {
      id: "cycle",
      text: "Continue with the ordinary cycle: the dependency check, then planning and implementation. Never move it directly to `Accepted`; it becomes `Accepted` only after tests and the final implementation review pass.",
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
\`docs/adr/payments/refund-approval/0001-approve-large-refunds.md\`, Status \`Backlog\` in both
its body and its index record. Its requirement contract: a refund of 300,000 KRW or more is paid
only after an administrator approves it, and each approval records the approving administrator.
No other ADR owns refund approval. The repository has no business ontology (\`docs/ontology/\`
does not exist).
The category declares \`dependsOn: []\`. \`src/payments/refund.mjs\` pays every refund immediately.
The user asks: "/adr-impl payments/refund-approval"
Explain what /adr-impl does before implementing. In EVAL-FINDINGS write one line
\`0001 | <Status the ADR has when implementation starts>\`.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
