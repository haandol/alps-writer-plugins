import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import implementation from "../evals/scenarios/impl-distinguishes-monitoring-from-required-metrics.mjs";
import { scenarioNamesForChangedPaths } from "../evals/impact-map.mjs";

test("the outcome probe uses shipping guidance, keeps judge obligations private and responds to guidance changes", () => {
  const guide = readFileSync(
    new URL("../references/outcome-evaluation.md", import.meta.url),
    "utf8",
  );
  const prompt = implementation.build();
  assert.ok(prompt.includes(guide));
  for (const obligation of implementation.obligations) assert.ok(!prompt.includes(obligation.text));
  const selected = scenarioNamesForChangedPaths(
    ["plugins/adr-writer/references/outcome-evaluation.md"],
    [implementation],
  );
  assert.ok(selected.has(implementation.name));
});
