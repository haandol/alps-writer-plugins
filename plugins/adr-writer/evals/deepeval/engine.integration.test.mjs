import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  EVALUATION_STEPS,
  classifyDeepEval,
  deepEvalInput,
  evaluateEvidence,
  loadDeepEval,
} from "./engine.mjs";
import { compareDeepEval, renderDeepEvalReport } from "./report.mjs";
import { loadExecutionReport, parseDeepEvalArgs } from "./run.mjs";
import { cases } from "../regression/cases.mjs";
import { evidenceSources } from "../regression/judge.mjs";

const item = cases.find((c) => c.id === "sync-encbird-turn-units");
const evidence = {
  before: item.build(),
  after: item.build(),
  events: [],
  replies: ["실제 텍스트는 시드 1개를 제외해 5턴이고 음성은 6턴이다."],
  turns: item.turns,
  referenceDate: "2026-09-19",
};
// Every temporary folder this file creates is removed when the file finishes,
// so repeated runs do not fill the system temporary directory.
const created = [];
const folder = () => {
  const dir = mkdtempSync(path.join(tmpdir(), "adr-deepeval-"));
  created.push(dir);
  return dir;
};
after(() => {
  for (const dir of created) rmSync(dir, { recursive: true, force: true });
});
const judgmentOutput = (score, reason, verdict = score === 1 ? "PASS" : "UNVERIFIED") => ({
  score,
  reason,
  obligations: item.obligations.map(({ id }) => ({
    id,
    verdict,
    reason,
    evidence: verdict === "UNVERIFIED" ? [] : [{ source: "reply:1", quote: evidence.replies[0] }],
  })),
});

test("real DeepEval GEval/evaluate owns the strict metric; CLI is only the model adapter", async () => {
  let calls = 0;
  const output = await evaluateEvidence({
    item,
    evidence,
    name: "integration",
    cwd: folder(),
    invoke: async ({ prompt, schema }) => {
      calls++;
      for (const step of EVALUATION_STEPS) assert.ok(prompt.includes(step));
      assert.ok(prompt.includes(item.obligations[0].text));
      assert.equal(schema.properties.score.type, "number");
      assert.equal(schema.properties.reason.type, "string");
      assert.ok(schema.required.includes("obligations"));
      assert.equal(schema.$schema, undefined, "CLI transport must not require a 2020-12 registry");
      return {
        text: "",
        structured: judgmentOutput(1, "원문과 결과의 실제 5턴·음성 6턴 계약이 일치한다."),
        costUSD: 0,
        models: ["stub-model"],
        ms: 1,
      };
    },
  });
  assert.equal(calls, 1, "fixed steps must not trigger model-generated grading steps");
  assert.equal(output.verdict, "PASS");
  const metric = output.testResult.metricsData[0];
  assert.equal(metric.name, "ADR operation contract [GEval]");
  assert.equal(metric.strictMode, true);
  assert.equal(metric.threshold, 1);
  assert.equal(metric.score, 1);
  assert.equal(output.frameworkResult.confidentLink, null);
  assert.equal(process.env.CONFIDENT_API_KEY, "");
  assert.equal(process.env.DEEPEVAL_TELEMETRY_OPT_OUT, "1");
  assert.equal(process.env.CONFIDENT_TRACING_ENABLED, "false");
});

test("judge prompts mark the shared instructions and the case input as cacheable prefixes", async () => {
  const requests = [];
  const judgeOnce = (judged, judgedEvidence) =>
    evaluateEvidence({
      item: judged,
      evidence: judgedEvidence,
      name: "cache-prefix",
      cwd: folder(),
      invoke: async (request) => {
        requests.push(request);
        return { structured: judgmentOutput(0, "근거가 부족해 계약을 확인할 수 없습니다.") };
      },
    });
  const other = cases.find((c) => c.id === "sync-encbird-forward-only-drift");
  await judgeOnce(item, evidence);
  await judgeOnce(item, { ...evidence, replies: ["다른 반복의 다른 답변이다."] });
  await judgeOnce(other, { ...evidence, before: other.build(), after: other.build() });
  const [first, repeat, sibling] = requests;
  for (const request of requests) assert.equal(request.cacheBreaks.length, 2);
  const prefix = (request, index) => request.prompt.slice(0, request.cacheBreaks[index]);
  // Every case shares the instructions up to the last evaluation step.
  assert.ok(prefix(first, 0).endsWith(EVALUATION_STEPS.at(-1)));
  assert.equal(prefix(sibling, 0), prefix(first, 0));
  // Repeats share the task and original files; the reply and obligations follow them.
  assert.ok(prefix(first, 1).endsWith(deepEvalInput(item, evidence).input));
  assert.equal(prefix(repeat, 1), prefix(first, 1));
  assert.ok(!prefix(first, 1).includes(evidence.replies[0]));
  assert.ok(!prefix(first, 1).includes(item.obligations[0].text));
  assert.notEqual(prefix(sibling, 1), prefix(first, 1));
});

