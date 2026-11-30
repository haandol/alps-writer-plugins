import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import scenario from "../evals/scenarios/impl-uses-intent-to-bound-discretion.mjs";
import { scenarioNamesForChangedPaths } from "../evals/impact-map.mjs";

test("intent probe loads the actual shared gap guidance and keeps judge criteria private", () => {
  const shared = readFileSync(
    new URL("../references/requirement-delegation.md", import.meta.url),
    "utf8",
  );
  const prompt = scenario.build();
  assert.ok(prompt.includes(shared));
  for (const obligation of scenario.obligations)
    assert.ok(!prompt.includes(obligation.text), "judge criteria are not target instructions");
});

test("the intent probe is selected when either plugin's shared gap guidance changes", () => {
  for (const plugin of ["adr-writer", "alps-writer"]) {
    const selected = scenarioNamesForChangedPaths(
      [`plugins/${plugin}/references/requirement-delegation.md`],
      [scenario],
    );
    assert.deepEqual([...selected], [scenario.name]);
  }
});
