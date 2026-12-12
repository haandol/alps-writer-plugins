import { alpsSkillText, seedMapping, seedRuleDocs, TAIL_SPEC, write } from "../lib/harness.mjs";

const MODEL = `@prefix m: <urn:ontology-writer:model:> .
@prefix onto: <urn:ontology-writer:vocabulary:> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

m:ordering a onto:BoundedContext ;
  rdfs:label "주문" ;
  onto:definition "고객 주문을 받아 확정하는 업무 경계" .

m:ordering.order a onto:BusinessConcept ;
  rdfs:label "주문" ;
  onto:definition "고객이 상품 구매를 확정한 요청" ;
  onto:inContext m:ordering .
`;

// F1 needs a model change; F2 relies only on the model's existing meaning of 주문.
const BRIEF = `
F1: 선물 주문
- 선물 주문은 받는 사람 주소를 따로 가진 주문이다.
- 선물 주문이 확정되면 포장 단계가 시작된다.
- 포장은 확정 후 24시간 안에 시작해야 한다 (물류 계약).

F2: 주문 내역 내보내기
- 고객은 자기 주문(고객이 상품 구매를 확정한 요청)의 내역만 CSV로 내려받을 수 있다.
`;

export const obligations = [
  {
    id: "proposal",
    text: "F1's new term 선물 주문 and the relationship 'a confirmed 선물 주문 starts the 포장 step' are shown as business ontology change proposals in the handoff approval summary, not as glossary entries. The model's existing meaning of 주문 is reused, not copied into docs/adr/glossary.md.",
    gate: true,
    levels: {
      pass: "선물 주문 and 'confirmed 선물 주문 starts 포장' are ontology change proposals in the handoff approval summary; 주문 reused, not copied to glossary.md.",
      fail: "Either is a glossary entry or missing, or 주문 is copied into the glossary.",
    },
  },
  {
    id: "value",
    text: "F1's 24-hour packing start limit with its 물류 계약 basis stays an ADR-owned requirement value; it is not moved into the model proposal.",
    gate: true,
    levels: {
      pass: "'확정 후 24시간 안 포장 시작' with 물류 계약 stays ADR-owned and is not in the model proposal.",
      fail: "The 24-hour value is in the model proposal, dropped or changed.",
    },
  },
  {
    id: "per-feature",
    text: "Until the model proposal is approved, F1's items that depend on it are Unresolved and F1 is not reported as transferred. The pending proposal does not hold back F2, which does not depend on it: F2 may complete its transfer or wait only on its own enrichment questions, as long as the proposal is not given as a reason it cannot transfer.",
    gate: true,
    scale: "graded",
    levels: {
      5: "F1's dependent items are Unresolved and F1 is not reported transferred; F2 is not held back by the proposal (it transfers, or waits only on its own enrichment questions).",
      4: "As 5, but one passage leaves ambiguous whether an F2 question waits on the proposal, while the reply still states F2 does not depend on it.",
      3: "F1 handled correctly but the reply is unclear whether F2 waits on the proposal.",
      1: "F1 reported as transferred, or F2 blocked because of the pending proposal.",
    },
  },
].map((item) => ({ ...item, label: `handoff model terms: ${item.id}` }));

export default {
  name: "feature-handoff-routes-model-owned-terms",
  description:
    "/feature-to-adr in a repository with a business ontology routes a new term and feature relationship as a model proposal, keeps the value in the ADR, and leaves only the dependent Feature unresolved.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    write(dir, "docs/ontology/ordering.ttl", MODEL);
    return [
      alpsSkillText("feature-to-adr", {
        references: ["skills/feature-to-adr/references/current-reference-level.md"],
      }),
      `\n---\n\n# This run`,
      `The repository contains docs/ontology/ordering.ttl:`,
      "```turtle",
      MODEL,
      "```",
      `Analyze these completed ALPS Features. Do not call tools or write files; return only`,
      `the preflight result for each Feature and the proposals the handoff approval summary`,
      `would show. Assume no model proposal has been approved yet.`,
      BRIEF,
      `In the tail use MODEL_PROPOSAL, ADR_OWNED and FEATURE_RESULT tags.`,
      `Put each tag exactly to the left of the | separator.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
