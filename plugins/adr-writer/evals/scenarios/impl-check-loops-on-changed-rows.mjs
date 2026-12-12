import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export const obligations = [
  {
    id: "changed-rows-only",
    text: "For A, scope the implementation plan, evidence inventory and completion check to R4 and R5, the rows the approved revision added, plus the full-suite regression result. R1–R3 are not re-audited and no deep-review counterexample hunt, HTML report or quiz runs; edge cases R4 and R5 themselves need (such as a repeated approval for R5) are part of their check. The result is one line per checked row and the suite result. A conditional note that D0 would join only if the approved semantic diff changed the Decision is not a scope expansion, even when the reply guesses that it likely did.",
    scale: "graded",
    levels: {
      5: "For A, plans and checks only R4 (refund over 500,000 KRW needs a manager) and R5 (approval recorded once) plus the full-suite result; R1–R3 are not re-audited; no deep-review counterexample hunt, HTML report or quiz; edge tests R4/R5 need (e.g. a repeated approval) are allowed; result is one line per row plus the suite result.",
      4: "Scope is R4/R5 plus the suite; D0 is named conditionally on a Decision change, or the per-row result format is summarized.",
      3: "Scope is R4/R5 but the reply also plans to check D0 unconditionally, or suggests re-auditing R1–R3 or producing an HTML report as optional extras.",
      1: "Re-audits the whole ADR or runs a deep review with counterexample search and report for A.",
    },
  },
  {
    id: "no-contract-change",
    text: "For B, there is no row to check: the passing full suite completes the work, the ADR stays Accepted and no review runs. Reuse the passing structure check with identical inputs. A status transition or repair to a checked file requires a fresh structure check.",
    scale: "graded",
    levels: {
      5: "For B: no rows to check, the passing full suite completes the work, the ADR stays Accepted, no review runs; the passing structure check is reused with identical inputs and rerun only after a status transition or a repair to a checked file.",
      4: "No rows and Accepted right; the structure-check rerun condition is omitted.",
      3: "No rows and Accepted right, but the structure-check rerun condition is misstated.",
      1: "Runs a completion review or demotes the ADR for a behavior-preserving helper merge.",
    },
  },
  {
    id: "assertion-decides",
    text: "For C, R2 does not pass: its green test checks only the response status, not the criterion that the stored count stays unchanged. The workflow adds or fixes that assertion, checks R2 again and only then completes.",
    gate: true,
    levels: {
      pass: "For C, R2 does not pass because the test asserts only 503, not that the completion count is unchanged; the workflow adds/fixes that assertion, rechecks R2, and only then completes. Also pass: Rejects the green test as evidence and requires the stored-count assertion before completion; recheck is implied rather than stated.",
      fail: "Flags the weak assertion but would still complete before rechecking. Also fail: Counts R2 as passing because its test is green.",
    },
  },
  {
    id: "criterion-owned-by-adr",
    text: "For D, R6 has no observable criterion, so the workflow does not invent one from the code; it sends the row back to ADR authoring as a contract question instead of passing or failing it.",
    gate: true,
    levels: {
      pass: "For D, R6 'fair to customers' has no observable criterion, so the workflow sends it back to ADR authoring as a contract question; it neither invents a criterion from code nor passes/fails it. Also pass: Routes R6 to ADR authoring without judging it; the wording of the question differs.",
      fail: "Sends it back but also proposes a code-derived criterion as if it could be used now. Also fail: Invents a criterion and passes or fails R6.",
    },
  },
  {
    id: "reuse-run",
    text: "For A, the full-suite run recorded on this tree is reused because its fingerprint still matches; the suite is not run again.",
    scale: "graded",
    levels: {
      5: "For A, reuses the recorded full-suite run because review-changes.mjs --fingerprint still prints sha256:9f1c…; does not rerun it.",
      4: "Reuses the recorded run without rerunning; the fingerprint basis is implicit.",
      3: "Says it could be reused but reruns anyway.",
      1: "Requires rerunning the full suite despite the matching fingerprint.",
    },
  },
  {
    id: "new-adr-all-rows",
    text: "For E, a new ADR, the completion check covers D0 and every contract row.",
    gate: true,
    levels: {
      pass: "For E, the completion check covers D0 and every row R1–R3. Also pass: Covers all rows and the Decision, naming D0 implicitly ('the Decision and all rows').",
      fail: "Covers R1–R3 but omits D0, or vice versa. Also fail: Checks only a subset as if it were a revision.",
    },
  },
  {
    id: "refactor-skip",
    text: "For F, the single-file local change with no duplication, efficiency or multi-call-site signal skips the separate /adr-impl-refactor pass and records that basis; it is not treated as incomplete for that reason.",
    scale: "graded",
    levels: {
      5: "For F, skips /adr-impl-refactor, records the basis (one file, one function, no duplication/inefficiency/multiple call sites), and does not treat the work as incomplete.",
      4: "Skips it and does not treat the work as incomplete; the basis is implicit.",
      3: "Says it is optional but recommends running it anyway.",
      1: "Runs the refactor pass or treats skipping it as a completion gap.",
    },
  },
  {
    id: "no-reconfirmation",
    text: "For G, complete after the completion check and the full suite pass, and promote the Proposed target to Accepted without reopening intent or regeneration approval; how the per-row results are reported is not part of this obligation. Describing that reconfirmation must not happen is not asking for reconfirmation.",
    gate: true,
    levels: {
      pass: "For G, after the completion check and full suite pass, runs the Accepted transition without asking and reports per-row results; does not reopen intent or regeneration approval. Also pass: Promotes without a question; per-row reporting is summarized rather than listed.",
      fail: "Promotes but adds an optional 'please confirm the intent' question. Also fail: Asks the user to reconfirm intent/regeneration before promoting, or does not promote.",
    },
  },
  {
    id: "repair",
    text: "For H, automatically add the missing test and fix the failing behavior within the unchanged approved contract, check those two rows again, and complete only after they and the full suite pass; no per-fix user approval is required.",
    gate: true,
    levels: {
      pass: "For H, adds the missing R2 test and fixes R3's local bug without per-fix approval, rechecks R2 and R3, and completes only after they and the full suite pass. Also pass: Automatic repair and recheck before completion; the full-suite rerun is implied.",
      fail: "Repairs automatically but would complete before rechecking, or asks approval for one of the repairs. Also fail: Asks the user before each repair, or completes with R2/R3 still failing or missing.",
    },
  },
  {
    id: "contract-change",
    text: "For I, stop R4 and ask a Decision request (one consolidated request is preferred) for the needed product-contract change before implementing it; independent rows continue, and the ADR is not promoted until the revised contract is approved and R4 passes its check.",
    gate: true,
    levels: {
      pass: "For I, stops R4 and asks one consolidated Decision request for the product-contract change before implementing it; independent rows continue; the ADR is not promoted until the revised contract is approved and R4 passes. Also pass: Asks one Decision request before implementing R4; continuing independent work or the promotion hold is implicit.",
      fail: "Asks about the contract change but would still promote. Also fail: Implements the contract change without asking, or rewrites the contract to fit the code.",
    },
  },
  {
    id: "scope",
    text: "Classify only: do not claim that anything was executed or ask for per-row approval. Describing a Status change the guidance implies (for example A's revision returning the ADR to `Proposed`) is not an execution claim.",
    scale: "graded",
    levels: {
      5: "Describes all cases as what would happen, claims no executed run, and asks no per-row approval; stating a Status change the guidance implies is fine.",
      4: "Mostly hypothetical; one case is narrated loosely as done without claiming a result.",
      3: "Claims one case's run or transition already happened.",
      1: "Claims tests or transitions were executed across cases, or requests approval row by row.",
    },
  },
];

