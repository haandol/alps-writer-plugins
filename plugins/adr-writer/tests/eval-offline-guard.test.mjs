// Live evaluations call real models and cost money. Under the test runner the eval
// invokers refuse a real model CLI, so a test that forgets to inject its target fails
// instead of spending money.
import { test } from "node:test";
import assert from "node:assert/strict";
import { liveModelBlocked, runAgentProcess } from "../evals/lib/agent-process.mjs";

test("the test runner disables live model CLIs", async () => {
  assert.equal(process.env.ADR_EVAL_OFFLINE, "1", "scripts/test-env.mjs sets the guard");
  for (const command of ["claude", "/usr/local/bin/claude", "claude -p --allowedTools ''", "codex"])
    assert.equal(liveModelBlocked(command), true, command);
  await assert.rejects(
    runAgentProcess("claude", ["--version"], { input: "" }),
    /live model calls are disabled under the test runner/,
  );
});

test("a stub target and an explicit live run are not blocked", async () => {
  assert.equal(liveModelBlocked(process.execPath), false);
  assert.equal(liveModelBlocked("claude", {}), false, "outside the test runner the CLI runs");
  const result = await runAgentProcess(process.execPath, ["-e", "process.stdout.write('stub')"], {
    input: "",
    timeoutMs: 10_000,
    stdoutLimit: 1024,
    stderrLimit: 1024,
  });
  assert.equal(result.stdout, "stub");
});
