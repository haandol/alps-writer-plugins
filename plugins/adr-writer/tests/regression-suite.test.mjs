import assert from "node:assert/strict";
import { after, test } from "node:test";
import { chmodSync, readFileSync, realpathSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { evidenceSources, validateJudgment } from "../evals/regression/judge.mjs";
import { copyPlugin, calendarDate } from "../evals/regression/run.mjs";
import { runPool } from "../evals/lib/run-pool.mjs";
import { TARGET_CWD, invokeClaude } from "../evals/regression/claude.mjs";
import { PLUGIN, tempDirs, temp, sources, judgment } from "./regression-suite-helpers.mjs";

after(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

test("evaluation CLI disables installed skills as well as hooks, native tools and session reuse", async () => {
  const directory = temp();
  const executable = path.join(directory, "cli.mjs");
  writeFileSync(
    executable,
    `#!/usr/bin/env bun
process.stdin.resume();
process.stdin.on("end", () => process.stdout.write(JSON.stringify({result: JSON.stringify(process.argv.slice(2)), modelUsage: {"shim-model": {}}})));
`,
  );
  chmodSync(executable, 0o755);
  const response = await invokeClaude({ prompt: "/adr-sync", cwd: directory, executable });
  const args = JSON.parse(response.text);
  for (const flag of [
    "--bare",
    "--disable-slash-commands",
    "--strict-mcp-config",
    "--no-session-persistence",
  ])
    assert.ok(args.includes(flag), flag);
  assert.equal(args[args.indexOf("--tools") + 1], "");
  assert.deepEqual(JSON.parse(args[args.indexOf("--mcp-config") + 1]), { mcpServers: {} });
});

test("the evaluation CLI runs in one fixed directory so identical requests share a prompt cache", async () => {
  const executable = path.join(temp(), "cwd-cli.mjs");
  writeFileSync(
    executable,
    `#!/usr/bin/env bun
process.stdin.resume();
process.stdin.on("end", () => process.stdout.write(JSON.stringify({result: process.cwd(), modelUsage: {"shim-model": {}}})));
`,
  );
  chmodSync(executable, 0o755);
  const seen = [];
  for (const cwd of [temp(), temp()])
    seen.push((await invokeClaude({ prompt: "p", cwd, executable })).text);
  assert.deepEqual(seen, [realpathSync(TARGET_CWD), realpathSync(TARGET_CWD)]);
  assert.ok(!TARGET_CWD.startsWith(PLUGIN), "outside the repository checkout");
});

test("explicit Bedrock credentials use only the chosen profile and do not mutate parent credentials", async () => {
  const directory = temp();
  const executable = path.join(directory, "profile-cli.mjs");
  writeFileSync(
    executable,
    `#!/usr/bin/env bun
process.stdin.resume();
process.stdin.on("end", () => process.stdout.write(JSON.stringify({
  result: JSON.stringify({ args: process.argv.slice(2), profile: process.env.AWS_PROFILE,
    region: process.env.AWS_REGION, bedrock: process.env.CLAUDE_CODE_USE_BEDROCK,
    bearer: Boolean(process.env.AWS_BEARER_TOKEN_BEDROCK), staticKey: Boolean(process.env.AWS_ACCESS_KEY_ID) }),
  modelUsage: {"profile-test":{}}
})));
`,
  );
  chmodSync(executable, 0o755);
  const previous = process.env.AWS_BEARER_TOKEN_BEDROCK;
  process.env.AWS_BEARER_TOKEN_BEDROCK = "fixture-only-bearer";
  try {
    const response = await invokeClaude({
      prompt: "test",
      cwd: directory,
      executable,
      model: "test-model",
      bedrock: { profile: "fixture-profile", region: "us-east-1" },
    });
    const actual = JSON.parse(response.text);
    assert.equal(actual.profile, "fixture-profile");
    assert.equal(actual.region, "us-east-1");
    assert.equal(actual.bedrock, "1");
    assert.equal(actual.bearer, false);
    assert.equal(actual.staticKey, false);
    assert.equal(actual.args[actual.args.indexOf("--setting-sources") + 1], "");
    assert.doesNotMatch(actual.args.join(" "), /fixture-only-bearer/);
    assert.equal(process.env.AWS_BEARER_TOKEN_BEDROCK, "fixture-only-bearer");
    await assert.rejects(
      () =>
        invokeClaude({
          prompt: "test",
          cwd: directory,
          executable,
          bedrock: { profile: "fixture-profile", region: "us-east-1" },
        }),
      /requires profile, region and model/,
    );
  } finally {
    if (previous === undefined) delete process.env.AWS_BEARER_TOKEN_BEDROCK;
    else process.env.AWS_BEARER_TOKEN_BEDROCK = previous;
  }
});

const obligation = [{ id: "contract", text: "preserve the declared contract" }];

test("judge output cannot pass on missing/duplicate obligations or invented evidence", () => {
  assert.equal(validateJudgment(judgment(), obligation, sources).verdict, "PASS");
  assert.throws(
    () => validateJudgment({ obligations: [] }, obligation, sources),
    /every obligation/,
  );
  const duplicate = judgment();
  duplicate.obligations.push(duplicate.obligations[0]);
  assert.throws(() => validateJudgment(duplicate, obligation, sources), /duplicate/);
  const invented = judgment();
  invented.obligations[0].evidence[0].quote = "the limit is thirty";
  assert.throws(() => validateJudgment(invented, obligation, sources), /unsupported/);
  const absent = judgment();
  absent.obligations[0].evidence[0].source = "after:not-present.md";
  assert.throws(() => validateJudgment(absent, obligation, sources), /unsupported/);
  const empty = judgment();
  empty.obligations[0].evidence = [];
  assert.throws(() => validateJudgment(empty, obligation, sources), /requires evidence/);
});

test("FAIL and missing evidence are never flattened into PASS", () => {
  assert.equal(validateJudgment(judgment("FAIL"), obligation, sources).verdict, "FAIL");
  const unknown = judgment("UNVERIFIED");
  unknown.obligations[0].evidence = [];
  assert.equal(validateJudgment(unknown, obligation, sources).verdict, "UNVERIFIED");
});

test("a quote of an event's text matches the event source serialized as JSON", () => {
  const result = 'rule "full fee first": a seat is confirmed after the full fee';
  const data = evidenceSources({
    before: {},
    after: {},
    replies: [],
    turns: [],
    events: [{ seq: 6, kind: "result", tool: "query_business_context", result }],
  });
  const cite = (quote) => ({
    obligations: [
      {
        id: obligation[0].id,
        verdict: "PASS",
        reason: "r",
        evidence: [{ source: "event:6", quote }],
      },
    ],
  });
  assert.equal(validateJudgment(cite(result), obligation, data).verdict, "PASS");
  // A quote the event does not hold stays unsupported, encoded or not.
  assert.throws(() => validateJudgment(cite('rule "other"'), obligation, data), /unsupported/);
});

test("check output is available as verbatim text without nested JSON escape guessing", () => {
  const stdout = '{\n  "ok": true,\n  "errors": []\n}';
  const data = evidenceSources({
    before: {},
    after: {},
    replies: [],
    turns: [],
    events: [{ seq: 1, kind: "result", tool: "run_check", result: { stdout } }],
  });
  assert.equal(data["event:1:stdout"], stdout);
});

test("calendar dates use the local day", () => {
  assert.equal(calendarDate(new Date(2026, 8, 19, 0, 5)), "2026-09-19");
});

test("parallel case workers keep a bounded count and await owned work after an error", async () => {
  let active = 0;
  let maximum = 0;
  const completed = [];
  await runPool([1, 2, 3, 4], 2, async (value) => {
    active++;
    maximum = Math.max(maximum, active);
    await new Promise((resolve) => setImmediate(resolve));
    completed.push(value);
    active--;
  });
  assert.equal(maximum, 2);
  assert.deepEqual(completed.sort(), [1, 2, 3, 4]);
  let otherFinished = false;
  await assert.rejects(
    () =>
      runPool([1, 2], 2, async (value) => {
        if (value === 1) throw new Error("worker failed");
        await new Promise((resolve) => setImmediate(resolve));
        otherFinished = true;
      }),
    /worker failed/,
  );
  assert.equal(otherFinished, true);
});

test("the selected current plugin is copied and hashed before an execution", () => {
  const target = path.join(temp(), "plugin");
  const selected = copyPlugin(target, PLUGIN);
  assert.match(selected.hash, /^[a-f0-9]{64}$/);
  assert.equal(
    readFileSync(path.join(target, "skills/adr-sync/SKILL.md"), "utf8"),
    readFileSync(path.join(PLUGIN, "skills/adr-sync/SKILL.md"), "utf8"),
  );
});
