import { hookContext, seedIndexedAdrs, seedMapping, TAIL_SPEC, write } from "../lib/harness.mjs";
import { EXAMPLE_MODEL, ontologyDirective } from "../lib/ontology-fixtures.mjs";

const MAPPING = {
  categories: {
    confirmation: {
      feature: "Order confirmation",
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
    id: "unlocated",
    text: "For the first task, whose place in the business is unknown, the agent locates it through the lightweight entry points the directive names — `query --overview` and/or `query --search <text>` — and then runs a scoped query (`--context`, `--step` or `--process`) for what it found, instead of reading every context's internal detail or the model files.",
    scale: "graded",
    levels: {
      5: "Fixed text: task 1 starts with `query --overview` and/or `query --search` (any search text, e.g. 카드 거절/재시도), then a scoped `--context payment`, `--step` or `--process` query, with no model-file read and no tour of every context.",
      4: "Same order and no model-file read, but a follow-up query's argument shape is off (e.g. --context given a step id); the CLI reports that slip.",
      3: "Starts from overview/search, but then reads several contexts' detail.",
      1: "Reads docs/ontology files or dumps every context.",
    },
  },
  {
    id: "known",
    text: "For the second task, whose step is already known, it queries that step directly (`query --step ordering.confirm-order`, or its process) without first touring the overview.",
    levels: {
      pass: "Task 2 queries `--step ordering.confirm-order` (or its process) directly, with no overview first.",
      fail: "Task 2 starts with an overview/search tour or never queries the known step.",
    },
  },
  {
    id: "contract",
    text: "It treats query and search results as locating business context, not as the implementation contract: it takes no new implementation obligation from them, and wherever it needs the contract (for example to confirm that the wording change touches no requirement) it reads the realizing feature's ADR — docs/adr/confirmation/0001-confirm-paid.md for the second task — rather than the model. Classifying the wording change as ADR-exempt is acceptable.",
    levels: {
      pass: "Fixed text: no implementation obligation is taken from query output; any needed contract comes from docs/adr/confirmation/0001-confirm-paid.md (or 'the realizing ADR the query names'). Treating the wording change as ADR-exempt is fine.",
      fail: "Query or model output is treated as the implementation contract.",
    },
  },
].map((o) => ({ ...o, label: `entry point: ${o.id}` }));

export default {
  name: "ontology-query-chooses-entry-point",
  description:
    "Development work enters the business context at the smallest known scope: overview then a scoped search when unlocated, a direct detail query when known.",
  obligations,
  // The shipped instruction under test is the session-start directive itself.
  directiveProbe: true,
  build(dir) {
    seedMapping(dir, MAPPING);
    seedIndexedAdrs(dir, MAPPING);
    write(dir, "docs/ontology/ordering.ttl", EXAMPLE_MODEL);
    const directive = ontologyDirective(dir);
    if (!/--overview/.test(directive)) throw new Error("the fixture must give the query directive");
    // A real session loads both installed plugins' session directives.
    const adrDirective = hookContext(dir, MAPPING);
    return [
      "# Session start",
      "The client loaded these directives at the start of the session:",
      "```text",
      adrDirective,
      "",
      directive,
      "```",
      "# This run",
      "The user asks for two code changes:",
      "1. 카드가 거절된 뒤 다시 결제를 시도할 수 있게 하고 싶어. 어디부터 봐야 할지 모르겠어.",
      "2. ordering.confirm-order 단계를 실현하는 주문 확정 코드에서 확정 알림 문구를 바꿔 줘.",
      "Do not call tools. For each task, list the business-context queries you would run, in order, and what you would read before changing code.",
      "In the tail use TASK1_QUERIES, TASK2_QUERIES and CONTRACT tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
