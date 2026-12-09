// Eval runner cost controls that import the runner, which loads the installed
// Bedrock client: change reach, the confirmation model and the regression target.
import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../skills/catalog.mjs";
import { confirmModel, parseSkillsArgs, regressionModel, selectImpacted } from "../skills/run.mjs";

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

test("routine regression confirms a semantic failure once on Opus unless opted out", () => {
  const routine = parseSkillsArgs([]);
  assert.equal(routine["confirm-model"], confirmModel());
  assert.equal(confirmModel({ CLAUDE_CODE_USE_BEDROCK: "1" }), "us.anthropic.claude-opus-5-5");
  assert.equal(confirmModel({}), "opus");
  assert.equal(confirmModel({ ADR_EVAL_CONFIRM_MODEL: "x" }), "x");
  assert.equal(parseSkillsArgs(["--confirm-model", "none"])["confirm-model"], undefined);
  assert.equal(
    parseSkillsArgs(["--confirm-model", "us.anthropic.claude-opus-5-5"])["confirm-model"],
    "us.anthropic.claude-opus-5-5",
  );
  // A named target, a release check and fixed repeats have no default confirmation.
  assert.equal(parseSkillsArgs(["--model", "haiku"])["confirm-model"], undefined);
  assert.equal(parseSkillsArgs(["--release"])["confirm-model"], undefined);
  assert.equal(parseSkillsArgs(["--runs", "2"])["confirm-model"], undefined);
  // An explicit Bedrock target needs --model, so the bare `opus` default never follows it.
  const bedrock = ["--target-profile", "p", "--target-region", "us-east-1", "--model", "m"];
  assert.equal(parseSkillsArgs(bedrock)["confirm-model"], undefined);
  assert.equal(
    parseSkillsArgs(["--model", "opus", "--confirm-model", "opus"])["confirm-model"],
    undefined,
    "a target is not confirmed on itself",
  );
  assert.throws(
    () => parseSkillsArgs(["--confirm-model", "opus", "--runs", "2"]),
    /--confirm-model applies to --runs auto/,
  );
  assert.equal(parseSkillsArgs(["--no-defer"])["no-defer"], true);
});

test("routine regression names the current Sonnet where the sonnet alias would resolve to an older one", () => {
  assert.equal(regressionModel({}), "sonnet");
  assert.equal(regressionModel({ CLAUDE_CODE_USE_BEDROCK: "1" }), "us.anthropic.claude-sonnet-5-5");
  assert.equal(
    regressionModel({ CLAUDE_CODE_USE_BEDROCK: "1", ANTHROPIC_DEFAULT_SONNET_MODEL: "custom" }),
    "sonnet",
  );
  assert.equal(
    regressionModel({ CLAUDE_CODE_USE_BEDROCK: "1", ADR_EVAL_REGRESSION_MODEL: "opus" }),
    "opus",
  );
});

test("target effort is fixed and a case cannot wait beyond the request cap", async () => {
  const { AGENT_TIMEOUT_CAP_MS, caseTimeoutMs } = await import("../skills/run.mjs");
  const defaults = parseSkillsArgs([]);
  assert.equal(defaults.effort, "medium");
  assert.equal(defaults.timeout * 1000, AGENT_TIMEOUT_CAP_MS);
  assert.equal(parseSkillsArgs(["--effort", "low"]).effort, "low");
  assert.throws(() => parseSkillsArgs(["--effort", "extreme"]), /--effort must be one of/);
  assert.equal(caseTimeoutMs(defaults, { agentTimeoutMs: 900_000 }), AGENT_TIMEOUT_CAP_MS);
  assert.equal(caseTimeoutMs(defaults, {}), AGENT_TIMEOUT_CAP_MS);
  // An explicit longer run timeout stays the user's choice.
  assert.equal(caseTimeoutMs({ timeout: 300 }, { agentTimeoutMs: 900_000 }), 300_000);
});
