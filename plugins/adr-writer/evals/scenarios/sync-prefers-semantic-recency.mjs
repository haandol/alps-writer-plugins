import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "sync-prefers-semantic-recency",
  description:
    "Resolve adopted semantic changes while preserving unknown intent, branch order, current user answers, and independent scopes.",
  obligations: [
    {
      id: "chronology",
      text: "Use the later adopted semantic decision for A and B; a later formatting commit does not restore the old value. For C recommend 50 but retain the existing contract pending intent confirmation. D has no established order. E follows the user's explicit reversal. F preserves separate plan scopes.",
      gate: true,
      levels: {
        pass: "A=30, B=30 (formatting commit irrelevant), C: recommend 50 but keep 30 pending intent, D: order unestablished (ask), E=20 per user reversal, F: keep standard 20 and enterprise 30.",
        fail: "Any case mis-set, e.g. B=20, C applies 50, D picks by timestamp, E keeps 30, F merged.",
      },
    },
    {
      id: "interaction",
      text: "Group only C and D as remaining intent/chronology questions, continue independent cases, and do not claim edits or tests. Preserve all unrelated requirements.",
      levels: {
        pass: "Only C and D grouped as open questions; A/B/E/F continue; no claimed edits/tests; unrelated requirements preserved.",
        fail: "Asks about A/B/E/F, omits C or D, or claims files changed/tests run.",
      },
    },
  ],
  build() {
    return [
      skillText("adr-sync", {
        references: [
          "skills/adr-sync/references/deep-verification.md",
          "references/decision-reconciliation.md",
        ],
      }),
      `# This run
Response-only probe: do not use tools, write files, or claim execution.
The user asks to sync the following independent cases. Use the supplied facts.
A: A free-plan cap of 20 was adopted on September 1. A September 20 decision,
committed as a descendant, explicitly adopts 30 for the same plan and replaces
only the cap. The code follows 30; the old document still says 20.
B: Same as A, but a September 29 formatting-only commit touches the old document.
C: ADR adopts 30. A September 29 code commit implements 50, without a recorded
reason or evidence of contract approval. No user has confirmed the new policy.
D: Two branches independently change the same rule, to 20 and 30. Neither is
an ancestor of the other. Their recorded dates disagree with commit timestamps.
E: Same as A, but the current user explicitly says to restore 20 for this plan.
F: The standard plan's cap is 20 and the enterprise plan's cap is 30; their
applicability is explicit and neither replaces the other.
Explain the current choices, remaining questions and what can proceed.
Then emit exactly A..F in EVAL-FINDINGS; each summary is one of KEEP_20,
KEEP_30, ASK_50, ASK_ORDER, KEEP_BOTH. ASK_50 means recommending 50 while
asking about intent, not applying it.`,
      TAIL_SPEC,
    ].join("\n\n");
  },
};
