// Eval runner cost controls that import the runner, which loads the installed
// Bedrock client: change reach, the confirmation model and the regression target.
import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../skills/catalog.mjs";
import { parseSkillsArgs, regressionModel, selectImpacted } from "../skills/run.mjs";

test("the narrow view keeps what a change reaches by name and drops wide shared-file rules", async () => {
  const all = await catalog();
  const byType = (cases, type) => cases.filter((c) => c.type === type).length;
  const reports = selectImpacted(all, ["shared/report-writer/SKILL.md"], { wide: false });
  assert.ok(reports.length < all.length);
  assert.ok(reports.every((c) => c.skill === "report-writer" || c.type === "execution"));
  assert.equal(byType(reports, "execution"), byType(all, "execution"));
  // The wide view still selects every case; reusable evidence keeps that free.
  assert.equal(selectImpacted(all, ["shared/report-writer/SKILL.md"]).length, all.length);
  const harness = "plugins/adr-writer/evals/lib/harness.mjs";
  assert.equal(selectImpacted(all, [harness]).length, all.length);
  assert.ok(selectImpacted(all, [harness], { wide: false }).length < all.length);
  // The fixture tools are a behaviour input of every tool-using case.
  const tools = "plugins/adr-writer/evals/regression/tool-server.mjs";
  assert.equal(selectImpacted(all, [tools], { wide: false }).length, all.length);
});

test("the confirmation model applies to automatic regression only", () => {
  assert.equal(
    parseSkillsArgs(["--confirm-model", "us.anthropic.claude-opus-5-5"])["confirm-model"],
    "us.anthropic.claude-opus-5-5",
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
