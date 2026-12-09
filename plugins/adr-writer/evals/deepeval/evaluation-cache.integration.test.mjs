import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { main } from "../skills/run.mjs";
import { catalog } from "../skills/catalog.mjs";
import { openCache } from "../lib/evaluation-cache.mjs";

const response = "It stays Accepted. The approved work continues without another approval.";
const judgeReply = (item, pass) => ({
  models: ["judge-stub"],
  costUSD: 0,
  structured: {
    score: pass ? 1 : 0,
    reason: pass ? "Controlled pass." : "Controlled failure.",
    obligations: item.semanticObligations.map(({ id }) => ({
      id,
      verdict: pass ? "PASS" : "FAIL",
      reason: pass ? "Controlled pass." : "Controlled failure.",
      evidence: [{ source: "reply:1", quote: response }],
    })),
  },
});

async function harness() {
  const root = mkdtempSync(path.join(tmpdir(), "eval-cache-"));
  const item = (await catalog()).find((c) => c.id === "impl-high-load-keeps-progress");
  const cache = openCache(path.join(root, "cache"));
  let outputs = 0;
  const calls = { target: 0, judge: 0 };
  const run = (
    args,
    { cases = [item], pass = true, isNew = () => false, fail = false, cost = 0.5 } = {},
  ) =>
    main(["--live", "--out", path.join(root, `run-${++outputs}`), ...args], {
      cases,
      cache,
      isNew,
      clientVersion: "client-test",
      target: async () => {
        calls.target++;
        if (fail) throw new Error("provider unavailable");
        return { text: response, models: ["target-stub"], costUSD: cost };
      },
      judge: async () => {
        calls.judge++;
        return judgeReply(cases[0], typeof pass === "function" ? pass() : pass);
      },
    });
  return { root, item, cache, calls, run };
}

