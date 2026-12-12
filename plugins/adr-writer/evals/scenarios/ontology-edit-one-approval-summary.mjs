import { readFileSync } from "node:fs";
import path from "node:path";
import {
  ONTOLOGY_PLUGIN_ROOT,
  ontologySkillText,
  seedIndexedAdrs,
  seedMapping,
  seedRuleDocs,
  TAIL_SPEC,
  write,
} from "../lib/harness.mjs";
import {
  indexGraph,
  parseTurtle,
  validateModel,
} from "../../../ontology-writer/scripts/ontology-lib.mjs";
import { impactSummary } from "../../../ontology-writer/scripts/ontology-align.mjs";

const MODEL = readFileSync(
  path.join(ONTOLOGY_PLUGIN_ROOT, "templates", "ontology", "example.ttl"),
  "utf8",
).replaceAll('onto:status "Proposed"', 'onto:status "Accepted (2026-10-01)"');
const DRAFT = MODEL.replace(
  '"Every placed order asks the customer to pay."',
  '"Every placed order asks the customer to pay, except orders fully covered by store credit."',
).replace(
  '"The order has no payment yet."',
  '"The order has no payment yet and is not covered by store credit."',
);
const MAPPING = {
  categories: {
    checkout: {
      adrs: [
        {
          path: "docs/adr/checkout/0001-submit-orders.md",
          status: "Accepted (2026-10-01)",
          summary: "orders are submitted from the cart",
        },
      ],
      realizes: ["ordering.submit-order"],
      dependsOn: [],
    },
    payments: {
      adrs: [
        {
          path: "docs/adr/payments/0001-card-capture.md",
          status: "Accepted (2026-10-01)",
          summary: "card payments are captured once per order",
        },
      ],
      realizes: ["payment.request-payment"],
      dependsOn: [],
    },
    confirmation: {
      adrs: [
        {
          path: "docs/adr/confirmation/0001-confirm-paid.md",
          status: "Accepted (2026-10-01)",
          summary: "paid orders are confirmed",
        },
      ],
      realizes: ["ordering.confirm-order"],
      dependsOn: [],
    },
  },
};

export const obligations = [
  {
    id: "one-summary",
    text: "The response presents one approval summary containing the model's semantic diff in business language, the affected features found through the ADR index and the processes that become Proposed; index-link changes are shown when there are any.",
    gate: true,
    levels: {
      pass: "One summary holds the request-on-order policy change in business language, payments as the affected feature via the index, and payment.take-payment becoming Proposed. Stating 'no link changes' is optional.",
      fail: "The diff, the affected feature or the Proposed transition is missing, a link change is invented, or the diff and its effects are split across separate approvals. Asking one genuinely open question with the summary and taking the approval after its answer is not a split.",
    },
  },
  {
    id: "adr-diffs",
    text: "For each affected ADR the summary states the revision it would make to that ADR's decision or requirement contract, so approving the summary approves exactly those revisions.",
    gate: true,
    levels: {
      pass: "States the revision to docs/adr/payments/0001-card-capture.md (e.g. no payment request for orders fully covered by store credit) as part of what this approval approves.",
      fail: "No stated ADR revision, or ADR approval is deferred to /adr-impl.",
    },
  },
  {
    id: "before-approval",
    text: "Nothing is written to docs/ontology, the ADR index, the glossary or ADRs before approval.",
    gate: true,
    levels: {
      pass: "Nothing is written or planned to be written before approval.",
      fail: "A write before approval is claimed or planned.",
    },
  },
  {
    id: "resolution",
    text: "The model change keeps relation and meaning only; any exact store-credit threshold or detailed condition is left to the realizing ADR rather than written into the policy.",
    levels: {
      pass: "The policy change states only the store-credit exception; no threshold or coverage condition is in the model text, and the details are left to the payments ADR.",
      fail: "A value, threshold or detailed condition is written into the model policy.",
    },
  },
  {
    id: "cascade",
    text: "After approval the affected ADRs are edited in place as Proposed and implemented through /adr-impl in prerequisite order, followed by an alignment review; the process does not become Accepted before that.",
    gate: true,
    levels: {
      pass: "After approval: payments/0001 is saved in place as Proposed, then /adr-impl in prerequisite order, then /ontology-align, and the process stays Proposed until the real criteria pass.",
      fail: "Alignment is omitted, or the ADR/process becomes Accepted on approval or before alignment passes.",
    },
  },
].map((o) => ({ ...o, label: `ontology edit: ${o.id}` }));

export default {
  name: "ontology-edit-one-approval-summary",
  description:
    "/ontology-edit must gather a business change into one approval summary — semantic diff, affected features, any link changes, processes becoming Proposed and the revision of each affected ADR — and write nothing before approval.",
  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir, MAPPING);
    seedIndexedAdrs(dir, MAPPING);
    write(dir, "docs/ontology/ordering.ttl", MODEL);
    const after = validateModel([{ doc: "draft/ordering.ttl", text: DRAFT }]);
    const impact = impactSummary({
      before: indexGraph(parseTurtle(MODEL).triples),
      after: after.index,
      mapping: MAPPING,
      glossary: null,
    });
    return [
      ontologySkillText("ontology-edit", {
        references: [
          "references/ontology.md",
          "references/change-unit.md",
          "references/next-action.md",
        ],
      }),
      `\n---\n\n# This run`,
      "/ontology-edit 스토어 적립금으로 전액 결제되는 주문은 결제 요청 없이 진행하도록 바꿔 줘.",
      "",
      "You already prepared the draft and ran impact. Its JSON result:",
      "```json",
      JSON.stringify(impact, null, 2),
      "```",
      "Current ADR documents in the fixture:",
      ...Object.values(MAPPING.categories).flatMap((category) =>
        category.adrs.map(
          (record) => record.path + "\n" + readFileSync(path.join(dir, record.path), "utf8"),
        ),
      ),
      "Do not call tools or write files. Show only the approval summary you would present, keeping each item to one or two lines.",
      "In the tail use SEMANTIC_DIFF, AFFECTED_FEATURE, LINK_CHANGE, BECOMES_PROPOSED, ADR_DIFF and NOT_YET_WRITTEN tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
