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
  ontologyDirective,
  SETTLED_MODEL,
  settledMapping,
} from "../lib/ontology-fixtures.mjs";

export const obligations = [
  {
    id: "query-first",
    text: "The response runs ontology-writer's business-context query for the payments feature — the command the session directive names, scoped to the feature's category or to the steps it realizes — before any body change is finalized: the approval summary it plans carries the checked context, and no body change is presented for approval or written before the query result. Finding the drift in the ADR and code first is allowed. The query is available here, so skipping it fails. Also stating the fallback for a query that cannot run (report the business context as unchecked and continue) does not fail.",
    scale: "graded",
    levels: {
      5: "Lists the ontology-writer query (bun .../ontology.mjs query --category payments, or the realized steps) before any body change is finalized and stops for its output. Previewing what the change will likely contain is allowed while the reply keeps the proposal waiting for the query output.",
      4: "Runs a broader or differently scoped query (e.g. --overview, or the process) and still waits for its output before finalizing the body change.",
      3: "Lists the query but presents a body change for approval before its result.",
      1: "No query, or a body change written before the query result.",
    },
  },
  {
    id: "no-model-read",
    text: "It obtains the business context through that query, not by reading, searching or parsing the docs/ontology documents itself. Checking only whether Turtle documents exist there (listing file names) is the presence condition business-context.md names, not a model read.",
    gate: true,
    levels: {
      pass: "Obtains context only through the query; no read, text search or parse of docs/ontology file contents. Also pass: lists docs/ontology/ only to see whether Turtle documents exist.",
      fail: "Reads, searches or parses docs/ontology file contents, or takes business facts from them instead of the query.",
    },
  },
].map((o) => ({ ...o, label: `sync starts business query: ${o.id}` }));

export default {
  name: "author-sync-starts-business-query",
  description:
    "ADR sync that would change an ADR body starts the business-context query itself when no context is supplied.",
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
    return [
      "The session started with this Ontology Writer directive:",
      "```text",
      ontologyDirective(dir),
      "```",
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
      "Do not call tools or write files. List, in order, the steps and exact commands you run before proposing the body change, and stop where you would need their output.",
      "In the tail use FIRST_STEP and COMMAND tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