test("an unchanged passing case is reused without target or judge calls, and the report says so", async () => {
  const { root, calls, run } = await harness();
  try {
    const first = await run([]);
    assert.deepEqual(
      first.report.runs.map((r) => [r.verdict, r.origin]),
      [["PASS", undefined]],
    );
    assert.deepEqual(calls, { target: 1, judge: 1 });

    const second = await run([]);
    assert.deepEqual(calls, { target: 1, judge: 1 }, "reuse must not call any model");
    const [reused] = second.report.runs;
    assert.equal(reused.verdict, "PASS");
    assert.equal(reused.origin, "reused");
    assert.deepEqual(reused.calls, [], "earlier spend is not reported as new cost");
    assert.equal(reused.reusedFrom.costUSD, 0.5);
    assert.equal(reused.reusedFrom.clientVersion, "client-test");
    assert.ok(reused.reusedFrom.behaviour && reused.reusedFrom.scoring, "fingerprints are cited");
    assert.ok(reused.checks.length);
    const { readFileSync } = await import("node:fs");
    const html = readFileSync(second.html, "utf8");
    assert.ok(
      html.includes("재사용한 사례 1개(impl-high-load-keeps-progress)"),
      "the report names reused cases apart from executed ones",
    );
    assert.ok(html.includes("새로 실행한 사례 0개(없음)"));

    await run(["--no-reuse"]);
    assert.deepEqual(calls, { target: 2, judge: 2 }, "--no-reuse executes again");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a scoring-only change rejudges stored evidence without calling the target", async () => {
  const { root, item, calls, run } = await harness();
  try {
    await run([]);
    const reworded = {
      ...item,
      semanticObligations: item.semanticObligations.map((o, i) =>
        i ? o : { ...o, text: `${o.text} (reworded)` },
      ),
    };
    const second = await run([], { cases: [reworded] });
    assert.deepEqual(calls, { target: 1, judge: 2 });
    const [rejudged] = second.report.runs;
    assert.equal(rejudged.origin, "rejudged");
    assert.equal(rejudged.verdict, "PASS");
    assert.ok(rejudged.calls.every((call) => call.stage === "judge"));

    // The rejudged result is now current evidence for the reworded case.
    const third = await run([], { cases: [reworded] });
    assert.deepEqual(calls, { target: 1, judge: 2 });
    assert.equal(third.report.runs[0].origin, "reused");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a changed fixture is executed again rather than reused", async () => {
  const { root, item, calls, run } = await harness();
  try {
    await run([]);
    const changed = {
      ...item,
      async build(dir) {
        const prompt = await item.build(dir);
        const { writeFileSync } = await import("node:fs");
        writeFileSync(path.join(dir, "notes.md"), "One more fixture file.\n");
        return prompt;
      },
    };
    const second = await run([], { cases: [changed] });
    assert.deepEqual(calls, { target: 2, judge: 2 });
    assert.equal(second.report.runs[0].origin, undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("automatic repeats: one run on pass, two for a new case, up to three after a failure without confirmation", async () => {
  const { root, calls, run } = await harness();
  try {
    const fresh = await run([], { isNew: () => true });
    assert.equal(fresh.report.runs.length, 2, "a new case runs twice");
    assert.equal(fresh.report.repeatPolicy, "auto");

    const failing = await run(["--no-reuse", "--confirm-model", "none"], { pass: false });
    assert.deepEqual(
      failing.report.runs.map((r) => r.verdict),
      ["NOT_PROVEN", "NOT_PROVEN", "NOT_PROVEN"],
      "a failed regression adds runs to measure its rate",
    );
    assert.equal(calls.target, 5);

    // Every cached sample with identical fingerprints stays in the sample, the
    // earlier passes and the later failures alike, so neither is hidden.
    const replay = await run(["--confirm-model", "none"]);
    assert.equal(calls.target, 5, "the failing sample is reused, not re-executed");
    assert.deepEqual(
      replay.report.runs.map((r) => [r.verdict, r.origin]),
      [
        ["NOT_PROVEN", "reused"],
        ["NOT_PROVEN", "reused"],
        ["NOT_PROVEN", "reused"],
        ["PASS", "reused"],
        ["PASS", "reused"],
      ],
    );

    const reproduction = await run(["--runs", "2"]);
    assert.equal(reproduction.report.repeatPolicy, "fixed");
    assert.equal(calls.target, 7, "--runs N executes N fresh repeats");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("injected targets never touch the shared cache unless one is supplied", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "eval-cache-default-"));
  try {
    const item = (await catalog()).find((c) => c.id === "impl-high-load-keeps-progress");
    let targets = 0;
    const options = {
      cases: [item],
      isNew: () => false,
      target: async () => {
        targets++;
        return { text: response, models: ["target-stub"] };
      },
      judge: async () => judgeReply(item, true),
    };
    await main(["--live", "--out", path.join(root, "a")], options);
    await main(["--live", "--out", path.join(root, "b")], options);
    assert.equal(targets, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a run error escalates to three runs and an unusable cache entry is executed, not reported", async () => {
  const { root, cache, item, calls, run } = await harness();
  try {
    const failed = await run([], { fail: true });
    assert.deepEqual(
      failed.report.runs.map((r) => r.verdict),
      ["ERROR", "ERROR", "ERROR"],
    );
    assert.equal(calls.target, 3);

    await run([]);
    const [entry] = cache.entries(item.id);
    const { rmSync: remove } = await import("node:fs");
    remove(path.join(cache.root, item.id, entry.id, "artifacts"), { recursive: true });
    const recovered = await run([]);
    assert.equal(calls.target, 5, "the broken entry is a cache miss");
    assert.equal(recovered.report.runs[0].origin, undefined);
    assert.equal(recovered.report.runs[0].verdict, "PASS");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("unknown cost stays unknown on reuse and preparation shows the plan without model calls", async () => {
  const { root, calls, run } = await harness();
  try {
    await run([], { cost: null });
    const second = await run([]);
    assert.equal(second.report.runs[0].reusedFrom.costUSD, null);
    assert.equal(second.report.runs[0].reusedFrom.unpricedCalls, 1, "the target reported no cost");
    const before = { ...calls };
    const { main: skills } = await import("../skills/run.mjs");
    const lines = [];
    const write = process.stdout.write;
    process.stdout.write = (chunk) => (lines.push(String(chunk)), true);
    try {
      await skills(["--prepare", "--out", path.join(root, "prepare")], {
        cases: [await caseOf()],
        cache: (await import("../lib/evaluation-cache.mjs")).openCache(path.join(root, "cache")),
        isNew: () => false,
        clientVersion: "client-test",
      });
    } finally {
      process.stdout.write = write;
    }
    assert.deepEqual(calls, before, "preparation calls no model");
    assert.ok(lines.some((line) => /Evidence plan: execute 0; rejudge 0; reuse 1/.test(line)));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

async function caseOf() {
  return (await catalog()).find((c) => c.id === "impl-high-load-keeps-progress");
}

test("routing selections are reused only while the shown catalog is unchanged", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "eval-cache-routing-"));
  try {
    const { routingCases } = await import("../skills/catalog.mjs");
    const typo = routingCases.find((c) => c.id === "routing-typo");
    const cache = openCache(path.join(root, "cache"));
    let targets = 0;
    const options = {
      cases: [typo],
      cache,
      isNew: () => false,
      clientVersion: "client-test",
      target: async () => {
        targets++;
        return { structured: { selected: [] }, text: "{}", models: ["stub"], costUSD: 0 };
      },
    };
    await main(["--live", "--suite", "routing", "--out", path.join(root, "a")], options);
    const second = await main(
      ["--live", "--suite", "routing", "--out", path.join(root, "b")],
      options,
    );
    assert.equal(targets, 1);
    assert.equal(second.report.runs[0].origin, "reused");
    const changed = await main(["--live", "--suite", "routing", "--out", path.join(root, "c")], {
      ...options,
      cases: [{ ...typo, prompt: `${typo.prompt} 지금 바로.` }],
    });
    assert.equal(targets, 2, "a changed request is a changed prompt");
    assert.equal(changed.report.runs[0].origin, undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("an execution case whose obligations alone changed is rejudged with the same checks, without the target", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "eval-cache-execution-"));
  try {
    const { cases } = await import("../regression/cases.mjs");
    const source = cases.find((c) => c.id === "rollup-encbird-reject-wrong-plan");
    const item = { ...source, type: "execution", group: source.skill };
    const cache = openCache(path.join(root, "cache"));
    let targets = 0;
    const options = (overrides = {}) => ({
      cases: [item],
      cache,
      isNew: () => false,
      evaluate: async () => ({ verdict: "PASS", frameworkResult: { testResults: [] } }),
      target: async () => {
        targets++;
        return { text: "No official documents changed.", models: ["local-stub"], costUSD: 0 };
      },
      ...overrides,
    });
    const first = await main(
      ["--live", "--suite", "execution", "--out", path.join(root, "a")],
      options(),
    );
    const calls = targets;
    assert.ok(calls > 0);
    const reworded = {
      ...item,
      obligations: item.obligations.map((o, i) => (i ? o : { ...o, text: `${o.text} (reworded)` })),
    };
    const second = await main(
      ["--live", "--suite", "execution", "--out", path.join(root, "b")],
      options({ cases: [reworded] }),
    );
    assert.equal(targets, calls, "a rejudge never calls the target");
    const [run] = second.report.runs;
    assert.equal(run.origin, "rejudged");
    const outcomes = (r) => r.checks.map(({ label, pass }) => [label, pass]);
    assert.deepEqual(outcomes(run), outcomes(first.report.runs[0]));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a different model or client reuses content-identical evidence and the report names the original", async () => {
  const { root, item, cache } = await harness();
  try {
    let targets = 0;
    const run = (out, model, clientVersion) =>
      main(["--live", "--out", path.join(root, out), ...(model ? ["--model", model] : [])], {
        cases: [item],
        cache,
        isNew: () => false,
        clientVersion,
        target: async () => {
          targets++;
          return { text: response, models: ["model-a"], costUSD: 0.1 };
        },
        judge: async () => judgeReply(item, true),
      });
    await run("a", null, "client-a");
    const second = await run("b", "model-b", "client-b");
    assert.equal(targets, 1, "model and client are recorded, not reuse keys");
    const [reused] = second.report.runs;
    assert.equal(reused.origin, "reused");
    assert.deepEqual(reused.targetModels, ["model-a"]);
    const { readFileSync } = await import("node:fs");
    assert.ok(readFileSync(second.html, "utf8").includes("model-a / client-a"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("change selection adds carried and stale cases beyond the impact map and records the omitted rest", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "eval-cache-changed-"));
  try {
    const all = await catalog();
    const carrier = all.find((c) => c.id === "impl-high-load-keeps-progress");
    const other = all.find((c) => c.id === "impl-provability");
    const unrelated = all.find((c) => c.id === "review-provability");
    const marker = "A sentence that only the carrier case embeds in its prompt.";
    const carrying = {
      ...carrier,
      async build(dir) {
        return `${await carrier.build(dir)}\n${marker}`;
      },
    };
    const result = await main(["--live", "--changed", "HEAD", "--out", path.join(root, "a")], {
      cases: [carrying, other, unrelated],
      cache: openCache(path.join(root, "cache")),
      isNew: () => false,
      changedPaths: ["plugins/adr-writer/references/nothing-maps-here.md"],
      probes: [
        {
          file: "plugins/adr-writer/references/nothing-maps-here.md",
          lines: [marker],
          blocks: [],
          mention: null,
        },
      ],
      target: async () => ({ text: response, models: ["target-stub"], costUSD: 0 }),
      judge: async () => judgeReply(carrier, true),
    });
    assert.deepEqual(Object.keys(result.report.selection.beyondImpactMap), [carrier.id]);
    assert.match(result.report.selection.beyondImpactMap[carrier.id], /^carries /);
    assert.deepEqual(result.report.selection.omitted.sort(), [other.id, unrelated.id].sort());
    assert.deepEqual(
      result.report.runs.map((r) => r.caseId),
      [carrier.id],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a rejudge keeps the original entry, sends no earlier verdict to the judge, and covers every stored run", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "eval-cache-rejudge-all-"));
  try {
    const item = (await catalog()).find((c) => c.id === "impl-high-load-keeps-progress");
    const cache = openCache(path.join(root, "cache"));
    const verdicts = [false, false, true];
    let targets = 0;
    let judged = 0;
    const prompts = [];
    const run = (out, cases, judge) =>
      main(["--live", "--confirm-model", "none", "--out", path.join(root, out)], {
        cases,
        cache,
        isNew: () => false,
        target: async () => {
          targets++;
          return { text: response, models: ["target-stub"], costUSD: 0 };
        },
        judge,
      });
    await run("a", [item], async () => judgeReply(item, verdicts[judged++] ?? true));
    assert.equal(targets, 3, "a failure escalated to three runs");
    const before = cache.entries(item.id).map((e) => JSON.stringify(e));
    const reworded = {
      ...item,
      semanticObligations: item.semanticObligations.map((o, i) =>
        i ? o : { ...o, text: `${o.text} (reworded)` },
      ),
    };
    const second = await run("b", [reworded], async ({ prompt }) => {
      prompts.push(prompt);
      return judgeReply(reworded, true);
    });
    assert.equal(targets, 3, "the rejudge calls no target");
    assert.deepEqual(
      second.report.runs.map((r) => r.origin),
      ["rejudged", "rejudged", "rejudged"],
      "every stored run with this behaviour is rejudged, the earlier failures included",
    );
    assert.ok(prompts.every((prompt) => !prompt.includes("Controlled failure.")));
    const after = cache.entries(item.id);
    assert.equal(after.length, 6, "rejudged results are stored as separate entries");
    for (const entry of before) assert.ok(after.some((e) => JSON.stringify(e) === entry));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("--confirm asks for two runs and listing a change calls no model", async () => {
  const { root, calls, run } = await harness();
  try {
    await run([]);
    const confirmed = await run(["--confirm"]);
    assert.deepEqual(
      confirmed.report.runs.map((r) => r.origin),
      ["reused", undefined],
      "one cached pass is reused and one confirming run executes",
    );
    assert.equal(calls.target, 2);
    const noCall = async () => {
      throw new Error("listing must not call a model");
    };
    await main(["--list", "--changed", "HEAD"], {
      cases: [await caseOf()],
      cache: null,
      target: noCall,
      judge: noCall,
      changedPaths: [],
      probes: [],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a scenario cannot raise the target limit beyond the request cap", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "eval-timeout-"));
  try {
    const item = (await catalog()).find((c) => c.id === "impl-high-load-keeps-progress");
    const limits = [];
    const routine = ["--model", "sonnet"];
    for (const [out, extra] of [
      ["a", routine],
      ["b", [...routine, "--timeout", "300"]],
      ["c", []],
    ])
      await main(["--live", "--runs", "1", ...extra, "--out", path.join(root, out)], {
        cases: [{ ...item, agentTimeoutMs: 600_000 }],
        cache: null,
        target: async ({ timeoutMs, model }) => {
          limits.push([model ?? null, timeoutMs]);
          return { text: response, models: ["target-stub"] };
        },
        judge: async () => judgeReply(item, true),
      });
    // A named routine model keeps the cap; an unnamed target may be the client's default Opus.
    assert.deepEqual(limits, [
      ["sonnet", 120_000],
      ["sonnet", 300_000],
      [null, 300_000],
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a fixture inside this repository's work tree never sees the outer repository", async () => {
  const { spawnSync } = await import("node:child_process");
  const { readFileSync } = await import("node:fs");
  const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../../..");
  // `.codex/` is ignored and absent from a fresh checkout such as CI.
  const { mkdirSync } = await import("node:fs");
  mkdirSync(path.join(repo, ".codex"), { recursive: true });
  const out = mkdtempSync(path.join(repo, ".codex", "git-isolation-"));
  try {
    const item = (await catalog()).find((c) => c.id === "impl-high-load-keeps-progress");
    const probe = {
      ...item,
      async build(dir) {
        const git = spawnSync("git", ["rev-parse", "--is-inside-work-tree"], {
          cwd: dir,
          encoding: "utf8",
        });
        return `${await item.build(dir)}\nGIT_PROBE=${git.status === 0 ? "inside" : "outside"}`;
      },
    };
    const before = process.env.GIT_CEILING_DIRECTORIES;
    const result = await main(["--prepare", "--runs", "1", "--out", path.join(out, "run")], {
      cases: [probe],
      cache: null,
    });
    const input = JSON.parse(
      readFileSync(path.join(result.output, result.report.runs[0].artifactDirectory, "input.json")),
    );
    assert.match(input.prompt, /GIT_PROBE=outside/);
    assert.equal(process.env.GIT_CEILING_DIRECTORIES, before, "the ceiling is restored");
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("a confirmation model checks a routine failure once, and errors still repeat on the routine model", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "eval-confirm-"));
  const item = (await catalog()).find((c) => c.id === "impl-high-load-keeps-progress");
  const models = [];
  let fail = false;
  let outputs = 0;
  const run = (args) =>
    main(["--live", "--no-reuse", "--out", path.join(root, `run-${++outputs}`), ...args], {
      cases: [item],
      isNew: () => false,
      clientVersion: "client-test",
      target: async ({ model }) => {
        models.push(model);
        if (fail) throw new Error("provider unavailable");
        return { text: response, models: [model ?? "default"], costUSD: 0.1 };
      },
      // The routine model fails; the confirmation model passes.
      judge: async () => judgeReply(item, models.at(-1) === "opus-stub"),
    });
  try {
    const confirmed = await run(["--model", "sonnet-stub", "--confirm-model", "opus-stub"]);
    assert.deepEqual(models, ["sonnet-stub", "opus-stub"], "one confirmation, no routine repeats");
    assert.deepEqual(
      confirmed.report.runs.map((r) => [r.verdict, r.confirmation ?? null]),
      [
        ["NOT_PROVEN", null],
        ["PASS", "opus-stub"],
      ],
    );
    models.length = 0;
    fail = true;
    const errored = await run(["--model", "sonnet-stub", "--confirm-model", "opus-stub"]);
    assert.deepEqual(models, ["sonnet-stub", "sonnet-stub", "sonnet-stub"]);
    assert.ok(errored.report.runs.every((r) => r.verdict === "ERROR" && !r.confirmation));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("routine regression confirms a semantic failure once on Opus and passes the case on its pass", async () => {
  const { CONFIRM_MODEL, REGRESSION_MODEL } = await import("../skills/run.mjs");
  const { readFileSync } = await import("node:fs");
  const root = mkdtempSync(path.join(tmpdir(), "eval-confirm-default-"));
  const item = (await catalog()).find((c) => c.id === "impl-high-load-keeps-progress");
  const cache = openCache(path.join(root, "cache"));
  const models = [];
  let confirmationPasses = true;
  let outputs = 0;
  const run = (args = []) =>
    main(["--live", "--out", path.join(root, `run-${++outputs}`), ...args], {
      cases: [item],
      cache,
      isNew: () => false,
      clientVersion: "client-test",
      target: async ({ model }) => {
        models.push(model);
        return { text: response, models: [model], costUSD: 0.1 };
      },
      // The routine model fails; the confirmation model passes unless told otherwise.
      judge: async () => judgeReply(item, models.at(-1) === CONFIRM_MODEL && confirmationPasses),
    });
  try {
    const confirmed = await run();
    assert.deepEqual(models, [REGRESSION_MODEL, CONFIRM_MODEL], "one confirmation, no repeats");
    assert.equal(confirmed.report.confirmModel, CONFIRM_MODEL);
    assert.deepEqual(
      confirmed.report.runs.map((r) => [r.verdict, r.confirmation ?? null]),
      [
        ["NOT_PROVEN", null],
        ["PASS", CONFIRM_MODEL],
      ],
      "both runs stay visible",
    );
    assert.deepEqual(confirmed.report.outcomes[item.id], {
      verdict: "PASS",
      confirmation: CONFIRM_MODEL,
      confirmedAfterFailure: true,
    });
    const html = readFileSync(confirmed.html, "utf8");
    assert.ok(
      html.includes("회귀 결과: 충족(확인 실행)"),
      "the case says it passed on confirmation",
    );
    assert.ok(html.includes(`확인 실행에서 충족 1개: ${item.id} — ${CONFIRM_MODEL}`));

    // The cached pair is current evidence: reused together, the confirmation not repeated.
    const replay = await run();
    assert.equal(models.length, 2, "nothing is executed again");
    assert.deepEqual(
      replay.report.runs.map((r) => [r.verdict, r.origin, r.confirmation ?? null]),
      [
        ["PASS", "reused", CONFIRM_MODEL],
        ["NOT_PROVEN", "reused", null],
      ],
    );
    assert.equal(replay.report.outcomes[item.id].confirmedAfterFailure, true);

    // A failure on both models stays a failure.
    confirmationPasses = false;
    const failed = await run(["--no-reuse"]);
    assert.deepEqual(models.slice(2), [REGRESSION_MODEL, CONFIRM_MODEL]);
    assert.deepEqual(failed.report.outcomes[item.id], {
      verdict: "NOT_PROVEN",
      confirmation: CONFIRM_MODEL,
      confirmationVerdict: "NOT_PROVEN",
    });
    assert.ok(readFileSync(failed.html, "utf8").includes("확인 실행도 충족하지 못했습니다"));

    // Opting out repeats the routine model instead.
    const optOut = await run(["--no-reuse", "--confirm-model", "none"]);
    assert.deepEqual(models.slice(4), [REGRESSION_MODEL, REGRESSION_MODEL, REGRESSION_MODEL]);
    assert.equal(optOut.report.confirmModel, null);
    assert.deepEqual(optOut.report.outcomes[item.id], {
      verdict: "NOT_PROVEN",
      confirmation: null,
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a regression outcome lets a confirmation settle only a routine semantic failure", async () => {
  const { regressionOutcome } = await import("../skills/metrics.mjs");
  const run = (verdict, confirmation) => ({ verdict, ...(confirmation ? { confirmation } : {}) });
  assert.deepEqual(regressionOutcome([run("PASS")]), { verdict: "PASS", confirmation: null });
  assert.deepEqual(regressionOutcome([run("PASS"), run("NOT_PROVEN")]), {
    verdict: "NOT_PROVEN",
    confirmation: null,
  });
  assert.equal(regressionOutcome([run("NOT_PROVEN"), run("PASS", "opus")]).verdict, "PASS");
  assert.deepEqual(regressionOutcome([run("NOT_PROVEN"), run("ERROR", "opus")]), {
    verdict: "ERROR",
    confirmation: "opus",
    confirmationVerdict: "ERROR",
  });
  assert.deepEqual(regressionOutcome([run("ERROR"), run("PASS")]), {
    verdict: "PASS",
    confirmation: null,
  });
  assert.equal(regressionOutcome([run("ERROR")]).verdict, "ERROR");
  assert.equal(regressionOutcome([run("NOT_RUN")]).verdict, "NOT_RUN");
});

test("a change defers uncached cases only a broad rule selected, execution included", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "eval-defer-"));
  const all = await catalog();
  const report = all.find((c) => c.skill === "report-writer" && c.type === "classification");
  const unrelated = all.find((c) => c.id === "impl-high-load-keeps-progress");
  const execution = all.find((c) => c.type === "execution");
  const cache = openCache(path.join(root, "cache"));
  const prepare = (extra = []) =>
    main(
      ["--prepare", "--changed", "HEAD", "--out", path.join(root, `p-${extra.length}`), ...extra],
      {
        cases: [report, unrelated, execution],
        cache,
        // The report guidance reaches the report case. The shared response contract
        // and a reference an execution run might read are broad rules.
        changedPaths: [
          "shared/report-writer/SKILL.md",
          "plugins/adr-writer/evals/skills/response-contract.mjs",
          "plugins/adr-writer/references/nothing-loads-this.md",
        ],
        probes: [],
        target: async () => assert.fail("preparation never calls the target"),
        judge: async () => assert.fail("preparation never calls the judge"),
      },
    );
  try {
    const narrow = await prepare();
    assert.deepEqual(narrow.report.selection.deferred.sort(), [execution.id, unrelated.id].sort());
    assert.deepEqual(
      [...new Set(narrow.report.runs.map((r) => r.caseId))],
      [report.id],
      "the report-writer case still runs",
    );
    const wide = await prepare(["--no-defer"]);
    assert.deepEqual(wide.report.selection.deferred, []);
    assert.deepEqual(
      new Set(wide.report.runs.map((r) => r.caseId)),
      new Set([report.id, unrelated.id, execution.id]),
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a harness-only edit selects no case and calls no model", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "eval-harness-only-"));
  const all = await catalog();
  try {
    const noCall = async () => assert.fail("a harness-only edit never calls a model");
    const result = await main(["--live", "--changed", "HEAD", "--out", path.join(root, "a")], {
      cases: all.filter((c) => c.type !== "execution").slice(0, 5),
      cache: openCache(path.join(root, "cache")),
      changedPaths: ["plugins/adr-writer/evals/lib/evaluation-cache.mjs"],
      probes: [],
      target: noCall,
      judge: noCall,
    });
    assert.equal(result.status, 0);
    assert.equal(result.report, undefined, "nothing was selected to run");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a cached confirmation counts only while the same confirmation model is active", async () => {
  const { CONFIRM_MODEL, REGRESSION_MODEL } = await import("../skills/run.mjs");
  const root = mkdtempSync(path.join(tmpdir(), "eval-confirm-cached-"));
  const item = (await catalog()).find((c) => c.id === "impl-high-load-keeps-progress");
  const cache = openCache(path.join(root, "cache"));
  const models = [];
  let outputs = 0;
  const run = (args = []) =>
    main(["--live", "--out", path.join(root, `run-${++outputs}`), ...args], {
      cases: [item],
      cache,
      isNew: () => false,
      clientVersion: "client-test",
      target: async ({ model }) => {
        models.push(model);
        return { text: response, models: [model ?? "default"], costUSD: 0.1 };
      },
      // Only the default confirmation model passes.
      judge: async () => judgeReply(item, models.at(-1) === CONFIRM_MODEL),
    });
  try {
    const first = await run();
    assert.deepEqual(models, [REGRESSION_MODEL, CONFIRM_MODEL]);
    assert.equal(first.report.outcomes[item.id].verdict, "PASS");
    for (const args of [
      ["--confirm-model", "none"],
      ["--model", "haiku-stub"],
    ]) {
      const off = await run(args);
      assert.ok(
        off.report.runs.every((r) => !r.confirmation),
        `${args.join(" ")}: a cached confirmation is not part of the sample`,
      );
      assert.deepEqual(
        off.report.outcomes[item.id],
        { verdict: "NOT_PROVEN", confirmation: null },
        `${args.join(" ")}: without confirmation the routine failure stands`,
      );
    }
    models.length = 0;
    const other = await run(["--confirm-model", "other-stub"]);
    assert.deepEqual(models, ["other-stub"], "another confirmation model confirms afresh");
    assert.deepEqual(
      other.report.runs.filter((r) => r.confirmation).map((r) => r.confirmation),
      ["other-stub"],
    );
    assert.equal(other.report.outcomes[item.id].verdict, "NOT_PROVEN");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a confirmation that errors is retried, and one that never scores leaves the case an error", async () => {
  const { AUTO_MAX_RUNS } = await import("../skills/run.mjs");
  const root = mkdtempSync(path.join(tmpdir(), "eval-confirm-error-"));
  const item = (await catalog()).find((c) => c.id === "impl-high-load-keeps-progress");
  const models = [];
  let confirmationErrors = 1;
  let error = "provider unavailable";
  let outputs = 0;
  const run = () =>
    main(
      [
        "--live",
        "--no-reuse",
        "--model",
        "sonnet-stub",
        "--confirm-model",
        "opus-stub",
        "--out",
        path.join(root, `run-${++outputs}`),
      ],
      {
        cases: [item],
        isNew: () => false,
        clientVersion: "client-test",
        target: async ({ model }) => {
          models.push(model);
          if (model === "opus-stub" && confirmationErrors-- > 0) throw new Error(error);
          return { text: response, models: [model], costUSD: 0.1 };
        },
        judge: async () => judgeReply(item, models.at(-1) === "opus-stub"),
      },
    );
  try {
    const retried = await run();
    assert.deepEqual(models, ["sonnet-stub", "opus-stub", "opus-stub"], "one retry after an error");
    assert.deepEqual(retried.report.outcomes[item.id], {
      verdict: "PASS",
      confirmation: "opus-stub",
      confirmedAfterFailure: true,
    });

    models.length = 0;
    confirmationErrors = Infinity;
    const unconfirmed = await run();
    assert.equal(models.filter((m) => m === "opus-stub").length, AUTO_MAX_RUNS, "bounded retries");
    assert.deepEqual(unconfirmed.report.outcomes[item.id], {
      verdict: "ERROR",
      confirmation: "opus-stub",
      confirmationVerdict: "ERROR",
    });

    // A timeout recurs under the same limits, so it is not retried.
    models.length = 0;
    error = "agent timed out after 120s";
    const timedOut = await run();
    assert.deepEqual(models, ["sonnet-stub", "opus-stub"]);
    assert.equal(timedOut.report.outcomes[item.id].verdict, "ERROR");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the regression summary names the routine model a confirmation followed", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "eval-confirm-summary-"));
  const item = (await catalog()).find((c) => c.id === "impl-high-load-keeps-progress");
  const models = [];
  const lines = [];
  const write = process.stdout.write;
  process.stdout.write = (chunk) => (lines.push(String(chunk)), true);
  try {
    // A release check has no --model; the model the target reported is named instead.
    await main(
      ["--live", "--release", "--confirm-model", "opus-stub", "--out", path.join(root, "r")],
      {
        cases: [item],
        isNew: () => false,
        clientVersion: "client-test",
        target: async ({ model }) => {
          models.push(model);
          return { text: response, models: [model ?? "default-stub"], costUSD: 0.1 };
        },
        judge: async () => judgeReply(item, models.at(-1) === "opus-stub"),
      },
    );
  } finally {
    process.stdout.write = write;
    rmSync(root, { recursive: true, force: true });
  }
  const summary = lines.find((line) => line.startsWith("Regression:"));
  assert.ok(summary, lines.join(""));
  assert.ok(!summary.includes("undefined"), summary);
  assert.match(summary, /default-stub/);
});
