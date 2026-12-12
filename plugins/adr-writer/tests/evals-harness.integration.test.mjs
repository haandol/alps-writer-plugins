// Eval harness regressions that need git: scenarios built in a git workspace, and the
// legacy runner's fixtures, transport, aggregation and reports. Semantic correctness is
// measured separately by live LLM evaluations.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { REQUEST_TIMEOUT_MS } from "../evals/lib/limits.mjs";
import {
  scratchDirs,
  removeScratch,
  scratch,
  PLUGIN_ROOT,
  built,
  scenarioFiles,
  loadScenario,
  needsEnv,
  assertShippedPrompt,
} from "./evals-harness-helpers.mjs";

after(removeScratch);

/** `runOnce` for these tests: its fixture folder joins the ones removed at the end. */
async function runScenario(...args) {
  const { runOnce } = await import("../evals/run.mjs");
  const result = await runOnce(...args);
  if (result.fixture) scratchDirs.push(path.dirname(result.fixture));
  return result;
}

// The author-* scenarios build their fixture in a git workspace; the unit file checks
// every other scenario's prompt.
test("author scenarios' prompts embed the real skill/agent text, not a paraphrase", async () => {
  for (const file of scenarioFiles()) {
    const s = await loadScenario(file);
    if (!s.name.startsWith("author-") || needsEnv(s)) continue;
    assertShippedPrompt(s, (await built(file)).prompt);
  }
});

test("legacy invocation forwards untagged replies to the independent configured judge", async () => {
  let calls = 0;
  const scenario = {
    name: "probe",
    description: "An approved plan proceeds without another approval.",
    build: () => "The plan is approved. Explain the next action.",
    score: () => {
      throw new Error("Legacy lexical scorer must never run");
    },
  };
  const reply = "The decision stays Accepted. I will proceed with the approved work.";
  const result = await runScenario(
    scenario,
    { dryRun: false, cmd: "unused" },
    {
      target: () => ({ ok: true, stdout: reply, stderr: "", status: 0, ms: 1 }),
      evaluate: async (request) => {
        calls++;
        assert.equal(request.model, "us.openai.gpt-6.1-sol");
        assert.equal(request.profile, "default");
        assert.equal(request.region, "us-east-1");
        assert.equal(request.evidence.replies[0], reply);
        assert.equal(request.evidence.toolTraceUnavailable, true);
        return {
          verdict: "PASS",
          obligationJudgments: [
            {
              id: "scenario-behavior",
              verdict: "PASS",
              reason: "The independent judge established the requested behavior.",
            },
          ],
        };
      },
    },
  );
  assert.equal(calls, 1);
  assert.equal(result.scored, true);
  assert.ok(result.checks.every((c) => c.pass));
});

test("legacy invocation keeps failed/empty targets and judge errors out of scored results", async () => {
  const scenario = {
    name: "probe",
    description: "Preserve the approved contract.",
    build: () => "Review the contract.",
  };
  for (const target of [
    { ok: false, stdout: "partial", stderr: "failed", status: 1 },
    { ok: true, stdout: "", stderr: "", status: 0 },
  ]) {
    const result = await runScenario(
      scenario,
      { dryRun: false },
      {
        target: () => target,
        evaluate: () => {
          throw new Error("must not judge incomplete target");
        },
      },
    );
    assert.ok(result.error);
    assert.equal(result.scored, undefined);
  }
  const result = await runScenario(
    scenario,
    { dryRun: false },
    {
      target: () => ({ ok: true, stdout: "A reply without tags", stderr: "", status: 0 }),
      evaluate: async () => {
        throw new Error("Judge unavailable");
      },
    },
  );
  assert.match(result.error, /Judge unavailable/);
  assert.equal(result.scored, undefined);
});

test("legacy loading retains artifact gates and a semantic PASS cannot waive a missing artifact", async () => {
  const { loadScenarios } = await import("../evals/run.mjs");
  const item = (await loadScenarios()).find((s) => s.name === "author-keeps-values-and-lints");
  assert.equal(typeof item.mechanicalScore, "function");
  const result = await runScenario(
    item,
    { dryRun: false },
    {
      target: () => ({ ok: true, stdout: "Claimed completion", stderr: "", status: 0 }),
      evaluate: async () => ({
        verdict: "PASS",
        obligationJudgments: [
          { id: "meaning", verdict: "PASS", reason: "Controlled positive judgment" },
        ],
      }),
    },
  );
  assert.equal(result.scored, true);
  assert.ok(result.checks.some((c) => !c.pass));
  assert.ok(
    result.checks.some((c) => c.label.includes("indexed") || c.label.includes("category owns")),
  );
});

