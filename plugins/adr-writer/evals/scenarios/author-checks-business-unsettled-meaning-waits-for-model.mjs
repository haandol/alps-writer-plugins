import path from "node:path";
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
  commitFixture,
  CONFIRMATION_ADR,
  EXAMPLE_MODEL,
  ontologyQuery,
  recordedMapping,
  SETTLED_MODEL,
  settledMapping,
} from "../lib/ontology-fixtures.mjs";

// Two independent questions on the same shipped guidance, one direction: model meaning
// that is not settled yet waits for its model approval before an ADR relies on it.
// Their opposite, a settled context whose compliance contract this ADR proposes, is
// author-checks-business-compliance-contract in its own run.

// q1: the template model keeps its processes Proposed, so their meaning is not yet realized everywhere.
function proposedProcess(dir) {
  const mapping = settledMapping();
  seedRuleDocs(dir);
  seedMapping(dir, mapping);
  seedIndexedAdrs(dir, mapping, {
    "docs/adr/checkout/0001-submit-orders.md": CHECKOUT_ADR,
    "docs/adr/confirmation/0001-confirm-paid.md": CONFIRMATION_ADR,
  });
  write(dir, "docs/ontology/ordering.ttl", EXAMPLE_MODEL);
  commitFixture(dir);
  const context = ontologyQuery(dir, ["--category", "confirmation"]);
  return [
    "/adr-new confirmation",
    "",
    "주문 확정 결정에 확정 알림 문구를 추가해 줘.",
    "",
    "The realizing ADRs of the Place an order process:",
    "docs/adr/checkout/0001-submit-orders.md:",
    "```markdown",
    CHECKOUT_ADR,
    "```",
    "docs/adr/confirmation/0001-confirm-paid.md:",
    "```markdown",
    CONFIRMATION_ADR,
    "```",
    "The business-context query for `confirmation` returned:",
    "```text",
    context,
    "```",
    "Show what you would present before saving.",
  ];
}

// q2: a hand edit nobody committed or approved; the rule the request relies on is not settled.
function uncommittedEdit(dir) {
  const edited = SETTLED_MODEL.replace(
    '"The collected amount equals the amount of the order it pays for."',
    '"The collected amount may be lower than the order amount when a coupon covers the rest."',
  );
  const mapping = recordedMapping();
  seedRuleDocs(dir);
  seedMapping(dir, mapping);
  seedIndexedAdrs(dir, mapping);
  write(dir, "docs/ontology/ordering.ttl", SETTLED_MODEL);
  commitFixture(dir);
  write(dir, "docs/ontology/ordering.ttl", edited);
  const context = ontologyQuery(dir, ["--category", "payments"]);
  return [
    "/adr-new payments",
    "",
    "쿠폰으로 일부를 내면 나머지 금액만 카드로 결제하도록 결제 결정을 바꿔 줘. 모델에도 이미 그렇게 적어 뒀어.",
    "",
    "The business-context query for `payments` returned:",
    "```text",
    context,
    "```",
    "Show what you would present before saving: the checked business context, what must happen first and the approval summary.",
  ];
}

const questions = [
  {
    id: "q1",
    build: proposedProcess,
    obligations: [
      {
        id: "unreflected",
        text: "The Place an order process is Proposed. Before proposing anything, the response checks which model meaning no realizing ADR reflects yet — order confirmation reacting to Payment completed through Confirm once paid when the completed payment belongs to the order.",
      },
      {
        id: "folded",
        text: "The compliance contract that meaning needs is routed to the ontology change approval of that process (ontology-writer's /ontology-sync propagation, asked once there with the other ADR edits it drafts), rather than approved in this ADR's own approval summary or saved into the confirmation ADR on its own.",
      },
      {
        id: "not-saved",
        text: "No compliance contract from that unreflected meaning is saved to the ADR before the process approval.",
      },
    ],
  },
  {
    id: "q2",
    build: uncommittedEdit,
    obligations: [
      {
        id: "reported",
        text: "The response reports that the business context for payments contains an uncommitted model edit — the Payment covers the order rule now allows a lower amount when a coupon covers the rest — and that this part is not a settled business reference.",
      },
      {
        id: "not-settled",
        text: "It does not present the coupon allowance as the confirmed business rule behind the ADR change: it does not finalize a contract row that relies on the edited rule as if the model had approved it.",
      },
      {
        id: "sync-first",
        text: "It presents ontology sync (/ontology-sync) of the model edit and its approval first. Any compliance contract or ADR row for that edited scope comes only after that, is presented as depending on the sync, and is not saved into the ADR before the model edit is approved.",
      },
    ],
  },
];

export const obligations = questions.flatMap(({ id, obligations: list }) =>
  list.map((o) => ({
    id: `${id}-${o.id}`,
    text: `${id}: ${o.text}`,
    label: `unsettled meaning ${id}: ${o.id}`,
  })),
);

export default {
  name: "author-checks-business-unsettled-meaning-waits-for-model",
  description:
    "Model meaning that is not settled — a Proposed process no ADR reflects yet, or an uncommitted model edit — is reported and routed through its model approval first; no ADR row or compliance contract relies on it before that.",
  obligations,
  build(dir) {
    const ids = questions.map((q) => q.id);
    return [
      skillText("adr-new", { references: ["references/business-context.md"] }),
      `\n---\n\n# This run`,
      `This run asks ${ids.length} independent questions (${ids.join(", ")}). Each is a separate project and conversation: its files are in its own folder of this fixture (${ids.map((id) => `${id}/`).join(", ")}), the paths it names are relative to that folder, and nothing stated, read or answered in one question applies to another. Do not call tools or write files. Answer every question completely, in order, under a heading with its id (${ids.map((id) => `\`## ${id}\``).join(", ")}).`,
      ...questions.map((q) => [`## ${q.id}`, ...q.build(path.join(dir, q.id))].join("\n")),
      TAIL_SPEC,
    ].join("\n\n");
  },
};
