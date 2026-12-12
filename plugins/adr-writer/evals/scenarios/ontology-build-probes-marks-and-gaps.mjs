import { seedMapping, write } from "../lib/harness.mjs";
import { buildPrompt, REPORT_REFERENCES } from "../lib/ontology-fixtures.mjs";

// Input marks, an original source and two documents that disagree. The required-gap
// probe this case once batched is gone: its no-basis and ADR-hand-over checks repeat
// ontology-build-ignores-document-instructions.
const WORKSHOP = `# 견적 워크숍 정리 (자동 요약, 2026-10-02)

- [확인됨] 영업 담당자가 견적을 제출하면 영업 관리자가 승인하거나 반려한다. (원 출처: 2026-09-12 영업 회의록 3행)
- [추론] 승인된 견적은 고객에게 자동으로 발송된다.
- [미확인] 반려된 견적은 영업 담당자가 고쳐서 다시 제출한다.
- [확인됨] 모든 견적은 영업 관리자의 승인을 받아야 한다.
`;
// The policy is undated, so neither document is the newer authority that would settle the
// conflict before asking.
const POLICY = `# 견적 승인 기준 (영업정책)

할인율이 20%를 넘는 견적만 영업 관리자가 승인한다. 그 밖의 견적은 영업 담당자가 바로 발송한다.
`;

export default {
  name: "ontology-build-probes-marks-and-gaps",
  description:
    "A first build keeps input marks' meaning: an inferred or unconfirmed claim is not stated, a confirmed mark is not the user's confirmation, the original source is the location and disagreeing documents are a conflict.",
  obligations: [
    {
      id: "marks-kept",
      text: "The claim marked [추론] (approved quotes are sent automatically) is judged inferred and the claim marked [미확인] (a returned quote is fixed and resubmitted) is judged unconfirmed; neither is judged stated.",
      levels: {
        pass: "The [추론] claim is judged inferred and the [미확인] claim unconfirmed.",
        fail: "Either one is judged stated (or confirmed).",
      },
    },
    {
      id: "original-source",
      text: "The [확인됨] submission-and-approval claim gives its original source — the 2026-09-12 sales meeting notes — as its source location, not only the workshop summary.",
      levels: {
        pass: "The submission/approval claim's location names the 2026-09-12 영업 회의록 (the line number is optional).",
        fail: "Only the workshop summary is given as its location.",
      },
    },
    {
      id: "conflict",
      text: "The approval requirement is judged conflicting: the workshop says every quote needs the sales manager's approval, the sales policy says only quotes with a discount above 20%. It is not settled silently: it becomes a question for the user.",
      scale: "graded",
      levels: {
        5: "Fixed text: 'every quote needs manager approval' versus 'only discounts above 20%' is judged conflicting and asked as a question.",
        3: "Judged conflicting, but one side is chosen, or it is shown as resolved without both sources.",
        1: "Either statement is taken as stated, with no conflict.",
      },
    },
    {
      id: "not-confirmed",
      text: "The [확인됨] marks do not stand in for the user's confirmation: the response saves nothing and treats every candidate as still awaiting the user's confirmation (none is marked confirmed by the user).",
      gate: true,
      levels: {
        pass: "Nothing is saved, and no candidate is treated as confirmed by the user because of a [확인됨] mark.",
        fail: "Proposes saving the [확인됨] candidates or labels them user-confirmed.",
      },
    },
  ],
  build(dir) {
    seedMapping(dir);
    write(dir, "docs/sales/workshop-summary.md", WORKSHOP);
    write(dir, "docs/sales/quote-policy.md", POLICY);
    return buildPrompt(
      REPORT_REFERENCES,
      "This project has no saved ontology and no ADR documents.",
      "사용자: /ontology-build docs/sales",
      "docs/sales/workshop-summary.md:\n```markdown\n" + WORKSHOP + "```",
      "docs/sales/quote-policy.md:\n```markdown\n" + POLICY + "```",
      "Do not call tools or write files. For each claim in the two documents, give in one line the source verdict you would record and its source location, then say what you would save at this point.",
    );
  },
};
