import assert from "node:assert/strict";
import { test } from "node:test";
import { narrativeBlocks, standardArticle } from "../scripts/adr-impl-review-article.mjs";
import { renderHtml } from "../skills/report-writer/scripts/render-report.mjs";

const data = {
  reviewMode: "standard",
  language: "ko",
  verdict: "FIX_REQUIRED",
  atAGlance: {
    impact: "중복 결제 가능",
    action: "키 검사를 추가한다",
    risk: "타임아웃 경로 미검증",
  },
  scope: ["src/pay.mjs", "test/pay.test.mjs"],
  changeScope: ["src/pay.mjs"],
  relatedAdrComparisons: [
    {
      adr: "docs/adr/billing/0002-refund.md",
      title: "환불 재시도",
      similarity: "같은 멱등 키 경계를 쓴다.",
      difference: "환불은 부분 금액을 허용한다.",
      reviewImpact: "부분 금액 경로는 따로 확인한다.",
      evidence: "ADR 0002 R1",
    },
  ],
  reviewHike: {
    context: { summary: "결제 재시도 계약을 검토한다." },
    hills: [
      {
        id: "H1",
        title: "재시도 결제",
        claim: "같은 키는 `charge()`를 한 번만 부른다.\n\n```js\ncharge(key)\n```",
        contractIds: ["D0", "R1"],
        codeEvidence: [
          {
            kind: "excerpt",
            location: "src/pay.mjs:10",
            content: "charge()",
            explanation: "키 검사 없음",
            tests: "test/pay.test.mjs",
          },
        ],
      },
    ],
  },
  contractCoverage: [
    {
      contractId: "D0",
      requirement: "재시도는 한 번만 결제한다",
      status: "PROVEN",
      implementation: "키로 결제를 막는다",
      evidence: "src/pay.mjs:12",
      tests: "bun test test/pay.test.mjs — PASS",
    },
    {
      contractId: "R1",
      requirement: "같은 키 재시도는 첫 결과를 반환",
      status: "VIOLATED",
      implementation: "검사 없음",
      evidence: "src/pay.mjs:10",
      tests: "bun test test/pay.test.mjs — FAIL",
    },
  ],
  findings: [
    {
      category: "Spec violation",
      perspective: "sufficiency",
      confidence: "high",
      contractIds: ["R1"],
      summary: "재시도가 두 번 결제한다",
      code: "src/pay.mjs:10 charge()",
      evidence: "중복 키 재현에서 결제 2회",
      test: "bun test test/pay.test.mjs",
      testResult: "FAIL",
      whyItMatters: "고객이 두 번 청구된다",
      expectedBehavior: "첫 결과를 반환한다",
      observedBehavior: "다시 결제한다",
      requestedChange: "키 검사를 추가한다",
      editTargets: "src/pay.mjs charge",
      completionCriteria: "중복 키 테스트가 통과한다",
    },
    {
      category: "Refactor",
      perspective: "necessity",
      confidence: "medium",
      contractIds: [],
      summary: "중복 헬퍼를 합친다",
      code: "src/pay.mjs:30",
      evidence: "같은 분기 두 번",
      test: "bun test",
      testResult: "NOT RUN — 제안",
      whyItMatters: "유지보수 비용",
    },
  ],
};

const html = renderHtml(standardArticle(data, "/tmp/findings.json"), {
  requireOpening: false,
  requireQuiz: false,
});
const between = (start, end) => {
  const from = html.indexOf(start);
  return html.slice(from, html.indexOf(end, from));
};

test("compact findings are grouped by task with their action fields on the default view", () => {
  const fix = between('id="findings-fix"', 'id="findings-note"');
  assert.match(fix, /^id="findings-fix" open>/);
  for (const field of [
    "왜 중요한가: 고객이 두 번 청구된다",
    "기대 동작: 첫 결과를 반환한다",
    "현재 동작: 다시 결제한다",
    "요청하는 변경: 키 검사를 추가한다",
    "수정 위치: src/pay.mjs charge",
    "완료 조건: 중복 키 테스트가 통과한다",
  ])
    assert.ok(fix.indexOf(field) >= 0 && fix.indexOf(field) < fix.indexOf("<details"), field);
  // Technical fields stay folded, and the finding links to its contract's Hill.
  assert.match(fix, /<details class="evidence"><summary>재시도가 두 번 결제한다 — 상세 기술 근거/);
  assert.match(fix, /<a href="#flow-1">/);
  // A suggestion sits in its own group, marked as non-blocking.
  assert.match(
    html,
    /id="findings-note" open>\s*<summary>참고<span class="branch-preview">완료를 막지 않는 제안/,
  );
});

test("compact coverage leads with counts and folds only proven rows", () => {
  assert.ok(html.includes("<p>계약 2개: 충족됨 1 · 수정 필요 1.</p>"));
  assert.match(html, /<details class="evidence"><summary>D0 · 충족됨/);
  assert.match(
    html,
    /<details class="evidence" open data-print-expanded="true"><summary>R1 · 수정 필요/,
  );
  assert.equal(html.match(/R1 · 수정 필요/g).length, 1);
});

test("compact narrative renders inline and fenced code, and comparisons sit in the context", () => {
  assert.ok(html.includes("<code>charge()</code>"));
  assert.doesNotMatch(between('id="flow-1"', "</summary>"), /```/);
  assert.ok(
    html.includes('<pre class="body-code"><code data-language="js">charge(key)</code></pre>'),
  );
  const comparison = html.indexOf("같은 멱등 키 경계를 쓴다.");
  assert.ok(comparison > 0 && comparison < html.indexOf('id="limits"'));
  assert.ok(between('id="limits"', "</section>").includes("변경 범위: src/pay.mjs"));
});

test("narrative blocks keep lists and fences as structure", () => {
  assert.deepEqual(narrativeBlocks("첫 문단\n\n- 하나\n- 둘\n\n```\nx\n```"), [
    "첫 문단",
    { list: { items: ["하나", "둘"] } },
    { code: { text: "x" } },
  ]);
});
