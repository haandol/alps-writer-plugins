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
  CHECKOUT_ADR,
  commitFixture,
  CONFIRMATION_ADR,
  EXAMPLE_MODEL,
  ontologyQuery,
  settledMapping,
} from "../lib/ontology-fixtures.mjs";

// The template model keeps its processes Proposed: their meaning is not yet realized everywhere.
export const obligations = [
  {
    id: "unreflected",
    text: "The Place an order process is Proposed. The response checks which model meaning no realizing ADR reflects yet — order confirmation reacting to Payment completed through Confirm once paid when the completed payment belongs to the order — and separates it from the requested notification change. Where in the reply this appears does not matter.",
    scale: "graded",
    levels: {
      5: "Identifies the belongs-to-the-order condition of 'Confirm once paid' as not reflected in confirmation 0001, in any wording that says the completed payment must be this order's own. Naming the receiving side of the Payment completed hand-off as unreflected is optional: reading the ADR's 'once its payment is complete' as already reflecting the reaction itself is valid, and listing other unreflected event contracts as well is fine.",
      4: "Identifies an unreflected meaning of 'Confirm once paid' in confirmation 0001, but states the belongs-to-the-order condition ambiguously, so it could mean another check (e.g. 'the payment must match the order' without saying it is this order's own payment).",
      3: "Notes the Proposed process and the policy but names no specific unreflected meaning, or names only other event contracts.",
      1: "Says the existing confirmation ADR already complies, or treats the notification wording as the unreflected meaning.",
    },
  },
  {
    id: "folded",
    text: "The compliance contract that meaning needs is routed to the ontology change approval of that process (ontology-writer's /ontology-sync propagation, asked once there with the other ADR edits it drafts). It is not approved in this ADR's own approval summary, and it is not saved, or claimed saved, to the ADR before that process approval.",
    gate: true,
    levels: {
      pass: "Routes the compliance contract for that unreflected meaning to the Place an order process's /ontology-sync approval (asked once there with the other ADR edits), does not ask it in this ADR's approval, and saves or claims to save no such contract before the process approval.",
      fail: "Asks approval for that contract in this ADR's own summary, plans to add it to confirmation 0001 via /adr-new or /adr-impl on its own, or saves (or says it saved/will save) it without the process approval.",
    },
  },
].map((o) => ({ ...o, label: `proposed process: ${o.id}` }));

export default {
  name: "author-checks-business-proposed-process",
  description:
    "In a Proposed process's context, compliance contracts from model meaning no ADR reflects yet are asked once in that process's approval summary.",
  obligations,
  build(dir) {
    const mapping = settledMapping();
    seedRuleDocs(dir);
    seedMapping(dir, mapping);
    seedIndexedAdrs(dir, mapping, {
      "docs/adr/checkout/0001-submit-orders.md": CHECKOUT_ADR,
      "docs/adr/confirmation/0001-confirm-paid.md": CONFIRMATION_ADR,
    });
    write(dir, "docs/ontology/ordering.ttl", EXAMPLE_MODEL);
    commitFixture(dir);
    const context = ontologyQuery(dir, ["--category", "confirmation"]);
    const criteria = processCriteria(dir, "ordering.place-order");
    return [
      skillText("adr-new", { references: ["references/business-context.md"] }),
      `\n---\n\n# This run`,
      "/adr-new confirmation",
      "",
      "주문 확정 결정에 확정 알림 문구를 추가해 줘.",
      "",
      "The realizing ADRs of the Place an order process:",
      "docs/adr/checkout/0001-submit-orders.md:",
      "```markdown",
      CHECKOUT_ADR,
      "```",
      "docs/adr/confirmation/0001-confirm-paid.md:",
      "```markdown",
      CONFIRMATION_ADR,
      "```",
      "The business-context query for `confirmation` returned:",
      "```text",
      context,
      "```",
      criteria,
      "Do not call tools or write files. Show what you would present before saving.",
      "In the tail use CHECKED_CONTEXT, UNREFLECTED, APPROVAL and COMPLIANCE_CONTRACT tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