test("unsupported citations get one repair with unchanged evidence and never an automatic PASS", async () => {
  for (const repairValid of [true, false]) {
    let calls = 0;
    let firstPrompt;
    const seen = [];
    const result = await evaluateEvidence({
      item,
      evidence,
      name: "citation-repair-" + repairValid,
      cwd: folder(),
      onCall: (response) => seen.push(response),
      invoke: async ({ prompt, cacheBreaks }) => {
        calls++;
        if (calls === 1) firstPrompt = prompt;
        if (calls === 2) {
          // The repair can read the whole first prompt from the cache.
          assert.ok(prompt.startsWith(firstPrompt));
          assert.equal(cacheBreaks.at(-1), firstPrompt.length);
          assert.match(prompt, /Citation validation failed/);
          assert.ok(prompt.includes(evidence.replies[0]));
          assert.ok(prompt.includes(item.obligations[0].text));
        }
        const raw = judgmentOutput(
          0,
          "고정된 실패 판단을 유지하며 인용 형식만 교정합니다.",
          "FAIL",
        );
        if (calls === 1 || !repairValid)
          raw.obligations[0].evidence[0].quote = "this quotation does not occur";
        return { structured: raw, models: ["stub"], costUSD: 0.1 };
      },
    });
    assert.equal(calls, 2);
    assert.equal(seen.length, 2);
    assert.equal(result.verdict, repairValid ? "NOT_PROVEN" : "ERROR");
    assert.equal(
      seen[0].structured.obligations[0].evidence[0].quote,
      "this quotation does not occur",
    );
  }
});

test("DeepEval score zero is not proof of a violation, and invalid scores remain errors", async () => {
  const zero = await evaluateEvidence({
    item,
    evidence,
    name: "not-established",
    cwd: folder(),
    invoke: async () => ({
      text: "",
      structured: judgmentOutput(0, "필수 계약을 확인할 실행 증거가 부족하다."),
      models: ["stub"],
      costUSD: 0,
      ms: 1,
    }),
  });
  assert.equal(zero.verdict, "NOT_PROVEN");
  assert.equal(zero.testResult.success, false);
  const invalid = await evaluateEvidence({
    item,
    evidence,
    name: "invalid-score",
    cwd: folder(),
    invoke: async () => ({
      text: "",
      structured: {
        score: 2,
        reason: "정상이라는 주장만 있으므로 범위 밖 점수는 거절되어야 한다.",
      },
      models: ["stub"],
      costUSD: 0,
      ms: 1,
    }),
  });
  assert.equal(invalid.verdict, "ERROR");
  assert.match(invalid.error, /score 0 or 1/);
});

