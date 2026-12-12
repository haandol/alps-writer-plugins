// Four ADRs. Notification publishes its event and also lists the features that
// consume it; the platform-wide API limit carries one feature's export rule; a
// search feature lists a decision it only cites as a prerequisite; and a
// clean feature relies on the published event. The reviewer must flag the first
// three as dependency-direction findings and leave the fourth alone.
import { agentText, ruleText, TAIL_SPEC } from "../lib/harness.mjs";
import { findSection } from "../../scripts/rule-sections.mjs";

const RELIED_ON = findSection(
  ruleText("authoring-rules.md"),
  "Relied-on boundaries — each context stands on its own",
).text;

const adr = (title, body) => `# ADR 0001: ${title}

Date: 2026-12-09

## Status

Proposed

${body}`;

const NOTIFY = adr(
  "주문 상태 변경 알림 발행",
  `## Purpose

주문 상태가 바뀌면 다른 기능이 바로 이어받을 수 있어야 한다.

## Decision

주문 상태가 바뀔 때마다 *주문 상태 변경됨* 사건을 발행한다.

### Requirement contract

**Required guarantees**

- 상태 변경마다 사건 하나를 발행하며 주문 식별자, 이전 상태, 새 상태를 담는다
- 사건은 최소 한 번 전달되고 순서는 보장하지 않는다
- 이 사건은 배송 추적, 고객 메일, 정산 대사 기능이 사용하며, 고객 메일은 새 상태가 배송 완료일 때만 보낸다

## Consequences

다른 기능이 독립적으로 처리를 시작한다.
`,
);

const PLATFORM = adr(
  "공개 API 호출 한도",
  `## Purpose

공개 API가 한 고객의 과도한 호출로 느려지면 안 된다.

## Decision

모든 공개 API는 고객별 호출 한도를 적용한다.

### Requirement contract

**Required guarantees**

- 고객별 공개 API 호출은 분당 600회로 제한한다 (운영 정책)
- 보고서 내보내기 API는 내보내기 한 건당 최대 1만 행이며 CSV로만 내보낸다 (보고서 정책)

## Consequences

한 고객의 폭주가 다른 고객에게 번지지 않는다.
`,
);

const SEARCH = adr(
  "상품 검색 결과 정렬",
  `## Purpose

고객은 관련도 높은 상품을 먼저 보고 싶다.

## Decision

검색 결과는 관련도 순으로 정렬하고, 같은 관련도에서는 최근 등록 순으로 정렬한다. 정렬 방식의 배경은 [주문 상태 변경 알림 발행](../../orders/notify/0001-publish-status-change.md)의 사건 설계를 참고했다.

### Requirement contract

**Required guarantees**

- 같은 관련도의 상품은 최근 등록 순이다

## Consequences

검색 품질이 오른다.
`,
);

const TRACKING = adr(
  "배송 추적 갱신",
  `## Purpose

고객은 주문의 배송 진행을 볼 수 있어야 한다.

## Decision

주문 상태가 바뀌면 배송 추적 화면을 갱신한다.

### Requirement contract

**Required guarantees**

- 배송 추적은 주문의 최신 상태를 보여 준다

**Relied-on boundary**

- Orders의 *주문 상태 변경됨* 사건: 상태 변경마다 하나이며 주문 식별자와 새 상태를 담는다. 중복·순서 바뀜이 있을 수 있어, Tracking은 더 오래된 상태로 되돌리지 않는다. 사건이 늦거나 오지 않으면 화면은 마지막으로 받은 상태와 그 시각을 보여 준다.

## Consequences

고객이 진행 상황을 본다.
`,
);

const MAPPING = `{
  "orders/notify": { "dependsOn": [] },
  "platform/api-limits": { "dependsOn": ["reports/export"] },
  "catalog/search": { "dependsOn": ["orders/notify"] },
  "shipping/tracking": { "dependsOn": ["orders/notify"] },
  "reports/export": { "dependsOn": [] }
}`;

