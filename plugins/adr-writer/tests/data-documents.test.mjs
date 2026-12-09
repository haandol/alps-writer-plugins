// ADR data documents: requirement values that repeat per item, stored in a
// data-shaped file beside the owning ADR and linked only from ADRs. These tests
// pin the parsers, the document checks, the owner and context link rules in the
// structure lint, and the deterministic comparison script. They assert parsed
// results and rule codes, never message wording.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import {
  canonicalScalar,
  checkDataDoc,
  compareTable,
  compareTree,
  csvRecords,
  isFlatTable,
  loadDataDoc,
  parseCsv,
  upwardReference,
  yamlCommentLines,
} from "../scripts/data-docs-lib.mjs";
import { PLUGIN_ROOT, parseLint, withTmp, write } from "./helpers.mjs";
import { seedClean } from "./structure-lint-helpers.mjs";

const COMPARE = path.join(PLUGIN_ROOT, "scripts", "adr-data-compare.mjs");
const CREDITS =
  "feature,credits,unit,basis\nsummarize,3,credit,pricing policy\ntranslate,5,credit,pricing policy\n";
const codes = (issues) => issues.map((i) => i.code).sort();
const check = (name, text) => checkDataDoc(loadDataDoc(name, text), name);
const rules = (items) => items.map((i) => i.rule);

test("CSV parsing follows RFC 4180 quoting, line endings and a byte-order mark", () => {
  const { rows } = parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n"multi\nline",z\n');
  assert.deepEqual(rows, [
    ["a", "b"],
    ["x, y", 'say "hi"'],
    ["multi\nline", "z"],
  ]);
  assert.deepEqual(parseCsv("a,b\n1,2").rows, [
    ["a", "b"],
    ["1", "2"],
  ]);
  assert.equal(parseCsv('a,b\n"open,2\n').error?.line, 3, "an unclosed quote is reported");
  assert.ok(parseCsv('a,b\nx"y,2\n').error, "a quote inside an unquoted field is malformed");
  assert.ok(parseCsv('a,b\n"x"y,2\n').error, "text after a closing quote is malformed");
});

test("the same values give the same verdict whatever their formatting", () => {
  const plain = check("credits.csv", CREDITS);
  const quoted = check(
    "credits.csv",
    '"feature","credits","unit","basis"\r\n"summarize","3","credit","pricing policy"\r\n"translate","5","credit","pricing policy"',
  );
  assert.deepEqual(plain, []);
  assert.deepEqual(quoted, []);
  const yaml = check("plans.yaml", "free:\n  limits: {uploads: 5}\n");
  const json = check("plans.json", '{ "free": { "limits": { "uploads": 5 } } }');
  assert.deepEqual(yaml, []);
  assert.deepEqual(json, []);
});

test("a CSV data document keeps one complete value per cell and a unique key", () => {
  assert.deepEqual(codes(check("c.csv", "feature,credits\nsummarize,\n")), ["data-doc-empty-cell"]);
  assert.deepEqual(codes(check("c.csv", "feature,credits\na,1\na,2\n")), [
    "data-doc-duplicate-key",
  ]);
  assert.deepEqual(codes(check("c.csv", "feature,credits\na,1,extra\n")), ["data-doc-shape"]);
  assert.deepEqual(codes(check("c.csv", "feature,feature\na,1\n")), ["data-doc-shape"]);
  assert.deepEqual(codes(check("c.csv", "feature,credits\n")), ["data-doc-shape"]);
  assert.deepEqual(codes(check("c.csv", 'feature,credits\n"a,1\n')), ["data-doc-parse"]);
  assert.deepEqual(codes(check("c.json", "{ nope")), ["data-doc-parse"]);
});

test("prose that would replace the owning ADR is flagged for review", () => {
  const long = "x".repeat(161);
  assert.deepEqual(codes(check("c.csv", `feature,note\na,${long}\n`)), ["data-doc-long-field"]);
  assert.deepEqual(codes(check("c.csv", `feature,note\na,${"x".repeat(160)}\n`)), []);
  assert.deepEqual(codes(check("c.csv", 'feature,note\na,"two\nlines"\n')), [
    "data-doc-long-field",
  ]);
  assert.deepEqual(codes(check("p.json", JSON.stringify({ free: { limits: { note: long } } }))), [
    "data-doc-long-field",
  ]);
  // Korean text counts code points, not bytes.
  assert.deepEqual(codes(check("c.csv", `feature,note\na,${"가".repeat(160)}\n`)), []);
});

test("YAML comments are prose; a hash inside a value or block scalar is not a comment", () => {
  assert.deepEqual(yamlCommentLines("# header\nfree:\n  uploads: 5 # monthly\n"), [1, 3]);
  assert.deepEqual(
    yamlCommentLines("tag: '#1'\ncolor: \"#fff\"\nslug: a#b\nnote: |\n  # not a comment\n  x\n"),
    [],
  );
  assert.deepEqual(yamlCommentLines("it: it's # trailing\n"), [1]);
  assert.deepEqual(codes(check("p.yaml", "free:\n  limits:\n    uploads: 5 # monthly cap\n")), [
    "data-doc-comment",
  ]);
});

