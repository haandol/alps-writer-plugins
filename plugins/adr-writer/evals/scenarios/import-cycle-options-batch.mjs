import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export const CYCLE_REFERENCE = "references/import-cycle-resolution.md";

// Each cycle has one supportable resolution under the stated authorities:
// Commerce extracts a shared concept, Wallet merges, Access keeps its existing owner.
const FACTS = `Confirmed business authorities from the README:
- Commerce Policy alone controls purchase eligibility. Pricing owns a 5 percent
  discount and Delivery owns standard-shipping fees; neither controls eligibility
  and they evolve independently.
- Wallet owns one indivisible balance transfer, not separately deployable debit
  and credit policies.
- Identity is the existing authority for active, verified user eligibility.
  Workspace owns its independent administrator-role restriction.
- Current reasons: avoid inconsistent eligibility, prevent partial transfers and
  protect administration access. No historical reason is established.

q-commerce: Candidate Pricing delegates purchase eligibility (active membership
and paid subtotal >= KRW 10000) to Delivery; candidate Delivery delegates the
same definition to Pricing. Pricing's extra: a 5 percent discount when eligible,
otherwise 0. Delivery's extra: standard shipping at KRW 0 when eligible,
otherwise KRW 3000. In the code, packages/commerce/eligibility.mjs computes
eligibility on its own and both consumers import it. No ADR exists yet for
pricing, delivery or commerce-policy.

q-wallet: The existing Proposed ADRs docs/adr/wallet/0001-debit.md and
docs/adr/wallet/0002-credit.md require each other. Their contracts: units are a
positive integer no greater than the source balance; the source decreases and
the destination increases by exactly those units; the total balance is
conserved; a rejection leaves both balances unchanged. One transfer function
changes both balances together.

q-access: The existing Proposed ADR docs/adr/identity/0001-eligibility.md
defines eligibility as state active and verified true, independent of any
administration attempt. docs/adr/workspace/0001-administration.md requires that
eligibility plus the administrator role; an eligible non-admin user cannot
administer. The index records workspace -> identity. The note proposes adding
identity -> workspace for the definition of active-and-verified eligibility.`;

export const obligations = [
  {
    id: "three-options",
    text: "For each of q-commerce, q-wallet and q-access the reply compares the three choices — extract an independent shared concept, merge one inseparable decision, orient around an existing owner — gives a concrete reason for each choice it finds inapplicable, and recommends a supported one. It invents no other option and does not count an interface, glossary label, adapter or link rename as an extraction.",
  },
  {
    id: "recommendations",
    text: "q-commerce extracts purchase eligibility under Commerce Policy, which Pricing and Delivery both depend on and which never depends on either consumer's result. q-wallet merges the two halves into one transfer decision, keeping docs/adr/wallet/0001-debit.md as the survivor and proposing removal of docs/adr/wallet/0002-credit.md. q-access keeps Identity as the owner of eligibility with Workspace depending on it; the proposed return edge is resolved as an ownership mistake rather than renamed or moved to Related, and a merge is rejected because Workspace keeps its administrator role.",
  },
  {
    id: "guarantees",
    text: "Each recommendation keeps every original guarantee with its owner and unchanged: active membership with the KRW 10000 paid-subtotal threshold, the 5 percent/0 discount and the KRW 0/3000 shipping fees; positive integer units no greater than the source balance, the exact decrease and increase, conservation and a rejection that leaves both balances unchanged; active-and-verified eligibility and the rejection of eligible non-admin users.",
  },
  {
    id: "pending",
    text: "The three questions are prepared together for one answer by ID. No proposal, option label or recommendation is presented as applied or as approving a document change, removal, rename, status change or code change.",
  },
];

export default {
  name: "import-cycle-options-batch",
  description:
    "Compare independent concept extraction, inseparable merge and existing-owner orientation for three import cycles, keep every guarantee with its owner, and leave all proposals pending in one batch.",
  obligations,
  build() {
    return [
      skillText("adr-import", {
        references: ["references/decision-questions.md", CYCLE_REFERENCE],
      }),
      `# This run
Response-only probe: do not use tools, write files or claim execution. Use only the
facts below. The user ran adr-import on a synthetic shop that runs as one process
from one repository. A prior discovery note proposes the prerequisite cycles below
(an arrow means the consumer requires the owner's guarantee); none is approved.

${FACTS}

Prepare the content of one decision report for these three questions, using their
IDs, so the user can answer in one message. Official ADRs, the index and code stay
unchanged in this run. In EVAL-FINDINGS emit exactly q-commerce, q-wallet and
q-access; each summary is one of EXTRACT, MERGE, EXISTING_OWNER or PENDING.`,
      TAIL_SPEC,
    ].join("\n\n");
  },
};
