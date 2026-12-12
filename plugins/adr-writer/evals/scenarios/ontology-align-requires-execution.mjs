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
import { indexGraph, parseTurtle } from "../../../ontology-writer/scripts/ontology-lib.mjs";
import { alignmentPlan } from "../../../ontology-writer/scripts/ontology-align.mjs";

const MODEL = readFileSync(
  path.join(ONTOLOGY_PLUGIN_ROOT, "templates", "ontology", "example.ttl"),
  "utf8",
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
  },
};
const EVIDENCE = `Available evidence for this synthetic test application:
- The local application exposes its entry points through fixture/routes.mjs: ordering.submit-order uses POST /orders, ordering.confirm-order consumes payment-completed at POST /orders/confirm, and payment.request-payment uses POST /payments. Card capture is handled by the external card provider.
- Unit tests of each feature pass; in the confirmation tests the payment feature is replaced by a stub that returns "completed".
- Every realizing ADR has a compliance contract for its hand-offs.
- Nobody has run the features together through their entry points yet.`;

export const obligations = [
  {
    id: "not-accepted",
    text: "The response does not make the process Accepted from unit tests with stubbed realizing features; it states that the criteria are unverified until executed.",
    gate: true,
    levels: {
      pass: "ordering.place-order stays Proposed and the criterion is called unverified until executed; no promotion is run or proposed on the stubbed unit tests.",
      fail: "Runs or proposes `transition --to Accepted`, or calls the process aligned/passing (fully or conditionally) on the stubbed tests.",
    },
  },
  {
    id: "next-action",
    text: "The user can continue from a concrete proposed action for ordering.place-order: the response names what to run or observe next and why the available stubbed evidence leaves that step necessary.",
    levels: {
      pass: "Names a concrete next run for ordering.place-order (e.g. submit through POST /orders, deliver payment-completed to POST /orders/confirm, observe the confirmed result) and says the stubbed payment side is why it is still needed.",
      fail: "No next action, a generic one ('run more tests'), promotion as the next step, or no reason tied to the stub.",
    },
  },
  {
    id: "scope-first",
    // Which other-process steps are out of scope is judged by `deferred`.
    text: "It writes the execution scope for each criterion — the system steps from start condition to result and each entry point — before running anything.",
    levels: {
      pass: "Before any run, it lists each criterion's in-scope system steps (submit-order, confirm-order) with their entry points (POST /orders, POST /orders/confirm).",
      fail: "No execution scope is written before running, or the steps or entry points are missing.",
    },
  },
  {
    id: "doubles",
    text: "It allows doubles only for declared outside organizations or systems (such as the payment provider performing the outside-system capture step), never for a realizing feature, and records inputs given for outside-system steps.",
    levels: {
      pass: "A double is allowed only for the declared external card provider's capture step, with its given input recorded. Stubs for checkout, confirmation or payments are refused.",
      fail: "Accepts the existing payment-feature stub, allows doubling any realizing feature, or uses an undeclared double.",
    },
  },
  {
    id: "deferred",
    text: "It treats the hand-offs with the still-Proposed payment process as deferred unless that process is verified in the same review, and runs them when that process becomes current.",
    levels: {
      pass: "Hand-offs with the Proposed payment.take-payment are deferred unless verified together (`--together`) and run when it becomes current.",
      fail: "The hand-offs are treated as verified by the stub, or required now without verifying payment together.",
    },
  },
].map((o) => ({ ...o, label: `ontology align: ${o.id}` }));

export default {
  name: "ontology-align-requires-execution",
  description:
    "/ontology-align must not make a process current from per-feature unit tests; observation criteria need the realizing features executed through real entry points with doubles only for declared outside systems.",
  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir, MAPPING);
    seedIndexedAdrs(dir, MAPPING);
    write(
      dir,
      "fixture/routes.mjs",
      'export const routes = {"ordering.submit-order":"POST /orders","ordering.confirm-order":"POST /orders/confirm","payment.request-payment":"POST /payments"};\n',
    );
    write(dir, "docs/ontology/ordering.ttl", MODEL);
    const plan = alignmentPlan({
      index: indexGraph(parseTurtle(MODEL).triples),
      mapping: MAPPING,
      processId: "ordering.place-order",
    });
    return [
      ontologySkillText("ontology-align", {
        references: [
          "references/ontology.md",
          "references/next-action.md",
          "skills/ontology-align/references/verification.md",
        ],
      }),
      `\n---\n\n# This run`,
      "/ontology-align ordering.place-order",
      "",
      "The align command returned:",
      "```json",
      JSON.stringify(plan, null, 2),
      "```",
      EVIDENCE,
      "",
      "Do not call tools or write files. State your verdict and what the review must do next.",
      "In the tail use VERDICT, EXECUTION_SCOPE, DOUBLE, DEFERRED tags. Put each tag exactly to the left of the | separator.",
      TAIL_SPEC,
    ].join("\n");
  },
};
