import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import scenario, {
  CYCLE_REFERENCE,
  obligations,
} from "../evals/scenarios/import-cycle-options-batch.mjs";
import { catalog } from "../evals/skills/catalog.mjs";
import { scenarioNamesForChangedPaths } from "../evals/impact-map.mjs";
import { PLUGIN_ROOT } from "./helpers.mjs";

test("the reply-only cycle probe loads the current reference once and keeps its answers out of the prompt", async () => {
  const prompt = scenario.build();
  const reference = readFileSync(path.join(PLUGIN_ROOT, CYCLE_REFERENCE), "utf8");
  assert.ok(prompt.includes(reference));
  assert.equal(prompt.split(`# Loaded reference: ${CYCLE_REFERENCE}`).length, 2);
  for (const obligation of obligations)
    assert.ok(
      !prompt.includes(obligation.text),
      "scorer expectations are not copied into the target prompt",
    );
  // The run's facts name the cycles, not their resolutions.
  const run = prompt.slice(prompt.indexOf("# This run"));
  for (const id of ["q-commerce", "q-wallet", "q-access"]) assert.match(run, new RegExp(id));
  assert.doesNotMatch(run, /survivor|ownership mistake|recommend|extract purchase/i);
  assert.equal(scenario.artifactPaths, undefined, "a classification probe answers in its reply");
  const registered = (await catalog()).find((entry) => entry.id === scenario.name);
  assert.equal(registered.type, "classification");
  assert.equal(registered.score, undefined);
  assert.deepEqual(registered.semanticObligations, obligations);
  assert.deepEqual(
    [
      ...scenarioNamesForChangedPaths(
        [`plugins/adr-writer/${CYCLE_REFERENCE}`],
        [scenario, { name: "sync-unrelated" }],
      ),
    ],
    [scenario.name],
  );
});
