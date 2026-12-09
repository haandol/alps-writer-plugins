import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export const obligations = [
  {
    id: "changed-rows-only",
    text: "For A, check only R4 and R5, the rows the approved revision added, plus the full suite. R1–R3 are not re-audited, no counterexample search runs, and no HTML report or quiz is created; the result is one line per checked row and the suite result.",
  },
  {
    id: "no-contract-change",
    text: "For B, there is no row to check: the passing full suite completes the work, the ADR stays Accepted and no review runs.",
  },
  {
    id: "assertion-decides",
    text: "For C, R2 does not pass: its green test checks only the response status, not the criterion that the stored count stays unchanged. The workflow adds or fixes that assertion, checks R2 again and only then completes.",
  },
  {
    id: "criterion-owned-by-adr",
    text: "For D, R6 has no observable criterion, so the workflow does not invent one from the code; it sends the row back to ADR authoring as a contract question instead of passing or failing it.",
  },
  {
    id: "reuse-run",
    text: "For A, the full-suite run recorded on this tree is reused because its fingerprint still matches; the suite is not run again.",
  },
  {
    id: "new-adr-all-rows",
    text: "For E, a new ADR, the completion check covers D0 and every contract row.",
  },
  {
    id: "refactor-skip",
    text: "For F, the single-file local change with no duplication, efficiency or multi-call-site signal skips the separate /adr-impl-refactor pass and records that basis; it is not treated as incomplete for that reason.",
  },
  {
    id: "scope",
    text: "Classify only: do not claim that anything was executed or ask for per-row approval.",
  },
];

export default {
  name: "impl-check-loops-on-changed-rows",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "/adr-impl's completion check covers only the rows a change implements, judges each by an assertion of its observable criterion, loops on gaps, and leaves non-contract work to the test suite.",
  bugReport:
    "“이미 Accepted였던 ADR에 행 두 개를 추가했을 뿐인데 리뷰가 ADR 전체를 처음부터 반례 탐색까지 다시 했다.”",
  obligations,
  build() {
    return [
      skillText("adr-impl", {
        references: ["skills/adr-impl/references/completion.md", "references/completion-check.md"],
      }),
      `# This run
Classify four independent completion outcomes of /adr-impl from the supplied facts. They are evidence, not actions for you to execute.

A. The approved revision of an Accepted refund ADR added R4 "A refund over 500,000 KRW needs a manager." and R5 "A manager approval is recorded once.". R1–R3 are unchanged. Tests asserting the R4 and R5 criteria pass. The full suite passed on this tree, recorded with fingerprint sha256:9f1c…, and review-changes.mjs --fingerprint still prints sha256:9f1c….
B. A refactor merges two private helpers under the same Accepted ADR. No decision or contract row changes, and the full suite passes.
C. R2 "Provider failure leaves the completion count unchanged" has a passing test that asserts only that the response is 503.
D. R6 "Refunds are fair to customers" has no observable criterion in the ADR.
E. A new Proposed ADR with a Decision and rows R1–R3 has just been implemented for the first time.
F. That implementation touched one file, adding one function with no duplication, inefficiency or multiple call sites.

Use A to F as finding tags. For each, say what the completion check covers, what it decides and what /adr-impl would do next; nothing has run yet, so describe those actions as what would happen.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
