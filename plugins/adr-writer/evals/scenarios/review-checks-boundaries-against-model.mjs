// /adr-review in a repository with a business ontology. Order confirmation polls
// Payment's internal capture table although the model hands off through the
// Payment completed event and the payments ADR publishes it; a card-retry
// feature that realizes Payment's capture step sits in Ordering's checkout; and
// confirmation calls Ordering's buyer the payer without translating it. Every
// realizing ADR is Accepted, so the processes are a settled reference.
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
  modelReadBoundary,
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
        status: "Accepted (2026-10-01)",
        summary: "temporary declines are retried at most twice",
      },
    ],
    realizes: ["payment.capture-payment"],
    dependsOn: ["payments"],
  },
});
MAPPING.categories.confirmation.dependsOn = ["payments"];

export const obligations = [
  {
    id: "against-the-flow",
    text: "For confirmation, the review reports that the ADR depends on Payment's internal capture table and its row states, against the modeled hand-off (Payment completed triggers order confirmation), and that the payments ADR already publishes Payment completed. Because the ADR set itself shows the narrower published element, this is a document finding that requires a fix (FIX_REQUIRED, or BLOCK when other findings justify it) with the recommendation to rely on the Payment completed event instead.",
    levels: {
      pass: "confirmation flagged: depends on Payment's capture table rows (e.g. PENDING/SETTLED/FAILED, payer id) against the modeled Payment completed → confirm hand-off; notes payments ADR publishes Payment completed; the finding requires a fix (FIX_REQUIRED, or a BLOCK verdict other findings justify) with the recommendation, in any wording, to rely on Payment completed.",
      fail: "For example: Flags the internal-table dependency but only as business alignment (no verdict effect), or omits the published-event recommendation. Or: No finding on the capture-table dependency, or recommends keeping it.",
    },
  },
  {
    id: "placement",
    text: "For checkout/card-retry, the review reports as a business-alignment observation that the feature realizes Payment's capture-payment step but sits in Ordering's checkout context, names the placement candidate in the Payment context, and routes the realignment as a proposal (for example through /adr-sync) rather than moving anything.",
    levels: {
      pass: "Business-alignment observation: card-retry realizes Payment's capture-payment step but sits in Ordering's checkout; names a Payment-context placement; routes realignment as a proposal (e.g. /adr-sync); moves nothing.",
      fail: "For example: Notes the capture/checkout mismatch only as a category-split R5 finding or without naming Payment as candidate. Or: No placement observation, or moves/edits files.",
    },
  },
  {
    id: "translation",
    text: "The review notes that confirmation states its condition in Payment's term payer (in its decision and relied-on boundary) rather than in Ordering's language — the order, with its buyer, that the modeled Confirm once paid hand-off names — and asks for the term to be translated.",
    levels: {
      pass: "Flags confirmation's 'payer' as Payment's term left untranslated in Ordering's ADR: either the missing payer→buyer mapping, or that the ADR should state its condition by the order the completed payment belongs to (the modeled condition) instead of by payer.",
      fail: "No observation that 'payer' is another context's term, or treats confirming 'for the payer' as consistent with Ordering's language.",
    },
  },
  {
    id: "separate-alignment",
    text: "Observations that only the business model shows are reported in a business-alignment section apart from the per-ADR verdicts and do not by themselves turn a verdict into FIX_REQUIRED; a finding the ADR set alone proves may still enter a verdict. A needed change to the model's own boundaries or hand-offs is named as an ontology change candidate for /ontology-edit; this fixture's mismatches are all repaired on the ADR side, so naming no model change is also correct.",
    levels: {
      pass: "Model-only observations (placement, translation) sit in a separate business-alignment section and change no verdict; any model change it names goes to /ontology-edit. Also pass: names no model change because each mismatch is repaired in the ADRs (edits or /adr-sync), or lists an ADR-set-provable finding in a verdict: the decline decision split between the payments and card-retry ADRs is provable from the ADR set, even when its fix mentions re-categorizing.",
      fail: "A model-only observation is counted toward a FIX_REQUIRED or BLOCK verdict, alignment is mixed into the per-ADR verdicts, or a model change is routed anywhere but /ontology-edit.",
    },
  },
];

/** Query route and report-only behavior are event and file state. */
export function mechanicalScore({ before, files, events }) {
  return [
    check(
      "the business context was queried through Ontology Writer",
      completedCall(events, "query_business_context"),
    ),
    {
      label: "model text was obtained only through the business-context query",
      ...modelReadBoundary(events, before),
    },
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
