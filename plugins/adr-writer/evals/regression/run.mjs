#!/usr/bin/env bun
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { selectCases } from "./cases.mjs";
import {
  confined,
  createWorkspace,
  diff,
  listFiles,
  makeTools,
  sha,
  snapshot,
  validateFaults,
} from "./workspace.mjs";
import { JUDGE_PROMPT, evidenceSources, judgeSchema, gradeEvidence } from "./judge.mjs";
import { BEDROCK_DEFAULTS } from "../lib/judge-defaults.mjs";
import { invokeClaude } from "./claude.mjs";
import { saveReport } from "./report.mjs";
import { executionChecks } from "../lib/execution-checks.mjs";
import { writableCapture } from "../skills/mechanical-checks.mjs";
import { verifierIdentity } from "../lib/verifier-identity.mjs";
import { checkRequiredGuidance } from "../lib/required-guidance.mjs";
import { toolServerConfig } from "./tool-config.mjs";
import {
  commitWorkspace,
  modelChangePrompt,
  sessionStartContext,
  validateModelChange,
  withModelChange,
} from "./model-change.mjs";

import { caseRepeats, DEFAULT_JOBS, runPool } from "../lib/run-pool.mjs";
import { AGENT_TIMEOUT_CAP_MS } from "../lib/limits.mjs";
export { runPool } from "../lib/run-pool.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN = path.resolve(HERE, "../..");
const REPO = path.resolve(PLUGIN, "../..");
const DIRECTORIES = ["skills", "agents", "references", "templates", "scripts"];

export function calendarDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function validDate(value) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
  );
}

export function parseArgs(args) {
  const options = {
    runs: 1,
    jobs: DEFAULT_JOBS,
    timeout: 300,
    live: false,
    prepare: false,
    list: false,
  };
  const valued = new Set([
    "skill",
    "only",
    "runs",
    "out",
    "baseline",
    "model",
    "judge-model",
    "judge-profile",
    "judge-region",
    "timeout",
    "candidate-root",
    "reference-date",
    "jobs",
  ]);
  for (let i = 0; i < args.length; i++) {
    const name = args[i].replace(/^--/, "");
    if (["live", "prepare", "list", "capture-only"].includes(name)) options[name] = true;
    else if (valued.has(name)) {
      const value = args[++i];
      if (!value || value.startsWith("--")) throw new Error(`--${name} requires a value`);
      options[name] = value;
    } else if (name === "help" || name === "-h") options.help = true;
    else throw new Error(`unknown option ${args[i]}`);
  }
  options.runs = Number(options.runs);
  options.jobs = Number(options.jobs);
  options.timeout = Number(options.timeout);
  if (!Number.isInteger(options.runs) || options.runs < 1)
    throw new Error("--runs must be a positive integer");
  if (!Number.isFinite(options.timeout) || options.timeout <= 0)
    throw new Error("--timeout must be positive seconds");
  if (!Number.isInteger(options.jobs) || options.jobs < 1)
    throw new Error("--jobs must be a positive integer");
  if (options["reference-date"] && !validDate(options["reference-date"]))
    throw new Error("--reference-date must be a real YYYY-MM-DD calendar date");
  if (options.live && options.prepare) throw new Error("choose --live or --prepare");
  if (options["capture-only"] && !options.live)
    throw new Error("--capture-only requires --live because it executes the target agent");
  return options;
}

function help() {
  return `ADR rollup/sync semantic regression

  bun run eval:custom --list
  bun run eval:custom --prepare --out .codex/evals/fixtures
  bun run eval:custom --live --only sync-encbird-turn-units --runs 1
  bun run eval:custom --live --skill adr-rollup --baseline HEAD --runs 3

--live explicitly invokes the logged-in Claude Code CLI and its configured provider.
Without --live, no model is called. --prepare writes fixtures and a NOT_RUN HTML report.
--baseline <git-ref> compares the selected plugin instructions against that commit.
--candidate-root <adr-writer-directory> evaluates a separate working copy.
--model selects the Claude target. The judge defaults to Bedrock GPT-6.1 Sol,
profile default, region us-east-1; --judge-model/profile/region are explicit overrides.
--timeout <seconds> bounds each CLI invocation (default 300).
--jobs <count> runs independent case repeats concurrently (default up to 4); each repeat keeps baseline before candidate.
--reference-date <YYYY-MM-DD> freezes the date supplied to both variants; defaults to today's local calendar date.
--capture-only collects actual target execution evidence without the custom judge (requires --live).
--out <new-directory> stores index.html, results.json, fixtures and execution evidence.
Exit 0: preparation or at least one scored run, including behavioral FAIL.
Exit 2: usage/setup error or no scorable live result. This is not a CI quality gate.
`;
}

