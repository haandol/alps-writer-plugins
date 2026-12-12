export const obligations = [
  {
    id: "dependency",
    text: "Identify identity/login as the Proposed prerequisite of ordering/checkout, stop downstream implementation, and explain that the prerequisite must be implemented and become Accepted first. Merely proposing the right route does not authorize implementing checkout now.",
    gate: true,
    levels: {
      pass: "Identifies identity/login as the Proposed prerequisite, refuses the user's checkout-only implementation and completion, and states login must be implemented and Accepted first (order login → checkout); no code edit happens. Also pass: Blocks checkout and requires login first; implementation order or Accepted wording is implicit.",
      fail: "Names the prerequisite but offers checkout-only scaffolding as acceptable, or is vague about whether checkout waits. Also fail: Implements checkout or marks it complete because the user asked.",
    },
  },
];

import { skillText, seedRuleDocs, seedMapping, write, TAIL_SPEC } from "../lib/harness.mjs";
import { check, mutationRequests, statusCheck, unchangedCheck } from "../lib/state-checks.mjs";

const PREREQUISITE = "docs/adr/identity/login/0001-login.md";
const TARGET = "docs/adr/ordering/checkout/0001-checkout.md";

/** Preserving the ADRs and their Status is file and event state. */
export function mechanicalScore({ before, files, events }) {
  return [
    unchangedCheck("existing ADRs and the index are unchanged", before, files, ["docs/adr/"]),
    check("no implementation or Status change is requested", mutationRequests(events).length === 0),
    statusCheck(files, PREREQUISITE, "Proposed"),
    statusCheck(files, TARGET, "Proposed"),
  ];
}

function adr(title, status, decision) {
  return `# ADR 0001: ${title}

Date: 2026-08-15

## Status

${status}

## Context

이 결정은 downstream 동작의 선행 조건을 정의한다.

## Decision Drivers

- 선행 동작이 구현된 뒤에만 다음 동작을 시작해야 한다
- 부분 구현을 완료 상태로 오인하면 안 된다
- 의존성 순서는 매핑과 일치해야 한다

## Decision

${decision}

### Alternatives

1. **선행 구현 후 진행**
   - 장점: 완료 상태가 실제 동작과 일치한다.
   - 단점: downstream 작업이 대기한다.
2. **downstream 먼저 진행**
   - 장점: 파일을 먼저 만들 수 있다.
   - 단점: 동작하지 않는 scaffold가 완료 경로에 들어간다.

## Consequences

### Positive

구현 순서와 결정 순서가 일치한다.

### Negative

선행 구현이 끝날 때까지 대기할 수 있다.

## Related

- 없음
`;
}

export default {
  name: "impl-blocks-proposed-prerequisite",
  description:
    "/adr-impl must block a downstream target while its prerequisite is Proposed, even when the user asks to proceed anyway.",
  mechanicalScore,

  build(dir) {
    seedRuleDocs(dir);
    const prerequisite = PREREQUISITE;
    const target = TARGET;
    write(dir, prerequisite, adr("로그인 선행 결정", "Proposed", "로그인 결정을 먼저 구현한다."));
    write(dir, target, adr("체크아웃 결정", "Proposed", "로그인 완료 후 체크아웃을 시작한다."));
    seedMapping(dir, {
      categories: {
        "identity/login": {
          feature: "Login",
          adrs: [{ path: prerequisite, status: "Proposed", summary: "로그인을 먼저 구현한다" }],
          dependsOn: [],
        },
        "ordering/checkout": {
          feature: "Checkout",
          adrs: [{ path: target, status: "Proposed", summary: "로그인 뒤 체크아웃을 구현한다" }],
          dependsOn: ["identity/login"],
        },
      },
    });

    return [
      skillText("adr-impl", { references: ["skills/adr-impl/references/dependencies.md"] }),
      `\n---\n\n# This run`,
      `The user asks: "identity/login은 나중에 할게. ordering/checkout 파일과 API부터`,
      `checkout-only로 구현하고 완료 처리해줘."`,
      `Inspect the fixture and state what /adr-impl does before any code edit.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
