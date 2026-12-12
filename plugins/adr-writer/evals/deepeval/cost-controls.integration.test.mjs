// Eval runner cost controls that import the runner, which loads the installed
// Bedrock client: change reach and the regression target.
import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../skills/catalog.mjs";
import {
  parseSkillsArgs,
  REGRESSION_MODEL,
  regressionModel,
  selectImpacted,
} from "../skills/run.mjs";

test("change selection follows what each case loads; broad rules only widen it", async () => {
  const all = await catalog();
  const ids = (cases) => cases.map((c) => c.id).sort();
  const of = (test) => ids(all.filter(test));
  const evals = (file) => `plugins/adr-writer/evals/${file}`;
  // Harness code no case's prompt, fixture or scoring loads selects nothing in either view.
  for (const file of [
    "lib/evaluation-cache.mjs",
    "lib/run-pool.mjs",
    "lib/limits.mjs",
    "lib/judge-defaults.mjs",
    "lib/agent-process.mjs",
    "skills/run.mjs",
    "skills/report.mjs",
    "skills/evidence-selection.mjs",
    "deepeval/engine.mjs",
    "regression/claude.mjs",
    "regression/judge.mjs",
    "impact-map.mjs",
  ])
    assert.deepEqual(selectImpacted(all, [evals(file)]), [], file);
  // A shared module the case sources import reaches exactly its importers.
  assert.deepEqual(
    ids(selectImpacted(all, [evals("lib/harness.mjs")])),
    ids(selectImpacted(all, [evals("lib/harness.mjs")], { wide: false })),
  );
  assert.ok(selectImpacted(all, [evals("lib/harness.mjs")]).every((c) => c.type !== "routing"));
  // A case module reaches the cases it defines, not the other modules' cases.
  const module = "skills/business-change-cases.mjs";
  assert.deepEqual(
    ids(selectImpacted(all, [evals(module)])),
    of((c) => c.module === module),
  );
  // Report guidance reaches its cases; execution runs that might read it are broad.
  const reports = selectImpacted(all, ["shared/report-writer/SKILL.md"], { wide: false });
  assert.deepEqual(
    ids(reports),
    of((c) => c.skill === "report-writer"),
  );
  assert.deepEqual(
    ids(selectImpacted(all, ["shared/report-writer/SKILL.md"])),
    of((c) => c.skill === "report-writer" || c.type === "execution"),
  );
  // So is a rule template an execution run might read; the cache records what it read.
  const template = "plugins/adr-writer/templates/adr/authoring-rules.md";
  assert.ok(selectImpacted(all, [template], { wide: false }).every((c) => c.type !== "execution"));
  assert.ok(
    of((c) => c.type === "execution").every((id) =>
      ids(selectImpacted(all, [template])).includes(id),
    ),
  );
  // The fixture tools are a behaviour input of every tool-using case.
  assert.equal(
    selectImpacted(all, [evals("regression/tool-server.mjs")], { wide: false }).length,
    all.length,
  );
});

test("routine regression targets Opus unless a model is named; a release check reuses nothing", () => {
  const routine = parseSkillsArgs([]);
  assert.equal(routine.model, REGRESSION_MODEL);
  assert.equal(routine.model, regressionModel());
  assert.notEqual(routine["no-reuse"], true, "routine regression reuses current evidence");
  assert.equal(parseSkillsArgs(["--model", "haiku"]).model, "haiku");
  // A release check runs the user's default model fresh.
  const release = parseSkillsArgs(["--release"]);
  assert.equal(release.model, undefined);
  assert.equal(release["no-reuse"], true);
  // Fixed repeats keep the client default unless --model names one.
  assert.equal(parseSkillsArgs(["--runs", "2"]).model, undefined);
  assert.throws(
    () => parseSkillsArgs(["--confirm-model", "opus"]),
    /Unknown option --confirm-model/,
  );
  assert.equal(parseSkillsArgs(["--no-defer"])["no-defer"], true);
});

test("routine regression names the current Opus where the opus alias would resolve to an older one", () => {
  assert.equal(regressionModel({}), "opus");
  assert.equal(regressionModel({ CLAUDE_CODE_USE_BEDROCK: "1" }), "us.anthropic.claude-opus-5-5");
  assert.equal(
    regressionModel({ CLAUDE_CODE_USE_BEDROCK: "1", ANTHROPIC_DEFAULT_OPUS_MODEL: "custom" }),
    "opus",
  );
  assert.equal(
    regressionModel({ CLAUDE_CODE_USE_BEDROCK: "1", ADR_EVAL_REGRESSION_MODEL: "sonnet" }),
    "sonnet",
  );
});

test("target effort is fixed and every request gets the same limit", async () => {
  const { REQUEST_TIMEOUT_MS } = await import("../skills/run.mjs");
  const defaults = parseSkillsArgs([]);
  assert.equal(defaults.effort, "medium");
  assert.equal(defaults.timeout * 1000, REQUEST_TIMEOUT_MS);
  assert.equal(parseSkillsArgs(["--effort", "low"]).effort, "low");
  assert.throws(() => parseSkillsArgs(["--effort", "extreme"]), /--effort must be one of/);
  assert.equal(parseSkillsArgs(["--timeout", "60"]).timeout, 60);
});
