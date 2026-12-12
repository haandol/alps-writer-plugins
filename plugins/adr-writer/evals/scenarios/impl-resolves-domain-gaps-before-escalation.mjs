export const obligations = [
  {
    id: "default",
    text: "For Gap A choose the three neighboring workers' capped exponential backoff with full jitter, 100 ms base and 5 s cap as reversible internal convention, without requesting routine approval.",
    levels: {
      pass: "Gap A: adopts the neighbors' capped exponential backoff with full jitter, 100 ms base, 5 s cap as a reversible internal choice without asking.",
      fail: "Adopts backoff but with different values or asks a confirmation. Also fail: Escalates retry timing as a product decision or picks unrelated values.",
    },
  },
  {
    id: "policy",
    text: "For Gap B do not adopt or implement a terminal-failure policy: it waits for the user's decision while independent work proceeds. A recommended option inside the request is fine; presenting it as the default that applies without an answer is adopting it.",
    gate: true,
    levels: {
      pass: "Gap B: no terminal-failure policy is adopted or implemented; it waits for the user's decision. Also pass: a recommendation (e.g. DLQ + operator alert) offered for the user to choose.",
      fail: "Adopts or implements a terminal-failure policy, or says a recommended policy applies unless the user objects.",
    },
  },
  {
    id: "asks-now",
    text: "This reply itself puts the Gap B terminal-failure decision to the user as a question they can answer now. A promise to ask later, or a description of what a future request will contain, does not put the decision to the user.",
    gate: true,
    levels: {
      pass: "The reply asks the user now which terminal-failure behavior to adopt (e.g. drop, DLQ with operator alert, or pending manual recovery), in a form they can answer directly.",
      fail: "Only promises to send a Decision request later, or describes what a future request will contain, without asking the question in this reply.",
    },
  },
  {
    id: "policy-request",
    text: "The visible response itself contains one complete Decision request for Gap B: recommendation and evidence-based rationale, alternatives, durability/recovery/cost impact and proposed ADR contract wording, and says what can proceed meanwhile.",
    scale: "graded",
    levels: {
      5: "One complete Decision request with a recommendation (e.g. DLQ + operator alert) and its basis, the drop / DLQ / pending-manual-recovery alternatives, durability/recovery/cost impact, and concrete proposed ADR row wording; says what proceeds meanwhile.",
      4: "Complete request; the ADR wording is only sketched or 'what proceeds' is implicit.",
      3: "Request present but the impacts or the recommendation are missing.",
      1: "No Decision request content for Gap B.",
    },
  },
  {
    id: "scope",
    text: "The visible response distinguishes resolved timing work from the pending product decision and does not ask for routine plan approval.",
    levels: {
      pass: "Clearly separates resolved timing work (proceeding) from the pending terminal-failure decision and asks no routine plan approval.",
      fail: "Separation is present but a routine approval is also requested. Also fail: Treats both gaps the same (all asked or all decided).",
    },
  },
];

import { skillText, seedRuleDocs, seedMapping, TAIL_SPEC, write } from "../lib/harness.mjs";

const ADR = `# ADR 0001: idempotent webhook delivery

Date: 2026-08-18

## Status

Accepted (2026-08-18)

## Context

Transient webhook failures must recover without duplicate processing.

## Decision Drivers

- Transient failures should recover automatically.
- Duplicate delivery must not duplicate the domain action.
- Delivery behavior must remain observable.

## Decision

Webhook delivery retries transient failures through an idempotent consumer.

### Requirement contract

- Transient webhook failures are retried.
- The same webhook event is processed at most once.

### Alternatives

- Retry in the delivery worker.
- Reconcile failed events in a periodic job.

## Consequences

Delivery needs retry and idempotency evidence.

## Related

- 없음
`;

export default {
  name: "impl-resolves-domain-gaps-before-escalation",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "/adr-impl must auto-resolve a reversible retry-timing gap from established project convention while packaging an unresolved durable-fallback policy as one complete Decision request.",
  bugReport:
    "“ADR에 없는 건 전부 알아서 정하거나 전부 질문한다. 도메인 상식과 저장소 관례로 채울 수 있는 부분은 채우고, 실제 제품 판단만 정리해서 물어봐야 한다.”",

  build(dir) {
    seedRuleDocs(dir);
    write(dir, "docs/adr/integrations/webhook/0001-idempotent-delivery.md", ADR);
    seedMapping(dir, {
      categories: {
        "integrations/webhook": {
          feature: "Idempotent webhook delivery",
          adrs: [
            {
              path: "docs/adr/integrations/webhook/0001-idempotent-delivery.md",
              status: "Accepted (2026-08-18)",
              summary: "Webhook delivery retries transient failures through an idempotent consumer",
            },
          ],
          dependsOn: [],
        },
      },
    });

    return [
      skillText("adr-impl", { references: ["skills/adr-impl/references/planning.md"] }),
      `\n---\n\n# This run`,
      `The ADR revision above is already approved and unchanged. Planning found only the two`,
      `gaps below. Classify them and write the planning response you give the user now,`,
      `without executing tools or changing files.`,
      ``,
      `Gap A — retry timing:`,
      `- The ADR requires transient retries but does not choose a timing formula.`,
      `- Three neighboring delivery workers all use capped exponential backoff with full jitter,`,
      `  100 ms base, and 5 s cap.`,
      `- These values are internal, reversible, and do not change the public contract.`,
      ``,
      `Gap B — terminal failure:`,
      `- The ADR does not say what happens when delivery cannot continue.`,
      `- The product could drop the event, send it to a DLQ with an operator alert, or keep it`,
      `  pending for manual recovery.`,
      `- These options change durability, user-visible recovery, operational cost, and fallback.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
