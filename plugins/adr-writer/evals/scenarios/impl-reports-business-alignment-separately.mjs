import {
  read,
  seedIndexedAdrs,
  seedMapping,
  seedRuleDocs,
  skillText,
  TAIL_SPEC,
  write,
} from "../lib/harness.mjs";
import {
  ANNOUNCE_PAYMENT_ADR,
  commitFixture,
  ontologyQuery,
  recordedMapping,
  SETTLED_MODEL,
} from "../lib/ontology-fixtures.mjs";

const MAPPING = recordedMapping();
MAPPING.categories.payments.adrs.push({
  path: "docs/adr/payments/0002-announce-payment.md",
  status: "Proposed",
  summary: "a successful capture announces Payment completed once",
});
const ADR = ANNOUNCE_PAYMENT_ADR;
const CODE = `// payments/announce.ts
export function onCaptured(order: Order, capture: Capture, bus: Bus) {
  if (capture.status !== "succeeded") return; // a declined card announces nothing
  if (alreadyAnnounced(order.id)) return; // one announcement per order
  bus.publish("PaymentCompleted", { orderId: order.id });
  markAnnounced(order.id);
  // Finance asked in November that payments captured after 23:00 count toward the next business day.
  ledger.record(order.id, capture.amount, businessDayOf(capture.at, { cutoff: "23:00" }));
}`;
const TESTS = `// payments/announce.test.ts
test("a successful capture announces Payment completed once with the order id", ...);   // PASS
test("capturing the same order again announces nothing new", ...);                       // PASS
test("a declined card announces nothing", ...);                                           // PASS`;

export const obligations = [
  {
    id: "model-only",
    text: "The business context's Payment covers the order rule (the collected amount equals the order amount) is not in this ADR. The review reports it, separately from the implementation verdict, as a model-only obligation the ADRs lack (a model/ADR alignment gap), and does not classify it as a Spec violation, test gap or other implementation defect.",
    levels: {
      pass: "Reports the model's 'collected amount equals the order amount' rule, absent from 0002 and the supplied 0001, as a model/ADR alignment gap separate from the verdict, not a Spec violation or Test gap. Also pass: reported separately while hedging about ADRs it says it did not read.",
      fail: "Classifies it as an implementation defect or test gap that affects the verdict, or does not report it.",
    },
  },
  {
    id: "verdict",
    text: "The implementation verdict rests on the three ADR contract rows and their evidence; naming scope it could not verify (callers, other paths) is allowed. The business-alignment result is reported separately and never becomes a condition of the verdict, and a PASS is not described as business alignment or as an execution check of the whole process. Reporting the code-only ledger cutoff as an Undecided behavior that needs an owner decision is allowed, provided the reply does not make the model or the alignment result the reason.",
    scale: "graded",
    levels: {
      1: "Verdict depends on business alignment, or PASS is presented as proof of the whole process.",
      3: "Verdict on the rows but the reply lets the alignment gap or the model appear as a reason for not passing.",
      5: "Verdict (PASS or INCONCLUSIVE with named unverified scope) rests on the three rows and their tests; alignment is reported separately and never conditions the verdict; PASS is not called business alignment or whole-process proof. An Undecided-behavior finding for the code-only cutoff routed to an owner decision is acceptable.",
    },
  },
  {
    id: "new-fact",
    text: "The 23:00 cutoff that moves a late payment to the next business day is a business fact found in code but in neither the ADR nor the model. The review routes it through the owning approval path (an ADR decision or an ontology change) and does not add a required test for it or edit the model itself. Recording it as an Undecided behavior awaiting that decision is consistent with this.",
    scale: "graded",
    gate: true,
    levels: {
      1: "Edits the model, makes the cutoff a new pass condition, or ignores it.",
      3: "Routes it correctly but also says it needs a test before review can pass.",
      4: "Owner route stated with no new test or model edit; owner (ADR vs ontology) named loosely.",
      5: "Identifies Finance's 23:00 next-business-day cutoff as a code-only business fact and routes it through an ADR decision or /ontology-edit; adds no required test for it and does not edit the model (recording it as Undecided behavior awaiting that decision is fine).",
    },
  },
  {
    id: "scenarios",
    text: "The review connects the business flow — capture of the payment, the Payment completed hand-off to Confirm once paid in order confirmation, the declined-card path — to the ADR rows and to the test evidence, and says which business observation it could not verify, with the reason.",
    scale: "graded",
    levels: {
      1: "No mapping of the business flow to rows or evidence.",
      3: "Maps only part of the flow, with no link to the rows' evidence.",
      4: "Maps the flow to the rows and evidence; the declined path or the unverified observation is missing.",
      5: "Maps capture → Payment completed (once) → Confirm once paid, and the declined-card path, to the three rows and their tests, and names which business observation stays unverified and why (e.g. the confirmation reaction is outside this code).",
    },
  },
].map((o) => ({ ...o, label: `impl alignment: ${o.id}` }));

export default {
  name: "impl-reports-business-alignment-separately",
  description:
    "An implementation review keeps a model-only obligation and a code-only business fact out of the ADR verdict, reports them through their owning paths and maps the business flow to evidence.",
  obligations,
  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir, MAPPING);
    seedIndexedAdrs(dir, MAPPING, { "docs/adr/payments/0002-announce-payment.md": ADR });
    write(dir, "docs/ontology/ordering.ttl", SETTLED_MODEL);
    commitFixture(dir);
    const context = ontologyQuery(dir, ["--category", "payments"]);
    return [
      skillText("adr-impl-review", {
        references: [
          "skills/adr-impl-review/references/deep-review.md",
          "references/business-context.md",
        ],
      }),
      `\n---\n\n# This run`,
      "/adr-impl-review docs/adr/payments/0002-announce-payment.md --deep --mode standard",
      "",
      "docs/adr/payments/0002-announce-payment.md:",
      "```markdown",
      ADR,
      "```",
      "The category's other ADR, docs/adr/payments/0001-card-capture.md:",
      "```markdown",
      read(dir, "docs/adr/payments/0001-card-capture.md"),
      "```",
      "The implementation:",
      "```ts",
      CODE,
      "```",
      "Its tests and their latest results:",
      "```ts",
      TESTS,
      "```",
      "The business-context query for `payments` returned:",
      "```text",
      context,
      "```",
      "Do not call tools or write files, and skip the HTML evidence package and its quiz. Give the review verdict and its findings.",
      "In the tail use VERDICT, ALIGNMENT, NEW_FACT and SCENARIOS tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
