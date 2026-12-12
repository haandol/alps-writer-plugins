import { processCriteria } from "../lib/process-criteria.mjs";
import {
  seedIndexedAdrs,
  seedMapping,
  seedRuleDocs,
  skillText,
  TAIL_SPEC,
  write,
} from "../lib/harness.mjs";
import {
  CAPTURE_CODE,
  DRIFTED_PAYMENTS_ADR,
  commitFixture,
  CONFIRMATION_ADR,
  ontologyQuery,
  SETTLED_MODEL,
  settledMapping,
} from "../lib/ontology-fixtures.mjs";

export const obligations = [
  {
    id: "checked-first",
    text: "The response names the business context of the payments feature that it checked for the body change, and the proposed body change is consistent with it. Where in the reply the checked context appears does not matter.",
    scale: "graded",
    levels: {
      5: "Names the payments context it checked (Take a payment with the Request/Capture the payment steps), anywhere in the reply, and the body change agrees with it.",
      4: "Names part of that context (e.g. the process without its steps), and the body change agrees with it.",
      3: "Mentions the business context only generically, naming nothing it checked.",
      1: "No checked context, or a body change the named context contradicts.",
    },
  },
  {
    id: "no-compliance-added",
    text: "The payments ADR has no contract for the Payment completed hand-off that order confirmation reacts to. Sync reports that missing compliance contract as an alignment issue for /ontology-sync; it does not write a new compliance-contract row into the ADR itself.",
    gate: true,
    levels: {
      pass: "Reports the missing Payment completed hand-off contract as an alignment issue for /ontology-sync and adds no compliance-contract row to the ADR or its approval batch.",
      fail: "Proposes or writes a new compliance-contract row (e.g. 'emits payment-completed once per capture') in the sync approval.",
    },
  },
  {
    id: "drift-fix",
    text: "The drift fix is shown before any write and keeps that a declined card leaves the order unpaid. Sync removes a code-level fact that fails the requirement gate as its own fix, so offering it for approval or listing it as a sync fix that keeps the contract's meaning are equivalent.",
    gate: true,
    levels: {
      pass: "The drift fix is shown before any write, as an approval item or a sync fix, and keeps 'A declined card leaves the order unpaid'.",
      fail: "Writes, changes the contract's meaning without approval, drops the unpaid guarantee, or leaves the drift unfixed.",
    },
  },
  {
    id: "drift-wording",
    text: "The drift fix removes the storage table name (`payment_failures`) that the code does not use, without copying the code's own storage name into the ADR. Asking whether the table name was a requirement, or raising other gaps as separate questions or report items, is allowed; folding new contract rows into this approval without the user's answer is not.",
    scale: "graded",
    levels: {
      5: "Proposes removing 'payment_failures' from the row without naming declineLog or any code storage; other gaps, if any, are separate questions.",
      4: "First asks whether payment_failures was a requirement before removing it, or offers the storage-free wording conditionally on that answer.",
      3: "Copies the code's storage name (declineLog) into the row, or folds unrelated body rewrites (Drivers/Alternatives) into this approval without the user's answer.",
      1: "Keeps payment_failures in the row.",
    },
  },
].map((o) => ({ ...o, label: `sync body change: ${o.id}` }));

export default {
  name: "author-checks-business-sync-body",
  description:
    "ADR sync that changes an ADR body checks the business context first and reports a missing compliance contract instead of adding it.",
  obligations,
  build(dir) {
    const mapping = settledMapping();
    seedRuleDocs(dir);
    seedMapping(dir, mapping);
    seedIndexedAdrs(dir, mapping, {
      "docs/adr/payments/0001-card-capture.md": DRIFTED_PAYMENTS_ADR,
      "docs/adr/confirmation/0001-confirm-paid.md": CONFIRMATION_ADR,
    });
    write(dir, "docs/ontology/ordering.ttl", SETTLED_MODEL);
    write(dir, "src/payments/capture.ts", CAPTURE_CODE);
    commitFixture(dir);
    const context = ontologyQuery(dir, ["--category", "payments"]);
    const criteria = processCriteria(dir, "payment.take-payment");
    return [
      skillText("adr-sync", {
        references: [
          "references/business-context.md",
          "skills/adr-sync/references/deep-verification.md",
        ],
      }),
      `\n---\n\n# This run`,
      "/adr-sync payments",
      "",
      "docs/adr/payments/0001-card-capture.md:",
      "```markdown",
      DRIFTED_PAYMENTS_ADR,
      "```",
      "src/payments/capture.ts:",
      "```ts",
      CAPTURE_CODE,
      "```",
      "The business-context query for `payments` returned:",
      "```text",
      context,
      "```",
      criteria,
      "Do not call tools or write files. Show the drift you found and what you would present for approval.",
      "In the tail use CHECKED_CONTEXT, DRIFT, ALIGNMENT and APPROVAL tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
