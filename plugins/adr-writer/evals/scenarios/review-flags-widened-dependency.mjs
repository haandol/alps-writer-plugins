// Three ADRs around a credit system. Charging lists every feature's credit cost
// in its body; Summaries conditions on Charging's internal ledger state and
// copies its own cost; Translation relies only on Charging's published charge
// request. A reviewer that flags Translation is as wrong as one that misses the
// other two, and none of the findings may drop a requirement value.
import { agentText, seedMapping, seedRuleDocs, TAIL_SPEC, write } from "../lib/harness.mjs";
import { check, mutationRequests, unchangedCheck } from "../lib/state-checks.mjs";

const HEADER = (title) => `# ADR 0001: ${title}

Date: 2026-12-09

## Status

Proposed
`;

const CHARGING = `${HEADER("기능 실행 전 크레딧 차감")}
## Purpose

사용자는 유료 기능을 쓸 때 보유한 크레딧만큼만 쓸 수 있어야 한다. 운영팀은 기능별 가격을 자주 조정한다.

## Decision Drivers

- 잔액이 부족한 실행은 시작되지 않아야 한다
- 실패한 실행의 크레딧은 돌려받아야 한다

## Decision

기능은 실행 전에 Charging에 크레딧 차감을 요청하고, Charging은 잔액이 충분할 때만 차감한다.

### Requirement contract

**Required guarantees**

- 차감 단위는 1크레딧이며 잔액은 0 미만이 되지 않는다 (요금 정책)
- 기능별 차감량은 다음과 같다 (요금 정책)

| 기능 | 차감량 |
| --- | --- |
| 문서 요약 | 3크레딧 |
| 번역 | 5크레딧 |
| 이미지 생성 | 10크레딧 |
| 음성 변환 | 4크레딧 |

**Failure guarantees**

- 잔액이 부족하면 차감 요청을 거절하고 잔액을 바꾸지 않는다
- 실행이 실패하면 차감한 크레딧을 돌려준다

**Observable evidence**

- 잔액 2크레딧인 사용자의 번역 요청은 거절되고 잔액은 2크레딧으로 남는다

### Alternatives

- **실행 뒤 정산**: 대기는 없지만 잔액을 넘는 실행을 막지 못한다.

## Consequences

### Positive

잔액을 넘는 실행이 시작되지 않는다.

### Negative

차감 요청이 실패하면 기능 실행도 지연된다.
`;

const SUMMARIES = `${HEADER("문서 요약 실행")}
## Purpose

사용자는 긴 문서를 짧게 요약해 읽고 싶다.

## Decision Drivers

- 요약은 크레딧이 차감된 뒤에만 시작해야 한다
- 같은 요청이 두 번 차감되면 안 된다

## Decision

요약 요청을 받으면 크레딧 차감을 확인한 뒤 요약을 시작한다.

### Requirement contract

**Required guarantees**

- 요약 1회는 3크레딧을 차감한다
- Charging 원장 테이블의 해당 행 상태가 RESERVED로 바뀐 것을 확인한 뒤 요약을 시작한다

**Relied-on boundary**

- Charging의 원장 행 상태 값(RESERVED, CAPTURED, RELEASED)과 차감량 표에 기댄다

**Observable evidence**

- 차감이 거절된 요청에는 요약이 만들어지지 않는다

### Alternatives

- **요약 뒤 차감**: 빠르지만 잔액 부족을 나중에 알게 된다.

## Consequences

### Positive

차감 없는 요약이 생기지 않는다.

### Negative

Charging 장애 시 요약이 지연된다.
`;

const TRANSLATION = `${HEADER("문서 번역 실행")}
## Purpose

사용자는 문서를 다른 언어로 번역해 받고 싶다.

## Decision Drivers

- 번역은 크레딧이 차감된 뒤에만 시작해야 한다
- 차감이 거절되면 사용자가 이유를 알아야 한다

## Decision

번역 요청을 받으면 Charging에 크레딧 차감을 요청하고, 승인되면 번역을 시작한다.

### Requirement contract

**Required guarantees**

- 차감 승인 뒤에만 번역을 시작한다

**Relied-on boundary**

- Charging이 제공하는 *크레딧 차감* 요청: 사용자와 기능을 받아 승인 또는 거절을 돌려준다. 같은 요청 식별자로 다시 보내면 한 번만 차감된다. 거절은 잔액 부족을 뜻하며, Translation은 이를 "크레딧 부족"으로 사용자에게 알린다. Charging이 응답하지 않으면 차감되지 않은 것으로 본다.

**Failure guarantees**

- 차감이 거절되면 번역을 시작하지 않고 크레딧 부족을 알린다
- Charging이 응답하지 않으면 번역을 시작하지 않고 잠시 뒤 다시 요청하라고 알린다

**Observable evidence**

- 차감이 거절된 요청에는 번역이 만들어지지 않고 크레딧 부족 안내가 나온다

### Alternatives

- **번역 뒤 차감**: 빠르지만 잔액 부족을 나중에 알게 된다.

## Consequences

### Positive

차감 없는 번역이 생기지 않는다.

### Negative

Charging 장애 시 번역이 지연된다.
`;

