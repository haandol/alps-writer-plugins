// Every eval request gets the same limit (lib/limits.mjs). A case that needs longer is
// the wrong size: shrink it into a focused probe or remove it, rather than giving it
// its own limit, which no runner reads.
import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../evals/skills/catalog.mjs";

test("no eval case sets its own request limit", async () => {
  const own = (await catalog()).filter((c) => "agentTimeoutMs" in c);
  assert.deepEqual(
    own.map((c) => c.id),
    [],
  );
});