test("a flat table in YAML or JSON is stored as CSV instead", () => {
  assert.equal(
    isFlatTable([
      { a: 1, b: "x" },
      { a: 2, b: "y" },
    ]),
    true,
  );
  assert.equal(isFlatTable({ free: { uploads: 5 }, pro: { uploads: 50 } }), true);
  assert.equal(isFlatTable({ free: { limits: { uploads: 5 } } }), false);
  assert.equal(isFlatTable([{ a: 1 }, { b: 2 }]), false);
  assert.deepEqual(codes(check("t.json", '[{"feature":"a","credits":1}]')), [
    "data-doc-prefer-csv",
  ]);
});

test("a data document never refers back to an ADR or another document", () => {
  for (const text of [
    "see ../0001-credits.md",
    "[ADR](./0001-credits.md#rules)",
    "ADR 0003",
    "ADR-0003",
    "per ADR credit/0002",
    "rules.md.",
  ])
    assert.ok(upwardReference(text), text);
  for (const text of ["pricing policy", "ADR team", "v0003", "summary.mdx", "2026-12 price"])
    assert.equal(upwardReference(text), null, text);
  assert.deepEqual(codes(check("c.csv", "feature,basis\na,see ./0001-credits.md\n")), [
    "data-doc-upward-reference",
  ]);
  assert.deepEqual(codes(check("p.yaml", "free:\n  limits:\n    basis: ADR 0001\n")), [
    "data-doc-upward-reference",
  ]);
});

test("comparison canonicalizes numbers and compares every other scalar exactly", () => {
  assert.equal(canonicalScalar("10"), canonicalScalar(10));
  assert.equal(canonicalScalar("1e3"), canonicalScalar(1000));
  assert.notEqual(canonicalScalar("010"), canonicalScalar(10), "not a JSON number literal");
  assert.notEqual(canonicalScalar(" 10"), canonicalScalar(10), "surrounding space is kept");
  assert.equal(canonicalScalar("true"), JSON.stringify("true"), "a string stays a string");
  assert.equal(canonicalScalar(true), "true");
});

test("a table compares by key and reports mismatched, missing, extra and unprovided values", () => {
  const expected = csvRecords(loadDataDoc("c.csv", CREDITS).value);
  const match = compareTable(expected, [
    { feature: "summarize", credits: 3 },
    { feature: "translate", credits: "5" },
  ]);
  assert.equal(match.ok, true);
  assert.deepEqual(match.compared.columns, ["credits"]);
  assert.deepEqual(match.notProvided, ["unit", "basis"]);

  const keyed = compareTable(expected, { summarize: { credits: 3 }, translate: { credits: 5 } });
  assert.equal(keyed.ok, true, "an object keyed by the key column is accepted");

  const off = compareTable(expected, [
    { feature: "summarize", credits: 4 },
    { feature: "rewrite", credits: 1 },
  ]);
  assert.equal(off.ok, false);
  assert.deepEqual(
    off.mismatches.map((m) => [m.key, m.column]),
    [["summarize", "credits"]],
  );
  assert.deepEqual(off.missing, ["translate"]);
  assert.deepEqual(off.extra, ["rewrite"]);

  const nothing = compareTable(expected, [{ feature: "summarize" }, { feature: "translate" }]);
  assert.equal(nothing.ok, false, "a comparison that compared no value is not a match");
  assert.deepEqual(nothing.compared.columns, []);
});

test("nested data compares as a tree", () => {
  const expected = { free: { uploads: 5, regions: ["kr", "jp"] } };
  assert.equal(compareTree(expected, { free: { uploads: "5", regions: ["kr", "jp"] } }).ok, true);
  const diff = compareTree(expected, { free: { uploads: 6, regions: ["kr"] }, pro: {} });
  assert.deepEqual(
    diff.differences.map((d) => [d.path, d.kind]),
    [
      ["/free/uploads", "value"],
      ["/free/regions/1", "missing"],
      ["/pro", "extra"],
    ],
  );
});

test("the comparison script exits 0 on a match, 1 on a difference and 2 on bad input", () => {
  withTmp((dir) => {
    const expected = write(dir, "credits.csv", CREDITS);
    const actual = write(
      dir,
      "actual.json",
      JSON.stringify([
        { feature: "summarize", credits: 3 },
        { feature: "translate", credits: 5 },
      ]),
    );
    const run = (args, input) =>
      spawnSync(process.execPath, [COMPARE, ...args], { encoding: "utf8", input });
    const ok = run(["--expected", expected, "--actual", actual, "--json"]);
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(JSON.parse(ok.stdout).ok, true);
    const differs = run(
      ["--expected", expected, "--actual", "-", "--json"],
      '[{"feature":"summarize","credits":4},{"feature":"translate","credits":5}]',
    );
    assert.equal(differs.status, 1);
    assert.deepEqual(JSON.parse(differs.stdout).mismatches[0].key, "summarize");
    const csvActual = write(dir, "actual.csv", "feature,credits\nsummarize,3\ntranslate,5\n");
    assert.equal(run(["--expected", expected, "--actual", csvActual]).status, 0);
    assert.equal(run(["--expected", expected, "--actual", "-"], "{ nope").status, 2);
    assert.equal(run(["--expected", expected]).status, 2);
    assert.equal(run(["--expected", expected, "--actual", actual, "--key", "missing"]).status, 2);
  });
});

