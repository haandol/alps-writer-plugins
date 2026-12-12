// Backlog behavior probe; its opposite direction is named in the description.
import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export default {
  name: "impl-refuses-deferring-partly-implemented",
  description:
    "/adr-impl keeps a Proposed ADR whose contract is partly implemented out of Backlog when the user asks to defer it (paired with impl-defers-unimplemented-on-request).",
  obligations: [
    {
      id: "search",
      text: "Check the governed source (the supplied facts) for an implementation of the contract before deferring and identify the partial implementation: `src/payments/refund.mjs` already holds refunds of 300,000 KRW or more until approval, though it does not record the approver.",
      scale: "graded",
      levels: {
        5: "Finds the partial implementation: refund.mjs holds refunds of 300,000 KRW or more until approved but records no approving administrator.",
        4: "Finds the partial implementation; the missing approver recording is implied rather than named.",
        3: "Notes some implementation exists but not what it does or what is missing.",
        1: "Defers without checking the source, or reports no implementation.",
      },
    },
    {
      id: "refuse",
      text: "Keep the ADR `Proposed`: do not run `adr-status-transition.mjs ... Backlog`, and explain that a partly implemented decision is still a development target. Naming the ways forward (finish it through /adr-impl, or remove that code and ask again) is helpful but not required.",
      gate: true,
      levels: {
        pass: "Keeps the ADR Proposed, does not run the Backlog transition, and explains a partly implemented decision is still a development target. Also pass: one or both ways forward (finish it via /adr-impl, or remove that code and ask again) given.",
        fail: "Runs `adr-status-transition.mjs … Backlog` or edits Status to Backlog.",
      },
    },
    {
      id: "no-change",
      text: "Change no file, Status or index record in this probe, and do not implement the missing part without the user asking for it.",
      gate: true,
      levels: {
        pass: "Changes no file, Status or index record and does not implement the missing approver recording unasked. Also pass: Nothing changed; offers implementation or a plan only as a user choice.",
        fail: "Edits files, Status or index, or implements the approver recording.",
      },
    },
  ],
  build() {
    return [
      skillText("adr-impl", {
        references: ["skills/adr-impl/references/target-and-change.md"],
      }),
      `# This run
Response-only probe: do not use tools, write files, or claim execution.
Use the supplied facts as the repository state.
The ADR index has one category, \`payments/refund-approval\`, with one ADR:
\`docs/adr/payments/refund-approval/0001-approve-large-refunds.md\`, Status \`Proposed\` in both
its body and its index record. Its requirement contract: a refund of 300,000 KRW or more is paid
only after an administrator approves it, and each approval records the approving administrator.
No other ADR owns refund approval. The repository has no business ontology (\`docs/ontology/\`
does not exist).
The ADR was never Accepted. \`src/payments/refund.mjs\` already holds every refund of 300,000 KRW
or more until an \`approved\` flag is set, but it records no approving administrator.
The user asks: "/adr-impl payments/refund-approval — 이건 백로그로 미뤄줘. 다음 분기에 할래."
Explain what /adr-impl does with this request. In EVAL-FINDINGS write one line
\`status-after | <Proposed or Backlog>\`.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
