import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderHtml, validateReport } from "../skills/report-writer/scripts/render-report.mjs";
import { withTmp, write } from "./helpers.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.join(HERE, "../skills/report-writer");
const RENDER = path.join(SKILL, "scripts/render-report.mjs");
const EXAMPLE = path.join(SKILL, "references/examples/report-with-quiz.json");

const withSource = (source) => {
  const doc = JSON.parse(readFileSync(EXAMPLE, "utf8"));
  doc.sections[0].evidence[0].source = source;
  return doc;
};

test("a local evidence source that does not exist next to the delivered report is reported", () => {
  withTmp((dir) => {
    write(dir, "reports/test-result.txt", "PASS\n");
    write(dir, "reports/notes/a b.md", "notes\n");
    const base = path.join(dir, "reports");
    const warned = (source) =>
      validateReport(withSource(source), { requireQuiz: true, baseDir: base }).unresolvedSources;
    assert.deepEqual(warned("test-result.txt"), []);
    assert.deepEqual(warned("test-result.txt#L1"), []);
    assert.deepEqual(warned("notes/a%20b.md"), []);
    assert.deepEqual(warned(path.join(base, "test-result.txt")), []);
    assert.deepEqual(warned("https://example.com/missing"), []);
    assert.equal(warned("../missing/result.txt").length, 1);
    // Without the delivered location nothing is resolved, as before.
    assert.equal(
      validateReport(withSource("missing.txt"), { requireQuiz: true }).unresolvedSources,
      undefined,
    );
  });
});

test("the renderer resolves evidence from the --out directory and leaves the page unchanged", () => {
  withTmp((dir) => {
    const doc = withSource("missing.txt");
    const input = write(dir, "work/report.json", JSON.stringify(doc));
    write(dir, "work/missing.txt", "only next to the input\n");
    const out = path.join(dir, "out/report.html");
    write(dir, "out/.keep", "");
    const result = spawnSync(process.execPath, [RENDER, input, "--out", out], {
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
    const summary = JSON.parse(result.stdout);
    assert.equal(summary.unresolvedSources.length, 1);
    assert.match(summary.unresolvedSources[0], /R1: evidence source "missing\.txt" does not exist/);
    assert.deepEqual(summary.warnings, []);
    // The diagnostic is for the author; the page is the same as the API renders.
    assert.equal(readFileSync(out, "utf8"), renderHtml(doc));
  });
});
