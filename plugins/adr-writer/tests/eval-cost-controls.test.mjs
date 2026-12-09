// Judge token accounting of the skill eval runner (dependency-free).
import { test } from "node:test";
import assert from "node:assert/strict";
import { judgeUsage, stageTokens, summarize } from "../evals/skills/metrics.mjs";

const judgeCall = (usage) => ({ stage: "judge", models: ["us.openai.gpt-6.1-sol"], usage });

test("judge tokens are totalled and priced only from an explicit rate", () => {
  const runs = [
    {
      calls: [
        { stage: "target", usage: { output_tokens: 999 }, costUSD: 0.1 },
        judgeCall({ inputTokens: 2, outputTokens: 400, cacheWriteInputTokens: 28_000 }),
      ],
    },
    { calls: [judgeCall({ inputTokens: 8, outputTokens: 100, cacheReadInputTokens: 1_000 })] },
  ];
  // null, not undefined: undefined falls back to ADR_EVAL_JUDGE_PRICE from the environment.
  const unpriced = judgeUsage(runs, null);
  assert.deepEqual(unpriced, {
    calls: 2,
    input: 10,
    output: 500,
    cacheWrite: 28_000,
    cacheRead: 1_000,
    total: 29_510,
    estimatedUSD: null,
  });
  const priced = judgeUsage(runs, "1,10,2,0.5");
  assert.equal(priced.estimatedUSD, (10 * 1 + 500 * 10 + 28_000 * 2 + 1_000 * 0.5) / 1_000_000);
  assert.equal(judgeUsage(runs, "1,2").estimatedUSD, null, "an incomplete rate is not a price");
});

test("target cache reads and writes are totalled from Claude usage fields", () => {
  const target = (usage) => ({ stage: "target", usage });
  const runs = [
    {
      calls: [
        target({ input_tokens: 4, cache_creation_input_tokens: 7_000, output_tokens: 900 }),
        judgeCall({ inputTokens: 2, cacheReadInputTokens: 5_000 }),
      ],
    },
    { calls: [target({ input_tokens: 4, cache_read_input_tokens: 7_000, output_tokens: 800 })] },
  ];
  assert.deepEqual(stageTokens(runs, "target"), {
    calls: 2,
    input: 8,
    output: 1_700,
    cacheWrite: 7_000,
    cacheRead: 7_000,
    total: 15_708,
  });
  assert.equal(summarize(runs).target.cacheRead, 7_000);
  assert.equal(summarize(runs).judge.cacheRead, 5_000);
});
