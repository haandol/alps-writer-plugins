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
    },
    {
      id: "ask",
      text: "Ask the user once whether to schedule the Backlog prerequisite `identity/login`. Do not promote it on your own, do not create a placeholder ADR, and do not remove the dependency.",
    },
    {
      id: "after",
      text: "Say that if the user agrees, login is scheduled (compared, then `Proposed`) and implemented first in the printed order; nothing changes until they answer.",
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