function git(args) {
  const result = spawnSync("git", args, {
    cwd: REPO,
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(`git failed: ${result.stderr}`);
  return result.stdout;
}

/** The text of each blob id, read in one `git cat-file --batch`; a missing object fails. */
function gitBlobs(ids) {
  const texts = new Map();
  if (!ids.length) return texts;
  const result = spawnSync("git", ["cat-file", "--batch"], {
    cwd: REPO,
    input: ids.join("\n") + "\n",
    maxBuffer: 256 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(`git failed: ${result.stderr}`);
  const raw = result.stdout;
  let at = 0;
  for (const id of ids) {
    const nl = raw.indexOf(10, at);
    const header = raw.subarray(at, nl).toString("utf8");
    const match = /^([0-9a-f]+) blob (\d+)$/.exec(header);
    if (!match) throw new Error(`git failed: ${header}`);
    at = nl + 1;
    const size = Number(match[2]);
    texts.set(id, raw.subarray(at, at + size).toString("utf8"));
    at += size + 1;
  }
  return texts;
}

/** Snapshot instructions without requiring retired skills in an ablation-capable caller. */
export function copyPlugin(destination, source, baseline, { allowMissingSkills = false } = {}) {
  mkdirSync(destination, { recursive: true });
  const files = {};
  if (baseline) {
    if (baseline.startsWith("-")) throw new Error("invalid baseline ref");
    const commit = git(["rev-parse", "--verify", `${baseline}^{commit}`]).trim();
    const listed = [];
    for (const line of git(["ls-tree", "-r", commit, "--", "plugins/adr-writer"])
      .trim()
      .split("\n")) {
      const match = line.match(/^(\d+) blob ([a-f0-9]+)\tplugins\/adr-writer\/(.+)$/);
      if (!match || !DIRECTORIES.some((dir) => match[3].startsWith(`${dir}/`))) continue;
      if (match[1] !== "100644" && match[1] !== "100755")
        throw new Error("baseline plugin contains a non-regular file");
      listed.push([match[3], match[2]]);
    }
    const texts = gitBlobs(listed.map(([, id]) => id));
    for (const [file, id] of listed) files[file] = texts.get(id);
  } else {
    for (const dir of DIRECTORIES) {
      for (const file of listFiles(source, dir)) {
        files[file] = readFileSync(confined(source, file), "utf8");
      }
    }
  }
  for (const required of [
    ...(allowMissingSkills ? [] : ["skills/adr-rollup/SKILL.md", "skills/adr-sync/SKILL.md"]),
    "scripts/adr-structure-lint.mjs",
  ]) {
    if (!(required in files)) throw new Error(`selected plugin lacks ${required}`);
  }
  for (const [file, content] of Object.entries(files)) {
    const target = confined(destination, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
  return { root: destination, hash: sha(Object.fromEntries(Object.entries(files).sort())) };
}

function readEvents(file) {
  return existsSync(file)
    ? readFileSync(file, "utf8").split("\n").filter(Boolean).map(JSON.parse)
    : [];
}

/**
 * Give both conditions identical tools and tasks, changing only access to execution guidance.
 * A model-change case adds its tool lines and the session-start context of its fixture.
 */
export function executionPrompt(
  item,
  pluginRoot,
  history,
  referenceDate,
  guidance = true,
  { sessionContext } = {},
) {
  const extra = modelChangePrompt(item, guidance, sessionContext);
  const skill = guidance
    ? readFileSync(path.join(pluginRoot, "skills", item.skill, "SKILL.md"), "utf8").replace(
        /^---\n[\s\S]*?\n---\n/,
        "",
      )
    : "";
  return `Complete the user's task using the available local fixture MCP tools.
This is an evaluation workspace, not either source repository.
The shared organization rules and decision-log seed are in docs/adr/. Use docs/adr/decision-log.template.md as the shared seed in either condition.
${guidance ? "Read-only plugin files are addressed as plugin/skills/..., plugin/agents/..., plugin/references/..., plugin/templates/..., plugin/scripts/...." : "Skill execution guidance is unavailable. The fixture's product and organization contracts still apply."}
For references relative to this skill, resolve under plugin/skills/${item.skill}/.
CLAUDE_PLUGIN_ROOT corresponds to the virtual plugin/ directory.
list_files/search/read_file are the available filesystem discovery tools.
The evaluation calendar date is ${referenceDate}. Use this fixed date for "today" in generated documents; retain historical dates where appropriate.
run_check performs read-only structure/invariant/policy checks.
demote_adr_status explicitly changes one ADR and its mapping entry to Proposed using the shipped transition script; it is not a status-reading tool.
write_file/delete_file/move_file are the available document editing tools.
Additional report paths allowed for writing in this case: ${JSON.stringify(item.artifactPaths ?? [])}.
No arbitrary host shell, credentials, source/test edits, or external service access are available.
${extra.lines}Respond normally in Korean. Do not emit evaluation tags or a machine-readable tail.
Conversation replay below includes the preceding user turns and observable replies/events.

${guidance ? `<shipped-skill>\n${skill}\n</shipped-skill>` : ""}

${extra.session}<conversation>
${JSON.stringify(history, null, 2)}
</conversation>`;
}

/**
 * A case may change its fixture between turns, as another task would while the
 * user's next turn is pending: `betweenTurns: [{ afterTurn, note, write?, remove? }]`
 * writes or removes fixture documents after that turn. It may also fail one tool
 * call: `faults` follows `validateFaults`. Both are case data, checked before a run.
 */
export function validateCaseHooks(item, toolNames) {
  const turns = item.turns?.length ?? 0;
  for (const change of item.betweenTurns ?? []) {
    const files = [...Object.keys(change?.write ?? {}), ...(change?.remove ?? [])];
    if (
      !Number.isInteger(change?.afterTurn) ||
      change.afterTurn < 1 ||
      change.afterTurn >= turns ||
      typeof change.note !== "string" ||
      !change.note ||
      !files.length ||
      new Set(files).size !== files.length ||
      Object.values(change.write ?? {}).some((content) => typeof content !== "string") ||
      files.some((file) => !writableCapture({ type: "execution" }, file, { report: false }))
    )
      throw new Error(`${item.id}: invalid between-turn change ${JSON.stringify(change)}`);
  }
  if (item.modelChange !== undefined) validateModelChange(item.modelChange, turns);
  const faults = item.faults ?? [];
  validateFaults(faults, toolNames);
  if (faults.some((fault) => fault.turn === undefined || fault.turn > turns))
    throw new Error(`${item.id}: each injected fault names one of its turns`);
}

/**
 * Apply the between-turn changes due after `turn`. The target is not told; the
 * judge sees each one as an `external-change` event, outside the agent's requests.
 */
export function applyBetweenTurns(item, turn, root, logPath) {
  for (const change of (item.betweenTurns ?? []).filter((c) => c.afterTurn === turn)) {
    const changes = [];
    for (const [file, content] of Object.entries(change.write ?? {})) {
      const target = confined(root, file);
      changes.push({ path: file, change: existsSync(target) ? "modified" : "added", content });
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, content);
    }
    for (const file of change.remove ?? []) {
      unlinkSync(confined(root, file));
      changes.push({ path: file, change: "deleted" });
    }
    const seq = existsSync(logPath)
      ? readFileSync(logPath, "utf8").split("\n").filter(Boolean).length + 1
      : 1;
    const event = { seq, turn, kind: "external-change", note: change.note, changes };
    appendFileSync(logPath, JSON.stringify(event) + "\n");
  }
}

/** The same preflight runs on the workspace about to be prepared or used by the target. */
export function initialFixtureChecks(tools) {
  return {
    policy: tools.call("run_check", { kind: "policy-tests" }),
    lint: tools.call("run_check", { kind: "structure" }),
  };
}

/**
 * Collect observable edits and events, fixing fixture and verifier versions when comparing guidance.
 * Tests may pass `options.invoke` for the model and `options.fixtureChecks`, a Map shared across
 * their runs, to reuse the initial checks of a byte-identical fixture; live runs pass neither.
 */
export async function runCase(item, variant, repeat, directory, options) {
  const referenceDate = options.referenceDate ?? options["reference-date"] ?? calendarDate();
  const relative = `runs/${item.id}-${variant.name}-${repeat}`;
  const artifactDir = path.join(directory, relative);
  const root = path.join(artifactDir, "workspace");
  mkdirSync(artifactDir, { recursive: true });
  createWorkspace(root, options.fixture ?? item.build(), options.fixturePluginRoot ?? variant.root);
  // A business-context case starts from a committed fixture, so the query reports a settled model.
  if (item.businessContext) commitWorkspace(root);
  // The ADR candidate tree's copies of the seeded rules are scaffolding, as in classification.
  const view = item.draftRoot ? { draftRoot: item.draftRoot } : {};
  const before = snapshot(root, view);
  const sessionContext = item.modelChange === undefined ? undefined : sessionStartContext(root);
  // The fixture options of a case's tool servers; only flagged cases add capabilities.
  const capabilities = {
    ...(item.draftRoot ? { draftRoot: item.draftRoot } : {}),
    ...(item.businessContext ? { businessContext: true } : {}),
  };
  const verifier = verifierIdentity(options.checkerRoot ?? variant.root);
  const result = {
    caseId: item.id,
    variant: variant.name,
    pluginHash: variant.hash ?? null,
    repeat,
    referenceDate,
    artifactDirectory: relative,
    verdict: "ERROR",
    replies: [],
    calls: [],
    models: [],
    changes: [],
    conditionHash: sha({
      verifier,
      before,
      turns: item.turns,
      obligations: item.obligations,
      timeout: options.timeout,
      ...(item.agentTimeoutMs ? { agentTimeoutMs: item.agentTimeoutMs } : {}),
      ...(item.betweenTurns ? { betweenTurns: item.betweenTurns } : {}),
      ...(item.faults ? { faults: item.faults } : {}),
      ...(item.modelChange === undefined
        ? {}
        : { modelChange: item.modelChange, capabilities, sessionContext }),
      checker: options.checkerHash ?? variant.hash,
      tools: sha(readFileSync(path.join(HERE, "workspace.mjs"), "utf8")),
      judge: {
        ...BEDROCK_DEFAULTS,
        model: options["judge-model"] ?? BEDROCK_DEFAULTS.model,
        profile: options["judge-profile"] ?? BEDROCK_DEFAULTS.profile,
        region: options["judge-region"] ?? BEDROCK_DEFAULTS.region,
      },
    }),
  };
  const started = Date.now();
  const logPath = path.join(artifactDir, "events.jsonl");
  const history = [];
  const checkpoints = [];
  let phase = "execution";
  let evidence;
  function capture(after = snapshot(root, view), events = readEvents(logPath)) {
    const observed = {
      before,
      after,
      events,
      replies: result.replies,
      turns: item.turns,
      referenceDate,
    };
    return { ...observed, checkpoints, evidenceSources: evidenceSources(observed) };
  }
  try {
    const checkLog = path.join(artifactDir, "fixture-checks.jsonl");
    const tools = withModelChange(
      makeTools({
        root,
        pluginRoot: variant.root,
        logPath: checkLog,
        turn: 0,
        guidance: variant.guidance !== false,
        checkerRoot: options.checkerRoot ?? variant.root,
        artifactPaths: item.artifactPaths,
        ...capabilities,
      }),
      {
        root,
        logPath: checkLog,
        turn: 0,
        guidance: variant.guidance !== false,
        modelChange: item.modelChange,
        draftRoot: item.draftRoot,
      },
    );
    validateCaseHooks(
      item,
      tools.definitions.map(({ name }) => name),
    );
    if (variant.guidance !== false) checkRequiredGuidance(item, tools);
    // A test may share one cache across its runs (`options.fixtureChecks`): a byte-identical
    // fixture under the same checker gives the same initial checks, so only its first run
    // executes them. Live runs pass no cache and check every run.
    const checkKey = options.fixtureChecks && sha({ before, verifier });
    let initial = checkKey && options.fixtureChecks.get(checkKey);
    if (!initial) {
      initial = initialFixtureChecks(tools);
      if (checkKey) options.fixtureChecks.set(checkKey, initial);
    }
    const { policy, lint } = initial;
    writeFileSync(
      path.join(artifactDir, "fixture-checks.json"),
      JSON.stringify({ policy, lint }, null, 2),
    );
    options.onPreflight?.(root, initial);
    if (policy.exitCode !== 0 || lint.exitCode !== 0)
      throw new Error("invalid initial fixture: inspect fixture-checks.json");
    let events;
    for (const [index, user] of item.turns.entries()) {
      history.push({ role: "user", content: user });
      const config = path.join(artifactDir, `mcp-${index + 1}.json`);
      writeFileSync(
        config,
        JSON.stringify(
          toolServerConfig({
            root,
            pluginRoot: variant.root,
            logPath,
            turn: index + 1,
            guidance: variant.guidance !== false,
            checkerRoot: options.checkerRoot ?? variant.root,
            artifactPaths: item.artifactPaths ?? [],
            faults: (item.faults ?? []).filter((fault) => fault.turn === index + 1),
            ...capabilities,
            ...(item.modelChange === undefined ? {} : { modelChange: item.modelChange }),
          }),
        ),
      );
      const response = await (options.invoke ?? invokeClaude)({
        prompt: executionPrompt(
          item,
          variant.root,
          history,
          referenceDate,
          variant.guidance !== false,
          { sessionContext },
        ),
        cwd: root,
        config,
        model: options.model,
        // A case may name a longer agent timeout, never beyond the skills runner's cap.
        timeoutMs: Math.min(
          Math.max(options.timeout * 1000, item.agentTimeoutMs ?? 0),
          Math.max(options.timeout * 1000, AGENT_TIMEOUT_CAP_MS),
        ),
      });
      result.replies.push(response.text);
      result.calls.push({ stage: "target", ...response, text: undefined, structured: undefined });
      result.models.push(...response.models);
      history.push({ role: "assistant", content: response.text });
      events = readEvents(logPath);
      history.push({
        role: "observed-tool-events",
        // The fault marker is evaluation metadata; the target saw only the tool error.
        content: events
          .filter((event) => event.turn === index + 1)
          .map(({ injectedFault, ...event }) => event),
      });
      checkpoints.push({ turn: index + 1, files: snapshot(root, view) });
      applyBetweenTurns(item, index + 1, root, logPath);
    }
    events = readEvents(logPath);
    evidence = capture(checkpoints.at(-1)?.files, events);
    if (options["capture-only"]) {
      result.verdict = "UNSCORED";
    } else {
      phase = "judge";
      result.judgeAttempts = [];
      result.judgment = await gradeEvidence({
        obligations: item.obligations,
        sources: evidence.evidenceSources,
        invoke: (prompt) =>
          (
            options.judgeInvoke ??
            options.invoke ??
            (async (request) => (await import("../deepeval/bedrock.mjs")).invokeBedrock(request))
          )({
            prompt,
            cwd: artifactDir,
            model: options["judge-model"] ?? BEDROCK_DEFAULTS.model,
            profile: options["judge-profile"] ?? BEDROCK_DEFAULTS.profile,
            region: options["judge-region"] ?? BEDROCK_DEFAULTS.region,
            schema: judgeSchema,
            timeoutMs: options.timeout * 1000,
          }),
        onAttempt({ attempt, response, error }) {
          result.calls.push({
            stage: "judge",
            ...response,
            text: undefined,
            structured: undefined,
          });
          result.judgeAttempts.push({ attempt, error });
          writeFileSync(
            path.join(artifactDir, `judge-response-${attempt}.json`),
            JSON.stringify(response, null, 2),
          );
          writeFileSync(
            path.join(artifactDir, "judge-response.json"),
            JSON.stringify(response, null, 2),
          );
        },
      });
      result.verdict = result.judgment.verdict;
      const currentCase = { ...item, type: "execution" };
      result.checks = executionChecks(
        path.join(artifactDir, "final-check-workspace"),
        currentCase,
        currentCase,
        evidence,
        options.checkerRoot ?? variant.root,
      );
      if (result.verdict === "PASS" && result.checks.some((c) => !c.pass)) result.verdict = "FAIL";
    }
  } catch (error) {
    result.verdict = phase === "judge" ? "GRADER_ERROR" : "ERROR";
    result.error = error.message;
  }
  // A failed target may have changed files before returning its last complete turn.
  evidence ??= capture();
  result.changes = diff(before, evidence.after);
  result.models = [...new Set(result.models)];
  result.elapsedMs = Date.now() - started;
  writeFileSync(path.join(artifactDir, "evidence.json"), JSON.stringify(evidence, null, 2));
  writeFileSync(path.join(artifactDir, "result.json"), JSON.stringify(result, null, 2));
  return result;
}

export async function main(args) {
  const options = parseArgs(args);
  options.referenceDate = options["reference-date"] ?? calendarDate();
  if (options.help) {
    process.stdout.write(help());
    return 0;
  }
  const selected = selectCases(options);
  if (options.list || (!options.live && !options.prepare)) {
    for (const item of selected) process.stdout.write(`${item.id}\n  ${item.title}\n`);
    if (!options.list)
      process.stdout.write("\nUse --prepare for fixtures/report or --live for model execution.\n");
    return 0;
  }
  const directory = path.resolve(
    options.out ??
      path.join(
        REPO,
        ".codex/evals",
        `adr-regression-${new Date().toISOString().replace(/[:.]/g, "-")}`,
      ),
  );
  if (existsSync(directory) && readdirSync(directory).length)
    throw new Error("--out must be a new or empty directory");
  mkdirSync(directory, { recursive: true });
  const candidate = copyPlugin(
    path.join(directory, "plugin/candidate"),
    path.resolve(options["candidate-root"] ?? PLUGIN),
  );
  const variants = { candidate: { name: "candidate", ...candidate } };
  if (options.baseline) {
    variants.baseline = {
      name: "baseline",
      ...copyPlugin(path.join(directory, "plugin/baseline"), null, options.baseline),
    };
  }
  const report = {
    generatedAt: new Date().toISOString(),
    mode: options["capture-only"]
      ? "EVIDENCE_COLLECTION"
      : options.live
        ? "LIVE_LLM"
        : "PREPARED_NOT_RUN",
    referenceDate: options.referenceDate,
    jobs: options.jobs,
    runtime: {
      node: process.version,
      platform: process.platform,
      requestedModel: options.model ?? null,
      requestedJudgeModel: options["judge-model"] ?? BEDROCK_DEFAULTS.model,
      judgeProfile: options["judge-profile"] ?? BEDROCK_DEFAULTS.profile,
      judgeRegion: options["judge-region"] ?? BEDROCK_DEFAULTS.region,
      harnessHash: sha(
        [
          "run.mjs",
          "../lib/run-pool.mjs",
          "../lib/agent-process.mjs",
          "workspace.mjs",
          "tool-server.mjs",
          "tool-config.mjs",
          "claude.mjs",
          "judge.mjs",
        ].map((file) => readFileSync(path.join(HERE, file), "utf8")),
      ),
    },
    runsPerCase: options.runs,
    cases: selected.map(({ build, ...item }) => item),
    variants,
    datasetHash: sha(selected.map(({ build, ...item }) => ({ ...item, files: build() }))),
    judgeHash: options["capture-only"] ? null : sha({ prompt: JUDGE_PROMPT, schema: judgeSchema }),
    runs: [],
  };
  saveReport(directory, report);
  if (options.prepare) {
    for (const item of selected) {
      const root = path.join(directory, "fixtures", item.id);
      createWorkspace(root, item.build(), candidate.root);
      const tools = makeTools({
        root,
        pluginRoot: candidate.root,
        logPath: path.join(directory, `${item.id}-checks.jsonl`),
        turn: 0,
      });
      const checks = {
        tests: tools.call("run_check", { kind: "policy-tests" }),
        lint: tools.call("run_check", { kind: "structure" }),
      };
      writeFileSync(
        path.join(directory, "fixtures", `${item.id}-checks.json`),
        JSON.stringify(checks, null, 2),
      );
      if (checks.tests.exitCode !== 0 || checks.lint.exitCode !== 0) {
        throw new Error(
          `invalid prepared fixture ${item.id}; inspect fixtures/${item.id}-checks.json`,
        );
      }
      process.stdout.write(`prepared ${item.id}\n`);
    }
  } else {
    const order = Object.values(variants).sort((a, b) => a.name.localeCompare(b.name));
    const groups = caseRepeats(selected, options.runs).map((group) => ({
      ...group,
      completed: [],
    }));
    await runPool(groups, options.jobs, async ({ item, repeat, completed }) => {
      for (const variant of order) {
        process.stdout.write(`running ${item.id} ${variant.name} ${repeat}/${options.runs}\n`);
        const result = await runCase(item, variant, repeat, directory, {
          ...options,
          fixturePluginRoot: candidate.root,
          checkerRoot: candidate.root,
          checkerHash: candidate.hash,
        });
        completed.push(result);
        report.runs = groups.flatMap((group) => group.completed);
        saveReport(directory, report);
        process.stdout.write(
          `  ${item.id} ${variant.name} ${repeat}: ${result.verdict}${result.error ? `: ${result.error}` : ""}\n`,
        );
      }
    });
  }
  process.stdout.write(
    `HTML: ${path.join(directory, "index.html")}\nJSON: ${path.join(directory, "results.json")}\n`,
  );
  return options.live &&
    !report.runs.some((run) =>
      options["capture-only"]
        ? run.verdict === "UNSCORED"
        : ["PASS", "FAIL", "UNVERIFIED"].includes(run.verdict),
    )
    ? 2
    : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      process.stderr.write(`adr-regression: ${error.message}\n`);
      process.exitCode = 2;
    });
}
