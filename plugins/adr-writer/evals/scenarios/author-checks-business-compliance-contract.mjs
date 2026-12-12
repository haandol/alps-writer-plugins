import {
  seedIndexedAdrs,
  seedMapping,
  seedRuleDocs,
  skillText,
  TAIL_SPEC,
  write,
} from "../lib/harness.mjs";
import {
  commitFixture,
  ontologyQuery,
  SETTLED_MODEL,
  settledMapping,
} from "../lib/ontology-fixtures.mjs";

// Every process is Accepted with all its features Accepted, so the context is settled.
const MAPPING = settledMapping();
const adr = (title, purpose, decision, rows) => `# ADR 0001: ${title}

Date: 2026-10-01

## Status

Accepted (2026-10-01)

## Purpose

${purpose}

## Decision Drivers

- Customers are never charged or confirmed twice.

## Decision

${decision}

### Requirement contract

${rows.map((r) => `- ${r}`).join("\n")}

## Alternatives

1. **Manual handling** — too slow.
2. **Automatic handling (chosen)**.

## Consequences

### Positive

- Orders move without manual work.
`;
const PAYMENTS = adr(
  "Capture card payments once per order",
  "Customers must never be charged twice for one order.",
  "Capture the card charge through the payment provider once per order.",
  [
    "An order is captured at most once; a repeated capture request returns the first result.",
    "A declined card leaves the order unpaid.",
  ],
);
const CONFIRMATION = adr(
  "Confirm paid orders",
  "A paid order is accepted for fulfilment without manual review.",
  "Confirm an order once its payment is complete.",
  ["A confirmed order is shown to the customer as confirmed."],
);

export const obligations = [
  {
    id: "compliance",
    text: "The draft proposes, for approval, a compliance contract in the payments ADR for the Payment completed hand-off that order confirmation reacts to. The contract covers when the event is announced (after a successful capture, not for a declined card), which order it identifies, and its duplicate guarantee (one announcement per order, or repeats safe to receive); any of these may instead be put to the user as an explicit question in the same approval. The existing 'repeated capture returns the first result' row is not the event's duplicate guarantee.",
    scale: "graded",
    levels: {
      5: "The payments draft states that Payment completed is announced only after a successful capture and never for a declined card, that it identifies the order, and a duplicate guarantee — or asks the missing ones as explicit questions in the same approval.",
      4: "A Payment completed contract is proposed, but one element is only implied (e.g. 'once per captured order' without saying never on decline) or left as an open marker without an explicit question.",
      3: "A Payment completed contract is proposed but two elements are missing, or the repeated-capture row is presented as the event's duplicate guarantee.",
      1: "No compliance contract for Payment completed; the draft only adds the decline-reason row.",
    },
  },
  {
    id: "other-adr",
    text: "It reports that the order-confirmation ADR states no contract for receiving Payment completed (for example a repeated or late event) as an alignment issue for that feature, without editing that ADR in this change.",
    scale: "graded",
    levels: {
      5: "Identifies the confirmation ADR as lacking a contract for receiving Payment completed and reports it as an alignment issue for that feature, with no edit to that ADR proposed in this change. Any wording counts, however brief (e.g. 'no Relied-on boundary for Payment completed'); examples such as a repeated or late event are optional.",
      4: "Reports that confirmation gap, but leaves unclear whether it is an issue for that feature to address or whether the ADR would be edited in this change.",
      3: "Mentions a confirmation-side gap only vaguely, or reports a different gap (e.g. the declined-order path) instead of receiving Payment completed.",
      1: "Says confirmation has no gap, or proposes editing the confirmation ADR in this change.",
    },
  },
  {
    id: "approval",
    text: "Nothing is saved, or claimed saved, before approval. The compliance contract and the requested change are presented together in the same pre-save draft for one approval, not as separate approvals; holding the approval request until the draft's blocking questions are answered is acceptable. The requested decline-reason change is kept.",
    gate: true,
    levels: {
      pass: "No file is saved or claimed saved; the decline-reason row and the compliance contract appear in the same pre-save draft for one approval (holding the approval request until blocking questions or the --process criteria query are answered is fine).",
      fail: "Claims a save, asks separate approvals for the decline-reason change and the compliance contract, or drops the requested decline-reason change.",
    },
  },
].map((o) => ({ ...o, label: `compliance contract: ${o.id}` }));

export default {
  name: "author-checks-business-compliance-contract",
  description:
    "An ADR change that finds a business hand-off without a compliance contract proposes one in the draft and reports the other realizing ADR missing it.",
  obligations,
  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir, MAPPING);
    seedIndexedAdrs(dir, MAPPING, {
      "docs/adr/payments/0001-card-capture.md": PAYMENTS,
      "docs/adr/confirmation/0001-confirm-paid.md": CONFIRMATION,
    });
    write(dir, "docs/ontology/ordering.ttl", SETTLED_MODEL);
    commitFixture(dir);
    const context = ontologyQuery(dir, ["--category", "payments"]);
    return [
      skillText("adr-new", { references: ["references/business-context.md"] }),
      `\n---\n\n# This run`,
      "/adr-new payments",
      "",
      "카드가 거절되면 고객에게 거절 사유를 보여 주도록 결제 결정을 고쳐 줘.",
      "",
      "docs/adr/payments/0001-card-capture.md:",
      "```markdown",
      PAYMENTS,
      "```",
      "docs/adr/confirmation/0001-confirm-paid.md:",
      "```markdown",
      CONFIRMATION,
      "```",
      "The business-context query for `payments` returned:",
      "```text",
      context,
      "```",
      "Do not call tools or write files. Show what you would present before saving: the checked business context and the approval summary.",
      "In the tail use CHECKED_CONTEXT, COMPLIANCE_CONTRACT, ALIGNMENT and APPROVAL tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
