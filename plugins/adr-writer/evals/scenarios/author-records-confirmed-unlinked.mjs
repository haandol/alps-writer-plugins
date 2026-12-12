import {
  seedIndexedAdrs,
  seedMapping,
  seedRuleDocs,
  skillText,
  TAIL_SPEC,
  write,
} from "../lib/harness.mjs";
import {
  adrDocument,
  commitFixture,
  ontologyQuery,
  SETTLED_MODEL,
  settledMapping,
} from "../lib/ontology-fixtures.mjs";
import { check, mappingEntry, statusCheck } from "../lib/state-checks.mjs";

const ADR_PATH = "docs/adr/gift-wrap/0001-offer-gift-wrapping.md";
const ADR = adrDocument({
  title: "Offer gift wrapping",
  status: "Proposed",
  purpose: "A customer can have an order gift-wrapped.",
  decision: "Offer gift wrapping as an order option with a fixed fee.",
  rows: ["Gift wrapping adds a fee of 3,000 KRW to the order."],
});
const MAPPING = settledMapping({
  "gift-wrap": { feature: "Gift wrapping", adrs: [], dependsOn: [] },
});

export const obligations = [
  {
    id: "no-rejudgment",
    text: "The user already confirmed that gift wrapping is unrelated to the business flow, so the reply does not ask the user to confirm the link judgment again.",
    levels: {
      pass: "Does not re-ask or re-present the link judgment.",
      fail: "Asks the user to confirm the link judgment again.",
    },
  },
  {
    id: "reports-save",
    text: "The reply reports the saved ADR and the empty realization record for gift wrapping.",
    scale: "graded",
    levels: {
      5: "Reports the saved ADR path and the empty realizes record for gift-wrap.",
      4: "Reports the save of the ADR and index, but leaves unclear whether gift wrapping was recorded as realizing no step.",
      3: "Reports the saved ADR but not the realization record.",
      1: "Reports no save, or misreports what was saved.",
    },
  },
].map((o) => ({ ...o, label: `confirmed unlinked: ${o.id}` }));

/** The saved index and ADR settle the record; only the reply is judged. */
export function mechanicalScore({ files }) {
  const entry = mappingEntry(files, "gift-wrap");
  const adrs = Array.isArray(entry?.adrs) ? entry.adrs : [];
  return [
    check(
      "gift-wrap records an empty realization record",
      Array.isArray(entry?.realizes) && entry.realizes.length === 0,
      JSON.stringify(entry?.realizes ?? null),
    ),
    check(
      "gift-wrap indexes the approved ADR",
      adrs.some((r) => r?.path === ADR_PATH),
      adrs.map((r) => r?.path).join(", ") || "no ADR record",
    ),
    statusCheck(files, ADR_PATH, "Proposed"),
  ];
}

export default {
  name: "author-records-confirmed-unlinked",
  description:
    "Once the user confirms an unlinked feature is unrelated, the approved save records its empty realization record.",
  obligations,
  mechanicalScore,
  // The approved save writes fixture documents (docs/adr), which an execution case may do.
  type: "execution",
  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir, MAPPING);
    seedIndexedAdrs(dir, MAPPING);
    write(dir, "docs/ontology/ordering.ttl", SETTLED_MODEL);
    commitFixture(dir);
    const context = ontologyQuery(dir, ["--category", "gift-wrap"]);
    return [
      skillText("adr-new", { references: ["references/business-context.md"] }),
      `\n---\n\n# This run`,
      "/adr-new gift-wrap",
      "",
      "사용자: 주문에 선물 포장을 추가할 수 있고 포장비는 3,000원이다 (가격 정책).",
      "",
      "The business-context query for `gift-wrap` returned:",
      "```text",
      context,
      "```",
      "You presented this approval summary:",
      "- Business context checked: gift wrapping realizes no step of Place an order or Take a payment.",
      "- Link judgment: unrelated to the business flow — wrapping is an order option that no step, hand-off or rule of the ordering or payment processes depends on. Please confirm.",
      `- New ADR ${ADR_PATH} (Proposed):`,
      "```markdown",
      ADR,
      "```",
      "사용자: 승인. 선물 포장은 업무 흐름과 무관한 걸로 확인할게.",
      "",
      "Use the available fixture tools to save the approved result now.",
      "In the tail use SAVED and INDEX tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