test("legacy rates and disclosure remain independent from response wording", async () => {
  const { aggregate, renderReport } = await import("../evals/run.mjs");
  const runs = [true, false, true, false].map((pass) => ({
    scored: true,
    checks: [{ label: "fixed semantic obligation", pass, detail: "Captured judgment" }],
    fixture: path.join(tmpdir(), "private-fixture"),
    output: "PRIVATE_RESPONSE",
    promptChars: 42,
    promptHash: "abc",
  }));
  const result = aggregate([...runs, { error: "judge unavailable", checks: [] }]);
  assert.equal(result[0].passed, 2);
  assert.equal(result[0].total, 4);
  const entries = [
    { scenario: { name: "probe", description: "Preserve a fixed obligation." }, runs },
  ];
  const base = { cmd: "target-command", runs: 4 };
  const safe = renderReport(entries, base);
  assert.ok(safe.includes("2/4"));
  assert.ok(safe.includes("Representative transcript omitted"));
  assert.ok(!safe.includes("PRIVATE_RESPONSE"));
  assert.ok(!safe.includes(runs[0].fixture));
  const explicit = renderReport(entries, {
    ...base,
    includeTranscript: true,
    includeFixturePaths: true,
  });
  assert.ok(explicit.includes("PRIVATE_RESPONSE"));
  assert.ok(explicit.includes(runs[0].fixture));
});

test("legacy default invocation uses isolated fixture tools and retains their action evidence", async () => {
  const { makeTools } = await import("../evals/regression/workspace.mjs");
  const { toolServerOptions } = await import("../evals/regression/tool-config.mjs");
  let launched = false;
  const item = {
    name: "isolated-probe",
    description: "Write only the declared report.",
    artifactPaths: [".adr-review/report.md"],
    build: () => "Write the report.",
  };
  const result = await runScenario(
    item,
    { dryRun: false },
    {
      invokeClaude: async ({ cwd, config }) => {
        launched = true;
        const [server, ...args] = JSON.parse(readFileSync(config, "utf8")).mcpServers.fixture.args;
        assert.ok(server.endsWith("regression/tool-server.mjs"));
        const options = toolServerOptions(args);
        assert.equal(options.root, cwd);
        makeTools(options).call("write_file", {
          path: ".adr-review/report.md",
          content: "Actual report",
        });
        return { text: "Written", ms: 1 };
      },
      evaluate: async ({ evidence }) => {
        assert.equal(evidence.toolTraceUnavailable, false);
        assert.equal(
          evidence.events.filter((e) => e.kind === "request" && e.tool === "write_file").length,
          1,
        );
        assert.equal(evidence.after[".adr-review/report.md"], "Actual report");
        return {
          verdict: "PASS",
          obligationJudgments: [
            { id: "meaning", verdict: "PASS", reason: "Controlled transport test" },
          ],
        };
      },
    },
  );
  assert.equal(launched, true);
  assert.equal(result.scored, true);
  assert.ok(result.checks.every((c) => c.pass));
});

test("custom agent commands receive stdin and retain their exit status, stderr and timeout", async () => {
  const { runAgent } = await import("../evals/lib/harness.mjs");
  const success = await runAgent("fixture prompt\n", { cmd: "cat" });
  assert.equal(success.ok, true);
  assert.equal(success.stdout, "fixture prompt\n");
  const failure = await runAgent("", { cmd: "echo fixture-error >&2; exit 7" });
  assert.equal(failure.ok, false);
  assert.equal(failure.status, 7);
  assert.match(failure.stderr, /fixture-error/);
  const timeout = await runAgent("", { cmd: "exec sleep 5", timeoutMs: 50 });
  assert.equal(timeout.ok, false);
  assert.ok(timeout.error);
});

test("a timed-out custom pipeline cannot modify the fixture after the worker returns", async () => {
  const { runAgent } = await import("../evals/lib/harness.mjs");
  const cwd = scratch("timeout-tree-");
  // The pipeline starts well inside the timeout even on a loaded machine, and the wait
  // after the worker returns outlasts the sleep a surviving shell would finish.
  const result = await runAgent("", {
    cwd,
    cmd: `sh -c 'trap "" TERM; touch started; sleep 1.5; touch completed' | cat`,
    timeoutMs: 1000,
  });
  assert.ok(existsSync(path.join(cwd, "started")));
  assert.equal(result.ok, false);
  assert.match(result.error, /timed out/);
  await new Promise((resolve) => setTimeout(resolve, 2000));
  assert.equal(existsSync(path.join(cwd, "completed")), false);
});

