// The routine regression path: `evals/run.mjs --live --changed` lets the result
// cache, not the path table, decide what calls a model. Stub targets and judges only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { main } from "../run.mjs";
import { catalog } from "../skills/catalog.mjs";
import { REGRESSION_MODEL } from "../skills/run.mjs";
import { defaultCacheDir, openCache } from "../lib/evaluation-cache.mjs";

const response = "It stays Accepted. The approved work continues without another approval.";

test("a changed-file regression reuses current evidence, runs on the regression model and skips harness edits", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "eval-changed-reuse-"));
  try {
    const item = (await catalog()).find((c) => c.id === "impl-high-load-keeps-progress");
    const cache = openCache(path.join(root, "cache"));
    const calls = { target: 0, judge: 0, models: [] };
    let outputs = 0;
    const run = (changedPaths) =>
      main(["--live", "--changed", "HEAD", "--out", path.join(root, `run-${++outputs}`)], {
        skills: {
          cases: [item],
          cache,
          isNew: () => false,
          clientVersion: "client-test",
          changedPaths,
          probes: [],
          target: async (request) => {
            calls.target++;
            calls.models.push(request.model);
            return { text: response, models: ["target-stub"], costUSD: 0.5 };
          },
          judge: async () => {
            calls.judge++;
            return {
              models: ["judge-stub"],
              costUSD: 0,
              structured: {
                score: 1,
                reason: "Controlled pass.",
                obligations: item.semanticObligations.map(({ id }) => ({
                  id,
                  verdict: "PASS",
                  reason: "Controlled pass.",
                  evidence: [{ source: "reply:1", quote: response }],
                })),
              },
            };
          },
        },
      });
    const own = [`plugins/adr-writer/evals/scenarios/${item.file}`];

    const first = await run(own);
    assert.deepEqual(calls, { target: 1, judge: 1, models: [REGRESSION_MODEL] });
    assert.equal(first.report.runtime.requestedModel, REGRESSION_MODEL);

    const second = await run(own);
    assert.equal(calls.target, 1, "current evidence is reused without a target call");
    assert.equal(calls.judge, 1, "and without a judge call");
    assert.deepEqual(
      second.report.runs.map((r) => r.origin),
      ["reused"],
    );

    const harness = await run(["plugins/adr-writer/evals/impact-map.mjs"]);
    assert.equal(harness.status, 0);
    assert.equal(harness.report, undefined, "a harness-only change selects no case");
    assert.equal(calls.target, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a custom agent command cannot stand in for the cache-aware regression", () => {
  const result = spawnSync(
    process.execPath,
    [path.resolve(import.meta.dirname, "../run.mjs"), "--live", "--changed", "HEAD"],
    { encoding: "utf8", env: { ...process.env, ADR_EVAL_CMD: "cat" } },
  );
  assert.equal(result.status, 2);
  assert.match(result.stderr, /reproduce one scenario with --only <name> --cmd/);
});

test("--confirm-model without a value is a usage error, not the default confirmation", () => {
  // --list calls no model whichever way the argument is read.
  for (const args of [
    ["--list", "--confirm-model"],
    ["--confirm-model", "--list"],
  ]) {
    const result = spawnSync(
      process.execPath,
      [path.resolve(import.meta.dirname, "../run.mjs"), ...args],
      {
        encoding: "utf8",
        env: { ...process.env, ADR_EVAL_OFFLINE: "1" },
      },
    );
    assert.equal(result.status, 2, args.join(" "));
    assert.match(result.stderr, /--confirm-model requires a value/);
  }
});

// A linked worktree's results are content-keyed like the main checkout's, so the
// default cache is the main checkout's and a new worktree starts with its evidence.
test("every worktree of a repository shares the main checkout's result cache", () => {
  const root = mkdtempSync(path.join(tmpdir(), "eval-cache-worktree-"));
  const git = (cwd, ...args) => {
    const result = spawnSync("git", args, { cwd, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
  };
  try {
    const main = path.join(root, "main");
    mkdirSync(main);
    git(main, "init", "-q");
    git(
      main,
      "-c",
      "user.name=t",
      "-c",
      "user.email=t@example.invalid",
      "commit",
      "--allow-empty",
      "-qm",
      "init",
    );
    git(main, "worktree", "add", "-q", path.join(root, "linked"));
    const expected = path.join(main, ".codex/evals/cache");
    assert.equal(defaultCacheDir(main), expected);
    assert.equal(defaultCacheDir(path.join(root, "linked")), expected);
    const outside = path.join(root, "outside");
    mkdirSync(outside);
    assert.equal(
      defaultCacheDir(outside),
      path.join(outside, ".codex/evals/cache"),
      "outside Git the folder itself holds the cache",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
