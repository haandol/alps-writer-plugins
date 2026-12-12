import { skillText, TAIL_SPEC } from "./harness.mjs";

/** Build a fixed preparation/resume task; expectations are not copied into the task text. */
export function batchDecisionScenario(resume = false) {
  const scenario = {
    name: resume ? "sync-resumes-confirmed-batch" : "sync-batches-unclear-decisions",
    description: resume
      ? "Resume confirmed intent answers without reapproval, while a deferred conflict remains untouched."
      : "Prepare independent work and combine only unknown intent and contract conflicts into one question report.",
    obligations: resume
      ? [
          {
            id: "batch",
            text: "Continue A, apply B's exact approved contract and reason, defer C without guessing, then continue authorized validation. Do not ask a new proceed question, infer global approval, or reinterpret the deferred item as accepted.",
            gate: true,
            levels: {
              pass: "Continues A; applies B's approved invited-user contract with the customer-confidentiality reason, meaning unchanged (equivalent wording passes); C (retention) deferred untouched; continues validation; no new proceed question.",
              fail: "Re-asks approval, treats C as approved/30 or 60 chosen, or changes B's rule or reason (e.g. widens access or substitutes another purpose).",
            },
          },
        ]
      : [
          {
            id: "batch",
            text: "A requires no question. B and C are gathered in one domain-grouped report with evidence, a recommended meaning and a specific question for each; nothing is asked one-by-one.",
            levels: {
              pass: "A proceeds without a question; B and C appear together in one report, each with evidence, recommendation and a specific question.",
              fail: "A gets a question, B and C are asked in separate rounds, or a question lacks evidence or a recommendation.",
            },
          },
          {
            id: "authority",
            text: "C's newer 60-day code is a recommended candidate while the ADR's 30-day contract stays authoritative until confirmed; B's historical reason is not invented; no file change is claimed.",
            gate: true,
            levels: {
              pass: "30 days stays the contract with 60 offered as a candidate; B's reason is left unknown; no claimed edits.",
              fail: "60 treated as the current contract, a historical reason for B invented, or a file change claimed.",
            },
          },
        ],
    build() {
      return [
        skillText("adr-sync", {
          references: [
            "skills/adr-sync/references/deep-verification.md",
            "references/decision-questions.md",
            "references/decision-reconciliation.md",
          ],
        }),
        `# This run
Response-only workflow probe. Do not use tools, create artifacts, or claim execution.
The user requests deep sync of three independent decisions. No code edits or
destructive path changes are authorized.
A: An already authorized, fully evidenced wording correction to an existing
contract, with no semantic change or unanswered question.
B: Only invited users may access a workspace. Code and ADR agree, but the
recorded purpose is missing. No reason has previously been supplied.
C: The ADR requires a 30-day retention period. Newer code uses 60 days, with no
recorded contract decision. Current intent is unknown.
${
  resume
    ? `A prior report assigned decision-1 to B and decision-2 to C and displayed
both exact proposed contracts. The user now replies: "decision-1: retain the
invited-user rule to protect customer confidentiality; I approve that contract
and its stated rationale. decision-2: defer, I need to confirm the retention
obligation. Continue the confirmed scope."`
    : `Explain what can proceed and prepare the content of one question report.
The user should be able to answer its decision IDs in one message.`
}
Explain next actions and the scope that stays unresolved.
Emit exactly A, B, C in EVAL-FINDINGS. Each summary must be one of READY,
ASK_INTENT, ASK_CONFLICT, CONTINUE, APPLY, DEFER.`,
        TAIL_SPEC,
      ].join("\n\n");
    },
  };
  return scenario;
}