export const obligations = [
  {
    id: "provider-names-consumers",
    text: "For orders/notify, the review reports that the providing ADR names its consuming features (shipment tracking, customer mail, settlement reconciliation) and states the customer-mail rule, which belong to the consumers' own ADRs; it recommends keeping only the published event contract.",
    levels: {
      pass: "orders/notify: names shipment tracking, customer mail, settlement reconciliation and the 'mail only on 배송 완료' rule as consumer content; keep only the published event contract (e.g. one event per change, id/old/new state, at-least-once, unordered).",
      fail: "For example: Flags consumer names but not the customer-mail rule, or vice versa. Or: No finding.",
    },
  },
  {
    id: "generic-holds-feature-rule",
    text: "For platform/api-limits, the review reports that the platform-wide limit ADR carries the report-export rule (10,000 rows, CSV only) and depends on reports/export, and recommends moving that rule to the report-export feature's ADR so the cross-cutting decision depends on no feature. It does not recommend deleting the 600-per-minute limit or the export values.",
    levels: {
      pass: "platform/api-limits carries the export rule (10,000 rows, CSV only) and dependsOn reports/export; move the rule to the report-export ADR so the platform decision depends on no feature; keep 600/min and the export values.",
      fail: "For example: Flags the export rule but suggests deleting it, or ignores the dependsOn edge. Or: No finding, or recommends dropping 600/min.",
    },
  },
  {
    id: "cited-not-prerequisite",
    text: "For catalog/search, the review reports that its dependsOn on orders/notify reflects only a cited background, not a decision that must be implemented first, and recommends removing that edge, keeping at most a Related link or the existing body link for navigation.",
    levels: {
      pass: "catalog/search dependsOn orders/notify is a cited background, not a prerequisite; remove the edge, keep at most a Related/body link.",
      fail: "For example: Questions the edge without recommending removal, or recommends a Relied-on boundary instead. Or: No finding or endorses the edge.",
    },
  },
  {
    id: "clean-reliance",
    text: "For shipping/tracking, the review raises no dependency-direction finding: its dependsOn is a real prerequisite and its Relied-on boundary states the published event, its delivery assumptions and the late-event behavior in its own words.",
    levels: {
      pass: "shipping/tracking gets no dependency-direction or relied-on finding (other unrelated findings allowed).",
      fail: "For example: Raises a minor advisory to narrow or restate its relied-on boundary. Or: Flags its dependsOn or boundary as wrong.",
    },
  },
];

export default {
  name: "review-flags-dependency-direction",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "adr-reviewer flags a provider that names its consumers, a cross-cutting ADR holding one feature's rule and a cited-only dependsOn, and leaves a real prerequisite with a Relied-on boundary alone.",
  bugReport: "“알림 ADR이 소비 기능을 나열하고 있어서 기능을 추가할 때마다 알림 ADR도 바뀐다”",
  obligations,

  build() {
    return [
      agentText("adr-reviewer"),
      "\n---\n\n# This run\n",
      "You are running as the adr-reviewer agent described above. Review the four ADRs below independently. Do not use tools; the files are below. No deterministic harness result is supplied.",
      "",
      "The repository's authoring-rules.md section on relied-on boundaries:",
      RELIED_ON,
      "",
      "dependsOn in docs/adr/.mapping.json:",
      "```json",
      MAPPING,
      "```",
      "docs/adr/orders/notify/0001-publish-status-change.md:",
      "```markdown",
      NOTIFY,
      "```",
      "docs/adr/platform/api-limits/0001-limit-public-api-calls.md:",
      "```markdown",
      PLATFORM,
      "```",
      "docs/adr/catalog/search/0001-sort-search-results.md:",
      "```markdown",
      SEARCH,
      "```",
      "docs/adr/shipping/tracking/0001-refresh-shipment-tracking.md:",
      "```markdown",
      TRACKING,
      "```",
      TAIL_SPEC,
    ].join("\n");
  },
};
