// The target CLI receives the fixed effort, and no case may wait longer than the
// runner's cap: an eval request should finish in about a minute on the routine model.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { invokeClaude } from "../evals/regression/claude.mjs";

test("the target CLI is started with the requested effort", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "eval-effort-"));
  try {
    const executable = path.join(dir, "stub-claude");
    writeFileSync(
      executable,
      '#!/usr/bin/env bun\nprocess.stdin.resume();process.stdin.on("end",()=>console.log(JSON.stringify({result:JSON.stringify(process.argv.slice(2))})));\n',
    );
    chmodSync(executable, 0o755);
    const withEffort = await invokeClaude({ prompt: "p", cwd: dir, executable, effort: "medium" });
    const args = JSON.parse(withEffort.text);
    assert.equal(args[args.indexOf("--effort") + 1], "medium");
    const without = JSON.parse((await invokeClaude({ prompt: "p", cwd: dir, executable })).text);
    assert.ok(!without.includes("--effort"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
