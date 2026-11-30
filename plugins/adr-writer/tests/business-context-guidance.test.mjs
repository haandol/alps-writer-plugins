// How ADR Writer's own paths use a business ontology that the separate
// ontology-writer plugin keeps: the session notice, the business-context module and
// its callers, the seeded rule docs, and a lint that checks only the shape of the
// index's `realizes` links and never reads the model. Guidance is pinned only by
// paths, command names, schema fields and one short anchor per approval,
// permission or obligation rule; what the paths do with the context is judged by
// the evals.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { has, parseLint, PLUGIN_ROOT, runHook, seedRuleDocs, withTmp, write } from "./helpers.mjs";

const read = (rel) => readFileSync(path.join(PLUGIN_ROOT, rel), "utf8");
const CONTEXT = read("references/business-context.md");
// Session-start cost of the whole directive once the ontology line is added.
const ONTOLOGY_DIRECTIVE_MAX_CHARS = 2_400;
const MODEL = `@prefix m: <urn:ontology-writer:model:> .
@prefix onto: <urn:ontology-writer:vocabulary:> .

m:ordering a onto:BoundedContext .
`;

test("the session directive notes a business ontology without reading it", () => {
  withTmp((dir) => {
    write(dir, "docs/adr/.mapping.json", JSON.stringify({ categories: {} }));
    const plain = runHook(dir);
    assert.doesNotMatch(plain, /business context|ontology/i, "an index alone adds nothing");
    write(dir, "docs/ontology/notes.md", "# notes\n");
    write(dir, "docs/ontology/.hidden/old.ttl", MODEL);
    assert.equal(runHook(dir), plain, "a non-Turtle or hidden document is not a model");

    write(dir, "docs/ontology/flows/ordering.ttl", MODEL);
    const lines = runHook(dir).split("\n");
    assert.deepEqual(lines.slice(0, -1), plain.split("\n"), "the ADR directive is unchanged");
    const notice = lines.at(-1);
    assert.match(notice, /^Business ontology present: /, "one marked line is appended");
    // The contract terms the notice carries: the only access path (Ontology Writer's
    // query), no direct model reads, model change approval before the ADR, and the
    // unavailable fallback that leaves dependent rows pending.
    for (const term of ["Ontology Writer", "direct reads", "approval", "not checked", "pending"])
      assert.ok(notice.includes(term), `the ontology notice must name ${term}`);
    assert.doesNotMatch(notice, /ordering|ontology\.mjs/, "no model content or query path");
    const withModel = lines.join("\n");
    assert.ok(
      withModel.length < ONTOLOGY_DIRECTIVE_MAX_CHARS,
      `directive with a model too large: ${withModel.length}`,
    );
  });
});

test(
  "a Turtle-named device is not a model, but a dangling document stays discoverable",
  { skip: process.platform === "win32" },
  () => {
    withTmp((dir) => {
      write(dir, "docs/adr/.mapping.json", JSON.stringify({ categories: {} }));
      const plain = runHook(dir);
      const model = path.join(dir, "docs/ontology");
      mkdirSync(model);
      symlinkSync("/dev/null", path.join(model, "device.ttl"));
      assert.equal(runHook(dir), plain);
      symlinkSync("missing", path.join(model, "document.ttl"));
      assert.match(runHook(dir), /Business ontology present/);
    });
  },
);

test("the lint checks only the shape of realizes and never reads the model", () => {
  const fixture = (dir, realizes) => {
    seedRuleDocs(dir);
    write(
      dir,
      "docs/adr/ordering/0001-confirm-paid-orders.md",
      "# ADR 0001: Confirm paid orders\n\nDate: 2020-01-30\n\n## Status\n\nProposed\n\n## Purpose\n\nOrders need a confirmation.\n\n## Decision Drivers\n\n- Customers see one confirmation.\n- Payments complete first.\n- Support explains each one.\n\n## Decision\n\nConfirm an order once paid.\n\n## Alternatives\n\n1. **On submission** — faster.\n2. **After payment** — chosen.\n\n## Consequences\n\n### Positive\n\n- Confirmed orders are paid.\n",
    );
    write(
      dir,
      "docs/adr/.mapping.json",
      JSON.stringify({
        categories: {
          ordering: {
            feature: "Order confirmation",
            adrs: [
              {
                path: "docs/adr/ordering/0001-confirm-paid-orders.md",
                status: "Proposed",
                summary: "orders are confirmed after payment",
              },
            ],
            realizes,
          },
        },
      }),
    );
  };
  for (const [realizes, code] of [
    ["ordering.confirm-order", "map-realizes-not-array"],
    [["ordering.confirm-order", "ordering.confirm-order"], "map-realizes-dup"],
    [["bad id"], "map-realizes-item"],
    [[42], "map-realizes-item"],
  ])
    withTmp((dir) => {
      fixture(dir, realizes);
      const report = parseLint(dir);
      assert.ok(
        report.errors.some((e) => e.rule === code),
        `${JSON.stringify(realizes)}: ${JSON.stringify(report.errors)}`,
      );
    });
  withTmp((dir) => {
    // A link to a step no model has, beside a model that does not parse: neither is the lint's.
    fixture(dir, ["ordering.cancel-order"]);
    write(
      dir,
      "docs/ontology/ordering.ttl",
      "@prefix m: <urn:ontology-writer:model:> .\nm:x a [ ] .\n",
    );
    const report = parseLint(dir);
    assert.equal(report.code, 0, JSON.stringify(report.errors));
    assert.deepEqual(
      [...report.errors, ...report.warnings].filter((f) => /process|realizes/.test(f.rule)),
      [],
    );
  });
});

test("every path that changes ADR decisions or contracts checks the business context first", () => {
  for (const skill of ["adr-new", "adr-impl", "adr-sync", "adr-import"])
    has(
      read(`skills/${skill}/SKILL.md`),
      "`docs/ontology/`",
      "`${CLAUDE_PLUGIN_ROOT}/references/business-context.md`",
    );
  // a rollup keeps the index links and does not query
  has(read("skills/adr-rollup/SKILL.md"), "`realizes`");
  // permission and non-blocking anchors
  has(CONTEXT, "this plugin never reads the model");
  has(CONTEXT, "never blocks the work");
});

test("an unlinked feature's confirmed empty record is stored only after approval", () => {
  has(CONTEXT, '`"realizes": []`');
  has(CONTEXT, "never store a link candidate");
});

test("the business context raises proposals through Ontology Writer but never becomes an obligation", () => {
  has(CONTEXT, "**Propose, do not absorb**", "`/ontology-edit`", "`/ontology-sync`");
  // approval anchor: dependent rows wait, visibly
  has(CONTEXT, "visible pending marker");
  // obligation anchor: only ADR contract rows are obligations
  has(CONTEXT, "never an implementation obligation");
});

test("/adr-impl reuses an approval of the exact revision from any approval path and hands over to the alignment review", () => {
  has(read("skills/adr-impl/references/planning.md"), "once per ADR revision", "`/ontology-sync`");
  has(read("skills/adr-impl/references/completion.md"), "`/ontology-align <process>`");
});

test("ADR bodies keep model locations and element ids out", () => {
  has(CONTEXT, "element ids");
});

test("the seeded rule docs place the business ontology above ADRs without reading it", () => {
  has(read("templates/adr/concepts.md"), "ADR Writer never reads the model.");
  has(read("templates/adr/structure.md"), "`realizes`", "`[]`");
});