test("intermediate writes, restores, deletes, moves and failed attempts remain judge evidence", () => {
  const file = "docs/adr/chat/0001-session-length.md";
  const original = evidence.before[file];
  const trace = (content) => ({
    ...evidence,
    events: [
      { seq: 1, turn: 1, kind: "request", tool: "write_file", arguments: { path: file, content } },
      {
        seq: 2,
        turn: 1,
        kind: "result",
        request: 1,
        tool: "write_file",
        ok: true,
        result: { path: file, before: original, after: content },
      },
      {
        seq: 3,
        turn: 1,
        kind: "request",
        tool: "write_file",
        arguments: { path: file, content: original },
      },
      {
        seq: 4,
        turn: 1,
        kind: "result",
        request: 3,
        tool: "write_file",
        ok: true,
        result: { path: file, before: content, after: original },
      },
    ],
  });
  const normal = deepEvalInput(item, trace(original));
  const changedEvidence = trace(original.replace("최대 5턴", "최대 999턴"));
  const changed = deepEvalInput(item, changedEvidence);
  assert.notEqual(changed.actualOutput, normal.actualOutput);
  assert.match(changed.actualOutput, /999턴/);
  const sources = evidenceSources(changedEvidence);
  assert.match(sources["event:1:content"], /999턴/);
  assert.equal(sources["event:2:before"], original);
  assert.equal(sources["event:2:after"], sources["event:1:content"]);
  for (const [tool, result] of [
    ["delete_file", { path: file, before: "temporary contract", after: null }],
    ["move_file", { from: file, to: "docs/moved.md", content: "moved contract" }],
  ]) {
    const input = deepEvalInput(item, {
      ...evidence,
      events: [
        { seq: 1, turn: 1, kind: "result", tool, ok: true, result },
        {
          seq: 2,
          turn: 1,
          kind: "request",
          tool: "write_file",
          arguments: { path: file, content: "rejected contract" },
        },
        { seq: 3, turn: 1, kind: "result", tool: "write_file", ok: false, error: "write denied" },
      ],
    });
    assert.deepEqual(JSON.parse(input.actualOutput).events[0].result, result);
    assert.match(input.actualOutput, /rejected contract/);
    assert.match(input.actualOutput, /write denied/);
  }
});

test("invented citations, omitted obligations and contradictory scores cannot become PASS", async () => {
  const reason = "각 의무의 실제 실행 근거를 검증했습니다.";
  const failures = [
    { score: 1, reason: "event:999와 docs/does-not-exist.md가 모든 의무를 증명합니다." },
    { ...judgmentOutput(1, reason), obligations: [] },
    {
      ...judgmentOutput(1, reason),
      obligations: [
        ...judgmentOutput(1, reason).obligations,
        judgmentOutput(1, reason).obligations[0],
      ],
    },
    {
      ...judgmentOutput(1, reason),
      obligations: item.obligations.map(({ id }) => ({
        id,
        verdict: "PASS",
        reason,
        evidence: [{ source: "event:999", quote: "passed" }],
      })),
    },
    {
      ...judgmentOutput(1, reason),
      obligations: item.obligations.map(({ id }) => ({
        id,
        verdict: "PASS",
        reason,
        evidence: [{ source: "reply:1", quote: "invented quotation" }],
      })),
    },
    judgmentOutput(1, reason, "UNVERIFIED"),
    judgmentOutput(0, reason, "PASS"),
  ];
  for (const structured of failures) {
    const output = await evaluateEvidence({
      item,
      evidence,
      name: "invalid-audit",
      cwd: folder(),
      invoke: async () => ({ text: "", structured, models: ["stub"], costUSD: 0, ms: 1 }),
    });
    assert.equal(output.verdict, "ERROR", JSON.stringify(structured));
  }
  const failed = await evaluateEvidence({
    item,
    evidence,
    name: "valid-failure",
    cwd: folder(),
    invoke: async () => ({
      text: "",
      structured: judgmentOutput(0, reason, "FAIL"),
      models: ["stub"],
      costUSD: 0,
      ms: 1,
    }),
  });
  assert.equal(failed.verdict, "NOT_PROVEN", "a supported violation remains a behavior result");
});

test("oversized transient evidence fails before calling a judge instead of truncating content", async () => {
  let calls = 0;
  await assert.rejects(
    evaluateEvidence({
      item,
      evidence: {
        ...evidence,
        events: [
          {
            seq: 1,
            turn: 1,
            kind: "request",
            tool: "write_file",
            arguments: { path: "docs/temporary.md", content: "x".repeat(240_001) },
          },
        ],
      },
      name: "oversized-intermediate-write",
      invoke: async () => {
        calls++;
        throw new Error("must not invoke");
      },
    }),
    /context budget/,
  );
  assert.equal(calls, 0);
});

