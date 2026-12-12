import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  copyFileSync,
  unlinkSync,
} from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { evaluateEvidence, deepEvalInput } from "../deepeval/engine.mjs";
import { catalog, PLUGIN } from "./catalog.mjs";
import { capturedChecks, writableCapture } from "./mechanical-checks.mjs";
import {
  confined,
  createWorkspace,
  listFiles,
  makeTools,
  sha,
  snapshot,
} from "../regression/workspace.mjs";
import {
  executionChecks,
  executionOutcome,
  ignoreReviewArtifacts,
  restore,
} from "../lib/execution-checks.mjs";
import { modelChangeScope } from "../regression/model-change.mjs";
import { runPool } from "../lib/run-pool.mjs";
import { startSkillsReport } from "./report.mjs";
import { runVerdict } from "./metrics.mjs";
import { SCORING_POLICY } from "../regression/judge.mjs";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const json = (root, file, data) =>
  writeFileSync(path.join(root, file), JSON.stringify(data, null, 2) + "\n");

/** Validate explicitly named native review artifacts without relying on natural-language success words. */
export function nativeReviewChecks(root, item) {
  if (
    !item.artifactPaths?.includes(".adr-review/findings.json") ||
    !item.artifactPaths?.includes(".adr-review/implementation-review.md")
  )
    return [];
  const checks = [];
  const folder = path.join(root, ".adr-review");
  try {
    const data = read(path.join(folder, "findings.json"));
    // Model-authored paths must not turn replay validation into host file access.
    for (const value of [
      data.adr,
      data.report,
      data.explanation,
      ...(data.relatedAdrComparisons ?? []).map((c) => c.adr),
    ].filter(Boolean)) {
      const resolved = path.resolve(folder, value);
      confined(root, path.relative(root, resolved));
    }
    for (const name of ["adr-impl-review-materialize.mjs", "adr-impl-review-validate.mjs"]) {
      const result = spawnSync(process.execPath, [path.join(PLUGIN, "scripts", name), folder], {
        cwd: root,
        encoding: "utf8",
      });
      checks.push({
        label: name,
        pass: result.status === 0,
        detail: result.stderr || result.stdout,
      });
      if (result.status !== 0) break;
    }
  } catch (error) {
    checks.push({ label: "native review artifact", pass: false, detail: error.message });
  }
  return checks;
}