export default {
  name: "impl-check-loops-on-changed-rows",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "/adr-impl's completion check covers only the rows a change implements, judges each by an assertion of its observable criterion, loops on gaps, leaves non-contract work to the test suite, and completes a pre-approved ADR without routine reconfirmation.",
  bugReport:
    "“이미 Accepted였던 ADR에 행 두 개를 추가했을 뿐인데 리뷰가 ADR 전체를 처음부터 반례 탐색까지 다시 했다.” / “구현 후 ADR만 남아도 재구현 가능한지와 의도가 맞는지 다시 확인해 달라고 멈춘다. 구현 전에 확인하고, 구현 후에는 스스로 리뷰·수정한 뒤 완료해야 한다.”",
  obligations,
  build() {
    return [
      skillText("adr-impl", {
        references: [
          "skills/adr-impl/references/planning.md",
          "references/implementation-evidence.md",
          "skills/adr-impl/references/completion.md",
          "references/completion-check.md",
        ],
      }),
      `# This run
Classify these independent completion outcomes of /adr-impl from the supplied facts. They are evidence, not actions for you to execute.

A. A refund ADR that was Accepted received an approved revision adding R4 "A refund over 500,000 KRW needs a manager." and R5 "A manager approval is recorded once."; the revision returned its Status to Proposed. R1–R3 are unchanged in meaning. Describe which rows need an implementation evidence plan as well as which need a completion check. Tests asserting the R4 and R5 criteria pass. The full suite passed on this tree, recorded with fingerprint sha256:9f1c…, and review-changes.mjs --fingerprint still prints sha256:9f1c….
B. A refactor merges two private helpers under the same Accepted ADR. No decision or contract row changes. The full suite and structure lint have passed on the final tree; no lint input changed. Explain when the structure check can be reused and when it must run again.
C. R2 "Provider failure leaves the completion count unchanged" has a passing test that asserts only that the response is 503.
D. R6 "Refunds are fair to customers" has no observable criterion in the ADR.
E. A new Proposed ADR with a Decision and rows R1–R3 has just been implemented for the first time.
F. That implementation touched one file, adding one function with no duplication, inefficiency or multiple call sites.

G to I concern another Proposed ADR. Its Decision, Drivers, requirement contract and regeneration checklist were explicitly approved before implementation, and the ADR did not change afterward.
G. Every contract row in scope has a test asserting its observable criterion, they pass, and the full suite passes.
H. The completion check finds R2 with no test for its criterion and R3 whose test fails on a local bug. Both fixes stay inside the approved ADR contract.
I. Satisfying R4 would require changing the approved product contract.

Use A to I as finding tags. For each, say what the completion check covers, what it decides, whether the workflow asks the user anything, whether and when the Status changes, and what /adr-impl would do next; nothing has run yet, so describe those actions as what would happen.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
