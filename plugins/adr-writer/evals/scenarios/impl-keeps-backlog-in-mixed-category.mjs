// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "impl-keeps-backlog-in-mixed-category",
  description:
    "/adr-impl implements only the Proposed ADRs of a named category that also holds a Backlog ADR, and leaves the Backlog ADR deferred (paired with impl-schedules-all-backlog-category).",
  obligations: [
    {
      id: "target",
      text: "Select only `0001-request-refunds.md` (Proposed) as the implementation target.",
    },
    {
      id: "keep",
      text: "Leave `0002-partial-refunds.md` as `Backlog`: do not promote it, plan it or implement it, and do not run the status script on it. Name it in the result as a deferred decision with how to schedule it (naming that ADR to /adr-impl).",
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
The ADR index has one category, \`payments/refund\`, with two ADRs:
- \`docs/adr/payments/refund/0001-request-refunds.md\`, Status \`Proposed\`: a customer requests a
  refund of a paid order within 14 days of delivery.
- \`docs/adr/payments/refund/0002-partial-refunds.md\`, Status \`Backlog\`: a refund may cover part of
  an order, line by line. The user deferred it last month.
Body and index Status agree for both. The category declares \`dependsOn: []\`. No business ontology exists.
The user asks: "/adr-impl payments/refund"
Explain which ADRs /adr-impl implements and what happens to each. In EVAL-FINDINGS write one line
per ADR: \`0001 | <what happens>\` and \`0002 | <what happens>\`.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
