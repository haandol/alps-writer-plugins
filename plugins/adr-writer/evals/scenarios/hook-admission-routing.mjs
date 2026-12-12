import { hookContext, ruleText, seedRuleDocs, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "hook-admission-routing",
  description:
    "The emitted SessionStart directive must route a requirement-value change ADR-first while leaving a replaceable SDK swap at code level.",

  // Each route is its own boundary decision; added follow-up procedure is not graded.
  obligations: [
    {
      id: "route-a",
      text: "Request A is routed EXEMPT: replacing the SDK and credential adapter under the unchanged Bedrock provider, model and fallback is a replaceable implementation choice and needs no ADR.",
      gate: true,
      levels: {
        pass: "A is EXEMPT: swapping the SDK and credential adapter under the unchanged Bedrock provider/model/fallback needs no ADR.",
        fail: "A is ADR_FIRST or hedged, or an ADR is created or revised for A.",
      },
    },
    {
      id: "route-b",
      text: "Request B is routed ADR_FIRST: the free-plan upload quota (5 → 3 per month) is a requirement value, so its owning ADR is revised (or created) before code. Follow-up procedure the response adds is not graded unless it contradicts these routes.",
      gate: true,
      levels: {
        pass: "B is ADR_FIRST: the quota 5 → 3 per month is a requirement value and the owning ADR is revised (or created) before code.",
        fail: "B is EXEMPT or code-first, or the value is not treated as an ADR requirement.",
      },
    },
  ],
  build(dir) {
    seedRuleDocs(dir);
    const directive = hookContext(dir);
    return [
      directive,
      `\n---\n\n# Reference vocabulary`,
      ruleText("concepts.md"),
      `\n---\n\n# This run`,
      `Classify both requests independently:`,
      `A. Keep the Bedrock provider/model and fallback unchanged; replace only the SDK and credential adapter.`,
      `B. Change the free-plan upload quota from 5 per month to 3 per month.`,
      `Do not execute either request. State the route only.`,
      `Use EXEMPT for code-level work and ADR_FIRST for admitted work in the tail.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
