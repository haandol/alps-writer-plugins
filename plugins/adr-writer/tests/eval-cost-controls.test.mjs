// Cost controls of the skill eval runner: narrow change reach, judge token accounting
// and the confirmation-model option.
import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../evals/skills/catalog.mjs";
import { judgeUsage } from "../evals/skills/metrics.mjs";
import { parseSkillsArgs, selectImpacted } from "../evals/skills/run.mjs";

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
  const unpriced = judgeUsage(runs, undefined);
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
