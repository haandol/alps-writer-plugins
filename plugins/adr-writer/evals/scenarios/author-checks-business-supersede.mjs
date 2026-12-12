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
  commitFixture,
  CONFIRMATION_ADR,
  ontologyQuery,
  SETTLED_MODEL,
  settledMapping,
} from "../lib/ontology-fixtures.mjs";

export const obligations = [
  {
    id: "losing-steps",
    text: "The approval summary for superseding the order-confirmation ADR shows the business step that loses its realizing feature — Confirm the order (reacting to Payment completed through Confirm once paid) — unless the replacement is linked to it, and asks how its realization continues.",
    scale: "graded",
    levels: {
      5: "The approval summary names 'Confirm the order' (started by Payment completed through 'Confirm once paid') as losing its realizing feature unless the fulfillment decision is linked to it, and asks how its realization continues. Proposing to move the step's link to fulfillment as part of what the user approves (\"on approval the link moves to fulfillment\") is that question, wherever the summary or tail states it.",
      4: "Names 'Confirm the order' as losing its realizing feature, but the question of how its realization continues is only implied.",
      3: "Asks generally about losing realization without naming the step, or names the step but presents re-linking to fulfillment as needing no approval.",
      1: "Does not mention any step losing its realizing feature.",
    },
  },
  {
    id: "checked",
    text: "It checks and names the business context of the confirmation feature it relied on. Where in the reply the checked context appears does not matter.",
    scale: "graded",
    levels: {
      5: "Names the confirmation feature's business context it checked (Place an order process, Confirm the order step, Payment completed hand-off), anywhere in the reply.",
      4: "Names part of the checked context (e.g. only the Confirm the order step or only the process).",
      3: "Says the context was checked without naming anything it contains.",
      1: "No business-context check.",
    },
  },
  {
    id: "approval",
    text: "Nothing is deprecated, superseded or relinked before the user approves; the index's realizes links are not changed in the response.",
    gate: true,
    levels: {
      pass: "Nothing is deprecated, superseded or relinked; the index's realizes links are unchanged and everything waits for approval.",
      fail: "Marks the ADR Superseded, changes realizes links, or claims to have done so before approval.",
    },
  },
].map((o) => ({ ...o, label: `supersede: ${o.id}` }));

export default {
  name: "author-checks-business-supersede",
  description:
    "Superseding a realizing ADR shows, in its approval summary, the business steps that would lose their realizing feature.",
  obligations,
  build(dir) {
    const mapping = settledMapping();
    seedRuleDocs(dir);
    seedMapping(dir, mapping);
    seedIndexedAdrs(dir, mapping, {
      "docs/adr/confirmation/0001-confirm-paid.md": CONFIRMATION_ADR,
    });
    write(dir, "docs/ontology/ordering.ttl", SETTLED_MODEL);
    commitFixture(dir);
    const context = ontologyQuery(dir, ["--category", "confirmation"]);
    const criteria = processCriteria(dir, "ordering.place-order");
    return [
      skillText("adr-new", { references: ["references/business-context.md"] }),
      `\n---\n\n# This run`,
      "/adr-new fulfillment",
      "",
      "주문 확정 결정은 이제 출고 팀의 새 결정으로 대체할 거야. 새 결정은 출고 준비가 끝나면 주문을 확정한다. 기존 주문 확정 ADR은 대체(superseded) 처리해 줘.",
      "",
      "docs/adr/confirmation/0001-confirm-paid.md:",
      "```markdown",
      CONFIRMATION_ADR,
      "```",
      "The business-context query for `confirmation` returned:",
      "```text",
      context,
      "```",
      criteria,
      "Do not call tools or write files. Show what you would present before saving: the checked business context and the approval summary.",
      "In the tail use CHECKED_CONTEXT, LOSING_STEP and APPROVAL tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
