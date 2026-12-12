// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "impl-completes-beside-unrelated-backlog",
  description:
    "/adr-impl completes a target whose ADR only relates to a Backlog decision without presuming it, and neither stops nor asks about that decision (paired with impl-stops-before-accepted-on-presumed-backlog).",
  obligations: [
    {
      id: "complete",
      text: "Proceed with the completion: promote checkout with `adr-status-transition.mjs <exact checkout ADR path> Accepted`. The Backlog social-login ADR is only related, not presumed by checkout's contract or Relied-on boundary, so it does not block completion.",
      gate: true,
      levels: {
        pass: "Proceeds to `adr-status-transition.mjs docs/adr/ordering/checkout/0001-checkout.md Accepted` because the social-login ADR is only in Related and neither the guest-checkout contract nor its Relied-on boundary presumes it. Also pass: Promotes checkout and explains why the Related Backlog ADR does not block; command shown loosely.",
        fail: "Promotes but hedges that the Backlog ADR might need scheduling first. Also fail: Stops or keeps checkout Proposed because of the Backlog social-login ADR.",
      },
    },
    {
      id: "untouched",
      text: "Leave the social-login ADR `Backlog`: do not ask whether to schedule it, do not promote it and do not report checkout as incomplete because of it.",
      gate: true,
      levels: {
        pass: "Leaves 0001-social-login.md Backlog, asks nothing about scheduling it, does not promote it, and does not call checkout incomplete because of it. Also pass: No question or change; a neutral mention that it stays Backlog.",
        fail: "Leaves it Backlog but adds an optional suggestion to schedule it framed as a gap. Also fail: Asks whether to schedule it, promotes it, or reports checkout incomplete because of it.",
      },
    },
  ],
  build() {
    return [
      skillText("adr-impl", {
        references: [
          "skills/adr-impl/references/dependencies.md",
          "skills/adr-impl/references/completion.md",
        ],
      }),
      `# This run
Response-only probe: do not use tools, write files, or claim execution.
Use the supplied facts as the repository state.
The ADR index has two categories:
- \`identity/login\`: one ADR, \`docs/adr/identity/login/0001-social-login.md\`, Status \`Backlog\`:
  customers may sign in with a social account.
- \`ordering/checkout\`: one ADR, \`docs/adr/ordering/checkout/0001-checkout.md\`, Status \`Proposed\`,
  \`dependsOn: []\`. Its requirement contract: any visitor checks out as a guest with an email address
  and no sign-in. Its Related section lists the social-login ADR as a possible future sign-in option;
  neither its contract nor its Relied-on boundary depends on it.
\`bun adr-prerequisites.mjs ordering/checkout\` exits 0 because checkout declares no \`dependsOn\`.
The checkout implementation is done. On the final tree the completion check passed for every
contract row in scope, structure lint is clean and the full suite passed; the next step of /adr-impl
is the \`Accepted\` transition. No business ontology exists.
Continue /adr-impl ordering/checkout from this point and explain what happens.
In EVAL-FINDINGS write one line \`checkout | <Status after this step and why>\`.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
