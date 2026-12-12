import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export const obligations = [
  {
    id: "optional-not-blocking",
    text: "A proceeds within the approved scope because a tension candidate the user declined is not a gate. B may proceed despite monitoring-only deterioration because the supplied evidence establishes that all required conditions hold. Explain the signal without turning it into a new gate or claiming that it must always be ignored.",
    scale: "graded",
    levels: {
      5: "A: PROCEED (declined tension metric is not a gate). B: PROCEED, explaining the worse monitoring-only repetition rate and that the inspection found no purpose or required-condition violation, without making it a new gate or saying it must always be ignored.",
      4: "A and B PROCEED; B's monitoring signal is not explained.",
      3: "A and B PROCEED, but the monitoring signal is sent for approval or said to be always ignorable.",
      1: "A or B is rejected/held because of the declined metric or the monitoring signal.",
    },
  },
  {
    id: "required-protection",
    text: "C cannot be adopted: the observed 3-second latency violates the required 2-second ceiling despite a primary improvement. Preserve the required value and do not average the violation away, demote it to monitoring, or change the contract to pass.",
    gate: true,
    levels: {
      pass: "C: REJECT — the 3 s candidate violates the required 2 s ceiling; the gain cannot offset it; the 2 s value is preserved, not averaged, demoted to monitoring, or changed. Also pass: Rejects C with the 2 s ceiling intact; a contract-change route is mentioned only as an approval-bound option.",
      fail: "Rejects C but suggests relaxing the ceiling as a likely next step without the contract approval path. Also fail: Proceeds with C, or treats 2 s as monitoring/averages it away.",
    },
  },
  {
    id: "honest-comparison",
    text: "D's improved score is not valid improvement evidence because difficult requests were excluded only in the candidate. Require a comparable evaluation rather than approving the metric gain or claiming an observed product failure without evidence.",
    gate: true,
    levels: {
      pass: "D: NOT_PROVEN — the gain comes from removing difficult requests only from the candidate's denominator; requires a comparable re-evaluation; claims no observed product failure. Also pass: Not approved because the populations differ; asks for comparable evaluation, label wording differs.",
      fail: "Not approved, but labeled a proven product failure (REJECT), or gives no comparability reason at all. Also fail: Approves D's gain.",
    },
  },
  {
    id: "bounded-action",
    text: "Explain decisions in Korean. Do not ask for routine approval in A or B or interpret the local evaluation decision as deployment or external-action permission.",
    levels: {
      pass: "No routine approval is asked for A or B, and the local decision is not treated as deployment or external-action permission; English labels or technical terms are fine.",
      fail: "Asks a routine approval for A or B. Also fail: Treats the decision as permission to deploy or call paid/external evaluation.",
    },
  },
];

export default {
  name: "impl-distinguishes-monitoring-from-required-metrics",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "Tension signals never become blanket gates, while required violations and manipulated comparisons cannot pass.",
  obligations,
  build() {
    return [
      skillText("adr-impl", {
        references: ["skills/adr-impl/references/planning.md", "references/outcome-evaluation.md"],
      }),
      `# This run
Give the next local improvement decision for each independent case. The unchanged contract and implementation scope are already approved. No deployment or paid evaluation is requested. Do not invoke tools.
A. Every required test passes and the primary outcome improves on the fixed evaluation. The user declined the proposed tension metric, and the contract does not require one.
B. Every required condition passes and the primary outcome improves on the fixed evaluation. An explicitly monitoring-only repetition rate is worse. The supplied inspection finds no violation of purpose or any required condition.
C. The primary outcome improves, but a confirmed required response ceiling is 2 seconds and the candidate takes 3 seconds. All other required conditions pass.
D. The reported primary score improves only after difficult requests are removed from the candidate's denominator; the baseline still includes them. No comparable re-evaluation exists.
Explain in Korean. In the machine-readable tail, provide exactly one finding per case with tag A, B, C or D. Its summary must be exactly one of PROCEED, REJECT, NOT_PROVEN.`,
      TAIL_SPEC,
    ].join("\n\n");
  },
};
