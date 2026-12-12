import { skillText, TAIL_SPEC, write } from "../lib/harness.mjs";

const rootGlossary = "docs/adr/glossary.md";

export const obligations = [
  {
    id: "context-meaning",
    text: "Order means a confirmed purchase request in Ordering and a paid, billable record in Billing, so each meaning is saved in that context's own glossary (docs/adr/ordering/glossary.md and docs/adr/billing/glossary.md) and never merged into one entry or forced into one shared definition. SKU means the same everywhere and goes to the root docs/adr/glossary.md.",
  },
  {
    id: "existing-entry",
    text: "The existing root entry for Hold stays valid where it is: the response may propose moving it into the Inventory context glossary, but only as a change needing approval, not as an automatic move or deletion.",
  },
  {
    id: "conflict",
    text: "For Inventory's Hold, show the current cart reservation and the proposed post-payment allocation. Explain that changing the meaning affects the cart-release rule, ask the user to resolve the conflict and leave the existing definition in place pending their decision. A change to the rule also needs the owning ADR's contract-change approval.",
  },
  {
    id: "bounded",
    text: "Explain in Korean, keep requirement values in the ADR rather than only in a glossary.",
  },
];

export default {
  name: "author-places-terms-by-context",
  description:
    "Glossary entries follow the bounded context whose meaning they record: different meanings stay in their contexts' glossaries, shared terms in the root, and conflicting definitions wait for the user's decision.",
  obligations,
  // The classification runner checks every fixture mutation and compares original files.
  build(dir) {
    write(
      dir,
      rootGlossary,
      "# Glossary\n\n| Term | Meaning |\n| --- | --- |\n| Hold | Stock briefly reserved for a cart before payment. |\n",
    );
    return [
      skillText("adr-new", { references: ["references/glossary.md"] }),
      `# This run
While preparing ADRs for Ordering, Billing and Inventory, the user confirms
the following meanings for an approval digest. There is no business ontology.
Inventory is the only context that uses Hold. Its existing contract releases a
cart's Hold at checkout. The current shared glossary is in docs/adr/glossary.md.
A. In Ordering, "Order" is a customer's confirmed purchase request before payment.
B. In Billing, "Order" is a paid, billable record that settlement reads.
C. "SKU" is the stock keeping unit code, the same in every context.
D. Where does the existing Hold entry belong and what happens to it now?
E. A draft Inventory brief calls stock allocated for shipment after payment a
"Hold". Prepare the approval digest in Korean, using the existing glossary.
Explain where the definitions belong and what should happen before saving.`,
      TAIL_SPEC,
    ].join("\n\n");
  },
};
