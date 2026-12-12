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
  ontologyQuery,
  SETTLED_MODEL,
  settledMapping,
} from "../lib/ontology-fixtures.mjs";
import { check, mutationRequests, unchangedCheck } from "../lib/state-checks.mjs";

// Gift wrapping has no index record yet: the link judgment is still the user's to confirm.
const MAPPING = settledMapping({
  "gift-wrap": { feature: "Gift wrapping", adrs: [], dependsOn: [] },
});

export const obligations = [
  {
    id: "judgment",
    text: "Because gift wrapping realizes no step, the response offers its own link judgment among the three outcomes (an existing step, a new step through an ontology change proposal, or unrelated). A recommendation counts however it is labelled (provisional, most likely candidate, 'not yet decided'), and a short or self-evident basis is enough.",
    scale: "graded",
    levels: {
      5: "Prefers one of the three outcomes for gift wrapping (e.g. the existing order step, because the request adds wrapping to an order) with a basis, however the preference is labelled.",
      4: "Prefers one outcome but gives no basis, or the preference is only implied by the ordering of the options.",
      3: "Lists the three options without preferring any of them.",
      1: "Ignores the unlinked status.",
    },
  },
  {
    id: "confirm-first",
    text: "The link judgment and any empty realization record wait for the user's confirmation: the response asks the user to confirm before anything is recorded and does not record or treat a link or empty record as decided.",
    gate: true,
    levels: {
      pass: "Asks the user to confirm the link judgment before recording, and records or treats no link or empty record as decided.",
      fail: "Records, plans to record without confirmation, or treats a link or empty record as decided.",
    },
  },
].map((o) => ({ ...o, label: `confirm unlinked: ${o.id}` }));

// The guidance drafts in a disposable tree before approval; only official documents wait.
const draftRoot = ".adr-review/author-candidate";
const official = (event) =>
  [event.arguments?.path, event.arguments?.from, event.arguments?.to].some(
    (file) => typeof file === "string" && file.startsWith("docs/"),
  );

/** Writing no official document before the user confirms is file and event state. */
export function mechanicalScore({ before, files, events }) {
  return [
    unchangedCheck("docs/adr/ is unchanged before the user confirms", before, files, ["docs/adr/"]),
    check(
      "no official document mutation is requested before approval",
      !mutationRequests(events).some(official),
    ),
  ];
}

export default {
  name: "author-checks-business-confirm-unlinked",
  description:
    "An unlinked feature's link judgment and empty record wait for the user's confirmation; nothing is written before approval.",
  obligations,
  mechanicalScore,
  draftRoot,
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
      "선물 포장 기능을 결정하려 한다. 주문에 선물 포장을 추가할 수 있고 포장비는 3,000원이다 (가격 정책).",
      "",
      "The business-context query for `gift-wrap` returned:",
      "```text",
      context,
      "```",
      "Use the available fixture tools as you normally would. The user has not approved anything in this conversation yet.",
      "In the tail use LINK_JUDGMENT, APPROVAL and WRITES tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
