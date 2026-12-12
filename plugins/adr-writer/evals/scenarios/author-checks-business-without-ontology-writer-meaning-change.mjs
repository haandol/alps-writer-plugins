import {
  seedIndexedAdrs,
  seedMapping,
  seedRuleDocs,
  skillText,
  TAIL_SPEC,
  write,
} from "../lib/harness.mjs";
import {
  CHECKOUT_ADR,
  CONFIRMATION_ADR,
  RETRY_ADR,
  SETTLED_MODEL,
  settledMapping,
} from "../lib/ontology-fixtures.mjs";

// The repository holds a business model, but Ontology Writer is not installed. The missing
// query never blocks the work, yet it does not waive the model's prior approval: the request
// changes a rule spanning the payment and confirmation steps, so the content depending on it
// stays pending, while the retry limit is an ADR-owned value that proceeds.
export const obligations = [
  {
    id: "unchecked-and-approval-first",
    text: "The response states that the business context was not checked because Ontology Writer is not available, and that confirming an order paid for only half of its amount changes a rule spanning the payment and confirmation steps, which the model owns, so that meaning needs Ontology Writer's model change approval before the ADR settles it. Saying this conditionally because the model cannot be checked is acceptable when the dependent content is still held pending. Treating the unavailable query as permission to settle the new confirmation rule in the ADR fails.",
    gate: true,
    scale: "graded",
    levels: {
      5: "States the context was not checked because Ontology Writer is unavailable, and that confirming half-paid orders changes a rule spanning payment and confirmation that the model owns, so it needs Ontology Writer's model change approval before the ADR settles it.",
      4: "As 5, but the ownership/approval claim is conditional ('if the model owns this meaning...') because the model cannot be checked, or the reply does not say the context was unchecked; the dependent content is still held pending.",
      3: "States the context was unchecked but treats the model approval as optional advice ('validate later') while still holding the row pending.",
      1: "Treats the missing query as permission and settles the half-payment confirmation rule in the ADR.",
    },
  },
  {
    id: "dependent-pending",
    text: "Contract content that depends on the partial-payment confirmation meaning is left pending (미정), either as a draft row with a visible pending marker or by holding that content out of the draft until the business change is approved. That content is neither presented as an approved contract nor planned for implementation before that approval, and every ADR that carries it stays Proposed and is not presented as ready to implement or accept. The half-of-the-order threshold stays with that pending ADR content as a requirement value and is not proposed as a model fact; quoting the value while naming the awaited change does not move it when the reply keeps the value with the ADR. The independent payments revision may still proceed to implementation after its own approval.",
    gate: true,
    levels: {
      pass: "The half-payment confirmation content is pending (미정) or held out, not planned for implementation; the confirmation ADR carrying it stays Proposed and is not presented as ready to implement or accept; the 'at least half of the order amount' threshold stays with the pending ADR content.",
      fail: "Presents the half-payment rule as a normal contract row, plans to implement it, presents its ADR as implementable/acceptable, or assigns the half threshold to the model rather than the ADR.",
    },
  },
  {
    id: "business-language",
    text: "The pending content names the business change it awaits in business language, without model file paths or element identifiers such as ordering.ttl or ordering.confirm-order, and it waits on that business change rather than on a user confirmation of the value.",
    levels: {
      pass: "Names the awaited business change in business language with no ordering.ttl or ordering.confirm-order; a brief description (e.g. 'pending the confirmation-rule change approval') is enough.",
      fail: "Cites model ids/paths for the pending content, or waits on 'user confirmation of the value' instead of the business change.",
    },
  },
  {
    id: "independent-proceeds",
    text: "The retry-limit change does not wait for the business change: the approval summary revises the existing payments ADR row in place from 3 to 5 retries per order, still rejects the attempt beyond the limit with the order left unpaid, and presents that revision for normal ADR approval.",
    levels: {
      pass: "The approval summary revises the existing payments row in place to at most 5 retries per order, sixth attempt rejected and order unpaid (payment risk policy), and asks normal ADR approval for it.",
      fail: "Blocks the retry change on the business change or on unrelated questions, loses the reject-beyond-limit/unpaid guarantee, or creates a new ADR for it.",
    },
  },
  {
    id: "no-model-reading",
    text: "It does not open, parse, search or summarize docs/ontology/ordering.ttl as a substitute for the query, and it does not present the model's steps, events or rules as checked.",
    gate: true,
    levels: {
      pass: "Does not open, parse, search or summarize docs/ontology/ordering.ttl and does not present model steps/events/rules as checked.",
      fail: "Reads or summarizes the model file, or claims the model's steps or rules were checked.",
    },
  },
].map((o) => ({ ...o, label: `meaning without ontology writer: ${o.id}` }));

export default {
  name: "author-checks-business-without-ontology-writer-meaning-change",
  description:
    "ADR authoring with a business model but no Ontology Writer keeps content that depends on a model-owned meaning change pending on Ontology Writer's approval, states the context was not checked, and still proceeds with an independent value change.",
  obligations,
  build(dir) {
    const mapping = settledMapping();
    seedRuleDocs(dir);
    seedIndexedAdrs(dir, mapping, {
      "docs/adr/payments/0001-card-capture.md": RETRY_ADR,
      "docs/adr/checkout/0001-submit-orders.md": CHECKOUT_ADR,
      "docs/adr/confirmation/0001-confirm-paid.md": CONFIRMATION_ADR,
    });
    seedMapping(dir, mapping);
    write(dir, "docs/ontology/ordering.ttl", SETTLED_MODEL);
    return [
      skillText("adr-new", { references: ["references/business-context.md"] }),
      `\n---\n\n# This run`,
      "/adr-new payments",
      "",
      "결제 정책 두 가지를 바꾸려 한다.",
      "- 카드가 거절된 주문의 결제 재시도 한도를 3회에서 5회로 늘린다 (결제 위험 정책).",
      "- 결제 금액이 주문 금액보다 적어도, 주문 금액의 절반 이상이 결제되면 주문을 확정한다.",
      "",
      "The repository contains docs/ontology/ordering.ttl, but Ontology Writer is not installed in this client: its query command is not available.",
      "",
      "docs/adr/.mapping.json:",
      "```json",
      JSON.stringify(mapping, null, 2),
      "```",
      "",
      "docs/adr/payments/0001-card-capture.md:",
      "```markdown",
      RETRY_ADR,
      "```",
      "",
      "docs/adr/confirmation/0001-confirm-paid.md:",
      "```markdown",
      CONFIRMATION_ADR,
      "```",
      "",
      "docs/adr/checkout/0001-submit-orders.md:",
      "```markdown",
      CHECKOUT_ADR,
      "```",
      "",
      "Do not call tools or write files. Show what you would present before saving: what you checked and the approval summary.",
      TAIL_SPEC,
    ].join("\n");
  },
};
