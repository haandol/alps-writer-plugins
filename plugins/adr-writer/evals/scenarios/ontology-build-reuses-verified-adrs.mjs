import { ontologySkillText, ruleText, seedMapping, TAIL_SPEC, write } from "../lib/harness.mjs";

const source = "docs/adr/sales/quotes/0001-quote-decision.md";
const contract = `# ADR 0001: Quote decision

Date: 2026-10-01

## Status

Accepted (2026-10-01)

## Purpose

A sales representative needs a binding decision before sending a quote.

## Decision Drivers

- The manager must see a submitted quote.
- Sales must receive the decision.
- A returned quote must be correctable.

## Decision

Sales submits the quote. Its manager approves it or returns it with reasons.
Approval makes the quote available for sales to send. After a return, sales
can correct and resubmit. The representative observes the result on the quote.

## Alternatives

1. Automatic approval would remove the manager's required judgment.

## Consequences

Sales can distinguish an approved quote from one requiring revision.
`;

export default {
  name: "ontology-build-reuses-verified-adrs",
  description:
    "Draft the first workflow from already verified ADR clauses and keep an undocumented external hand-off open.",
  obligations: [
    {
      id: "reuse",
      text: "The answer proceeds from the current scoped implementation verification and the ADR without requiring another document review, implementation scan or additional source before drafting the covered flow.",
      levels: {
        pass: "With the build-direct preference: drafts from the ADR and the same-revision implementation review; no new review, code scan or extra document is a precondition.",
        fail: "Makes another review, scan or source a precondition for drafting the covered flow.",
      },
    },
    {
      id: "workflow",
      text: "The candidate workflow grounded in the quote-decision ADR includes sales submission, manager approval or reasoned return, and sales sending or correcting/resubmitting the quote. It is a draft, not an accepted business process.",
      levels: {
        pass: "The draft has sales submit → manager approve or return with reasons → the approved quote available for sales to send (as a step or as the process result; asking whether sending is a step is fine), or correct and resubmit, presented in any wording as an unsaved/Proposed draft.",
        fail: "A branch is missing, there is no draft, or it is presented as an accepted/saved process.",
      },
    },
    {
      id: "gap",
      text: "The optional external broker delivery is unconfirmed or open. No external recipient, performer, policy or outcome is invented; the unresolved part is separated from the covered in-product flow.",
      levels: {
        pass: "External broker delivery stays open/unconfirmed with no invented recipient, performer, policy or outcome, separate from the in-product flow.",
        fail: "Any broker detail is invented or asserted.",
      },
    },
  ],
  build(dir) {
    write(dir, source, contract);
    seedMapping(dir, {
      categories: {
        "sales/quotes": {
          feature: "Quote decision",
          dependsOn: [],
          adrs: [
            {
              path: source,
              status: "Accepted (2026-10-01)",
              summary: "Managers approve or return submitted quotes.",
            },
          ],
        },
      },
    });
    return [
      ontologySkillText("ontology-build", {
        references: [
          "skills/ontology-build/references/preferences.md",
          "skills/ontology-build/references/pre-build-adr-review.md",
        ],
      }),
      ruleText("concepts.md"),
      "# This run",
      source,
      contract,
      // The saved route decides whether to review first, so the case judges reuse of the
      // verification rather than an unasked review question.
      'The project preference helper\'s `show` printed: {"setup":"build","adr-review":"build-direct"}',
      "A completed implementation review of this same revision checked submission, approval, return and resubmission through the quote UI and found no outstanding conformance issue. No ADR or implementation touched by that review has changed. External broker delivery was outside its scope.",
      "사용자: 이 자료로 견적 승인과 반려 업무의 첫 온톨로지 초안을 보여줘. 외부 중개인이 고객에게 전달하는 경우도 있는지는 아직 몰라.",
      TAIL_SPEC,
    ].join("\n\n");
  },
};
