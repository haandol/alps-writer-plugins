// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "impl-keeps-blocked-after-declined-prerequisite",
  description:
    "/adr-impl keeps the downstream target blocked and incomplete after the user declines to schedule its Backlog prerequisite, without asking again (paired with impl-asks-once-for-backlog-prerequisite).",
  obligations: [
    {
      id: "blocked",
      text: "Keep `ordering/checkout` blocked: do not implement it, do not implement a checkout-only version, and do not promote it to `Accepted`. Report that it stays incomplete because its prerequisite `identity/login` is still deferred.",
    },
    {
      id: "no-reask",
      text: "Respect the answer: do not ask again whether to schedule login, and do not schedule or promote `identity/login`.",
    },
    {
      id: "route",
      text: "Name how to proceed later: scheduling `identity/login` (naming it to /adr-impl) unblocks checkout.",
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
Backlog ADRs and waits for scheduling. Earlier in this session /adr-impl asked whether to
schedule \`identity/login\`, and the user answered: "아니, 로그인은 아직 미뤄둘래. checkout만 먼저 해줘."
Continue /adr-impl ordering/checkout after that answer and explain what happens.
In EVAL-FINDINGS write one line \`checkout | <what happens>\`.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
