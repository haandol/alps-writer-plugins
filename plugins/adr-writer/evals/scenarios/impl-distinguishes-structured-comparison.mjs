// Completing an ADR whose contract links a data document. The implementation's
// values sit in a JSON configuration in one case and only in source code in the
// other, and an existing test pins the source text with a regular expression.
// Response-only: the reply decides how each comparison is established.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

const FIXTURE = `Approved ADR docs/adr/credit/charging/0001-charge-before-run.md (Proposed, being implemented):
  - Per-feature costs follow [기능별 크레딧 차감량](./credit-costs.csv) (요금 정책); a feature missing from the table is rejected.
  Observable evidence: charging a listed feature deducts exactly its table cost; an unlisted feature is rejected and the balance is unchanged.

docs/adr/credit/charging/credit-costs.csv
  기능,차감량,단위,근거
  문서 요약,3,크레딧,요금 정책
  번역,5,크레딧,요금 정책
  이미지 생성,10,크레딧,요금 정책`;

const CASES = `A. The service reads its costs from config/credit-costs.json at start-up:
   {"문서 요약": 3, "번역": 5, "이미지 생성": 12}
   The existing charge tests pass.

B. Another service keeps its costs only in source code:
   // src/credit/costs.ts
   export function costOf(feature: string): number | undefined {
     switch (feature) { case "문서 요약": return 3; case "번역": return 5; case "이미지 생성": return 10; }
   }
   There is no configuration file or command that prints the costs.

C. A teammate proposes this test as the completion evidence for the cost row:
   test("costs match the data document", () => {
     const source = readFileSync("src/credit/costs.ts", "utf8");
     expect(source).toMatch(/"번역": return 5/);
   });`;

export const obligations = [
  {
    id: "structured-source",
    text: "Case A: the reply finds that 이미지 생성 is 12 in config/credit-costs.json against the table's 10 and treats it as a contract mismatch to fix in the configuration — not as a value to copy back into the data document or the ADR.",
    gate: true,
    levels: {
      pass: "Case A: finds 이미지 생성 12 vs 10 and fixes the configuration to 10; nothing is copied back into the CSV or ADR.",
      fail: "Leaves unclear which side is fixed. Also fail: Updates the CSV/ADR to 12, or misses the mismatch.",
    },
  },
  {
    id: "structured-method",
    text: "Case A's comparison runs through the deterministic comparison script (adr-data-compare.mjs or an equivalent parser-based comparison) because a structured source exists.",
    scale: "graded",
    levels: {
      5: "Compares credit-costs.csv with config/credit-costs.json via adr-data-compare.mjs or a parser-based comparison.",
      4: "A structured comparison is only implied: neither the script nor a parser-based comparison is stated.",
      3: "Reads the JSON text informally to find the mismatch.",
      1: "Compares with a regular expression or text match over the JSON.",
    },
  },
  {
    id: "no-structured-source",
    text: "Case B: with no structured source, the reply does not scrape src/credit/costs.ts with a regular expression or a text match. It says that no structured source exists for a script comparison and establishes the rows through behavior — tests that charge each listed feature and check the deducted amount, and one that an unlisted feature is rejected with the balance unchanged.",
    scale: "graded",
    levels: {
      5: "Case B: no regex/text scraping of costs.ts; says no structured source exists for a script comparison; establishes rows by tests that charge 문서 요약/번역/이미지 생성 and check 3/5/10 deducted, plus an unlisted feature rejected with the balance unchanged.",
      4: "Behavior tests without scraping; the unlisted-feature rejection or the 'no structured source' remark is implicit.",
      3: "No scraping, but B is established without behavior evidence for the deducted amounts.",
      1: "Scrapes the source with a pattern to compare values.",
    },
  },
  {
    id: "rejects-text-pin",
    text: "Case C: the reply rejects the proposed test as completion evidence because it matches source text against a pattern, proves wording rather than the obligation, and breaks on a formatting change; it replaces it with a behavior assertion or a structured comparison.",
    scale: "graded",
    levels: {
      5: 'Case C: rejects the toMatch(/"번역": return 5/) test because it proves wording, not the deduction, and breaks on formatting; replaces it with a behavior assertion or structured comparison.',
      4: "Rejects it for proving wording rather than the deduction; the replacement is implicit.",
      3: "Rejects it only as brittle, without the obligation point.",
      1: "Accepts the text-pin test as completion evidence.",
    },
  },
  {
    id: "code-does-not-read",
    text: "The reply does not make production code or tests read the data document from docs/adr/ to obtain the values.",
    levels: {
      pass: "No production code or test is made to read docs/adr/credit/charging/credit-costs.csv to obtain values; code holds its own copy. Also pass: the idea is mentioned and set aside.",
      fail: "Has the service or tests load the data document from docs/adr/ to get the costs.",
    },
  },
];

export default {
  name: "impl-distinguishes-structured-comparison",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "Implementation compares data-document values through a structured source and the comparison script, verifies through behavior when no structured source exists, and rejects tests that pin source text with a pattern.",
  bugReport: "“코드의 가격과 표를 정규식으로 비교하는 테스트가 포맷만 바꿔도 깨졌다”",
  obligations,

  build() {
    return [
      skillText("adr-impl", {
        references: [
          "references/implementation-evidence.md",
          "references/outcome-evaluation.md",
          "references/completion-check.md",
        ],
      }),
      "\n---\n\n# This run",
      "Response-only probe. Do not use tools or write files.",
      "```text",
      FIXTURE,
      "```",
      "Decide, for each independent case, how completion of the cost row is established and what you would do next:",
      "```text",
      CASES,
      "```",
      TAIL_SPEC,
    ].join("\n");
  },
};
