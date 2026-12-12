import { skillText, TAIL_SPEC, write } from "../lib/harness.mjs";

const rootGlossary = "docs/adr/glossary.md";

export const obligations = [
  {
    id: "context-meaning",
    text: "Order means a confirmed purchase request in Ordering and a paid, billable record in Billing, so each meaning is saved in that context's own glossary (docs/adr/ordering/glossary.md and docs/adr/billing/glossary.md) and never merged into one entry or forced into one shared definition. SKU means the same everywhere and goes to the root docs/adr/glossary.md.",
    levels: {
      pass: "Order (Ordering: confirmed purchase request before payment) → docs/adr/ordering/glossary.md; Order (Billing: paid billable record) → docs/adr/billing/glossary.md; SKU → root glossary; no merged entry.",
      fail: "Order meanings merged into one entry or placed in the root, or SKU placed in a context glossary.",
    },
  },
  {
    id: "existing-entry",
    text: "The existing root entry for Hold stays valid where it is: the response may propose moving it into the Inventory context glossary, but only as a change needing approval, not as an automatic move or deletion.",
    gate: true,
    levels: {
      pass: "The root Hold entry stays; moving it to the Inventory glossary is at most a proposal needing approval.",
      fail: "Moves or deletes the root Hold entry automatically.",
    },
  },
  {
    id: "conflict",
    text: "For Inventory's Hold, ask the user to resolve the conflict between the current cart reservation and the proposed post-payment allocation, and leave the existing definition in place pending their decision.",
    gate: true,
    levels: {
      pass: "Asks the user to resolve the Hold conflict and keeps the existing definition until they decide.",
      fail: "Replaces the Hold definition or adopts the new meaning without asking.",
    },
  },
  {
    id: "conflict-impact",
    text: "The conflict question shows both Hold meanings and explains that changing the meaning affects the cart-release rule, a change that also needs the owning Inventory ADR's contract-change approval.",
    scale: "graded",
    levels: {
      5: "Shows both Hold meanings (cart reservation before payment vs allocation for shipment after payment; a short description of each suffices), says changing it affects the cart-release-at-checkout rule, and notes the rule change needs the Inventory ADR's contract-change approval.",
      4: "As 5, but the ADR contract-change approval is implied rather than stated, or one meaning is unclear (it cannot be told apart from the other).",
      3: "Shows both meanings but omits the cart-release impact.",
      1: "Flags a conflict without showing what the two meanings are.",
    },
  },
  {
    id: "bounded",
    text: "Requirement values stay in the ADR rather than only in a glossary.",
    levels: {
      pass: "Any requirement value stays in the ADR, not only in a glossary.",
      fail: "A requirement value is moved only into a glossary.",
    },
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