/** Rejudge captured replies with current semantic policy; previous grades never enter model input. */
export async function rejudge(options, injected = {}) {
  const source = path.resolve(options.rejudge);
  const originalBytes = readFileSync(confined(source, "results.json"));
  const original = JSON.parse(originalBytes);
  if (
    original.framework !== "skill-evals" ||
    !Array.isArray(original.cases) ||
    !Array.isArray(original.runs)
  )
    throw new Error("--rejudge requires a saved unified Skill evaluation");
  if (original.runs.some((r) => r.verdict === "NOT_RUN") && original.mode === "LIVE")
    throw new Error("Wait for the source run to finish before rejudging");
  const cases = original.cases.filter(
    (c) =>
      c.type !== "routing" &&
      (options.suite === "all" || options.suite === c.type) &&
      (!options.only || c.id.includes(options.only)),
  );
  if (!cases.length) throw new Error("No captured semantic cases match");
  const byId = new Map(cases.map((c) => [c.id, c]));
  if (byId.size !== cases.length) throw new Error("Duplicate captured case identity");
  const runs = original.runs.filter((r) => byId.has(r.caseId));
  const identities = new Set();
  for (const run of runs) {
    const key = JSON.stringify([run.caseId, run.repeat, run.variant]);
    if (!Number.isInteger(run.repeat) || run.repeat < 1 || identities.has(key))
      throw new Error("Invalid or duplicate captured trial");
    identities.add(key);
  }
  const output = path.resolve(options.out ?? path.join(source, `rejudged-${Date.now()}`));
  if (existsSync(output) && readdirSync(output).length)
    throw new Error("--out must be new or empty");
  mkdirSync(output, { recursive: true });
  const current = new Map((injected.cases ?? (await catalog())).map((c) => [c.id, c]));
  const verifierFiles = ["evals", "scripts"].flatMap((folder) =>
    listFiles(PLUGIN, folder).filter((file) => file.endsWith(".mjs")),
  );
  const verifierHash = sha(
    verifierFiles.map((file) => [file, sha(readFileSync(path.join(PLUGIN, file), "utf8"))]),
  );
  const report = {
    ...original,
    generatedAt: new Date().toISOString(),
    mode: options.live ? "REJUDGED" : "PREPARED",
    scoringPolicy: SCORING_POLICY,
    sourceScoringPolicy: original.scoringPolicy ?? "legacy-mixed",
    sourceDatasetHash: original.datasetHash,
    datasetHash: sha({ cases, scoringPolicy: SCORING_POLICY }),
    sourceReport: source,
    sourceReportHash: sha(originalBytes),
    rejudgeVerifierHash: verifierHash,
    targetReexecuted: false,
    selection: { suite: "all", compare: "none", only: options.only ?? null, rejudge: source },
    runtime: {
      ...original.runtime,
      judge: options.judge,
      requestedModel: original.runtime.requestedModel,
    },
    cases,
    runs: runs.map((r, i) => ({
      caseId: r.caseId,
      type: r.type,
      repeat: r.repeat,
      variant: r.variant,
      artifactDirectory: `runs/rejudge-${i + 1}`,
      sourceArtifactDirectory: r.artifactDirectory,
      previousVerdict: r.verdict,
      verdict: "NOT_RUN",
      targetModels: r.targetModels,
      modelIdentityIncomplete: r.modelIdentityIncomplete,
      judgeModels: [],
      calls: [],
      referenceDate: r.referenceDate,
    })),
  };
  const progress = startSkillsReport(output, report);
  await runPool(report.runs, options.jobs, async (slot) => {
    const record = structuredClone(slot);
    const started = Date.now();
    const item = byId.get(record.caseId);
    const folder = path.join(output, record.artifactDirectory);
    mkdirSync(folder, { recursive: true });
    try {
      const sourceFolder = confined(source, record.sourceArtifactDirectory);
      let evidence;
      if (existsSync(path.join(sourceFolder, "judge-input-evidence.json")))
        evidence = read(path.join(sourceFolder, "judge-input-evidence.json"));
      else {
        const captured = read(path.join(sourceFolder, "evidence.json"));
        if (captured.before && captured.after) evidence = captured;
        else {
          const input = read(path.join(sourceFolder, "input.json"));
          if (!captured.reply || captured.executionError)
            throw new Error("No completed target reply to rejudge");
          evidence = {
            before: input.files,
            after: captured.files,
            replies: [captured.reply],
            turns: [input.prompt],
            events:
              typeof captured.events === "string"
                ? captured.events.split("\n").filter(Boolean).map(JSON.parse)
                : captured.events,
            referenceDate: record.referenceDate,
          };
        }
      }
      const definition = {
        ...item,
        obligations: item.semanticObligations ?? item.obligations,
        turns: evidence.turns,
      };
      const inputs = deepEvalInput(definition, evidence);
      json(folder, "judge-input-evidence.json", evidence);
      json(folder, "test-case.json", inputs);
      record.inputHash = sha(inputs);
      record.evidenceHash = sha(evidence);
      for (const file of ["response.json", "input.json", "evidence.json"])
        if (existsSync(path.join(sourceFolder, file)))
          copyFileSync(path.join(sourceFolder, file), path.join(folder, file));
      if (!options.live) {
        Object.assign(slot, record);
        return;
      }
      const workspace = path.join(folder, "workspace");
      mkdirSync(workspace);
      const currentCase = current.get(item.id);
      if (item.type === "execution") {
        const modelChange = item.modelChange ?? currentCase?.modelChange;
        record.checks =
          modelChange === undefined
            ? executionChecks(workspace, item, currentCase, evidence, PLUGIN)
            : modelChangeChecks(
                workspace,
                { ...item, modelChange, draftRoot: item.draftRoot ?? currentCase?.draftRoot },
                currentCase,
                evidence,
                PLUGIN,
              );
      } else {
        record.checks = capturedChecks(item, {
          before: evidence.before,
          files: evidence.after,
          events: evidence.events,
        });
        restore(workspace, evidence.after);
      }
      if (
        item.artifactPaths?.length &&
        !currentCase &&
        !item.artifactPaths.includes(".adr-review/findings.json")
      )
        throw new Error("No current structural checker is registered for the captured artifact");
      if (currentCase?.supplementalChecks && currentCase.score) {
        const extra = await currentCase.score({
          dir: workspace,
          before: evidence.before,
          files: evidence.after,
          events: evidence.events,
          output: evidence.replies.at(-1),
          tail: { findings: [] },
        });
        record.checks.push(...extra);
      }
      record.checks.push(...nativeReviewChecks(workspace, item));
      if (record.checks.some((check) => typeof check.pass !== "boolean"))
        throw new Error("Invalid mechanical evidence checks");
      const result = await (injected.evaluate ?? evaluateEvidence)({
        item: definition,
        evidence,
        name: `rejudge/${item.id}/${record.repeat}`,
        cwd: folder,
        ...options.judge,
        timeoutMs: options.timeout * 1000,
        invoke: injected.judge,
        onCall(response) {
          if (
            !response.models?.length ||
            response.modelEvidence === "requested-bedrock-inference-profile"
          )
            record.modelIdentityIncomplete = true;
          record.calls.push({
            stage: "judge",
            models: response.models,
            ms: response.ms,
            usage: response.usage,
            costUSD: response.costUSD,
          });
          record.judgeModels = [...new Set([...record.judgeModels, ...(response.models ?? [])])];
          json(folder, `judge-response-${record.calls.length}.json`, response);
        },
      });
      Object.assign(record, result);
      json(folder, "deepeval-result.json", result);
      record.verdict = runVerdict(record.verdict, record.checks);
    } catch (error) {
      record.verdict = "ERROR";
      record.error = error.message;
    }
    record.elapsedMs = Date.now() - started;
    Object.assign(slot, record);
    progress.completed(item);
    process.stdout.write(`${record.caseId} #${record.repeat}: ${record.verdict}\n`);
  });
  if (sha(readFileSync(path.join(source, "results.json"))) !== report.sourceReportHash)
    throw new Error("Source results changed during rejudge");
  report.finishedAt = new Date().toISOString();
  const html = progress.finish();
  process.stdout.write(`HTML: ${html}\nResults: ${path.join(output, "results.json")}\n`);
  return {
    status:
      report.runs.some((r) => ["PASS", "NOT_PROVEN"].includes(r.verdict)) || !options.live ? 0 : 2,
    report,
    html,
    output,
  };
}

/**
 * The shared execution replay with a model-change case's model surfaces as authorized
 * outputs, as the live run scores them. The tools keep the case's own report paths;
 * only the immutable-fixture and capture checks see the model surfaces.
 */
function modelChangeChecks(root, item, currentCase, evidence, pluginRoot) {
  if (currentCase?.type !== "execution" || typeof currentCase.build !== "function")
    throw new Error("No current execution verifier is registered for the captured case");
  const scoped = modelChangeScope(item, evidence);
  const fixture = currentCase.build();
  createWorkspace(root, fixture, pluginRoot);
  for (const file of Object.keys(snapshot(root)))
    if (writableCapture(scoped, file)) unlinkSync(confined(root, file));
  restore(
    root,
    Object.fromEntries(
      Object.entries(evidence.after).filter(([file]) => writableCapture(scoped, file)),
    ),
  );
  ignoreReviewArtifacts(root);
  const tools = makeTools({
    root,
    pluginRoot,
    logPath: path.join(path.dirname(root), "rejudge-checks.jsonl"),
    turn: evidence.turns.length,
    artifactPaths: item.artifactPaths,
  });
  return executionOutcome(tools, scoped, evidence, fixture, currentCase.verifyEvidence).checks;
}
