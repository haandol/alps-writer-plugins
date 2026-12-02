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

test("Opus requests get proportionally longer; other named models keep the cap", async () => {
  const { requestTimeoutMs } = await import("../evals/lib/limits.mjs");
  assert.equal(requestTimeoutMs(120_000, "us.anthropic.claude-opus-5-5"), 300_000);
  assert.equal(requestTimeoutMs(120_000, "opus"), 300_000);
  assert.equal(requestTimeoutMs(120_000, "us.anthropic.claude-sonnet-5-5"), 120_000);
  assert.equal(requestTimeoutMs(120_000, "sonnet"), 120_000);
  // An unnamed target runs the client's configured default, which may be Opus.
  for (const unnamed of [undefined, null, "", "default"])
    assert.equal(requestTimeoutMs(120_000, unnamed), 300_000, String(unnamed));
});
