import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  candidateGaps,
  checkCandidates,
  readCurrentModel,
} from "../scripts/ontology-candidates.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const fixture = () =>
  JSON.parse(readFileSync(path.join(HERE, "fixtures/candidates-order.json"), "utf8"));

function withEmptyModel(run) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "ontology-gaps-"));
  try {
    run(readCurrentModel(path.join(dir, "docs/ontology")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("a complete candidate graph has no gaps", () => {
  withEmptyModel((current) => {
    const doc = fixture();
    assert.deepEqual(checkCandidates(doc, current).errors, []);
    assert.deepEqual(candidateGaps(doc, current), []);
  });
});

test("candidate gaps name the required facts the save would refuse", () => {
  withEmptyModel((current) => {
    const doc = fixture();
    doc.criteria = [];
    for (const step of doc.steps) delete step.performers;
    doc.rules[0].constrains = doc.rules[0].constrains.slice(0, 1);
    // The candidate file itself is still usable: references and types resolve.
    assert.deepEqual(checkCandidates(doc, current).errors, []);
    const gaps = candidateGaps(doc, current);
    assert.ok(
      gaps.some((g) =>
        /^ordering\.place-order: .*no observation criterion \[ontology-membership\]$/.test(g),
      ),
      gaps.join("\n"),
    );
    assert.equal(
      gaps.filter((g) => g.includes("has no performing actor")).length,
      doc.steps.length,
    );
    assert.ok(
      gaps.some(
        (g) =>
          g.startsWith("ordering.confirm-only-paid-orders:") && g.endsWith("[ontology-rule-reach]"),
      ),
    );
    // Only confirmed candidates enter a save draft, so its gaps follow the confirmations.
    assert.ok(candidateGaps(doc, current, { confirmedOnly: true }).length <= gaps.length);
  });
});