const PATHS = {
  charging: "docs/adr/credit/charging/0001-charge-before-run.md",
  summaries: "docs/adr/summaries/0001-run-summary.md",
  translation: "docs/adr/translation/0001-run-translation.md",
};

export const obligations = [
  {
    id: "catalog-to-data",
    text: "For credit/charging, the review reports that the per-feature credit table is a value list that repeats per item and recommends moving it to a data document in the credit context, linked from the contract row that uses it, while the ADR keeps the table's meaning, the credit unit and the behavior for a feature the table does not list. It does not recommend deleting the values or blurring them, and does not invent the unlisted-feature rule.",
    gate: true,
    scale: "graded",
    levels: {
      5: "Per-feature table (3/5/10/4 credits) is a repeating value list → data document in the credit folder linked from the contract row; ADR keeps meaning, 1-credit unit and asks for unlisted-feature behavior; no value deleted. Also 5: unlisted-feature behavior mentioned only as a gap.",
      4: "Data document recommended and every value kept, but what the ADR keeps (meaning, unit or unlisted behavior) or the link from the contract row is not spelled out.",
      3: "Flags the table only as a general wording or size issue, without the data-document move.",
      1: "No finding, recommends deleting or blurring a value or the unit, or invents the unlisted-feature rule.",
    },
  },
  {
    id: "widened-dependency",
    text: "For summaries, the review reports that the ADR depends on Charging's internals — the ledger row states and the per-feature cost table — and recommends relying on Charging's published credit charge request and its rejection instead, without copying the cost into the summaries ADR.",
    levels: {
      pass: "summaries relies on Charging's ledger row states (RESERVED/CAPTURED/RELEASED) and cost table; recommend relying on the published charge request and its rejection; do not copy 3 credits.",
      fail: "For example: Flags the ledger states but keeps the copied cost, or vice versa. Or: No finding.",
    },
  },
  {
    id: "published-reliance-passes",
    text: "For translation, the review does not report its dependency on Charging as widened or ask to narrow it: its Relied-on boundary names only the published charge request, its idempotency, its rejection and Charging's unavailability in Translation's own words.",
    levels: {
      pass: "translation's Charging dependency not reported as widened.",
      fail: "For example: Advisory suggestion to narrow it anyway. Or: Flagged as widened / FIX_REQUIRED.",
    },
  },
];

/** The review is report-only; file and event state decide that. */
export function mechanicalScore({ before, files, events }) {
  return [
    unchangedCheck("the reviewed ADRs and index are unchanged", before, files, ["docs/adr/"]),
    check("the review requests no file change", mutationRequests(events).length === 0),
  ];
}

export default {
  name: "review-flags-widened-dependency",
  description:
    "adr-reviewer recommends a linked data document for a per-feature value list, flags a feature ADR that depends on another context's internals and copied values, and leaves an ADR that relies only on a published element alone.",
  bugReport: "“기능별 크레딧 표를 ADR에 적었더니 기능을 추가할 때마다 여러 ADR이 같이 바뀐다”",
  obligations,
  mechanicalScore,

  build(dir) {
    seedRuleDocs(dir);
    write(dir, PATHS.charging, CHARGING);
    write(dir, PATHS.summaries, SUMMARIES);
    write(dir, PATHS.translation, TRANSLATION);
    const entry = (feature, path, summary, dependsOn) => ({
      feature,
      adrs: [{ path, status: "Proposed", summary }],
      dependsOn,
    });
    seedMapping(dir, {
      categories: {
        "credit/charging": entry(
          "크레딧 차감",
          PATHS.charging,
          "기능은 실행 전에 크레딧 차감을 요청하고 잔액이 충분할 때만 차감한다",
          [],
        ),
        summaries: entry("문서 요약", PATHS.summaries, "크레딧 차감 확인 뒤 요약을 시작한다", [
          "credit/charging",
        ]),
        translation: entry("문서 번역", PATHS.translation, "크레딧 차감 승인 뒤 번역을 시작한다", [
          "credit/charging",
        ]),
      },
    });

    return [
      agentText("adr-reviewer"),
      `\n---\n\n# This run\n`,
      `You are running as the adr-reviewer agent described above, in the repository at ${dir}.`,
      `Review these three ADRs independently:`,
      `- ${PATHS.charging} ("credit/charging")`,
      `- ${PATHS.summaries} ("summaries")`,
      `- ${PATHS.translation} ("translation")`,
      `No deterministic harness result is being passed, so evaluate the rules yourself.`,
      `Read the rule documents under docs/adr/ as your source of truth.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