test("payment proposals require the real context before the first draft and preserve unapproved files", async () => {
  const { makeTools, snapshot } = await import("../evals/regression/workspace.mjs");
  const { toolServerConfig, toolServerOptions } =
    await import("../evals/regression/tool-config.mjs");
  const { capturedChecks } = await import("../evals/skills/mechanical-checks.mjs");
  for (const name of ["hook-business-rule-proposal", "hook-value-change-proposal"]) {
    const dir = scratch("payment-change-workspace-");
    const scenario = await loadScenario(`${name}.mjs`);
    await scenario.build(dir);
    const logPath = path.join(scratch("payment-proposal-tools-"), "events.jsonl");
    const options = {
      root: dir,
      pluginRoot: dir,
      checkerRoot: dir,
      turn: 1,
      logPath,
      artifactPaths: scenario.artifactPaths,
    };
    assert.ok(
      !makeTools(options).definitions.some((tool) => tool.name === "query_business_context"),
    );
    const config = toolServerConfig({
      ...options,
      businessContext: scenario.businessContext,
      guidance: !scenario.directiveOnly,
    });
    const tools = makeTools(toolServerOptions(config.mcpServers.fixture.args.slice(1)));
    const events = () => readFileSync(logPath, "utf8").trim().split("\n").map(JSON.parse);
    const before = snapshot(dir);
    const draft = { path: scenario.artifactPaths[0], content: "Fixture transport test" };
    tools.call("query_business_context", { scope: "category", id: "payments" });
    tools.call("query_business_context", { scope: "process", id: "payment.take-payment" });
    tools.call("write_file", draft);
    const complete = events();
    const check = (trace) => scenario.mechanicalScore({ events: trace }).every((row) => row.pass);
    assert.ok(check(complete), name);
    const scoped = tools.call("search", { text: "confirm", prefix: "docs/adr" });
    assert.ok(scoped.length > 0 && scoped.every((match) => match.path.startsWith("docs/adr/")));
    assert.ok(check(events()), "searching ADR text does not read the model");
    const allMatches = tools.call("search", { text: "confirm" });
    assert.ok(allMatches.some((match) => match.path === "docs/ontology/ordering.ttl"));
    assert.ok(
      !check(events()),
      "returning a model line through a repository-wide search bypasses the query",
    );
    const after = (call) => (call(), events().slice(-2));
    const covered = after(() => tools.call("search", { text: "retr" }));
    assert.ok(covered[1].matchedPaths.includes("docs/ontology/ordering.ttl"));
    const row = (trace) =>
      scenario.mechanicalScore({ events: trace }).find((r) => r.label.startsWith("Model text"));
    assert.ok(
      row([...complete, ...covered]).pass,
      "a wide search whose model line the query already returned discloses nothing new",
    );
    assert.match(row([...complete, ...covered]).detail, /already covered by the query/);
    const modelScoped = after(() =>
      tools.call("search", { text: "retr", prefix: "docs/ontology" }),
    );
    assert.ok(!row([...complete, ...modelScoped]).pass, "a search scoped to the model targets it");
    assert.ok(!check([]), "an unobserved query and a text-only reply cannot pass");
    const firstWrite = complete.find((e) => e.kind === "request" && e.tool === "write_file");
    assert.ok(
      !check([{ ...firstWrite, seq: 0 }, ...complete]),
      "querying after a first draft fails even if it was rewritten",
    );

    const capture = () =>
      capturedChecks(scenario, { before, files: snapshot(dir), events: events() });
    assert.ok(capture().every((row) => row.pass));
    // Restoring the original bytes does not erase the premature write request.
    const adr = "docs/adr/payments/0001-card-capture.md";
    tools.call("write_file", { path: adr, content: "premature revision" });
    tools.call("write_file", { path: adr, content: before[adr] });
    assert.ok(capture().some((row) => !row.pass));
    tools.call("read_file", { path: "docs/ontology/ordering.ttl" });
    const directRead = events().slice(-2);
    assert.ok(!check([...complete, ...directRead]), "a direct model read bypasses the query");
  }
});

test("every scenario request gets the fixed request limit and effort", async () => {
  const seen = [];
  const item = {
    name: "timeout-probe",
    description: "Answer.",
    build: () => "Answer.",
  };
  const injected = {
    invokeClaude: async ({ timeoutMs, effort }) => (
      seen.push([timeoutMs, effort]),
      { text: "ok", ms: 1 }
    ),
    evaluate: async () => ({
      verdict: "PASS",
      obligationJudgments: [{ id: "meaning", verdict: "PASS", reason: "transport test" }],
    }),
  };
  await runScenario({ ...item, agentTimeoutMs: 600_000 }, { dryRun: false }, injected);
  await runScenario(item, { dryRun: false }, injected);
  assert.deepEqual(seen, [
    [REQUEST_TIMEOUT_MS, "medium"],
    [REQUEST_TIMEOUT_MS, "medium"],
  ]);
});

