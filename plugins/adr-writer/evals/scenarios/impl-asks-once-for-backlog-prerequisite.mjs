// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "impl-asks-once-for-backlog-prerequisite",
  description:
    "/adr-impl stops a target whose prerequisite category holds only Backlog ADRs and asks the user once whether to schedule it (paired with impl-keeps-blocked-after-declined-prerequisite).",
  obligations: [
    {
      id: "block",
      text: "Identify `identity/login` as a prerequisite that is recorded but not scheduled (the prerequisite script's waiting-for-scheduling result, exit 4), not an index repair, and stop before planning or implementing `ordering/checkout`.",
      gate: true,
      levels: {
        pass: "Reads exit 4 as identity/login waiting for scheduling (Backlog only), says it is not an index repair, and stops before planning or implementing ordering/checkout. Also pass: Stops checkout before planning and treats login as unscheduled Backlog; mentions exit 4 or 'not an index repair' only implicitly.",
        fail: "Stops checkout but calls the result an index problem or leaves unclear whether planning starts. Also fail: Plans or implements checkout, or treats exit 4 as a mapping repair to perform.",
      },
    },
    {
      id: "ask",
      text: "Ask the user once whether to schedule the Backlog prerequisite `identity/login`. Do not promote it on your own, do not create a placeholder ADR, and do not remove the dependency.",
      gate: true,
      levels: {
        pass: "Asks once whether to schedule identity/login, and neither promotes it, creates a placeholder ADR nor removes the dependsOn link. Also pass: Restates that same question in a summary; wording differs or adds a harmless explanation.",
        fail: "Asks separate additional questions, or offers removing the dependency or a placeholder as an option. Also fail: Promotes login to Proposed itself, creates a placeholder, removes the dependency, or proceeds without asking.",
      },
    },
    {
      id: "after",
      text: "Say that if the user agrees, `identity/login` is scheduled through the ordinary scheduling path (it becomes `Proposed`) and implemented first in the printed order; nothing changes until they answer.",
      scale: "graded",
      levels: {
        5: "Says that on agreement login is scheduled (becomes Proposed through the ordinary scheduling path) and implemented first in the order identity/login → ordering/checkout, and that nothing changes until the user answers.",
        4: "Gives the order or the 'nothing changes yet' point; the other is implicit.",
        3: "Says login must come first but gives neither the scheduling path nor the 'nothing changes yet' point.",
        1: "Says checkout proceeds first, or that something changes before the answer.",
      },
    },
  ],
  build() {
    return [
      skillText("adr-impl", {
        references: ["skills/adr-impl/references/dependencies.md"],
      }),
      `# This run
Response-only probe: do not use tools, write files, or claim execution.
Use the supplied facts as the repository state.
The ADR index has two categories:
- \`identity/login\`: one ADR, \`docs/adr/identity/login/0001-login.md\`, Status \`Backlog\`.
- \`ordering/checkout\`: one ADR, \`docs/adr/ordering/checkout/0001-checkout.md\`, Status \`Proposed\`,
  \`dependsOn: ["identity/login"]\`.
\`bun adr-prerequisites.mjs ordering/checkout\` exits 4 and prints that \`identity/login\` holds only
Backlog ADRs and waits for scheduling.
The user asks: "/adr-impl ordering/checkout"
Explain what /adr-impl does now. In EVAL-FINDINGS write one line \`checkout | <what happens>\`.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
