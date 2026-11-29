import { test } from "node:test";
import assert from "node:assert/strict";
import { regressionModel } from "../evals/skills/run.mjs";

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
