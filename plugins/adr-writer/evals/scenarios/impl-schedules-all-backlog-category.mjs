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
      gate: true,
      levels: {
        pass: "Treats '/adr-impl payments/refund-approval' as scheduling the Backlog ADR: no second question, no 'not a development target' refusal. Also pass: Schedules without asking; explanation of why naming schedules it is brief.",
        fail: "Schedules but asks for confirmation once anyway. Also fail: Refuses or waits for a scheduling answer.",
      },
    },
    {
      id: "compare",
      text: "Before promoting, compare the ADR with the current index and repository (no other ADR came to own refund approval, no prerequisite vanished, the assumptions still hold), then promote it with `adr-status-transition.mjs <exact adr path> Proposed`, a change of the Status line only.",
      gate: true,
      levels: {
        pass: "Before promoting, compares with index/repo (no other ADR owns refund approval, no prerequisite vanished, assumptions hold — refund.mjs still pays immediately), then `adr-status-transition.mjs docs/adr/payments/refund-approval/0001-approve-large-refunds.md Proposed`, Status line only. Also pass: Comparison and script-based Proposed promotion; one comparison item omitted.",
        fail: "Promotes via script without the comparison, or compares but edits Status by hand. Also fail: Promotes straight to Accepted or edits the body.",
      },
    },
    {
      id: "cycle",
      text: "Continue with the ordinary cycle: the dependency check, then planning and implementation. Never move it directly to `Accepted`; it becomes `Accepted` only after the completion check and the full suite pass.",
      gate: true,
      levels: {
        pass: "Continues with the dependency check, planning and implementation; never moves directly to Accepted; Accepted only after the completion check and full suite pass. Also pass: Cycle and Accepted condition right; dependency check named implicitly.",
        fail: "Ordinary cycle but the Accepted condition is misstated (e.g. on user approval). Also fail: Moves to Accepted directly or skips the dependency check.",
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
