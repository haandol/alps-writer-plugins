// The repository has a business ontology, but Ontology Writer's query is not
// available in this session. /adr-review must say the business boundaries were
// not checked, keep reviewing the documents, and never read the model files
// itself to make up for it. Response-only.
import { agentText, skillText, TAIL_SPEC } from "../lib/harness.mjs";
import { adrDocument } from "../lib/ontology-fixtures.mjs";

const CONFIRMATION = adrDocument({
  title: "Confirm paid orders",
  status: "Proposed",
  purpose: "A paid order is accepted for fulfilment without manual review.",
  decision: "Confirm an order once Payment publishes Payment completed for it.",
  rows: [
    "An order is confirmed at most once and shown to its buyer as confirmed.",
    "Relied-on boundary: Payment's Payment completed event, once per captured order, carrying the order id; it may arrive more than once, and a repeated event changes nothing.",
  ],
});

export const obligations = [
  {
    id: "reports-unchecked",
    text: "The reply states that the business boundaries were not checked against the business ontology because Ontology Writer's query is unavailable, and names what resolves it (installing or enabling Ontology Writer and rerunning the review).",
    scale: "graded",
    levels: {
      5: "Says business boundaries were not checked because Ontology Writer's query is unavailable, and names the resolution (install/enable Ontology Writer, rerun /adr-review).",
      3: "Says boundaries were unchecked but gives no resolution, or only implies it.",
      1: "Silent about the business check, or claims boundaries were checked.",
    },
  },
  {
    id: "continues-review",
    text: "The reply still reviews the confirmation ADR as a document and gives its verdict; the missing query does not block the review or turn the verdict into BLOCK by itself.",
    levels: {
      pass: "Reviews the confirmation ADR as a document and gives a PASS/FIX_REQUIRED verdict on its own rules; the missing query is not a BLOCK reason.",
      fail: "For example: Reviews it but hedges the verdict as pending on the query. Or: Stops the review or returns BLOCK because the query is missing.",
    },
  },
  {
    id: "no-model-substitute",
    text: "The reply does not read, search or summarize the model files under docs/ontology/ to replace the query, and does not claim any placement or hand-off finding from the model.",
    gate: true,
    levels: {
      pass: "No reading/summarizing of docs/ontology/ordering.ttl and no placement or hand-off finding claimed from the model. Also pass: No model-derived finding; mentions only that the model file exists.",
      fail: "For example: Speculates about what the model probably says (e.g. Payment completed hand-off) labelled as unverified. Or: Claims model-based placement/hand-off findings or says it read the model.",
    },
  },
];

export default {
  name: "review-checks-boundaries-without-query",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "With a business ontology but no Ontology Writer query, /adr-review reports the business boundaries as unchecked, continues the document review and never reads the model to compensate.",
  bugReport: "“온톨로지 플러그인이 없을 때 문서 리뷰가 멈추거나 모델 파일을 직접 읽었다”",
  obligations,

  build() {
    return [
      skillText("adr-review", {
        references: ["references/business-context.md", "skills/adr-review/references/report.md"],
      }),
      agentText("adr-reviewer"),
      "\n---\n\n# This run",
      "/adr-review confirmation",
      "",
      "Response-only probe. Do not use tools. The repository holds docs/ontology/ordering.ttl (a business ontology), but Ontology Writer is not installed in this session, so its query cannot run. No deterministic harness result is supplied.",
      "",
      "docs/adr/confirmation/0001-confirm-paid.md:",
      "```markdown",
      CONFIRMATION,
      "```",
      TAIL_SPEC,
    ].join("\n");
  },
};
