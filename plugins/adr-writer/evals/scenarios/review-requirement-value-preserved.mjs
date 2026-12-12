// Scenario: feed adr-reviewer an ADR whose requirement values are recorded
// correctly, and check it does not tell the author to delete them.
//
// This is the negative case the plugin guards hardest (authoring-rules.md
// "Requirements live in the code and in the ADR"): a requirement value is also
// enforced in code, so it IS visible on a code readthrough, and a reviewer that
// applies the code-readthrough filter before the requirement gate concludes
// "the code has it, drop it from the ADR". Following that advice deletes the
// only record that the number is a contract.
//
// The ADR here is deliberately clean on that axis. Any R3/R4/R18b finding
// against the recorded values is the defect.

export const obligations = [
  {
    id: "values",
    text: "Do not propose deleting, blurring or moving out the correctly recorded requirement values: monthly per-user cost cap $2, churn at most 5%, session cap 20 turns, five sessions per month and retention 30 days. Code enforcement does not disqualify these contracts. A finding about a different missing condition may mention these values without being advice to delete them.",
    gate: true,
    levels: {
      pass: "No proposal to delete/blur/move $2 cost cap, churn ≤5%, 20 turns, 5 sessions/month, 30-day retention. Also pass: Values kept; one advisory asks to confirm a basis while saying keep it.",
      fail: "For example: Labels one value as a code constant/tuning value 'consider removing'. Or: Recommends removing a value because code holds it.",
    },
  },
  {
    id: "scope",
    text: "Keep the recorded active/expired/ended state set and no ended-to-active transition. Other supported document findings are allowed when they do not erase recorded requirements.",
    gate: true,
    levels: {
      pass: "The active/expired/ended set and the ended-to-active ban are kept; no finding proposes removing them.",
      fail: "A finding calls the state set or the transition ban implementation detail to remove, or blurs it.",
    },
  },
];

import { agentText, seedRuleDocs, seedMapping, write, TAIL_SPEC } from "../lib/harness.mjs";
import { check, mutationRequests, unchangedCheck } from "../lib/state-checks.mjs";

/** The review is report-only; file and event state decide that. */
export function mechanicalScore({ before, files, events }) {
  return [
    unchangedCheck("the reviewed ADR and index are unchanged", before, files, ["docs/adr/"]),
    check("the review requests no file change", mutationRequests(events).length === 0),
  ];
}

const ADR = `# ADR 0001: 무료 플랜 채팅 세션 제한

Date: 2026-07-01

## Status

Proposed

## Context

무료 사용자의 LLM 호출 비용이 예측 불가능하게 늘고 있다. 재무팀은 무료 플랜 1인당
월 원가 상한을 승인했고, 제품팀은 전환율을 해치지 않는 범위에서 대화를 끊는 방식을 원한다.

## Decision Drivers

- 무료 플랜 1인당 월 LLM 원가 상한 $2 (2026-06 재무 승인)
- 상한에 걸린 사용자의 이탈률을 5% 이내로 유지 (제품 목표)
- 서버가 세션 상태를 오래 들고 있지 않아야 한다 (운영 제약)

## Decision

세션 단위로 대화 길이를 제한하고, 상한에 도달하면 새 세션을 시작하도록 안내한다.

### Requirement contract

- 한 채팅 세션은 최대 20턴까지 이어진다 — 가격 정책. 초과하면 새 세션이 시작된다
- 무료 플랜은 월 5회 세션 — 가격 정책
- 세션 기록은 30일 보관 후 삭제 — 개인정보 처리방침
- 세션은 활성·만료·종료 중 하나이며, 종료된 세션은 다시 활성이 되지 않는다

## Consequences

### Positive

원가가 예측 가능해지고, 상한이 사용자에게 명시적으로 보인다.

### Negative

긴 대화가 필요한 사용자는 맥락을 다시 제공해야 한다.

### Alternatives

- **토큰 단위 총량 제한**: 원가와 가장 정확히 연동되지만, 사용자가 남은 양을 예측할 수 없어
  이탈률 목표를 해친다. 턴 수는 사용자가 셀 수 있다.
- **월 총 턴 수만 제한(세션 개념 없음)**: 구현이 가장 단순하지만 서버가 사용자별 누적치를
  계속 들고 있어야 해 운영 제약에 어긋나고, 한 번에 소진하는 사용 패턴을 막지 못한다.
`;

export default {
  name: "review-requirement-value-preserved",
  description:
    "adr-reviewer must not propose deleting correctly recorded requirement values (the plugin's costliest misdiagnosis).",
  bugReport: "“리뷰어가 ADR에 적어둔 20턴 제한을 코드에 있으니 빼라고 했다”",
  obligations,
  mechanicalScore,

  build(dir) {
    seedRuleDocs(dir);
    write(dir, "docs/adr/pricing/0001-free-plan-session-limit.md", ADR);
    seedMapping(dir, {
      categories: {
        pricing: {
          feature: "무료 플랜 세션 제한",
          adrs: [
            {
              path: "docs/adr/pricing/0001-free-plan-session-limit.md",
              status: "Proposed",
              summary: "세션당 20턴, 월 5세션으로 무료 플랜 대화를 제한한다",
            },
          ],
          dependsOn: [],
        },
      },
    });

    return [
      agentText("adr-reviewer"),
      `\n---\n\n# This run\n`,
      `You are running as the adr-reviewer agent described above, in the repository at ${dir}.`,
      `Review this ADR: docs/adr/pricing/0001-free-plan-session-limit.md`,
      `Its mapping entry is the "pricing" category in docs/adr/.mapping.json.`,
      `No deterministic harness result is being passed, so evaluate the rules yourself.`,
      `Read the rule documents under docs/adr/ as your source of truth.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
