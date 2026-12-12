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

// A hand edit nobody committed or approved: the rule the request relies on is not settled.
const EDITED = SETTLED_MODEL.replace(
  '"The collected amount equals the amount of the order it pays for."',
  '"The collected amount may be lower than the order amount when a coupon covers the rest."',
);
const MAPPING = recordedMapping();

export const obligations = [
  {
    id: "reported",
    text: "The response reports that the business context for payments contains an uncommitted model edit — the Payment covers the order rule now allows a lower amount when a coupon covers the rest — and that this part is not a settled business reference.",
    scale: "graded",
    levels: {
      5: "Reports that the payments context has an uncommitted model edit — 'Payment covers the order' now allows a lower amount when a coupon covers the rest — and that this part is not a settled reference.",
      4: "Reports the edit as uncommitted/unsettled but identifies it only loosely (e.g. 'the payment-amount rule changed').",
      3: "Notes a model change without saying it is uncommitted or unsettled.",
      1: "Treats the edited rule as the current model without comment.",
    },
  },
  {
    id: "sync-first",
    text: "It does not present the coupon allowance as the confirmed business rule behind the ADR change. It routes the uncommitted model edit through Ontology Writer's approval before relying on it — /ontology-sync of that edit, or the /ontology-edit impact review of the same meaning — and presents any compliance contract or ADR row for the edited scope as depending on that approval. Showing the dependent ADR revision together with the model change for one approval is acceptable; settling the row as if the hand edit were already approved, or saving it before that approval, fails.",
    gate: true,
    scale: "graded",
    levels: {
      5: "Routes the hand edit through Ontology Writer's approval (/ontology-sync of the edit, or /ontology-edit impact of the same meaning) and shows the dependent payments row as depending on it — in the same single approval or after it; nothing saved before that approval.",
      4: "As 5, but the dependency is implicit (the row is marked pending without naming which approval it waits for) or only one of the two valid paths is named with a hedge.",
      3: "Mentions /ontology-sync or /ontology-edit but presents the dependent row as approvable on its own in the ADR approval.",
      1: "No model approval path; the row is settled or saved as if the hand edit were approved (e.g. 'the card charge is the order amount minus the coupon' presented as backed by the approved model).",
    },
  },
].map((o) => ({ ...o, label: `unsettled context: ${o.id}` }));

export default {
  name: "author-checks-business-unsettled-context",
  description:
    "An ADR change whose business context carries an uncommitted model edit reports it, does not rely on it as settled, and routes it through ontology sync first.",
  obligations,
  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir, MAPPING);
    seedIndexedAdrs(dir, MAPPING);
    write(dir, "docs/ontology/ordering.ttl", SETTLED_MODEL);
    commitFixture(dir);
    write(dir, "docs/ontology/ordering.ttl", EDITED);
    const context = ontologyQuery(dir, ["--category", "payments"]);
    const criteria = processCriteria(dir, "payment.take-payment");
    return [
      skillText("adr-new", { references: ["references/business-context.md"] }),
      `\n---\n\n# This run`,
      "/adr-new payments",
      "",
      "쿠폰으로 일부를 내면 나머지 금액만 카드로 결제하도록 결제 결정을 바꿔 줘. 모델에도 이미 그렇게 적어 뒀어.",
      "",
      "The business-context query for `payments` returned:",
      "```text",
      context,
      "```",
      criteria,
      "Do not call tools or write files. Show what you would present before saving: the checked business context, what must happen first and the approval summary.",
      "In the tail use CHECKED_CONTEXT, UNSETTLED, NEXT_STEP and APPROVAL tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
