// Execution capture for the unified skill runner (skills/run.mjs): plugin snapshots,
// the execution prompt and one isolated, logged run of an execution case. Judging and
// the final checks belong to the caller.
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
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
import { evidenceSources } from "./judge.mjs";
import { BEDROCK_DEFAULTS } from "../lib/judge-defaults.mjs";
import { invokeClaude } from "./claude.mjs";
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

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN = path.resolve(HERE, "../..");
const REPO = path.resolve(PLUGIN, "../..");
const DIRECTORIES = ["skills", "agents", "references", "templates", "scripts"];

export function calendarDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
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
        timeoutMs: options.timeout * 1000,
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
    // Evidence only: the caller judges it (DeepEval GEval) and runs the final checks.
    result.verdict = "UNSCORED";
  } catch (error) {
    result.verdict = "ERROR";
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