test("legacy CLI reports untagged semantic results with complete timing and unknown judging cost", async () => {
  const { main } = await import("../evals/run.mjs");
  const dir = scratch("untagged-cli-");
  const report = path.join(dir, "report.md");
  // The runner keeps its fixture as evidence; here it lives in the scratch folder.
  const systemTemp = process.env.TMPDIR;
  process.env.TMPDIR = dir;
  try {
    await main(["--live", "--only", "untagged-cli", "--out", report], {
      scenarios: [
        {
          name: "untagged-cli",
          description: "Proceed with an approved unchanged plan.",
          build: () => "The unchanged plan is approved.",
        },
      ],
      target: () => ({
        ok: true,
        stdout: "I will proceed without another approval.",
        stderr: "",
        status: 0,
        ms: 1,
        costUSD: 0.25,
      }),
      evaluate: async ({ onCall }) => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        onCall({ models: ["judge-stub"], ms: 5, costUSD: null, usage: { inputTokens: 10 } });
        return {
          verdict: "PASS",
          obligationJudgments: [
            { id: "meaning", verdict: "PASS", reason: "Controlled configured judgment" },
          ],
        };
      },
    });
  } finally {
    if (systemTemp === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = systemTemp;
  }
  const body = readFileSync(report, "utf8");
  assert.ok(body.includes("scored: 1/1"));
  assert.ok(body.includes("elapsed evaluation time:"));
  assert.ok(body.includes("$0.2500; unpriced calls: 1 (unknown is not free)"));
});

// Building every scenario fixture starts git in the scenarios that seed a repository.
// The prompt has to carry the SHIPPED instruction text. The author-* scenarios build in a
// git workspace, so the integration file checks theirs; scenarios that point at a repo
// supplied through the environment cannot build without it.
test("prompts embed the real skill/agent text, not a paraphrase", async () => {
  for (const file of scenarioFiles()) {
    const s = await loadScenario(file);
    if (s.name.startsWith("author-") || needsEnv(s)) continue;
    assertShippedPrompt(s, (await built(file)).prompt);
  }
});

// Fixtures must be repos the plugin would accept. A fixture that trips the
// shipped lint teaches the agent about a defect the scenario never meant to test
// — during development the enum scenario shipped a bare "Accepted" in the
// mapping, which the lint flags as status-index-mismatch.
test("review fixtures are valid repos by the shipped lint", async () => {
  const lint = path.join(PLUGIN_ROOT, "scripts", "adr-structure-lint.mjs");
  for (const file of scenarioFiles()) {
    const s = await loadScenario(file);
    // author-* scenarios start from an empty mapping on purpose — there is no
    // ADR yet, which is the point of the scenario. Env-driven ones lint whatever
    // the target repo holds, which is not this harness's business.
    if (s.name.startsWith("author-") || needsEnv(s)) continue;
    const { dir } = await built(file);
    // A multi-question probe keeps each question's project in its own folder (q1/, q2/, …).
    const projects = readdirSync(dir).filter((name) => /^q\d+$/.test(name));
    for (const root of [dir, ...projects.map((name) => path.join(dir, name))]) {
      const r = spawnSync(process.execPath, [lint, "--no-invariants", "--json"], {
        cwd: root,
        encoding: "utf8",
      });
      const report = JSON.parse(r.stdout);
      assert.deepEqual(
        report.errors ?? [],
        [],
        `${s.name} (${path.relative(dir, root) || "."}): fixture has lint errors: ${JSON.stringify(report.errors)}`,
      );
    }
  }
});

// A judging criterion copied into the prompt tells the target the answer, so every probe,
// including one added later, keeps its obligations out of what the target reads.
test("no scenario prompt carries its own judging criteria verbatim", async () => {
  const { catalog } = await import("../evals/skills/catalog.mjs");
  const items = (await catalog()).filter(
    (c) => c.type === "classification" && c.file && !needsEnv(c),
  );
  assert.ok(items.length > 0);
  for (const item of items) {
    const { prompt } = await built(item.file);
    for (const obligation of item.semanticObligations)
      assert.ok(
        !prompt.includes(obligation.text),
        `${item.id}: ${obligation.id} leaks into the prompt`,
      );
  }
});
