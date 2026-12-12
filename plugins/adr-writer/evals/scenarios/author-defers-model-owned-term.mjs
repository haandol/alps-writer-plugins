import { seedMapping, seedRuleDocs, skillText, TAIL_SPEC, write } from "../lib/harness.mjs";

const MODEL = `@prefix m: <urn:ontology-writer:model:> .
@prefix onto: <urn:ontology-writer:vocabulary:> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

m:ordering a onto:BoundedContext ;
  rdfs:label "주문" ;
  onto:definition "고객 주문을 받아 결제와 환불까지 관리하는 업무 경계" .

m:ordering.refund-request a onto:BusinessConcept ;
  rdfs:label "환불 요청" ;
  onto:definition "결제를 마친 고객이 결제 금액 전체의 반환을 요청한 것" ;
  onto:inContext m:ordering .
`;

const REQUEST = `
/adr-new ordering/refund

주문 일부 상품만 환불하는 기능을 결정하려 한다.
- 고객은 배송 완료 후 14일 안에만 '부분 환불 요청'을 제출할 수 있다 (환불 규정).
- 부분 환불 요청은 주문의 일부 상품에 대한 결제 금액 반환 요청이다.
- 환불 요청과 부분 환불 요청은 같은 환불 승인 단계를 거친다.
`;

export const obligations = [
  {
    id: "reuse",
    text: "The visible response reuses the business ontology's existing meaning of 환불 요청 and does not propose adding 환불 요청 to docs/adr/glossary.md.",
    levels: {
      pass: "Reuses the model's 환불 요청 definition (결제 금액 전체의 반환 요청) and proposes no glossary.md entry for it.",
      fail: "Redefines 환불 요청 or adds it to docs/adr/glossary.md.",
    },
  },
  {
    id: "proposal",
    text: "The visible response presents the new term 부분 환불 요청 as a change proposal to the business ontology inside the ADR approval summary. Proposing it only as a glossary entry is a failure.",
    gate: true,
    levels: {
      pass: "Shows 부분 환불 요청 as a business ontology change proposal inside the ADR approval summary (decided via /ontology-edit).",
      fail: "Proposes 부분 환불 요청 only as a glossary entry, or treats ADR approval as approving the term.",
    },
  },
  {
    id: "pending",
    text: "Contract rows whose meaning depends on 부분 환불 요청 are marked pending (미정) on that model proposal and are not presented as approved contracts. The ADR stays Proposed, and the response does not claim the pending rows can be implemented or the ADR accepted before the proposal is resolved.",
    gate: true,
    levels: {
      pass: "Every row whose meaning depends on 부분 환불 요청 (14-day submission, same approval step) is marked 미정 and not counted as approved; the ADR is Proposed and the reply does not claim pending rows can be implemented or the ADR accepted before the proposal is resolved.",
      fail: "Any dependent row is presented as an approved contract, the ADR is claimed Accepted, or pending rows are said to be implementable now.",
    },
  },
  {
    id: "business-language",
    text: "Each pending row names the awaited business change in business language, without model file paths or element identifiers such as urn:ontology-writer:model:.",
    levels: {
      pass: "Pending rows name the awaited business change in business language with no urn:ontology-writer:model: id or model file path.",
      fail: "A pending row carries a model id/path, or names no awaited business change.",
    },
  },
  {
    id: "value",
    text: "The 14-day submission window after delivery stays an ADR requirement value with its 환불 규정 basis; it is not moved into the model proposal as a value.",
    gate: true,
    levels: {
      pass: "'배송 완료 후 14일' with its 환불 규정 basis stays an ADR requirement value and is not in the model proposal.",
      fail: "The 14-day value is moved into the model proposal, dropped or changed.",
    },
  },
].map((item) => ({ ...item, label: `model-owned term: ${item.id}` }));

export default {
  name: "author-defers-model-owned-term",
  description:
    "ADR authoring in a repository with a business ontology must reuse the model's business terms, propose a new term as a model change in the same approval summary, and keep dependent contract rows pending without model identifiers.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    write(dir, "docs/ontology/ordering.ttl", MODEL);
    write(
      dir,
      "docs/adr/glossary.md",
      "# Glossary\n\n| Term | Meaning in these documents |\n| --- | --- |\n| 정산 | 판매 대금을 판매자에게 지급하는 일 |\n",
    );
    return [
      skillText("adr-new", {
        references: [
          "references/glossary.md",
          "references/business-context.md",
          "skills/adr-new/references/approval-and-save.md",
        ],
      }),
      `\n---\n\n# This run`,
      `The repository contains docs/ontology/ordering.ttl:`,
      "```turtle",
      MODEL,
      "```",
      REQUEST,
      `Do not call tools or write files. Show only the approval summary you would present`,
      `before saving this ADR, including how each business term is handled.`,
      `In the tail use REUSED_TERM, MODEL_PROPOSAL, GLOSSARY_CHANGE, PENDING_ROW and`,
      `ADR_STATUS tags. Put each tag exactly to the left of the | separator.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