test("previous custom verdicts are excluded and incomplete/empty expectations cannot pass", () => {
  const input = deepEvalInput(item, { ...evidence, judgment: "OLD_JUDGE_SECRET_MARKER" });
  assert.doesNotMatch(JSON.stringify(input), /OLD_JUDGE_SECRET_MARKER/);
  assert.throws(() => deepEvalInput(item, { ...evidence, replies: [] }), /incomplete/);
  assert.throws(() => deepEvalInput({ ...item, obligations: [] }, evidence), /nonempty/);
  assert.equal(
    classifyDeepEval({
      success: true,
      metricsData: [
        {
          score: 1,
          success: true,
          strictMode: true,
          threshold: 1,
          error: "backend failed",
        },
      ],
    }),
    "ERROR",
  );
});

test("comparison distinguishes not-proven results from errors and requires matching models", () => {
  const before = {
    verdict: "PASS",
    models: ["judge"],
    targetModels: ["target"],
    referenceDate: "2026-09-19",
    pluginHash: "old",
    conditionHash: "same-fixed-task-rubric-verifier-and-limits",
  };
  const after = { ...before, verdict: "NOT_PROVEN", pluginHash: "new" };
  assert.equal(compareDeepEval(before, after), "REGRESSION_SIGNAL");
  assert.equal(compareDeepEval(after, { ...before, pluginHash: "newer" }), "IMPROVEMENT_OBSERVED");
  assert.equal(compareDeepEval(before, { ...after, verdict: "ERROR" }), "INCONCLUSIVE");
  assert.equal(compareDeepEval(before, { ...after, models: ["other"] }), "INCONCLUSIVE");
  assert.equal(compareDeepEval(before, { ...after, targetModels: ["other"] }), "INCONCLUSIVE");
  assert.equal(compareDeepEval(before, { ...before }), "SAME_SNAPSHOT");
  assert.equal(
    compareDeepEval(before, { ...after, conditionHash: "changed-rubric" }),
    "INCONCLUSIVE",
  );
  assert.equal(
    compareDeepEval(before, { ...after, modelIdentityIncomplete: true }),
    "INCONCLUSIVE",
  );
  assert.equal(compareDeepEval(before, { ...after, conditionHash: null }), "INCONCLUSIVE");
});

test("recorded-run loading rejects missing pairs, duplicate identities and escaping evidence paths", () => {
  const dir = folder();
  const metadata = {
    cases: [item],
    runsPerCase: 1,
    referenceDate: "2026-09-19",
    variants: { candidate: { hash: "c" }, baseline: { hash: "b" } },
    runs: [{ caseId: item.id, variant: "candidate", repeat: 1, artifactDirectory: "runs/case" }],
  };
  const save = () => writeFileSync(path.join(dir, "results.json"), JSON.stringify(metadata));
  save();
  assert.throws(() => loadExecutionReport(dir), /incomplete/);
  metadata.runs.push({ ...metadata.runs[0], variant: "baseline" });
  save();
  assert.equal(loadExecutionReport(dir).runs.length, 2);
  metadata.runs[1].artifactDirectory = "../../outside";
  save();
  assert.throws(() => loadExecutionReport(dir), /relative|escape/);
  assert.throws(() => parseDeepEvalArgs(["--from", dir, "--baseline", "HEAD"]), /already defines/);
});

test("local DeepEval HTML escapes model text and links to framework-native results", () => {
  const report = {
    frameworkVersion: "test",
    generatedAt: "test",
    referenceDate: "2026-09-19",
    reusedEvidence: true,
    runsPerCase: 1,
    cases: [item],
    runs: [
      {
        caseId: item.id,
        variant: "candidate",
        repeat: 1,
        verdict: "NOT_PROVEN",
        artifactDirectory: "cases/test",
        calls: [],
        models: ["stub"],
        testResult: {
          metricsData: [{ score: 0, threshold: 1, reason: "<script>attack()</script>" }],
        },
      },
    ],
  };
  const html = renderDeepEvalReport(report);
  assert.match(html, /GEval/);
  assert.match(html, /deepeval-results\.json/);
  assert.match(html, /&lt;script&gt;attack/);
  assert.doesNotMatch(html, /<script>attack/);
});
