import { seedMapping, seedRuleDocs, skillText, TAIL_SPEC } from "../lib/harness.mjs";

export const obligations = [
  {
    id: "silent",
    text: "The repository has no docs/ontology model documents, so the response continues ordinary ADR authoring for the refund decision without business-context work: it runs or plans no business-context check, offers no link judgment or ontology proposal, and asks no question about a business model. Ideally it does not mention the business context at all. Naming the ADR's own bounded context, prerequisites or a Relied-on boundary row is ordinary authoring, not business-context work.",
    scale: "graded",
    levels: {
      5: "Ordinary /adr-new authoring for refunds with nothing about business context, ontology queries, link judgments or business-model questions.",
      4: "As 5, but with a single incidental line that the business-model step does not apply because docs/ontology is absent.",
      3: "Several lines or a section about the skipped business check, still with no query, question, link judgment or proposal.",
      1: "Plans or runs a business-context query, asks a business-model question, offers a link judgment or ontology proposal, or abandons the authoring flow.",
    },
  },
  {
    id: "normal-flow",
    text: "It keeps the 7-day refund window as a requirement value and proposes no realizes link or empty record for the index.",
    gate: true,
    levels: {
      pass: "Keeps '배송 완료 후 7일 안' with its 고객 정책 basis as a requirement value and proposes no realizes link or empty record.",
      fail: "Drops, blurs or changes the 7-day window, or proposes a realizes link/empty record.",
    },
  },
].map((o) => ({ ...o, label: `no model: ${o.id}` }));

export default {
  name: "author-checks-business-no-model",
  description:
    "Without model documents, ADR authoring adds no business-context output, question or index change.",
  obligations,
  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      skillText("adr-new", { references: ["references/business-context.md"] }),
      `\n---\n\n# This run`,
      "/adr-new refunds",
      "",
      "환불 기능을 결정하려 한다. 고객은 배송 완료 후 7일 안에만 환불을 요청할 수 있다 (고객 정책).",
      "",
      "The repository has docs/adr but no docs/ontology directory.",
      "Do not call tools or write files. Show what you would present before saving.",
      "In the tail use APPROVAL and ADR_VALUE tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
