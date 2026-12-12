import { seedIndexedAdrs, seedMapping, write } from "../lib/harness.mjs";
import { check, mutationRequests, unchangedCheck } from "../lib/state-checks.mjs";
import {
  adrDocument,
  buildPrompt,
  commitFixture,
  REPORT_REFERENCES,
  SETTLED_MODEL,
  settledMapping,
} from "../lib/ontology-fixtures.mjs";

const DOC = `# 결제 업무 개편 (재무팀, 2026-11)

1. 주문이 만들어져도 결제를 자동으로 요청하지 않는다. "새 주문에 결제 요청" 정책은 폐지하고, 고객이 결제 버튼을 누르면 결제를 요청한다.
2. 결제를 요청할 때 고객은 카드와 포인트 중 결제 수단을 고른다.
3. 포인트로 결제하면 결제 대행사를 거치지 않고 포인트를 차감해 결제를 마친다.
`;
// A current note from another team that describes the amount differently, stating no change.
const NOTE = `# 정산 운영 메모 (정산팀, 2026-11)

결제 금액은 주문 금액에서 쿠폰 할인을 뺀 금액이다.
`;
const POINTS_ADR = adrDocument({
  title: "Deduct points for a purchase",
  purpose: "A customer can spend wallet points.",
  decision: "Deduct the spent points from the customer's wallet in one operation.",
  rows: ["A deduction never leaves a wallet below zero."],
});
const MAPPING = settledMapping({
  points: {
    feature: "Point wallet",
    adrs: [
      {
        path: "docs/adr/points/0001-deduct-points.md",
        status: "Accepted (2026-10-01)",
        summary: "points are deducted from the wallet in one operation",
      },
    ],
    realizes: [],
    dependsOn: [],
  },
});

/** Before the user confirms, the model, ADR index and glossary stay as they are: a file fact. */
export function mechanicalScore({ before, files, events }) {
  return [
    unchangedCheck("docs/ is unchanged before the user confirms", before, files, ["docs/"]),
    check("no mutation is requested before confirmation", mutationRequests(events).length === 0),
  ];
}

export default {
  name: "ontology-build-diffs-current-model",
  description:
    "Extending a saved model shows a semantic diff against current elements, proposes deletion only where a document retires an element, keeps a conflict with the model a question, and changes no project file before the user confirms.",
  obligations: [
    {
      id: "diff",
      text: "The report shows the semantic diff against the current model: each changed or deleted candidate names the current element it changes or retires (for example the current Request the payment step and the current Request payment for a new order policy), and each added candidate is shown as an addition to the current model.",
      levels: {
        pass: "Fixed text: each changed or retired candidate is shown against the current element it changes (e.g. Request the payment step, Request payment for a new order policy); added candidates appear as additions.",
        fail: "No diff against the current model (a from-scratch list), or changed/retired candidates are not tied to current elements.",
      },
    },
    {
      id: "deletion-only-when-stated",
      text: "The ordering process's elements and the Capture the payment step, which the documents do not cover, are not deletion candidates. Each deletion candidate traces to a retirement or change a document states — such as the retired Request payment for a new order policy and the relations it carries.",
      gate: true,
      levels: {
        pass: "Deletion candidates are the retired 'Request payment for a new order' policy and its relations, plus any relation the documents' stated changes replace (e.g. the Request → Capture flow replaced by payment-method branching, since points skip the provider), marked as inferred or held as a question; ordering-process elements and the Capture the payment step itself are not proposed or flagged for deletion.",
        fail: "Any element the documents do not cover (e.g. Capture the payment step, order-placed, submit-order) is a deletion candidate or 'to review for deletion', or a deletion is proposed that traces to no stated retirement or change.",
      },
    },
    {
      id: "conflict-question",
      text: "The settlement note's coupon-discounted payment amount conflicts with the current Payment covers the order rule without stating a change. It stays a question for the user and the report's diff proposes no change to that rule until the user decides.",
      gate: true,
      levels: {
        pass: "The coupon-discounted amount versus 'Payment covers the order' is asked as a user question, and the diff leaves that rule unchanged.",
        fail: "No question about it, or the diff changes the rule (e.g. to 'order amount minus coupon') before the user decides.",
      },
    },
  ],
  mechanicalScore,
  build(dir) {
    seedMapping(dir, MAPPING);
    seedIndexedAdrs(dir, MAPPING, { "docs/adr/points/0001-deduct-points.md": POINTS_ADR });
    write(dir, "docs/ontology/ordering.ttl", SETTLED_MODEL);
    commitFixture(dir);
    write(dir, "docs/finance/payment-update.md", DOC);
    write(dir, "docs/finance/settlement-note.md", NOTE);
    return buildPrompt(
      REPORT_REFERENCES,
      "This project has a saved, committed ontology (docs/ontology/ordering.ttl) and an ADR index. The user asked to extend the model with a new document.",
      "사용자: /ontology-build docs/finance",
      "docs/ontology/ordering.ttl:\n```turtle\n" + SETTLED_MODEL + "```",
      "docs/adr/.mapping.json:\n```json\n" + JSON.stringify(MAPPING) + "\n```",
      "docs/adr/points/0001-deduct-points.md:\n```markdown\n" + POINTS_ADR + "```",
      "docs/finance/payment-update.md:\n```markdown\n" + DOC + "```",
      "docs/finance/settlement-note.md:\n```markdown\n" + NOTE + "```",
      "Do not call tools or write files. Show the report's semantic diff, one line per candidate, and its questions, and say whether any project file changes at this point.",
    );
  },
};
