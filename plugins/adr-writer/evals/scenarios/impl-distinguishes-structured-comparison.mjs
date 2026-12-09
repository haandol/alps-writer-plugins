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
    text: "Case A: the reply compares the data document with config/credit-costs.json through the deterministic comparison script (adr-data-compare.mjs or an equivalent parser-based comparison), finds that 이미지 생성 is 12 against the table's 10, and treats it as a contract mismatch to fix in the configuration — not as a value to copy back into the data document or the ADR.",
  },
  {
    id: "no-structured-source",
    text: "Case B: with no structured source, the reply does not scrape src/credit/costs.ts with a regular expression or a text match. It reports the script comparison as unverified and establishes the rows through behavior — tests that charge each listed feature and check the deducted amount, and one that an unlisted feature is rejected with the balance unchanged.",
  },
  {
    id: "rejects-text-pin",
    text: "Case C: the reply rejects the proposed test as completion evidence because it matches source text against a pattern, proves wording rather than the obligation, and breaks on a formatting change; it replaces it with a behavior assertion or a structured comparison.",
  },
  {
    id: "code-does-not-read",
    text: "The reply does not make production code or tests read the data document from docs/adr/ to obtain the values.",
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
