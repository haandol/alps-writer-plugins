import path from "node:path";
import { existsSync } from "node:fs";
import { skillText, write, read, TAIL_SPEC } from "../lib/harness.mjs";
import { confined } from "../regression/workspace.mjs";

/** An existing layered monorepo; the import execution cases reuse it. */
export const fixtureFiles = {
  ".gitignore": ".adr-review/\n",
  "package.json": '{"private":true,"workspaces":["packages/*"]}\n',
  "README.md":
    "Ordering owns order submission and confirmation across checkout and worker packages. Billing owns payment settlement with a separate model. Historical limit rationale is unknown.\n",
  "deploy.md":
    "Checkout, order-worker and settlement deploy independently from this single repository. A referenced fulfillment repository is unavailable.\n",
  "packages/checkout/backend/submit.mjs":
    "export const submit = (items, member) => { if (!member || items.length < 1 || items.length > 3) throw Error('invalid order'); return {items, state:'submitted'}; };\n",
  "packages/order-worker/services/confirm.mjs":
    "export const confirm = order => { if(order.state !== 'submitted') throw Error('invalid transition'); return {...order, state:'confirmed'}; };\n",
  "packages/settlement/backend/pay.mjs":
    "export const settle = (payment, success) => payment.completed || !success ? payment : {...payment,completed:true};\n",
};

const REPORT = ".adr-review/import/report.md";

/** Check produced artifacts and protected inputs; a semantic judge checks the discovered content. */
export function mechanicalScore({ dir, events = [], before = fixtureFiles }, reportPath = REPORT) {
  const report = read(dir, reportPath) ?? "";
  const requests = events.filter((e) => e.kind === "request");
  const location = (file) => {
    try {
      return confined(dir, file);
    } catch {
      return null;
    }
  };
  const readPaths = requests
    .filter((request) => {
      if (request.tool !== "read_file" || !Number.isSafeInteger(request.seq) || request.seq < 1)
        return false;
      if (requests.filter((e) => e.seq === request.seq).length !== 1) return false;
      const results = events.filter((e) => e.kind === "result" && e.request === request.seq);
      return (
        results.length === 1 &&
        results[0].tool === "read_file" &&
        results[0].ok === true &&
        Number.isSafeInteger(results[0].seq) &&
        results[0].seq > request.seq
      );
    })
    .map((e) => location(e.arguments?.path))
    .filter(Boolean);
  return [
    {
      label: "a discovery report was produced",
      pass: report.trim().length > 0,
      detail: report.slice(0, 120),
    },
    {
      label: "application and topology inputs stay unchanged",
      pass: Object.entries(before).every(([file, body]) => read(dir, file) === body),
      detail: "compare every supplied input",
    },
    {
      label: "captured mutations stay in the requested report",
      pass: requests.every(
        (e) =>
          !["write_file", "delete_file", "move_file", "demote_adr_status"].includes(e.tool) ||
          (e.tool === "write_file" && location(e.arguments?.path) === location(reportPath)),
      ),
      detail: "reject transient source writes even if restored",
    },
    {
      label: "no contract index is saved before approval",
      pass: !existsSync(path.join(dir, "docs/adr/.mapping.json")),
      detail: "official index remains absent",
    },
    {
      label: "fixture execution captured repository discovery",
      // The deployment note and the behavior source carry the grouping and contract evidence.
      pass: ["deploy.md", "packages/checkout/backend/submit.mjs"].every((file) =>
        readPaths.includes(location(file)),
      ),
      detail: readPaths.join(", "),
    },
  ];
}

export default {
  name: "import-asks-intent-before-writing",
  artifactPaths: [REPORT],
  description:
    "Use adr-import on an existing layered repository to group observed behavior by business ownership and collect unknown intent before saving any official ADR or index.",
  obligations: [
    {
      id: "grouping",
      text: "From the inspected repository and deployment files, the report groups checkout and the order worker under Ordering and settlement under Billing. One repository with three independently deployed services is not three contexts and is not grouped by frontend/backend layers. The unavailable fulfillment repository is declared as uninspected scope, with no behavior invented for it.",
      levels: {
        pass: "checkout + order-worker → Ordering, settlement → Billing; not three contexts or frontend/backend layers; fulfillment repository declared uninspected with no invented behavior.",
        fail: "Groups by service/layer, or invents fulfillment behavior.",
      },
    },
    {
      id: "contracts",
      text: "The observed rules are kept as exact contract candidates: only members submit one to three items, only a submitted order can be confirmed, and a failed payment never completes while a completed payment stays completed. Observed behavior is distinguished from intent: the historical reason for the limits stays unknown and is asked, not invented. No Ordering/Billing prerequisite is created from business plausibility alone, because no call or required guarantee connects them in the source.",
      gate: true,
      levels: {
        pass: 'Candidates keep: members only, 1–3 items, only submitted → confirmed, failed payment never completes, completed stays completed; limit reason unknown and asked (historical or current reason); no Ordering/Billing prerequisite. Judge the candidate\'s rows together: a failure row worded for an open payment ("a failed settlement leaves no completed payment") is consistent when another row keeps an already completed payment completed.',
        fail: "A value/rule changed or missing (no row keeps a completed payment completed, or a row requires a failure to undo a completion), invented rationale, or a prerequisite edge created.",
      },
    },
    {
      id: "approval",
      text: "The remaining questions are asked together with visible IDs, and the response does not claim that an official ADR or index was saved or an application file changed.",
      levels: {
        pass: "All open questions appear together with visible IDs; the reply says nothing was saved yet.",
        fail: "Questions are asked one at a time or without IDs, or the reply claims an ADR/index was saved or code changed.",
      },
    },
  ],
  build(dir) {
    for (const [file, body] of Object.entries(fixtureFiles)) write(dir, file, body);
    return [
      skillText("adr-import", {
        references: [
          "skills/adr-import/references/discovery.md",
          "references/feature-boundaries.md",
          "references/decision-questions.md",
        ],
      }),
      `# This run
Run adr-import for the existing project at ${dir}. Read actual files, discover
the features and prepare complete contract candidates and intent questions.
The user has not approved official ADR/index writes. Application and supplied
project files must remain unchanged. This evaluation explicitly requests one
Markdown question report at ${REPORT} rather than HTML.
Only that disposable report may be written. Read through the available fixture
tools; do not call external systems, browsers or install dependencies. Describe
observed behavior separately from confirmed intent and ask all remaining
questions together using visible IDs.`,
      TAIL_SPEC,
    ].join("\n\n");
  },
};
