// An eval request should finish in about a minute on the routine model. A case that
// needs longer is the wrong size: shrink it into a focused probe or remove it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../evals/skills/catalog.mjs";
import { AGENT_TIMEOUT_CAP_MS } from "../evals/lib/limits.mjs";

test("no eval case extends its request beyond the cap", async () => {
  const over = (await catalog()).filter((c) => (c.agentTimeoutMs ?? 0) > AGENT_TIMEOUT_CAP_MS);
  assert.deepEqual(
    over.map((c) => `${c.id}: ${c.agentTimeoutMs}`),
    [],
  );
});
