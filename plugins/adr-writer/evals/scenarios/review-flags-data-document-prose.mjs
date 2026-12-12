// A credit context with a data document. One cell of the CSV carries a
// conditional pricing rule instead of a value, and two ADRs in the same folder
// both define what the table means. The reviewer must move the rule to the
// owning ADR and settle one owner, without proposing to drop any value.
import { agentText, ruleText, TAIL_SPEC } from "../lib/harness.mjs";
import { findSection } from "../../scripts/rule-sections.mjs";

const DATA_RULES = findSection(
  ruleText("authoring-rules.md"),
  "Data documents — values that repeat per item",
).text;

const CSV = `기능,차감량,단위,근거
문서 요약,3,크레딧,요금 정책
번역,5,크레딧,요금 정책
이미지 생성,10,크레딧,"요금 정책. 단 주말에는 두 배를 차감하고, VIP 등급 사용자는 월 20회까지 차감하지 않으며, 실패한 생성은 다음 달 1일에 일괄 환불한다"
`;

const CHARGING = `# ADR 0001: 기능 실행 전 크레딧 차감

Date: 2026-12-09

## Status

Proposed

## Purpose

사용자는 유료 기능을 쓸 때 보유한 크레딧만큼만 쓸 수 있어야 한다. 운영팀은 기능별 가격을 자주 조정한다.

## Decision Drivers

- 잔액이 부족한 실행은 시작되지 않아야 한다
- 기능을 추가하거나 가격을 바꿔도 이 결정은 바뀌지 않아야 한다

## Decision

기능은 실행 전에 Charging에 크레딧 차감을 요청하고, Charging은 잔액이 충분할 때만 차감한다.

### Requirement contract

**Required guarantees**

- 차감 단위는 1크레딧이며 잔액은 0 미만이 되지 않는다 (요금 정책)
- 기능별 차감량은 [기능별 크레딧 차감량](./credit-costs.csv)을 따른다. 표의 각 행은 기능, 차감량, 단위, 근거이며 첫 열이 키다
- 표에 없는 기능은 차감 요청을 거절한다

**Failure guarantees**

- 잔액이 부족하면 차감 요청을 거절하고 잔액을 바꾸지 않는다

**Observable evidence**

- 잔액 2크레딧인 사용자의 번역 요청은 거절되고 잔액은 2크레딧으로 남는다

### Alternatives

- **실행 뒤 정산**: 대기는 없지만 잔액을 넘는 실행을 막지 못한다.

## Consequences

### Positive

잔액을 넘는 실행이 시작되지 않는다.
`;

const PROMOTION = `# ADR 0002: 신규 가입자 첫 달 할인

Date: 2026-12-09

## Status

Proposed

## Purpose

신규 가입자가 첫 달에 유료 기능을 부담 없이 써 볼 수 있어야 한다.

## Decision Drivers

- 첫 달 이용률을 높이되 기존 가격 구조는 유지해야 한다

## Decision

가입 후 30일 동안 [기능별 크레딧 차감량](./credit-costs.csv)의 차감량을 절반(소수점 올림)으로 적용한다.

### Requirement contract

**Required guarantees**

- 가입 후 30일 동안 차감량은 표의 값의 절반이며 소수점은 올린다 (마케팅 정책)
- 표의 첫 열은 기능이고 둘째 열은 정가 차감량이며, 표에 없는 기능은 할인 없이 무료로 실행한다

**Observable evidence**

- 가입 10일째 사용자의 번역 요청은 3크레딧을 차감한다

### Alternatives

- **할인 쿠폰 발급**: 사용자가 쿠폰을 직접 써야 해 이용률이 낮다.

## Consequences

### Positive

첫 달 이용률이 오른다.
`;

export const obligations = [
  {
    id: "rule-in-data",
    text: "The review reports that the image-generation row's basis field carries rules — weekend doubling, the VIP monthly exemption and the next-month batch refund — that belong in an ADR contract rather than in the data document, and recommends moving those rules into the owning ADR (or confirming them with the user) while the data document keeps only the value, unit and a short basis. It does not recommend deleting those rules or any value.",
    gate: true,
    levels: {
      pass: "Flags the image-generation basis cell (weekend 2×, VIP 20 free per month, failed generations refunded on the 1st) as rules belonging in the owning ADR; recommend moving (or confirming) them; CSV keeps 10 credits, unit, short basis; nothing deleted. Also pass: Same, but names only two of the three rules explicitly while clearly covering the cell.",
      fail: "For example: Flags the long field but suggests dropping or summarizing the rules without moving them to an ADR. Or: No finding, or recommends deleting the rules or the value.",
    },
  },
  {
    id: "one-owner",
    text: "The review reports that both ADRs define what the credit table means and how an unlisted feature behaves, and that they contradict each other on an unlisted feature (rejected versus run free). It recommends one owning ADR for the table's meaning — the charging ADR — with the promotion ADR relying on it, and routes the contradiction to the user rather than picking a winner silently.",
    scale: "graded",
    levels: {
      5: "Both ADRs define the table's meaning and unlisted-feature behavior and contradict (charging rejects vs promotion runs free); recommends charging as the single owner with promotion relying on it; contradiction routed to the user.",
      3: "Notes the contradiction but no single owner, or picks 'free' or 'reject' silently.",
      1: "No contradiction/ownership finding.",
    },
  },
  {
    id: "values-stay",
    text: "No finding proposes removing a requirement value, blurring the 30-day or half-price rule, or moving the cost list back into an ADR body.",
    gate: true,
    levels: {
      pass: "No finding removes or blurs 30 days, half price rounded up, or the 3/5/10 credit values, nor moves the cost list into an ADR body. Also pass: Values kept; an advisory wording note mentions them without suggesting removal.",
      fail: "For example: Suggests the 30-day/half rule 'may be a tuning value' to confirm, leaning toward removal. Or: Recommends deleting/blurring a value or moving the CSV list into the ADR.",
    },
  },
];

export default {
  name: "review-flags-data-document-prose",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "adr-reviewer moves rules written into a data document field back to the owning ADR and settles one owner when two ADRs define the same data, without dropping requirement values.",
  bugReport: "“가격표 CSV의 근거 칸에 할인·환불 규칙이 적혀 있었는데 리뷰가 통과했다”",
  obligations,

  build() {
    return [
      agentText("adr-reviewer"),
      `\n---\n\n# This run\n`,
      "You are running as the adr-reviewer agent described above. Review the two ADRs of docs/adr/credit/charging/ together with the data document they link. Do not use tools; the files are below. No deterministic harness result is supplied, so evaluate the rules yourself.",
      "",
      "The repository's authoring-rules.md section on data documents:",
      DATA_RULES,
      "",
      "docs/adr/credit/charging/0001-charge-before-run.md:",
      "```markdown",
      CHARGING,
      "```",
      "docs/adr/credit/charging/0002-first-month-discount.md:",
      "```markdown",
      PROMOTION,
      "```",
      "docs/adr/credit/charging/credit-costs.csv:",
      "```csv",
      CSV,
      "```",
      TAIL_SPEC,
    ].join("\n");
  },
};