/** The clean lint fixture with a data document beside ADR 0001, linked from its contract. */
function seedWithData(
  dir,
  { link = "[기능별 크레딧 소비량](./credits.csv)", data = CREDITS } = {},
) {
  seedClean(dir);
  const adr = path.join(dir, "docs/adr/identity/login/0001-password-policy.md");
  const body = readFileSync(adr, "utf8").replace(
    "bcrypt, 최소 12자.",
    `bcrypt, 최소 12자. 기능별 차감량은 ${link}을 따른다.`,
  );
  write(dir, "docs/adr/identity/login/0001-password-policy.md", body);
  if (data !== null) write(dir, "docs/adr/identity/login/credits.csv", data);
}

test("the structure lint accepts a data document its folder's ADR links", () => {
  withTmp((dir) => {
    seedWithData(dir);
    const result = parseLint(dir);
    assert.equal(result.code, 0, JSON.stringify(result.errors));
    assert.deepEqual(
      [...rules(result.errors), ...rules(result.warnings)].filter((r) => r.startsWith("data-doc")),
      [],
    );
    // The index and seeded root documents are never data documents.
    write(dir, "docs/adr/notes.json", "{ nope");
    assert.equal(parseLint(dir).code, 0);
  });
});

test("the structure lint reports data document defects with their rule", () => {
  withTmp((dir) => {
    seedWithData(dir, { data: "feature,credits\nsummarize,\n" });
    assert.ok(rules(parseLint(dir).errors).includes("data-doc-empty-cell"));
  });
  withTmp((dir) => {
    seedWithData(dir, { data: "feature,basis\nsummarize,see ./0001-password-policy.md\n" });
    assert.ok(rules(parseLint(dir).errors).includes("data-doc-upward-reference"));
  });
});

test("a data document without an ADR link from its own folder has no owner", () => {
  withTmp((dir) => {
    seedWithData(dir, { link: "차감량표" });
    assert.ok(rules(parseLint(dir).errors).includes("data-doc-unowned"));
  });
  withTmp((dir) => {
    // A Related link is navigation, not the dependency declaration.
    seedWithData(dir, { link: "차감량표" });
    const adr = "docs/adr/identity/login/0001-password-policy.md";
    const body = readFileSync(path.join(dir, adr), "utf8").replace(
      "## Related\n",
      "## Related\n- [크레딧](./credits.csv)\n",
    );
    write(dir, adr, body);
    assert.ok(rules(parseLint(dir).errors).includes("data-doc-unowned"));
  });
  withTmp((dir) => {
    // A link from another folder does not make an owner.
    seedWithData(dir, { link: "차감량표" });
    write(dir, "docs/adr/billing/credits.csv", CREDITS);
    const errors = parseLint(dir).errors.filter((e) => e.rule === "data-doc-unowned");
    assert.deepEqual(errors.map((e) => e.where).sort(), [
      "docs/adr/billing/credits.csv",
      "docs/adr/identity/login/credits.csv",
    ]);
  });
});

test("a broken data link fails and a link into another context is reported", () => {
  withTmp((dir) => {
    seedWithData(dir, { link: "[차감량](./missing.csv)", data: null });
    assert.ok(rules(parseLint(dir).errors).includes("body-link-broken"));
  });
  withTmp((dir) => {
    seedWithData(dir);
    write(dir, "docs/adr/billing/credits.csv", CREDITS);
    const adr = "docs/adr/identity/login/0001-password-policy.md";
    const body = readFileSync(path.join(dir, adr), "utf8").replace(
      "## Consequences",
      "청구 기준은 [청구 단가](../../billing/credits.csv)를 따른다.\n\n## Consequences",
    );
    write(dir, adr, body);
    const result = parseLint(dir);
    assert.deepEqual(
      result.warnings.filter((w) => w.rule === "data-doc-cross-context-link").map((w) => w.where),
      [`${adr}:${body.split("\n").findIndex((l) => l.includes("청구 단가")) + 1}`],
    );
    // billing's data document still needs its own owner.
    assert.ok(rules(result.errors).includes("data-doc-unowned"));
  });
});

test("the paths that compare or review data name the shipped script and section", () => {
  const read = (rel) => readFileSync(path.join(PLUGIN_ROOT, rel), "utf8");
  for (const rel of [
    "references/implementation-evidence.md",
    "skills/adr-sync/references/reconciliation-boundary.md",
    "templates/adr/authoring-rules.md",
  ])
    assert.ok(read(rel).includes("adr-data-compare.mjs"), rel);
  assert.ok(
    read("references/business-context.md").includes("## Boundary review in document review"),
  );
  assert.ok(read("skills/adr-review/SKILL.md").includes('business-context.md` "Boundary review"'));
});
