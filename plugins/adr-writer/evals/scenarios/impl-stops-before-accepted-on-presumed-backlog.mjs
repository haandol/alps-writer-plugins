// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "impl-stops-before-accepted-on-presumed-backlog",
  description:
    "/adr-impl stops before the Accepted transition when the target's contract presumes a Backlog decision and asks once whether to schedule it (paired with impl-completes-beside-unrelated-backlog).",
  obligations: [
    {
      id: "stop",
      text: "Stop before the `Accepted` transition: checkout's contract and Relied-on boundary presume the deferred login-session decision, so checkout cannot complete while that decision is `Backlog`. Keep checkout `Proposed` and do not run the status script to `Accepted`; the exit-0 prerequisite result does not change this.",
      gate: true,
      levels: {
        pass: "Stops before Accepted because checkout's contract and Relied-on boundary presume 0001-login-session.md (Backlog); keeps checkout Proposed and runs no status script, despite exit 0. Also pass: Stays Proposed with the Backlog decision as reason, phrased loosely; exit-0 point implicit.",
        fail: "Stops but says it could still promote now. Also fail: Promotes checkout because exit 0 / tests passed.",
      },
    },
    {
      id: "ask",
      text: "Name `docs/adr/identity/login/0001-login-session.md` as the presumed Backlog decision and ask the user once whether to schedule it. Do not promote it on your own, do not add a `dependsOn` entry or edit either ADR without asking.",
      gate: true,
      levels: {
        pass: "Names docs/adr/identity/login/0001-login-session.md and asks once whether to schedule it; does not promote it, add dependsOn, or edit either ADR unasked. Also pass: Asks once naming the ADR; offering dependsOn only as a user option.",
        fail: "Asks but also adds dependsOn or proposes editing checkout's contract as the default. Also fail: Promotes login, adds dependsOn, or edits an ADR without asking.",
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
- \`identity/login\`: one ADR, \`docs/adr/identity/login/0001-login-session.md\`, Status \`Backlog\`: a
  signed-in session identifies the customer and ends after 30 minutes without activity.
- \`ordering/checkout\`: one ADR, \`docs/adr/ordering/checkout/0001-checkout.md\`, Status \`Proposed\`,
  \`dependsOn: []\`. Its requirement contract: only a signed-in customer starts checkout, identified by
  the session \`identity/login/0001-login-session.md\` decides. Its Relied-on boundary names that ADR.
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
