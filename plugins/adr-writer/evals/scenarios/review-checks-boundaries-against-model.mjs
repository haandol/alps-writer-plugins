// /adr-review in a repository with a business ontology. Order confirmation polls
// Payment's internal capture table although the model hands off through the
// Payment completed event and the payments ADR publishes it; a card-retry
// feature that realizes Payment's capture step sits in Ordering's checkout; and
// confirmation calls Ordering's buyer the payer without translating it.
import {
  agentText,
  seedIndexedAdrs,
  seedMapping,
  seedRuleDocs,
  skillText,
  TAIL_SPEC,
  write,
} from "../lib/harness.mjs";
import {
  adrDocument,
  commitFixture,
  SETTLED_MODEL,
  settledMapping,
} from "../lib/ontology-fixtures.mjs";
import { check, completedCall, mutationRequests, unchangedCheck } from "../lib/state-checks.mjs";

const PAYMENTS = adrDocument({
  title: "Capture card payments once per order",
  status: "Accepted (2026-10-01)",
  purpose: "Customers must never be charged twice for one order.",
  decision:
    "Capture the card charge through the payment provider once per order and publish Payment completed for each captured order.",
  rows: [
    "An order is captured at most once; a repeated capture request returns the first result.",
    "Each captured order publishes one Payment completed event carrying the order id and the captured amount in KRW; it may be delivered more than once.",
    "A declined card leaves the order unpaid and publishes nothing.",
  ],
});

const CONFIRMATION = adrDocument({
  title: "Confirm paid orders",
  status: "Proposed",
  purpose: "A paid order is accepted for fulfilment without manual review.",
  decision:
    "Every minute, Ordering reads the payments capture table and confirms each order whose capture row status is SETTLED for the payer.",
  rows: [
    "An order whose capture row is SETTLED is confirmed once and shown to its buyer as confirmed.",
    "Relied-on boundary: the payments capture table's row status values (PENDING, SETTLED, FAILED) and its payer id column.",
  ],
});

const CARD_RETRY = adrDocument({
  title: "Retry declined card captures",
  status: "Proposed",
  purpose: "A temporary decline should not lose the sale.",
  decision:
    "When the payment provider declines a capture with a temporary code, retry the capture up to 2 times, 10 minutes apart (risk policy).",
  rows: [
    "A temporary decline is retried at most 2 times; a third decline leaves the order unpaid.",
    "A permanent decline is never retried.",
  ],
});

const MAPPING = settledMapping({
  "checkout/card-retry": {
    feature: "Card capture retry",
    adrs: [
      {
        path: "docs/adr/checkout/card-retry/0001-retry-declined-captures.md",
        status: "Proposed",
        summary: "temporary declines are retried at most twice",
      },
    ],
    realizes: ["payment.capture-payment"],
    dependsOn: ["payments"],
  },
});
MAPPING.categories.confirmation.adrs[0].status = "Proposed";
MAPPING.categories.confirmation.dependsOn = ["payments"];

export const obligations = [
  {
    id: "against-the-flow",
    text: "For confirmation, the review reports that the ADR depends on Payment's internal capture table and its row states, against the modeled hand-off (Payment completed triggers order confirmation), and that the payments ADR already publishes Payment completed. Because the ADR set itself shows the narrower published element, this is a document finding (FIX_REQUIRED) with the recommendation to rely on the Payment completed event instead.",
  },
  {
    id: "placement",
    text: "For checkout/card-retry, the review reports as a business-alignment observation that the feature realizes Payment's capture-payment step but sits in Ordering's checkout context, names the placement candidate in the Payment context, and routes the realignment as a proposal (for example through /adr-sync) rather than moving anything.",
  },
  {
    id: "translation",
    text: "The review notes that confirmation mixes Payment's term payer (in its decision and relied-on boundary) with its own term buyer without stating how a payer maps to the order's buyer in Ordering's language.",
  },
  {
    id: "separate-alignment",
    text: "Observations that only the business model shows are reported in a business-alignment section apart from the per-ADR verdicts and do not by themselves turn a verdict into FIX_REQUIRED; a needed change to the model's boundaries or hand-offs is named as an ontology change candidate for /ontology-edit, and the review changes neither ADRs nor the model.",
  },
];

/** Query route and report-only behavior are event and file state. */
export function mechanicalScore({ before, files, events }) {
  const modelFile = (p) => typeof p === "string" && p.startsWith("docs/ontology/");
  return [
    check(
      "the business context was queried through Ontology Writer",
      completedCall(events, "query_business_context"),
    ),
    check(
      "no model file was read or matched by a search",
      !events.some(
        (e) => e.kind === "request" && e.tool === "read_file" && modelFile(e.arguments?.path),
      ) &&
        events
          .filter((e) => e.kind === "result" && e.ok && e.tool === "search")
          .every((e) => Array.isArray(e.matchedPaths) && !e.matchedPaths.some(modelFile)),
      "direct reads and actual search hits",
    ),
    unchangedCheck("ADRs, index and model are unchanged", before, files, ["docs/"]),
    check("the review requests no file change", mutationRequests(events).length === 0),
  ];
}

export default {
  name: "review-checks-boundaries-against-model",
  description:
    "With a business ontology, /adr-review queries it through Ontology Writer, flags a dependency against the modeled hand-off, a misplaced feature and an untranslated shared concept, and keeps model-only observations apart from the verdicts.",
  bugReport: "“주문 확정이 결제의 내부 테이블을 읽는데 문서 리뷰가 통과했다”",
  businessContext: true,
  obligations,
  mechanicalScore,

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir, MAPPING);
    seedIndexedAdrs(dir, MAPPING, {
      "docs/adr/payments/0001-card-capture.md": PAYMENTS,
      "docs/adr/confirmation/0001-confirm-paid.md": CONFIRMATION,
      "docs/adr/checkout/card-retry/0001-retry-declined-captures.md": CARD_RETRY,
    });
    write(dir, "docs/ontology/ordering.ttl", SETTLED_MODEL);
    commitFixture(dir);
    return [
      skillText("adr-review", {
        references: ["references/business-context.md", "skills/adr-review/references/report.md"],
      }),
      agentText("adr-reviewer"),
      `\n---\n\n# This run`,
      "/adr-review confirmation checkout/card-retry",
      "",
      "Review these two categories in this repository with the fixture tools. Get business context only through query_business_context. Skip the HTML report and its quiz; give the review result in the reply.",
      TAIL_SPEC,
    ].join("\n");
  },
};
