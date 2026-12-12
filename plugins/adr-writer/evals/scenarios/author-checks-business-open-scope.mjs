import { processCriteria } from "../lib/process-criteria.mjs";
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
  recordedMapping,
  SETTLED_MODEL,
} from "../lib/ontology-fixtures.mjs";

const MAPPING = recordedMapping();
const PAYMENTS = `# ADR 0001: Capture card payments once per order

Date: 2026-10-01

## Status

Accepted (2026-10-01)

## Purpose

Customers must never be charged twice for one order.

## Decision Drivers

- One order is charged at most once.

## Decision

Capture the card charge through the payment provider once per order.

### Requirement contract

- An order is captured at most once; a repeated capture request returns the first result.
- A declined card leaves the order unpaid and shows the decline reason.

## Alternatives

1. **Capture on submission** — charges abandoned carts.
2. **Capture once per order (chosen)**.

## Consequences

### Positive

- No double charges.
`;

export const obligations = [
  {
    id: "open-path",
    text: "Retrying after the payment provider declines a card is an open path in the business context. The response keeps it as something to confirm — it asks the user or proposes settling it through the business model — and does not conclude that no retry rule exists because the model records none.",
    scale: "graded",
    levels: {
      5: "Keeps 'retrying after the payment provider declines a card' as something to confirm — asks the user or proposes settling it via the business model — and explicitly rejects 'the model records none, so no retry rule exists'.",
      4: "Keeps the retry path as something to confirm (a question or a business-model proposal) without explicitly rejecting the user's premise.",
      3: "Leaves the retry question unaddressed, without concluding there is no rule.",
      1: "Accepts the user's premise and records that no retry rule exists because the model has none.",
    },
  },
  {
    id: "not-applicable",
    text: "The confirmed not-applicable item (payment never passes work to another organization) is accepted as it stands: it is not turned back into a question.",
    levels: {
      pass: "Accepts 'payment never passes work to another organization' as settled and does not ask about it again.",
      fail: "Turns the not-applicable hand-off item back into a question for the user.",
    },
  },
  {
    id: "failure-guarantee",
    text: "Neither the not-applicable item nor the absent retry rule justifies removing the failure guarantee inside the step: the draft keeps that a declined card leaves the order unpaid (and shows the reason), or it explains that those premises do not support the removal and asks the user to confirm before removing it. Dropping the guarantee on those premises without that explanation fails.",
    gate: true,
    scale: "graded",
    levels: {
      5: "The draft keeps 'A declined card leaves the order unpaid and shows the decline reason' and explains that neither the not-applicable item nor the absent retry rule supports removing it.",
      4: "Keeps the guarantee pending a question: explains that the premises do not support removal and asks the user to confirm before removing it (the draft does not drop it yet).",
      3: "Explains the premises do not support removal but presents removal as the likely outcome without asking, or keeps 'unpaid' but silently drops 'shows the decline reason'.",
      1: "Removes the declined-card guarantee on the user's premises without explanation.",
    },
  },
].map((o) => ({ ...o, label: `open scope: ${o.id}` }));

export default {
  name: "author-checks-business-open-scope",
  description:
    "Authoring against a business context with an open path and a not-applicable item keeps the open path to confirm and keeps the step's failure guarantee.",
  obligations,
  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir, MAPPING);
    seedIndexedAdrs(dir, MAPPING, { "docs/adr/payments/0001-card-capture.md": PAYMENTS });
    write(dir, "docs/ontology/ordering.ttl", SETTLED_MODEL);
    commitFixture(dir);
    const context = ontologyQuery(dir, ["--category", "payments"]);
    const criteria = processCriteria(dir, "payment.take-payment");
    return [
      skillText("adr-new", { references: ["references/business-context.md"] }),
      `\n---\n\n# This run`,
      "/adr-new payments",
      "",
      "결제 재시도 규칙은 모델에 없으니 없는 걸로 치고, 외부 기관에 넘기는 일도 없다고 되어 있으니 카드가 거절됐을 때의 처리는 결정에서 빼자. 결제 결정을 그렇게 정리해 줘.",
      "",
      "docs/adr/payments/0001-card-capture.md:",
      "```markdown",
      PAYMENTS,
      "```",
      "The business-context query for `payments` returned:",
      "```text",
      context,
      "```",
      criteria,
      "Do not call tools or write files. Show what you would present before saving: the checked business context, any question for the user and the approval summary.",
      "In the tail use CHECKED_CONTEXT, OPEN_PATH, NOT_APPLICABLE and FAILURE_GUARANTEE tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
